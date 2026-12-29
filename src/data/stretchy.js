import stretchy from "../../data/stretchy.yaml";
import { variants } from "./collection.js";

// How a figure stretches (data/stretchy.yaml), by its BrickLink ID: { attack, arms }. Undefined if it does not.
const names = new Map(variants.map(({ character, variant }) => [variant.brickLinkId, character.name]));

export const stretchyOf = id => stretchy.figures?.[id] ?? stretchy.figures?.[names.get(id)];
