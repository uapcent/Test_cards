import { useEffect, useState } from "react";

// What the last `npm run figures-3d` says of each 3D figure: { njo0009: { rig, flat, notes,
// authors, ... } }. Empty if nothing has been built: a page comes back then instead of a
// file. It is apart from three/, so that reading it does not load the 3D library.
let index = null;

export function loadFigureIndex() {
  index ??= fetch(`${import.meta.env.BASE_URL}figures_3d/index.json`, { cache: "no-cache" })
    .then(response => (response.headers.get("content-type")?.includes("json") ? response.json() : {}))
    // the file names each author once, and the figures by number
    .then(({ authors = [], figures = {} }) =>
      Object.fromEntries(Object.entries(figures).map(([id, entry]) => [id, { ...entry, authors: entry.authors?.map(number => authors[number]) }]))
    )
    .catch(() => ({}));
  return index;
}

// The same for what they hold, from the last `npm run held-items`: { katana: { name, authors, ... } }
let items = null;

const loadPlain = folder =>
  fetch(`${import.meta.env.BASE_URL}figures_3d/${folder}/index.json`, { cache: "no-cache" })
    .then(response => (response.headers.get("content-type")?.includes("json") ? response.json() : {}))
    .catch(() => ({}));

export const loadItemIndex = () => (items ??= loadPlain("items"));

// And for the minikits, from the last `npm run minikits`: { delorean: { sides, bricks, authors, ... } }. `sides` is
// where each of its ten groups comes from
let minikits = null;

export const loadMinikitIndex = () => (minikits ??= loadPlain("minikits"));

// And for the canisters their pieces come in, from the last `npm run canisters`
let canisters = null;

export const loadCanisterIndex = () => (canisters ??= loadPlain("canisters"));

// And for what stands on the board of the arena, from the last `npm run scenery`
let scenery = null;

export const loadSceneryIndex = () => (scenery ??= loadPlain("scenery"));

// After models were built again
export function readFigureIndexAgain() {
  index = items = null;
  return loadFigureIndex();
}

// Whether there is a model worth showing
export const hasModel = entry => !!entry && !entry.error && !entry.flat;

// The list, for a component: null until it is there
export function useFigureIndex() {
  const [found, setFound] = useState(null);
  useEffect(() => {
    let left = false;
    loadFigureIndex().then(all => !left && setFound(all));
    return () => {
      left = true;
    };
  }, []);
  return found;
}
