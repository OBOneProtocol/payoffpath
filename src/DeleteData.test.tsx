import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

function storedKeys(): string[] {
  return Object.keys(window.localStorage).filter((k) => k.startsWith("payoffpath:"));
}

// These tests render the whole app and type into it with user-event, one event
// sequence per keystroke. Each test takes well under a second on an idle machine,
// but on a busy or throttled one (low-priority runs, parallel workers) they can
// pass the default 5 s, so this file gets a longer per-test timeout.
const FULL_APP_TIMEOUT = 30_000;

describe("Delete all my data", { timeout: FULL_APP_TIMEOUT }, () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(
      "payoffpath:debts",
      JSON.stringify([{ id: "a", name: "Saved Card", balance: 900, apr: 18, minPayment: 40 }])
    );
    window.localStorage.setItem(
      "payoffpath:subscriptions",
      JSON.stringify([{ id: "s", name: "Saved service", monthlyCost: 12, cancelled: true }])
    );
    window.localStorage.setItem("payoffpath:strategy", JSON.stringify("snowball"));
    window.localStorage.setItem("payoffpath:manualExtra", JSON.stringify(50));
    window.localStorage.setItem("payoffpath:monthlySavingsAllocation", JSON.stringify(10));
    window.localStorage.setItem("payoffpath:retiredKey", "1");
    window.localStorage.setItem("unrelated", "keep");
  });

  it("asks for confirmation and does nothing on cancel", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /delete all my data/i }));
    expect(screen.getByText(/can't be undone/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));

    expect(screen.getAllByText("Saved Card").length).toBeGreaterThan(0);
    expect(storedKeys()).toContain("payoffpath:debts");
  });

  it("removes every payoffpath key and returns to the sample data", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getAllByText("Saved Card").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /delete all my data/i }));
    await user.click(screen.getByRole("button", { name: /yes, delete everything/i }));

    expect(storedKeys()).toEqual([]);
    expect(window.localStorage.getItem("unrelated")).toBe("keep");
    expect(screen.getByText(/all payoffpath data was deleted/i)).toBeInTheDocument();

    // The planner starts again from the defaults, not from the deleted plan.
    expect(screen.getByText(/viewing sample data/i)).toBeInTheDocument();
    expect(screen.queryAllByText("Saved Card")).toHaveLength(0);
    expect(screen.getByRole("radio", { name: /avalanche/i })).toBeChecked();
    expect(screen.getByLabelText(/extra payment per month/i)).toHaveValue(0);
    expect(storedKeys()).toEqual([]);
  });

  it("also clears the acceptance key older versions saved", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      "payoffpath:agreement",
      JSON.stringify({ version: "2026-09-12", acceptedAt: "2026-09-12T12:00:00.000Z" })
    );
    render(<App />);

    await user.click(screen.getByRole("button", { name: /delete all my data/i }));
    await user.click(screen.getByRole("button", { name: /yes, delete everything/i }));

    expect(storedKeys()).toEqual([]);
  });
});
