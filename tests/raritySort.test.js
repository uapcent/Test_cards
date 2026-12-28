import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import * as sort from "../src/pages/editor/rarity/raritySort.js";

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
// git may have given it Windows line ends; the dev server keeps those when it saves
const text = read("data/rarity.yaml").replace(/\r\n/g, "\n");
const themes = sort.readRarity(text);
const collection = load(read("data/themes.yaml")).flatMap(({ key }) => load(read(`data/${key}.yaml`)).flatMap(({ variants }) => variants.map(({ image }) => image).filter(Boolean)));

// a little random generator that always gives the same numbers
function dice(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}
const shuffled = (list, random) => list.map(each => [random(), each]).sort(([a], [b]) => a - b).map(([, each]) => each);

const make = (legendary, epic, rare) => {
  const names = Array.from({ length: legendary + epic + rare }, (_, i) => `c${i}`);
  return { ...sort.EMPTY, legendary: names.slice(0, legendary), epic: names.slice(legendary, legendary + epic), rare: names.slice(legendary + epic), toSort: names, looks: Object.fromEntries(names.map(name => [name, [name]])) };
};

// Answers everything as somebody would whose true order this is
function play(theme, truth) {
  const rank = new Map(truth.map((name, index) => [name, index]));
  let asked = 0;
  for (;;) {
    let step = sort.advance(theme);
    theme = step.theme;
    if (!step.search) return { theme, asked };
    let { search } = step;
    while (sort.rivalOf(search)) {
      asked++;
      search = sort.answer(search, rank.get(search.name) < rank.get(sort.rivalOf(search)) ? "won" : "lost");
    }
    theme = sort.settle(theme, search).theme;
  }
}
const check = (theme, truth, message) => {
  const top = [...theme.legendary, ...theme.epic];
  assert.deepEqual(top, truth.slice(0, top.length), message);
  assert.deepEqual([...theme.rare].sort(), truth.slice(top.length).sort(), message);
};

test("whatever the first guess, the Legendaries and Epics end in their true order", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const random = dice(seed);
    const sizes = [Math.floor(random() * 5), 1 + Math.floor(random() * 8), Math.floor(random() * 30)];
    const theme = make(...sizes);
    const truth = shuffled(theme.toSort, random);
    const { theme: done } = play(theme, truth);
    assert.deepEqual([done.legendary.length, done.epic.length, done.rare.length], sizes);
    check(done, truth, `seed ${seed}`);
  }
});

test("a new figure finds its place, and so does everybody after more places or a second look", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const random = dice(seed);
    let theme = make(3, 7, 20);
    const truth = shuffled([...theme.toSort, "new"], random);
    ({ theme } = play(theme, truth));
    const added = play(sort.addCharacter(theme, "new", ["x1"], false), truth);
    assert.ok(added.asked <= 5, `${added.asked} questions`);
    check(added.theme, truth, `added, seed ${seed}`);
    check(play(sort.resize(added.theme, "epic", 1), truth).theme, truth, `one more Epic, seed ${seed}`);
    check(sort.resize(added.theme, "legendary", 1), truth, `one more Legendary, seed ${seed}`);
    // the owner changed their mind about one
    const [mind] = shuffled([...added.theme.legendary, ...added.theme.epic], random);
    const other = truth.filter(name => name !== mind);
    other.splice(Math.floor(random() * truth.length), 0, mind);
    check(play(sort.sortAgain(added.theme, [mind]), other).theme, other, `second thoughts, seed ${seed}`);
  }
});

test("making room leaves everybody else where they were", () => {
  const { theme } = play(make(2, 3, 10), make(2, 3, 10).toSort);
  let { theme: next, search } = sort.advance(sort.addCharacter(theme, "new", [], false));
  while (sort.rivalOf(search)) search = sort.answer(search, "won");
  const { theme: placed, report } = sort.settle(next, search);
  assert.deepEqual(report, { name: "new", from: "rare", to: "legendary", moved: [{ name: "c1", from: "legendary", to: "epic" }, { name: "c4", from: "epic", to: "rare" }] });
  const roomy = sort.makeRoom(placed, report);
  assert.deepEqual([roomy.legendary, roomy.epic, roomy.rare], [["new", "c0", "c1"], theme.epic, theme.rare]);
});

test("equal means just below", () => {
  const theme = { ...make(1, 3, 0), toSort: ["c3"] };
  let { search } = sort.advance(theme);
  const rival = sort.rivalOf(search);
  search = sort.answer(search, "same");
  assert.equal(sort.rivalOf(search), null);
  const { epic, legendary } = sort.settle(theme, search).theme;
  const order = [...legendary, ...epic];
  assert.equal(order.indexOf("c3"), order.indexOf(rival) + 1);
});

test("the file is written back as it was, and a comment goes along with its line", () => {
  assert.equal(sort.writeRarity(text, themes), text);
  const own = "dc:\n  epic:\n    # the best one\n    - Batman: [a1, a2]\n    - Robin: [b1]\n  rare:\n    - Joker: [c1]\n  to_sort: [Joker]\n";
  const dc = sort.readRarity(own).dc;
  const next = sort.addLook(sort.addCharacter(sort.sortAgain({ ...dc, epic: ["Robin", "Batman"] }, []), "Ace: the dog", ["1"], true), "Robin", "b2");
  assert.equal(
    sort.writeRarity(own, { dc: next }),
    "dc:\n  epic:\n    - Robin: [b1, b2]\n    # the best one\n    - Batman: [a1, a2]\n  rare:\n    - Joker: [c1]\n  common:\n    - \"Ace: the dog\": [\"1\"]\n  to_sort: [Joker]\n"
  );
});

test("every look in rarity.yaml is a figure of the collection, and is there once", () => {
  const ids = new Set(collection.map(image => String(image).replace(/^.*\//, "").replace(/\.(png|jpe?g|webp)$/i, "")));
  const seen = new Set();
  for (const theme of Object.values(themes)) {
    for (const [name, looks] of Object.entries(theme.looks)) {
      assert.ok(looks.length, `${name} has no look`);
      for (const look of looks) {
        assert.ok(ids.has(look), `${name}: ${look} is not in the collection`);
        assert.ok(!seen.has(look), `${look} is there twice`);
        seen.add(look);
      }
    }
    const names = sort.ALL.flatMap(tier => theme[tier]);
    assert.equal(new Set(names).size, names.length);
    for (const name of theme.toSort) assert.ok(sort.NAMED.some(tier => theme[tier].includes(name)), `${name} is in to_sort only`);
  }
});
