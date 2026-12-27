import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import { FILTERS, PLAIN_VIEW, countParts, describeFigure, neighbour, readView, reviewList, writeView } from "../src/pages/editor/figures3d/reviewFigures.js";

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

// The figures of the project itself, as the page describes them
const { figures: index } = JSON.parse(read("assets/figures_3d/index.json"));
const items = JSON.parse(read("assets/figures_3d/items/index.json"));
const held = load(read("data/held-items.yaml"));
const cards = new Map(
  load(read("data/themes.yaml")).flatMap(({ key, name: theme }) =>
    load(read(`data/${key}.yaml`)).flatMap(({ name, variants }) => variants.map(({ image, label }) => [image, { name, label, theme, themeKey: key }]))
  )
);
const itemOf = slug => slug && { slug, name: items[slug]?.name };
const figures = Object.entries(index).map(([id, entry]) =>
  describeFigure({ id, entry, card: cards.get(id) ?? { name: id }, held: { right: itemOf(held[id]?.right), left: itemOf(held[id]?.left) } })
);
const list = view => reviewList(figures, { ...PLAIN_VIEW, ...view });
const ids = view => list(view).shown.map(figure => figure.id);

test("an ID finds one figure", () => assert.deepEqual(ids({ q: "njo0492" }), ["njo0492"]));

test("a name finds all who have it, whatever the case", () => {
  const kais = figures.filter(figure => /kai/i.test(figure.name)).map(figure => figure.id);
  assert.ok(kais.length > 3);
  for (const id of kais) assert.ok(ids({ q: "KAI" }).includes(id), id);
});

test("an item finds who holds it", () => {
  const found = ids({ q: "katana" });
  const holders = figures.filter(figure => figure.holds.some(item => item.slug.includes("katana")));
  assert.ok(holders.length > 10);
  for (const { id } of holders) assert.ok(found.includes(id), id);
});

test("a part finds every figure with a note about it", () => {
  const count = countParts(figures);
  const [part, often] = [...count].sort((a, b) => b[1] - a[1])[0];
  assert.ok(often > 1);
  const found = list({ q: part }).shown.filter(figure => figure.notes.some(note => note.part === part));
  assert.equal(found.length, often);
});

test("every word has to be there", () => {
  assert.ok(ids({ q: "kai katana" }).length > 0);
  assert.deepEqual(ids({ q: "kai katana nobody" }), []);
});

test("the counts are what each filter shows", () => {
  for (const view of [{}, { theme: "ninjago" }, { q: "sword" }]) {
    const { counts } = list(view);
    for (const show of Object.keys(FILTERS)) assert.equal(counts[show], ids({ ...view, show }).length, `${show} ${JSON.stringify(view)}`);
  }
});

test("by print match the worst come first and those without one last", () => {
  const matches = list({ sort: "match" }).shown.map(figure => figure.match);
  const none = matches.indexOf(null);
  assert.ok(none > 0);
  assert.ok(matches.slice(none).every(match => match === null));
  assert.deepEqual(matches.slice(0, none), matches.slice(0, none).toSorted((a, b) => a - b));
});

const make = (id, more = {}) => describeFigure({ id, entry: { notes: [] }, card: { name: id }, ...more });

test("a checked figure is not to be checked, until it changes or is marked", () => {
  const { has } = FILTERS["to-check"];
  assert.equal(has(make("a1")), true);
  assert.equal(has(make("a1", { check: "same" })), false);
  assert.equal(has(make("a1", { check: "changed" })), true);
  assert.equal(has(make("a1", { check: "same", marked: true })), true);
  assert.equal(has(make("a1", { entry: { flat: "why" } })), false);
});

test("next goes on from a figure that is no longer shown", () => {
  const some = [make("a1"), make("a2", { check: "same" }), make("a3"), make("a10")];
  const view = reviewList(some, { ...PLAIN_VIEW, show: "to-check" });
  assert.equal(neighbour(view, "a2", 1), "a3");
  assert.equal(neighbour(view, "a2", -1), "a1");
  assert.equal(neighbour(view, "a3", 1), "a10");
  assert.equal(neighbour(view, "a10", 1), null);
});

test("the address keeps the view, and only what is not plain", () => {
  const view = { id: "sw1486", q: "red & blue", show: "not-exact", theme: "star-wars", sort: "match" };
  assert.deepEqual(readView(writeView(view)), view);
  assert.equal(writeView({ ...PLAIN_VIEW, id: "sw1486" }), "#/figures-3d?id=sw1486");
  assert.deepEqual(readView("#/figures-3d?show=toString&sort=what"), PLAIN_VIEW);
});
