import { useId, useMemo } from "react";
import type { Debt, PayoffStrategy } from "../engine/types";
import { buildPlanAssistantSummary } from "../engine/planAssistant";
import { formatCurrencyPrecise } from "../utils/format";

interface PlanAssistantProps {
  debts: Debt[];
  strategy: PayoffStrategy;
  manualExtra: number;
  freedFromSubscriptions: number;
  requestedMonthlySavings: number;
}

export function PlanAssistant({
  debts,
  strategy,
  manualExtra,
  freedFromSubscriptions,
  requestedMonthlySavings,
}: PlanAssistantProps) {
  const headingId = useId();
  const summary = useMemo(
    () =>
      buildPlanAssistantSummary(
        debts,
        strategy,
        manualExtra,
        freedFromSubscriptions,
        requestedMonthlySavings
      ),
    [debts, strategy, manualExtra, freedFromSubscriptions, requestedMonthlySavings]
  );

  if (!summary.targetDebtName || !summary.strategyComparison) {
    return null;
  }

  const comparison = summary.strategyComparison;
  const strategyText =
    comparison.lowerInterestStrategy === "not-comparable"
      ? "The strategies are not comparable because at least one does not finish within the 100-year calculation limit."
      : comparison.lowerInterestStrategy === "tie"
      ? "Both strategies have nearly the same estimated interest cost for these inputs."
      : `${
          comparison.lowerInterestStrategy === "avalanche" ? "Avalanche" : "Snowball"
        } has about ${formatCurrencyPrecise(comparison.interestDifference)} less estimated interest in this model.`;

  return (
    <section className="card assistant-card" aria-labelledby={headingId}>
      <div className="assistant-heading">
        <h2 id={headingId}>Private plan assistant</h2>
        <span className="local-badge">Runs locally</span>
      </div>
      <p className="card-subtitle">
        Automated, rule-based guidance from your current inputs. It does not use external AI,
        upload data, or take action for you.
      </p>

      <ul className="assistant-insights">
        <li>
          <strong>Current focus: {summary.targetDebtName}.</strong>{" "}
          {summary.targetReason}
        </li>
        <li>
          <strong>Strategy check.</strong> {strategyText} Avalanche estimates{" "}
          {comparison.avalancheComplete
            ? `${comparison.avalancheMonths} months`
            : "more than 100 years"}
          ; snowball estimates{" "}
          {comparison.snowballComplete
            ? `${comparison.snowballMonths} months`
            : "more than 100 years"}
          .
        </li>
        {summary.debtsAtRiskOfGrowing.length > 0 && (
          <li className="assistant-warning">
            <strong>Payment check.</strong> The starting minimum may not cover one month of
            interest for: {summary.debtsAtRiskOfGrowing.join(", ")}. Verify the statement
            minimum and try a higher payment.
          </li>
        )}
        {!summary.currentPlanComplete && (
          <li className="assistant-warning">
            <strong>Plan check.</strong> These inputs do not reach zero within the
            calculator's 100-year limit. Review the balances, APRs, and payment amount.
          </li>
        )}
        {summary.subscriptionImpact && (
          <li>
            <strong>Subscription effect.</strong> With the{" "}
            {formatCurrencyPrecise(freedFromSubscriptions)}/month of cash flow you marked as freed
            included, this estimate is shorter by {summary.subscriptionImpact.monthsEarlier} month
            {summary.subscriptionImpact.monthsEarlier === 1 ? "" : "s"} and avoids about{" "}
            {formatCurrencyPrecise(summary.subscriptionImpact.interestSaved)} in modeled interest.
          </li>
        )}
      </ul>
      <p className="field-hint">
        Educational estimates only. Verify the numbers and decide what fits your situation.
      </p>
    </section>
  );
}
