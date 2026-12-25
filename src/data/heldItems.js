import held from "../../data/held-items.yaml";

// What a figure has in its hands (data/held-items.yaml), by its BrickLink ID: { right, left },
// each the name of an item, or nothing
export const heldBy = id => held[id] ?? {};
