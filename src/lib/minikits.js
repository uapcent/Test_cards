import { GROUPS } from "./minikitShow.js";

// The rules of collecting minikits, without the browser or the data: `kits` is the list of them, { id, theme }, and
// `progress` is what is saved, { counts, building }. Only a count is kept of each, since the groups always go on in the
// same order. A count of a kit that is no longer in the list is left alone.

export const countOf = ({ counts }, id) => Math.min(GROUPS, Math.max(0, Math.floor(Number(counts?.[id]) || 0)));

export const isFinished = (progress, id) => countOf(progress, id) === GROUPS;

// The next one to build after a kit was finished: the next of its theme, else the next in the list. Null if there is none
function nextAfter(kits, progress, id) {
  const at = kits.findIndex(kit => kit.id === id);
  const inTurn = [...kits.slice(at + 1), ...kits.slice(0, at + 1)].filter(kit => !isFinished(progress, kit.id));
  return inTurn.find(kit => kit.theme === kits[at]?.theme) ?? inTurn[0] ?? null;
}

// The one whose pieces are found: the one that was chosen, unless it is finished or gone. Null once all are finished
export function buildingOf(kits, progress) {
  const chosen = kits.find(kit => kit.id === progress.building);
  if (chosen && !isFinished(progress, chosen.id)) return chosen;
  return nextAfter(kits, progress, progress.building);
}

// One more piece of the kit being built: what to save, and which `piece` it was, { id, had }. Null if there is none to build.
// A finished kit stays the one chosen: buildingOf() knows which one follows it
export function withPiece(kits, progress) {
  const kit = buildingOf(kits, progress);
  if (!kit) return null;
  const had = countOf(progress, kit.id);
  return { progress: { counts: { ...progress.counts, [kit.id]: had + 1 }, building: kit.id }, piece: { id: kit.id, had } };
}

// Pieces found one after another, those of the same kit together: [{ id, had, added }]
export function byKit(pieces) {
  const kits = [];
  for (const { id, had } of pieces) {
    const kit = kits.find(entry => entry.id === id);
    if (kit) kit.added += 1;
    else kits.push({ id, had, added: 1 });
  }
  return kits;
}

// What may be seen while the piece of an open pack has not been shown yet: as if it were not there
export function withoutPiece(progress, piece) {
  if (!piece) return progress;
  return { ...progress, counts: { ...progress.counts, [piece.id]: piece.had } };
}
