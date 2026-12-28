import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import { itemsOf } from "../scripts/lib/items.js";
import * as THREE from "three";
import { SHOTS } from "../src/lib/shiningItems.js";
import { MOVES } from "../src/lib/three/poses.js";
import { fireGuns, gunsOf, loadGuns, muzzleOf, shotsBy, unloadGuns } from "../src/lib/three/shots.js";

const read = file => load(fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));

test("every gun says what it shoots, and everybody named is there", () => {
  const { colours, items, figures } = read("data/shots.yaml");
  const guns = Object.entries(itemsOf(read("scripts/held-items.yaml").items)).filter(([, { use }]) => ["gun", "hip"].includes(use)).map(([name]) => name);
  assert.deepEqual(Object.keys(items).sort(), guns.sort());
  for (const [item, kind] of Object.entries(items)) for (const each of [kind].flat()) assert.ok(["bullet", "nothing"].includes(each) || colours[each], item);
  const themes = fs.readdirSync(new URL("../data/", import.meta.url)).map(file => read(`data/${file}`)).filter(Array.isArray);
  const known = new Set(themes.flat().flatMap(({ name, variants = [] }) => [name, ...variants.map(({ image }) => image)]));
  for (const [kind, who] of Object.entries(figures)) {
    assert.ok(kind === "bullet" || colours[kind], kind);
    for (const each of who) assert.ok(known.has(each), each);
  }
});

test("a gun goes off just before each recoil", () => {
  for (const [move, recoil] of [["shoot", "recoil"], ["shootLow", "hipRecoil"]]) {
    const { seconds, steps } = MOVES[move];
    const recoils = steps.flatMap(([, pose], at) => (pose === recoil ? [steps[at - 1][0] * seconds] : []));
    assert.equal(recoils.length, SHOTS.length);
    recoils.forEach((when, at) => assert.ok(Math.abs(when - SHOTS[at]) < 0.02, `${move} ${when}`));
  }
  assert.deepEqual([null, 0, SHOTS[0], SHOTS[1]].map(shotsBy), [0, 0, 1, 2]);
});

// a barrel to the front on a handle, 2 above the floor
function figureWith(shot) {
  const node = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial();
  node.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), metal), new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1).translate(0, 0.4, 0.3), metal));
  node.position.y = 2;
  const root = new THREE.Group();
  root.add(node);
  const scene = new THREE.Scene();
  scene.add(root);
  const guns = gunsOf([{ side: "right", name: "blaster", node }], () => shot);
  const figure = { root, guns, weapon: { style: "gun", hand: "right" } };
  return { scene, node, figure, actor: { figure, move: null, began: null } };
}
const RED = { bullet: false, colours: ["#ff0000"] };

test("the muzzle is the middle of the front end", () => {
  const { node } = figureWith(RED);
  assert.ok(muzzleOf(node).distanceTo(new THREE.Vector3(0, 0.4, 0.8)) < 1e-6);
  assert.deepEqual(figureWith(null).figure.guns, []);
});

test("one shot from the hip has its muzzle at its upper end, and shoots that way", () => {
  const { scene, node, figure, actor } = figureWith(RED);
  figure.guns = gunsOf([{ side: "right", name: "wand", use: "hip", node }], () => RED);
  assert.ok(Math.abs(figure.guns[0].muzzle.y - 0.5) < 1e-6);
  // the arm back, so that it is level
  node.rotation.x = Math.PI / 2;
  scene.updateMatrixWorld(true);
  loadGuns(figure);
  Object.assign(actor, { move: "shootLow", began: 0 });
  fireGuns(actor, SHOTS[0] + 0.01);
  assert.ok(figure.loaded.flying[0].way.distanceTo(new THREE.Vector3(0, 0, 1)) < 1e-6);
});

test("two bolts leave the muzzle to the front, and are gone afterwards", () => {
  const { scene, figure, actor } = figureWith(RED);
  loadGuns(figure);
  const resting = scene.children.length;
  fireGuns(actor, 1);
  assert.equal(scene.children.length, resting);
  Object.assign(actor, { move: "shoot", began: 1 });
  let most = 0;
  for (let at = 0; at < MOVES.shoot.seconds; at += 1 / 60) {
    fireGuns(actor, 1 + at);
    most = Math.max(most, figure.loaded.flying.length);
    for (const { bolt } of figure.loaded.flying) assert.ok(bolt.position.z > 0.79 && Math.abs(bolt.position.y - 2.4) < 1e-6);
  }
  assert.equal(most, 2);
  actor.move = null;
  for (let at = 0; at < 1; at += 1 / 60) fireGuns(actor, 2 + at);
  assert.equal(scene.children.length, resting);
  // again, and off the stage while one is in the air
  Object.assign(actor, { move: "shoot", began: 5 });
  fireGuns(actor, 5);
  fireGuns(actor, 5.2);
  assert.ok(scene.children.length > resting);
  unloadGuns(figure);
  assert.equal(scene.children.length, resting);
});
