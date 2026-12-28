import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import { SLOTS, blockedSlots, buildCatalog, choose, clash, cleanName, faceOf, partIn, randomise, readLink, resolve, sameRecipe, turnHead, writeLink } from "../src/pages/creator/recipe.js";
import * as store from "../src/pages/creator/creatorStore.js";
import { searchParts, shelveParts, suggestName } from "../src/pages/creator/partShelf.js";

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

// The parts and items of the project itself, as the page gets them
const parts = JSON.parse(read("assets/figures_3d/parts/index.json"));
const items = JSON.parse(read("assets/figures_3d/items/index.json"));
const held = load(read("data/held-items.yaml"));
const { figures: models } = JSON.parse(read("assets/figures_3d/index.json"));
const faces = load(read("data/faces.yaml"));
const catalog = buildCatalog(parts, items, id => held[id] ?? {}, id => (models[id]?.faces === 2 ? (faces[id]?.front ?? 1) : null));
const figures = new Map();
for (const { key, name: theme } of load(read("data/themes.yaml")))
  for (const { name, variants } of load(read(`data/${key}.yaml`))) for (const { image, label } of variants) if (image) figures.set(image, { name, label: label ?? "", theme, order: figures.size });

const YODA = "sw0707";
const start = resolve(catalog, { headgear: "cas512", head: "dim017", torso: "njo0009", back: "sh0329", legs: "coltlbm03" });
const kai = { recipe: start.recipe, worn: null };
const put = (character, ...changes) => changes.reduce((now, [slot, id]) => choose(catalog, now, slot, id), character);

test("the parts to begin with are there", () => assert.deepEqual(start.lost, []));

test("every part has an icon, and every icon is of a part", () => {
  const files = fs.readdirSync(new URL("../assets/figures_3d/parts/", import.meta.url)).filter(file => file.endsWith(".webp"));
  const named = Object.entries(parts).flatMap(([slot, all]) => Object.keys(all).map(id => `${slot}-${id}.webp`));
  assert.deepEqual(files.sort(), named.sort());
});

test("a part goes by a figure that has it, and a figure has one part in a slot", () => {
  for (const [slot, all] of Object.entries(parts)) {
    const owners = Object.values(all).flatMap(part => part.figures);
    assert.equal(new Set(owners).size, owners.length, slot);
    for (const [id, part] of Object.entries(all)) assert.ok(part.figures.includes(id), `${slot} ${id}`);
  }
});

test("skeletons and battle droids give no parts, and C-3PO does", () => {
  const owners = new Set(Object.values(parts).flatMap(all => Object.values(all).flatMap(part => part.figures)));
  const { figures: index } = JSON.parse(read("assets/figures_3d/index.json"));
  for (const [id, { rig }] of Object.entries(index)) if (rig === "skeleton" || rig === "bricks") assert.ok(!owners.has(id), id);
  for (const id of ["sw0001c", "sw0300", "sw0515"]) assert.ok(!owners.has(id), id);
  assert.ok([...figures].some(([id, { name }]) => name === "C-3PO" && owners.has(id)));
});

test("a weapon for both hands empties the other one and blocks it", () => {
  const shielded = put(kai, ["left", "round-shield"]);
  assert.equal(shielded.recipe.left, "round-shield");
  const archer = put(shielded, ["right", "green-bow"]);
  assert.equal(archer.recipe.left, null);
  assert.deepEqual(blockedSlots(catalog, archer.recipe), { left: "right" });
  assert.equal(put(archer, ["left", "round-shield"]), archer);
  const free = put(archer, ["right", "katana"], ["left", "round-shield"]);
  assert.deepEqual([free.recipe.right, free.recipe.left], ["katana", "round-shield"]);
  // the same from the other side
  assert.deepEqual(blockedSlots(catalog, put(kai, ["right", "katana"], ["left", "green-bow"]).recipe), { right: "left" });
});

test("a head like Yoda's takes the headgear off, and an ordinary one brings it back", () => {
  const yoda = put(kai, ["head", YODA]);
  assert.equal(yoda.recipe.headgear, null);
  assert.deepEqual(blockedSlots(catalog, yoda.recipe), { headgear: "head" });
  assert.equal(put(yoda, ["torso", "sh0329"], ["head", "sw0365"], ["head", "njo0007"]).recipe.headgear, kai.recipe.headgear);
  // taken off by hand it stays off
  assert.equal(put(kai, ["headgear", null], ["head", YODA], ["head", "dim017"]).recipe.headgear, null);
});

test("going back to the character before undoes all of a change", () => {
  // each is a new one, so the page only has to keep the last
  const before = structuredClone(kai);
  put(kai, ["left", "katana"], ["right", "green-bow"], ["head", YODA]);
  randomise(catalog, kai);
  assert.deepEqual(kai, before);
});

test("a head with two faces turns, and only the other face than usual is remembered", () => {
  // the Queen has the first in front, and Green Lantern the second
  for (const [head, usual] of [["cas504", 1], ["sh0145", 2]]) {
    const plain = put(kai, ["head", head]);
    assert.equal(faceOf(catalog, plain.recipe), usual);
    const turned = turnHead(catalog, plain);
    assert.equal(turned.recipe.face, 3 - usual);
    assert.ok(!sameRecipe(plain.recipe, turned.recipe));
    assert.deepEqual(turnHead(catalog, turned).recipe, plain.recipe);
    // it stays with another hat, and in a link
    assert.equal(put(turned, ["headgear", "cas512"], ["torso", "sh0329"]).recipe.face, 3 - usual);
    assert.deepEqual(readLink(catalog, writeLink(turned.recipe, "")).recipe, turned.recipe);
    assert.ok(!writeLink(plain.recipe, "").includes("face"));
    // and goes with another head, but not with a locked one
    assert.equal(put(turned, ["head", "njo0007"]).recipe.face, undefined);
    assert.equal(randomise(catalog, turned, ["head"]).recipe.face, 3 - usual);
    assert.equal(randomise(catalog, turned).recipe.face, undefined);
  }
});

test("a head with one face has no other, whatever a link says", () => {
  const plain = put(kai, ["head", YODA]);
  assert.equal(faceOf(catalog, plain.recipe), null);
  assert.deepEqual(turnHead(catalog, plain).recipe, plain.recipe);
  assert.equal(resolve(catalog, { ...plain.recipe, face: 2 }).recipe.face, undefined);
  for (const face of ["7", "x", ""]) assert.equal(resolve(catalog, { ...kai.recipe, head: "cas504", face }).recipe.face, undefined);
  assert.equal(resolve(catalog, { ...kai.recipe, head: "nobody", face: 2 }).recipe.face, undefined);
});

const isRight = ({ recipe }) => {
  assert.deepEqual(resolve(catalog, recipe), { recipe, lost: [] });
  for (const slot of Object.keys(blockedSlots(catalog, recipe))) assert.equal(recipe[slot], null, slot);
};

test("random characters break no rule and have no clash", () => {
  let character = kai;
  const seen = { headgear: 0, back: 0, bare: 0, both: 0 };
  // so many that even the rarest, a head that takes no hair, is sure to come
  const rolls = 10000;
  for (let n = 0; n < rolls; n++) {
    character = randomise(catalog, character);
    isRight(character);
    assert.ok(!clash(catalog, character.recipe));
    seen.headgear += !!character.recipe.headgear;
    seen.back += !!character.recipe.back;
    seen.bare += !!partIn(catalog, "head", character.recipe.head).bare;
    seen.both += [character.recipe.right, character.recipe.left].some(id => id && items[id].hands === 2);
  }
  // about as many as in the collection, and nothing never comes
  assert.ok(seen.headgear > 0.8 * rolls && seen.headgear < 0.97 * rolls, `${seen.headgear} wear something`);
  assert.ok(seen.back > 0.3 * rolls && seen.back < 0.48 * rolls, `${seen.back} have something on the torso`);
  assert.ok(seen.both > 0 && seen.bare > 0);
});

test("what is locked stays, whatever it is, and the rest obeys it", () => {
  const some = [kai, put(kai, ["left", "round-shield"]), put(kai, ["right", "green-bow"]), put(kai, ["left", "green-bow"]), put(kai, ["head", YODA]), put(kai, ["headgear", null])];
  for (const character of some)
    for (let n = 0; n < 300; n++) {
      const locked = SLOTS.map(slot => slot.key).filter(() => Math.random() < 0.4);
      const next = randomise(catalog, character, locked);
      isRight(next);
      for (const slot of locked) assert.equal(next.recipe[slot], character.recipe[slot], slot);
      if (!clash(catalog, character.recipe) || !locked.includes("headgear") || !locked.includes("back")) assert.ok(!clash(catalog, next.recipe));
    }
  assert.deepEqual(randomise(catalog, kai, SLOTS.map(slot => slot.key)).recipe, kai.recipe);
});

test("a link there and back is the same character", () => {
  for (let n = 0; n < 200; n++) {
    const { recipe } = randomise(catalog, kai);
    assert.deepEqual(readLink(catalog, writeLink(recipe, "Jester & Kai #1 = 100%")), { recipe, lost: [], name: "Jester & Kai #1 = 100%" });
  }
  assert.equal(readLink(catalog, "#/creator"), null);
  assert.equal(readLink(catalog, "#/creator?name=Kai"), null);
  assert.equal(cleanName(`  a\n b ${"x".repeat(100)}`).length, 40);
});

test("a link with a part there is not says so, and keeps the rest", () => {
  const { recipe, lost } = readLink(catalog, "#/creator?headgear=zz1&head=zz2&torso=njo0009&legs=coltlbm03&right=constructor");
  assert.deepEqual(lost, [{ slot: "headgear", id: "zz1" }, { slot: "head", id: "zz2" }, { slot: "right", id: "constructor" }]);
  assert.deepEqual(recipe, { headgear: null, head: catalog.head[0].id, torso: "njo0009", back: null, legs: "coltlbm03", right: null, left: null });
});

test("a link that breaks a rule is put right", () => {
  isRight(readLink(catalog, `#/creator?headgear=cas512&head=${YODA}&torso=njo0009&legs=coltlbm03&right=katana&left=green-bow`));
});

test("a part is found by any figure that has it", () => {
  const [id, { figures: owners }] = Object.entries(parts.legs).find(([, part]) => part.figures.length > 1);
  assert.equal(resolve(catalog, { ...kai.recipe, legs: owners.at(-1) }).recipe.legs, id);
});

test("no two parts of a slot have the same label", () => {
  for (const slot of Object.keys(parts)) {
    const labels = shelveParts(catalog[slot], figures).map(part => part.label);
    assert.equal(new Set(labels).size, labels.length, slot);
  }
});

test("the search finds the parts of whoever has them, and only those", () => {
  const torsos = shelveParts(catalog.torso, figures);
  const found = searchParts(torsos, "kai");
  assert.ok(found.length > 3);
  for (const { id } of found) assert.ok(parts.torso[id].figures.some(owner => /\bkai\b/i.test(`${figures.get(owner).name} ${figures.get(owner).label}`)), id);
  assert.deepEqual(searchParts(torsos, "NJO0009").map(part => part.id), ["njo0009"]);
  assert.ok(searchParts(torsos, "star wars").length > 20);
  assert.equal(searchParts(torsos, "").length, torsos.length);
  // the second of two who share a head
  const heads = shelveParts(catalog.head, figures);
  const [id, { figures: owners }] = Object.entries(parts.head).find(([, part]) => new Set(part.figures.map(owner => figures.get(owner).name)).size > 1);
  assert.ok(searchParts(heads, figures.get(owners.at(-1)).name).some(part => part.id === id));
});

test("a name is suggested from the head and the torso", () => {
  assert.equal(suggestName("The Joker", "Kai"), "The Joker as Kai");
  assert.equal(suggestName("Kai", "Kai"), "Kai");
});

test("undoing goes back one change at a time, a random figure being one", () => {
  store.change(kai);
  store.change(choose(catalog, kai, "left", "round-shield"));
  const { recipe, worn } = store.getDraft();
  store.change(choose(catalog, { recipe, worn }, "right", "green-bow"));
  store.change(randomise(catalog, store.getDraft()));
  store.undo();
  assert.deepEqual([store.getDraft().recipe.right, store.getDraft().recipe.left], ["green-bow", null]);
  store.undo();
  assert.deepEqual([store.getDraft().recipe.right, store.getDraft().recipe.left], [null, "round-shield"]);
  store.undo();
  assert.equal(store.getDraft().recipe, kai.recipe);
  // there is nothing before the first
  store.undo();
  assert.equal(store.getDraft().recipe, kai.recipe);
});

test("undoing a part keeps the name, and undoing another character does not", () => {
  store.change(choose(catalog, kai, "left", "katana"));
  store.rename("Bob");
  store.undo();
  assert.equal(store.getDraft().name, "Bob");
  store.change(randomise(catalog, kai), "Alice");
  store.undo();
  assert.equal(store.getDraft().name, "Bob");
});

test("what could not be shown is taken back, with all that came after", () => {
  store.change(kai);
  for (const slot of ["left", "right"]) store.change(choose(catalog, store.getDraft(), slot, "katana"));
  store.takeBack(kai.recipe);
  assert.equal(store.getDraft().recipe, kai.recipe);
});

test("a saved character never takes the place of another", () => {
  const other = randomise(catalog, kai).recipe;
  assert.equal(store.save("Kai", kai.recipe).name, "Kai");
  assert.ok(store.save("Kai", kai.recipe).already);
  assert.equal(store.save("Kai", other).name, "Kai 2");
  assert.equal(store.save("Kai 2", kai.recipe).name, "Kai 3");
  assert.equal(store.save("Agent 7", kai.recipe).name, "Agent 7");
  assert.equal(store.save("Agent 7", other).name, "Agent 7 2");
  // there is no storage here, and it says so
  assert.equal(store.save("Kai", randomise(catalog, kai).recipe).kept, false);
});
