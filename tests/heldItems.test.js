import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import { withHands } from "../scripts/lib/heldItems.js";
import { RECENT, remember, searchShelf, shelve } from "../src/lib/itemShelf.js";

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const items = JSON.parse(read("assets/figures_3d/items/index.json"));
const held = load(read("data/held-items.yaml"));
const shelf = shelve(items, Object.values(held));

test("no two items have the same label", () => {
  const labels = shelf.map(item => item.label.toLowerCase());
  assert.equal(new Set(labels).size, labels.length);
});

test("an item says what sets it apart from others with its name", () => {
  const some = shelve({ katana: { name: "Katana", use: "blade" }, "pearl-gold-katana": { name: "Katana", use: "blade" }, mug: { name: "Mug", use: "none" } }, []);
  assert.deepEqual(Object.fromEntries(some.map(item => [item.slug, item.label])), { katana: "Katana", "pearl-gold-katana": "Katana, pearl gold", mug: "Mug" });
});

test("what most figures hold comes first", () => {
  const used = shelf.map(item => item.used);
  assert.deepEqual(used, used.toSorted((a, b) => b - a));
  // one in each hand is still one figure
  assert.equal(shelve({ mug: { name: "Mug", use: "none" } }, [{ right: "mug", left: "mug" }])[0].used, 1);
});

test("the search goes with the kind", () => {
  const guns = searchShelf(shelf, { query: "", use: "gun" });
  assert.ok(guns.length > 0 && guns.every(item => item.use === "gun"));
  assert.ok(searchShelf(shelf, { query: "gold katana", use: "all" }).some(item => item.slug === "pearl-gold-katana"));
  assert.deepEqual(searchShelf(shelf, { query: "katana", use: "gun" }), []);
});

test("an item chosen again goes to the front", () => {
  assert.deepEqual(remember(["a", "b", "c"], "b"), ["b", "a", "c"]);
  assert.equal(remember(["a", "b", "c", "d", "e", "f"], "g").length, RECENT);
});

test("every icon is of an item, and every item with a model has one", () => {
  const files = fs.readdirSync(new URL("../assets/figures_3d/items/", import.meta.url));
  const named = ending => files.filter(file => file.endsWith(ending)).map(file => file.slice(0, -ending.length)).sort();
  assert.deepEqual(named(".webp"), [...named(".glb"), ...named(".glb.gz")].sort());
});

const FILE = "# Who holds what\n\n# Ninjago\nnjo0007: { left: katana } # Kai\nnjo0010: { right: spear, left: mug, idle: personality } # Zane\n";

test("changing hands changes one line and keeps its comment", () => {
  assert.equal(withHands(FILE, { id: "njo0007", right: "sword" }), FILE.replace("{ left: katana }", "{ right: sword }"));
  assert.equal(withHands(FILE, { id: "njo0010", right: "mug", left: "spear", idle: "personality" }), FILE.replace("right: spear, left: mug", "right: mug, left: spear"));
});

test("empty hands take the line away, and undoing it brings the figure back in its place", () => {
  const without = withHands(FILE, { id: "njo0007" });
  assert.ok(!without.includes("njo0007"));
  assert.equal(withHands(without, { id: "njo0007", left: "katana", name: "Kai", theme: "Ninjago" }), FILE);
});

test("line ends stay as they were, and a number is quoted", () => {
  const windows = FILE.replaceAll("\n", "\r\n");
  assert.equal(withHands(windows, { id: "njo0007", right: "sword" }), windows.replace("{ left: katana }", "{ right: sword }"));
  assert.deepEqual(load(withHands(FILE, { id: "71011", right: "mug", name: "Someone", theme: "Ninjago" }))["71011"], { right: "mug" });
});
