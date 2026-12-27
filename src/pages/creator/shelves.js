import { variants } from "../../data/collection.js";
import { facesOf } from "../../data/faces.js";
import { everyoneHolds, heldBy } from "../../data/heldItems.js";
import { loadFigureIndex, loadItemIndex } from "../../lib/figureIndex.js";
import { shelve } from "../../lib/itemShelf.js";
import { shelveParts } from "./partShelf.js";
import { buildCatalog } from "./recipe.js";

const FOLDER = `${import.meta.env.BASE_URL}figures_3d/`;

// Every figure of the collection by its BrickLink ID, for the names of the parts
const figures = new Map(
  variants.filter(({ variant }) => variant.brickLinkId).map(({ theme, character, variant }, order) => [variant.brickLinkId, { name: character.name, label: variant.label, theme: theme.name, order }])
);

let loading = null;

// All that the page chooses from, fetched when it opens: { catalog, shelves, find }.
//   shelves[slot]   what is listed, [{ id, label, icon, ... }]; for a hand as in itemShelf.js, and with these too
//   find(slot, id)  one of them
export function loadShelves() {
  loading ??= (async () => {
    const [response, items, models] = await Promise.all([fetch(`${FOLDER}parts/index.json`, { cache: "no-cache" }), loadItemIndex(), loadFigureIndex()]);
    if (!response.headers.get("content-type")?.includes("json")) throw new Error("There is no list of parts.");
    const catalog = buildCatalog(await response.json(), items, heldBy, id => (models[id]?.faces === 2 ? facesOf(id).front : null));
    const hands = shelve(items, everyoneHolds()).map(item => ({ ...item, id: item.slug, name: items[item.slug].name, icon: `${FOLDER}items/${item.slug}.webp` }));
    const shelves = { right: hands, left: hands };
    for (const slot of ["headgear", "head", "torso", "back", "legs"]) {
      shelves[slot] = shelveParts(catalog[slot], figures).map(part => ({ ...part, icon: `${FOLDER}parts/${slot}-${part.id}.webp` }));
      // the first is what stands in for a part that is gone
      const place = new Map(shelves[slot].map((part, at) => [part.id, at]));
      catalog[slot].sort((a, b) => place.get(a.id) - place.get(b.id));
    }
    const byId = Object.fromEntries(Object.entries(shelves).map(([slot, all]) => [slot, new Map(all.map(part => [part.id, part]))]));
    return { catalog, shelves, find: (slot, id) => byId[slot].get(id) ?? null };
  })();
  // it may be there next time
  loading.catch(() => {
    loading = null;
  });
  return loading;
}
