import saved from "../../data/held-items.yaml";

const held = { ...saved };

// What a figure has in its hands (data/held-items.yaml), by its BrickLink ID: { right, left },
// each the name of an item, or nothing. With `idle` it stands otherwise than it would by itself: "weapon" is
// ready to use it, "personality" its own way
export const heldBy = id => held[id] ?? {};

// What everyone holds, for counting which things are used most
export const everyoneHolds = () => Object.values(held);

// Gives it other things until the page loads again. Only the 3D figures page does, which saves them too
export function putInHandsOf(id, { right, left, idle }) {
  if (right || left) held[id] = { ...(right && { right }), ...(left && { left }), ...(idle && { idle }) };
  else delete held[id];
}

// Under `npm run dev`, a change of the file loads the page again, unless the page made it itself
if (import.meta.hot) {
  const inWords = all => JSON.stringify(Object.entries(all).map(([id, { right, left, idle }]) => `${id} ${right} ${left} ${idle}`).sort());
  import.meta.hot.accept("../../data/held-items.yaml", next => {
    if (next && inWords(next.default) !== inWords(held)) window.location.reload();
  });
}
