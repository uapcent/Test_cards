import cardConfig from "../../data/cards.yaml";
import { themes, themesByKey } from "./collection.js";

// The packs on the shelf: one per theme, one shared by the themes too small to fill their
// own (`shared_booster` in data/cards.yaml), and a mixed one.

// A mixed pack holds at most this many themes. Each theme has a roster of its own in the
// unlock show, and with more of them most would come up for a single character.
export const MAX_THEMES = 3;

const shared = cardConfig.shared_booster ?? null;
const sharedThemes = (shared?.themes ?? []).filter(key => themesByKey.has(key));

const own = themes
  .filter(theme => !sharedThemes.includes(theme.key))
  .map(theme => ({ key: theme.key, name: theme.name, icon: theme.icon, accent: theme.accent, art: theme.art, themes: [theme.key] }));

// The ones rarity is ranked in: every theme is in exactly one
export const boosters = sharedThemes.length
  ? [...own, { key: "shared", name: shared.name, icon: shared.icon, accent: shared.accent, art: null, themes: sharedThemes }]
  : own;

export const MIXED = {
  key: "mixed",
  name: "Mixed",
  icon: "brick",
  accent: "#c8951c",
  art: null,
  mixed: true,
  themes: themes.map(theme => theme.key)
};

export const shelf = [...boosters, MIXED];

// The title printed on the pack; its characters (`stars`) are added by cardPool.js, which
// knows the cards
for (const booster of shelf) booster.title = cardConfig.boosters?.[booster.key]?.title ?? booster.name;

// The canister that comes out of each: the name of a model in assets/figures_3d/canisters/
const ANY_CANISTER = "star-wars";
for (const booster of shelf) booster.canister = cardConfig.boosters?.[booster.key]?.canister ?? ANY_CANISTER;

const byTheme = new Map(boosters.flatMap(booster => booster.themes.map(key => [key, booster])));
export const boosterOfTheme = key => byTheme.get(key);
export const canisterOfTheme = key => boosterOfTheme(key)?.canister ?? ANY_CANISTER;
