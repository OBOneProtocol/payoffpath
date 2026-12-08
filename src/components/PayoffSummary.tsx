import type { PayoffPlan } from "../engine/types";
import {
  formatCurrency,
  formatCurrencyPrecise,
  formatMonthSpan,
  formatProjectedDate,
} from "../utils/format";

interface PayoffSummaryProps {
  plan: PayoffPlan;
  requestedMonthlySavings: number;
  fundedMonthlySavings: number;
}

export function PayoffSummary({
  plan,
  requestedMonthlySavings,
  fundedMonthlySavings,
}: PayoffSummaryProps) {
  return (
    <section className="card" aria-label="Payoff summary">
      <h2>Your projected payoff</h2>
      {!plan.isComplete ? (
        <>
          <p className="warning-banner" role="alert">
            At the modeled minimum and extra payments, at least one debt balance remains after
            the calculator's 100-year limit. Review the entered balances, APRs, and payment
            amounts to see how changes affect the estimate.
          </p>
          {requestedMonthlySavings > 0 && (
            <p className="field-hint" role="status">
              No payoff-period savings contribution estimate is shown because this plan remains
              incomplete at the calculator's 100-year limit.
            </p>
          )}
        </>
      ) : (
        <>
          <div className="summary-grid">
            <div className="summary-stat">
              <span className="summary-value">{formatMonthSpan(plan.payoffMonth)}</span>
              <span className="summary-label">until debt-free</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">{formatProjectedDate(plan.payoffMonth)}</span>
              <span className="summary-label">projected payoff date</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">{formatCurrency(plan.totalInterestPaid)}</span>
              <span className="summary-label">total interest paid</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">{formatCurrency(plan.totalPaid)}</span>
              <span className="summary-label">total paid, principal + interest</span>
            </div>
          </div>
          {requestedMonthlySavings > 0 && (
            <p className="field-hint savings-contribution">
              Estimated contributions through the projected payoff period:{" "}
              {formatCurrencyPrecise(fundedMonthlySavings)}/month × {plan.payoffMonth} months ={" "}
              {formatCurrencyPrecise(fundedMonthlySavings * plan.payoffMonth)} in modeled
              contributions. This is not an account balance or a guarantee.
            </p>
          )}
        </>
      )}
    </section>
  );
}
