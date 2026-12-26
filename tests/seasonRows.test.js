import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import { seasonRows } from "../src/lib/seasonRows.js";

const read = file => load(fs.readFileSync(new URL(`../data/${file}.yaml`, import.meta.url), "utf8"));

const layout = { first: ["Kai", "Jay"], seasons: [{ key: "one" }, { key: "two" }, { key: "three" }] };
const who = (name, season) => ({ name, season });
const names = rows => rows.map(({ season, characters }) => [season.key, characters.map(({ name }) => name)]);

test("every season starts with the same characters, and the rest keep their order", () => {
  const rows = seasonRows(layout, [who("Snake", "one"), who("Jay", "one"), who("Bat", "one"), who("Kai", "one"), who("Jay", "three")]);
  assert.deepEqual(names(rows), [["one", ["Kai", "Jay", "Snake", "Bat"]], ["three", ["Jay"]]]);
});

test("nobody is lost without a season, or with one that does not exist", () => {
  assert.deepEqual(names(seasonRows(layout, [who("Snake", "four"), who("Jay")])), [["unsettled", ["Jay", "Snake"]]]);
});

for (const [theme, { first, seasons }] of Object.entries(read("seasons"))) {
  const characters = read(theme);

  test(`${theme}: the seasons that figures name exist, each once`, () => {
    const keys = seasons.map(({ key }) => key);
    assert.equal(new Set(keys).size, keys.length);
    assert.deepEqual(characters.filter(({ season }) => season && !keys.includes(season)).map(({ name, season }) => `${name}: ${season}`), []);
  });

  test(`${theme}: whoever comes first is in the theme`, () => {
    const known = new Set(characters.map(({ name }) => name));
    assert.deepEqual(first.filter(name => !known.has(name)), []);
  });
}
