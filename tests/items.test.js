import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import { itemsOf, withHints } from "../scripts/lib/items.js";

const read = file => load(fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
const { parts: hints, items } = read("scripts/held-items.yaml");
const { colours } = read("scripts/figures3d.yaml");
const all = itemsOf(items);

test("every colour is an item of its own", () => {
  const some = itemsOf({ axe: { name: "Axe", use: "heavy", parts: [{ part: "1", colour: "White" }, { part: "2", colour: "Red", goes: "clip" }], colours: { "black-axe": ["Black", "Blue"], "gold-axe": { name: "Golden axe", colour: ["White", "Gold"] } } } });
  assert.deepEqual(Object.keys(some), ["axe", "black-axe", "gold-axe"]);
  assert.deepEqual(some["black-axe"], { name: "Axe", use: "heavy", parts: [{ part: "1", colour: "Black" }, { part: "2", colour: "Blue", goes: "clip" }] });
  assert.equal(some["gold-axe"].name, "Golden axe");
  assert.ok(!("colours" in some.axe));
});

test("a colour too few, or a name used twice, is said", () => {
  const axe = { name: "Axe", parts: [{ part: "1", colour: "White" }, { part: "2", colour: "Red" }] };
  assert.throws(() => itemsOf({ axe: { ...axe, colours: { other: "Black" } } }), /other needs 2 colours/);
  assert.throws(() => itemsOf({ axe: { ...axe, colours: { sword: ["Black", "Red"] } }, sword: axe }), /two items "sword"/);
});

test("the items are those with a model, and their colours exist", () => {
  assert.deepEqual(Object.keys(all).sort(), Object.keys(read("assets/figures_3d/items/index.json")).sort());
  for (const [name, item] of Object.entries(all)) for (const { colour } of [...item.parts, ...(item.hose ? [item.hose] : [])]) assert.ok(colours[colour], `${name}: ${colour}`);
});

test("no two entries differ only in colour", () => {
  const plain = ({ name, colours: _, parts, ...item }) => JSON.stringify([item, parts.map(({ colour, ...part }) => part)]);
  assert.equal(new Set(Object.values(items).map(plain)).size, Object.keys(items).length);
});

test("how a hilt is held is said once, and not where it is on something else", () => {
  assert.deepEqual(withHints(hints, all.dagger.parts[0]).move, [0, -20, 0]);
  assert.equal(withHints(hints, all["long-staff"].parts[1]).move, undefined);
  assert.deepEqual(withHints(hints, all["golden-nunchucks"].parts[0]).move, [0, 0, 0]);
});
