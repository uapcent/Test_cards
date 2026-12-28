import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import * as THREE from "three";
import { isUp, liftVisors, visorsOf } from "../src/lib/three/visors.js";
import { STYLES } from "../src/lib/three/weapons.js";

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url));
const { visors, parts } = load(read("scripts/figures3d.yaml").toString());
const MODELS = "assets/figures_3d/";
const nodesOf = id => {
  const file = read(`${MODELS}${id}.glb`);
  return JSON.parse(file.toString("utf8", 20, 20 + file.readUInt32LE(12))).nodes;
};

test("a visor opens on whoever wears it, and nobody is named for it", () => {
  // only plain .glb files: one with a hinge was built after there were any
  const opening = fs
    .readdirSync(new URL(`../${MODELS}`, import.meta.url))
    .filter(file => file.endsWith(".glb"))
    .map(file => file.slice(0, -4))
    .filter(id => nodesOf(id).some(node => node.extras?.opens));
  // Iron Man, a Mars Mission astronaut, a plain helmet of Lego City and a large visor
  for (const id of ["sh0164", "mm007", "cty0003", "col436"]) assert.ok(opening.includes(id), id);
  // moulded on the helmet: no part of its own
  for (const id of ["col444", "col451"]) assert.ok(!opening.includes(id), id);
  // up for good: the brim of a Rebel's helmet is in its way
  for (const id of ["sw1285", "sw1328"]) assert.ok(!opening.includes(id), id);
  for (const { hinge, opens, ...rest } of Object.values(visors)) {
    assert.ok(hinge.length === 2 && opens > 0 && opens <= 120);
    assert.deepEqual(rest, {});
  }
  assert.ok(Object.keys(visors).every(number => !(number in parts) && !/^(sh|sw|col|cty)/.test(number)));
});

test("a visor is shut in a fight, open to cheer, and otherwise up for 5 seconds in 25", () => {
  for (const { attack, guard, cheer } of Object.values(STYLES)) {
    for (const move of [...attack, guard, "hit"]) assert.equal(isUp(move, 5, 0), false, move);
    assert.equal(isUp(cheer, 0, 0), true, cheer);
    assert.equal(isUp(cheer, 0, 0, true), true, cheer);
  }
  for (const seed of [0, 1, 1.6, 2, 5, 12]) {
    const up = Array.from({ length: 1000 }, (_, at) => isUp(null, at / 10, seed));
    assert.equal(up[0], false);
    assert.ok(Math.abs(up.slice(250, 500).filter(Boolean).length - 50) <= 1, `${seed}`);
  }
  assert.equal(isUp(null, 5, 0), true);
  assert.equal(isUp(null, 5, 1), false);
  assert.equal(isUp(null, 5, 0, true), false);
});

test("the visor turns about its hinge, and nothing else on the head does", () => {
  const head = new THREE.Group();
  const helmet = Object.assign(new THREE.Mesh(), { name: "head-1" });
  const visor = Object.assign(new THREE.Mesh(), { name: "head-2", userData: { opens: 60 } });
  head.add(helmet, visor);
  const figure = { visors: visorsOf(head) };
  assert.deepEqual(figure.visors, [visor]);
  const actor = { figure, since: 0, seed: 0, shows: "cheer", lifted: 0 };
  for (let seconds = 0; seconds < 1; seconds += 0.016) liftVisors(actor, seconds, 0.016, false);
  assert.ok(Math.abs(visor.rotation.x + Math.PI / 3) < 1e-6);
  // its front edge goes up
  assert.ok(new THREE.Vector3(0, 0, 1).applyEuler(visor.rotation).y > 0.8);
  assert.equal(helmet.rotation.x, 0);
  actor.shows = "slash";
  for (let seconds = 0; seconds < 0.3; seconds += 0.016) liftVisors(actor, seconds, 0.016, false);
  assert.equal(Math.abs(visor.rotation.x), 0);
  // a picture on a stand has no head
  liftVisors({ figure: {}, seed: 0, since: 0 }, 1, 0.016, false);
});
