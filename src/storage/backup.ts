import type { Subscription } from "../components/SubscriptionAudit";
import type { Debt } from "../engine/types";
import { MAX_AMOUNT, MAX_APR } from "../utils/limits";

/** Version written by this build. Bump it when the backup shape changes. */
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 256 * 1024;
const MAX_ITEMS = 1000;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export interface Backup {
  version: number;
  debts: Debt[];
  subscriptions: Subscription[];
  manualExtra: number;
}

export type ImportResult = { ok: true; data: Backup } | { ok: false; error: string };

// Shape guards shared with the localStorage loader in App: a value that fails
// the check is treated as corrupt rather than trusted.
export function isDebtArray(value: unknown): value is Debt[] {
  return (
    Array.isArray(value) &&
    value.every(
      (d) =>
        d &&
        typeof d === "object" &&
        typeof (d as Debt).id === "string" &&
        typeof (d as Debt).name === "string" &&
        (d as Debt).name.trim().length > 0 &&
        Number.isFinite((d as Debt).balance) &&
        (d as Debt).balance >= 0 &&
        (d as Debt).balance <= MAX_AMOUNT &&
        Number.isFinite((d as Debt).apr) &&
        (d as Debt).apr >= 0 &&
        (d as Debt).apr <= MAX_APR &&
        Number.isFinite((d as Debt).minPayment) &&
        (d as Debt).minPayment > 0 &&
        (d as Debt).minPayment <= MAX_AMOUNT
    )
  );
}

export function isSubscriptionArray(value: unknown): value is Subscription[] {
  return (
    Array.isArray(value) &&
    value.every(
      (s) =>
        s &&
        typeof s === "object" &&
        typeof (s as Subscription).id === "string" &&
        typeof (s as Subscription).name === "string" &&
        (s as Subscription).name.trim().length > 0 &&
        Number.isFinite((s as Subscription).monthlyCost) &&
        (s as Subscription).monthlyCost > 0 &&
        (s as Subscription).monthlyCost <= MAX_AMOUNT &&
        typeof (s as Subscription).cancelled === "boolean"
    )
  );
}

export function isAmountInRange(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_AMOUNT;
}

export function createBackup(data: Omit<Backup, "version">): Backup {
  return {
    version: BACKUP_VERSION,
    debts: data.debts,
    subscriptions: data.subscriptions,
    manualExtra: data.manualExtra,
  };
}

export function serializeBackup(data: Omit<Backup, "version">): string {
  return JSON.stringify(createBackup(data), null, 2);
}

/** True if any object in the tree has an own key that could pollute prototypes. */
function hasForbiddenKey(root: unknown): boolean {
  // Iterative on purpose: a deeply nested file must not overflow the call stack.
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === null || typeof node !== "object") continue;
    if (Array.isArray(node)) {
      stack.push(...node);
      continue;
    }
    for (const key of Object.keys(node)) {
      if (FORBIDDEN_KEYS.has(key)) return true;
      stack.push((node as Record<string, unknown>)[key]);
    }
  }
  return false;
}

function hasUniqueIds(items: { id: string }[]): boolean {
  return new Set(items.map((i) => i.id)).size === items.length;
}

/**
 * Parses and validates backup text. Never throws; a rejected file returns a
 * plain error message and the caller's current data stays untouched. Only
 * known fields are copied into the result, so extra properties in the file
 * are dropped.
 */
export function parseBackup(text: string): ImportResult {
  const fail = (error: string): ImportResult => ({ ok: false, error });

  if (text.length > MAX_BACKUP_BYTES) return fail("That file is too large to be a PayoffPath backup.");

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail("That file isn't valid JSON.");
  }

  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return fail("That file isn't a PayoffPath backup.");
  }
  if (hasForbiddenKey(raw)) return fail("That file contains keys that aren't allowed.");

  const obj = raw as Record<string, unknown>;

  // Files saved before versioning existed have no version field; they share
  // the version 1 shape except that manualExtra may be missing.
  let version: number;
  if (obj.version === undefined) {
    version = 0;
  } else if (typeof obj.version === "number" && Number.isInteger(obj.version) && obj.version >= 0) {
    version = obj.version;
  } else {
    return fail("That file has an unreadable version.");
  }
  if (version > BACKUP_VERSION) return fail("That backup was made by a newer version of PayoffPath.");

  const manualExtra = obj.manualExtra === undefined && version === 0 ? 0 : obj.manualExtra;

  if (!Array.isArray(obj.debts) || !Array.isArray(obj.subscriptions)) {
    return fail("That file is missing the debts or subscriptions list.");
  }
  if (obj.debts.length > MAX_ITEMS || obj.subscriptions.length > MAX_ITEMS) {
    return fail("That file has too many entries.");
  }
  if (!isDebtArray(obj.debts)) return fail("One or more debts in that file have invalid values.");
  if (!isSubscriptionArray(obj.subscriptions)) {
    return fail("One or more subscriptions in that file have invalid values.");
  }
  if (!isAmountInRange(manualExtra)) return fail("The extra monthly payment in that file is invalid.");

  const debts: Debt[] = obj.debts.map((d) => ({
    id: d.id,
    name: d.name,
    balance: d.balance,
    apr: d.apr,
    minPayment: d.minPayment,
  }));
  const subscriptions: Subscription[] = obj.subscriptions.map((s) => ({
    id: s.id,
    name: s.name,
    monthlyCost: s.monthlyCost,
    cancelled: s.cancelled,
  }));
  if (!hasUniqueIds(debts) || !hasUniqueIds(subscriptions)) return fail("That file has duplicate entries.");

  return { ok: true, data: { version: BACKUP_VERSION, debts, subscriptions, manualExtra } };
}
