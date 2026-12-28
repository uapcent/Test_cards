import { MIXED, boosters, shelf } from "../data/boosters.js";
import { cardsById } from "../data/cardPool.js";
import { isBuilt } from "../data/tiers.js";
import { addPiece, forgetMinikits } from "./minikitStore.js";
import { DEFAULT_SETTINGS, rollPack } from "./packs.js";
import { createStore } from "./store.js";
import { unlockedFrom } from "./unlock.js";

// What the packs remember. The cards pulled, the number of packs opened and the booster last
// chosen are saved in the browser; the settings and the pack being opened live only as long
// as the tab.
//
// counts is "<card id>|<tier>" -> how many. The roster is worked out from it, so there is
// only one thing to keep. A saved card that has since left the collection is left alone and
// simply not shown.
const store = createStore(
  { settings: DEFAULT_SETTINGS, booster: boosters[0].key, pack: null, counts: {}, packsOpened: 0 },
  { key: "packs", save: ({ booster, counts, packsOpened }) => ({ booster, counts, packsOpened }) }
);

export const usePackStore = store.use;

export const boosterByKey = key => shelf.find(booster => booster.key === key) ?? MIXED;

export const chooseBooster = key => store.set({ booster: key });

export const updateSettings = patch => store.set(({ settings }) => ({ settings: { ...settings, ...patch } }));

export const replaceSettings = settings => store.set({ settings: { ...settings, odds: { ...settings.odds } } });

const keyOf = ({ card, tier }) => `${card.id}|${tier}`;

// The cards and the piece of a minikit are saved here, before any is shown, so closing the tab halfway loses
// nothing. `from` is where the torn pack is on the screen, for the cards to come out of it.
// A pack has either a figure to build, which is one of its cards, or a canister.
// `canister` is the piece, { id, had, found, built }: found once it was seen coming out of the pack, and built once it
// was put on. Null if there is a figure to build, or no minikit left.
// `printed` is what the wrapper says is in it: it was written before anyone knew what that is
export function openPack(from = null, printed = "") {
  const { settings, booster } = store.get();
  const cards = rollPack(settings, boosterByKey(booster));
  const piece = cards.some(({ tier }) => isBuilt(tier)) ? null : addPiece();
  const canister = piece && { ...piece, found: false, built: false };
  store.set(({ counts, packsOpened }) => {
    const next = { ...counts };
    for (const item of cards) next[keyOf(item)] = (next[keyOf(item)] ?? 0) + 1;
    return { pack: { cards, canister, printed, revealed: 0, from, before: unlockedFrom(counts) }, counts: next, packsOpened: packsOpened + 1 };
  });
}

// The cards have left their wrapper
export const cardsOut = () => store.set(({ pack }) => (pack ? { pack: { ...pack, from: null } } : {}));

const changeCanister = patch => store.set(({ pack }) => (pack?.canister ? { pack: { ...pack, canister: { ...pack.canister, ...patch } } } : {}));

export const canisterFound = () => changeCanister({ found: true });

export const canisterBuilt = () => changeCanister({ built: true });

// The piece that nobody has seen being put on yet, for the gallery not to give it away
export const pieceToCome = ({ pack }) => (pack?.canister && !pack.canister.built ? pack.canister : null);

export const closePack = () => store.set({ pack: null });

// Cards up to `upTo` (exclusive) have been turned over
export const revealTo = upTo =>
  store.set(({ pack }) => (pack && upTo > pack.revealed ? { pack: { ...pack, revealed: Math.min(upTo, pack.cards.length) } } : {}));

// The counts without the cards still face down in an open pack, so the album and the roster
// do not give them away
export function shownCounts({ counts, pack }) {
  if (!pack || pack.revealed >= pack.cards.length) return counts;
  const shown = { ...counts };
  for (const item of pack.cards.slice(pack.revealed)) {
    const key = keyOf(item);
    if (shown[key] > 1) shown[key] -= 1;
    else delete shown[key];
  }
  return shown;
}

// [{ card, tier, count }] for the album
export const albumFrom = counts =>
  Object.entries(counts).flatMap(([key, count]) => {
    const at = key.lastIndexOf("|");
    const card = cardsById.get(key.slice(0, at));
    return card ? [{ card, tier: key.slice(at + 1), count }] : [];
  });

export function startOver() {
  store.set({ counts: {}, packsOpened: 0, pack: null });
  forgetMinikits();
}
