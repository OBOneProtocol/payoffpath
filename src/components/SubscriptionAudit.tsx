import { useId, useState } from "react";
import { formatCurrency, formatCurrencyPrecise } from "../utils/format";
import { MAX_AMOUNT } from "../utils/limits";

export interface Subscription {
  id: string;
  name: string;
  monthlyCost: number;
  cancelled: boolean;
}

interface SubscriptionAuditProps {
  subscriptions: Subscription[];
  onAdd: (subscription: Subscription) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
}

/**
 * A checklist for spotting forgotten or unused recurring charges. This tool
 * never connects to a bank or email account — it only tracks what the user
 * types in, so they can decide for themselves what to cancel and manually
 * redirect the freed amount into their extra monthly payment above.
 */
export function SubscriptionAudit({ subscriptions, onAdd, onToggle, onRemove }: SubscriptionAuditProps) {
  const [name, setName] = useState("");
  const [cost, setCost] = useState("");
  const [error, setError] = useState<string | null>(null);
  const headingId = useId();

  const freedPerMonth = subscriptions
    .filter((s) => s.cancelled)
    .reduce((sum, s) => sum + s.monthlyCost, 0);

  function addSubscription(e: React.FormEvent) {
    e.preventDefault();
    const costNum = Number(cost);
    if (!name.trim()) {
      setError("Give this subscription a name.");
      return;
    }
    if (!Number.isFinite(costNum) || costNum <= 0) {
      setError("Monthly cost must be a number greater than 0.");
      return;
    }
    if (costNum > MAX_AMOUNT) {
      setError(`Monthly cost can't be more than ${formatCurrency(MAX_AMOUNT)}.`);
      return;
    }
    onAdd({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      monthlyCost: costNum,
      cancelled: false,
    });
    setName("");
    setCost("");
    setError(null);
  }

  return (
    <div className="card" aria-labelledby={headingId}>
      <h2 id={headingId}>Subscription audit</h2>
      <p className="card-subtitle">
        List recurring charges, check off the ones you're cancelling, and put that freed money
        toward your extra monthly payment.
      </p>

      <form onSubmit={addSubscription} className="subscription-form" noValidate>
        <label className="field">
          <span>Subscription name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Streaming service" autoComplete="off" />
        </label>
        <label className="field">
          <span>Monthly cost ($)</span>
          <input type="number" inputMode="decimal" min={0} max={MAX_AMOUNT} step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="15.99" />
        </label>
        <button type="submit" className="btn btn-secondary">
          Add
        </button>
      </form>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {subscriptions.length > 0 && (
        <>
          <ul className="subscription-list" aria-label="Tracked subscriptions">
            {subscriptions.map((s) => (
              <li key={s.id} className="subscription-item">
                <label className="checkbox-label">
                  <input type="checkbox" checked={s.cancelled} onChange={() => onToggle(s.id)} />
                  <span className={s.cancelled ? "strikethrough" : ""}>
                    {s.name} — {formatCurrencyPrecise(s.monthlyCost)}/mo
                  </span>
                </label>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => onRemove(s.id)} aria-label={`Remove ${s.name}`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <p className="freed-total" aria-live="polite">
            Freed so far: <strong>{formatCurrencyPrecise(freedPerMonth)}/month</strong>
          </p>
        </>
      )}
    </div>
  );
}
