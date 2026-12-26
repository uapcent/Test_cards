import { parseDocument } from "yaml";
import { OUTPUT } from "./useYamlDoc.js";

// Every theme file as written on disk, by theme key. Read raw so the file comes back out
// the way it went in, comments and all. Not rarity.yaml: the page that saves it does so after every
// few answers, and a file used here loads the page again when it changes.
const files = import.meta.glob(["../../../data/*.yaml", "!**/rarity.yaml"], { query: "?raw", import: "default", eager: true });
export const themeText = key => files[`../../../data/${key}.yaml`] ?? "";

// What a figure written to a theme file looks like, in the order the files keep: the label
// first when there is one, then the picture, then the flags and the facts.
function variantNode(doc, entry) {
  const fields = {};
  if (entry.label) fields.label = entry.label;
  fields.image = entry.image;
  fields.owned = !!entry.owned;
  if (entry.wishlist && !entry.owned) fields.wishlist = true;
  if (entry.replica) fields.replica = true;
  if (entry.favourite) fields.favourite = true;
  if (entry.year) fields.year = /^\d+$/.test(entry.year) ? Number(entry.year) : entry.year;
  if (entry.set) fields.set = entry.set;
  if (entry.description) fields.description = entry.description;
  if (entry.source) fields.source = entry.source;
  return doc.createNode(fields);
}

// The theme files with the pending figures written in, as Documents by theme key. An entry
// is either a new character or another variant of the character at `target`, the position
// in that file; if what is there is no longer the character it was meant for (its own
// entry was removed from the list), it becomes a character of its own rather than land
// on the wrong one.
export function applyEntries(entries) {
  const docs = new Map();
  for (const entry of entries) {
    if (!docs.has(entry.themeKey)) docs.set(entry.themeKey, parseDocument(themeText(entry.themeKey)));
    const doc = docs.get(entry.themeKey);
    if (!doc.contents) doc.contents = doc.createNode([]);
    const characters = doc.toJS() ?? [];
    const target = characters[entry.target];
    if (entry.target != null && target?.name === entry.name) {
      doc.addIn([entry.target, "variants"], variantNode(doc, entry));
    } else {
      doc.add(doc.createNode({ name: entry.name, variants: [variantNode(doc, entry)] }));
    }
  }
  return docs;
}

export const docText = doc => doc.toString(OUTPUT);
