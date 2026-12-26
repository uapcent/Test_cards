// The rules of the creator: which parts go together, a random figure, and a character as a link. Nothing here knows
// React, three.js or the page, so tests/ can try it by itself.
//
// A character is a recipe with something in each slot, or nothing (null) where that is allowed. A part goes by the
// BrickLink ID of a figure that has it, and what is in the hands by its name in the files:
//   { headgear: "cas512", head: "dim017", torso: "njo0009", back: "sh0329", legs: "coltlbm03", right: "green-bow", left: null }

export const SLOTS = [
  { key: "headgear", label: "Headgear", optional: true },
  { key: "head", label: "Head" },
  { key: "torso", label: "Torso" },
  { key: "back", label: "On the torso", optional: true },
  { key: "legs", label: "Legs" },
  { key: "right", label: "Right hand", optional: true },
  { key: "left", label: "Left hand", optional: true }
];
const KEYS = SLOTS.map(slot => slot.key);
const OTHER = { right: "left", left: "right" };
export const isHand = slot => slot in OTHER;

// All there is to choose from, ready for the functions below
//   parts   assets/figures_3d/parts/index.json
//   items   assets/figures_3d/items/index.json
//   heldBy  what a figure holds, { right, left }
export function buildCatalog(parts, items, heldBy) {
  const held = Object.entries(items).filter(([, item]) => !item.error).map(([id, { hands }]) => ({ id, both: hands === 2 }));
  const lists = { ...Object.fromEntries(Object.entries(parts).map(([slot, all]) => [slot, Object.entries(all).map(([id, part]) => ({ id, ...part }))])), right: held, left: held };
  const found = {};
  for (const slot of KEYS) {
    found[slot] = new Map(lists[slot].map(part => [part.id, part]));
    // any figure that has the part leads to it, for when it goes by another one than it did
    for (const part of lists[slot]) for (const figure of part.figures ?? []) if (!found[slot].has(figure)) found[slot].set(figure, part);
  }
  const have = slot => new Set(lists[slot].flatMap(part => part.figures));
  const [hats, backs] = [have("headgear"), have("back")];
  // which of the slots that can be empty each real figure fills
  const fillings = [...have("torso")].map(id => {
    const { right, left } = heldBy(id);
    return { headgear: hats.has(id), back: backs.has(id), right: !!right, left: !!left };
  });
  return { ...lists, found, fillings };
}

export const partIn = (catalog, slot, id) => catalog.found[slot].get(id) ?? null;
const isBare = (catalog, recipe) => !!partIn(catalog, "head", recipe.head)?.bare;
const needsBoth = (catalog, id) => !!id && !!partIn(catalog, "right", id)?.both;
export const clash = (catalog, { headgear, back }) => !!headgear && !!back && !!partIn(catalog, "back", back)?.clashes?.includes(headgear);

// The slots that cannot be used, each with the slot whose part is why: { left: "right" }
export function blockedSlots(catalog, recipe) {
  const blocked = {};
  if (isBare(catalog, recipe)) blocked.headgear = "head";
  for (const hand of ["right", "left"]) if (needsBoth(catalog, recipe[hand])) blocked[OTHER[hand]] = hand;
  return blocked;
}

// A recipe with whatever its rules do not allow taken out
function settle(catalog, recipe) {
  const settled = { ...recipe };
  if (isBare(catalog, settled)) settled.headgear = null;
  if (needsBoth(catalog, settled.right) || (settled.right && needsBoth(catalog, settled.left))) settled.left = null;
  return settled;
}

// Puts a part in a slot. A character here is { recipe, worn }, where `worn` is the headgear that a head like
// Yoda's took off, for when an ordinary one comes back.
export function choose(catalog, character, slot, id) {
  const { recipe, worn = null } = character;
  if (recipe[slot] === id || blockedSlots(catalog, recipe)[slot]) return character;
  const next = { ...recipe, [slot]: id };
  if (isHand(slot) && needsBoth(catalog, id)) next[OTHER[slot]] = null;
  if (slot !== "head") return { recipe: next, worn: slot === "headgear" ? null : worn };
  if (isBare(catalog, next)) return { recipe: { ...next, headgear: null }, worn: next.headgear ?? worn };
  return { recipe: { ...next, headgear: next.headgear ?? worn }, worn: null };
}

// Another part in every slot but the locked ones. Which are left empty is copied from a real figure, so that as many
// have a cape or a hat as in the collection; the parts themselves are any that fit.
export function randomise(catalog, { recipe }, locked = [], chance = Math.random) {
  const free = slot => !locked.includes(slot);
  const pick = parts => parts[Math.floor(chance() * parts.length)]?.id ?? null;
  const filling = catalog.fillings[Math.floor(chance() * catalog.fillings.length)];
  const willFill = slot => (free(slot) ? filling[slot] : !!recipe[slot]);
  const next = { ...recipe };

  if (free("head")) next.head = pick(willFill("headgear") ? catalog.head.filter(part => !part.bare) : catalog.head);
  for (const slot of ["torso", "legs"]) if (free(slot)) next[slot] = pick(catalog[slot]);
  if (free("back")) next.back = filling.back ? pick(free("headgear") ? catalog.back : catalog.back.filter(part => !clash(catalog, { headgear: next.headgear, back: part.id }))) : null;
  if (free("headgear")) next.headgear = filling.headgear && !isBare(catalog, next) ? pick(catalog.headgear.filter(part => !clash(catalog, { headgear: part.id, back: next.back }))) : null;

  const oneHanded = catalog.right.filter(item => !item.both);
  // the right first: what it gets has to leave room for the left, and then the left goes by it
  for (const hand of ["right", "left"]) {
    if (!free(hand)) continue;
    const other = OTHER[hand];
    const known = hand === "left" || !free(other);
    if (!filling[hand] || (known && needsBoth(catalog, next[other]))) next[hand] = null;
    else next[hand] = pick((known ? next[other] : filling[other]) ? oneHanded : catalog[hand]);
  }
  return { recipe: next, worn: null };
}

// A recipe from outside, a link or what the browser kept, made of parts there are. `lost` says what was not found,
// [{ slot, id }]: such a slot is left empty if it can be, and otherwise gets the first part of the list.
export function resolve(catalog, asked) {
  const lost = [];
  const recipe = {};
  for (const { key, optional } of SLOTS) {
    const id = asked?.[key] ?? null;
    const part = id && partIn(catalog, key, id);
    if (!part && (id || !optional)) lost.push({ slot: key, id });
    recipe[key] = part?.id ?? (optional ? null : catalog[key][0].id);
  }
  return { recipe: settle(catalog, recipe), lost };
}

export const sameRecipe = (a, b) => KEYS.every(key => (a?.[key] ?? null) === (b?.[key] ?? null));

// ---------- as a link ----------

export const NAME_LENGTH = 40;
export const cleanName = name => String(name ?? "").replace(/\s+/g, " ").trim().slice(0, NAME_LENGTH).trim();

// #/creator?head=dim017&torso=njo0009...
export function writeLink(recipe, name) {
  const said = new URLSearchParams();
  for (const key of KEYS) if (recipe[key]) said.set(key, recipe[key]);
  if (cleanName(name)) said.set("name", cleanName(name));
  return `#/creator?${said}`;
}

// { recipe, lost, name }, or null for an address without a character
export function readLink(catalog, hash) {
  const said = new URLSearchParams(hash.split("?")[1] ?? "");
  if (!KEYS.some(key => said.get(key))) return null;
  return { ...resolve(catalog, Object.fromEntries(said)), name: cleanName(said.get("name")) };
}
