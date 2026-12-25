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

export function loadItemIndex() {
  items ??= fetch(`${import.meta.env.BASE_URL}figures_3d/items/index.json`, { cache: "no-cache" })
    .then(response => (response.headers.get("content-type")?.includes("json") ? response.json() : {}))
    .catch(() => ({}));
  return items;
}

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
