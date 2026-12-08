import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

// These tests render the whole app and type into it with user-event, one event
// sequence per keystroke. Each test takes well under a second on an idle machine,
// but on a busy or throttled one (low-priority runs, parallel workers) they can
// pass the default 5 s, so this file gets a longer per-test timeout.
const FULL_APP_TIMEOUT = 30_000;

describe("input caps", { timeout: FULL_APP_TIMEOUT }, () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  async function addDebt(balance: string, apr: string, minPayment: string) {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/debt name/i), "Card");
    await user.type(screen.getByLabelText("Balance ($)"), balance);
    await user.type(screen.getByLabelText("APR (%)"), apr);
    await user.type(screen.getByLabelText(/minimum payment/i), minPayment);
    await user.click(screen.getByRole("button", { name: /^add debt$/i }));
  }

  it("rejects an APR above 100%", async () => {
    render(<App />);
    await addDebt("1000", "2499", "50");
    expect(screen.getByRole("alert")).toHaveTextContent(/APR can't be more than 100%/);
    expect(window.localStorage.getItem("payoffpath:debts")).toBeNull();
  });

  it("rejects a balance above $10,000,000", async () => {
    render(<App />);
    await addDebt("10000000.01", "20", "50");
    expect(screen.getByRole("alert")).toHaveTextContent(/Balance can't be more than \$10,000,000/);
  });

  it("rejects a minimum payment above $10,000,000", async () => {
    render(<App />);
    await addDebt("1000", "20", "20000000");
    expect(screen.getByRole("alert")).toHaveTextContent(/Minimum payment can't be more than/);
  });

  it("accepts values exactly at the caps", async () => {
    render(<App />);
    await addDebt("10000000", "100", "10000000");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem("payoffpath:debts") ?? "[]")).toHaveLength(1);
  });

  it("keeps the previous extra payment when the new one is over the cap", () => {
    render(<App />);
    const extra = screen.getByLabelText(/extra payment per month/i);
    fireEvent.change(extra, { target: { value: "250" } });
    fireEvent.change(extra, { target: { value: "20000000" } });

    expect(extra).toHaveValue(250);
    expect(screen.getByText(/extra payment can't be more than/i)).toBeInTheDocument();
  });

  it("rejects an over-cap subscription cost", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText(/subscription name/i), "Big");
    await user.type(screen.getByLabelText(/monthly cost/i), "20000000");
    await user.click(screen.getByRole("button", { name: /^add$/i }));

    expect(screen.getByText(/monthly cost can't be more than/i)).toBeInTheDocument();
    expect(window.localStorage.getItem("payoffpath:subscriptions")).toBeNull();
  });

  it("rejects an over-cap APR in the balance transfer calculator", () => {
    render(<App />);
    const apr = screen.getByLabelText(/current apr/i);
    fireEvent.change(apr, { target: { value: "150" } });

    expect(apr).toHaveValue(19.4);
    expect(screen.getByText(/APR can't be more than 100%/)).toBeInTheDocument();
  });

  it("ignores stored debts with out-of-range values", () => {
    window.localStorage.setItem(
      "payoffpath:debts",
      JSON.stringify([{ id: "x", name: "Typo Card", balance: 1000, apr: 2499, minPayment: 50 }])
    );
    render(<App />);
    expect(screen.queryByText("Typo Card")).not.toBeInTheDocument();
    expect(screen.getByText(/viewing sample data/i)).toBeInTheDocument();
  });
});
