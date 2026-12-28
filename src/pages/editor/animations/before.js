// The animations of these batches as they were, and how poses were put on a figure then, only to compare them with. It goes
// together with AnimationsPage.jsx.
import * as THREE from "three";
import { bendHoses } from "../../../lib/three/hoses.js";
import { angles, ease, now, swell, wave } from "../../../lib/three/motion.js";
import { FLYING } from "../../../lib/three/personalities.js";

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

function robot(s, seed) {
  const t = s + seed * 0.9;
  return {
    armR: jumps(t, 1.6, [0, -45, -45, 0, -90, 0], 0.12),
    armL: jumps(t + 0.7, 1.6, [0, 0, -45, 0, 0, -90], 0.12),
    head: [0, jumps(t + 0.35, 1.3, [0, 45, 0, -45, -90, 0, 90, 0], 0.14), 0],
    body: { turn: jumps(t, 3.9, [0, 12, 0, -12], 0.06) }
  };
}

// nobody was hyper: they stood there calmly
export const BEFORE = { afraid, sinister, hyper: calm, brave, brute, calm, rickety, flying, jetpack, robot };

const FOOT = 0.4;
const radians = THREE.MathUtils.degToRad;
export function applyAsBefore({ bones, rest, body, hoses }, pose) {
  for (const [name, bone] of Object.entries(bones)) {
    bone.quaternion.copy(rest[name].quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles(pose[name]).map(radians))));
  }
  bendHoses({ hoses });
  const { y = 0, z = 0, turn = 0, lean = 0, tilt = 0 } = pose.body ?? {};
  body.position.set(0, y + Math.abs(Math.sin(radians(tilt))) * FOOT, z);
  body.rotation.set(radians(lean), radians(turn), radians(tilt), "YXZ");
}
