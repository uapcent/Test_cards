// A first draft for a later batch (see AnimationsPage.jsx). Nothing uses it; it goes when its animations are done.
// How the figures use what they hold. Each item says itself in which way, as `use` in scripts/held-items.yaml.
// Everything here is for a weapon in the right hand: `wield` in poses.js gives it to the left, or
// to both. A hand is tilted, so a blade is upright and a gun level with the arm at -45.
import { actOut, ease, now, onTop, swell, wave } from "../../../../lib/three/motion.js";
import { hovers, PERSONALITIES } from "../../../../lib/three/personalities.js";
import { left, right, stalk, wield } from "../../../../lib/three/poses.js";

// Standing ready: a pose at a moment, like the personalities. Each acts out its list of [takes, stays, pose], in seconds, and
// `alive` puts breath on top, and the spring in the knees of somebody who may have to jump aside
const looks = y => [0, y, 0];
function alive(s, seed, { breath = 1, bounce = 0 } = {}) {
  const air = wave(s, 1.9, seed * 1.7) * breath;
  const spring = wave(s, 4.6, seed) * bounce;
  return {
    armR: right(air * 2 - spring * 2),
    armL: left(-air * 2 + spring * 3, air * 3),
    legR: spring * 3,
    legL: -spring * 3,
    chest: { lean: -air * 1.4 + spring * 1.5, y: air * 0.008 - Math.abs(spring) * 0.012 }
  };
}

const ON_GUARD = { armR: right(48, 4), armL: left(22, 30), legR: 16, legL: -18, head: looks(12), body: { turn: -12 }, chest: { turn: -8, lean: 6 } };
const BLADE = [
  [0.45, 2, ON_GUARD],
  // the other foot in front
  [0.35, 1.5, { ...ON_GUARD, armR: right(62, 12), armL: left(6, 24), legR: -14, legL: 16, head: looks(-8), body: { turn: 8 }, chest: { turn: 8, lean: 5, tilt: -3 } }],
  // tries its weight: back, down, and up again
  [0.4, 0.1, { ...ON_GUARD, armR: right(132, 24), armL: left(40, 14), legR: -4, legL: 6, body: { turn: 4 }, chest: { turn: -16, lean: -8, tilt: 4 } }],
  [0.24, 0.55, { ...ON_GUARD, armR: right(20, -10), reachR: 0.7, armL: left(-26, 36), legR: 24, legL: -24, body: { turn: -12, lean: 3 }, chest: { turn: 14, lean: 12 } }],
  [0.45, 1.7, ON_GUARD],
  [0.3, 1, { ...ON_GUARD, head: looks(44), armR: right(56, 8), chest: { turn: 8, lean: 3 } }]
];
const blade = (s, seed) => onTop(actOut(BLADE, s + seed * 2.7), alive(s, seed, { bounce: 0.8 }));

// The arm does not leave the line of the gun: the waist points it
const AIMS = { armR: right(45), armL: left(16, 16), legR: [-12, 0, -4], legL: [13, 0, 4], head: looks(0), body: {}, chest: { lean: 3 } };
const GUN = [
  [0.35, 1.7, AIMS],
  // at one side, and the other
  [0.22, 1.1, { ...AIMS, head: looks(16), body: { turn: 14 }, chest: { turn: 15, lean: 4 } }],
  [0.26, 1.2, { ...AIMS, head: looks(-16), armL: left(-8, 26), body: { turn: -14 }, chest: { turn: -15, lean: 4 } }],
  [0.4, 0.7, AIMS],
  // nobody there: lowers it, and looks around
  [0.5, 0.8, { ...AIMS, armR: right(8, 8), armL: left(4, 8), legR: [-5, 0, -3], legL: [6, 0, 3], head: looks(36), body: { tilt: 1.5 }, chest: { lean: -3, tilt: -4, turn: 6 } }],
  [0.35, 1, { ...AIMS, armR: right(10, 8), armL: left(10, 8), legR: [-5, 0, -3], legL: [6, 0, 3], head: looks(-44), body: { tilt: 1.5 }, chest: { lean: -3, tilt: -4, turn: -8 } }]
];
const gun = (s, seed) => onTop(actOut(GUN, s + seed * 2.6), alive(s, seed));

// a gun that goes through the hand like a sword: low at the side, pointing up a little
const LOW = { armR: right(-18, 4), armL: left(16, 22), legR: [11, 0, -4], legL: [-12, 0, 4], head: looks(0), body: { turn: 4 }, chest: { lean: 4 } };
const HIP = [
  [0.4, 1.9, LOW],
  [0.28, 1.1, { ...LOW, head: looks(20), armL: left(26, 10), body: { turn: 14 }, chest: { turn: 14, lean: 6 } }],
  [0.32, 1.2, { ...LOW, head: looks(-22), body: { turn: -10 }, chest: { turn: -15, lean: 6 } }],
  // raises it to look it over
  [0.5, 1.6, { ...LOW, armR: right(14, 4), armL: left(40, -16), head: [4, -14, 0], body: { tilt: 1.5 }, chest: { lean: -4, turn: 8, tilt: -4 } }],
  [0.3, 0.8, { ...LOW, head: looks(30), chest: { lean: -2 } }]
];
const hip = (s, seed) => onTop(actOut(HIP, s + seed * 2.6), alive(s, seed));

const NOCKED = { armR: right(38, 4), armL: left(10, 10), legR: [-13, 0, -3], legL: [13, 0, 3], head: looks(-10), body: { turn: 2 }, chest: { lean: 5 } };
const BOW = [
  [0.45, 1.6, NOCKED],
  [0.3, 0.9, { ...NOCKED, head: looks(34), chest: { lean: 6, turn: 9 } }],
  // draws, holds it until the arm shakes, and lets it go slack again
  [0.6, 1.9, { ...NOCKED, armR: right(46), armL: left(48, -28), head: looks(0), body: { turn: 8, lean: -2 }, chest: { turn: 10, lean: -6 }, pulls: 1 }],
  [0.55, 1.1, NOCKED],
  [0.35, 1, { ...NOCKED, head: looks(-38), chest: { lean: 4, turn: -9 } }]
];
function bow(s, seed) {
  const { pulls = [0], ...pose } = actOut(BOW, s + seed * 2.5);
  const shakes = wave(s, 31) * pulls[0];
  return onTop(onTop(pose, alive(s, seed)), { armR: right(shakes * 0.7), armL: left(shakes * 1.6), chest: { turn: shakes * 0.5 } });
}

// it stands upright beside them, so that arm hardly moves
const PLANTED = { armR: right(45, 2), armL: left(-6, 16), legR: [5, 0, -2], legL: [-6, 0, 4], head: looks(0), body: { turn: 3, tilt: 1 }, chest: { tilt: -2, turn: -4 } };
const POLEARM = [
  [0.7, 2.1, PLANTED],
  [0.45, 1.3, { ...PLANTED, head: looks(46), armL: left(-12, 22), chest: { turn: 9, tilt: -1 } }],
  [0.55, 1.2, { ...PLANTED, head: looks(-34), armL: left(8, 12), chest: { turn: -7, tilt: -2 } }],
  // lifts it, and brings it down on the floor
  [0.35, 0.12, { ...PLANTED, armR: right(62, 4), armL: left(-16, 28), legR: 0, legL: 0, chest: { lean: -7 } }],
  [0.13, 1.4, { ...PLANTED, armR: right(43, 2), armL: left(14, 30), legR: [8, 0, -2], legL: [-8, 0, 4], chest: { lean: 7, y: -0.03 } }],
  [0.6, 1.3, { ...PLANTED, armL: left(-14, 34), chest: { lean: -5, tilt: -3 } }]
];
const polearm = (s, seed) => onTop(actOut(POLEARM, s + seed * 3.1), { armL: left(0, wave(s, 1.5, seed) * 3), chest: { lean: -wave(s, 1.5, seed) * 1.5, y: wave(s, 1.5, seed) * 0.008 } });

// a blade at each end: across the body, and spun once in a while
const ACROSS = { armR: right(62), armL: left(-6, 30), legR: 18, legL: -20, head: looks(8), body: { turn: -12 }, chest: { turn: -8, lean: 8 } };
const DOUBLE = [
  [0.45, 2.2, ACROSS],
  [0.35, 1.7, { ...ACROSS, armR: right(84), armL: left(-26, 40), legR: 10, legL: -12, body: { turn: 0 }, chest: { turn: 12, lean: -4 } }],
  [0.4, 1.5, { ...ACROSS, legR: -16, legL: 18, armL: left(28, 24), head: looks(-12), body: { turn: 10 }, chest: { turn: 8, lean: 8 } }],
  [0.3, 1.2, { ...ACROSS, head: looks(36) }]
];
function double(s, seed) {
  // it goes round while the arm is stretched out, in the second pose
  const t = s + seed * 2.4;
  const spin = now(t, { first: 2.35, every: DOUBLE.reduce((sum, [takes, stays]) => sum + takes + stays, 0), lasts: 1.6 });
  return onTop(onTop(actOut(DOUBLE, t), alive(s, seed, { bounce: 0.8 })), { handR: [0, 0, 50 + (spin === null ? 0 : ease(spin) * 720)] });
}

const SHOULDERED = { armR: right(98), armL: left(-8, 26), legR: [12, 0, -5], legL: [-12, 0, 5], head: looks(0), body: { turn: -4, tilt: 2 }, chest: { lean: 2, tilt: -4, turn: -4 } };
const HEAVY = [
  [0.6, 1.7, SHOULDERED],
  [0.4, 1.2, { ...SHOULDERED, head: looks(34), chest: { lean: 2, tilt: -4, turn: 8 } }],
  // the weight goes to the other leg
  [0.55, 1.4, { ...SHOULDERED, armL: left(12, 34), head: looks(-22), body: { turn: 4, tilt: -3 }, chest: { lean: 5, tilt: 5, turn: -8 } }],
  // up from the shoulder, and it falls back on it: the knees give way
  [0.35, 0.05, { ...SHOULDERED, armR: right(74), armL: left(-20, 36), legR: 0, legL: 0, chest: { lean: -8 } }],
  [0.18, 1.2, { ...SHOULDERED, armR: right(100), armL: left(10, 36), legR: [16, 0, -5], legL: [-16, 0, 5], chest: { lean: 10, y: -0.05 } }]
];
const heavy = (s, seed) => onTop(actOut(HEAVY, s + seed * 2.8), alive(s, seed, { breath: 1.4 }));

const HOLDS_UP = { armR: right(70, 6), armL: left(26, 32), legR: -8, legL: 10, head: looks(6), body: { turn: 4 }, chest: { lean: 3, turn: -4 } };
const MAGIC = [
  [0.9, 1.5, HOLDS_UP],
  // draws a shape in the air
  [0.7, 0.1, { ...HOLDS_UP, armR: right(108, 26), armL: left(44, 36), head: looks(-12), chest: { lean: -6, turn: -13, tilt: 3 } }],
  [0.6, 0.1, { ...HOLDS_UP, armR: right(116, -14), armL: left(34, 40), head: looks(10), chest: { lean: -3, turn: 6 } }],
  [0.6, 1.3, { ...HOLDS_UP, armR: right(66, -8), reachR: 0.6, armL: left(-14, 40), legR: 14, legL: -14, body: { turn: -4 }, chest: { lean: 10, turn: 14 } }],
  [0.8, 1.2, { ...HOLDS_UP, head: looks(32), chest: { lean: 2, turn: 6 } }]
];
function magic(s, seed) {
  const float = wave(s, 1.6, seed * 1.7);
  return onTop(actOut(MAGIC, s + seed * 2.7), {
    armR: right(-float * 7, wave(s, 1.6, seed * 1.7 + 1.6) * 6),
    armL: left(float * 7, -float * 5),
    chest: { lean: -float * 2.2, turn: wave(s, 0.8, seed) * 4, y: float * 0.008 }
  });
}

const WEIGHS = { armR: right(60, 6), armL: left(4, 24), legR: 16, legL: -18, head: looks(10), body: { turn: -10 }, chest: { turn: -8, lean: 7 } };
const THROWING = [
  [0.4, 2.6, WEIGHS],
  // takes aim, twice, without letting go
  [0.35, 0.2, { ...WEIGHS, armR: right(128, 22), armL: left(62, 6), legR: -6, legL: 8, head: looks(16), body: { turn: 2 }, chest: { turn: -15, lean: -7 } }],
  [0.22, 0.2, { ...WEIGHS, armR: right(86, 6), armL: left(26, 18), chest: { turn: 4, lean: 5 } }],
  [0.28, 0.2, { ...WEIGHS, armR: right(128, 22), armL: left(62, 6), legR: -6, legL: 8, head: looks(16), body: { turn: 2 }, chest: { turn: -15, lean: -7 } }],
  [0.45, 1.6, { ...WEIGHS, legR: -12, legL: 14, body: { turn: 6 }, chest: { turn: 6, lean: 5 } }]
];
function throwing(s, seed) {
  const spin = now(s + seed * 1.6, { first: 0.9, every: 6.5, lasts: 1.2 });
  return onTop(onTop(actOut(THROWING, s + seed * 1.6), alive(s, seed, { bounce: 1 })), { handR: [0, 0, spin === null ? 0 : (1 - (1 - spin) ** 3) * 720] });
}

const BEHIND = { armR: right(64, -10), armL: left(-10, 22), legR: -16, legL: 18, head: looks(6), body: { turn: 8 }, chest: { lean: 8, turn: 4, y: -0.03 } };
const SHIELD = [
  [0.45, 2, BEHIND],
  // up, and looks past it
  [0.25, 0.9, { ...BEHIND, armR: right(88, -16), head: looks(30), chest: { lean: 12, turn: 2, y: -0.05 } }],
  [0.3, 0.9, { ...BEHIND, armR: right(88, -16), head: looks(-30), chest: { lean: 12, turn: 8, y: -0.05 } }],
  [0.45, 1.8, { ...BEHIND, armR: right(48, 10), armL: left(10, 28), legR: 12, legL: -12, head: looks(-6), body: { turn: -4 }, chest: { lean: -4, turn: -8 } }]
];
const shield = (s, seed) => onTop(actOut(SHIELD, s + seed * 2.6), alive(s, seed, { bounce: 0.6 }));

// General Grievous, with a lightsaber in each of four hands: bowed, prowling from one leg to the other. He lets the outer
// blades go round, and now and then he has to cough, as he does in the film
function general(s, seed) {
  const t = s + seed * 1.9;
  const breath = wave(s, 1.7, seed * 1.7);
  const prowl = wave(s, 0.8, seed * 2);
  const spin = now(t, { first: 2.5, every: 8, lasts: 2 });
  const whirling = swell(spin, 0.2);
  const cough = now(t, { first: 7, every: 16, lasts: 2.4 });
  const bent = swell(cough, 0.18);
  // three of them, each a jerk that dies away
  const jerk = cough === null ? 0 : Math.max(0, Math.sin(cough * Math.PI * 6)) ** 3 * bent;
  // from -180 to 180, so that a move that comes in between does not wind them back
  const round = spin === null ? 0 : ((ease(spin) * 1080 + 180) % 360) - 180;
  const lean = 12 + breath * 1.5 + bent * 14 + jerk * 7;
  const first = -62 + breath * 3 + bent * 34;
  const second = 4 - breath * 4 + whirling * 6 + bent * 30;
  return {
    armR: first - prowl * 5 - bent * 70 - jerk * 6,
    armL: first + prowl * 5,
    armR2: second + prowl * 7,
    armL2: second - prowl * 7,
    handR: [0, 0, 12 + bent * 50],
    handL: [0, 0, -12],
    handR2: [0, 0, -48 * (1 - bent) - round],
    handL2: [0, 0, 48 * (1 - bent) + round],
    head: [-14 + bent * 30 + jerk * 12, prowl * 16 * (1 - bent), wave(s, 0.5, seed * 3) ** 3 * 10 * (1 - bent)],
    ...stalk(lean, 14 + prowl * 2, -14 + prowl * 2, { turn: prowl * 7 })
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

const styleOf = figure => (figure.weapon?.style === "four-blade" ? OF_FOUR : (STYLES[figure.weapon?.style] ?? BARE));
export const attacksOf = figure => styleOf(figure).attack;
export const guardOf = figure => styleOf(figure).guard;
export const cheerOf = figure => styleOf(figure).cheer;
export const fightsFromAfar = figure => !!styleOf(figure).far;

export const standWith = weapon => (weapon.style === "four-blade" ? OF_FOUR.stand : (s, seed) => wield(STYLES[weapon.style].stand(s, seed), weapon));

// Whether somebody with a weapon stands ready with it ("weapon") or in their own way ("personality"),
// unless data/held-items.yaml says so: the flying ones keep flying. How they fight does not depend on it
export const idleBy = personality => (hovers(personality) ? "personality" : "weapon");

// How a figure stands when nothing is happening
export function idleOf({ weapon, idle, personality }) {
  return weapon && idle === "weapon" ? standWith(weapon) : (PERSONALITIES[personality] ?? PERSONALITIES.calm);
}
