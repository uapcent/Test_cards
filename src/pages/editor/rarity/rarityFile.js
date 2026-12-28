import { callDevServer } from "../registerShared.js";

// data/rarity.yaml, read and written through the dev server. Answers come faster than files are
// written, so only one save is under way at a time and the newest text goes next. The server turns
// a save down if the file is no longer what this page last saw.
let known = null;
let next = null;
let busy = false;

export async function loadRarity() {
  const { text } = await callDevServer("rarity");
  known = text;
  next = null;
  return text;
}

export async function saveRarity(text, onError) {
  next = text;
  if (busy) return;
  busy = true;
  try {
    while (next !== null) {
      const sending = next;
      next = null;
      if (sending === known) continue;
      const body = JSON.stringify({ files: [{ name: "rarity", before: known, text: sending }] });
      await callDevServer("save", { method: "POST", headers: { "Content-Type": "application/json" }, body });
      known = sending;
    }
  } catch (problem) {
    next = null;
    onError(problem.message);
  } finally {
    busy = false;
  }
}
