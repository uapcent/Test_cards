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

// Whether there is a model worth showing
export const hasModel = entry => !!entry && !entry.error && !entry.flat;
