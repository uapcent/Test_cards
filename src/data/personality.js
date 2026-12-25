import personalities from "../../data/personalities.yaml";
import { variants } from "./collection.js";

// How a figure stands when nothing is happening (data/personalities.yaml), by its BrickLink ID.
// Undefined if nobody said.
const byWho = new Map(Object.entries(personalities).flatMap(([kind, who]) => who.map(each => [String(each), kind])));
const names = new Map(variants.map(({ character, variant }) => [variant.brickLinkId, character.name]));

export const personalityOf = id => byWho.get(id) ?? byWho.get(names.get(id));
