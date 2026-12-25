import { cardsById } from "../data/cardPool.js";
import { characters, charactersById, themes } from "../data/collection.js";
import { tierRank } from "../data/tiers.js";

// The rosters the packs fill, who is unlocked in them, and what the unlock show has to play

export const ownerOf = new Map(characters.flatMap(character => character.variants.map(variant => [variant.id, character.id])));

const canPull = character => character.variants.some(variant => cardsById.has(variant.id));

// how many of a character's looks a pack can hold
export const looks = character => character.variants.filter(variant => cardsById.has(variant.id)).length;

// One roster per theme, with only the characters a pack can hold
export const rosters = themes.map(theme => ({ ...theme, characters: theme.characters.filter(canPull) }));
const rosterByKey = new Map(rosters.map(roster => [roster.key, roster]));

export const rostersOf = booster => booster.themes.map(key => rosterByKey.get(key));

export const rosterSize = rosters.reduce((total, roster) => total + roster.characters.length, 0);

export const unlockedIn = (list, unlocked) =>
  list.reduce((total, roster) => total + roster.characters.filter(character => unlocked.has(character.id)).length, 0);

// Who is unlocked, from the cards pulled so far: character id -> the ids of its looks, the
// latest last. Cards are saved under their BrickLink ID, never the character's, because a
// character's id changes when one is added above it in its file.
export function unlockedFrom(counts) {
  const unlocked = new Map();
  for (const key of Object.keys(counts)) {
    const id = key.slice(0, key.lastIndexOf("|"));
    const owner = ownerOf.get(id);
    if (!owner || !cardsById.has(id)) continue;
    const ids = unlocked.get(owner) ?? [];
    if (!ids.includes(id)) unlocked.set(owner, [...ids, id]);
  }
  return unlocked;
}

// More characters than this do not fly one by one: only the best few do, and the rest fill
// in as a wave
const MOST_FLYING = 10;
const BEST_FLYING = 5;

// Works out the show: the rosters to visit in order, and in each one what happens to each
// card. The best new card comes last, and the theme it belongs to is the last visited.
//   new     a character's first look: flies to its seat
//   look    another look of someone unlocked: flies too, and fills more of the ring
//   repeat  nothing new: a tap on the seat
// An item with `wave` is lit in passing, before the others of its roster fly.
export function planShow(pack, before) {
  const byTheme = Map.groupBy(pack, item => item.card.themeKey);
  let groups = [...byTheme].map(([key, items]) => ({ roster: rosterByKey.get(key), items }));

  // Told apart in the order they are shown, since a pack can hold the same character twice
  const seen = new Map([...before].map(([id, ids]) => [id, new Set(ids)]));
  const knownBefore = item => !!before.get(ownerOf.get(item.card.id))?.includes(item.card.id);
  for (const group of groups) {
    group.items = [...group.items]
      .sort((a, b) => Number(knownBefore(b)) - Number(knownBefore(a)) || tierRank(a.tier) - tierRank(b.tier))
      .map(item => {
        const characterId = ownerOf.get(item.card.id);
        const known = seen.get(characterId);
        const kind = !known ? "new" : known.has(item.card.id) ? "repeat" : "look";
        seen.set(characterId, (known ?? new Set()).add(item.card.id));
        return { ...item, kind, characterId, character: charactersById.get(characterId) };
      });
    const fresh = group.items.filter(item => item.kind !== "repeat");
    group.best = fresh.length ? Math.max(...fresh.map(item => tierRank(item.tier))) : -Infinity;
  }

  const items = groups.flatMap(group => group.items);
  groups.sort((a, b) => a.best - b.best);
  // a theme with nothing new is not worth a visit, unless there is nothing else to show
  const worth = groups.filter(group => group.best > -Infinity);
  groups = worth.length ? worth : groups.slice(0, 1);

  if (items.length > MOST_FLYING) {
    const flying = new Set(
      groups
        .flatMap(group => group.items)
        .filter(item => item.kind !== "repeat")
        .sort((a, b) => tierRank(b.tier) - tierRank(a.tier))
        .slice(0, BEST_FLYING)
        .map(item => item.uid)
    );
    for (const group of groups) {
      group.items = group.items.filter(item => item.kind !== "repeat").map(item => ({ ...item, wave: !flying.has(item.uid) }));
      // the ones in the wave first
      group.items.sort((a, b) => Number(b.wave) - Number(a.wave));
    }
  }

  const last = groups.flatMap(group => group.items).findLast(item => item.kind !== "repeat") ?? null;
  return { items, groups, last };
}

