// Finding a figure among the 3D ones: what the search looks at, the filters, the orders. Nothing here
// knows React or the page's address, so tests/ can try it by itself.

// The notes of a build that make a figure look different from the real one
export const LOOKS_WRONG = ["missing", "standIn", "plain"];
// A print taken from a photo says how well it matches, up to 1. Below this it is worth a look; it can
// still be a good one
export const WEAK = 0.9;

const wrongNotes = figure => (figure.notes ?? []).filter(note => LOOKS_WRONG.includes(note.kind));
export const hasModel = figure => !figure.flat && !figure.error;
export const isExact = figure => hasModel(figure) && wrongNotes(figure).length === 0;
export const isWeak = figure => figure.match !== null && figure.match < WEAK;
export const isChecked = figure => figure.check === "same" && !figure.marked;

// A figure of the index with all that the page says of it
//   entry   from assets/figures_3d/index.json
//   card    { name, label, theme, themeKey, image, thumbnail }, what the collection says of it
//   held    the items in its hands, { right, left }, each { slug, name } or nothing
//   marked  whether it was marked by hand
//   check   "same" if it was looked at and is still that model, "changed" if it was built again since
export function describeFigure({ id, entry, card, held = {}, marked = false, check }) {
  const matches = (entry.notes ?? []).map(note => note.match).filter(match => typeof match === "number");
  const holds = [held.right, held.left].filter(Boolean);
  const words = [card.name, card.label, id, card.theme, ...holds.flatMap(item => [item.name, item.slug]), ...(entry.notes ?? []).flatMap(note => [note.part, note.name])];
  return { ...entry, ...card, id, holds, marked, check, match: matches.length > 0 ? Math.min(...matches) : null, text: words.filter(Boolean).join(" ").toLowerCase() };
}

export const FILTERS = {
  all: { label: "All", has: () => true },
  "to-check": { label: "To check", has: figure => hasModel(figure) && !isChecked(figure) },
  marked: { label: "Marked", has: figure => figure.marked },
  "not-exact": { label: "Not exact", has: figure => !figure.flat && !isExact(figure) },
  "weak-print": { label: "Weak print", has: isWeak },
  "empty-hands": { label: "Empty hands", has: figure => hasModel(figure) && figure.holds.length === 0 },
  picture: { label: "Picture only", has: figure => !!figure.flat }
};

const byId = (a, b) => a.id.localeCompare(b.id, "en", { numeric: true });
export const ORDERS = {
  id: { label: "ID", compare: byId },
  name: { label: "Name", compare: (a, b) => a.name.localeCompare(b.name) || byId(a, b) },
  // the worst first, and those without one last
  match: { label: "Print match", compare: (a, b) => (a.match ?? 2) - (b.match ?? 2) || byId(a, b) }
};

export function searchFigures(figures, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return figures.filter(figure => words.every(word => figure.text.includes(word)));
}

// What the list shows for a view { q, show, theme, sort }:
//   ordered   all figures in this order, which is what "next" follows
//   shown     those that pass
//   counts    how many each filter would leave, with the same search and theme
export function reviewList(figures, { q, show, theme, sort }) {
  const ordered = [...figures].sort(ORDERS[sort].compare);
  const found = searchFigures(ordered, q).filter(figure => theme === "all" || figure.themeKey === theme);
  const counts = Object.fromEntries(Object.entries(FILTERS).map(([key, { has }]) => [key, found.filter(has).length]));
  return { ordered, shown: found.filter(FILTERS[show].has), counts };
}

// The next one shown after `id`, or before it with -1; null at the end. The open one may not be
// among them, once it is checked for instance, so its place is looked for among all
export function neighbour({ ordered, shown }, id, step) {
  const passes = new Set(shown.map(figure => figure.id));
  const start = ordered.findIndex(figure => figure.id === id);
  for (let at = start + step; at >= 0 && at < ordered.length; at += step) if (passes.has(ordered[at].id)) return ordered[at].id;
  return null;
}

// How many figures have a note about each part, by the part's number
export function countParts(figures) {
  const count = new Map();
  for (const { notes = [] } of figures) for (const part of new Set(notes.map(note => note.part))) count.set(part, (count.get(part) ?? 0) + 1);
  return count;
}

// ---------- the page's address ----------

// #/figures-3d?id=njo0009&q=katana&show=not-exact&theme=ninjago&sort=match
export const PLAIN_VIEW = { id: null, q: "", show: "all", theme: "all", sort: "id" };

export function readView(hash) {
  const asked = new URLSearchParams(hash.split("?")[1] ?? "");
  const view = Object.fromEntries(Object.entries(PLAIN_VIEW).map(([key, plain]) => [key, asked.get(key) ?? plain]));
  if (!Object.hasOwn(FILTERS, view.show)) view.show = PLAIN_VIEW.show;
  if (!Object.hasOwn(ORDERS, view.sort)) view.sort = PLAIN_VIEW.sort;
  return view;
}

export function writeView(view) {
  const asked = new URLSearchParams();
  for (const [key, plain] of Object.entries(PLAIN_VIEW)) if (view[key] && view[key] !== plain) asked.set(key, view[key]);
  const text = asked.toString();
  return `#/figures-3d${text ? `?${text}` : ""}`;
}
