import { useState } from "react";
import type { PayoffStrategy } from "../engine/types";
import { splitMonthlyAllocation } from "../engine/monthlyAllocation";
import { formatCurrency, formatCurrencyPrecise } from "../utils/format";
import { MAX_AMOUNT } from "../utils/limits";

interface StrategyPickerProps {
  strategy: PayoffStrategy;
  onChange: (strategy: PayoffStrategy) => void;
  extraPerMonth: number;
  onExtraChange: (value: number) => void;
  monthlySavingsAllocation: number;
  onMonthlySavingsChange: (value: number) => void;
  extraPoolPerMonth: number;
}

export function StrategyPicker({
  strategy,
  onChange,
  extraPerMonth,
  onExtraChange,
  monthlySavingsAllocation,
  onMonthlySavingsChange,
  extraPoolPerMonth,
}: StrategyPickerProps) {
  const allocation = splitMonthlyAllocation(
    extraPoolPerMonth,
    monthlySavingsAllocation
  );

  const [error, setError] = useState<string | null>(null);

  // Values over the cap are rejected and the previous amount is kept.
  function parseAmount(rawValue: string, label: string): number | null {
    const parsed = Number(rawValue);
    if (Number.isFinite(parsed) && parsed > MAX_AMOUNT) {
      setError(`${label} can't be more than ${formatCurrency(MAX_AMOUNT)} a month.`);
      return null;
    }
    setError(null);
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  }

  function updateExtraPayment(rawValue: string) {
    const value = parseAmount(rawValue, "Extra payment");
    if (value !== null) onExtraChange(value);
  }

  function updateMonthlySavings(rawValue: string) {
    const value = parseAmount(rawValue, "Savings allocation");
    if (value !== null) onMonthlySavingsChange(value);
  }

  return (
    <div className="card">
      <h2>Payoff strategy</h2>
      <fieldset className="strategy-fieldset">
        <legend className="visually-hidden">Choose a payoff strategy</legend>
        <label className={`strategy-option ${strategy === "avalanche" ? "selected" : ""}`}>
          <input
            type="radio"
            name="strategy"
            value="avalanche"
            checked={strategy === "avalanche"}
            onChange={() => onChange("avalanche")}
          />
          <div>
            <strong>Avalanche</strong>
            <p>Pay the highest-APR debt first. Usually saves the most total interest.</p>
          </div>
        </label>
        <label className={`strategy-option ${strategy === "snowball" ? "selected" : ""}`}>
          <input
            type="radio"
            name="strategy"
            value="snowball"
            checked={strategy === "snowball"}
            onChange={() => onChange("snowball")}
          />
          <div>
            <strong>Snowball</strong>
            <p>Pay the smallest balance first. Faster early wins can help motivation.</p>
          </div>
        </label>
      </fieldset>

      <label className="field">
        <span>Extra payment per month ($)</span>
        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={MAX_AMOUNT}
          step="1"
          value={extraPerMonth}
          onChange={(e) => updateExtraPayment(e.target.value)}
        />
      </label>
      <p className="field-hint">
        This amount joins cash flow from subscriptions you mark cancelled to form the modeled
        monthly extra-money pool.
      </p>
      <label className="field">
        <span>Requested monthly savings allocation ($)</span>
        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={MAX_AMOUNT}
          step="0.01"
          value={monthlySavingsAllocation}
          onChange={(e) => updateMonthlySavings(e.target.value)}
        />
      </label>
      <p className="field-hint">
        Savings are a user-selected amount reserved from the modeled extra budget, including
        cash flow from subscriptions marked cancelled. Nothing is moved, and no interest or
        returns are modeled.
      </p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <p className="allocation-summary" aria-live="polite">
        Requested: {formatCurrencyPrecise(allocation.requestedSavings)}/month; modeled as
        savings: {formatCurrencyPrecise(allocation.fundedSavings)}/month; remaining extra for
        debt: {formatCurrencyPrecise(allocation.extraForDebt)}/month.
      </p>
      {allocation.requestedSavings > allocation.fundedSavings && (
        <p className="warning-banner savings-warning" role="status">
          {formatCurrencyPrecise(allocation.fundedSavings)}/month fits in the modeled extra
          pool of {formatCurrencyPrecise(allocation.availablePool)}/month; the remaining{" "}
          {formatCurrencyPrecise(
            allocation.requestedSavings - allocation.fundedSavings
          )}
          /month is not included in this scenario.
        </p>
      )}
    </div>
  );
}
