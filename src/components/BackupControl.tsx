import { useId, useRef, useState } from "react";
import { MAX_BACKUP_BYTES, parseBackup, serializeBackup, type Backup } from "../storage/backup";

interface BackupControlProps {
  current: Omit<Backup, "version">;
  onImport: (data: Omit<Backup, "version">) => void;
}

/**
 * Export your numbers to a JSON file and load them back later. Both
 * directions stay on this device: the export is a local download and the
 * import reads the chosen file in the browser.
 */
export function BackupControl({ current, onImport }: BackupControlProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  function handleExport() {
    const blob = new Blob([serializeBackup(current)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "payoffpath-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setMessage({ kind: "ok", text: "Backup downloaded." });
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setMessage({ kind: "error", text: "That file is too large to be a PayoffPath backup." });
    } else {
      let text = "";
      try {
        text = await file.text();
      } catch {
        setMessage({ kind: "error", text: "That file couldn't be read." });
        if (fileRef.current) fileRef.current.value = "";
        return;
      }
      const result = parseBackup(text);
      if (result.ok) {
        onImport({
          debts: result.data.debts,
          subscriptions: result.data.subscriptions,
          manualExtra: result.data.manualExtra,
        });
        setMessage({ kind: "ok", text: "Backup loaded. Your saved numbers were replaced." });
      } else {
        setMessage({ kind: "error", text: `${result.error} Your current data was not changed.` });
      }
    }
    // Allow picking the same file again after an error.
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="backup-control" role="group" aria-label="Back up your data">
      <p>
        Save your debts, subscriptions and extra payment to a file, or load a file you saved
        earlier. Loading a file replaces what is saved here.
      </p>
      <div className="delete-data-actions">
        <button type="button" className="btn btn-secondary btn-small" onClick={handleExport}>
          Export backup
        </button>
        <label htmlFor={inputId}>Import backup</label>
        <input
          id={inputId}
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
      </div>
      {message && (
        <p className="field-hint" role={message.kind === "error" ? "alert" : "status"}>
          {message.text}
        </p>
      )}
    </div>
  );
}
