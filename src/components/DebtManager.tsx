import { useId, useState } from "react";
import type { Debt } from "../engine/types";
import { formatCurrency, formatCurrencyPrecise } from "../utils/format";
import { MAX_AMOUNT, MAX_APR } from "../utils/limits";

const MAX_AMOUNT_LABEL = formatCurrency(MAX_AMOUNT);

interface DebtManagerProps {
  debts: Debt[];
  onAdd: (debt: Debt) => void;
  onRemove: (id: string) => void;
}

/**
 * Lets a visitor add and remove debts entirely in-browser. Nothing typed
 * here is sent anywhere. Debts are saved automatically to this browser's
 * localStorage and can be removed with "Delete all my data".
 */
export function DebtManager({ debts, onAdd, onRemove }: DebtManagerProps) {
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [apr, setApr] = useState("");
  const [minPayment, setMinPayment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const formId = useId();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const balanceNum = Number(balance);
    const aprNum = Number(apr);
    const minPaymentNum = Number(minPayment);

    if (!name.trim()) {
      setError("Give this debt a name so you can recognize it later.");
      return;
    }
    if (!Number.isFinite(balanceNum) || balanceNum < 0) {
      setError("Balance must be a number of 0 or more.");
      return;
    }
    if (balanceNum > MAX_AMOUNT) {
      setError(`Balance can't be more than ${MAX_AMOUNT_LABEL}.`);
      return;
    }
    if (!Number.isFinite(aprNum) || aprNum < 0) {
      setError("APR must be a number of 0 or more (use 0 for a no-interest debt).");
      return;
    }
    if (aprNum > MAX_APR) {
      setError(`APR can't be more than ${MAX_APR}%. Check for a misplaced decimal point (24.99, not 2499).`);
      return;
    }
    if (!Number.isFinite(minPaymentNum) || minPaymentNum <= 0) {
      setError("Minimum payment must be a number greater than 0.");
      return;
    }
    if (minPaymentNum > MAX_AMOUNT) {
      setError(`Minimum payment can't be more than ${MAX_AMOUNT_LABEL}.`);
      return;
    }

    onAdd({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim(),
      balance: balanceNum,
      apr: aprNum,
      minPayment: minPaymentNum,
    });
    setName("");
    setBalance("");
    setApr("");
    setMinPayment("");
    setError(null);
  }

  return (
    <div className="card" aria-labelledby={`${formId}-heading`}>
      <h2 id={`${formId}-heading`}>Your debts</h2>
      <p className="card-subtitle">
        Add each card or loan using a recognizable nickname and the figures from its statement.
      </p>

      <form onSubmit={handleSubmit} className="debt-form" noValidate>
        <div className="field-grid">
          <label className="field">
            <span>Debt name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Main credit card"
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span>Balance ($)</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              max={MAX_AMOUNT}
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              placeholder="3000"
            />
          </label>
          <label className="field">
            <span>APR (%)</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              max={MAX_APR}
              step="0.01"
              value={apr}
              onChange={(e) => setApr(e.target.value)}
              placeholder="24.99"
            />
          </label>
          <label className="field">
            <span>Minimum payment ($/mo)</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              max={MAX_AMOUNT}
              value={minPayment}
              onChange={(e) => setMinPayment(e.target.value)}
              placeholder="90"
            />
          </label>
        </div>

        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary">
          Add debt
        </button>
      </form>

      {debts.length === 0 ? (
        <p className="empty-state">
          No debts added yet. Add one above, or load the demo data to see how it works.
        </p>
      ) : (
        <ul className="debt-list" aria-label="Your added debts">
          {debts.map((debt) => (
            <li key={debt.id} className="debt-list-item">
              <div>
                <strong>{debt.name}</strong>
                <div className="debt-meta">
                  {formatCurrencyPrecise(debt.balance)} balance · {debt.apr}% APR ·{" "}
                  {formatCurrencyPrecise(debt.minPayment)}/mo minimum
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onRemove(debt.id)}
                aria-label={`Remove ${debt.name}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
