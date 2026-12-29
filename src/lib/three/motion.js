// How a pose becomes another one. Nothing here knows a figure: a pose is only numbers (see poses.js). What keeps it from
// looking like a machine is that nothing arrives at once: the body goes first, the arms follow and the hands come last,
// and each swings a little past where it is going before it settles.

export const wave = (s, speed, shift = 0) => Math.sin(s * speed + shift);
export const ease = t => t * t * (3 - 2 * t);
const clamp = t => Math.min(1, Math.max(0, t));

// how far along something is that happens now and then: 0 to 1, and null in between
export function now(s, { first, every, lasts }) {
  if (s < first) return null;
  const at = (s - first) % every;
  return at < lasts ? at / lasts : null;
}
// comes up, stays and goes again: how much of it there is, at t from 0 to 1
export const swell = (t, edge = 0.25) => (t === null ? 0 : ease(Math.min(1, t / edge, (1 - t) / edge)));

// ---------- adding poses up ----------

// These are lists of their own; everything else in a pose is a joint, turned by an angle or by x, y, z
const PARTS = { body: ["x", "y", "z", "turn", "lean", "tilt"], chest: ["turn", "lean", "tilt", "y"], stretch: ["armR", "armL", "bowR", "bowL", "legR", "legL", "torso"] };
export const angles = value => (Array.isArray(value) ? value : [value ?? 0, 0, 0]);

// What is left from one pose to another is put on top of a third. `shareOf` says how much of it, for a joint or a part and how
// far that has to go
function carry(pose, from, to, shareOf) {
  const all = { body: {}, chest: {}, stretch: {} };
  for (const joint of new Set([pose, from, to].flatMap(each => Object.keys(each)))) {
    if (joint in PARTS) continue;
    const [base, a, b] = [pose, from, to].map(each => angles(each[joint]));
    all[joint] = base.map((value, axis) => (a[axis] === b[axis] ? value : value + (b[axis] - a[axis]) * shareOf(joint, b[axis] - a[axis])));
  }
  for (const [part, names] of Object.entries(PARTS)) {
    for (const name of names) {
      const [base, a, b] = [pose, from, to].map(each => each[part]?.[name] ?? 0);
      all[part][name] = a === b ? base : base + (b - a) * shareOf(part, b - a, name);
    }
  }
  return all;
}

export const mixPoses = (from, to, t) => carry(from, from, to, () => t);

// ---------- getting there ----------

// how long after the body each joint sets off, in seconds. The left arm is never quite with the right one
const LAGS = { chest: 0.02, stretch: 0.045, head: 0.05, armR: 0.045, armL: 0.07, handR: 0.08, handL: 0.1 };
// further than this is a spin, which goes on evenly
const SPINS = 150;

// How much of the way is done after some time, for what should take `takes`: it is there at 0.6 of that, goes 8% too far,
// and has settled after twice as long
export function springy(time, takes) {
  const u = time / Math.max(takes, 1e-6);
  if (u <= 0) return 0;
  if (u > 4) return 1;
  return 1 - Math.exp(-3 * u) * (Math.cos(3.75 * u) + 0.8 * Math.sin(3.75 * u));
}

const sharesAt = (time, takes) => (joint, far, name) => {
  const t = clamp(time / Math.max(takes, 1e-6));
  // a hop slows down on the way up and falls on the way down, and never goes through the floor
  if (joint === "body" && name === "y") return far > 0 ? 1 - (1 - t) ** 2 : t * t;
  if (Math.abs(far) > SPINS) return ease(t);
  return springy(time - (LAGS[joint] ?? 0), takes);
};

// Where somebody is who goes through poses: [{ pose, begins, takes }], in order, from one they already have. A pose that is still
// swinging goes on doing so under the next ones, so nothing ever jumps
export function follow(start, keys, time) {
  // with every joint as x, y, z, also before there is anywhere to go
  let [pose, from] = [mixPoses(start, start, 0), start];
  for (const { pose: to, begins, takes } of keys) {
    if (time <= begins) break;
    pose = carry(pose, from, to, sharesAt(time - begins, takes));
    from = to;
  }
  return pose;
}

// Acts out a list of poses again and again: [[takes, stays, pose]], in seconds. It begins in the first one
export function actOut(keys, s) {
  const lasts = keys.reduce((sum, [takes, stays]) => sum + takes + stays, 0);
  const round = Math.floor(s / lasts);
  const time = s - round * lasts;
  // the first one is reached at the end of the round before, and again at the end of this one
  const [[again, , first]] = keys;
  const all = [{ pose: first, begins: -again, takes: again }];
  let begins = keys[0][1];
  for (const [takes, stays, pose] of keys.slice(1)) {
    all.push({ pose, begins, takes });
    begins += takes + stays;
  }
  const last = { pose: first, begins, takes: again };
  if (round <= 0) return follow(first, [...all.slice(1), last], time);
  // the last few of the round before have not settled yet
  const before = all.slice(-2).map(key => ({ ...key, begins: key.begins - lasts }));
  return follow((all.at(-3) ?? all.at(-1)).pose, [...before, ...all, last], time);
}

// Puts small movements on top of a pose: breath, a shiver
export const onTop = (pose, more) => carry(pose, {}, more, () => 1);
