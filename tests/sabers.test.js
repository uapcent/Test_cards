import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import { itemsOf } from "../scripts/lib/items.js";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { isLightsaber, isRepulsor } from "../src/lib/shiningItems.js";
import { igniteSabers, sabersOf, swingSabers, switchOffSabers, trailStrength } from "../src/lib/three/sabers.js";

const items = itemsOf(load(fs.readFileSync(new URL("../scripts/held-items.yaml", import.meta.url), "utf8")).items);

test("what gives light is known by its name", () => {
  const names = Object.keys(items);
  assert.deepEqual(names.filter(isLightsaber), names.filter(name => /lightsaber/i.test(items[name].name)));
  assert.deepEqual(names.filter(isRepulsor), names.filter(name => items[name].name === "Repulsor"));
  assert.ok(names.filter(isLightsaber).length >= 6 && !isLightsaber(undefined) && !isLightsaber("sword"));
});

const plastic = transparent => new THREE.MeshStandardMaterial({ color: "#100000", transparent });
const bar = (from, to) => new THREE.CylinderGeometry(0.1, 0.1, to - from, 8).translate(0, (from + to) / 2, 0);
// a hilt with a blade that begins inside it, or one at each end, in a hand 2 above the floor
function figureWith({ double = false } = {}) {
  const blade = double ? mergeGeometries([bar(0.4, 2.4), bar(-2.4, -0.4)]) : bar(0.4, 2.4);
  const node = new THREE.Group();
  node.add(new THREE.Mesh(bar(-0.6, 0.6), plastic(false)), new THREE.Mesh(blade, plastic(true)));
  node.position.y = 2;
  const root = new THREE.Group();
  root.add(node);
  const scene = new THREE.Scene();
  scene.add(root);
  const sabers = sabersOf([{ side: "right", name: "lightsaber-red-blade", node }, { side: "left", name: "sword", node }]);
  return { figure: { root, sabers }, node, scene };
}

test("a blade shines from the hilt to its tip, at each end that has one", () => {
  const [one, ...others] = figureWith().figure.sabers;
  assert.equal(others.length, 0);
  assert.ok(Math.abs(one.from - 0.6) < 1e-6 && Math.abs(one.to - 2.4) < 1e-6);
  const ends = figureWith({ double: true }).figure.sabers.map(({ to }) => Math.sign(to));
  assert.deepEqual(ends, [1, -1]);
});

test("only a swing leaves a trail, and it is gone soon after", () => {
  assert.equal(trailStrength(2), 0);
  assert.equal(trailStrength(40), 1);
  const { figure, node } = figureWith();
  igniteSabers(figure);
  const actor = { figure, seed: 0 };
  const { trail } = figure.ignited.blades[0];
  let seconds = 0;
  const go = (turn, frames) => {
    for (let at = 0; at < frames; at++) {
      node.rotation.x += turn;
      swingSabers(actor, (seconds += 1 / 60), 1 / 60, false);
    }
  };
  go(0.01, 60);
  assert.equal(trail.visible, false, "at rest");
  go(0.3, 6);
  assert.equal(trail.visible, true, "swinging");
  assert.ok(trail.geometry.attributes.position.array.every(Number.isFinite));
  go(0, 20);
  assert.equal(trail.visible, false, "afterwards");
  // back from another tab, somewhere else
  seconds += 30;
  go(2, 1);
  assert.equal(trail.visible, false, "after a pause");
});

test("with less motion a blade is lit at once, without a trail", () => {
  const { figure } = figureWith();
  igniteSabers(figure);
  swingSabers({ figure, seed: 0 }, 1, 0.016, true);
  const [{ halo, trail, to }] = figure.ignited.blades;
  assert.equal(halo.material.uniforms.to.value, to);
  assert.equal(trail.visible, false);
});

test("switched off, nothing of it is left", () => {
  const { figure, node, scene } = figureWith({ double: true });
  const count = () => {
    let nodes = 0;
    scene.traverse(() => nodes++);
    return nodes;
  };
  const [before, { material }] = [count(), node.children[1]];
  for (let round = 0; round < 2; round++) {
    igniteSabers(figure);
    assert.ok(count() > before && node.children[1].material !== material);
    switchOffSabers(figure);
    assert.equal(count(), before);
    assert.equal(node.children[1].material, material);
  }
  switchOffSabers(figure);
});
