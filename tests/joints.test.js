import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { measureJoints } from "../src/lib/three/joints.js";
import { actOut, angles } from "../src/lib/three/motion.js";
import { PERSONALITIES } from "../src/lib/three/personalities.js";
import { applyPose, movePose, MOVES, POSES, unturned } from "../src/lib/three/poses.js";
import { STYLES, standWith } from "../src/lib/three/weapons.js";

// A figure with the joints and the sizes of an ordinary one, of boxes: [joint, hangs from, where, lowest corner, highest corner]
const SHAPES = [
  ["torso", null, [0, 0, 0], [-0.47, -0.8, -0.25], [0.47, 0, 0.25]],
  ["head", "torso", [0, 0.6, 0], [-0.32, -0.6, -0.32], [0.32, 0.1, 0.32]],
  ["armR", "torso", [-0.389, -0.223, 0], [-0.25, -0.56, -0.16], [0.17, 0.16, 0.34]],
  ["armL", "torso", [0.387, -0.222, 0], [-0.17, -0.56, -0.16], [0.25, 0.16, 0.34]],
  ["handR", "armR", [-0.125, -0.475, 0.238], [-0.15, -0.12, -0.32], [0.15, 0.19, 0.39]],
  ["handL", "armL", [0.125, -0.475, 0.25], [-0.15, -0.12, -0.32], [0.15, 0.19, 0.39]],
  ["hips", "torso", [0, -0.8, 0], [-0.48, -0.3, -0.25], [0.48, 0, 0.25]],
  ["legR", "hips", [0, -0.3, 0], [-0.49, -0.7, -0.22], [-0.04, 0.22, 0.28]],
  ["legL", "hips", [0, -0.3, 0], [0.04, -0.7, -0.22], [0.49, 0.22, 0.28]]
];
function figureOf() {
  const [root, body] = [new THREE.Group(), new THREE.Group()];
  const model = new THREE.Group();
  model.position.y = 1.8;
  root.add(body);
  body.add(model);
  const bones = {};
  for (const [name, parent, at, low, high] of SHAPES) {
    const [min, max] = [low, high].map(corner => new THREE.Vector3(...corner));
    const size = max.clone().sub(min);
    bones[name] = new THREE.Mesh(new THREE.BoxGeometry(...size).translate(...min.addScaledVector(size, 0.5)));
    bones[name].name = name;
    bones[name].position.set(...at);
    (bones[parent] ?? model).add(bones[name]);
  }
  const rest = Object.fromEntries(Object.entries(bones).map(([name, bone]) => [name, { position: bone.position.clone(), quaternion: bone.quaternion.clone() }]));
  const figure = { root, body, bones, rest };
  figure.joints = measureJoints(figure);
  return figure;
}

const weapon = { style: "blade", hand: "right", shield: false };
function* everyPose() {
  for (const [name, pose] of Object.entries(POSES)) yield [name, pose];
  const stances = [...Object.entries(PERSONALITIES), ...Object.keys(STYLES).flatMap(style => ["right", "left"].map(hand => [`${style} ${hand}`, standWith({ style, hand, shield: false })]))];
  for (const [name, stance] of stances) for (const seed of [0, 1.6]) for (let s = 0; s < 45; s += 0.07) yield [`${name} at ${s.toFixed(2)}`, stance(s, seed)];
  for (const [name, { seconds, four }] of Object.entries(MOVES)) {
    if (four) continue;
    for (let at = 0; at < seconds; at += 0.02) yield [`${name} at ${at.toFixed(2)}`, movePose(name, at, PERSONALITIES.afraid(5, 0), PERSONALITIES.brute(3, 0), weapon)];
  }
}

test("whatever a figure does, its head stays on its neck", () => {
  const figure = figureOf();
  const { head } = figure.bones;
  // the lower edge of the head, where it is on the neck
  const edge = Array.from({ length: 12 }, (_, at) => new THREE.Vector3(Math.cos((at * Math.PI) / 6) * 0.2, -0.6, Math.sin((at * Math.PI) / 6) * 0.2));
  const point = new THREE.Vector3();
  for (const [name, pose] of everyPose()) {
    applyPose(figure, pose);
    head.updateMatrix();
    point.set(0, -0.6, 0).applyMatrix4(head.matrix);
    assert.ok(Math.hypot(point.x, point.z) < 1e-6, `${name}: its neck is somewhere else`);
    for (const each of edge) assert.ok(point.copy(each).applyMatrix4(head.matrix).y < 1e-6, `${name}: there is a gap`);
  }
});

test("no limb gets lost, and on the ground nobody stands in the floor or above it", () => {
  const figure = figureOf();
  const box = new THREE.Box3();
  for (const [name, pose] of everyPose()) {
    applyPose(figure, pose);
    figure.root.updateMatrixWorld(true);
    for (const [bone, { matrixWorld }] of Object.entries(figure.bones)) assert.ok(matrixWorld.elements.every(Number.isFinite), `${name}: ${bone}`);
    const lowest = Math.min(...["legR", "legL"].map(leg => box.setFromObject(figure.bones[leg], true).min.y));
    const { y = 0 } = pose.body ?? {};
    if (Math.abs(y) < 1e-3) assert.ok(Math.abs(lowest) < 0.01, `${name}: ${lowest}`);
    else assert.ok(lowest > -0.05, `${name}: ${lowest}`);
  }
});

test("acting begins in the first pose, and nothing ever jumps", () => {
  const keys = [[0.3, 1, { armR: -20 }], [0.2, 0.1, { armR: -120, body: { x: 0.4 } }], [0.2, 0.5, { armR: 30 }]];
  const at = s => actOut(keys, s);
  assert.equal(at(0).armR[0], -20);
  for (let s = 0; s < 8; s += 0.002) {
    const [a, b] = [at(s), at(s + 0.002)];
    assert.ok(Math.abs(a.armR[0] - b.armR[0]) < 4 && Math.abs(a.body.x - b.body.x) < 0.02, `${s}`);
  }
});

test("a move sets off from wherever somebody is, ends as they stand, and never jumps on the way", () => {
  const [start, end] = [unturned(movePose("spinjitzu", 0.4, PERSONALITIES.brave(2, 0), {}, null)), standWith(weapon)(3, 0)];
  const far = (a, b, joint) => Math.max(...[0, 1, 2].map(axis => Math.abs(angles(a[joint])[axis] - angles(b[joint])[axis])));
  for (const [name, { seconds, from }] of Object.entries(MOVES)) {
    const at = elapsed => movePose(name, elapsed, start, end, weapon);
    for (const joint of ["armR", "armL", "legR", "legL", "head"]) {
      if (!from) assert.ok(far(at(0), start, joint) < 0.01, `${name} begins with another ${joint}`);
      assert.ok(far(at(seconds - 1e-6), end, joint) < 0.01, `${name} ends with another ${joint}`);
      // 240 degrees in a tenth of a second is as fast as an arm goes
      for (let t = 0; t < seconds - 0.002; t += 0.002) assert.ok(far(at(t), at(t + 0.002), joint) < 9, `${name} jumps at ${t.toFixed(3)}: ${joint}`);
    }
  }
  assert.ok(Math.abs(start.body.turn) < 360);
});
