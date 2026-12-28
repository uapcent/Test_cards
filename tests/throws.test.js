import assert from "node:assert/strict";
import { test } from "node:test";
import { MOVES } from "../src/lib/three/poses.js";
import { FLIGHTS, inHandAt, throwOf } from "../src/lib/three/throws.js";

const throwing = Object.entries(MOVES).filter(([, { throws }]) => throws);
const about = { count: 0, height: 2, gone: 0.5, side: -1 };

test("what is thrown goes out before the blow lands, and there is one in the hand again before the move is over", () => {
  assert.ok(throwing.length >= 3);
  for (const [name, { throws, seconds, flies }] of throwing) {
    assert.ok(throws[0][0] <= 0.3, name);
    assert.ok(FLIGHTS[flies], name);
    let before = 0;
    for (const [leaves, again] of throws) {
      assert.ok(leaves > before && again > leaves, `${name}, ${leaves}`);
      before = again;
    }
    assert.ok(before + 0.1 < seconds, name);
    assert.equal(inHandAt(throws, 0), 1);
    assert.equal(inHandAt(throws, throws[0][0] + 0.01), 0);
    assert.equal(inHandAt(throws, seconds), 1);
  }
});

test("everything that flies leaves from the hand, goes forward, and is gone in the end", () => {
  for (const [name, flight] of Object.entries(FLIGHTS)) {
    assert.ok(Math.hypot(...flight(0, about).place) < 1e-6, name);
    assert.ok(flight(0.1, about).place[2] > 0.5, name);
    assert.equal(flight(3, about), null, name);
  }
});

test("a boomerang is back in the hand when it is caught", () => {
  const last = FLIGHTS.returns(0.4999, about);
  assert.ok(Math.hypot(...last.place) < 0.02);
  assert.ok(last.home > 0.99);
});

test("each thing is thrown in its own way", () => {
  assert.equal(throwOf("boomerang"), "fetch");
  assert.equal(throwOf("dynamite"), "throw");
  assert.equal(throwOf("shuriken"), "volley");
  for (const item of ["boomerang", "dynamite", "banana", "batarang"]) assert.ok(MOVES[throwOf(item)].throws, item);
});
