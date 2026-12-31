// How a figure gets from one place to another: where it is on the way, and how its legs go. Plain numbers, which the tests run.
import { ease, mixPoses } from "./motion.js";

// how far it comes with both legs, in units of the scene; a square of the arena is 3
const STRIDE = 2.3;
const SWING = 40;
// after a stop it does not snap back to how it stood
export const SETTLES = 0.16;

// The way it runs, after so far. Whoever holds something keeps it up in front, and only sways with it
export function runPose(far, { armed = false } = {}) {
  const at = (far / STRIDE) * 2 * Math.PI;
  const swing = Math.sin(at);
  const arm = armed ? 12 : 44;
  const held = armed ? -42 : -12;
  return {
    armR: [held + swing * arm, 0, 0],
    armL: [held - swing * arm, 0, 0],
    legR: [-swing * SWING, 0, 0],
    legL: [swing * SWING, 0, 0],
    head: [-4, 0, 0],
    body: { lean: 7, y: Math.abs(Math.cos(at)) * 0.09, tilt: swing * 2.5 },
    chest: { turn: swing * 8, lean: 3 }
  };
}

const lengthOf = ([ax, , az], [bx, , bz]) => Math.hypot(bx - ax, bz - az);
const between = (a, b, t) => a.map((value, axis) => value + (b[axis] - value) * t);

// Where somebody is who goes along `points`, [x, y, z] each, at t from 0 to 1: { place, facing, far }. `hop` is how high it goes
// up in the middle. It faces the way it goes, unless it does not move at all
export function along(points, t, hop = 0) {
  const parts = points.slice(1).map((point, at) => lengthOf(points[at], point));
  const all = parts.reduce((sum, part) => sum + part, 0);
  const far = Math.min(1, Math.max(0, t)) * all;
  let left = far;
  let at = 0;
  while (at < parts.length - 1 && left > parts[at]) left -= parts[at++];
  const [from, to] = [points[at], points[at + 1] ?? points[at]];
  const place = between(from, to, parts[at] ? left / parts[at] : 1);
  // up and down in an arc
  place[1] += 4 * hop * t * (1 - t);
  return { place, far, facing: all > 0 ? Math.atan2(to[0] - from[0], to[2] - from[2]) : null };
}

// One angle towards another the short way round, by so much at most
export function turnTowards(angle, to, most) {
  const left = Math.atan2(Math.sin(to - angle), Math.cos(to - angle));
  return Math.abs(left) <= most ? to : angle + Math.sign(left) * most;
}

// From one way of standing to another in a moment
export const settle = (from, to, age) => (age >= SETTLES ? to : mixPoses(from, to, ease(Math.max(0, age) / SETTLES)));
