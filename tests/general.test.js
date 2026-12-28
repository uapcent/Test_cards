import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { gripsOf } from "../src/lib/three/grips.js";
import { angles } from "../src/lib/three/motion.js";
import { applyPose, movePose, MOVES, POSES, stalk } from "../src/lib/three/poses.js";
import { attacksOf, cheerOf, guardOf, idleOf, weaponOf } from "../src/lib/three/weapons.js";

// General Grievous: his second arms hang from the first, and each of his four hands has a lightsaber
const file = fs.readFileSync(new URL("../assets/figures_3d/sw0515.glb", import.meta.url));
const { nodes } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString("utf8"));
const childrenOf = name => (nodes.find(node => node.name === name).children ?? []).map(at => nodes[at].name);

test("his joints hang from each other as the bricks do", () => {
  assert.deepEqual(childrenOf("torso").sort(), ["armL", "armR", "head", "hips"]);
  for (const side of ["R", "L"]) {
    assert.deepEqual(childrenOf(`arm${side}`).sort(), [`arm${side}2`, `hand${side}`]);
    assert.deepEqual(childrenOf(`arm${side}2`), [`hand${side}2`]);
  }
  assert.deepEqual(childrenOf("hips"), ["legR", "legL"]);
});

test("each hand holds what is on its side", () => {
  const bones = { handR: {}, handR2: {}, handL: {}, handL2: {} };
  assert.deepEqual(gripsOf("sw0515", bones, "right").map(({ bone }) => bone), [bones.handR, bones.handR2]);
  assert.deepEqual(gripsOf("sw0515", bones, "left").map(({ bone }) => bone), [bones.handL, bones.handL2]);
});

test("only four hands with a blade in each fight his way", () => {
  const blades = { right: "blade", left: "blade" };
  assert.equal(weaponOf(blades).style, "blade");
  assert.equal(weaponOf({ right: "gun", left: "gun" }, true).style, "gun");
  assert.equal(weaponOf({ right: "blade" }, true).style, "blade");
  const weapon = weaponOf(blades, true);
  assert.equal(weapon.style, "four-blade");
  for (const move of [...attacksOf({ weapon }), guardOf({ weapon }), cheerOf({ weapon })]) {
    assert.ok(MOVES[move].four, move);
    for (const [, pose] of MOVES[move].steps) assert.ok(POSES[pose].armR2 && POSES[pose].armL2, pose);
    assert.equal(movePose(move, MOVES[move].seconds, {}, {}, weapon), null);
  }
  const idle = idleOf({ weapon, idle: "weapon", personality: "robot" });
  for (let at = 0; at < 40; at += 0.1) for (const each of Object.values(idle(at, 1)).flatMap(value => (typeof value === "object" ? Object.values(value) : value))) assert.ok(Number.isFinite(each));
});

test("however far he bows, his lower foot is on the floor and he stays above it", () => {
  for (const [lean, right, left] of [[0, 0, 0], [12, 14, -14], [30, 34, -30], [-8, 26, 34]]) {
    const { legR, legL, body } = stalk(lean, right, left);
    const lowest = [legR, legL].map(leg => {
      const foot = z => new THREE.Vector3(0, -1.35, z).applyAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(leg)).add(new THREE.Vector3(0, 1.35, 0));
      return Math.min(...[-0.5, 0.5].map(z => foot(z).applyAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(lean)).y + body.y));
    });
    assert.ok(Math.abs(Math.min(...lowest)) < 1e-6, `${lean}`);
  }
});

test("in all of his moves his lower foot stays on the floor, unless he leaps", () => {
  const weapon = weaponOf({ right: "blade", left: "blade" }, true);
  const idle = idleOf({ weapon, idle: "weapon", personality: "robot" });
  const [start, end] = [idle(1, 0), idle(9, 0)];
  // how high he is above where he would stand with these legs
  const above = ({ legR, legL, body }) => body.y - stalk(body.lean, angles(legR)[0] + body.lean, angles(legL)[0] + body.lean).body.y;
  for (const [name, { four, seconds }] of Object.entries(MOVES)) {
    if (!four) continue;
    let highest = 0;
    for (let at = 0; at < seconds; at += 0.01) {
      const pose = movePose(name, at, start, end, weapon);
      const now = above(pose);
      assert.ok(now > -1e-6, `${name} is in the floor at ${at.toFixed(2)}`);
      highest = Math.max(highest, now);
    }
    assert.ok(name === "pounce" ? highest > 1 : highest < 0.35, `${name}: ${highest}`);
  }
});

test("a second arm follows the first, unless it hangs from it or the pose moves it", () => {
  const figureWith = nested => {
    const [armR, armR2, body] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
    body.add(armR);
    (nested ? armR : body).add(armR2);
    const bones = { armR, armR2 };
    return { bones, body, rest: { armR: { quaternion: new THREE.Quaternion() }, armR2: { quaternion: new THREE.Quaternion() } } };
  };
  const angleOf = (nested, pose) => {
    const figure = figureWith(nested);
    applyPose(figure, pose);
    return Math.round(THREE.MathUtils.radToDeg(new THREE.Euler().setFromQuaternion(figure.bones.armR2.quaternion).x)) + 0;
  };
  assert.equal(angleOf(false, { armR: -50 }), -30);
  assert.equal(angleOf(true, { armR: -50 }), 0);
  assert.equal(angleOf(true, { armR: -50, armR2: 40 }), 40);
});
