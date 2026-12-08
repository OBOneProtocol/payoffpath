import { useId, useState } from "react";

interface DeleteDataControlProps {
  onDelete: () => void;
}

/**
 * Two-step delete: the first click only reveals the confirmation, so a stray
 * click can't wipe someone's plan.
 */
export function DeleteDataControl({ onDelete }: DeleteDataControlProps) {
  const [confirming, setConfirming] = useState(false);
  const promptId = useId();

  if (!confirming) {
    return (
      <div className="delete-data">
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirming(true)}>
          Delete all my data
        </button>
      </div>
    );
  }

  return (
    <div className="delete-data" role="group" aria-labelledby={promptId}>
      <p id={promptId}>
        This removes your debts, subscriptions and settings from this browser. It
        can't be undone.
      </p>
      <div className="delete-data-actions">
        <button
          type="button"
          className="btn btn-danger btn-small"
          onClick={() => {
            setConfirming(false);
            onDelete();
          }}
        >
          Yes, delete everything
        </button>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
}
