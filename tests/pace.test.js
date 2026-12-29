import assert from "node:assert/strict";
import { test } from "node:test";
import { IDLE_RATE, isBusy, mayFreeze, nextStep } from "../src/lib/three/pace.js";

const someone = (about = {}) => ({ move: null, until: -Infinity, figure: {}, ...about });

test("a stage draws every time while something happens", () => {
  assert.equal(nextStep({ busy: true, alive: true, changed: false }, 1), "draw");
  assert.equal(nextStep({ busy: false, alive: false, changed: true }, 1), "draw");
});

test("while they only stand there it draws at half the rate of a screen", () => {
  const drawnIn = rate => {
    let [drawn, last] = [0, 0];
    for (let at = 1; at <= rate; at++) {
      const now = (at * 1000) / rate;
      if (nextStep({ busy: false, alive: true, changed: false }, now - last) === "draw") [drawn, last] = [drawn + 1, now];
    }
    return drawn;
  };
  assert.equal(drawnIn(60), IDLE_RATE);
  // a faster screen has no way to be exactly there
  for (const rate of [75, 120, 144, 165]) assert.ok(drawnIn(rate) >= 24 && drawnIn(rate) <= 34, `${drawnIn(rate)} at ${rate}`);
});

test("with nobody moving and nothing changed it sleeps", () => {
  assert.equal(nextStep({ busy: false, alive: false, changed: false }, Infinity), "sleep");
});

test("nobody is frozen during a move, while something flies, or before the face has turned back", () => {
  assert.ok(mayFreeze(someone(), 0));
  assert.ok(!mayFreeze(someone({ move: "slash" }), 10));
  assert.ok(!mayFreeze(someone({ until: 10 }), 10.2));
  assert.ok(mayFreeze(someone({ until: 10 }), 10.5));
  assert.ok(isBusy(someone({ figure: { loaded: { flying: [{}] } } })));
  assert.ok(isBusy(someone({ figure: { throwing: { flying: [{}] } } })));
  assert.ok(!isBusy(someone({ figure: { loaded: { flying: [] }, throwing: { flying: [] } } })));
});
