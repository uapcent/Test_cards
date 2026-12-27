import { facesOf, setFacesOf } from "../../../data/faces.js";
import { createStore } from "../../../lib/store.js";
import { callDevServer } from "../registerShared.js";

// Choosing the faces of a figure, saved in data/faces.yaml one change after another. If one is refused, the
// figure goes back to what the file says.
//   version   counts the changes, for whoever reads facesOf()
//   problem   why the last one was not saved
const store = createStore({ version: 0, problem: null });
export const useFaces = store.use;

const saved = new Map();
const newest = new Map();
let sending = Promise.resolve();

const give = (id, faces, problem = null) => {
  setFacesOf(id, faces);
  store.set(({ version }) => ({ version: version + 1, problem }));
};

//   change   { front, fight }, or one of them
export function changeFaces({ id, name, theme }, change) {
  const before = facesOf(id);
  if (!saved.has(id)) saved.set(id, before);
  const now = { ...before, ...change };
  newest.set(id, now);
  give(id, now);

  sending = sending.then(async () => {
    try {
      await callDevServer("faces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...now, name, theme }) });
      saved.set(id, now);
    } catch (problem) {
      // a later change waiting says both, so that one decides
      if (newest.get(id) === now) give(id, saved.get(id), `${name} (${id}) was not saved: ${problem.message}`);
    }
  });
  return sending;
}
