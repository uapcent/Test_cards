import saved from "../../data/minikits.yaml";
import { characters, themes, themesByKey } from "./collection.js";

const figureOf = new Map(characters.flatMap(character => character.variants.map((variant, variantIndex) => [variant.id, { character, variantIndex }])));

// Whose it is: a character once, with the first of their variants that is named
function ownersOf(figures) {
  const owners = new Map();
  for (const id of figures) {
    const owner = figureOf.get(id);
    if (owner && !owners.has(owner.character.id)) owners.set(owner.character.id, owner);
  }
  return [...owners.values()];
}

const placeOf = kit => themes.findIndex(theme => theme.key === kit.theme);

// The minikits of data/minikits.yaml, theme by theme: { id, name, theme, themeName, owners }, owners being
// [{ character, variantIndex }]
export const minikits = (saved ?? [])
  .map(({ id, name, theme, figures = [] }) => ({ id, name, theme, themeName: themesByKey.get(theme)?.name ?? theme, owners: ownersOf(figures) }))
  .sort((a, b) => placeOf(a) - placeOf(b));

export const minikitsById = new Map(minikits.map(kit => [kit.id, kit]));
