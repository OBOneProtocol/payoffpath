import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import App from "./App";

// Runs axe-core on the rendered app. jsdom has no layout, so color-contrast
// checks can't run here; this covers structure, names, labels and ARIA use.
describe("accessibility (axe)", { timeout: 30_000 }, () => {
  beforeEach(() => window.localStorage.clear());

  async function violations(container: HTMLElement) {
    const results = await axe(container, { rules: { "color-contrast": { enabled: false } } });
    return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  }

  it("has no violations on the sample-data screen", async () => {
    const { container } = render(<App />);
    expect(await violations(container)).toEqual([]);
  });

  it("has no violations with saved data and the delete confirmation open", async () => {
    window.localStorage.setItem(
      "payoffpath:debts",
      JSON.stringify([{ id: "a", name: "Saved Card", balance: 900, apr: 18, minPayment: 40 }])
    );
    window.localStorage.setItem(
      "payoffpath:subscriptions",
      JSON.stringify([{ id: "s", name: "Saved service", monthlyCost: 12, cancelled: true }])
    );
    const { container } = render(<App />);
    await userEvent.setup().click(screen.getByRole("button", { name: /delete all my data/i }));
    expect(await violations(container)).toEqual([]);
  });

  it("has no violations on the empty screen", async () => {
    const { container } = render(<App />);
    await userEvent.setup().click(screen.getByRole("button", { name: /start with my own numbers/i }));
    expect(await violations(container)).toEqual([]);
  });
});
