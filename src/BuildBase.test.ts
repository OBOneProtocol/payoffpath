import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { afterAll, describe, expect, it } from "vitest";

// Builds the site into a temp folder and checks that every root-relative
// asset URL sits under /payoffpath/, where the hosted copy is served.
describe("production build base path", () => {
  const outDir = mkdtempSync(join(tmpdir(), "payoffpath-build-"));
  afterAll(() => rmSync(outDir, { recursive: true, force: true }));

  it("references assets under /payoffpath/", async () => {
    await build({ logLevel: "silent", build: { outDir, emptyOutDir: true } });
    const html = readFileSync(join(outDir, "index.html"), "utf8");
    const targets = [...html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
    const absolute = targets.filter((t) => t.startsWith("/"));
    expect(absolute.length).toBeGreaterThan(0);
    for (const target of absolute) expect(target.startsWith("/payoffpath/")).toBe(true);
  }, 120_000);
});
