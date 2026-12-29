// How a figure stands when nothing is happening. Each way gives the pose (see poses.js) at a
// moment: `s` is how many seconds it has been standing there, and `seed` keeps two of them
// from moving as one. Who has which is in data/personalities.yaml. How they stand with a weapon
// is in weapons.js.
//
// The lists act: they go from one pose to the next, hold it so that it can be read, and only small movements go on
// meanwhile. Each needs an outline that no other has, or nobody would know which is which.
import { actOut, ease, now, onTop, swell, wave } from "./motion.js";
import { left, right } from "./poses.js";

const looks = (y, x = 0, z = 0) => [x, y, z];

// ---------- acted: [takes, stays, pose] ----------

const lasting = keys => keys.reduce((sum, [takes, stays]) => sum + takes + stays, 0);

// Loose and at ease, with the arms hanging: the weight on one leg, and the shoulders the other way
const AT_EASE = { armR: right(2, 3), armL: left(14, 5), legR: [5, 0, -3], legL: [-8, 0, 4], head: looks(-8), body: { tilt: 2.5, turn: 6 }, chest: { tilt: -6, turn: -6 } };
const OTHER_LEG = { armR: right(16, 5), armL: left(0, 3), legR: [-8, 0, -4], legL: [5, 0, 3], head: looks(10), body: { tilt: -2.5, turn: -6 }, chest: { tilt: 6, turn: 6 } };
const CALM = [
  [0.7, 2, AT_EASE],
  // something over there
  [0.35, 1.3, { ...AT_EASE, armR: right(-8, 7), head: looks(48), chest: { tilt: -5, turn: 11 } }],
  [0.6, 0.6, AT_EASE],
  // scratches the back of its head: now what?
  [0.5, 1.5, { ...AT_EASE, armL: left(142, 6), head: looks(-22, 5, 6), chest: { tilt: -8, turn: -10, lean: 3 }, scratches: 1 }],
  [0.6, 1.9, OTHER_LEG],
  // no idea
  [0.28, 0.9, { ...OTHER_LEG, armR: right(26, 46), armL: left(26, 46), head: looks(4, 0, 6), body: { tilt: 0, turn: 0 }, chest: { lean: -8, y: 0.02 } }],
  [0.45, 1.2, OTHER_LEG],
  [0.35, 1.2, { ...OTHER_LEG, armL: left(-10, 7), head: looks(-46), chest: { tilt: 5, turn: -11 } }],
  // up on its toes and down again, with the arms swinging along
  [0.5, 0.15, { armR: right(-34, 6), armL: left(-34, 6), legR: 0, legL: 0, head: looks(0), body: { lean: 4, y: 0.05 }, chest: { lean: 5 } }],
  [0.4, 0.4, { armR: right(34, 4), armL: left(34, 4), legR: 0, legL: 0, head: looks(0), body: { lean: -2 }, chest: { lean: -5 } }]
];
function calm(s, seed) {
  const { scratches = [0], ...pose } = actOut(CALM, s + seed * 3.1);
  const breath = wave(s, 2.1, seed * 1.7);
  return onTop(pose, {
    armR: right(-breath, breath * 1.5),
    armL: left(-breath + wave(s, 21) * 7 * scratches[0], breath * 1.5),
    chest: { lean: -breath * 1.5, y: breath * 0.008 }
  });
}

// Held together by nothing: the hips fall one way and the ribs the other, and the arms dangle from them
const LISTS = { armR: right(24, 12), armL: left(-4, 26), legR: [8, 0, -3], legL: [-6, 0, 6], head: looks(-16, 0, -6), body: { tilt: 9, turn: 6 }, chest: { tilt: -9, lean: 5 } };
const LISTS_BACK = { armR: right(-6, 26), armL: left(26, 12), legR: [-6, 0, -6], legL: [8, 0, 3], head: looks(18, 0, 6), body: { tilt: -9, turn: -6 }, chest: { tilt: 9, lean: 5 } };
// folded over, with arms that hang straight down whatever the rest does
const FOLDS = { armR: right(38), armL: left(30, 3), legR: [-12, 0, -3], legL: [10, 0, 3], head: looks(8, 8), body: { lean: 13 }, chest: { lean: 20, tilt: 5 } };
const RICKETY = [
  [0.7, 0.7, LISTS],
  [0.6, 0.7, LISTS_BACK],
  [0.6, 0.5, LISTS],
  // gives way at the waist, and hangs there
  [0.4, 1.3, FOLDS],
  // up with a jerk, and too far: nearly over backwards, rowing
  [0.22, 1.2, { armR: right(100, 36), armL: left(92, 36), legR: [-30, 0, -3], legL: [12, 0, 4], head: looks(0, -8), body: { lean: -11 }, chest: { lean: -10 }, rows: 1 }],
  [0.35, 0.4, { ...FOLDS, body: { lean: 6 }, chest: { lean: 10 } }],
  // stands, more or less, while the head goes round
  [0.5, 1.9, { ...LISTS_BACK, body: { tilt: -4 }, chest: { tilt: 5 }, head: looks(0) }]
];
const HEAD_GOES_ROUND = { every: lasting(RICKETY), lasts: 1.3 };
HEAD_GOES_ROUND.first = HEAD_GOES_ROUND.every - RICKETY[0][0] - 1.7;
function rickety(s, seed) {
  const t = s + seed * 2.7;
  const { rows = [0], ...pose } = actOut(RICKETY, t);
  const spin = now(t, HEAD_GOES_ROUND);
  // several waves that never line up, so that it never quite stands
  const sway = wave(s, 1.3, seed) + wave(s, 2.9, seed * 3) * 0.6;
  const rock = wave(s, 1.7, seed * 2) + wave(s, 3.7, seed) * 0.4;
  return onTop(pose, {
    armR: right(wave(s, 3.4, seed) * 9 + wave(s, 14) * 48 * rows[0], wave(s, 2.3, seed) * 6),
    armL: left(wave(s, 2.9, seed + 1) * 9 - wave(s, 14) * 48 * rows[0], wave(s, 2.6, seed) * 6),
    legR: rock * 4,
    legL: -rock * 4,
    head: looks(wave(s, 0.8, seed) * 9 + (spin === null ? 0 : ease(spin) * 360), wave(s, 3.1, seed) * 3, wave(s, 2.3, seed) * 4),
    body: { tilt: sway * 2.5 + wave(s, 7) * 3 * rows[0], lean: rock * 1.5 },
    chest: { tilt: -sway * 3.5, turn: wave(s, 1.9, seed * 2) * 6, lean: wave(s, 2.2, seed) * 2.5 }
  });
}

// Small and closed: both hands at the mouth, the shoulders up and the knees together
const COWERS = { armR: right(80, -34), armL: left(72, -34), legR: [20, 0, 3], legL: [-18, 0, -3], head: looks(0, 4), body: { z: -0.06 }, chest: { lean: 12, y: -0.05 } };
const HIDES = { ...COWERS, armR: right(110, -30), armL: left(104, -32), head: looks(-12, 7), body: { z: -0.16, turn: -26, lean: -2 }, chest: { lean: 14, turn: -12, y: -0.05 } };
const AFRAID = [
  [0.35, 1.1, COWERS],
  // looks over one shoulder, and then over the other
  [0.18, 0.7, { ...COWERS, head: looks(68), chest: { lean: 9, turn: 14, y: -0.04 } }],
  [0.2, 0.9, { ...COWERS, head: looks(-70), chest: { lean: 8, turn: -15, y: -0.04 } }],
  [0.3, 0.45, COWERS],
  // saw something: up go the arms, and it jumps back
  [0.15, 0.5, { armR: right(146, 38), armL: left(138, 40), legR: [-18, 0, -5], legL: [20, 0, 5], head: looks(18), body: { z: -0.24, lean: -5 }, chest: { lean: -13, turn: 6 } }],
  [0.24, 1.9, HIDES],
  // looks out from behind one hand
  [0.45, 1.1, { ...HIDES, armL: left(58, -30), head: looks(30, 2), body: { z: -0.16, turn: -20, tilt: -3 }, chest: { lean: 9, turn: 8, y: -0.04 } }],
  [0.16, 1, HIDES]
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

// Tall and open: fists on the hips and the chest out
const PROUD = { armR: right(-10, 27), armL: left(-10, 27), legR: [-4, 0, -9], legL: [5, 0, 9], head: looks(6), body: { turn: -8 }, chest: { lean: -10 } };
const BRAVE = [
  [0.45, 2.3, PROUD],
  [0.4, 1.3, { ...PROUD, head: looks(-46), chest: { lean: -10, turn: -9 } }],
  // gathers, and up goes the fist, clear of the head
  [0.3, 0.12, { ...PROUD, armR: right(20, 4), armL: left(10, 10), legR: [14, 0, -5], legL: [-14, 0, 5], body: {}, chest: { lean: 13, turn: -10, y: -0.05 } }],
  [0.24, 1.7, { ...PROUD, armR: right(150, 20), reachR: 1, armL: left(-12, 25), legR: [16, 0, -5], legL: [-16, 0, 5], head: looks(-10, -6), body: { turn: 4 }, chest: { lean: -6, turn: 14, tilt: 7 } }],
  [0.45, 0.9, PROUD],
  // onwards: a step forward, pointing where to
  [0.28, 1.5, { ...PROUD, armR: right(-12, 24), armL: left(62, 12), reachL: 1, legR: 26, legL: -28, head: looks(8), body: { turn: 0, z: 0.12 }, chest: { lean: 3, turn: -14 } }]
];
function brave(s, seed) {
  const breath = wave(s, 1.6, seed);
  return onTop(actOut(BRAVE, s + seed * 3.7), { armR: right(0, breath), armL: left(0, breath), chest: { lean: -breath * 1.8, y: breath * 0.01 } });
}

// how high the flying ones hang, for whoever has to leave room
export const FLYING = 0.62;
// Light and wide: one knee up and the other leg behind, with the hands low to keep its balance
const HOVERS = { armR: right(-16, 26), armL: left(-12, 26), legR: -22, legL: 20, head: looks(6, -4), body: { lean: 7 }, chest: { lean: -6 } };
const FLIES = [
  [1, 2, HOVERS],
  // leans into a turn to one side, and to the other
  [0.8, 1.1, { ...HOVERS, armR: right(4, 46), armL: left(-34, 8), legR: 26, legL: 8, head: looks(20), body: { lean: 14, tilt: -20, turn: 24 }, chest: { tilt: -7, turn: 8, lean: -6 } }],
  [1, 1.1, { ...HOVERS, armR: right(-34, 8), armL: left(4, 46), legR: 8, legL: 26, head: looks(-20), body: { lean: 14, tilt: 20, turn: -24 }, chest: { tilt: 7, turn: -8, lean: -6 } }],
  [0.7, 0.5, HOVERS],
  // draws itself in, and off it goes: stretched out, one fist ahead
  [0.4, 0.1, { ...HOVERS, armR: right(-30, 10), armL: left(20, 10), legR: -46, legL: -30, body: { lean: -4, y: -0.14 }, chest: { lean: 12 } }],
  [0.45, 2, { armR: right(150, 6), reachR: 1, armL: left(-34, 8), legR: 34, legL: 24, head: looks(0, -8), body: { lean: 34, turn: -10, y: 0.12 }, chest: { turn: 12, lean: -12 } }]
];
function flying(s, seed) {
  const bob = wave(s, 1.5, seed);
  return onTop(actOut(FLIES, s + seed * 2.9), {
    armR: right(-bob * 4, wave(s, 2.3, seed) * 4),
    armL: left(-bob * 4, wave(s, 2.6, seed) * 4),
    legR: wave(s, 2.2, seed) * 7,
    legL: -wave(s, 2.7, seed) * 7,
    body: { y: FLYING * (0.78 + bob * 0.14), tilt: wave(s, 0.9, seed) * 2, turn: wave(s, 0.4, seed) * 4 },
    chest: { lean: wave(s, 1.5, seed + 0.9) * 2.5 }
  });
}

// Hangs from a jetpack and steers it with both hands: they stay up in front, where its hoses come down to them. The legs only
// dangle, and swing after wherever it goes
const HANGS = { armR: right(50), armL: left(50), legR: [12, 0, -3], legL: [2, 0, 3], head: looks(0, -4), body: { lean: 5 }, chest: { lean: 2 } };
const JETPACK = [
  [0.7, 1.4, HANGS],
  [0.5, 1.1, { ...HANGS, armR: right(42), armL: left(58), legR: [16, 0, 10], legL: [6, 0, 14], head: looks(30), body: { lean: 6, tilt: -15, turn: 18 }, chest: { tilt: 6 } }],
  [0.7, 1.1, { ...HANGS, armR: right(58), armL: left(42), legR: [6, 0, -14], legL: [16, 0, -10], head: looks(-30), body: { lean: 6, tilt: 15, turn: -18 }, chest: { tilt: -6 } }],
  [0.5, 0.5, HANGS],
  // it splutters: down it drops, legs in the air
  [0.28, 0.35, { ...HANGS, armR: right(60), armL: left(56), legR: [-48, 0, -8], legL: [-34, 0, 8], head: looks(8, 6), body: { lean: -8, y: -0.34 }, chest: { lean: 9 }, splutters: 1 }],
  // and catches, with a kick
  [0.3, 0.5, { ...HANGS, armR: right(46), armL: left(46), legR: 36, legL: 30, head: looks(0, -7), body: { lean: 13, y: 0.18 }, chest: { lean: -8 } }]
];
function jetpack(s, seed) {
  // how much it splutters stays in the pose, for the propeller (see propellers.js)
  const pose = actOut(JETPACK, s + seed * 2.6);
  const { splutters = [0] } = pose;
  const bob = wave(s, 1.5, seed);
  const shake = wave(s, 41) * splutters[0];
  return onTop(pose, {
    legR: wave(s, 2.3, seed) * 7,
    legL: -wave(s, 2.6, seed) * 7,
    body: { y: FLYING * (0.78 + bob * 0.1), tilt: shake * 2.5, turn: shake * 2 },
    chest: { tilt: -shake * 2, lean: -bob * 2 }
  });
}

// Slow and sure: it stands sideways, and only the head looks at you
const LURKS = { armR: right(26, -12), armL: left(8, 6), legR: [10, 0, 0], legL: [-9, 0, 0], head: looks(-46), body: { turn: 44 }, chest: { lean: 12, turn: 12, y: -0.03 } };
const RUBS = { armR: right(48, -36), armL: left(40, -36), legR: [7, 0, 0], legL: [-7, 0, 0], head: looks(-20), body: { turn: 16 }, chest: { lean: 14, y: -0.03 }, rubs: 1 };
const GRASPS = { armR: right(70, 14), reachR: 1, armL: left(-22, 26), legR: [-14, 0, -3], legL: [16, 0, 3], head: looks(-8), body: { turn: -6, lean: 2, z: 0.1 }, chest: { lean: 11, turn: 17, tilt: -5 }, grasps: 1 };
const SINISTER = [
  [1, 2, LURKS],
  // turns away, the head last
  [1.5, 1, { ...LURKS, head: looks(-62), body: { turn: 58 }, chest: { lean: 14, turn: 15, tilt: 4, y: -0.03 } }],
  // and a hand comes for you, trembling
  [1.1, 2, GRASPS],
  [0.8, 1.9, RUBS],
  // throws open the arms, and laughs from the chest
  [0.35, 2.5, { armR: right(38, 46), armL: left(34, 46), legR: [-5, 0, -5], legL: [6, 0, 5], head: looks(6, -7), body: { lean: -3 }, chest: { lean: -12 }, laughs: 1 }]
];
function sinister(s, seed) {
  const { rubs = [0], laughs = [0], grasps = [0], ...pose } = actOut(SINISTER, s + seed * 3.3);
  const rub = wave(s, 7.5) * 10 * rubs[0];
  // in fits, and each dies away
  const ha = Math.abs(wave(s, 9.5)) * (0.6 + 0.4 * wave(s, 2.4)) * laughs[0];
  const grip = wave(s, 27) * grasps[0];
  const sway = wave(s, 0.9, seed);
  return onTop(pose, {
    armR: right(rub + ha * 12 + grip * 1.4 + sway * 2, -ha * 5),
    armL: left(-rub + ha * 10 - sway * 2, -ha * 5),
    handR: [0, 0, grip * 5 + grasps[0] * wave(s, 1.8) * 24],
    body: { tilt: sway * 1.2 },
    chest: { lean: ha * 11, y: -ha * 0.03, turn: sway * 2 }
  });
}

// Low, wide and heavy, with the arms hanging in front like those of an ape. Some have a body and arms of one piece, so the
// waist and the legs have to tell it too
const LOOMS = { armR: right(38, 8), armL: left(38, 8), legR: [-8, 0, -14], legL: [8, 0, 14], head: looks(0, -7), body: { lean: 5 }, chest: { lean: 13, y: -0.02 } };
const STAMPS = { ...LOOMS, armR: right(64, 24), armL: left(12, 14), head: looks(18), body: { lean: 6, tilt: -10, turn: 9 }, chest: { lean: 14, tilt: -7, turn: 10 } };
const mirrored = ({ armR: [a, , b], armL: [c, , d], head: [x, y], body, chest, ...rest }) => ({
  ...rest,
  armR: [c, 0, -d],
  armL: [a, 0, -b],
  head: [x, -y, 0],
  body: { ...body, tilt: -body.tilt, turn: -body.turn },
  chest: { ...chest, tilt: -chest.tilt, turn: -chest.turn }
});
const DOWN = { ...LOOMS, armR: right(24, 4), armL: left(24, 4), chest: { lean: 20, y: -0.05 } };
const BRUTE = [
  [0.6, 1.7, LOOMS],
  // up on one leg, and down with a thud; then the other
  [0.4, 0.12, STAMPS],
  [0.13, 0.5, DOWN],
  [0.4, 0.12, mirrored(STAMPS)],
  [0.13, 0.9, DOWN],
  // one fist on the chest and then the other
  [0.3, 1.8, { ...LOOMS, armR: right(52, -36), armL: left(52, -36), head: looks(0, -7), body: { lean: -3 }, chest: { lean: -11 }, drums: 1 }],
  [0.2, 1.5, { ...LOOMS, armR: right(-26, 48), armL: left(-26, 48), head: looks(0, -8), body: { lean: 11, z: 0.12 }, chest: { lean: 7 }, roars: 1 }]
];
function brute(s, seed) {
  const { drums = [0], roars = [0], ...pose } = actOut(BRUTE, s + seed * 2.9);
  const drum = wave(s, 17) * drums[0];
  const roar = wave(s, 33) * roars[0];
  const breath = wave(s, 2.4, seed);
  return onTop(pose, {
    armR: right(drum * 24 + roar * 3 + breath * 5, breath * 3),
    armL: left(-drum * 24 - roar * 3 + breath * 5, breath * 3),
    head: looks(roar * 4),
    body: { tilt: drum * 1.5 },
    chest: { lean: -breath * 3, y: breath * 0.012, turn: drum * 9 + roar * 2.5 }
  });
}

// Cannot stand still: no pose is held for long, and in most of them something goes on meanwhile
const SPRINGS = { armR: right(38, 16), armL: left(32, 16), legR: 0, legL: 0, head: looks(4), body: {}, chest: { lean: 4 } };
const RUNS = { armR: right(26), armL: left(26), legR: 0, legL: 0, head: looks(0), body: { lean: 3 }, chest: { lean: 12 } };
const HYPER = [
  [0.14, 0.8, { ...SPRINGS, bounces: 1 }],
  [0.1, 0.32, { ...SPRINGS, head: looks(62), chest: { lean: 3, turn: 12 } }],
  [0.1, 0.32, { ...SPRINGS, head: looks(-62), chest: { lean: 3, turn: -12 } }],
  [0.14, 1.5, { ...RUNS, runs: 1 }],
  // how long will this take? Arms folded, and a foot that taps
  [0.18, 1, { armR: right(46, -36), armL: left(36, -36), legR: [0, 0, -4], legL: [0, 0, 4], head: looks(30, 0, 5), body: { tilt: 1.5, turn: -12 }, chest: { lean: -5, tilt: -4 }, taps: 1 }],
  // on your marks, and off to one side and the other before anybody said go
  [0.15, 0.5, { armR: right(-46, 8), armL: left(74), legR: 42, legL: -40, head: looks(0, -5), body: { lean: 9, z: -0.1 }, chest: { lean: 14, y: -0.05 }, shakes: 0.4 }],
  [0.09, 0.2, { ...RUNS, armR: right(80), armL: left(-50), legR: 38, legL: -40, body: { x: 0.42, tilt: -9, turn: 26, lean: 6 } }],
  [0.11, 0.2, { ...RUNS, armR: right(-50), armL: left(80), legR: -40, legL: 38, body: { x: -0.42, tilt: 9, turn: -26, lean: 6 } }],
  [0.1, 0.6, { ...SPRINGS, armR: right(20, 24), armL: left(20, 24), shakes: 1 }]
];
// steps in a second, both feet together
const STEPS = 6;
function hyper(s, seed) {
  const { bounces = [0], runs = [0], taps = [0], shakes = [0], ...pose } = actOut(HYPER, s + seed * 2.1);
  const hop = Math.abs(wave(s, 11)) * bounces[0];
  const stride = wave(s, STEPS * Math.PI) * runs[0];
  const shake = wave(s, 71) * shakes[0];
  return onTop(pose, {
    armR: right(stride * 62 + hop * 14, shake * 3),
    armL: left(-stride * 62 + hop * 14, shake * 3),
    legR: stride * 44 - Math.max(0, wave(s, 38)) * 17 * taps[0],
    legL: -stride * 44,
    handR: [0, 0, wave(s, 23) * 22 * bounces[0]],
    handL: [0, 0, wave(s, 25) * 22 * bounces[0]],
    body: { x: shake * 0.035, y: hop * 0.16 + Math.abs(stride) * 0.06, turn: stride * 3 },
    chest: { turn: stride * 13 + shake * 2, lean: -hop * 3 }
  });
}
hyper.fast = 24;

// One motor at a time, each at one speed until it stops dead. An arm at 63 is level, since it is bent at the elbow. Droids of one
// piece have no arms or no waist to move, so what they do have comes in between
const MOTORS = [
  { head: 60 },
  { waist: 17 },
  { turn: 24 },
  { armR: 63 },
  { armL: 63 },
  { head: -60 },
  { waist: -17 },
  { turn: -24 },
  { armR: 0 },
  { bow: 14 },
  { bow: 0, armL: 30 },
  // does not compute
  { stuck: 1 },
  { stuck: 1 },
  { stuck: 0, armL: 0 },
  { head: 0 },
  { turn: 0 },
  { waist: 0 }
];
const TICK = 0.55;
const RUNS_FOR = 0.24;
function robot(s, seed) {
  const t = s + seed * 1.7;
  const tick = Math.floor(t / TICK);
  const since = t - tick * TICK;
  // where each was left the last time it was told to go somewhere
  const told = (name, before) => {
    for (let back = before; back < before + MOTORS.length; back++) {
      const order = MOTORS[(((tick - back) % MOTORS.length) + MOTORS.length) % MOTORS.length];
      if (tick - back >= 0 && name in order) return order[name];
    }
    return 0;
  };
  // the whole thing shudders when a motor stops
  const jolt = since > RUNS_FOR ? Math.exp(-(since - RUNS_FOR) * 16) * Math.sin((since - RUNS_FOR) * 75) : 0;
  const at = name => {
    const [from, to] = [told(name, 1), told(name, 0)];
    return from + (to - from) * Math.min(1, since / RUNS_FOR) + (from === to ? 0 : jolt * 5 * Math.sign(to - from));
  };
  const stuck = told("stuck", 0) * Math.sign(wave(s, 47));
  return {
    armR: right(at("armR") + jolt * 1.5),
    armL: left(at("armL") + jolt * 1.5 + stuck * 9),
    head: looks(at("head") + stuck * 13),
    body: { turn: at("turn"), tilt: jolt * 0.7 + stuck * 1.6 },
    chest: { turn: at("waist") + stuck * 3, lean: at("bow") + jolt * 0.8 }
  };
}

// On two short legs, or none: rocks from one to the other, loses its way, and hops. Everything is told by the whole of it
const TIPS = { body: { tilt: 0 } };
const WADDLE = [
  [0.3, 2.6, { ...TIPS, walks: 1 }],
  // stops short, and has to rock back
  [0.12, 0.6, { body: { lean: 7, z: 0.08 } }],
  // where am I?
  [0.35, 0.7, { body: { turn: 34, tilt: -3 } }],
  [0.4, 0.7, { body: { turn: -34, tilt: 3 } }],
  [0.3, 1.8, { ...TIPS, walks: 1 }],
  // sits down on its feet, and up it hops
  [0.3, 0.1, { body: { lean: -5, turn: 8 }, gonks: 1 }],
  [0.3, 0.5, TIPS]
];
function waddle(s, seed) {
  const { walks = [0], gonks = [0], ...pose } = actOut(WADDLE, s + seed * 2.9);
  const step = wave(s, 5.6, seed * 2);
  // it tips over quickly and hangs there, instead of swinging like a bell
  const rock = Math.sign(step) * Math.abs(step) ** 0.55 * walks[0];
  return onTop(pose, {
    body: { tilt: rock * 9, turn: wave(s, 5.6, seed * 2 + 1.2) * 13 * walks[0], y: Math.abs(step) * 0.05 * walks[0] + Math.max(0, gonks[0]) * 0.16, z: wave(s, 0.7, seed) * 0.1 * walks[0], lean: Math.abs(rock) * 2 }
  });
}

// Upright and unhurried, both hands folded. Nothing about it is sudden. The left hand does the talking: what somebody
// holds is mostly in the right
const SERENE = { armR: right(42, -35), armL: left(36, -35), legR: 0, legL: 0, head: looks(0), body: {}, chest: { lean: 1 } };
const WISE = [
  [1.4, 2, SERENE],
  // strokes a beard, whether there is one or not
  [1.1, 2.6, { ...SERENE, armL: left(80, -30), armR: right(20, -28), head: looks(16, 3, -5), chest: { lean: -4, turn: 9, tilt: -3 }, strokes: 1 }],
  [1.1, 0.7, SERENE],
  // one finger up: mark my words
  [0.8, 2, { ...SERENE, armL: left(118, 16), head: looks(-12), chest: { lean: 4, turn: -7, tilt: 3 }, marks: 1 }],
  [1.1, 0.9, SERENE],
  // and a bow, all the way from the hips
  [1.2, 1.3, { ...SERENE, head: looks(0, 7), body: { lean: 14 }, chest: { lean: 20 } }]
];
function wise(s, seed) {
  const { strokes = [0], marks = [0], ...pose } = actOut(WISE, s + seed * 3.4);
  const breath = wave(s, 1.1, seed);
  return onTop(pose, {
    armR: right(breath),
    armL: left(breath + wave(s, 3.2) * 10 * strokes[0] + Math.max(0, wave(s, 5)) * 9 * marks[0]),
    chest: { lean: -breath * 1.6, y: breath * 0.008 }
  });
}

// Made of rubber: nothing about it has to stay as long as it is. It reaches a new length slowly and snaps back from it, and
// each snap goes on trembling for a moment
const SLACK = { armR: right(2, 8), armL: left(12, 9), legR: [5, 0, -4], legL: [-7, 0, 4], head: looks(-6), body: { turn: 5 }, chest: { tilt: -4, turn: -4 }, stretch: { torso: 0.05 } };
const TALL = { armR: right(-6, 10), armL: left(128, -6), legR: [0, 0, -5], legL: [0, 0, 5], head: looks(46), body: {}, chest: { lean: 4, turn: 8 }, stretch: { legR: 0.55, legL: 0.55, torso: 0.3 } };
const SNAPPED = { ...SLACK, armR: right(30, 34), armL: left(24, 34), head: looks(0), body: {}, chest: { lean: 12, y: -0.05 }, stretch: {}, trembles: 1 };
const RUBBERY = [
  [0.6, 1.3, SLACK],
  // what is over there? And there?
  [0.6, 1.2, TALL],
  [0.4, 1.1, { ...TALL, head: looks(-46), chest: { lean: 4, turn: -8 } }],
  [0.16, 0.8, SNAPPED],
  // a good long stretch, up to the fingers
  [1, 1.1, { armR: right(146, 34), armL: left(146, 34), legR: [0, 0, -4], legL: [0, 0, 4], head: looks(0, -7), body: {}, chest: { lean: -12 }, stretch: { armR: 0.95, armL: 0.95, torso: 0.4 }, sways: 0.5 }],
  [0.2, 0.7, { ...SNAPPED, chest: { lean: 6 } }],
  // the arms run out, down to the floor, and swing there like ropes
  [0.8, 1.9, { armR: right(-18, 16), armL: left(-18, 16), legR: [4, 0, -5], legL: [-4, 0, 5], head: looks(14, 6), body: {}, chest: { lean: 9 }, stretch: { armR: 0.62, armL: 0.62 }, swings: 1 }],
  [0.4, 0.4, SLACK],
  // a hand goes off to touch something, once and again, and comes home by itself
  [0.35, 1.3, { armR: right(74, 8), armL: left(-14, 22), legR: [-12, 0, -4], legL: [14, 0, 4], head: looks(-24), body: { turn: -8 }, chest: { lean: 6, turn: 12 }, stretch: { armR: 1.1, bowR: 0.35 }, pokes: 1 }],
  [0.14, 0.9, SNAPPED]
];
function rubber(s, seed) {
  const { trembles = [0], sways = [0], swings = [0], pokes = [0], ...pose } = actOut(RUBBERY, s + seed * 2.8);
  const breath = wave(s, 1.9, seed * 1.7);
  const tremble = wave(s, 29) * trembles[0];
  const sway = wave(s, 2.2, seed) * sways[0];
  const swing = wave(s, 3.4, seed) * swings[0];
  const poke = Math.max(0, wave(s, 9)) * pokes[0];
  return onTop(pose, {
    armR: right(breath + swing * 15 + tremble * 3, sway * 14),
    armL: left(breath - swing * 15 + tremble * 3, -sway * 14),
    chest: { lean: -breath * 1.4, tilt: sway * 5, turn: swing * 5, y: breath * 0.006 },
    stretch: { armR: poke * 0.3 + tremble * 0.06, armL: tremble * 0.06, bowR: swing * 0.12 - poke * 0.2 + sway * 0.2, bowL: -swing * 0.12 - sway * 0.2, torso: breath * 0.03 + tremble * 0.03 }
  });
}
// how much taller it gets than it is, for whoever has to leave room
export const TALLER = 1;

// ---------- springy: only for who stretches (stretch.js) ----------

const SPRINGY = { armR: right(4, 5), armL: left(12, 6), legR: [5, 0, -4], legL: [-7, 0, 5], head: looks(-8), body: { turn: 5, tilt: 2 }, chest: { tilt: -4, turn: -5 } };
const ELASTIC = [
  [0.6, 1.5, SPRINGY],
  // an arm has run out of its sleeve; it looks, and reels it in
  [1.3, 0.5, { ...SPRINGY, armR: right(14, 12), stretchR: [-0.2, -0.7, 0.35], head: looks(12) }],
  [0.4, 0.9, { ...SPRINGY, armR: right(20, 16), stretchR: [-0.3, -0.72, 0.5], head: looks(-34, 7, -5), chest: { tilt: -7, turn: -10, lean: 5 } }],
  [0.22, 0.8, { ...SPRINGY, armR: right(62, 14), head: looks(-14), squash: -0.08, chest: { lean: -5, turn: -4 } }],
  // what is over there? Its head goes to see
  [0.6, 0.8, { ...SPRINGY, neck: [0, 0.95, 0.1], head: looks(0), body: {}, chest: { lean: -3 } }],
  [0.4, 0.8, { ...SPRINGY, neck: [0.5, 0.85, 0.45], head: looks(58), body: {}, chest: { lean: 2 } }],
  [0.5, 0.8, { ...SPRINGY, neck: [-0.5, 0.85, 0.45], head: looks(-58), body: {}, chest: { lean: 2 } }],
  [0.24, 0.7, { ...SPRINGY, head: looks(0, 5), squash: -0.14 }],
  // and a good long stretch
  [0.8, 0.9, { armR: right(150, 26), stretchR: [-0.4, 0.8, 0], armL: left(150, 26), stretchL: [0.4, 0.8, 0], legR: [0, 0, -5], legL: [0, 0, 5], head: looks(0, -8), squash: 0.14, body: {}, chest: { lean: -11 } }],
  [0.35, 0.5, { ...SPRINGY, squash: -0.1 }]
];
// how it stands: never quite still, like something on a spring
function elastic(s, seed) {
  const breath = wave(s, 1.9, seed);
  return onTop(actOut(ELASTIC, s + seed * 3), { armR: right(breath * 2), armL: left(-breath * 2), squash: breath * 0.012, chest: { tilt: wave(s, 1.1, seed) * 1.4 } });
}

const still = () => ({});

export const PERSONALITIES = { calm, rickety, afraid, brave, flying, jetpack, sinister, brute, hyper, robot, waddle, wise, rubber, elastic, still };
// the ones that never touch the floor
export const hovers = personality => personality === "flying" || personality === "jetpack";
