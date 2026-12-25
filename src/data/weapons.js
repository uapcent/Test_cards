import weapons from "../../data/weapons.yaml";
import { nameOf } from "./personality.js";

const styles = new Map(Object.entries(weapons.styles).flatMap(([style, items]) => items.map(item => [item, style])));

// How the items in its hands ({ right, left }, as in heldItems.js) are used, or null without a weapon:
//   style   one of data/weapons.yaml
//   hand    "right", "left", or "both" with one in each
//   shield  whether the other hand has a shield
export function weaponOf({ right, left }) {
  const [r, l] = [styles.get(right), styles.get(left)];
  if (!r && !l) return null;
  if (r === l) return { style: r, hand: "both", shield: false };
  // with two different ones it fights with the right, unless that is only a shield
  const hand = !r || (r === "shield" && l) ? "left" : "right";
  return { style: hand === "right" ? r : l, hand, shield: (hand === "right" ? l : r) === "shield" };
}

// "weapon", "personality" or "turns": how a figure with a weapon stands
export const standsBy = id => weapons.except[id] ?? weapons.except[nameOf(id)] ?? weapons.stands;
