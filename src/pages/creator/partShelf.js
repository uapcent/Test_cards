// The parts as the page lists them: named after a figure that has them, and found by any of those. Like recipe.js,
// only functions, for tests/.

const plain = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const wordsOf = text => plain(text).split(/[^a-z0-9]+/).filter(Boolean);
const countOf = values => values.reduce((count, value) => count.set(value, (count.get(value) ?? 0) + 1), new Map());

// The parts of one slot, in the order of the collection
//   parts    [{ id, figures }], from the catalog
//   figures  the collection by BrickLink ID, a Map to { name, label, theme, order }
export function shelveParts(parts, figures) {
  const about = id => figures.get(id) ?? { name: id, label: "", theme: "", order: Infinity };
  const shelf = parts.map(({ id, figures: owners }) => {
    const { name, label, order } = about(id);
    // "spiderman" finds Spider-Man as well
    const said = owners.flatMap(owner => [owner, about(owner).name, about(owner).name.replace(/[^\p{L}\p{N} ]/gu, ""), about(owner).label, about(owner).theme]);
    return { id, name, label: name, which: label, order, words: [...new Set(wordsOf(said.join(" ")))] };
  });
  // the same name twice: with which figure it is, and if that is the same too, with its ID
  const names = countOf(shelf.map(part => part.name));
  for (const part of shelf) if (names.get(part.name) > 1 && part.which) part.label = `${part.name}, ${part.which}`;
  const labels = countOf(shelf.map(part => part.label));
  for (const part of shelf) if (labels.get(part.label) > 1) part.label = `${part.label} (${part.id})`;
  return shelf.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id, "en", { numeric: true }));
}

// Every word has to be the beginning of one of the part's: "kai" is not in "Mikaila"
export function searchParts(shelf, query) {
  const asked = wordsOf(query);
  return shelf.filter(part => asked.every(word => part.words.some(each => each.startsWith(word))));
}

// What to call a character until it gets a name
export const suggestName = (head, torso) => (head === torso ? head : `${head} as ${torso}`);
