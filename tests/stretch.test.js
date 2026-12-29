import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { measureJoints } from "../src/lib/three/joints.js";
import { PERSONALITIES } from "../src/lib/three/personalities.js";
import { applyPose, movePose, MOVES, wield } from "../src/lib/three/poses.js";
import { attacksOf, cheerOf, guardOf } from "../src/lib/three/weapons.js";

// An ordinary figure of boxes: [joint, hangs from, where, lowest corner, highest corner]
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
  const [root, body, model] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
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

const boxOf = node => new THREE.Box3().setFromObject(node, true);
const placeOf = node => node.getWorldPosition(new THREE.Vector3());
const pose = (figure, value) => {
  applyPose(figure, value);
  figure.root.updateMatrixWorld(true);
};
const near = (a, b, most = 1e-4) => Math.abs(a - b) < most;

test("an arm gets as much longer as it is told, and the hand stays at its end", () => {
  const figure = figureOf();
  const { armR, handR, armL, handL } = figure.bones;
  pose(figure, {});
  const [before, other] = [placeOf(armR).distanceTo(placeOf(handR)), placeOf(armL).distanceTo(placeOf(handL))];
  pose(figure, { stretch: { armR: 1.5 } });
  assert.ok(near(placeOf(armR).distanceTo(placeOf(handR)), before + 1.5));
  assert.ok(near(placeOf(armL).distanceTo(placeOf(handL)), other));
  // the far end of its shape goes along with the hand
  const along = figure.rest.handR.position.clone().normalize();
  const ends = Math.max(...Array.from({ length: armR.geometry.attributes.position.count }, (_, at) => armR.getVertexPosition(at, new THREE.Vector3()).dot(along)));
  pose(figure, { stretch: {} });
  const atRest = Math.max(...Array.from({ length: armR.geometry.attributes.position.count }, (_, at) => armR.getVertexPosition(at, new THREE.Vector3()).dot(along)));
  assert.ok(near(ends, atRest + 1.5), `${ends} ${atRest}`);
});

test("long legs and a long waist lift what is above them, with the feet on the floor and the head on the neck", () => {
  const figure = figureOf();
  const { head, torso, hips, legR, legL } = figure.bones;
  pose(figure, {});
  const [high, low] = [placeOf(head).y, placeOf(hips).y];
  pose(figure, { stretch: { legR: 0.8, legL: 0.8, torso: 0.4 } });
  assert.ok(near(placeOf(hips).y, low + 0.8));
  assert.ok(near(placeOf(head).y, high + 1.2));
  assert.ok(near(boxOf(legR).min.y, 0) && near(boxOf(legL).min.y, 0));
  assert.ok(near(head.position.distanceTo(figure.rest.head.position), 0));
  // the waist reaches the hips
  const waist = Math.min(...Array.from({ length: torso.geometry.attributes.position.count }, (_, at) => torso.getVertexPosition(at, new THREE.Vector3()).applyMatrix4(torso.matrixWorld).y));
  assert.ok(near(waist, placeOf(hips).y), `${waist}`);
});

test("cutting a limb into slices leaves no gaps, and at rest it has the shape it had", () => {
  const figure = figureOf();
  const { armR } = figure.bones;
  const areaOf = ({ index, attributes: { position } }) => {
    const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
    let area = 0;
    for (let at = 0; at < index.count; at += 3) {
      [a, b, c].forEach((corner, i) => corner.fromBufferAttribute(position, index.getX(at + i)));
      area += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    return area;
  };
  const whole = areaOf(armR.geometry);
  pose(figure, { stretch: { armR: 1 } });
  const { geometry } = armR;
  assert.ok(near(areaOf(geometry), whole, 1e-3));
  // every edge has a triangle on both sides, wherever two corners are in the same place
  const { position } = geometry.attributes;
  const place = at => [position.getX(at), position.getY(at), position.getZ(at)].map(value => value.toFixed(4)).join();
  const edges = new Map();
  for (let at = 0; at < geometry.index.count; at += 3) {
    const corners = [0, 1, 2].map(i => place(geometry.index.getX(at + i)));
    corners.forEach((corner, i) => {
      const edge = [corner, corners[(i + 1) % 3]].sort().join(" ");
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    });
  }
  for (const [edge, sides] of edges) assert.equal(sides, 2, edge);
});

test("only who stretches gets the shapes for it", () => {
  const figure = figureOf();
  const { geometry } = figure.bones.armR;
  for (const name of ["calm", "brave", "brute"]) for (let s = 0; s < 20; s += 0.5) pose(figure, PERSONALITIES[name](s, 0));
  assert.equal(figure.limbs, undefined);
  assert.equal(figure.bones.armR.geometry, geometry);
  // and something without arms or legs does not mind
  const { root, body, bones, rest } = figureOf();
  const some = { root, body, bones: { head: bones.head }, rest };
  some.joints = measureJoints(some);
  applyPose(some, PERSONALITIES.stretchy(5, 0));
});

test("who is made of rubber fights with it, but a weapon comes first", () => {
  const rubber = { personality: "stretchy" };
  const weapon = { style: "blade", hand: "right", shield: false };
  for (const move of [...attacksOf(rubber), guardOf(rubber), cheerOf(rubber)]) {
    const { seconds } = MOVES[move];
    const reaches = Array.from({ length: 100 }, (_, at) => movePose(move, (at / 100) * seconds, {}, {}, null).stretch);
    assert.ok(Math.max(...reaches.flatMap(Object.values)) > 0.7, move);
    // back to its own size in the end
    for (const left of Object.values(movePose(move, seconds - 1e-6, {}, {}, null).stretch)) assert.ok(Math.abs(left) < 0.01, move);
  }
  // it is all the way out when the blow lands
  for (const [move, limb] of [["farPunch", "armR"], ["farKick", "legR"]]) assert.ok(movePose(move, 0.3, {}, {}, null).stretch[limb] > 1.4, move);
  assert.deepEqual(attacksOf({ ...rubber, weapon }), attacksOf({ weapon }));
  assert.equal(wield({ stretch: { armR: 1, bowL: 2 } }, { ...weapon, hand: "left" }).stretch.armL, 1);
});
