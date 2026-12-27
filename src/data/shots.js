import shots from "../../data/shots.yaml";
import { variants } from "./collection.js";

// What comes out of a gun (data/shots.yaml), by who has it, with their BrickLink ID, and which item it is:
// { bullet, colours }, or null if nothing is seen of it.
const byWho = new Map(Object.entries(shots.figures).flatMap(([kind, who]) => who.map(each => [String(each), kind])));
const names = new Map(variants.map(({ character, variant }) => [variant.brickLinkId, character.name]));

export function shotOf(id, item) {
  const own = shots.items[item];
  if (!own || own === "nothing") return null;
  const kinds = [byWho.get(id) ?? byWho.get(names.get(id)) ?? own].flat();
  return kinds[0] === "bullet" ? { bullet: true, colours: [] } : { bullet: false, colours: kinds.map(kind => shots.colours[kind]) };
}
