import { describe, expect, it } from "vitest";
import type { Debt } from "./types";
import { buildPlanAssistantSummary } from "./planAssistant";
import { simulatePayoff } from "./payoff";
import { splitMonthlyAllocation } from "./monthlyAllocation";

const debts: Debt[] = [
  { id: "high-apr", name: "High APR Card", balance: 3000, apr: 25, minPayment: 90 },
  { id: "small", name: "Small Card", balance: 500, apr: 10, minPayment: 30 },
];

describe("buildPlanAssistantSummary", () => {
  it("explains the selected strategy's next target", () => {
    const avalanche = buildPlanAssistantSummary(debts, "avalanche", 100, 0);
    const snowball = buildPlanAssistantSummary(debts, "snowball", 100, 0);

    expect(avalanche.targetDebtName).toBe("High APR Card");
    expect(avalanche.targetReason).toMatch(/highest APR/i);
    expect(snowball.targetDebtName).toBe("Small Card");
    expect(snowball.targetReason).toMatch(/smallest balance/i);
  });

  it("compares both strategies without a provider or external data", () => {
    const summary = buildPlanAssistantSummary(debts, "snowball", 100, 0);

    expect(summary.strategyComparison?.lowerInterestStrategy).toBe("avalanche");
    expect(summary.strategyComparison?.interestDifference).toBeGreaterThan(0);
    expect(summary.currentPlanComplete).toBe(true);
  });

  it("flags a starting minimum payment that does not cover monthly interest", () => {
    const growingDebt: Debt[] = [
      { id: "growing", name: "Growing Card", balance: 5000, apr: 30, minPayment: 100 },
    ];

    const summary = buildPlanAssistantSummary(growingDebt, "avalanche", 0, 0);

    expect(summary.debtsAtRiskOfGrowing).toEqual(["Growing Card"]);
    expect(summary.currentPlanComplete).toBe(false);
    expect(summary.strategyComparison?.lowerInterestStrategy).toBe("not-comparable");
  });

  it("quantifies the effect of money marked as freed from subscriptions", () => {
    const summary = buildPlanAssistantSummary(debts, "avalanche", 0, 50);

    expect(summary.subscriptionImpact).not.toBeNull();
    expect(summary.subscriptionImpact?.interestSaved).toBeGreaterThan(0);
    expect(summary.subscriptionImpact?.monthsEarlier).toBeGreaterThan(0);
  });

  it("uses the remaining debt allocation for its plan and subscription comparison", () => {
    const summary = buildPlanAssistantSummary(debts, "avalanche", 50, 50, 20);
    const currentDebtExtra = splitMonthlyAllocation(100, 20).extraForDebt;
    const manualOnlyDebtExtra = splitMonthlyAllocation(50, 20).extraForDebt;
    const currentPlan = simulatePayoff(debts, "avalanche", currentDebtExtra);
    const manualOnlyPlan = simulatePayoff(debts, "avalanche", manualOnlyDebtExtra);

    expect(summary.currentPlanComplete).toBe(currentPlan.isComplete);
    expect(summary.strategyComparison?.avalancheMonths).toBe(currentPlan.payoffMonth);
    expect(summary.subscriptionImpact?.monthsEarlier).toBe(
      manualOnlyPlan.payoffMonth - currentPlan.payoffMonth
    );
    expect(summary.subscriptionImpact?.interestSaved).toBeCloseTo(
      manualOnlyPlan.totalInterestPaid - currentPlan.totalInterestPaid
    );
  });

  it("leaves legacy subscription impact unchanged when savings allocation is zero", () => {
    const legacy = buildPlanAssistantSummary(debts, "avalanche", 50, 50);
    const explicitZero = buildPlanAssistantSummary(debts, "avalanche", 50, 50, 0);

    expect(explicitZero).toEqual(legacy);
  });

  it("returns an empty summary when there are no active debts", () => {
    const summary = buildPlanAssistantSummary([], "avalanche", 0, 0);

    expect(summary.targetDebtName).toBeNull();
    expect(summary.strategyComparison).toBeNull();
    expect(summary.debtsAtRiskOfGrowing).toEqual([]);
  });
});
