import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { PERSONALITIES } from "../src/lib/three/personalities.js";
import { powerAfter, propellersOf, spinPropellers } from "../src/lib/three/propellers.js";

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

const STEP = 1 / 60;

test("a propeller comes up to speed, and stays there", () => {
  let power = 0;
  for (let s = 0; s < 1; s += STEP) {
    const next = powerAfter(power, 0, s, STEP);
    assert.ok(next >= power && next <= 1);
    power = next;
  }
  assert.equal(power, 1);
  // a tab that was away for a while
  assert.equal(powerAfter(0.2, 0, 60, 50), 1);
});

test("it falters when the engine of the jetpack splutters, and only then", () => {
  let power = 1;
  let [lowest, faltered] = [1, 0];
  // twice round what he does
  for (let s = 0; s < 18; s += STEP) {
    const splutters = PERSONALITIES.jetpack(s, 0).splutters?.[0] ?? 0;
    power = powerAfter(power, splutters, s, STEP);
    if (power < 0.5) faltered += STEP;
    lowest = Math.min(lowest, power);
  }
  assert.ok(lowest < 0.25, `${lowest}`);
  assert.ok(faltered > 0.4 && faltered < 3, `${faltered}`);
  // nobody else has an engine
  for (const [name, stand] of Object.entries(PERSONALITIES)) if (name !== "jetpack") assert.equal(stand(5, 0).splutters, undefined, name);
});

test("only the propeller turns, about its axle, and not for who asked for less motion", () => {
  const torso = new THREE.Group();
  const pack = new THREE.Mesh();
  const propeller = Object.assign(new THREE.Mesh(), { userData: { spins: [0, 1, 0] } });
  propeller.position.set(0, 1, -1);
  torso.add(pack, propeller);
  const still = new THREE.Quaternion();
  const actor = { figure: { propellers: propellersOf(torso) }, power: 1, turned: 0 };
  spinPropellers(actor, {}, 2, 0.05, false);
  assert.ok(propeller.quaternion.angleTo(still) > 0.1);
  assert.ok(new THREE.Vector3(0, 1, 0).applyQuaternion(propeller.quaternion).y > 0.9999);
  assert.deepEqual(propeller.position.toArray(), [0, 1, -1]);
  assert.equal(pack.quaternion.angleTo(still), 0);
  spinPropellers(actor, {}, 2, 0.05, true);
  assert.equal(propeller.quaternion.angleTo(still), 0);
  // a picture on a stand has none
  spinPropellers({ figure: {} }, {}, 1, 0.05, false);
});
