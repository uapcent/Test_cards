import saved from "../../data/faces.yaml";

const chosen = { ...saved };
const inWords = all => JSON.stringify(Object.entries(all ?? {}).map(([id, { front, fight }]) => `${id} ${front} ${fight}`).sort());
// under `npm run dev`: what the file may say because of this page, as in heldItems.js
let expected = import.meta.hot ? [inWords(chosen)] : null;

// For a figure whose head has two faces, by its BrickLink ID: which is in front and which it fights with
// (data/faces.yaml), { front, fight }, each 1 or 2. Which heads have two is in the index of the models
export const facesOf = id => ({ front: 1, fight: 2, ...chosen[id] });

// Gives it others until the page loads again. Only the 3D figures page does, which saves them too
export function setFacesOf(id, { front, fight }) {
  if (front === 2 || fight === 1) chosen[id] = { ...(front === 2 && { front }), ...(fight === 1 && { fight }) };
  else delete chosen[id];
  expected?.push(inWords(chosen));
}

if (import.meta.hot) {
  import.meta.hot.accept("../../data/faces.yaml", next => {
    if (!next) return;
    const at = expected.indexOf(inWords(next.default));
    if (at < 0) window.location.reload();
    else expected = expected.slice(at);
  });
}
