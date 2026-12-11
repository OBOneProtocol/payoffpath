import { describe, expect, it } from "vitest";
import { BACKUP_VERSION, MAX_BACKUP_BYTES, parseBackup, serializeBackup } from "./backup";

const sample = {
  debts: [{ id: "d1", name: "Card", balance: 1200, apr: 19.99, minPayment: 35 }],
  subscriptions: [{ id: "s1", name: "Streaming", monthlyCost: 15, cancelled: true }],
  manualExtra: 50,
};

describe("backup", () => {
  it("round-trips through export and import", () => {
    const text = serializeBackup(sample);
    expect(JSON.parse(text).version).toBe(BACKUP_VERSION);
    const result = parseBackup(text);
    expect(result).toEqual({ ok: true, data: { version: BACKUP_VERSION, ...sample } });
  });

  it("rejects malformed input and leaves nothing to apply", () => {
    for (const text of ["", "not json", "[]", "null", "42", '{"version":1}']) {
      expect(parseBackup(text).ok).toBe(false);
    }
  });

  it("rejects out-of-range and mistyped values", () => {
    const bad = (patch: object) => parseBackup(JSON.stringify({ version: 1, ...sample, ...patch })).ok;
    expect(bad({ debts: [{ ...sample.debts[0], balance: -1 }] })).toBe(false);
    expect(bad({ debts: [{ ...sample.debts[0], apr: 500 }] })).toBe(false);
    expect(bad({ debts: [{ ...sample.debts[0], name: 5 }] })).toBe(false);
    expect(bad({ subscriptions: [{ ...sample.subscriptions[0], cancelled: "yes" }] })).toBe(false);
    expect(bad({ manualExtra: "50" })).toBe(false);
    expect(bad({ manualExtra: 1e12 })).toBe(false);
    expect(bad({ debts: [sample.debts[0], sample.debts[0]] })).toBe(false);
  });

  it("rejects oversized files", () => {
    const text = JSON.stringify({ version: 1, ...sample, pad: "x".repeat(MAX_BACKUP_BYTES) });
    const result = parseBackup(text);
    expect(result.ok).toBe(false);
  });

  it("rejects prototype-pollution keys at any depth and pollutes nothing", () => {
    const attempts = [
      '{"version":1,"debts":[],"subscriptions":[],"manualExtra":0,"__proto__":{"polluted":true}}',
      '{"version":1,"debts":[{"id":"a","name":"x","balance":1,"apr":1,"minPayment":1,"constructor":{"prototype":{"polluted":true}}}],"subscriptions":[],"manualExtra":0}',
      '{"version":1,"debts":[],"subscriptions":[],"manualExtra":0,"extra":[{"deep":{"prototype":1}}]}',
    ];
    for (const text of attempts) expect(parseBackup(text).ok).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("survives very deep nesting without overflowing the stack", () => {
    const depth = 20_000;
    const text = `{"version":1,"debts":[],"subscriptions":[],"manualExtra":0,"x":${"[".repeat(depth)}${"]".repeat(depth)}}`;
    expect(() => parseBackup(text)).not.toThrow();
  });

  it("drops unknown fields", () => {
    const result = parseBackup(
      JSON.stringify({
        version: 1,
        ...sample,
        debts: [{ ...sample.debts[0], note: "<img src=x onerror=alert(1)>" }],
        injected: true,
      })
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.debts[0]).toEqual(sample.debts[0]);
      expect("injected" in result.data).toBe(false);
    }
  });

  it("migrates an unversioned file and rejects a newer version", () => {
    const legacy = parseBackup(JSON.stringify({ debts: sample.debts, subscriptions: [] }));
    expect(legacy).toEqual({
      ok: true,
      data: { version: BACKUP_VERSION, debts: sample.debts, subscriptions: [], manualExtra: 0 },
    });
    const v0 = parseBackup(JSON.stringify({ version: 0, ...sample }));
    expect(v0.ok).toBe(true);
    expect(parseBackup(JSON.stringify({ version: BACKUP_VERSION + 1, ...sample })).ok).toBe(false);
  });
});
