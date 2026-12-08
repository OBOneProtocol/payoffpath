import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { sampleDebts } from "./data/sampleDebts";
import { simulatePayoff } from "./engine/payoff";
import { formatMonthSpan } from "./utils/format";

// These tests render the whole app and type into it with user-event, one event
// sequence per keystroke. Each test takes well under a second on an idle machine,
// but on a busy or throttled one (low-priority runs, parallel workers) they can
// pass the default 5 s, so this file gets a longer per-test timeout.
const FULL_APP_TIMEOUT = 30_000;

describe("App", { timeout: FULL_APP_TIMEOUT }, () => {
  // Each app instance persists to localStorage; clear it so tests don't
  // leak debts/strategy/demo-state into one another.
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("opens straight into the planner with a plain disclaimer and no agreement gate", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: /your debts/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /agree/i })).not.toBeInTheDocument();

    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent(/not financial, legal or tax advice/i);
    expect(footer).toHaveTextContent(/everything runs in your browser/i);
    expect(footer).toHaveTextContent(/without warranty of any kind/i);
    expect(footer).not.toHaveTextContent(/agreement/i);
  });

  it("writes nothing to storage on a first visit", () => {
    render(<App />);
    expect(Object.keys(window.localStorage).filter((k) => k.startsWith("payoffpath:"))).toEqual([]);
  });

  it("renders demo mode with sample debts by default", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "PayoffPath" })).toBeInTheDocument();
    expect(screen.getByText(/viewing sample data/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /private plan assistant/i })
    ).toBeInTheDocument();

    const debtList = screen.getByRole("list", { name: /your added debts/i });
    expect(within(debtList).getByText("Retail Card")).toBeInTheDocument();
  });

  it("discards out-of-domain stored debt data instead of crashing", () => {
    window.localStorage.setItem(
      "payoffpath:debts",
      JSON.stringify([
        { id: "bad", name: "Bad debt", balance: -100, apr: 20, minPayment: 10 },
      ])
    );

    render(<App />);

    expect(screen.getByText(/viewing sample data/i)).toBeInTheDocument();
    const debtList = screen.getByRole("list", { name: /your added debts/i });
    expect(within(debtList).getByText("Retail Card")).toBeInTheDocument();
  });

  it("does not label a payoff completed in exactly 100 years as capped", () => {
    window.localStorage.setItem(
      "payoffpath:debts",
      JSON.stringify([
        { id: "exact-cap", name: "Exact Cap", balance: 1200, apr: 0, minPayment: 1 },
      ])
    );

    render(<App />);

    expect(screen.getByText("100 years")).toBeInTheDocument();
    expect(screen.queryByText(/doesn't reach zero within 100 years/i)).not.toBeInTheDocument();
  });

  it("warns when the modeled minimum and extra payments do not complete the plan", () => {
    window.localStorage.setItem(
      "payoffpath:debts",
      JSON.stringify([
        { id: "incomplete", name: "Incomplete Plan", balance: 5000, apr: 60, minPayment: 1 },
      ])
    );
    window.localStorage.setItem("payoffpath:manualExtra", JSON.stringify(100));

    render(<App />);

    expect(
      screen.getByText(/at the modeled minimum and extra payments/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/at the current minimum payments/i)
    ).not.toBeInTheDocument();
  });

  it("preserves the legacy payoff result when the saved savings allocation is zero", () => {
    const debts = [
      { id: "legacy", name: "Legacy Card", balance: 900, apr: 18, minPayment: 40 },
    ];
    const subscriptions = [
      { id: "freed", name: "Cancelled plan", monthlyCost: 25, cancelled: true },
    ];
    window.localStorage.setItem("payoffpath:debts", JSON.stringify(debts));
    window.localStorage.setItem("payoffpath:subscriptions", JSON.stringify(subscriptions));
    window.localStorage.setItem("payoffpath:manualExtra", JSON.stringify(35));
    window.localStorage.setItem("payoffpath:monthlySavingsAllocation", JSON.stringify(0));

    render(<App />);

    const legacyPlan = simulatePayoff(debts, "avalanche", 60);
    expect(screen.getByText(formatMonthSpan(legacyPlan.payoffMonth))).toBeInTheDocument();
    expect(screen.getByText(/remaining extra for debt: \$60\.00\/month/i)).toBeInTheDocument();
    expect(screen.queryByText(/estimated contributions through the projected payoff period/i)).not.toBeInTheDocument();
  });

  it("persists savings requests and updates funding when cancelled-subscription cashflow changes", async () => {
    const user = userEvent.setup();
    const debts = [
      { id: "local", name: "Local Card", balance: 600, apr: 0, minPayment: 50 },
    ];
    const subscriptions = [
      { id: "local-sub", name: "Local service", monthlyCost: 30, cancelled: false },
    ];
    window.localStorage.setItem("payoffpath:debts", JSON.stringify(debts));
    window.localStorage.setItem("payoffpath:subscriptions", JSON.stringify(subscriptions));
    window.localStorage.setItem("payoffpath:manualExtra", JSON.stringify(20));

    const app = render(<App />);

    const savingsInput = screen.getByRole("spinbutton", {
      name: /requested monthly savings allocation/i,
    });
    await user.clear(savingsInput);
    await user.type(savingsInput, "10");

    expect(screen.getByText(/modeled as savings: \$10\.00\/month/i)).toBeInTheDocument();
    expect(screen.getByText(/remaining extra for debt: \$10\.00\/month/i)).toBeInTheDocument();
    expect(
      screen.getByText(/estimated contributions through the projected payoff period: \$10\.00\/month × 10 months = \$100\.00/i)
    ).toBeInTheDocument();

    await user.clear(savingsInput);
    await user.type(savingsInput, "60");

    expect(
      JSON.parse(window.localStorage.getItem("payoffpath:monthlySavingsAllocation") ?? "null")
    ).toBe(60);
    expect(screen.getByText(/modeled as savings: \$20\.00\/month/i)).toBeInTheDocument();
    expect(
      screen.getByText(/\$20\.00\/month fits in the modeled extra pool of \$20\.00\/month; the remaining \$40\.00\/month is not included/i)
    ).toHaveAttribute("role", "status");

    await user.click(screen.getByRole("checkbox", { name: /local service/i }));

    expect(screen.getByText(/modeled as savings: \$50\.00\/month/i)).toBeInTheDocument();
    expect(
      screen.getByText(/\$50\.00\/month fits in the modeled extra pool of \$50\.00\/month; the remaining \$10\.00\/month is not included/i)
    ).toHaveAttribute("role", "status");
    expect(screen.getByText(/remaining extra for debt: \$0\.00\/month/i)).toBeInTheDocument();
    expect(
      JSON.parse(window.localStorage.getItem("payoffpath:subscriptions") ?? "null")
    ).toEqual([{ ...subscriptions[0], cancelled: true }]);
    expect(
      screen.getByText(/estimated contributions through the projected payoff period: \$50\.00\/month × 12 months = \$600\.00/i)
    ).toBeInTheDocument();

    app.unmount();
    render(<App />);

    expect(
      screen.getByRole("spinbutton", { name: /requested monthly savings allocation/i })
    ).toHaveValue(60);
    expect(screen.getByRole("checkbox", { name: /local service/i })).toBeChecked();
    expect(screen.getByText(/modeled as savings: \$50\.00\/month/i)).toBeInTheDocument();
    expect(
      screen.getByText(/estimated contributions through the projected payoff period: \$50\.00\/month × 12 months = \$600\.00/i)
    ).toBeInTheDocument();
  });

  it.each(["-5", "null", "{\"unexpected\":true}"])(
    "discards corrupt stored savings allocation %s",
    (corruptValue) => {
      window.localStorage.setItem("payoffpath:monthlySavingsAllocation", corruptValue);

      render(<App />);

      expect(
        screen.getByRole("spinbutton", { name: /requested monthly savings allocation/i })
      ).toHaveValue(0);
      expect(
        screen.getByText(/remaining extra for debt: \$0\.00\/month/i)
      ).toBeInTheDocument();
    }
  );

  it("does not present capped months as completed-period savings contributions", () => {
    window.localStorage.setItem(
      "payoffpath:debts",
      JSON.stringify([
        { id: "growing", name: "Growing Card", balance: 5000, apr: 60, minPayment: 1 },
      ])
    );
    window.localStorage.setItem("payoffpath:manualExtra", JSON.stringify(100));
    window.localStorage.setItem("payoffpath:monthlySavingsAllocation", JSON.stringify(5));

    render(<App />);

    expect(
      screen.getByText(/at the modeled minimum and extra payments/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/at the current minimum payments/i)
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/no payoff-period savings contribution estimate is shown/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/estimated contributions through the projected payoff period/i)
    ).not.toBeInTheDocument();
    expect(screen.getByText(/incomplete at the calculator's 100-year limit/i)).toBeInTheDocument();
  });

  it("lets a user clear demo data and add their own debt", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /start with my own numbers/i }));
    expect(screen.getByText(/no debts added yet/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/debt name/i), "Credit Union Card");
    await user.type(screen.getByLabelText("Balance ($)"), "1500");
    await user.type(screen.getByLabelText("APR (%)"), "18");
    await user.type(screen.getByLabelText(/minimum payment/i), "50");
    await user.click(screen.getByRole("button", { name: /^add debt$/i }));

    const debtList = screen.getByRole("list", { name: /your added debts/i });
    expect(within(debtList).getByText("Credit Union Card")).toBeInTheDocument();
    expect(screen.getByText(/until debt-free/i)).toBeInTheDocument();
  });

  it("rejects an invalid debt instead of silently accepting it", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /start with my own numbers/i }));

    await user.click(screen.getByRole("button", { name: /^add debt$/i }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("keeps sample subscription interaction out of a new custom plan", async () => {
    const user = userEvent.setup();
    render(<App />);

    const sampleSubscription = screen.getByRole("checkbox", {
      name: /streaming service \(unused\)/i,
    });
    await user.click(sampleSubscription);

    expect(sampleSubscription).toBeChecked();
    expect(screen.getByText(/viewing sample data/i)).toBeInTheDocument();
    // Demo subscriptions are never saved; an unset key counts as empty.
    expect(JSON.parse(window.localStorage.getItem("payoffpath:subscriptions") ?? "[]")).toEqual(
      []
    );

    await user.type(screen.getByLabelText(/subscription name/i), "My News");
    await user.type(screen.getByLabelText(/monthly cost/i), "8");
    await user.click(screen.getByRole("button", { name: /^add$/i }));

    const subscriptionList = screen.getByRole("list", { name: /tracked subscriptions/i });
    expect(within(subscriptionList).getByText(/My News/)).toBeInTheDocument();
    expect(screen.queryByText(/streaming service \(unused\)/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Retail Card")).not.toBeInTheDocument();

    const stored = JSON.parse(
      window.localStorage.getItem("payoffpath:subscriptions") ?? "null"
    ) as Array<{ name: string }>;
    expect(stored.map((subscription) => subscription.name)).toEqual(["My News"]);
  });

  it("clamps an extreme promo term to the visible safe limit", () => {
    render(<App />);
    const promoInput = screen.getByLabelText(/0% promo window/i);

    fireEvent.change(promoInput, { target: { value: String(Number.MAX_SAFE_INTEGER) } });

    expect(promoInput).toHaveAttribute("max", "120");
    expect(promoInput).toHaveValue(120);
    expect(screen.getByText("Enter 1–120 months.")).toBeInTheDocument();
    expect(screen.getByText(/breakeven point/i)).toBeInTheDocument();
  });

  it("handles a non-finite extra payment without crashing the plan", () => {
    render(<App />);
    const extraPayment = screen.getByLabelText(/extra payment per month/i);

    fireEvent.change(extraPayment, { target: { value: "1e309" } });

    expect(extraPayment).toHaveValue(0);
    expect(screen.getByText(/until debt-free/i)).toBeInTheDocument();
  });

  it("warns when the modeled minimum and extra payments do not complete the plan", () => {
    window.localStorage.setItem(
      "payoffpath:debts",
      JSON.stringify([
        { id: "incomplete", name: "Incomplete Plan", balance: 5000, apr: 60, minPayment: 1 },
      ])
    );
    window.localStorage.setItem("payoffpath:manualExtra", JSON.stringify(100));

    render(<App />);

    expect(
      screen.getByText(/at the modeled minimum and extra payments/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/at the current minimum payments/i)
    ).not.toBeInTheDocument();
  });
  it("loads the sample data again after starting fresh", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /start with my own numbers/i }));
    expect(screen.getByText(/no debts added yet/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /load sample data/i }));

    expect(screen.getByText(/viewing sample data/i)).toBeInTheDocument();
    const debtList = screen.getByRole("list", { name: /your added debts/i });
    for (const debt of sampleDebts) {
      expect(within(debtList).getByText(debt.name)).toBeInTheDocument();
    }
    // Sample data is shown, not saved.
    expect(JSON.parse(window.localStorage.getItem("payoffpath:debts") ?? "[]")).toEqual([]);
  });

  it("keeps saved numbers safe while the sample data is shown", async () => {
    const user = userEvent.setup();
    const saved = [{ id: "mine", name: "My Card", balance: 800, apr: 22, minPayment: 35 }];
    window.localStorage.setItem("payoffpath:debts", JSON.stringify(saved));
    render(<App />);

    await user.click(screen.getByRole("button", { name: /load sample data/i }));
    expect(screen.getByText(/your own numbers are still saved/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /start with my own numbers/i })
    ).not.toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem("payoffpath:debts") ?? "null")).toEqual(saved);

    await user.click(screen.getByRole("button", { name: /back to my numbers/i }));

    const debtList = screen.getByRole("list", { name: /your added debts/i });
    expect(within(debtList).getByText("My Card")).toBeInTheDocument();
    expect(within(debtList).queryByText(sampleDebts[0].name)).not.toBeInTheDocument();
  });

  it("adds to saved numbers, not over them, when a debt is entered during the sample view", async () => {
    const user = userEvent.setup();
    const saved = [{ id: "mine", name: "My Card", balance: 800, apr: 22, minPayment: 35 }];
    window.localStorage.setItem("payoffpath:debts", JSON.stringify(saved));
    render(<App />);

    await user.click(screen.getByRole("button", { name: /load sample data/i }));
    await user.type(screen.getByLabelText(/debt name/i), "Store Card");
    await user.type(screen.getByLabelText("Balance ($)"), "300");
    await user.type(screen.getByLabelText("APR (%)"), "25");
    await user.type(screen.getByLabelText(/minimum payment/i), "25");
    await user.click(screen.getByRole("button", { name: /^add debt$/i }));

    const stored = JSON.parse(window.localStorage.getItem("payoffpath:debts") ?? "null") as Array<{
      name: string;
    }>;
    expect(stored.map((debt) => debt.name)).toEqual(["My Card", "Store Card"]);
  });
});
