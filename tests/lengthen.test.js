import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { createTestFigure } from "../docs/prototypes/stretch/testFigure.js";
import { PERSONALITIES } from "../src/lib/three/personalities.js";
import { applyPose, movePose, MOVES, SIDED } from "../src/lib/three/poses.js";
import { forgetStretch, makeStretchy } from "../src/lib/three/stretch.js";

const OF_RUBBER = ["snap", "whip", "hammer", "clap", "stilts", "splat", "boggle", "sway", "arrive"];
const ALL = [...OF_RUBBER, ...SIDED.map(move => `${move}Left`)];
const stretchyOne = () => {
  const figure = createTestFigure();
  makeStretchy(figure);
  return figure;
};
const pose = (figure, value, delta) => {
  applyPose(figure, value, delta);
  figure.root.updateMatrixWorld(true);
};
const placeOf = (figure, bone) => figure.bones[bone].getWorldPosition(new THREE.Vector3());

// The ring of corners at one end of the band of a limb, as they are seen on the stage now
function ringOf({ limbs }, name, end) {
  const corners = [];
  for (const { mesh, own, depths } of limbs[name].pieces) {
    depths.forEach((depth, at) => Math.abs(depth - end) < 1e-3 && corners.push(new THREE.Vector3().fromBufferAttribute(own.attributes.position, at).applyMatrix4(mesh.matrixWorld)));
  }
  assert.ok(corners.length > 4, `${name} has no end ${end}`);
  return corners;
}
const middleOf = corners => new THREE.Box3().setFromPoints(corners).getCenter(new THREE.Vector3());

test("its arms, its legs and its neck can all be drawn out", () => {
  assert.deepEqual(Object.keys(stretchyOne().limbs).sort(), ["armL", "armR", "head", "legL", "legR"]);
});

test("a hand goes as far as it is told, and back", () => {
  const figure = stretchyOne();
  pose(figure, {});
  const before = placeOf(figure, "handR");
  pose(figure, { stretchR: [0, 0, 3] });
  assert.ok(Math.abs(placeOf(figure, "handR").z - before.z - 3) < 0.35, `${placeOf(figure, "handR").z - before.z}`);
  pose(figure, {});
  assert.ok(placeOf(figure, "handR").distanceTo(before) < 1e-6);
});

test("in every move each hand stays in its cuff", () => {
  const figure = stretchyOne();
  const gapOf = side => middleOf(ringOf(figure, `arm${side}`, 1)).distanceTo(placeOf(figure, `hand${side}`));
  pose(figure, {});
  const atRest = gapOf("R");
  for (const move of ALL) {
    for (let at = 0; at < MOVES[move].seconds; at += 1 / 30) {
      const now = movePose(move, at, {}, {}, null);
      pose(figure, now, 1 / 30);
      for (const side of ["R", "L"]) {
        // a larger hand has a longer stem, and the whole of it may be wider while it is flat
        const size = figure.bones[`hand${side}`].scale.x * figure.body.scale.x;
        assert.ok(gapOf(side) < atRest * Math.max(1, size) * 1.35 + 0.02, `${move} at ${at.toFixed(2)}: hand${side} ${gapOf(side)}`);
      }
    }
  }
});

test("the neck never comes apart: one end stays in the torso and the other under the head", () => {
  const figure = stretchyOne();
  const { torso, head } = figure.bones;
  const inTorso = corners => middleOf(corners).applyMatrix4(torso.matrixWorld.clone().invert());
  const inHead = corners => middleOf(corners).applyMatrix4(head.matrixWorld.clone().invert());
  pose(figure, {});
  const [low, high] = [inTorso(ringOf(figure, "head", 0)), inHead(ringOf(figure, "head", 1))];
  const check = (value, name, delta) => {
    pose(figure, value, delta);
    // when it does not stretch the head turns on its neck, as with anybody
    if (!Array.isArray(value.neck) || Math.hypot(...value.neck) < 0.01) return;
    assert.ok(inTorso(ringOf(figure, "head", 0)).distanceTo(low) < 0.02, `${name}: it left the torso`);
    assert.ok(inHead(ringOf(figure, "head", 1)).distanceTo(high) < 0.02, `${name}: the head left it`);
  };
  for (const move of ALL) for (let at = 0; at < MOVES[move].seconds; at += 1 / 30) check(movePose(move, at, {}, {}, null), `${move} at ${at.toFixed(2)}`, 1 / 30);
  for (let s = 0; s < 20; s += 1 / 30) check(PERSONALITIES.elastic(s, 0), `standing at ${s.toFixed(2)}`, 1 / 30);
});

test("on long legs the feet are flat on the floor", () => {
  const figure = stretchyOne();
  pose(figure, {});
  const before = placeOf(figure, "head").y;
  pose(figure, { longR: 1.5, longL: 1.5 });
  assert.ok(Math.abs(placeOf(figure, "head").y - before - 1.5) < 1e-3);
  for (const leg of ["legR", "legL"]) assert.ok(Math.abs(new THREE.Box3().setFromObject(figure.bones[leg], true).min.y) < 0.01, leg);
});

test("no hand and no head turns over from one frame to the next", () => {
  const figure = stretchyOne();
  for (const move of ALL) {
    const before = {};
    for (let at = 0; at < MOVES[move].seconds; at += 1 / 120) {
      pose(figure, movePose(move, at, {}, {}, null), 1 / 120);
      for (const [name, { now, bent }] of Object.entries(figure.limbs)) {
        if (!bent) {
          before[name] = null;
          continue;
        }
        now.forEach(({ turn, at: place }, slice) => {
          assert.ok(place.toArray().every(Number.isFinite), `${move}: ${name}`);
          const last = before[name]?.[slice];
          if (last && slice === now.length - 1) assert.ok(turn.angleTo(last) < 0.7, `${move} at ${at.toFixed(3)}: slice ${slice} of ${name} turns ${turn.angleTo(last)}`);
        });
        before[name] = now.map(({ turn }) => turn.clone());
      }
    }
  }
});

test("cutting a piece leaves no gaps, and at rest it has the shape it had", () => {
  const [plain, figure] = [createTestFigure(), stretchyOne()];
  pose(figure, { stretchR: [1, 1, 2], neck: [0, 1, 0], longR: 1 });
  pose(figure, {});
  plain.root.updateMatrixWorld(true);
  for (const bone of ["armR", "head", "legR"]) {
    const [a, b] = [plain, figure].map(each => new THREE.Box3().setFromObject(each.bones[bone], true));
    assert.ok(a.min.distanceTo(b.min) < 1e-3 && a.max.distanceTo(b.max) < 1e-3, bone);
  }
  const areaOf = ({ index, attributes: { position } }) => {
    const corners = [0, 1, 2].map(() => new THREE.Vector3());
    let area = 0;
    for (let at = 0; at < (index?.count ?? position.count); at += 3) {
      corners.forEach((corner, i) => corner.fromBufferAttribute(position, index ? index.getX(at + i) : at + i));
      area += corners[1].sub(corners[0]).cross(corners[2].sub(corners[0])).length() / 2;
    }
    return area;
  };
  for (const { pieces } of Object.values(figure.limbs)) for (const { plain: was, own } of pieces) assert.ok(Math.abs(areaOf(own) - areaOf(was)) < 1e-3);
});

test("a head without a stem keeps its neck, and whoever stops stretching has the shapes of before", () => {
  const figure = createTestFigure();
  const { head, armR } = figure.bones;
  const shapes = armR.children.map(({ geometry }) => geometry);
  head.children[0].geometry = new THREE.BoxGeometry(0.8, 0.8, 0.8);
  makeStretchy(figure);
  assert.ok(!figure.limbs.head);
  pose(figure, {});
  const before = placeOf(figure, "head");
  pose(figure, { neck: [0, 1, 0] });
  assert.ok(placeOf(figure, "head").distanceTo(before) < 1e-6);
  forgetStretch(figure);
  assert.deepEqual(armR.children.filter(({ isMesh }) => isMesh).map(({ geometry }) => geometry), shapes.filter(Boolean));
  assert.equal(figure.limbs, null);
});
