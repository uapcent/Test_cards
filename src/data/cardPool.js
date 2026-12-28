import cardConfig from "../../data/cards.yaml";
import rarityConfig from "../../data/rarity.yaml";
import { boosterOfTheme, boosters, shelf } from "./boosters.js";
import { characters, variants } from "./collection.js";
import { TIERS } from "./tiers.js";

// The rarity chosen by hand for each character, by the IDs of its looks. A look can be listed
// under another theme than its own, so the themes of the file do not matter here.
const chosenTiers = new Map(
  Object.values(rarityConfig).flatMap(theme =>
    ["legendary", "epic", "rare", "common"].flatMap(tier =>
      (theme[tier] ?? []).flatMap(line => Object.values(line).flatMap(ids => ids.map(id => [String(id), tier])))
    )
  )
);

// For a figure not chosen yet: what share of a booster lands in each base tier, best first. Gold
// is not a base tier: it is a rare upgrade of an Epic or Legendary figure, rolled per pull.
const BASE_SHARES = [
  ["legendary", 0.05],
  ["epic", 0.1],
  ["rare", 0.25]
];

const FULL_ARTS = `${import.meta.env.BASE_URL}full_arts/`;
const fullArtFiles = new Map(__FULL_ARTS__.map(file => [file.replace(/\.[^.]+$/, ""), file]));

const THEME_ART = `${import.meta.env.BASE_URL}theme_backgrounds/`;

// A pattern matches a whole text, or a start, an end or a middle when it carries
// a * there; a lone * matches anything. Case does not matter.
function matcher(pattern) {
  const lower = pattern.toLowerCase();
  const start = lower.startsWith("*");
  const end = lower.endsWith("*");
  const core = lower.slice(start ? 1 : 0, end ? -1 : undefined);
  if (start && end) return text => text.toLowerCase().includes(core);
  if (start) return text => text.toLowerCase().endsWith(core);
  if (end) return text => text.toLowerCase().startsWith(core);
  return text => text.toLowerCase() === lower;
}

// BrickLink numbers per figure, from `npm run card-stats`. The file is optional:
// without it every figure is simply middling, and the rest of the score still works.
const stats = Object.values(import.meta.glob("../../data/card-stats.yaml", { eager: true, import: "default" }))[0] ?? {};

// Where a figure stands among all that have a number for `field`, from 0 (lowest) to 1
// (highest), with ties sharing the middle of their range. A figure with no number is
// placed in the middle, since not knowing says nothing either way.
function standing(field) {
  const known = Object.values(stats)
    .map(entry => entry?.[field])
    .filter(number => typeof number === "number")
    .sort((a, b) => a - b);
  // how many numbers in the sorted list come before `number` (or, with `orEqual`, also
  // equal it), by halving the list rather than reading it end to end
  const countBelow = (number, orEqual = false) => {
    let low = 0;
    let high = known.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (known[middle] < number || (orEqual && known[middle] === number)) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  return id => {
    const number = stats[id]?.[field];
    if (typeof number !== "number" || known.length < 2) return 0.5;
    const first = countBelow(number);
    const last = countBelow(number, true) - 1;
    return (first + last) / 2 / (known.length - 1);
  };
}

const lotsStanding = standing("lots");
const setsStanding = standing("sets");
const yearStanding = standing("year");

// How hard a figure is to get, from 0 (everywhere) to 1 (almost nowhere): few lots for
// sale weighs most, then few sets it came in, then being an old release.
function scarcity(id) {
  return 0.5 * (1 - lotsStanding(id)) + 0.3 * (1 - setsStanding(id)) + 0.2 * (1 - yearStanding(id));
}

// What a figure is worth for its size, from 0 (up to ten pieces, as nearly all have) to 4
// (sixty-odd). BrickLink's lots do not show it, since what is built beside a minifigure is
// not part of what is sold there. Doubling the pieces adds the same each time.
function bulk(id) {
  const pieces = cardConfig.pieces?.[id] ?? 0;
  return pieces > 10 ? Math.min(4, 1.5 * Math.log2(pieces / 10)) : 0;
}

const megaBuilds = new Set(cardConfig.mega_builds ?? []);

const iconic = cardConfig.iconic.map(matcher);

// Sub-themes per theme, in the order they were written, which is the order they win
const subthemeRules = new Map(
  Object.entries(cardConfig.subthemes ?? {}).map(([themeKey, rules]) => [
    themeKey,
    rules.map(rule => ({
      key: rule.key,
      name: rule.name,
      icon: rule.icon ?? null,
      accent: rule.accent ?? null,
      art: rule.art ? `${THEME_ART}${rule.art}` : null,
      names: (rule.names ?? []).map(matcher),
      labels: (rule.labels ?? []).map(matcher)
    }))
  ])
);
const overrides = cardConfig.overrides ?? {};

// A stable number in [0, 1) from a string, so a figure always sorts the same way
function jitter(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

// The sub-theme a card belongs to, if any: the one an override names, or else the
// first of its theme's whose names or labels take it
function subthemeFor(themeKey, name, label, id) {
  const rules = subthemeRules.get(themeKey) ?? [];
  const wanted = overrides[id]?.subtheme;
  if (wanted) return rules.find(rule => rule.key === wanted) ?? null;
  return rules.find(rule => rule.names.some(match => match(name)) || (label && rule.labels.some(match => match(label)))) ?? null;
}

function buildPool() {
  // how many figures of each name the collection holds, a rough measure of how often
  // LEGO remade the character
  const appearances = new Map();
  for (const character of characters) {
    appearances.set(character.name, (appearances.get(character.name) ?? 0) + character.variants.length);
  }

  const cards = [];
  for (const { theme, character, variant } of variants) {
    if (!variant.hasCutout) continue;
    const fullArtFile = fullArtFiles.get(variant.id);
    const subtheme = subthemeFor(theme.key, character.name, variant.label, variant.id);
    cards.push({
      id: variant.id,
      name: character.name,
      label: variant.label,
      year: variant.year,
      bricklinkId: variant.brickLinkId,
      owned: variant.owned,
      digital: variant.digital,
      themeKey: theme.key,
      themeName: theme.name,
      // what the card looks like: its sub-theme's icon, colour and backdrop, and
      // wherever the sub-theme says nothing, its theme's
      subtheme: subtheme?.name ?? null,
      icon: overrides[variant.id]?.icon ?? subtheme?.icon ?? theme.icon,
      accent: subtheme?.accent ?? theme.accent,
      art: subtheme?.art ?? theme.art,
      cutout: variant.cutout,
      thumbnail: variant.image,
      scale: variant.scale,
      mega: megaBuilds.has(variant.id),
      fullArt: fullArtFile ? `${FULL_ARTS}${fullArtFile}` : null,
      // Fame (the iconic list, and how often LEGO remade the name) plus scarcity
      // (BrickLink) plus size (pieces), plus a tiny stable nudge so exact ties always
      // break the same way. Scarcity can carry a rare non-iconic figure past a common iconic one,
      // and it is what tells a convention exclusive from the everyday Batman.
      score:
        (iconic.some(match => match(character.name)) ? 5 : 0) +
        Math.min(appearances.get(character.name), 4) * 0.5 +
        scarcity(variant.id) * 5 +
        bulk(variant.id) +
        jitter(variant.id) * 0.5
    });
  }

  // Rank by score and cut into tiers by share, one booster at a time. That is only a guess, for
  // figures that are not in rarity.yaml yet: what was chosen there wins over it, and an override
  // in cards.yaml, which is for a single card, over both.
  for (const booster of boosters) {
    const ranked = cards
      .filter(card => boosterOfTheme(card.themeKey) === booster)
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    let cursor = 0;
    for (const [tier, share] of BASE_SHARES) {
      const end = cursor + Math.round(ranked.length * share);
      for (; cursor < end; cursor++) ranked[cursor].tier = tier;
    }
    for (; cursor < ranked.length; cursor++) ranked[cursor].tier = "common";
  }
  for (const card of cards) card.tier = overrides[card.id]?.rarity ?? chosenTiers.get(card.id) ?? card.tier;

  return cards;
}

export const cardPool = buildPool();

export const cardsById = new Map(cardPool.map(card => [card.id, card]));

// Who is printed on each booster (`boosters` in cards.yaml): only cards that can come out of
// it, with its best ones in the place of any that are missing
const STARS = 3;
for (const booster of shelf) {
  const own = cardPool.filter(card => booster.themes.includes(card.themeKey)).sort((a, b) => b.score - a.score);
  const wanted = (cardConfig.boosters?.[booster.key]?.stars ?? []).map(id => own.find(card => card.id === id)).filter(Boolean);
  booster.stars = [...new Set([...wanted, ...own])].slice(0, STARS);
}

// Figures grouped by their base tier; a Gold pull is drawn from the top two
export const poolByTier = Object.fromEntries(
  TIERS.map(tier => [
    tier,
    tier === "gold"
      ? cardPool.filter(card => card.tier === "epic" || card.tier === "legendary")
      : cardPool.filter(card => card.tier === tier)
  ])
);
