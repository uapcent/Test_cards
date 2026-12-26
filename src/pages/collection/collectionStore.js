import { charactersById, themes } from "../../data/collection.js";
import { createStore } from "../../lib/store.js";

// What the Collection is showing. It survives going to another page; the way of viewing and
// the theme are remembered between visits.
const store = createStore(
  { view: "tokens", theme: "all", filter: "all", figure: themes[0].characters[0].id, variants: {} },
  { key: "collection", save: ({ view, theme }) => ({ view, theme }) }
);

export const useCollection = store.use;
export const show = store.set;

export const FILTERS = [
  { key: "all", label: "All", matches: () => true },
  { key: "owned", label: "Owned", matches: character => character.ownedCount > 0 },
  { key: "missing", label: "Not owned", matches: character => character.ownedCount < character.variants.length },
  { key: "wishlist", label: "Wishlist", matches: character => character.wishlist }
];

// A theme opens on someone of its own: the first you have, or just the first
export function showTheme(key) {
  const { figure } = store.get();
  const theme = themes.find(entry => entry.key === key);
  if (!theme || charactersById.get(figure)?.themeKey === key) return store.set({ theme: key });
  const first = theme.characters.find(character => character.ownedCount > 0) ?? theme.characters[0];
  store.set({ theme: key, figure: first.id });
}

// The variant of a character that is shown, or would be
export const variantOf = character => character.variants[store.get().variants[character.id] ?? character.displayIndex];
export const showVariant = (id, index) => store.set(({ variants }) => ({ variants: { ...variants, [id]: index } }));
