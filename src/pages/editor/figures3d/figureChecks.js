import { createStore } from "../../../lib/store.js";
import { callDevServer } from "../registerShared.js";

// Which figures were looked at and are right: { njo0007: "same" }, or "changed" once the model was built
// again and is another. The dev server keeps them in scripts/figure-checks.json.
const store = createStore({ states: {}, error: null });
export const useFigureChecks = store.use;

export const readChecks = () =>
  callDevServer("figure-checks").then(
    states => store.set({ states }),
    problem => store.set({ error: problem.message })
  );

// Says that a figure looks right, or takes that back. Whether it was saved
export async function checkFigure(id, right) {
  try {
    const states = await callDevServer("figure-checks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, right }) });
    store.set({ states, error: null });
    return true;
  } catch (problem) {
    store.set({ error: `Not saved: ${problem.message}` });
    return false;
  }
}

// One that is marked as wrong is not checked any more. The server does the same when it saves the mark
export function forgetChecks(ids) {
  const { states } = store.get();
  const gone = ids.filter(id => states[id]);
  if (gone.length > 0) store.set({ states: Object.fromEntries(Object.entries(states).filter(([id]) => !gone.includes(id))) });
}
