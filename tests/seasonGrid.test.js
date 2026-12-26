import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import { seasonGrid } from "../src/lib/seasonGrid.js";

const read = file => load(fs.readFileSync(new URL(`../data/${file}.yaml`, import.meta.url), "utf8"));
const layouts = read("seasons");

const layout = { columns: [{ name: "Kai", names: ["Kai", "Kai ZX"] }, { name: "Jay" }], seasons: [{ key: "one" }, { key: "two" }, { key: "three" }] };
const who = (name, season) => ({ name, season });
const names = rows => rows.map(({ season, cells, others }) => [season.key, cells.map(cell => cell.map(({ name }) => name)), others.map(({ name }) => name)]);

test("everyone stands in the row of their season and the column of their name", () => {
  const rows = seasonGrid(layout, [who("Kai", "one"), who("Snake", "one"), who("Kai", "three"), who("Kai ZX", "three"), who("Jay", "three")]);
  assert.deepEqual(names(rows), [
    ["one", [["Kai"], []], ["Snake"]],
    ["two", [[], []], []],
    ["three", [["Kai", "Kai ZX"], ["Jay"]], []]
  ]);
});

test("seasons with nobody can be left out", () => {
  assert.deepEqual(names(seasonGrid(layout, [who("Jay", "two")], { empty: false })), [["two", [[], ["Jay"]], []]]);
});

test("nobody is lost without a season, or with one that does not exist", () => {
  const rows = seasonGrid(layout, [who("Jay"), who("Snake", "four")], { empty: false });
  assert.deepEqual(names(rows), [["unsettled", [[], ["Jay"]], ["Snake"]]]);
});

for (const [theme, { columns, seasons }] of Object.entries(layouts)) {
  const characters = read(theme);

  test(`${theme}: the seasons that figures name exist, each once`, () => {
    const keys = seasons.map(({ key }) => key);
    assert.equal(new Set(keys).size, keys.length);
    assert.deepEqual(characters.filter(({ season }) => season && !keys.includes(season)).map(({ name, season }) => `${name}: ${season}`), []);
  });

  test(`${theme}: every column has someone, under each of its names`, () => {
    const known = new Set(characters.map(({ name }) => name));
    assert.deepEqual(columns.flatMap(({ name, names = [name] }) => names).filter(name => !known.has(name)), []);
  });
}
