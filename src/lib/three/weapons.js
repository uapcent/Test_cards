// How the figures use what they hold. Each item says itself in which way, as `use` in scripts/held-items.yaml.
// Everything here is for a weapon in the right hand: `wield` in poses.js gives it to the left, or
// to both. A hand is tilted, so a blade is upright and a gun level with the arm at -45.
import { actOut, ease, now, onTop, swell, wave } from "./motion.js";
import { hovers, PERSONALITIES } from "./personalities.js";
import { left, right, SIDED, stalk, wield } from "./poses.js";
import { throwOf } from "./throws.js";

// Standing ready: a pose at a moment, like the personalities, and the same for everybody with such a weapon. Those that act have
// a list of [takes, stays, pose], in seconds
const looks = (y, x = 0, z = 0) => [x, y, z];

// En garde: side on with the blade in front, light on its feet
const ON_GUARD = { armR: right(48, 2), armL: left(-22, 30), legR: [20, 0, 0], legL: [-22, 0, 0], head: looks(20), body: { turn: -24 }, chest: { turn: -6, lean: 7, y: -0.02 }, bounces: 1 };
const HIGH = { armR: right(92, 26), armL: left(56, 8), legR: [-16, 0, -4], legL: [18, 0, 4], head: looks(12), body: { turn: 10 }, chest: { turn: -17, lean: -6, tilt: 4 } };
const BLADE = [
  [0.4, 1.7, ON_GUARD],
  // comes closer: the foot in front stamps
  [0.16, 0.9, { ...ON_GUARD, armR: right(38, 0), reachR: 0.8, legR: [34, 0, 0], legL: [-32, 0, 0], body: { turn: -24, z: 0.14 }, chest: { turn: 4, lean: 12, y: -0.03 }, bounces: 0 }],
  [0.35, 0.8, ON_GUARD],
  // the blade up high, and it waits
  [0.45, 1.3, { ...HIGH, bounces: 0 }],
  // down through the air
  [0.18, 0.9, { armR: right(-2, -4), reachR: 0.8, armL: left(-36, 34), legR: [32, 0, 0], legL: [-30, 0, 0], head: looks(10), body: { turn: -14, lean: 4 }, chest: { turn: 17, lean: 14, tilt: -3 }, bounces: 0 }],
  [0.4, 0.8, ON_GUARD],
  // anybody behind?
  [0.2, 0.8, { ...ON_GUARD, armR: right(58, 8), head: looks(84), chest: { turn: 12, lean: 3 } }]
];
function blade(s, seed) {
  const { bounces, ...pose } = actOut(BLADE, s + seed * 2.7);
  const spring = wave(s, 9, seed) * bounces[0];
  const breath = wave(s, 1.9, seed * 1.7);
  return onTop(pose, {
    armR: right(breath * 1.5 - spring * 1.5),
    armL: left(spring * 4, breath * 2),
    body: { y: Math.max(0, spring) * 0.035 },
    chest: { lean: -breath * 1.4 + spring, y: breath * 0.006 }
  });
}

// Behind the gun: the free hand under it, and the waist points it, quickly from one to the other
const AIMS = { armR: right(45), armL: left(40, -30), legR: [-13, 0, -5], legL: [15, 0, 5], head: looks(0), body: { turn: 4 }, chest: { lean: 5 } };
const GUN = [
  [0.3, 1.2, AIMS],
  [0.16, 0.9, { ...AIMS, head: looks(14), body: { turn: 24 }, chest: { turn: 16, lean: 6 } }],
  [0.2, 1, { ...AIMS, head: looks(-14), body: { turn: -20 }, chest: { turn: -16, lean: 6 } }],
  // down on its knees, or as near as it gets
  [0.24, 1.6, { ...AIMS, legR: [-42, 0, -3], legL: [44, 0, 3], head: looks(0), body: { turn: 4 }, chest: { lean: 12, y: -0.04 } }],
  [0.35, 0.4, AIMS],
  // the barrel up beside its head, back to the wall
  [0.35, 0.8, { armR: right(110, 20), armL: left(4, 10), legR: [-4, 0, -2], legL: [5, 0, 2], head: looks(50), body: { turn: -28 }, chest: { lean: -8, turn: -6, y: 0.01 } }],
  [0.22, 0.9, { armR: right(110, 20), armL: left(4, 10), legR: [-4, 0, -2], legL: [5, 0, 2], head: looks(-46), body: { turn: -28 }, chest: { lean: -8, turn: -2, y: 0.01 } }]
];
function gun(s, seed) {
  const breath = wave(s, 1.8, seed * 1.7);
  return onTop(actOut(GUN, s + seed * 2.6), { armR: right(breath * 0.8), armL: left(breath * 0.8), chest: { lean: -breath * 1.2, y: breath * 0.006 } });
}

// A gun that goes through the hand like a sword, so it is held low, with the elbow back. It has more power than whoever holds it
const AT_THE_HIP = { armR: right(-26, 4), armL: left(30, -30), legR: [-14, 0, -7], legL: [15, 0, 7], head: looks(6), body: { turn: -8 }, chest: { lean: 5 } };
const KICKS = { ...AT_THE_HIP, legR: [-24, 0, -8], legL: [24, 0, 8], body: { turn: 0, lean: -3 }, shakes: 1 };
const HIP = [
  [0.4, 1.3, AT_THE_HIP],
  // is it on? Holds it up to see
  [0.45, 1.1, { ...AT_THE_HIP, armR: right(22, 2), armL: left(-6, 12), legR: [-4, 0, -4], legL: [5, 0, 4], head: looks(-30, 6), chest: { lean: -3, turn: 6 } }],
  // it is: it throws them back, and drags them from one side to the other
  [0.12, 0.5, { ...KICKS, head: looks(0, -4), chest: { lean: -13 } }],
  [0.7, 0.2, { ...KICKS, head: looks(16), chest: { lean: -9, turn: 17 } }],
  [0.9, 0.3, { ...KICKS, head: looks(-16), chest: { lean: -9, turn: -17 } }],
  // off, and out of breath
  [0.25, 1.1, { ...AT_THE_HIP, armR: right(-34, 6), armL: left(4, 6), head: looks(0, 7), body: { turn: 0, lean: 3 }, chest: { lean: 14 }, pants: 1 }]
];
function hip(s, seed) {
  const { shakes = [0], pants = [0], ...pose } = actOut(HIP, s + seed * 2.6);
  const breath = wave(s, 1.8, seed * 1.7) + wave(s, 8) * 2 * pants[0];
  const shake = wave(s, 43) * shakes[0];
  return onTop(pose, {
    armR: right(breath + shake * 4),
    armL: left(breath + shake * 4),
    head: looks(0, 0, shake * 1.5),
    chest: { lean: -breath * 1.2, turn: shake * 1.5, y: breath * 0.006 }
  });
}

// An archer goes through all of it: takes an arrow from the back, draws, holds, lets go, and looks where it went
const STALKS = { armR: right(6, 10), armL: left(-6, 6), legR: [-14, 0, -2], legL: [15, 0, 2], head: looks(-14), body: { turn: 16 }, chest: { lean: 9, y: -0.02 } };
const DRAWN = { armR: right(50, 14), reachR: 0.8, armL: left(74, 2), legR: [-18, 0, -3], legL: [18, 0, 3], head: looks(-34), body: { turn: 24 }, chest: { turn: 16, lean: -5 } };
const BOW = [
  [0.5, 1, STALKS],
  [0.3, 0.8, { ...STALKS, head: looks(40), chest: { lean: 9, turn: -6, y: -0.02 } }],
  [0.35, 0.35, { ...STALKS, armR: right(20, 8), armL: left(148, 12), head: looks(-10), chest: { lean: -4, tilt: 5, turn: 6 } }],
  // onto the string
  [0.35, 0.3, { ...STALKS, armR: right(42), armL: left(48, -32), head: looks(-6, 5), chest: { lean: 5, turn: -4 } }],
  [0.8, 1.4, { ...DRAWN, pulls: 1 }],
  // gone: the hand flies back
  [0.09, 0.45, { ...DRAWN, armR: right(46, 14), armL: left(40, 46), chest: { turn: 17, lean: -8 } }],
  // did it hit?
  [0.4, 1.4, { ...STALKS, armR: right(-8, 12), armL: left(122, -4), head: looks(-18), body: { turn: 10 }, chest: { lean: 13, turn: 5 } }]
];
function bow(s, seed) {
  const { pulls = [0], ...pose } = actOut(BOW, s + seed * 2.5);
  const breath = wave(s, 1.7, seed * 1.7);
  const shake = wave(s, 31) * pulls[0];
  return onTop(pose, {
    armR: right(breath + shake * 0.7),
    armL: left(breath + shake * 1.8),
    chest: { lean: -breath * 1.2, turn: shake * 0.5, y: breath * 0.006 }
  });
}

// A sentry: the pole on the floor beside it, straight up. The hand turns against the body, so that it stays upright
const PLANTED = { armR: right(45, 2), armL: left(2, 5), legR: [0, 0, -2], legL: [0, 0, 2], head: looks(0), body: {}, chest: { lean: -4 } };
const POLEARM = [
  [0.5, 1.7, PLANTED],
  // to attention: only the head moves
  [0.4, 1, { ...PLANTED, head: looks(56) }],
  [0.5, 1, { ...PLANTED, head: looks(-50) }],
  // tired: it leans on the pole
  [0.8, 2, { ...PLANTED, armR: right(56, 10), handR: [0, 0, 16], armL: left(-10, 20), legR: [-6, 0, 0], legL: [8, 0, 8], head: looks(-10, 5, 6), body: { tilt: 7, turn: 5 }, chest: { tilt: 8, lean: 6 } }],
  // woken: up it goes and down on the floor
  [0.22, 0.12, { ...PLANTED, armR: right(66, 2), armL: left(-24, 26), chest: { lean: -8, y: 0.02 } }],
  [0.12, 0.7, { ...PLANTED, armR: right(42, 2), armL: left(16, 30), legR: [0, 0, -8], legL: [0, 0, 8], chest: { lean: 7, y: -0.03 } }],
  // who goes there? The point comes down, level
  [0.32, 1.7, { armR: right(-38, 6), armL: left(42, -10), legR: [-30, 0, 0], legL: [32, 0, 0], head: looks(16), body: { turn: -20 }, chest: { lean: 9, turn: -8, y: -0.03 } }],
  [0.5, 0.3, PLANTED]
];
function polearm(s, seed) {
  const breath = wave(s, 1.5, seed * 1.7);
  return onTop(actOut(POLEARM, s + seed * 3.1), { armL: left(0, breath * 1.5), chest: { lean: -breath * 1.4, y: breath * 0.007 } });
}

// A blade at each end: low and wide behind it, like an animal about to jump. It whirls, and so does its owner
const ACROSS = { armR: right(62), handR: [0, 0, 50], armL: left(-30, 36), legR: [26, 0, -5], legL: [-28, 0, 5], head: looks(14, 4), body: { turn: -16 }, chest: { turn: -6, lean: 13, y: -0.04 } };
const OUTSTRETCHED = { ...ACROSS, armR: right(84), armL: left(-34, 44), legR: [10, 0, -5], legL: [-12, 0, 5], head: looks(0), body: { turn: 0 }, chest: { turn: 10, lean: -3 } };
const DOUBLE = [
  [0.45, 1.5, ACROSS],
  // the other foot in front
  [0.35, 1.1, { ...ACROSS, armL: left(-10, 44), legR: [-26, 0, -5], legL: [26, 0, 5], head: looks(-14, 4), body: { turn: 14 }, chest: { turn: 6, lean: 13, y: -0.04 } }],
  [0.35, 1.5, OUTSTRETCHED],
  [0.35, 0.8, ACROSS],
  // right round, and stops dead
  [0.2, 0.75, { ...OUTSTRETCHED, armR: right(70, 20), legR: [6, 0, -3], legL: [-6, 0, 3] }],
  [0.15, 1.1, { ...ACROSS, chest: { turn: -10, lean: 14, y: -0.05 } }],
  // tall and still, with one blade up and one down: well?
  [0.5, 1.6, { armR: right(45, 6), handR: [0, 0, 0], armL: left(-6, 10), legR: [0, 0, -3], legL: [0, 0, 3], head: looks(-12, -5), body: { turn: 8 }, chest: { lean: -7, turn: -6 } }]
];
const lasting = keys => keys.reduce((sum, [takes, stays]) => sum + takes + stays, 0);
// when each begins: just after the arm is out
const WHIRLS = { first: lasting(DOUBLE.slice(0, 2)) + 0.2, every: lasting(DOUBLE), lasts: 1.6 };
const TURNS_ROUND = { first: lasting(DOUBLE.slice(0, 4)) + 0.1, every: lasting(DOUBLE), lasts: 0.8 };
function double(s, seed) {
  const t = s + seed * 2.4;
  const whirl = now(t, WHIRLS);
  const round = now(t, TURNS_ROUND);
  const breath = wave(s, 1.7, seed * 1.7);
  return onTop(actOut(DOUBLE, t), {
    armR: right(breath * 2),
    armL: left(breath * 3),
    handR: [0, 0, whirl === null ? 0 : ease(whirl) * 1080],
    body: { turn: round === null ? 0 : ease(round) * 360 },
    chest: { lean: -breath * 1.4, y: breath * 0.006 }
  });
}

// Over the shoulder, and it weighs: the hip goes out under it, and everything is slow until it falls
const SHOULDERED = { armR: right(98), armL: left(-12, 28), legR: [6, 0, -7], legL: [-7, 0, 7], head: looks(8), body: { turn: -6, tilt: 4 }, chest: { lean: 3, tilt: -7, turn: -4 } };
const HEAVY = [
  [0.6, 1.8, SHOULDERED],
  // the other leg, for a change
  [0.7, 1.4, { ...SHOULDERED, armL: left(10, 34), head: looks(-20), body: { turn: 6, tilt: -4 }, chest: { lean: 5, tilt: 7, turn: -6 } }],
  // heaves it up, and it wants to go on over
  [0.5, 0.15, { ...SHOULDERED, armR: right(62, 4), armL: left(46, 16), legR: [-6, 0, -7], legL: [8, 0, 7], head: looks(0, -5), body: { lean: 2 }, chest: { lean: 9 } }],
  [0.45, 0.5, { ...SHOULDERED, armR: right(112, 8), armL: left(78, 40), legR: [-26, 0, -6], legL: [8, 0, 6], head: looks(-6, -7), body: { lean: -9 }, chest: { lean: -12 }, sways: 1 }],
  // back on the shoulder, and the knees give way
  [0.2, 0.7, { ...SHOULDERED, armR: right(100), armL: left(16, 40), legR: [20, 0, -8], legL: [-20, 0, 8], head: looks(0, 6), body: { lean: 3 }, chest: { lean: 13, y: -0.05 } }],
  // wipes its forehead
  [0.5, 1.5, { ...SHOULDERED, armL: left(128, -2), head: looks(-10, 3), chest: { lean: -4, tilt: -6, turn: 5 }, wipes: 1 }]
];
function heavy(s, seed) {
  const { sways = [0], wipes = [0], ...pose } = actOut(HEAVY, s + seed * 2.8);
  const breath = wave(s, 1.5, seed * 1.7);
  return onTop(pose, {
    armR: right(breath * 1.5),
    armL: left(breath * 2 + wave(s, 15) * 22 * sways[0], wave(s, 6) * 12 * wipes[0]),
    body: { tilt: wave(s, 9) * 3 * sways[0] },
    chest: { lean: -breath * 2, y: breath * 0.01 }
  });
}

// Like a conductor: nothing of it is ever still, and both hands go round in the air. Then it gathers, and it breaks loose
const CONDUCTS = { armR: right(66, 12), armL: left(48, 26), legR: [-7, 0, -2], legL: [8, 0, 2], head: looks(0), body: { turn: 4 }, chest: { lean: 2 }, circles: 1 };
const MAGIC = [
  [0.9, 1.8, CONDUCTS],
  [0.9, 1.1, { ...CONDUCTS, head: looks(24), body: { turn: 16 }, chest: { turn: 12, tilt: -5 } }],
  [1, 1.1, { ...CONDUCTS, head: looks(-24), body: { turn: -14 }, chest: { turn: -12, tilt: 5 } }],
  // draws it together, low
  [0.8, 0.5, { armR: right(24, -14), armL: left(18, -20), legR: [16, 0, -5], legL: [-17, 0, 5], head: looks(0, 7), body: {}, chest: { lean: 14, y: -0.05 }, trembles: 1 }],
  // and up
  [0.2, 1.5, { armR: right(142, 20), armL: left(128, 44), legR: [-8, 0, -6], legL: [9, 0, 6], head: looks(0, -8), body: { lean: -3 }, chest: { lean: -11, y: 0.02 }, trembles: 1 }],
  // at you
  [0.3, 0.9, { armR: right(30, 0), reachR: 1, armL: left(-28, 40), legR: [-26, 0, 0], legL: [26, 0, 0], head: looks(-6), body: { turn: 10 }, chest: { lean: 9, turn: 14 } }]
];
function magic(s, seed) {
  const { circles = [0], trembles = [0], ...pose } = actOut(MAGIC, s + seed * 2.7);
  const phase = seed * 1.7;
  const shake = wave(s, 33) * trembles[0];
  return onTop(pose, {
    armR: right(wave(s, 2.6, phase) * 17 * circles[0] + shake * 1.5, wave(s, 2.6, phase + 1.57) * 13 * circles[0]),
    armL: left(-wave(s, 2.6, phase) * 17 * circles[0] - shake * 1.5, wave(s, 2.6, phase + 1.57) * 13 * circles[0]),
    chest: { lean: wave(s, 1.3, phase) * 2, turn: wave(s, 1.3, phase + 0.8) * 4 * circles[0], y: wave(s, 1.3, phase) * 0.008 }
  });
}

// About to throw it: the arm cocked, and the other hand on whoever will get it. But it only pretends
const COCKED = { armR: right(114, 26), armL: left(56, 8), legR: [20, 0, -2], legL: [-24, 0, 2], head: looks(16), body: { turn: -20 }, chest: { turn: -15, lean: -7 } };
const PLAYS = { armR: right(54, 6), armL: left(-6, 14), legR: [6, 0, -4], legL: [-7, 0, 4], head: looks(-14, 4), body: { turn: -6, tilt: 2 }, chest: { lean: 2, tilt: -4 } };
const THROWING = [
  // turns it round in its hand, without a care
  [0.45, 2.1, PLAYS],
  // you there
  [0.3, 1.1, COCKED],
  // no
  [0.13, 0.35, { ...COCKED, armR: right(72, 4), armL: left(-14, 24), legR: [-10, 0, -2], legL: [10, 0, 2], head: looks(0), body: { turn: 4 }, chest: { turn: 13, lean: 10 } }],
  [0.3, 0.7, { ...COCKED, head: looks(-14), body: { turn: 14 } }],
  // nor you. What, me? It is behind its back
  [0.4, 1.7, { armR: right(-34, 2), armL: left(20, 44), legR: 0, legL: 0, head: looks(30, -4, 6), body: {}, chest: { lean: -6, tilt: 4 } }]
];
const TWIRLS = { first: 0.5, every: lasting(THROWING), lasts: 1.7 };
function throwing(s, seed) {
  const t = s + seed * 1.6;
  const spin = now(t, TWIRLS);
  const toss = spin === null ? 0 : Math.abs(Math.sin(spin * Math.PI * 3)) * swell(spin, 0.15);
  const breath = wave(s, 2.2, seed * 1.7);
  return onTop(actOut(THROWING, t), {
    armR: right(breath + toss * 13),
    handR: [0, 0, spin === null ? 0 : ease(spin) * 1080],
    armL: left(breath * 1.5),
    chest: { lean: -breath * 1.3, y: breath * 0.006 }
  });
}

// Behind it, as small as it gets, and out from behind it on one side and the other
const BEHIND = { armR: right(66, -18), armL: left(-14, 14), legR: [-20, 0, -3], legL: [22, 0, 3], head: looks(0, 6), body: { turn: 14 }, chest: { lean: 14, turn: 8, y: -0.05 } };
const SHIELD = [
  [0.35, 1.2, BEHIND],
  [0.22, 0.8, { ...BEHIND, head: looks(26, 0, -4), body: { turn: 14, tilt: -6 }, chest: { lean: 9, turn: 6, tilt: -8 } }],
  [0.2, 0.5, BEHIND],
  [0.22, 0.8, { ...BEHIND, head: looks(-30, 0, 4), body: { turn: 14, tilt: 6 }, chest: { lean: 9, turn: 2, tilt: 8 } }],
  // nobody dares: knocks on it
  [0.35, 1.3, { armR: right(46, -22), armL: left(36, -32), legR: [-6, 0, -8], legL: [6, 0, 8], head: looks(0, -4), body: { turn: 4 }, chest: { lean: -3 }, knocks: 1 }],
  // and shows itself, all of it
  [0.4, 1.4, { armR: right(4, 40), armL: left(4, 40), legR: [0, 0, -8], legL: [0, 0, 8], head: looks(10, -6), body: { turn: 0 }, chest: { lean: -10, y: 0.02 } }],
  // something moved
  [0.14, 0.9, { ...BEHIND, armR: right(80, -18), chest: { lean: 14, turn: 8, y: -0.06 } }]
];
function shield(s, seed) {
  const { knocks = [0], ...pose } = actOut(SHIELD, s + seed * 2.6);
  const breath = wave(s, 1.7, seed * 1.7);
  // away from it slowly, and back at once
  const knock = Math.abs(wave(s, 7)) * knocks[0];
  return onTop(pose, {
    armR: right(breath - knock * 3),
    armL: left(breath + knock * 24, knock * 10),
    chest: { lean: -breath * 1.3 - knock * 2, y: breath * 0.006 }
  });
}

// General Grievous, with a lightsaber in each of four hands: bowed, prowling from one leg to the other. He rears up with the outer
// blades going round, and then he has to cough, as he does in the film. His feet only stay on the floor if everything of him moves
// as one, so this is a list of numbers, and `stalk` makes a pose of them:
//   first, second   how far each pair of arms is raised, and `blades`, `others` how far those are turned in the hands
//   apart           how much further the right ones are than the left ones
const PROWLS = { lean: 17, right: 26, left: -20, turn: 14, first: -58, second: 10, blades: 12, others: -48, apart: 10, nod: -14, look: 18, tip: 5, coughs: 0 };
const GENERAL = [
  [0.9, 0.7, PROWLS],
  [0.9, 0.7, { ...PROWLS, right: -20, left: 26, turn: -14, apart: -10, look: -18, tip: -5 }],
  [0.8, 0.5, { ...PROWLS, lean: 21 }],
  // low, with all of them back
  [0.6, 0.35, { ...PROWLS, lean: 30, right: 26, left: -26, turn: 0, first: -26, second: 52, blades: 0, others: 0, apart: 0, nod: -26, look: 0, tip: 0 }],
  // and up, over everybody
  [0.32, 2.1, { ...PROWLS, lean: -9, right: -8, left: 14, turn: 0, first: -112, second: 6, blades: 25, others: 0, apart: 0, nod: -18, look: 0, tip: 0 }],
  [0.45, 0.25, { ...PROWLS, lean: 6, right: 12, left: -12, turn: 0, apart: 0, look: 0, tip: 0 }],
  // it was too much for his lungs
  [0.3, 2, { ...PROWLS, lean: 28, right: 20, left: -16, turn: 8, first: -28, second: 34, blades: 40, others: 0, apart: 0, nod: 16, look: 12, tip: 0, coughs: 1 }],
  // nobody saw that, he hopes
  [0.5, 1, { ...PROWLS, lean: 2, right: 6, left: -8, turn: 0, first: -52, second: 22, apart: 0, nod: -16, look: 38, tip: 0 }],
  [0.4, 0.8, { ...PROWLS, lean: 2, right: 6, left: -8, turn: 0, first: -52, second: 22, apart: 0, nod: -16, look: -38, tip: 0 }]
];
const REARED = { first: lasting(GENERAL.slice(0, 4)) + 0.15 - GENERAL[0][0], every: lasting(GENERAL), lasts: 1.9 };
// Where the numbers of a list are at a moment: they go from one to the next, all at once
function between(keys, s) {
  let left = (s + keys[0][0]) % lasting(keys);
  for (let at = 0; at < keys.length; at++) {
    const [takes, stays, to] = keys[at];
    if (left < takes + stays) {
      const [, , from] = keys.at(at - 1);
      const t = ease(Math.min(1, left / takes));
      return Object.fromEntries(Object.keys(to).map(name => [name, from[name] + (to[name] - from[name]) * t]));
    }
    left -= takes + stays;
  }
  return keys[0][2];
}
function general(s, seed) {
  const t = s + seed * 1.9;
  const at = between(GENERAL, t);
  const breath = wave(s, 1.7, seed * 1.7);
  // each a jerk that dies away
  const jerk = Math.max(0, wave(s, 9)) ** 3 * at.coughs;
  const spin = now(t, REARED);
  // from -180 to 180, so that a move that comes in between does not wind them back
  const round = spin === null ? 0 : ((ease(spin) * 1440 + 180) % 360) - 180;
  const first = at.first + breath * 3;
  const second = at.second - breath * 4;
  return {
    // one hand at his mouth
    armR: first - at.apart - at.coughs * 70 - jerk * 7,
    armL: first + at.apart,
    armR2: second + at.apart,
    armL2: second - at.apart,
    handR: [0, 0, at.blades],
    handL: [0, 0, -at.blades * (1 - at.coughs)],
    handR2: [0, 0, at.others - round],
    handL2: [0, 0, -at.others + round],
    head: [at.nod + jerk * 14, at.look, at.tip],
    ...stalk(at.lean + breath * 1.5 + jerk * 8, at.right, at.left, { turn: at.turn })
  };
}

// What each does, by the names of the moves in poses.js. With `far` it does not go up to the other
export const STYLES = {
  blade: { stand: blade, attack: ["slash", "stab", "kick"], guard: "parry", cheer: "raise" },
  gun: { stand: gun, attack: ["shoot"], guard: "guard", cheer: "salute", far: true },
  hip: { stand: hip, attack: ["shootLow"], guard: "guard", cheer: "raise", far: true },
  bow: { stand: bow, attack: ["loose"], guard: "guard", cheer: "raise", far: true },
  polearm: { stand: polearm, attack: ["stab", "slash"], guard: "parry", cheer: "hoist" },
  double: { stand: double, attack: ["whirl", "sweep"], guard: "whirlGuard", cheer: "flourish" },
  heavy: { stand: heavy, attack: ["smash", "slash"], guard: "parry", cheer: "raise" },
  magic: { stand: magic, attack: ["cast"], guard: "guard", cheer: "cheer", far: true },
  throw: { stand: throwing, attack: ["throw"], guard: "guard", cheer: "cheer", far: true },
  shield: { stand: shield, attack: ["bash", "kick"], guard: "cover", cheer: "cheer" }
};

// and somebody with four arms and a blade in each. No item is used like this by itself
const OF_FOUR = { stand: general, attack: ["buzzsaw", "crosscut", "pounce"], guard: "cage", cheer: "gloat" };

// How the things in its hands are used together, or null without a weapon. It gets the `use` of each, { right, left }, and
// whether it has a second pair of hands:
//   style   one of STYLES, or "four-blade"
//   hand    "right", "left", or "both" with one in each
//   shield  whether the other hand has a shield
export function weaponOf({ right, left }, four = false) {
  const [r, l] = [right, left].map(use => (STYLES[use] ? use : null));
  if (!r && !l) return null;
  if (r === l) return { style: four && r === "blade" ? "four-blade" : r, hand: "both", shield: false };
  // with two different ones it fights with the right, unless that is only a shield
  const hand = !r || (r === "shield" && l) ? "left" : "right";
  return { style: hand === "right" ? r : l, hand, shield: (hand === "right" ? l : r) === "shield" };
}

const BARE = { attack: ["chop", "kick"], guard: "guard", cheer: "cheer" };
// with empty hands, and arms and legs that get as long as they have to
const RUBBER = { attack: ["farPunch", "farKick"], guard: "stepOver", cheer: "springs", far: true };

// Who stretches fights like that with empty hands, first with one and then with the other
const STRETCHY = { attack: ["snap", "whip"], guard: "splat", cheer: "sway", far: true };
const withBoth = attack => [...attack, ...attack.filter(move => SIDED.includes(move)).map(move => `${move}Left`)];
const stretches = ({ stretchy }) => ({ ...STRETCHY, attack: withBoth(stretchy.attack ?? STRETCHY.attack) });

const bareOf = figure => (figure.stretchy ? stretches(figure) : figure.personality === "rubber" ? RUBBER : BARE);
const styleOf = figure => (figure.weapon?.style === "four-blade" ? OF_FOUR : (STYLES[figure.weapon?.style] ?? bareOf(figure)));
// how somebody throws depends on what it is
export function attacksOf(figure) {
  const { style, hand } = figure.weapon ?? {};
  const thrown = style === "throw" && figure.throwables?.find(({ side }) => hand === "both" || hand === side);
  return thrown ? [throwOf(thrown.name)] : styleOf(figure).attack;
}
export const guardOf = figure => styleOf(figure).guard;
export const cheerOf = figure => styleOf(figure).cheer;
// what a blow does to it, and how it comes down onto the board, whatever it holds
export const hitOf = figure => (figure.stretchy ? "boggle" : "hit");
export const landingOf = figure => (figure.stretchy ? "arrive" : "land");
export const fightsFromAfar = figure => !!styleOf(figure).far;

export const standWith = weapon => (weapon.style === "four-blade" ? OF_FOUR.stand : (s, seed) => wield(STYLES[weapon.style].stand(s, seed), weapon));

// Whether somebody with a weapon stands ready with it ("weapon") or in their own way ("personality"),
// unless data/held-items.yaml says so: the flying ones keep flying. How they fight does not depend on it
export const idleBy = personality => (hovers(personality) ? "personality" : "weapon");

// How a figure stands when nothing is happening
export function idleOf({ weapon, idle, personality }) {
  return weapon && idle === "weapon" ? standWith(weapon) : (PERSONALITIES[personality] ?? PERSONALITIES.calm);
}
