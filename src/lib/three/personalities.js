// How a figure stands when nothing is happening. Each way gives the pose (see poses.js) at a
// moment: `s` is how many seconds it has been standing there, and `seed` keeps two of them
// from moving as one. Who has which is in data/personalities.yaml. How they stand with a weapon
// is in weapons.js.
import { mixPoses } from "./poses.js";

export const wave = (s, speed, shift = 0) => Math.sin(s * speed + shift);
export const ease = t => t * t * (3 - 2 * t);
// how far along something is that happens now and then: 0 to 1, and null in between
export function now(s, { first, every, lasts }) {
  if (s < first) return null;
  const at = (s - first) % every;
  return at < lasts ? at / lasts : null;
}
// comes up, stays and goes again: how much of it there is, at t from 0 to 1
export const swell = (t, edge = 0.25) => (t === null ? 0 : ease(Math.min(1, t / edge, (1 - t) / edge)));
// goes from place to place and rests in each, instead of gliding
const jumps = (s, each, places, moving = 0.18) => {
  const step = Math.floor(s / each);
  const place = n => places[((n % places.length) + places.length) % places.length];
  const t = ease(Math.min(1, (s / each - step) / moving));
  return place(step - 1) + (place(step) - place(step - 1)) * t;
};

function calm(s, seed) {
  const breath = wave(s, 2.1, seed * 1.7);
  return {
    armR: -8 + breath * 4,
    armL: -8 - breath * 4,
    head: [breath * 1.5, wave(s, 0.45, seed * 2.3) ** 5 * 28, 0],
    body: { turn: wave(s, 0.6, seed) * 3, lean: breath * 0.8 }
  };
}

function rickety(s, seed) {
  // several waves that never line up, so it is always about to fall another way
  const sway = wave(s, 1.3, seed) * 4 + wave(s, 2.9, seed * 3) * 2.5;
  const rock = wave(s, 1.7, seed * 2) * 4 + wave(s, 3.7, seed) * 1.5;
  // every so often it nearly goes over, and rows with its arms until it stands again
  const slip = swell(now(s + seed * 1.9, { first: 6, every: 9.5, lasts: 1.9 }));
  const spin = now(s + seed * 2.7, { first: 2.2, every: 13, lasts: 1.3 });
  return {
    armR: -12 + sway * 3 - slip * (70 - wave(s, 15) * 45),
    armL: -12 - sway * 3 - slip * (70 + wave(s, 15) * 45),
    legR: rock * 1.4 + slip * 14,
    legL: -rock * 1.4 - slip * 14,
    head: [wave(s, 3.1, seed) * 5, wave(s, 0.8, seed) * 14 + (spin === null ? 0 : ease(spin) * 360), wave(s, 2.3, seed) * 7],
    body: { tilt: sway + slip * 9, lean: rock - slip * 7, turn: sway }
  };
}

function afraid(s, seed) {
  const t = s + seed * 1.3;
  const shiver = wave(s, 43, seed) * 0.9;
  const hide = swell(now(t, { first: 4, every: 11, lasts: 2.6 }), 0.12);
  const look = jumps(t, 1.1, [0, 38, 30, -42, 0, -30, 52, 0]);
  return {
    armR: -52 - hide * 78 + shiver * 2,
    armL: -60 - hide * 70 - shiver * 2,
    legR: 5 + shiver * 1.5,
    legL: -5 - shiver * 1.5,
    head: [6 + hide * 16, look * (1 - hide), shiver],
    body: { lean: -7 - hide * 5, turn: look * 0.12 * (1 - hide), tilt: shiver * 0.6, z: -0.08 }
  };
}

function brave(s, seed) {
  const breath = wave(s, 1.6, seed);
  const fist = swell(now(s + seed * 1.6, { first: 3, every: 10, lasts: 2 }), 0.2);
  return {
    armR: -28 - fist * 137,
    armL: 22 + breath * 3,
    legR: -11,
    legL: 13,
    head: [-7 - fist * 6, 8 + wave(s, 0.5, seed) * 12, 0],
    body: { turn: -14 + fist * 8, lean: -4 + breath, y: fist * 0.04 }
  };
}

// how high the flying ones hang, for whoever has to leave room
export const FLYING = 0.62;
function flying(s, seed) {
  const bob = wave(s, 1.5, seed);
  // slow kicks, as if treading water, with a rest now and then
  const kick = 0.55 + 0.45 * wave(s, 0.6, seed * 2);
  const reach = swell(now(s + seed * 1.6, { first: 3.5, every: 11, lasts: 3.2 }), 0.2);
  return {
    armR: 26 + bob * 6 - reach * 176,
    armL: 26 - bob * 6 + reach * 8,
    legR: 16 + wave(s, 3.1, seed) * 34 * kick,
    legL: 16 - wave(s, 3.1, seed) * 34 * kick,
    head: [-12, wave(s, 0.5, seed) * 18, 0],
    body: { y: FLYING * (0.78 + bob * 0.14), lean: 13 + reach * 7, tilt: wave(s, 0.9, seed) * 4, turn: wave(s, 0.4, seed) * 9 }
  };
}

// Hangs from a jetpack and steers it with both hands: they stay up in front, where its hoses come down to them
function jetpack(s, seed) {
  const bob = wave(s, 1.5, seed);
  const steer = wave(s, 0.55, seed * 2);
  return {
    armR: -50 + bob * 2 - steer * 7,
    armL: -50 + bob * 2 + steer * 7,
    legR: 10 + wave(s, 1.9, seed) * 9,
    legL: 10 - wave(s, 1.9, seed) * 9,
    head: [-6, steer * 14, 0],
    body: { y: FLYING * (0.78 + bob * 0.14), lean: 7 + wave(s, 0.8, seed) * 2, tilt: -steer * 5, turn: steer * 10 }
  };
}

function sinister(s, seed) {
  const sway = wave(s, 0.9, seed);
  const laugh = swell(now(s + seed * 1.8, { first: 4, every: 12, lasts: 2.8 }), 0.18);
  const shake = wave(s, 17) * laugh;
  return {
    armR: -38 + sway * 9 - laugh * 45,
    armL: -38 - sway * 9 - laugh * 45,
    legR: 6,
    legL: -6,
    head: [13 - laugh * 34 + shake * 4, sway * 20 * (1 - laugh), sway * 8],
    body: { lean: 9 - laugh * 17 + shake * 1.5, turn: sway * 7, tilt: sway * 2 }
  };
}

function brute(s, seed) {
  const breath = wave(s, 2.4, seed);
  const beat = now(s + seed * 1.7, { first: 3.5, every: 10, lasts: 2.2 });
  const up = swell(beat, 0.2);
  // one fist and then the other
  const drum = wave(s, 19) * 24 * up;
  return {
    armR: -24 - breath * 9 - up * 52 + drum,
    armL: -24 - breath * 9 - up * 52 - drum,
    legR: -9,
    legL: 9,
    head: [9 - up * 24, wave(s, 0.7, seed) * 17, 0],
    body: { lean: 10 + breath * 3 - up * 15, tilt: wave(s, 1.2, seed) * 2.5 }
  };
}

function robot(s, seed) {
  const t = s + seed * 0.9;
  return {
    armR: jumps(t, 1.6, [0, -45, -45, 0, -90, 0], 0.12),
    armL: jumps(t + 0.7, 1.6, [0, 0, -45, 0, 0, -90], 0.12),
    head: [0, jumps(t + 0.35, 1.3, [0, 45, 0, -45, -90, 0, 90, 0], 0.14), 0],
    body: { turn: jumps(t, 3.9, [0, 12, 0, -12], 0.06) }
  };
}

// Walks on the spot on two short legs, rocking from one to the other, and rests now and then
function waddle(s, seed) {
  const walking = 1 - swell(now(s + seed * 1.3, { first: 4, every: 7, lasts: 2.2 }), 0.2);
  const step = wave(s, 5.2, seed * 2);
  return { body: { tilt: step * 6 * walking, turn: wave(s, 5.2, seed * 2 + 1.2) * 7 * walking, y: 0.03 * Math.abs(step) * walking, lean: wave(s, 1.6, seed) } };
}

function wise(s, seed) {
  const breath = wave(s, 1.1, seed);
  const bow = swell(now(s + seed * 1.6, { first: 3.5, every: 12, lasts: 2.6 }), 0.35);
  return {
    armR: -56 + breath * 2,
    armL: -56 + breath * 2,
    head: [3 + breath + bow * 10, wave(s, 0.35, seed) * 9, 0],
    body: { lean: bow * 17 }
  };
}

const still = () => ({});

export const PERSONALITIES = { calm, rickety, afraid, brave, flying, jetpack, sinister, brute, robot, waddle, wise, still };
// the ones that never touch the floor
export const hovers = personality => personality === "flying" || personality === "jetpack";
