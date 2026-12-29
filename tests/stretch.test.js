import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import * as THREE from "three";
import { createTestFigure } from "../docs/prototypes/stretch/testFigure.js";
import { applyPose, movePose, MOVES, POSES, SIDED } from "../src/lib/three/poses.js";
import { forgetStretch, makeStretchy } from "../src/lib/three/stretch.js";
import { attacksOf, cheerOf, guardOf, hitOf, landingOf } from "../src/lib/three/weapons.js";

const read = file => load(fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
const ATTACKS = ["snap", "whip", "hammer", "clap", "stilts"];
const stretchyOne = options => {
  const figure = createTestFigure();
  makeStretchy(figure, options);
  return figure;
};
const placeOf = (figure, bone) => {
  figure.root.updateMatrixWorld(true);
  return figure.bones[bone].getWorldPosition(new THREE.Vector3());
};

test("everybody who stretches is there, with attacks that exist", () => {
  const themes = fs.readdirSync(new URL("../data/", import.meta.url)).map(file => read(`data/${file}`)).filter(Array.isArray);
  const known = new Set(themes.flat().flatMap(({ name, variants = [] }) => [name, ...variants.map(({ image }) => image)]));
  for (const [who, { attack = [], arms = "suit" }] of Object.entries(read("data/stretchy.yaml").figures ?? {})) {
    assert.ok(known.has(who), who);
    for (const move of attack) assert.ok(ATTACKS.includes(move), `${who}: ${move}`);
    assert.ok(["suit", "skin"].includes(arms), who);
  }
});

test("with empty hands it stretches, with either hand; with a weapon it uses that", () => {
  const stretchy = { attack: ["snap", "clap"] };
  assert.deepEqual(attacksOf({ stretchy }), ["snap", "clap", "snapLeft"]);
  assert.deepEqual(attacksOf({ stretchy, weapon: { style: "gun", hand: "right" } }), ["shoot"]);
  assert.deepEqual(attacksOf({}), ["chop", "kick"]);
  for (const figure of [{ stretchy }, { stretchy: {} }]) for (const move of [...attacksOf(figure), guardOf(figure), cheerOf(figure), hitOf(figure), landingOf(figure)]) assert.ok(MOVES[move], move);
});

test("every blow has landed after 0.3 seconds, or nearly", () => {
  const lands = { snap: "longPunch", whip: "whipRound", hammer: "dropsHand", clap: "clapShut", stilts: "stomps" };
  for (const [move, pose] of Object.entries(lands)) {
    const { seconds, steps } = MOVES[move];
    const [when] = steps.find(([, each]) => each === pose);
    assert.ok(Math.abs(when * seconds - 0.33) < 0.04, `${move}: ${when * seconds}`);
  }
});

test("the left does what the right does, on the other side", () => {
  const figure = stretchyOne();
  for (const name of SIDED) {
    for (const [at, [, pose]] of MOVES[name].steps.entries()) {
      applyPose(figure, POSES[pose]);
      const right = placeOf(figure, "handR");
      applyPose(figure, POSES[MOVES[`${name}Left`].steps[at][1]]);
      const left = placeOf(figure, "handL");
      assert.ok(right.setX(-right.x).distanceTo(left) < 1e-3, pose);
    }
  }
});

test("a hand goes as far as it is told, with a tube to it, and comes back", () => {
  const figure = stretchyOne();
  applyPose(figure, {});
  const before = placeOf(figure, "handR");
  applyPose(figure, { stretchR: [0, 0, 3] });
  assert.ok(Math.abs(placeOf(figure, "handR").z - before.z - 3) < 0.3);
  assert.ok(figure.stretchy.armR.mesh.visible && !figure.stretchy.armL.mesh.visible);
  applyPose(figure, {});
  assert.ok(placeOf(figure, "handR").distanceTo(before) < 1e-6);
  assert.ok(!figure.stretchy.armR.mesh.visible);
});

test("nothing in its moves goes through the floor by much, or gets lost", () => {
  const figure = stretchyOne();
  for (const name of [...ATTACKS, "splat", "boggle", "sway", "arrive"]) {
    for (let at = 0; at < MOVES[name].seconds; at += 1 / 60) {
      applyPose(figure, movePose(name, at, {}, {}, null), 1 / 60);
      for (const bone of ["handR", "handL", "head", "legR", "legL"]) {
        const place = placeOf(figure, bone);
        assert.ok(place.toArray().every(Number.isFinite) && place.y > -0.1 && place.length() < 12, `${name} at ${at.toFixed(2)}: ${bone} ${place.toArray()}`);
      }
    }
  }
});

test("its arms are of its suit unless they are bare", () => {
  const colour = options => stretchyOne(options).stretchy.armR.mesh.material.color.getHexString();
  assert.equal(colour(), "2fae93");
  assert.equal(colour({ arms: "skin" }), "f2b48c");
});

test("without its tubes it is an ordinary figure again", () => {
  const figure = stretchyOne();
  applyPose(figure, POSES.flat);
  forgetStretch(figure);
  assert.equal(figure.stretchy, null);
  assert.deepEqual(figure.body.scale.toArray(), [1, 1, 1]);
  assert.ok(!figure.root.getObjectByName("tube-armR"));
});
