import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

vi.mock("./engine/payoff", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./engine/payoff")>();
  return {
    ...actual,
    simulatePayoff: () => {
      throw new Error("engine failure");
    },
  };
});

describe("App with a failing engine", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    window.localStorage.clear();
    window.localStorage.setItem(
      "payoffpath:debts",
      JSON.stringify([{ id: "a", name: "Saved Card", balance: 900, apr: 18, minPayment: 40 }])
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the recovery screen instead of a blank page, and delete still works", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("heading", { name: /something went wrong/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /delete all my data/i }));
    await user.click(screen.getByRole("button", { name: /yes, delete everything/i }));

    expect(Object.keys(window.localStorage).filter((k) => k.startsWith("payoffpath:"))).toEqual([]);
    // The mocked engine still throws for the sample data, so the planner
    // remounts into the recovery screen rather than a blank page.
    expect(screen.getByRole("heading", { name: /something went wrong/i })).toBeInTheDocument();
  });
});
