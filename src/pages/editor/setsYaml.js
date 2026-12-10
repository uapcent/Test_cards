import { parseDocument } from "yaml";
import { setCatalogUrl } from "../../data/sets.js";
import { applyEntries, themeText } from "./registerYaml.js";

// Writing the sets of the Register page's Set tab: the set itself into sets.yaml, and what
// it does to its figures into the theme files. A pending set is
//   { id, name, year, themeKey, owned, wishlist, replica, figures: [row] }
// and each row is one of
//   { id, kind: "have" }                              already owned: nothing to write
//   { id, kind: "known", themeKey, mark }             in a theme file; mark = set owned
//   { id, kind: "new", include, ...a figure entry }   registered like the figure tab does
//   { id, kind: "listed" }                            added by another set in the list

// Each set's new figures as the figure tab's entries, so they are written the same way
export function setFigureEntries(pendingSets) {
  return pendingSets.flatMap(set =>
    set.figures
      .filter(row => row.kind === "new" && row.include)
      .map(row => ({
        themeKey: row.themeKey,
        name: row.name.trim(),
        label: row.label,
        description: row.description,
        image: row.id,
        owned: row.mark,
        wishlist: !row.mark && set.wishlist,
        replica: set.replica,
        year: set.year ? String(set.year) : "",
        set: setCatalogUrl(set.id),
        target: row.target
      }))
  );
}

// The theme files with both tabs' figures written in, plus the figures a set marks as owned
export function applyAll(figureEntries, pendingSets) {
  const docs = applyEntries([...figureEntries, ...setFigureEntries(pendingSets)]);

  for (const set of pendingSets) {
    for (const row of set.figures) {
      if (row.kind !== "known" || !row.mark) continue;
      if (!docs.has(row.themeKey)) docs.set(row.themeKey, parseDocument(themeText(row.themeKey)));
      const doc = docs.get(row.themeKey);
      const characters = doc.toJS() ?? [];
      characters.forEach((character, c) =>
        (character.variants ?? []).forEach((variant, v) => {
          if (variant.image !== row.id || variant.owned) return;
          doc.setIn([c, "variants", v, "owned"], true);
          if (variant.wishlist) doc.deleteIn([c, "variants", v, "wishlist"]);
          // a copy that came in a replica set is a replica; an official one you already
          // had is never touched, since only figures you did not own are marked
          if (set.replica) doc.setIn([c, "variants", v, "replica"], true);
        })
      );
    }
  }
  return docs;
}

// sets.yaml with the pending sets written in. A set already in the file is replaced where
// it stands, so looking a set up again corrects it rather than listing it twice.
export function applySets(pendingSets) {
  if (!pendingSets.length) return null;
  const doc = parseDocument(themeText("sets"));
  // the file starts as a commented "[]": swap that for a block list, keeping the comment
  if (!doc.contents || !doc.contents.items?.length) {
    const comment = doc.contents?.commentBefore;
    doc.contents = doc.createNode([]);
    doc.contents.flow = false;
    if (comment) doc.contents.commentBefore = comment;
  }

  for (const set of pendingSets) {
    const fields = { id: set.id, name: set.name };
    if (set.year) fields.year = /^\d+$/.test(String(set.year)) ? Number(set.year) : set.year;
    fields.theme = set.themeKey;
    fields.owned = !!set.owned;
    if (!set.owned && set.wishlist) fields.wishlist = true;
    if (set.replica) fields.replica = true;
    // every figure in the box, including ones left out of the collection: the Sets page
    // shows those as "not in the collection"
    fields.figures = set.figures.map(row => row.id);
    const node = doc.createNode(fields);
    node.get("figures", true).flow = true;

    const existing = (doc.toJS() ?? []).findIndex(entry => String(entry?.id) === set.id);
    if (existing >= 0) doc.setIn([existing], node);
    else doc.add(node);
  }
  return doc;
}
