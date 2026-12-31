import rarity from "../../../../data/rarity.yaml";
import config from "../../../../data/tactics.yaml";
import { NEW, priceOf as priceIn, tierIn } from "../../../game/tactics/collection.js";
import { createStore } from "../../../lib/store.js";

// The collection of the tactics game, as it is kept in the browser. Its rules are in src/game/tactics/collection.js

export const tacticsCollection = createStore(NEW, { key: "tactics-collection" });

export const tierOf = kind => tierIn(rarity, kind);
export const priceOf = kind => priceIn(config, rarity, kind);
export { rarity };
