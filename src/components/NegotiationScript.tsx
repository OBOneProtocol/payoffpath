import { useId, useMemo, useState } from "react";
import type { Debt } from "../engine/types";

interface NegotiationScriptProps {
  debts: Debt[];
}

/**
 * Generates a plain-text draft script the user can read on a call or paste
 * into a chat with their own card issuer. This tool never places calls,
 * sends emails, or contacts any institution itself — it only produces text
 * for the person to review, edit, and use however they choose.
 */
export function NegotiationScript({ debts }: NegotiationScriptProps) {
  const [selectedId, setSelectedId] = useState(debts[0]?.id ?? "");
  const [tenureYears, setTenureYears] = useState(2);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied">("idle");
  const headingId = useId();

  const selectedDebt = debts.find((d) => d.id === selectedId) ?? debts[0];

  const script = useMemo(() => {
    if (!selectedDebt) return "";
    return `Hi, I've been a cardholder for about ${tenureYears} year${tenureYears === 1 ? "" : "s"} on my ${selectedDebt.name} account, and I've kept up with payments. I'm reviewing my accounts and my current APR is ${selectedDebt.apr}%. Is there a lower-rate offer, hardship program, or loyalty discount available for my account? I'd also like to ask about waiving any recent fees. If a retention or hardship team handles this, could you transfer me? Thank you for your time.`;
  }, [selectedDebt, tenureYears]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(script);
      setCopyStatus("copied");
      setTimeout(() => setCopyStatus("idle"), 2000);
    } catch {
      // Clipboard access can be blocked by the browser; the text is still
      // visible on-screen for the user to select and copy manually.
    }
  }

  if (debts.length === 0) {
    return (
      <div className="card">
        <h2>Negotiation script generator</h2>
        <p className="empty-state">Add a debt above to generate a draft script for that account.</p>
      </div>
    );
  }

  return (
    <div className="card" aria-labelledby={headingId}>
      <h2 id={headingId}>Negotiation script generator</h2>
      <p className="card-subtitle">
        Create a draft to review, edit, and use on your own call or chat. PayoffPath does not send
        it or contact the issuer.
      </p>

      <div className="field-grid">
        <label className="field">
          <span>Which debt?</span>
          <select value={selectedDebt?.id} onChange={(e) => setSelectedId(e.target.value)}>
            {debts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Years as a customer</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={tenureYears}
            onChange={(e) => setTenureYears(Math.max(0, Number(e.target.value) || 0))}
          />
        </label>
      </div>

      <textarea className="script-output" readOnly value={script} aria-label="Generated negotiation script" rows={6} />

      <button type="button" className="btn btn-secondary" onClick={handleCopy}>
        {copyStatus === "copied" ? "Copied!" : "Copy script"}
      </button>
    </div>
  );
}
