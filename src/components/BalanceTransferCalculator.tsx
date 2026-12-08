import { useId, useMemo, useState } from "react";
import { balanceTransferBreakeven, MAX_PROMO_MONTHS } from "../engine/payoff";
import { formatCurrency, formatCurrencyPrecise } from "../utils/format";
import { MAX_AMOUNT, MAX_APR } from "../utils/limits";

const MAX_FEE_PERCENT = 100;

/**
 * Lets a user manually explore whether a 0% (or low-APR) balance transfer
 * offer is worth it, purely as a "what-if" calculator. PayoffPath never
 * applies for, initiates, or completes any transfer — the user takes any
 * resulting action themselves, directly with their own card issuer.
 */
export function BalanceTransferCalculator() {
  const [transferAmount, setTransferAmount] = useState(6100);
  const [currentApr, setCurrentApr] = useState(19.4);
  const [monthlyPayment, setMonthlyPayment] = useState(300);
  const [feePercent, setFeePercent] = useState(3);
  const [promoMonths, setPromoMonths] = useState(12);
  const headingId = useId();
  const promoHintId = useId();
  const [error, setError] = useState<string | null>(null);

  // Same handling as before for blank or negative input; values over the cap
  // are rejected with a message and the previous value is kept.
  function updateField(
    rawValue: string,
    setValue: (value: number) => void,
    floor: number,
    max: number,
    tooHighMessage: string
  ) {
    const parsed = Number(rawValue);
    if (Number.isFinite(parsed) && parsed > max) {
      setError(tooHighMessage);
      return;
    }
    setError(null);
    setValue(Number.isFinite(parsed) ? Math.max(floor, parsed) : floor);
  }

  const maxAmountLabel = formatCurrency(MAX_AMOUNT);

  function parsePromoMonths(value: string): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return 1;
    return Math.min(MAX_PROMO_MONTHS, Math.max(1, Math.trunc(parsed)));
  }

  const result = useMemo(() => {
    try {
      return balanceTransferBreakeven(transferAmount, currentApr, monthlyPayment, {
        transferAmount,
        feePercent,
        promoApr: 0,
        promoMonths,
        postPromoApr: currentApr,
      });
    } catch {
      return null;
    }
  }, [transferAmount, currentApr, monthlyPayment, feePercent, promoMonths]);

  return (
    <div className="card" aria-labelledby={headingId}>
      <h2 id={headingId}>Balance transfer calculator</h2>
      <p className="card-subtitle">
        A "what-if" tool only. It doesn't apply for or move any real balance — it just estimates
        whether an offer you're considering could be worth the fee.
      </p>

      <div className="field-grid">
        <label className="field">
          <span>Amount to transfer ($)</span>
          <input type="number" inputMode="decimal" min={0} max={MAX_AMOUNT} value={transferAmount} onChange={(e) => updateField(e.target.value, setTransferAmount, 0, MAX_AMOUNT, `Amount to transfer can't be more than ${maxAmountLabel}.`)} />
        </label>
        <label className="field">
          <span>Current APR (%)</span>
          <input type="number" inputMode="decimal" min={0} max={MAX_APR} value={currentApr} onChange={(e) => updateField(e.target.value, setCurrentApr, 0, MAX_APR, `APR can't be more than ${MAX_APR}%.`)} />
        </label>
        <label className="field">
          <span>Planned monthly payment ($)</span>
          <input type="number" inputMode="decimal" min={1} max={MAX_AMOUNT} value={monthlyPayment} onChange={(e) => updateField(e.target.value, setMonthlyPayment, 1, MAX_AMOUNT, `Monthly payment can't be more than ${maxAmountLabel}.`)} />
        </label>
        <label className="field">
          <span>Transfer fee (%)</span>
          <input type="number" inputMode="decimal" min={0} max={MAX_FEE_PERCENT} value={feePercent} onChange={(e) => updateField(e.target.value, setFeePercent, 0, MAX_FEE_PERCENT, `Transfer fee can't be more than ${MAX_FEE_PERCENT}%.`)} />
        </label>
        <label className="field">
          <span>0% promo window (months)</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_PROMO_MONTHS}
            step={1}
            value={promoMonths}
            aria-describedby={promoHintId}
            onChange={(e) => setPromoMonths(parsePromoMonths(e.target.value))}
          />
          <span id={promoHintId} className="field-hint">
            Enter 1–{MAX_PROMO_MONTHS} months.
          </span>
        </label>
      </div>

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="summary-grid" aria-live="polite">
          <div className="summary-stat">
            <span className="summary-value">{formatCurrencyPrecise(result.feeCost)}</span>
            <span className="summary-label">upfront transfer fee</span>
          </div>
          <div className="summary-stat">
            <span className="summary-value">
              {result.monthsToBreakeven !== null ? `Month ${result.monthsToBreakeven}` : "Not within promo window"}
            </span>
            <span className="summary-label">breakeven point</span>
          </div>
          <div className="summary-stat">
            <span className="summary-value">{formatCurrencyPrecise(result.interestSavedAtPromoEnd)}</span>
            <span className="summary-label">net saved by promo end</span>
          </div>
        </div>
      )}
    </div>
  );
}
