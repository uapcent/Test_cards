import rawSets from "../../data/sets.yaml";
import { charactersById, themes, variants } from "./collection.js";

// The sets in data/sets.yaml joined to the collection. A set names its figures by BrickLink
// ID; everything else about a figure (its picture, whether you have it) comes from the theme
// files, so this is the only place the two meet. See docs/data-model.md.

export const setCatalogUrl = id => `https://www.bricklink.com/v2/catalog/catalogitem.page?S=${id}`;

// "76026-1" is shown as 76026; a second edition (-2) keeps its suffix
export const setNumber = id => id.replace(/-1$/, "");

// the sets with a picture in assets/set_images/, listed by vite.config.js
const withImage = new Set(__SET_IMAGES__);
const setImage = id => (withImage.has(`${id}.webp`) ? `${import.meta.env.BASE_URL}set_images/${id}.webp` : null);

// the first variant with each ID, the same one Register and Check would find
const byBrickLinkId = new Map();
for (const entry of variants) {
  const id = entry.variant.brickLinkId;
  if (id && !byBrickLinkId.has(id)) byBrickLinkId.set(id, entry);
}

function buildSet(raw) {
  const id = String(raw.id);
  const theme = themes.find(each => each.key === raw.theme) ?? null;
  const ids = [...new Set((raw.figures ?? []).map(String))];
  const figures = ids.map(figureId => {
    const entry = byBrickLinkId.get(figureId);
    return {
      id: figureId,
      // null for a figure the set names but the collection does not have
      character: entry ? charactersById.get(entry.character.id) : null,
      variant: entry?.variant ?? null,
      variantIndex: entry ? entry.character.variants.indexOf(entry.variant) : -1,
      owned: !!entry?.variant.owned
    };
  });
  const have = figures.filter(figure => figure.owned).length;

  return {
    id,
    number: setNumber(id),
    name: raw.name ?? id,
    year: raw.year ?? null,
    theme,
    owned: !!raw.owned,
    wishlist: !raw.owned && !!raw.wishlist,
    replica: !!raw.replica,
    figures,
    have,
    total: figures.length,
    complete: figures.length > 0 && have === figures.length,
    url: setCatalogUrl(id),
    image: setImage(id)
  };
}

// everything in sets.yaml, for the Register page's "already saved" warning
export const savedSets = (Array.isArray(rawSets) ? rawSets : []).filter(raw => raw?.id).map(buildSet);

// A figure from a collectible series (col26-10, colmar2-2) has a set number of its own, but
// the box holds only that figure, so it counts as a figure and is not shown as a set
const isSeriesFigure = set => /^col/i.test(set.id);

export const sets = savedSets.filter(set => !isSeriesFigure(set));

// The sets each figure appears in, by BrickLink ID, for the details panel
export const setsByFigure = new Map();
for (const set of sets) {
  for (const figure of set.figures) {
    if (!setsByFigure.has(figure.id)) setsByFigure.set(figure.id, []);
    setsByFigure.get(figure.id).push(set);
  }
}
