import { orderDebts, simulatePayoff } from "./payoff";
import { splitMonthlyAllocation } from "./monthlyAllocation";
import type { Debt, PayoffStrategy } from "./types";

export interface StrategyComparison {
  lowerInterestStrategy: PayoffStrategy | "tie" | "not-comparable";
  interestDifference: number;
  avalancheMonths: number;
  snowballMonths: number;
  avalancheComplete: boolean;
  snowballComplete: boolean;
}

export interface SubscriptionImpact {
  interestSaved: number;
  monthsEarlier: number;
}

export interface PlanAssistantSummary {
  targetDebtName: string | null;
  targetReason: string | null;
  currentPlanComplete: boolean;
  debtsAtRiskOfGrowing: string[];
  strategyComparison: StrategyComparison | null;
  subscriptionImpact: SubscriptionImpact | null;
}

/**
 * Builds deterministic, provider-independent guidance from the same local
 * calculation engine used by the payoff summary. It deliberately has no
 * network, model-provider, credential, or autonomous-action dependency.
 */
export function buildPlanAssistantSummary(
  debts: Debt[],
  strategy: PayoffStrategy,
  manualExtra: number,
  freedFromSubscriptions: number,
  requestedMonthlySavings: number = 0
): PlanAssistantSummary {
  const activeDebts = debts.filter((debt) => debt.balance > 0.005);
  if (activeDebts.length === 0) {
    return {
      targetDebtName: null,
      targetReason: null,
      currentPlanComplete: true,
      debtsAtRiskOfGrowing: [],
      strategyComparison: null,
      subscriptionImpact: null,
    };
  }

  const totalExtra = manualExtra + freedFromSubscriptions;
  const currentAllocation = splitMonthlyAllocation(totalExtra, requestedMonthlySavings);
  const currentPlan = simulatePayoff(activeDebts, strategy, currentAllocation.extraForDebt);
  const avalanche = simulatePayoff(activeDebts, "avalanche", currentAllocation.extraForDebt);
  const snowball = simulatePayoff(activeDebts, "snowball", currentAllocation.extraForDebt);
  const target = orderDebts(activeDebts, strategy)[0];
  const interestDifference = Math.abs(
    avalanche.totalInterestPaid - snowball.totalInterestPaid
  );

  let lowerInterestStrategy: StrategyComparison["lowerInterestStrategy"] =
    avalanche.isComplete && snowball.isComplete ? "tie" : "not-comparable";
  if (
    avalanche.isComplete &&
    snowball.isComplete &&
    interestDifference >= 0.01
  ) {
    lowerInterestStrategy =
      avalanche.totalInterestPaid < snowball.totalInterestPaid ? "avalanche" : "snowball";
  }

  let subscriptionImpact: SubscriptionImpact | null = null;
  if (freedFromSubscriptions > 0) {
    const withoutSubscriptionAllocation = splitMonthlyAllocation(
      manualExtra,
      requestedMonthlySavings
    );
    const withoutSubscriptionMoney = simulatePayoff(
      activeDebts,
      strategy,
      withoutSubscriptionAllocation.extraForDebt
    );
    if (currentPlan.isComplete && withoutSubscriptionMoney.isComplete) {
      subscriptionImpact = {
        interestSaved: Math.max(
          0,
          withoutSubscriptionMoney.totalInterestPaid - currentPlan.totalInterestPaid
        ),
        monthsEarlier: Math.max(
          0,
          withoutSubscriptionMoney.payoffMonth - currentPlan.payoffMonth
        ),
      };
    }
  }

  return {
    targetDebtName: target.name,
    targetReason:
      strategy === "avalanche"
        ? "It has the highest APR in your current plan."
        : "It has the smallest balance in your current plan.",
    currentPlanComplete: currentPlan.isComplete,
    debtsAtRiskOfGrowing: activeDebts
      .filter(
        (debt) =>
          debt.apr > 0 && debt.minPayment <= debt.balance * (debt.apr / 100 / 12)
      )
      .map((debt) => debt.name),
    strategyComparison: {
      lowerInterestStrategy,
      interestDifference,
      avalancheMonths: avalanche.payoffMonth,
      snowballMonths: snowball.payoffMonth,
      avalancheComplete: avalanche.isComplete,
      snowballComplete: snowball.isComplete,
    },
    subscriptionImpact,
  };
}
