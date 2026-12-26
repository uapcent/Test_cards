import { heldBy, putInHandsOf } from "../../../data/heldItems.js";
import { createStore } from "../../../lib/store.js";
import { callDevServer } from "../registerShared.js";
import { remember } from "../../../lib/itemShelf.js";

// Changing what a figure has in its hands. It takes it at once and data/held-items.yaml is saved after
// that, one change after another; if one is refused, the figure goes back to the last that was saved.
//   version   counts the changes, for whoever reads heldBy()
//   undo      { id, before, said }, the last change and what there was before it
//   problem   why the last one was not saved
const store = createStore({ version: 0, undo: null, problem: null });
export const useHands = store.use;

const recentItems = createStore({ slugs: [] }, { key: "recent-held-items" });
export const useRecentItems = () => recentItems.use().slugs;

const saved = new Map();
const newest = new Map();
let sending = Promise.resolve();

const give = (id, hands) => {
  putInHandsOf(id, hands);
  store.set(({ version }) => ({ version: version + 1 }));
};

//   change   { right, left, idle }: only what changes, null to take it away
//   said     what the change was, to offer to undo it; without it, it cannot be undone
export function changeHands({ id, name, theme }, change, said) {
  const before = heldBy(id);
  if (!saved.has(id)) saved.set(id, before);
  give(id, { ...before, ...change });
  const now = heldBy(id);
  newest.set(id, now);
  store.set({ undo: said ? { id, before, said } : null, problem: null });

  sending = sending.then(async () => {
    try {
      await callDevServer("held-items", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...now, name, theme }) });
      saved.set(id, now);
    } catch (problem) {
      // a later change waiting has all that it holds, so that one decides
      if (newest.get(id) !== now) return;
      give(id, saved.get(id));
      store.set(({ undo }) => ({ undo: undo?.id === id ? null : undo, problem: `${name} (${id}) was not saved: ${problem.message}` }));
    }
  });
  return sending;
}

export function putInHand(figure, side, item) {
  recentItems.set(({ slugs }) => ({ slugs: remember(slugs, item.slug) }));
  return changeHands(figure, { [side]: item.slug }, `${item.label} in the ${side} hand.`);
}

export const emptyHand = (figure, side) => changeHands(figure, { [side]: null }, `Nothing in the ${side} hand.`);

export function swapHands(figure) {
  const { right = null, left = null } = heldBy(figure.id);
  return changeHands(figure, { right: left, left: right }, "Hands swapped.");
}

export function undoHands(figure) {
  const { undo } = store.get();
  if (undo?.id === figure.id) return changeHands(figure, { right: null, left: null, idle: null, ...undo.before });
}
