import { useState } from "react";
import { callDevServer } from "./registerShared.js";
import { themeText } from "./registerYaml.js";

// Writes files in data/ straight into the project, through the dev server.
//   files     [{ name: "marvel", text }]: whole files, as they should become
//   onSaved   runs before the page loads again, which it does to read them anew
//   disabled  why it cannot be saved yet
// The server turns it down if a file is no longer the one this page started from, so nothing
// changed elsewhere meanwhile is lost. Git has the earlier version of whatever is saved.
export default function SaveFiles({ files, onSaved, disabled }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = JSON.stringify({ files: files.map(({ name, text }) => ({ name, text, before: themeText(name) })) });
      await callDevServer("save", { method: "POST", headers: { "Content-Type": "application/json" }, body });
      onSaved?.();
      // Vite does it by itself when a file it uses changes; this is for when it does not
      setTimeout(() => window.location.reload(), 1200);
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  };

  const names = files.map(file => `${file.name}.yaml`).join(", ");
  return (
    <>
      <button type="button" className="ed-button ed-button--primary" disabled={busy || !!disabled || files.length === 0} title={names} onClick={save}>
        {busy ? "Saving…" : "Save"}
      </button>
      {(error || disabled || names) && <span className={error ? "ed-hint ed-hint--warn" : "ed-hint"} role="status">{error ?? (disabled || names)}</span>}
    </>
  );
}
