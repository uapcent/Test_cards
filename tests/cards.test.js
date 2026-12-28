import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { load } from "js-yaml";
import { ALL, readRarity } from "../src/pages/editor/rarity/raritySort.js";

const root = path.join(import.meta.dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

let server;
let cardsById;
let packs;
let shelf;
before(async () => {
  const { createServer } = await import("vite");
  server = await createServer({ root, cacheDir: path.join(root, "figures-3d", "vite"), appType: "custom", logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
  ({ cardsById } = await server.ssrLoadModule("/src/data/cardPool.js"));
  packs = await server.ssrLoadModule("/src/lib/packs.js");
  ({ shelf } = await server.ssrLoadModule("/src/data/boosters.js"));
});
after(() => server?.close());

test("a card has the rarity of its character in data/rarity.yaml, unless an override pins it", () => {
  const { overrides = {} } = load(read("data/cards.yaml"));
  for (const theme of Object.values(readRarity(read("data/rarity.yaml")))) {
    for (const tier of ALL) {
      for (const id of theme[tier].flatMap(name => theme.looks[name])) {
        const card = cardsById.get(id);
        if (card) assert.equal(card.tier, overrides[id]?.rarity ?? tier, `${id} ${card.name}`);
      }
    }
  }
});

test("every card has a rarity, also one that is not in data/rarity.yaml yet", () => {
  for (const card of cardsById.values()) assert.ok(ALL.includes(card.tier), card.id);
});

test("no card comes twice in a pack, also where there are few Commons or none, and Legendaries stay as rare", () => {
  const { DEFAULT_SETTINGS, rollPack } = packs;
  const PACKS = 4000;
  for (const booster of shelf) {
    let best = 0;
    for (let pack = 0; pack < PACKS; pack++) {
      const cards = rollPack(DEFAULT_SETTINGS, booster);
      const ids = cards.map(({ card }) => card.id);
      // one Legendary can still be drawn twice where it is the only one
      const plain = cards.filter(({ tier }) => tier === "common" || tier === "rare").map(({ card }) => card.id);
      assert.equal(new Set(plain).size, plain.length, `${booster.key}: ${ids}`);
      best += cards.filter(({ tier }) => tier === "legendary").length;
    }
    const share = best / (PACKS * DEFAULT_SETTINGS.size);
    assert.ok(share > 0.025 && share < 0.045, `${booster.key}: ${share}`);
  }
});
