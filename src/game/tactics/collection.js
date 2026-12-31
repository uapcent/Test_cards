import { isOver } from "./run.js";

// The collection of the tactics game (docs/tactics-design.md, section 8): which figures a run can be begun with, and the studs
// to get more. Nothing drawn, and what you do gives a new one. It has nothing to do with the album of the packs. Its numbers
// are `collection` in data/tactics.yaml, and how rare each figure is comes from data/rarity.yaml.
//
// A collection is plain data:
//   studs          what there is to spend
//   figures        the kinds that were won or bought, besides those that are open from the beginning
//   runs, won      how many runs have ended, and how many of them were won

export const NEW = { studs: 0, figures: [], runs: 0, won: 0 };

const refuse = what => {
  throw new Error(`Not allowed: ${what}`);
};

export const isOpen = (config, { figures }, kind) => config.collection.open.includes(kind) || figures.includes(kind);
export const openIn = (config, collection) => config.figures.filter(kind => isOpen(config, collection, kind));
export const lockedIn = (config, collection) => config.figures.filter(kind => !isOpen(config, collection, kind));

const TIERS = ["common", "rare", "epic", "legendary"];

// Where it is in data/rarity.yaml, by its ID, or null
export const tierIn = (rarity, kind) =>
  TIERS.find(tier => Object.values(rarity).some(theme => theme[tier]?.some(line => Object.values(line).some(ids => ids.includes(kind))))) ?? null;

export function priceOf(config, rarity, kind) {
  const price = config.collection.prices[tierIn(rarity, kind)];
  if (!price) throw new Error(`There is no price for ${kind}: it has to be in data/rarity.yaml`);
  return price;
}

const add = (collection, kind) => ({ ...collection, figures: [...collection.figures, kind] });

export function buy(config, rarity, collection, kind) {
  const price = priceOf(config, rarity, kind);
  if (!lockedIn(config, collection).includes(kind) || collection.studs < price) refuse("buy that");
  return { ...add(collection, kind), studs: collection.studs - price };
}

// A run has ended, or was given up: its studs are yours however it went. Only once for each run
export const collect = (collection, run) => ({
  ...collection,
  studs: collection.studs + run.studs,
  runs: collection.runs + 1,
  won: collection.won + (run.phase === "won" ? 1 : 0)
});

// Who can be kept of a run that was won: those who joined on the way and are not yours yet. One of them, once
export function keepable(config, collection, run) {
  if (!isOver(run) || run.phase !== "won" || run.kept) return [];
  return run.team.slice(config.run.team).map(({ kind }) => kind).filter(kind => !isOpen(config, collection, kind));
}

// Both have to be written down: { collection, run }
export function keep(config, collection, run, kind) {
  if (!keepable(config, collection, run).includes(kind)) refuse("keep that");
  return { collection: add(collection, kind), run: { ...run, kept: kind } };
}
