import { isMap, isScalar, parseDocument } from "yaml";

// The sums behind the rarity sorter: who meets whom, and where that puts them. Nothing here
// knows about the page. A theme is
//   { legendary, epic, rare, common }  names, best first; the Rares and the kinds in no order
//   toSort                             names whose place is still a guess
//   looks                              name -> BrickLink IDs
//
// Each rarity has a number of places, and beating somebody takes theirs. Legendaries and Epics
// are put in exact order. A Rare is only asked whether it beats the lowest Epic, which is all
// that its rarity depends on. Commons are the nameless ones, which is a fact and not a contest.

export const RANKED = ["legendary", "epic"];
export const NAMED = [...RANKED, "rare"];
export const ALL = [...NAMED, "common"];

const orderOf = theme => NAMED.flatMap(tier => theme[tier]);
export const tierOf = (theme, name) => ALL.find(tier => theme[tier].includes(name)) ?? null;
const without = (list, name) => list.filter(each => each !== name);

// The same people in another order, with the rarities as large as given
function cut(theme, order, sizes) {
  const epics = sizes.legendary + sizes.epic;
  return { ...theme, legendary: order.slice(0, sizes.legendary), epic: order.slice(sizes.legendary, epics), rare: order.slice(epics) };
}
const sizesOf = theme => ({ legendary: theme.legendary.length, epic: theme.epic.length });

// ---------- one character at a time ----------

// A binary search for the place of one character. `rivals` are the ones already in place, and it
// belongs somewhere from `lo` to `hi`. It starts among those of the rarity it has now (`from` to
// `to`), since that is the best guess there is.
function startSearch(theme, name) {
  const sorted = tier => theme[tier].filter(each => each !== name && !theme.toSort.includes(each));
  const legendary = sorted("legendary");
  const rivals = [...legendary, ...sorted("epic")];
  const tier = tierOf(theme, name);
  const from = tier === "legendary" ? 0 : tier === "epic" ? legendary.length : rivals.length;
  return { name, tier, rivals, from, to: tier === "legendary" ? legendary.length : rivals.length, lo: 0, hi: rivals.length };
}

function rivalAt({ lo, hi, from, to }) {
  if (lo >= hi) return null;
  const low = Math.max(lo, from);
  const high = Math.min(hi, to);
  if (low < high) return (low + high) >> 1;
  // better than all of its rarity: the lowest of the one above. Worse: the best of the one below
  if (hi === from) return from - 1;
  if (lo === to) return to;
  return (lo + hi) >> 1;
}

// Who the character meets next, or null once its place is known
export const rivalOf = search => search.rivals[rivalAt(search)] ?? null;

// `result` is "won" or "lost", or "same" for just below the other
export function answer(search, result) {
  const at = rivalAt(search);
  if (result === "won") return { ...search, hi: at };
  if (result === "lost") return { ...search, lo: at + 1 };
  return { ...search, lo: at + 1, hi: at + 1 };
}

// Puts the character in the place that was found. The report says who else changed rarity.
export function settle(theme, { name, tier, rivals, lo }) {
  let toSort = without(theme.toSort, name);
  let next = theme;
  if (tier !== "rare" || lo < rivals.length) {
    const order = without(orderOf(theme), name);
    const at = lo < rivals.length ? order.indexOf(rivals[lo]) : rivals.length ? order.indexOf(rivals.at(-1)) + 1 : orderOf(theme).indexOf(name);
    order.splice(at, 0, name);
    next = cut(theme, order, sizesOf(theme));
    // the last place of the Epics after another look: the Rares may have lost to a better one than that
    if (tier !== "rare" && next.epic.at(-1) === name) toSort = [...toSort, ...next.rare.filter(each => !toSort.includes(each))];
  }
  const moved = orderOf(theme)
    .filter(each => each !== name && tierOf(theme, each) !== tierOf(next, each))
    .map(each => ({ name: each, from: tierOf(theme, each), to: tierOf(next, each) }));
  return { theme: { ...next, toSort }, report: { name, from: tier, to: tierOf(next, name), moved } };
}

// On to the next question: whoever is first in line, or no search once all have their place
export function advance(theme) {
  for (;;) {
    const name = orderOf(theme).find(each => theme.toSort.includes(each));
    if (!name) return { theme, search: null };
    const search = startSearch(theme, name);
    if (rivalOf(search)) return { theme, search };
    theme = settle(theme, search).theme;
  }
}

// About how many questions are left
export function questionsLeft(theme) {
  const waiting = tier => theme[tier].filter(name => theme.toSort.includes(name)).length;
  let total = theme.legendary.length + theme.epic.length ? waiting("rare") : 0;
  for (const tier of RANKED) {
    const count = waiting(tier);
    for (let known = theme[tier].length - count; known < theme[tier].length; known++) total += Math.log2(known + 1);
    // the best of the Epics also meet the lowest Legendary
    if (tier === "epic" && theme.legendary.length && count) total += 1;
  }
  return Math.ceil(total);
}

// ---------- changes by hand ----------

// After a report: the ones it moved go back, and the rarity gets one more place instead
export function makeRoom(theme, { from, to }) {
  const sizes = sizesOf(theme);
  if (to in sizes) sizes[to] += 1;
  if (from in sizes) sizes[from] -= 1;
  return cut(theme, orderOf(theme), sizes);
}

// One place more or less in a rarity, taken from the one below it
export function resize(theme, tier, by) {
  const sizes = sizesOf(theme);
  if (sizes[tier] + by < 0) return theme;
  if (tier === "legendary") {
    if (sizes.epic - by < 0) return theme;
    return cut(theme, orderOf(theme), { legendary: sizes.legendary + by, epic: sizes.epic - by });
  }
  if (by > 0 && !theme.rare.length) return theme;
  const next = cut(theme, orderOf(theme), { ...sizes, epic: sizes.epic + by });
  // nobody knows which Rare is the best one, so they all have to try for the place
  return by > 0 ? { ...next, toSort: [...new Set([...theme.toSort, ...theme.rare])] } : next;
}

export const sortAgain = (theme, names) => ({ ...theme, toSort: [...new Set([...theme.toSort, ...names])] });

const drop = (theme, name) => ({ ...theme, ...Object.fromEntries(ALL.map(tier => [tier, without(theme[tier], name)])), toSort: without(theme.toSort, name) });

// A nameless kind is Common; somebody with a name starts as a Rare and has to be compared
export function setKind(theme, name, isKind) {
  const rest = drop(theme, name);
  return isKind ? { ...rest, common: [...rest.common, name] } : { ...rest, rare: [...rest.rare, name], toSort: [...rest.toSort, name] };
}

export const addCharacter = (theme, name, looks, isKind) => setKind({ ...theme, looks: { ...theme.looks, [name]: looks } }, name, isKind);
export const addLook = (theme, name, look) => ({ ...theme, looks: { ...theme.looks, [name]: [...theme.looks[name], look] } });

// ---------- the file ----------

// data/rarity.yaml as themes by key
export function readRarity(text) {
  const saved = parseDocument(text).toJS() ?? {};
  return Object.fromEntries(
    Object.entries(saved).map(([key, entry]) => {
      const looks = {};
      const theme = Object.fromEntries(
        ALL.map(tier => [
          tier,
          (entry?.[tier] ?? []).map(each => {
            const [[name, ids]] = Object.entries(each);
            looks[name] = (ids ?? []).map(String);
            return name;
          })
        ])
      );
      return [key, { ...theme, toSort: (entry?.to_sort ?? []).map(String), looks }];
    })
  );
}

export const EMPTY = { legendary: [], epic: [], rare: [], common: [], toSort: [], looks: {} };

// The text with the themes as they are now. Lines are moved and not written anew, so a comment
// written over somebody goes along.
export function writeRarity(text, themes) {
  const doc = parseDocument(text);
  if (!isMap(doc.contents)) doc.contents = doc.createNode({});
  // an empty {} would keep everything on one line
  doc.contents.flow = false;
  for (const [key, theme] of Object.entries(themes)) {
    const lines = new Map();
    for (const tier of ALL) {
      const list = doc.getIn([key, tier]);
      // a comment over the first line is read as one over the whole list
      if (list?.commentBefore && list.items[0]) list.items[0].commentBefore = list.commentBefore;
      for (const line of list?.items ?? []) {
        const name = line.items?.[0]?.key;
        lines.set(String(isScalar(name) ? name.value : name), line);
      }
    }
    if (!doc.has(key)) doc.set(key, doc.createNode({}));
    for (const tier of ALL) {
      const list = doc.createNode([]);
      list.items = theme[tier].map(name => {
        const line = lines.get(name) ?? doc.createNode({ [name]: [] });
        const ids = doc.createNode(theme.looks[name]);
        ids.flow = true;
        const old = line.items[0].value?.toJSON?.() ?? [];
        if (old.map(String).join() !== theme.looks[name].join()) line.items[0].value = ids;
        return line;
      });
      if (list.items.length) doc.setIn([key, tier], list);
      else doc.deleteIn([key, tier]);
    }
    // last, whichever rarities came or went
    doc.deleteIn([key, "to_sort"]);
    const waiting = orderOf(theme).filter(name => theme.toSort.includes(name));
    if (waiting.length) {
      const list = doc.createNode(waiting);
      list.flow = true;
      doc.setIn([key, "to_sort"], list);
    }
    const order = [...ALL, "to_sort"];
    doc.get(key).items.sort((a, b) => order.indexOf(String(a.key)) - order.indexOf(String(b.key)));
  }
  return doc.toString({ lineWidth: 0, flowCollectionPadding: false });
}
