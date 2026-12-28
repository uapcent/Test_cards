import { cardPool, poolByTier } from "../data/cardPool.js";
import { TIERS, tierRank } from "../data/tiers.js";
import { MAX_THEMES } from "../data/boosters.js";

// Everything a player can change about how packs are rolled. Odds are weights,
// not percentages, so they do not need to add up to anything.
const NORMAL = {
  size: 6,
  odds: { common: 60, rare: 26, epic: 10, legendary: 3.5, gold: 0.5 },
  // at least one Rare or better in any pack of three or more
  guarantee: true
};

// `packs` is how many are opened at once. The presets say nothing about it, so choosing one leaves it as it is.
export const DEFAULT_SETTINGS = { ...NORMAL, packs: 1 };

export const PACKS_AT_ONCE = [1, 10];

export const PRESETS = {
  Normal: { ...NORMAL },
  Lucky: { ...NORMAL, size: 10, odds: { common: 20, rare: 30, epic: 30, legendary: 15, gold: 5 } },
  "All Legendary": { ...NORMAL, odds: { common: 0, rare: 0, epic: 0, legendary: 100, gold: 0 } },
  "All Gold": { ...NORMAL, odds: { common: 0, rare: 0, epic: 0, legendary: 0, gold: 100 } }
};

export const MAX_PACK_SIZE = 100;

const pick = list => list[Math.floor(Math.random() * list.length)];

// How often a mega build comes, next to any other card of its rarity
const MEGA_SHARE = 0.5;

// A card of a rarity already rolled
function pickCard(list) {
  const shareOf = card => (card.mega ? MEGA_SHARE : 1);
  let roll = Math.random() * list.reduce((sum, card) => sum + shareOf(card), 0);
  return list.find(card => (roll -= shareOf(card)) < 0) ?? list[list.length - 1];
}

// Tiers that have someone to draw. A tier with weight but an empty pool (say no
// figure is Legendary) is skipped instead of failing.
function usableOdds(odds, pools, only = TIERS) {
  return only.map(tier => [tier, pools[tier].length ? Math.max(0, Number(odds[tier]) || 0) : 0]);
}

function rollTier(odds, pools, only) {
  const weights = usableOdds(odds, pools, only);
  const total = weights.reduce((sum, [, weight]) => sum + weight, 0);
  if (total <= 0) return TIERS.find(tier => pools[tier].length);
  let roll = Math.random() * total;
  for (const [tier, weight] of weights) {
    roll -= weight;
    if (roll < 0) return tier;
  }
  return weights[weights.length - 1][0];
}

let serial = 0;
const entry = (card, tier) => ({ uid: ++serial, card, tier });

// The themes a mixed pack draws from. A theme's chance follows how many cards it has, so the
// big ones come up more often, as they would if every card were drawn from everything.
function mixedThemes() {
  const picked = new Set();
  while (picked.size < MAX_THEMES) picked.add(pick(cardPool).themeKey);
  return picked;
}

// One pack of a booster: the cards worst to best, so the best card is the last thing revealed. No card comes twice while there are others of its rarity.
export function rollPack(settings, booster) {
  const themes = booster.mixed ? mixedThemes() : new Set(booster.themes);
  const inPack = card => themes.has(card.themeKey);
  const pools = Object.fromEntries(TIERS.map(tier => [tier, poolByTier[tier].filter(inPack)]));

  const used = new Set();
  const pickNew = list => {
    const left = list.filter(card => !used.has(card.id));
    const card = pickCard(left.length ? left : list);
    used.add(card.id);
    return card;
  };

  // Rarities are set by hand, so a booster can have a single Common, or none. Once they are all in
  // the pack a Common becomes a Rare, which leaves the odds of anything better as they are.
  const isLeft = tier => pools[tier].some(card => !used.has(card.id));
  const oddsNow = () => {
    const { common, rare } = settings.odds;
    if (isLeft("common") || !isLeft("rare")) return settings.odds;
    return { ...settings.odds, common: 0, rare: Math.max(0, Number(common) || 0) + Math.max(0, Number(rare) || 0) };
  };

  const size = Math.max(1, Math.min(MAX_PACK_SIZE, Math.round(settings.size) || 1));
  const cards = [];

  for (let i = 0; i < size; i++) {
    const tier = rollTier(oddsNow(), pools);
    cards.push(entry(pickNew(pools[tier]), tier));
  }

  if (settings.guarantee && size >= 3 && !cards.some(item => item.tier !== "common")) {
    const better = TIERS.slice(1);
    if (usableOdds(settings.odds, pools, better).some(([, weight]) => weight > 0)) {
      const tier = rollTier(settings.odds, pools, better);
      cards[Math.floor(Math.random() * cards.length)] = entry(pickNew(pools[tier]), tier);
    }
  }

  return cards.sort((a, b) => tierRank(a.tier) - tierRank(b.tier));
}

// Several packs opened as one: their cards together, worst to best again. Each is rolled on its own, with its own guarantee.
export const inOne = packs => packs.flat().sort((a, b) => tierRank(a.tier) - tierRank(b.tier));

// The best card of a pack (or of part of one); the first wins a tie
export const bestOf = cards =>
  cards.reduce((top, item) => (tierRank(item.tier) > tierRank(top.tier) ? item : top), cards[0]);
