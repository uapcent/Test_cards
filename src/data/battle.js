import config from "../../data/battle.yaml";
import { cardPool } from "./cardPool.js";
import { themes } from "./collection.js";
import { buildDefs } from "../lib/battleCards.js";

// The battle cards, with their pictures and colours taken from the trading cards, so a
// figure looks the same in a fight as in a pack
const cardsById = new Map(cardPool.map(card => [card.id, card]));

export const battleDefs = buildDefs(config, id => {
  const card = cardsById.get(id);
  return card ? { label: card.label, image: card.cutout, accent: card.accent } : null;
});

export const battleConfig = config;
export const battleIcons = config.icons;
export const statusText = config.statuses;
export const ninjagoArt = themes.find(theme => theme.key === "ninjago")?.art ?? null;
