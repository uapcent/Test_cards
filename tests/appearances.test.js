import assert from "node:assert/strict";
import { test } from "node:test";
import { loadCharacters, loadThemes } from "../scripts/lib/collection.js";
import { APPEARANCES, marksOf } from "../src/data/appearances.js";

const order = APPEARANCES.map(each => each.mark);

test("where someone appears is written with known marks, each once and in order, and only in Star Wars", () => {
  for (const theme of loadThemes()) {
    for (const { name, appears } of loadCharacters(theme)) {
      if (appears === undefined) continue;
      assert.equal(theme.key, "star-wars", name);
      assert.ok(Array.isArray(appears) && appears.length > 0, name);
      assert.deepEqual(appears, order.filter(mark => appears.includes(mark)), name);
    }
  }
});

test("the marks of the book are always shown, and a sequel only for who is in it", () => {
  const book = ["I", "II", "III", "IV", "V", "VI", "CW", "EU"];
  assert.deepEqual(marksOf(["I"]).map(each => each.mark), book);
  assert.deepEqual(marksOf(["I", "CW"]).filter(each => each.on).map(each => each.mark), ["I", "CW"]);
  assert.deepEqual(marksOf(["VII"]).map(each => each.mark), [...book.slice(0, 6), "VII", "CW", "EU"]);
});

test("the Star Wars characters are under a trilogy they appear in, or under none", () => {
  const trilogies = { "Prequel Trilogy": ["I", "II", "III", "CW"], "Original Trilogy": ["IV", "V", "VI"] };
  const characters = loadCharacters(loadThemes().find(theme => theme.key === "star-wars"));
  for (const { name, section, appears } of characters) {
    if (section === undefined) continue;
    assert.ok(trilogies[section], `${name}: ${section}`);
    if (appears) assert.ok(appears.some(mark => trilogies[section].includes(mark)), name);
  }
});
