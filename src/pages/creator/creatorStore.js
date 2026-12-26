import { createStore } from "../../lib/store.js";
import { cleanName, sameRecipe } from "./recipe.js";

// The character being put together, and the ones that were saved. Both stay in the browser, apart from each other, and
// neither has anything to do with the collection or the packs.

const UNDOS = 60;
const SAVED = "creator-saved";

//   recipe, worn   as in recipe.js; no recipe until the first is chosen
//   name           as typed, which may be nothing
//   locked         the slots that Random leaves alone
//   past           what was before each change, the last at the end; only until the page is closed
const draft = createStore({ name: "", recipe: null, worn: null, locked: [], past: [] }, { key: "creator-draft", save: ({ name, recipe, worn, locked }) => ({ name, recipe, worn, locked }) });
export const useDraft = draft.use;
export const getDraft = draft.get;

// The next character, { recipe, worn }. With a name it is another one altogether, and undoing it brings the
// name of before back too
export function change({ recipe, worn = null }, name) {
  const now = draft.get();
  if (now.recipe && sameRecipe(recipe, now.recipe) && name === undefined) return;
  const before = { recipe: now.recipe, worn: now.worn, ...(name !== undefined && { name: now.name }) };
  draft.set({ recipe, worn, ...(name !== undefined && { name }), past: now.recipe ? [...now.past, before].slice(-UNDOS) : now.past });
}

export function undo() {
  const { past } = draft.get();
  if (past.length > 0) draft.set({ ...past.at(-1), past: past.slice(0, -1) });
}

// Back to a recipe that was there before, since what came after it cannot be shown
export function takeBack(recipe) {
  const { past } = draft.get();
  const at = past.findLastIndex(each => each.recipe === recipe);
  draft.set(at < 0 ? { recipe } : { ...past[at], past: past.slice(0, at) });
}

export const rename = name => draft.set({ name });
export const toggleLock = slot => draft.set(({ locked }) => ({ locked: locked.includes(slot) ? locked.filter(each => each !== slot) : [...locked, slot] }));

// ---------- the saved ones ----------

// [{ key, name, recipe }], the newest first
const saved = createStore({ characters: [] }, { key: SAVED });
export const useSaved = () => saved.use().characters;

const inBrowser = () => {
  try {
    const { characters } = JSON.parse(localStorage.getItem(SAVED) ?? "{}");
    return Array.isArray(characters) ? characters : [];
  } catch {
    return null;
  }
};
// what another tab saves is here as well, or the next save here would lose it
globalThis.window?.addEventListener("storage", event => event.key === SAVED && saved.set({ characters: inBrowser() ?? [] }));

// Whether the browser kept it: it can be told not to, or be full
function write(characters) {
  saved.set({ characters });
  const kept = inBrowser();
  return !!kept && kept.length === characters.length && characters.every((each, at) => kept[at].key === each.key && kept[at].name === each.name);
}

const nameFor = (name, characters) => {
  const taken = new Set(characters.map(each => each.name));
  if (!taken.has(name)) return name;
  // after "Kai 2" comes "Kai 3", if there is a Kai
  const before = name.replace(/ \d+$/, "");
  const plain = taken.has(before) ? before : name;
  let number = 2;
  while (taken.has(`${plain} ${number}`)) number += 1;
  return `${plain} ${number}`;
};

// Never in the place of another: one with the same name gets a number. Returns { name, kept, already }, where `already`
// says that this very character was there.
export function save(name, recipe) {
  const { characters } = saved.get();
  if (characters.some(each => each.name === name && sameRecipe(each.recipe, recipe))) return { name, kept: true, already: true };
  const given = nameFor(name, characters);
  const key = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  return { name: given, kept: write([{ key, name: given, recipe }, ...characters]) };
}

export function renameSaved(key, name) {
  const { characters } = saved.get();
  const wanted = cleanName(name);
  if (!wanted) return true;
  const others = characters.filter(each => each.key !== key);
  return write(characters.map(each => (each.key === key ? { ...each, name: nameFor(wanted, others) } : each)));
}

// Returns what brings it back
export function remove(key) {
  const { characters } = saved.get();
  const at = characters.findIndex(each => each.key === key);
  if (at < 0) return () => {};
  write(characters.toSpliced(at, 1));
  return () => write(saved.get().characters.toSpliced(at, 0, characters[at]));
}
