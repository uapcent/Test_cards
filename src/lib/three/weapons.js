// How the figures use what they hold. Each item says itself in which way, as `use` in scripts/held-items.yaml.
// Everything here is for a weapon in the right hand: `wield` in poses.js gives it to the left, or
// to both. A hand is tilted, so a blade is upright and a gun level with the arm at -45.
import { ease, now, swell, wave } from "./motion.js";
import { hovers, PERSONALITIES } from "./personalities.js";
import { stalk, wield } from "./poses.js";

// Standing ready: a pose at a moment, like the personalities
function blade(s, seed) {
  const breath = wave(s, 1.9, seed * 1.7);
  // tries its weight now and then
  const swing = swell(now(s + seed * 1.9, { first: 4, every: 10, lasts: 1.5 }), 0.4);
  return {
    armR: -40 + breath * 3 - swing * 75,
    armL: 14 - breath * 3,
    legR: 12,
    legL: -14,
    head: [0, 10 + wave(s, 0.5, seed * 2) * 10, 0],
    body: { turn: -12 + swing * 10, lean: 2 + breath - swing * 4 }
  };
}

function gun(s, seed) {
  const breath = wave(s, 1.8, seed * 1.7);
  // points it at one side and the other, and lowers it to look around
  const aim = wave(s, 0.55, seed * 2) ** 3 * 22;
  const lowered = swell(now(s + seed * 2.1, { first: 5, every: 11, lasts: 3.4 }), 0.15);
  return {
    armR: -45 + breath * 1.5 + lowered * 34,
    armL: -12 - lowered * 4,
    legR: -9,
    legL: 11,
    head: [0, wave(s, 1.5, seed) * 32 * lowered, 0],
    body: { turn: aim * (1 - lowered), lean: breath * 0.7 }
  };
}

// a gun that goes through the hand like a sword: low at the side, pointing up a little
function hip(s, seed) {
  const breath = wave(s, 1.8, seed * 1.7);
  const aim = wave(s, 0.55, seed * 2) ** 3 * 18;
  // raises it to look it over now and then
  const raised = swell(now(s + seed * 2.1, { first: 5, every: 11, lasts: 3 }), 0.2);
  return {
    armR: 18 + breath * 2 - raised * 30,
    armL: -10 - breath * 2,
    legR: 9,
    legL: -11,
    head: [raised * 8, aim * 0.6 * (1 - raised), 0],
    body: { turn: aim * (1 - raised), lean: breath * 0.7 }
  };
}

function bow(s, seed) {
  const breath = wave(s, 1.7, seed * 1.7);
  const draw = swell(now(s + seed * 1.8, { first: 3, every: 8, lasts: 3 }), 0.3);
  return {
    armR: -38 + breath * 2 - draw * 7,
    armL: -8 - breath * 2 - draw * 30,
    legR: -12,
    legL: 12,
    head: [0, wave(s, 0.5, seed) * 14 * (1 - draw), 0],
    body: { turn: draw * 10 + breath, lean: -draw * 3 }
  };
}

function polearm(s, seed) {
  const breath = wave(s, 1.5, seed * 1.7);
  return {
    armR: -45 + breath,
    armL: 6 - breath * 3,
    legR: 4,
    legL: -4,
    head: [0, wave(s, 0.45, seed * 2.3) ** 3 * 30, 0],
    body: { turn: wave(s, 0.5, seed) * 4, lean: breath * 0.7 }
  };
}

// a blade at each end: across the body, and spun once in a while
function double(s, seed) {
  const breath = wave(s, 1.7, seed * 1.7);
  const spin = now(s + seed * 1.8, { first: 2.5, every: 7, lasts: 1.5 });
  const raised = spin === null ? 0 : Math.sin(spin * Math.PI);
  return {
    armR: -62 + breath * 3 - raised * 22,
    handR: [0, 0, 50 + (spin === null ? 0 : spin * spin * (3 - 2 * spin) * 720)],
    armL: 18 - breath * 4 + raised * 14,
    legR: 14,
    legL: -16,
    head: [4, wave(s, 0.5, seed * 2) * 10, 0],
    body: { turn: -14 + breath + raised * 10, lean: 5 + breath }
  };
}

function heavy(s, seed) {
  const breath = wave(s, 2, seed * 1.7);
  // bounces on the shoulder now and then
  const bounce = swell(now(s + seed * 1.7, { first: 3, every: 8, lasts: 1.8 }), 0.2) * Math.abs(wave(s, 7));
  return {
    armR: -98 - breath * 2 + bounce * 16,
    armL: 8 + breath * 4,
    legR: 11,
    legL: -11,
    head: [2, wave(s, 0.6, seed) * 15, 0],
    body: { turn: -8, lean: 3 + breath * 1.5, tilt: wave(s, 1, seed) * 1.5 }
  };
}

function magic(s, seed) {
  const float = wave(s, 1.6, seed * 1.7);
  return {
    armR: [-62 + float * 11, 0, wave(s, 1.6, seed * 1.7 + 1.6) * 7],
    armL: -22 - float * 8,
    legR: -5,
    legL: 7,
    head: [3, wave(s, 0.7, seed) * 13, 0],
    body: { turn: wave(s, 0.8, seed) * 6, lean: 4 + float }
  };
}

function throwing(s, seed) {
  const breath = wave(s, 2.2, seed * 1.7);
  const spin = now(s + seed * 1.6, { first: 2, every: 5, lasts: 1.2 });
  return {
    armR: -58 + breath * 4,
    handR: [0, 0, spin === null ? 0 : (1 - (1 - spin) ** 3) * 720],
    armL: 10 - breath * 4,
    legR: 14,
    legL: -16,
    head: [0, wave(s, 0.6, seed) * 16, 0],
    body: { turn: -14 + breath * 2, lean: 6 }
  };
}

function shield(s, seed) {
  const breath = wave(s, 1.7, seed * 1.7);
  return {
    armR: -58 + breath * 3,
    armL: 16 - breath * 4,
    legR: -12,
    legL: 14,
    head: [0, wave(s, 0.5, seed) * 14, 0],
    body: { turn: 10 + breath, lean: 3 + breath }
  };
}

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
