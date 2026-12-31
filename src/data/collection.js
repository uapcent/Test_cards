import themeIndex from "../../data/themes.yaml";
import { catalogUrl } from "../../scripts/lib/bricklink.js";
import { resolveScale } from "./figureScale.js";

// One file per theme. The other files in data/ are left out by name, so each is loaded only
// by the code that needs it: battle.yaml, for one, belongs to the Battle page alone, which is
// loaded only when opened.
const themeFiles = import.meta.glob(
  ["../../data/*.yaml", "!**/themes.yaml", "!**/sets.yaml", "!**/cards.yaml", "!**/card-stats.yaml", "!**/battle.yaml", "!**/personalities.yaml", "!**/held-items.yaml", "!**/minikits.yaml", "!**/rarity.yaml", "!**/tactics.yaml", "!**/tactics-looks.yaml"],
  { eager: true, import: "default" }
);

const THUMBNAILS = `${import.meta.env.BASE_URL}minifigures_images/thumbnails/`;
const CUTOUTS = `${import.meta.env.BASE_URL}minifigures_images/cutouts/`;
const THEME_ART = `${import.meta.env.BASE_URL}theme_backgrounds/`;

export const UNKNOWN_IMAGE = `${THUMBNAILS}unknown_character.webp`;

const isRemote = image => /^(https?:)?\/\//i.test(image);

export function resolveImage(image) {
  if (!image) return UNKNOWN_IMAGE;
  return isRemote(image) ? image : `${THUMBNAILS}${image}.webp`;
}

// Stable key for a variant: the file name without folders or extension.
// The rankings page stores votes under these, so they must not change.
export function imageId(image) {
  return image.slice(image.lastIndexOf("/") + 1).replace(/\.(png|jpe?g|webp)$/i, "");
}

function buildVariant(raw, characterId, index) {
  const image = raw.image ?? null;
  const localId = image && !isRemote(image) ? image : null;

  return {
    id: image ? imageId(image) : `${characterId}-${index}`,
    label: raw.label ?? "",
    image: resolveImage(image),
    hasImage: !!image,
    // background removed, for the showcase tiles and its large figure
    cutout: localId ? `${CUTOUTS}${localId}.webp` : resolveImage(image),
    hasCutout: !!localId,
    brickLinkId: localId,
    // someone who is only in the video games has a code of ours, which BrickLink does not know
    catalogUrl: localId && !raw.digital ? catalogUrl(localId) : null,
    digital: !!raw.digital,
    owned: !!raw.owned,
    wishlist: !!raw.wishlist,
    // not official LEGO: a lesser copy of a real figure, or a design of its own (see
    // docs/data-model.md). It used to be called `defective`.
    replica: !!raw.replica,
    year: raw.year ?? null,
    set: raw.set ?? null,
    // the longer name that does not fit in the label, and the film, comic or game the
    // look comes from — see docs/data-model.md
    description: raw.description ?? null,
    source: raw.source ?? null,
    favourite: !!raw.favourite,
    // how tall to draw this variant on the Showcase page's large figure,
    // relative to a standard minifig — see docs/data-model.md
    scale: resolveScale(raw.scale)
  };
}

// The variant that stands for a character. Among those with a picture, an owned one beats
// a locked one (a character you partly own must not look locked because its first variant
// is), and within that the one marked `favourite` beats the first in the list. A favourite
// you do not own gives way to one you do.
function pickDisplayVariant(variants) {
  const withImage = variants.filter(variant => variant.hasImage);
  const owned = withImage.filter(variant => variant.owned);
  const candidates = owned.length ? owned : withImage.length ? withImage : variants;
  return candidates.find(variant => variant.favourite) ?? candidates[0];
}

function buildCharacter(raw, themeKey, themeName, index) {
  const id = `${themeKey}-${index}`;
  const variants = raw.variants.map((variant, i) => buildVariant(variant, id, i));
  const ownedCount = variants.filter(variant => variant.owned).length;
  // how many there are to own: what was never made does not count
  const ownable = variants.filter(variant => !variant.digital).length;
  const withImage = variants.find(variant => variant.hasImage);
  const displayVariant = pickDisplayVariant(variants);

  return {
    id,
    themeKey,
    themeName,
    name: raw.name,
    // the part of its theme it is listed under, if that is divided
    section: raw.section ?? null,
    // where they appear, for Star Wars: see appearances.js
    appears: raw.appears ?? null,
    variants,
    ownedCount,
    ownable,
    digital: ownable === 0,
    // Shown on the token or tile, and the one a page starts on
    displayVariant,
    displayIndex: variants.indexOf(displayVariant),
    wishlist: variants.some(variant => variant.wishlist),
    // any of its variants is not official LEGO
    replica: variants.some(variant => variant.replica),
    state: !withImage
      ? "unknown"
      : ownable === 0
        ? "digital"
        : ownedCount === 0
          ? "missing"
          : ownedCount < ownable
            ? "partial"
            : "owned"
  };
}

export const themes = themeIndex.map(theme => {
  const characters = themeFiles[`../../data/${theme.key}.yaml`];
  if (!characters) throw new Error(`No data file for theme ${theme.key}`);

  const built = characters.map((character, i) => buildCharacter(character, theme.key, theme.name, i));
  const variants = built.flatMap(character => character.variants).filter(variant => !variant.digital);

  return {
    ...theme,
    // optional picture behind the large figure on the Showcase page
    art: theme.art ? `${THEME_ART}${theme.art}` : null,
    characters: built,
    ownedVariants: variants.filter(variant => variant.owned).length,
    totalVariants: variants.length
  };
});

// Characters by the section of their theme, in the order these come: [{ name, characters }].
// A theme that is not divided is one section without a name, and in one that is, whoever has
// none comes last.
export function sectionsOf(list) {
  const sections = new Map();
  for (const character of list) {
    if (!sections.has(character.section)) sections.set(character.section, []);
    sections.get(character.section).push(character);
  }
  const named = [...sections].filter(([name]) => name).map(([name, characters]) => ({ name, characters }));
  if (sections.has(null)) named.push({ name: named.length ? "Others" : null, characters: sections.get(null) });
  return named;
}

export const themesByKey = new Map(themes.map(theme => [theme.key, theme]));

// A theme's name from its key, or the key itself for one that is not in themes.yaml
export const themeName = key => themesByKey.get(key)?.name ?? key;

export const characters = themes.flatMap(theme => theme.characters);

// Every variant in the collection, each with the character and theme it belongs to, for
// the pages that work one picture at a time (Rankings, the trading cards)
export const variants = themes.flatMap(theme =>
  theme.characters.flatMap(character => character.variants.map(variant => ({ theme, character, variant })))
);

export const charactersById = new Map(characters.map(character => [character.id, character]));

export const collection = {
  owned: themes.reduce((total, theme) => total + theme.ownedVariants, 0),
  total: themes.reduce((total, theme) => total + theme.totalVariants, 0)
};
