// A first draft for a later batch (see AnimationsPage.jsx). Nothing uses it; it goes when its animations are done.
// How a figure stands when nothing is happening. Each way gives the pose (see poses.js) at a
// moment: `s` is how many seconds it has been standing there, and `seed` keeps two of them
// from moving as one. Who has which is in data/personalities.yaml. How they stand with a weapon
// is in weapons.js.
//
// Most of them act: they go from one pose to the next, hold it so that it can be read, and only small movements go on
// meanwhile. Waves alone, however many, look like something that floats.
import { actOut, ease, now, onTop, swell, wave } from "../../../../lib/three/motion.js";
import { left, right } from "../../../../lib/three/poses.js";

// goes from place to place and rests in each, instead of gliding
const jumps = (s, each, places, moving = 0.18) => {
  const step = Math.floor(s / each);
  const place = n => places[((n % places.length) + places.length) % places.length];
  const t = ease(Math.min(1, (s / each - step) / moving));
  return place(step - 1) + (place(step) - place(step - 1)) * t;
};
const looks = (y, x = 0, z = 0) => [x, y, z];
// breathes in: the chest comes up and the arms go out a little
const breathing = (much, { arms = 2 * much } = {}) => ({ armR: right(-much, arms), armL: left(-much, arms), chest: { lean: -1.6 * much, y: 0.008 * much } });

// ---------- each in its own way: [takes, stays, pose] ----------

// the weight is on one leg, and the shoulders go the other way
const AT_EASE = { armR: right(4, 5), armL: left(14, 7), legR: [4, 0, -2], legL: [-5, 0, 3], head: looks(-6), body: { tilt: 1.5, turn: 4 }, chest: { tilt: -3.5, turn: -5 } };
const OTHER_LEG = { armR: right(15, 8), armL: left(2, 5), legR: [-5, 0, -3], legL: [5, 0, 2], head: looks(10), body: { tilt: -1.5, turn: -4 }, chest: { tilt: 3.5, turn: 5 } };
const CALM = [
  [0.7, 2.2, AT_EASE],
  [0.4, 1.3, { ...AT_EASE, head: looks(42), armR: right(-4, 9), chest: { tilt: -3, turn: 9 } }],
  [0.6, 0.9, { ...AT_EASE, head: looks(4) }],
  [0.75, 2, OTHER_LEG],
  [0.4, 1.2, { ...OTHER_LEG, head: looks(-40), armL: left(-6, 10), chest: { tilt: 3, turn: -9 } }],
  // shrugs
  [0.35, 0.75, { ...OTHER_LEG, armR: right(36, 34), armL: left(34, 34), head: looks(-4, 0, 6), chest: { lean: -5, tilt: 0 } }],
  [0.5, 1.6, { ...OTHER_LEG, head: looks(6) }]
];
const calm = (s, seed) => onTop(actOut(CALM, s + seed * 3.1), breathing(wave(s, 2.1, seed * 1.7)));

function rickety(s, seed) {
  // several waves that never line up, so it is always about to fall another way
  const sway = wave(s, 1.3, seed) * 4 + wave(s, 2.9, seed * 3) * 2.5;
  const rock = wave(s, 1.7, seed * 2) * 4 + wave(s, 3.7, seed) * 1.5;
  // every so often it nearly goes over, and rows with its arms until it stands again
  const slip = swell(now(s + seed * 1.9, { first: 6, every: 9.5, lasts: 1.9 }));
  const spin = now(s + seed * 2.7, { first: 2.2, every: 13, lasts: 1.3 });
  return {
    armR: right(12 - sway * 3 + slip * (70 - wave(s, 15) * 45), 10 + wave(s, 2.3, seed) * 8 + slip * 26),
    armL: left(12 + sway * 3 + slip * (70 + wave(s, 15) * 45), 10 - wave(s, 2.6, seed) * 8 + slip * 26),
    legR: rock * 1.4 + slip * 14,
    legL: -rock * 1.4 - slip * 14,
    head: [wave(s, 3.1, seed) * 5, wave(s, 0.8, seed) * 14 + (spin === null ? 0 : ease(spin) * 360), wave(s, 2.3, seed) * 7],
    body: { tilt: sway + slip * 9, lean: rock - slip * 7, turn: sway },
    // the upper half is always late, and falls to the other side
    chest: { tilt: -sway * 1.1 - slip * wave(s, 9) * 8, lean: wave(s, 2.2, seed) * 5 + slip * 8, turn: wave(s, 1.9, seed * 2) * 9 }
  };
}

// both hands together in front of the mouth, as small as somebody can be
const COWERS = { armR: right(92, -32), armL: left(84, -32), legR: [18, 0, 2], legL: [-16, 0, -2], head: looks(0, 4), body: { z: -0.06 }, chest: { lean: 11, y: -0.05 } };
const HIDES = { ...COWERS, armR: right(124, -28), armL: left(118, -30), head: looks(-12, 6), body: { z: -0.14, turn: -14, lean: -3 }, chest: { lean: 14, turn: -10, y: -0.05 } };
const AFRAID = [
  [0.35, 1.1, COWERS],
  // looks over one shoulder, and then over the other
  [0.2, 0.75, { ...COWERS, head: looks(62), chest: { lean: 9, turn: 13, y: -0.04 } }],
  [0.22, 0.95, { ...COWERS, head: looks(-64), armR: right(80, -28), chest: { lean: 8, turn: -14, y: -0.04 } }],
  [0.3, 0.5, COWERS],
  // saw something: the arms fly up
  [0.16, 0.42, { armR: right(140, 34), armL: left(134, 36), legR: [-14, 0, -5], legL: [16, 0, 5], head: looks(26), body: { z: -0.16, lean: -5 }, chest: { lean: -12, turn: 8 } }],
  [0.24, 1.9, HIDES],
  // looks out from behind one hand
  [0.45, 1.1, { ...HIDES, armL: left(74, -22), head: looks(24, 2), chest: { lean: 9, turn: 6, y: -0.04 } }],
  [0.18, 1, HIDES]
];
function afraid(s, seed) {
  const shiver = wave(s, 43, seed) * 0.9;
  const knees = wave(s, 37, seed * 2);
  return onTop(actOut(AFRAID, s + seed * 2.3), {
    armR: right(shiver * 2.4, shiver),
    armL: left(-shiver * 2.4, shiver),
    legR: knees * 1.3,
    legL: -knees * 1.3,
    head: looks(shiver * 2),
    body: { tilt: shiver * 0.5 },
    chest: { turn: shiver * 1.1, tilt: -shiver * 0.6 }
  });
}

// fists on the hips
const PROUD = { armR: right(-14, 34), armL: left(-14, 34), legR: [-6, 0, -6], legL: [8, 0, 6], head: looks(10), body: { turn: -10 }, chest: { lean: -8, turn: -4 } };
const FOLDED = { armR: right(66, -32), armL: left(54, -34), legR: [-5, 0, -5], legL: [6, 0, 5], head: looks(22), body: { turn: -14 }, chest: { lean: -7, turn: 6 } };
const BRAVE = [
  [0.5, 2.4, PROUD],
  [0.35, 1.2, { ...PROUD, head: looks(-34), chest: { lean: -8, turn: -11 } }],
  // gathers, and up goes the fist
  [0.28, 0.1, { ...PROUD, armR: right(24, 6), chest: { lean: 9, turn: 10, y: -0.04 } }],
  [0.24, 1.5, { ...PROUD, armR: right(168, 8), reachR: 1, armL: left(-26, 24), head: looks(6, -5), chest: { lean: -11, turn: -8, tilt: 5 } }],
  [0.5, 2.6, FOLDED],
  [0.35, 1.1, { ...FOLDED, head: looks(-20), chest: { lean: -9, turn: -5 } }]
];
const brave = (s, seed) => onTop(actOut(BRAVE, s + seed * 3.7), breathing(wave(s, 1.6, seed) * 1.2, { arms: 1 }));

// how high the flying ones hang, for whoever has to leave room
export const FLYING = 0.62;
const HOVERS = { armR: right(-26, 26), armL: left(-22, 26), legR: 18, legL: 6, head: looks(6, -4), body: { lean: 9 }, chest: { lean: -5 } };
const FLIES = [
  [1, 2, HOVERS],
  // leans over to one side, and to the other
  [0.9, 1, { ...HOVERS, armR: right(-10, 44), armL: left(-34, 14), legR: 26, legL: 10, head: looks(26), body: { lean: 11, tilt: -10, turn: 16 }, chest: { tilt: -6, turn: 8, lean: -4 } }],
  [1.1, 1, { ...HOVERS, armR: right(-34, 14), armL: left(-10, 44), legR: 8, legL: 26, head: looks(-26), body: { lean: 11, tilt: 10, turn: -16 }, chest: { tilt: 6, turn: -8, lean: -4 } }],
  [0.8, 0.9, HOVERS],
  // as if off already, one fist ahead
  [0.6, 1.9, { armR: right(158, 4), reachR: 1, armL: left(-32, 12), legR: 30, legL: 14, head: looks(0, -8), body: { lean: 20, turn: -6 }, chest: { turn: 10, lean: -4 } }]
];
function flying(s, seed) {
  const bob = wave(s, 1.5, seed);
  // slow kicks, as if treading water, with a rest now and then
  const kick = 0.55 + 0.45 * wave(s, 0.6, seed * 2);
  return onTop(actOut(FLIES, s + seed * 2.9), {
    armR: right(bob * -5, wave(s, 2.3, seed) * 4),
    armL: left(bob * 5, wave(s, 2.6, seed) * 4),
    legR: wave(s, 3.1, seed) * 20 * kick,
    legL: -wave(s, 3.1, seed) * 20 * kick,
    body: { y: FLYING * (0.78 + bob * 0.14), tilt: wave(s, 0.9, seed) * 3, turn: wave(s, 0.4, seed) * 5 },
    chest: { lean: wave(s, 1.5, seed + 0.9) * 2.5 }
  });
}

// Hangs from a jetpack and steers it with both hands: they stay up in front, where its hoses come down to them
function jetpack(s, seed) {
  const bob = wave(s, 1.5, seed);
  const steer = jumps(s + seed, 2.4, [0, 1, 0.3, -1, 0, -0.6], 0.45);
  return {
    armR: -50 + bob * 2 - steer * 8,
    armL: -50 + bob * 2 + steer * 8,
    legR: [14 + wave(s, 1.9, seed) * 12, 0, -3 - steer * 5],
    legL: [14 - wave(s, 1.9, seed) * 12, 0, 3 - steer * 5],
    head: [-6, steer * 26, 0],
    body: { y: FLYING * (0.78 + bob * 0.14), lean: 7 + wave(s, 0.8, seed) * 3, tilt: -steer * 9, turn: steer * 13 },
    chest: { tilt: steer * 4, lean: -bob * 2.5, turn: steer * 4 }
  };
}

// bent over hands that are rubbed together
const SCHEMES = { armR: right(62, -34), armL: left(56, -34), legR: [10, 0, 0], legL: [-9, 0, 0], head: looks(0), body: { lean: 2 }, chest: { lean: 13, y: -0.03 } };
const CLAWS = { armR: right(104, 26), armL: left(96, 30), legR: [16, 0, -4], legL: [-14, 0, 4], head: looks(-14), body: { turn: 10, lean: 4 }, chest: { lean: 13, turn: 8, tilt: -4 } };
const LAUGHS = { armR: right(48, 42), armL: left(44, 42), legR: [-6, 0, -5], legL: [8, 0, 5], head: looks(8, -6), body: { lean: -3 }, chest: { lean: -10 } };
const SINISTER = [
  [0.9, 1.9, { ...SCHEMES, rubs: 1 }],
  // the head goes first and the rest comes after, slowly
  [1.3, 1.2, { ...SCHEMES, rubs: 1, head: looks(38, 0, 5), body: { lean: 2, turn: 8, tilt: -3 }, chest: { lean: 12, turn: 8, tilt: -6, y: -0.03 } }],
  [1.6, 1.2, { ...SCHEMES, rubs: 0.6, head: looks(-40, 0, -5), body: { lean: 2, turn: -10, tilt: 3 }, chest: { lean: 12, turn: -9, tilt: 6, y: -0.03 } }],
  [0.3, 1.4, CLAWS],
  [0.55, 0.5, { ...SCHEMES, rubs: 0.4 }],
  [0.4, 2.5, { ...LAUGHS, laughs: 1 }]
];
function sinister(s, seed) {
  const { rubs = [0], laughs = [0], ...pose } = actOut(SINISTER, s + seed * 3.3);
  const rub = wave(s, 7.5) * 9 * rubs[0];
  // in fits, and each dies away
  const ha = Math.abs(wave(s, 9.5)) * (0.6 + 0.4 * wave(s, 2.4)) * laughs[0];
  const sway = wave(s, 0.9, seed);
  return onTop(pose, {
    armR: right(rub + sway * 3 + ha * 12, -ha * 5),
    armL: left(-rub - sway * 3 + ha * 10, -ha * 5),
    body: { tilt: sway * 1.5 },
    chest: { lean: ha * 11, y: -ha * 0.03, turn: sway * 2.5 }
  });
}

const LOOMS = { armR: right(16, 24), armL: left(20, 24), legR: [-9, 0, -7], legL: [9, 0, 7], head: looks(0, 4), body: { lean: 3 }, chest: { lean: 12 } };
const BRUTE = [
  [0.7, 1.7, LOOMS],
  // from one leg to the other, heavily
  [0.45, 0.9, { ...LOOMS, armR: right(34, 30), armL: left(2, 18), head: looks(26), body: { lean: 3, tilt: -7, turn: 7 }, chest: { lean: 12, tilt: -5, turn: 9 } }],
  [0.45, 0.9, { ...LOOMS, armR: right(2, 18), armL: left(34, 30), head: looks(-26), body: { lean: 3, tilt: 7, turn: -7 }, chest: { lean: 12, tilt: 5, turn: -9 } }],
  [0.3, 0.15, { ...LOOMS, chest: { lean: 14, y: -0.05 } }],
  // one fist on the chest and then the other
  [0.3, 1.7, { ...LOOMS, armR: right(72, -34), armL: left(72, -34), head: looks(0, -7), body: { lean: -3 }, chest: { lean: -9 }, drums: 1 }],
  [0.22, 1.4, { ...LOOMS, armR: right(40, 48), armL: left(40, 48), reachR: 0.6, reachL: 0.6, head: looks(-8, -7), body: { lean: 4 }, chest: { lean: -12 }, roars: 1 }]
];
function brute(s, seed) {
  const { drums = [0], roars = [0], ...pose } = actOut(BRUTE, s + seed * 2.9);
  const drum = wave(s, 19) * drums[0];
  const roar = wave(s, 33) * roars[0];
  const breath = wave(s, 2.4, seed);
  return onTop(pose, {
    armR: right(drum * 22 + roar * 3 + breath * 5, breath * 3),
    armL: left(-drum * 22 - roar * 3 + breath * 5, breath * 3),
    head: looks(roar * 3),
    chest: { lean: -breath * 3, y: breath * 0.012, turn: drum * 6 + roar * 1.5 }
  });
}

function robot(s, seed) {
  const t = s + seed * 0.9;
  // comes to a stop with a jolt
  const jolt = (each, shift = 0) => Math.exp(-(((t + shift) / each) % 1) * each * 9) * Math.sin(((t + shift) % each) * 40);
  return {
    armR: right(jumps(t, 1.6, [0, 45, 45, 0, 90, 0], 0.12) + jolt(1.6) * 4),
    armL: left(jumps(t + 0.7, 1.6, [0, 0, 45, 0, 0, 90], 0.12) + jolt(1.6, 0.7) * 4),
    head: [0, jumps(t + 0.35, 1.3, [0, 45, 0, -45, -90, 0, 90, 0], 0.14), 0],
    body: { turn: jumps(t, 3.9, [0, 12, 0, -12], 0.06) },
    chest: { turn: jumps(t + 1.1, 2.6, [0, 15, -15, 0, -15, 15], 0.09) + jolt(2.6, 1.1) * 2, lean: jumps(t + 0.4, 5.2, [0, 9, 0, 0], 0.05) }
  };
}

// Walks on the spot on two short legs, rocking from one to the other, and rests now and then
function waddle(s, seed) {
  const walking = 1 - swell(now(s + seed * 1.3, { first: 4, every: 7, lasts: 2.2 }), 0.2);
  const step = wave(s, 5.2, seed * 2);
  // it tips over quickly and hangs there, instead of swinging like a bell
  const rock = Math.sign(step) * Math.abs(step) ** 0.6;
  return { body: { tilt: rock * 7 * walking, turn: wave(s, 5.2, seed * 2 + 1.2) * 9 * walking, y: 0.05 * Math.abs(step) * walking, lean: wave(s, 1.6, seed) + Math.abs(rock) * 2 * walking } };
}

const SERENE = { armR: right(60, -33), armL: left(54, -33), legR: 0, legL: 0, head: looks(0), body: {}, chest: { lean: 2 } };
const WISE = [
  [1.4, 2.4, SERENE],
  [1.5, 1.8, { ...SERENE, head: looks(26), chest: { lean: 3, turn: 7 } }],
  // strokes a beard, whether there is one or not
  [1.1, 2.4, { ...SERENE, armR: right(98, -30), head: looks(-14, 3, 4), chest: { lean: -2, turn: -7 }, strokes: 1 }],
  [1.2, 1, SERENE],
  [1.1, 1, { ...SERENE, head: looks(0, 6), body: { lean: 9 }, chest: { lean: 15 } }]
];
function wise(s, seed) {
  const { strokes = [0], ...pose } = actOut(WISE, s + seed * 3.4);
  const breath = wave(s, 1.1, seed);
  return onTop(pose, { armR: right(breath + wave(s, 3.6) * 8 * strokes[0]), armL: left(breath), chest: { lean: -breath * 1.6, y: breath * 0.008 } });
}

const still = () => ({});

export const PERSONALITIES = { calm, rickety, afraid, brave, flying, jetpack, sinister, brute, robot, waddle, wise, still };
// the ones that never touch the floor
export const hovers = personality => personality === "flying" || personality === "jetpack";
