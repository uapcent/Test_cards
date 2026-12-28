import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { propellersOf, spinPropellers, turnsAt } from "../src/lib/three/propellers.js";

const nodesOf = id => {
  const file = fs.readFileSync(new URL(`../assets/figures_3d/${id}.glb`, import.meta.url));
  return JSON.parse(file.toString("utf8", 20, 20 + file.readUInt32LE(12))).nodes;
};

test("Agent Chase's jetpack has one propeller, flat above him, that turns about its middle", () => {
  const spinning = nodesOf("agt004").filter(node => node.extras?.spins);
  assert.equal(spinning.length, 1);
  const [{ name, extras, translation }] = spinning;
  assert.match(name, /^torso-\d+$/);
  assert.deepEqual(extras.spins.map(Math.abs), [0, 1, 0]);
  // in the middle, and behind his back
  assert.ok(Math.abs(translation[0]) < 0.01 && translation[2] < -0.5, translation.join());
});

test("a propeller comes up to speed, and never jumps", () => {
  assert.equal(turnsAt(0), 0);
  let before = 0;
  for (let s = 1 / 60; s < 5; s += 1 / 60) {
    const step = turnsAt(s) - before;
    // less than half of the way to the next of three blades, or it would seem to go backwards
    assert.ok(step > 0 && step < 1 / 6, `${s}`);
    before = turnsAt(s);
  }
});

test("only the propeller turns, about its axle, and not for who asked for less motion", () => {
  const torso = new THREE.Group();
  const pack = new THREE.Mesh();
  const propeller = Object.assign(new THREE.Mesh(), { userData: { spins: [0, 1, 0] } });
  propeller.position.set(0, 1, -1);
  torso.add(pack, propeller);
  const actor = { figure: { propellers: propellersOf(torso) }, since: 2 };
  spinPropellers(actor, 2.3, false);
  assert.ok(propeller.quaternion.angleTo(new THREE.Quaternion()) > 0.1);
  assert.ok(new THREE.Vector3(0, 1, 0).applyQuaternion(propeller.quaternion).y > 0.9999);
  assert.deepEqual(propeller.position.toArray(), [0, 1, -1]);
  assert.equal(pack.quaternion.angleTo(new THREE.Quaternion()), 0);
  spinPropellers(actor, 2.3, true);
  assert.equal(propeller.quaternion.angleTo(new THREE.Quaternion()), 0);
  // a picture on a stand has none
  spinPropellers({ figure: {}, since: 0 }, 1, false);
});
