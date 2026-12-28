// How the figures move. A pose turns joints away from rest, in degrees: a number is about
// the joint's own axis (an arm or a leg swings forward when negative), a list is x, y, z.
//   body: { x, y, z, turn, lean, tilt }   moves the whole figure: to its left, up, forward, spin, bow, sideways
//   chest: { turn, lean, tilt, y }     bends it at the waist, over legs that stay where they are
//   reachR, reachL                     how far an arm comes out of its shoulder, from 0 to 1
// How far the joints really go is up to joints.js, and how they get from one pose to the next up to motion.js.
import * as THREE from "three";
import { bendHoses } from "./hoses.js";
import { bendWaist, liftOf, turnArm, turnHead, turnLeg, turnOther } from "./joints.js";
import { angles, ease, mixPoses } from "./motion.js";

const radians = THREE.MathUtils.degToRad;

// General Grievous bows over legs that stay under him: his hips are this high above his soles, and his claws reach
// this far to the front and the back.
const HIPS = 1.35;
const CLAWS = 0.5;
// The legs and the body of a pose that leans by so many degrees, with each leg so far from upright, and the
// lower foot on the floor. `body` is what else the body does
export function stalk(lean, right, left, body = {}) {
  const reach = angle => HIPS * Math.cos(radians(angle)) + CLAWS * Math.abs(Math.sin(radians(angle)));
  const [y, z] = [Math.max(reach(right), reach(left)) - HIPS * Math.cos(radians(lean)), -HIPS * Math.sin(radians(lean))];
  return { legR: right - lean, legL: left - lean, body: { ...body, lean, y: y + (body.y ?? 0), z: z + (body.z ?? 0) } };
}
// The same with both arms of a pair, or both hands
const pair = (bone, x, z = 0, second = "") => ({ [`${bone}R${second}`]: [x, 0, z], [`${bone}L${second}`]: [x, 0, -z] });
// All four of his arms: how far the first pair is raised, how far the second is turned round the upper arms of the first, and how
// far the blades of each are turned in the hands
const four = (first, second, blades = 0, others = 0) => ({ ...pair("arm", first), ...pair("arm", second, 0, "2"), ...pair("hand", 0, blades), ...pair("hand", 0, others, "2") });

// An arm raised so far to the front, and so far away from the body. Below 0 it goes inwards, across the chest
export const right = (raised, out = 0) => [-raised, 0, -out];
export const left = (raised, out = 0) => [-raised, 0, out];

export const POSES = {
  stand: {},
  ready: { armR: -48, armL: -30, legR: 12, legL: -14, head: [0, 8, 0], body: { turn: -10, lean: 3 } },
  guard: { armR: -95, armL: -95, legR: 14, legL: -10, body: { lean: -4 } },
  strike: { armR: -95, armL: 30, legR: 32, legL: -30, head: [0, 14, 0], body: { turn: -22, lean: 12 } },
  windUp: { armR: -165, armL: -40, legR: -8, legL: 14, body: { turn: 24, lean: -8 } },
  kick: { armR: 40, armL: -70, legR: -88, legL: 6, body: { lean: -16, y: 0.25 } },
  cheer: { armR: -165, armL: -165, head: [-10, 0, 0], body: { y: 0.1 } },
  hurt: { armR: 45, armL: 45, legR: -18, legL: -10, head: [18, 0, 0], body: { lean: -20, z: -0.25 } },
  spin: { armR: -80, armL: 80, body: {} },

  // with a weapon in the right hand: see `wield` and weapons.js
  swungBack: { armR: -150, armL: 10, legR: -8, legL: 14, body: { turn: 26, lean: -8 } },
  cut: { armR: -4, armL: 34, legR: 30, legL: -30, head: [0, 14, 0], body: { turn: -24, lean: 14 } },
  drawnBack: { armR: 46, armL: -40, legR: -10, legL: 12, body: { turn: 22, lean: 4 } },
  stab: { armR: 34, armL: -20, legR: 34, legL: -34, body: { turn: -8, lean: 6 } },
  overhead: { armR: -172, armL: -20, legR: -6, legL: 10, head: [-8, 0, 0], body: { lean: -14, y: 0.15 } },
  smashed: { armR: 4, armL: 30, legR: 34, legL: -30, body: { lean: 24 } },
  parry: { armR: [-72, 0, 0], handR: [0, 0, 55], armL: -30, legR: 14, legL: -12, body: { turn: 8, lean: -5 } },
  cover: { armR: -82, armL: 10, legR: 14, legL: -12, head: [8, 0, 0], body: { turn: 14, lean: 4, y: -0.02 } },
  bash: { armR: -84, armL: 30, legR: 32, legL: -32, body: { turn: 16, lean: 14 } },
  aim: { armR: -46, armL: -12, legR: -10, legL: 12, body: {} },
  recoil: { armR: -66, armL: -6, legR: -10, legL: 12, head: [-4, 0, 0], body: { lean: -6, z: -0.12 } },
  // a gun that goes through the hand like a sword is level with the arm this far back
  hipAim: { armR: 44, armL: -14, legR: 12, legL: -12, body: { turn: 6 } },
  hipRecoil: { armR: 30, armL: -6, legR: 12, legL: -12, head: [-4, 0, 0], body: { turn: 6, lean: -6, z: -0.12 } },
  drawn: { armR: -45, armL: -34, legR: -14, legL: 14, body: { turn: 12, lean: -4 } },
  loosed: { armR: -50, armL: 24, legR: -14, legL: 14, body: { turn: 16, lean: -1 } },
  gather: { armR: -125, armL: -50, legR: -6, legL: 8, head: [-6, 0, 0], body: { turn: 16, lean: -10 } },
  cast: { armR: -72, armL: 26, legR: 18, legL: -18, body: { turn: -14, lean: 12, z: 0.25 } },
  cocked: { armR: -160, armL: -50, legR: -10, legL: 14, body: { turn: 34, lean: -8 } },
  thrown: { armR: -42, armL: 30, legR: 24, legL: -24, body: { turn: -28, lean: 16, z: 0.3 } },
  // a blade at each end, spun in the hand like a propeller: a whole turn further is the same pose
  crossed: { armR: -72, handR: [0, 0, 50], armL: -26, legR: 14, legL: -14, body: { turn: -8, lean: 2 } },
  whirling: { armR: -86, handR: [0, 0, 770], armL: 26, legR: 18, legL: -18, body: { lean: 6 } },
  whirled: { armR: -80, handR: [0, 0, 1130], armL: 36, legR: 30, legL: -30, head: [0, 10, 0], body: { turn: -16, lean: 12 } },
  swept: { armR: -84, handR: [0, 0, 90], armL: 44, legR: 26, legL: -26, body: { lean: 8 } },
  // turned round in the hand, or it would point down behind the back
  raised: { armR: -170, handR: [0, 0, 180], armL: 12, legR: 8, legL: -8, head: [-10, 0, 0], body: { y: 0.1 } },
  hoisted: { armR: -84, armL: 16, legR: 6, legL: -6, head: [-10, 0, 0], body: { y: 0.1 } },
  saluted: { armR: -135, armL: 10, legR: 6, legL: -6, head: [-8, 0, 0], body: { y: 0.1 } },

  // General Grievous, with a lightsaber in each of four hands. Only the outer ones go round, clear of his arms and his head
  bared: { ...four(-60, 20), head: [-14, 0, 0], ...stalk(10, 14, -14) },
  milling: { ...four(-88, -10, 20, -720), head: [-16, 0, 0], ...stalk(12, 18, -18) },
  milled: { ...four(-73, -10, 20, -1080), head: [-18, 0, 0], ...stalk(20, 26, -26) },
  spread: { ...four(-70, 45, -50, 20), head: [-20, 0, 0], ...stalk(-6, -10, 14) },
  snapped: { ...four(-62, -60, 25, 30), head: [-16, 0, 0], ...stalk(24, 30, -28) },
  crouched: { ...four(-20, 60), head: [-26, 0, 0], ...stalk(30, 24, -24) },
  pouncing: { ...four(-165, -20), head: [-6, 0, 0], ...stalk(-8, 26, 34) },
  pounced: { ...four(-30, -5, 20), head: [-24, 0, 0], ...stalk(30, 34, -30) },
  caged: { ...four(-88, -62, 20, 65), head: [-4, 0, 0], ...stalk(-4, 14, -12) },
  fanned: { ...four(-115, 5, 25), head: [-18, 0, 0], ...stalk(-8, 8, -8) },
  fannedOut: { ...four(-115, 5, 25, -720), head: [-18, 0, 0], ...stalk(-8, 8, -8) }
};

// A move goes through poses: [when it is reached, 0 to 1; pose; extra body movement]. It
// starts from wherever the figure is and ends back at rest. With `weapon` it is done with the hand that
// has the weapon, and one with `four` is for General Grievous alone.
export const MOVES = {
  chop: { seconds: 0.62, steps: [[0.3, "windUp", { z: 0.3 }], [0.52, "strike", { z: 1.5 }], [0.66, "strike", { z: 1.5 }]] },
  kick: { seconds: 0.62, steps: [[0.25, "ready", { z: 0.4, y: 0.3 }], [0.5, "kick", { z: 1.5 }], [0.64, "kick", { z: 1.5 }]] },
  spinjitzu: { seconds: 0.75, steps: [[0.15, "spin", { turn: 90 }], [0.55, "spin", { z: 1.5, turn: 720 }], [0.8, "ready", { z: 1, turn: 1080 }], [1, "stand", { turn: 1080 }]] },
  // spinjitzu on the spot, to show off
  twirl: { seconds: 1.3, steps: [[0.12, "spin", { turn: 60 }], [0.5, "spin", { y: 0.5, turn: 1080 }], [0.62, "cheer", { turn: 1080 }], [0.85, "cheer", { turn: 1080 }]] },
  hit: { seconds: 0.45, steps: [[0.2, "hurt"], [0.5, "hurt"]] },
  guard: { seconds: 0.5, steps: [[0.2, "guard"], [0.65, "guard"]] },
  cheer: { seconds: 0.6, steps: [[0.3, "cheer", { y: 0.35 }], [0.6, "cheer"]] },
  land: { seconds: 0.6, from: { y: 4.5, turn: -720 }, steps: [[0.55, "ready", { y: 0, turn: 0 }], [0.75, "ready"]] },

  slash: { weapon: true, seconds: 0.64, steps: [[0.28, "swungBack", { z: 0.3 }], [0.48, "cut", { z: 1.5 }], [0.66, "cut", { z: 1.5 }]] },
  stab: { weapon: true, seconds: 0.62, steps: [[0.28, "drawnBack", { z: 0.1 }], [0.48, "stab", { z: 1.5 }], [0.66, "stab", { z: 1.5 }]] },
  smash: { weapon: true, seconds: 0.72, steps: [[0.27, "overhead", { z: 0.4, y: 0.45 }], [0.44, "smashed", { z: 1.4 }], [0.68, "smashed", { z: 1.4 }]] },
  bash: { weapon: true, seconds: 0.6, steps: [[0.25, "cover", { z: -0.1 }], [0.48, "bash", { z: 1.5 }], [0.64, "bash", { z: 1.5 }]] },
  whirl: { weapon: true, seconds: 0.95, steps: [[0.14, "crossed", { z: 0.1 }], [0.46, "whirling", { z: 0.8 }], [0.64, "whirled", { z: 1.5 }], [0.76, "whirled", { z: 1.5 }]] },
  sweep: { weapon: true, seconds: 0.85, steps: [[0.2, "swept", { turn: 50, z: 0.3 }], [0.58, "swept", { turn: -330, z: 1.5 }], [0.72, "swept", { turn: -360, z: 1.5 }]] },
  whirlGuard: { weapon: true, seconds: 0.7, steps: [[0.15, "crossed"], [0.75, "whirling", { lean: -4 }]] },
  flourish: { weapon: true, seconds: 1.1, steps: [[0.15, "crossed"], [0.55, "whirling", { y: 0.35, lean: 0 }], [0.75, "whirled", { turn: 0, lean: 0 }], [0.85, "whirled", { turn: 0, lean: 0 }]] },
  shoot: { weapon: true, seconds: 0.8, steps: [[0.2, "aim"], [0.3, "recoil"], [0.45, "aim"], [0.55, "recoil"], [0.75, "aim"]] },
  shootLow: { weapon: true, seconds: 0.8, steps: [[0.2, "hipAim"], [0.3, "hipRecoil"], [0.45, "hipAim"], [0.55, "hipRecoil"], [0.75, "hipAim"]] },
  loose: { weapon: true, seconds: 0.8, steps: [[0.2, "drawn"], [0.34, "drawn"], [0.4, "loosed"], [0.7, "loosed"]] },
  cast: { weapon: true, seconds: 0.75, steps: [[0.25, "gather"], [0.42, "cast"], [0.7, "cast"]] },
  throw: { weapon: true, seconds: 0.65, steps: [[0.28, "cocked"], [0.46, "thrown"], [0.66, "thrown"]] },
  parry: { weapon: true, seconds: 0.5, steps: [[0.2, "parry"], [0.65, "parry"]] },
  cover: { weapon: true, seconds: 0.5, steps: [[0.2, "cover"], [0.65, "cover"]] },
  raise: { weapon: true, seconds: 1, steps: [[0.3, "raised", { y: 0.35 }], [0.45, "raised"], [0.75, "raised"]] },
  hoist: { weapon: true, seconds: 0.8, steps: [[0.22, "hoisted", { y: 0.35 }], [0.42, "hoisted"], [0.55, "hoisted", { y: 0.25 }], [0.7, "hoisted"]] },
  salute: { weapon: true, seconds: 0.8, steps: [[0.3, "saluted", { y: 0.35 }], [0.45, "saluted"], [0.7, "saluted"]] },

  // General Grievous's, with `four` arms: he comes on with the outer blades going round like saws, cuts outwards with all of them, or leaps
  buzzsaw: { four: true, seconds: 1.15, steps: [[0.12, "bared"], [0.42, "milling", { z: 0.7 }], [0.62, "milled", { z: 1.3 }], [0.76, "milled", { z: 1.3 }]] },
  crosscut: { four: true, seconds: 0.72, steps: [[0.3, "spread", { z: 0.1 }], [0.48, "snapped", { z: 1.3 }], [0.68, "snapped", { z: 1.3 }]] },
  pounce: { four: true, seconds: 0.95, steps: [[0.2, "crouched"], [0.4, "pouncing", { y: 1.1, z: 0.7 }], [0.54, "pounced", { z: 1.2 }], [0.74, "pounced", { z: 1.2 }]] },
  cage: { four: true, seconds: 0.6, steps: [[0.2, "caged"], [0.7, "caged"]] },
  // his cheer: all four up, the outer ones going round, and held there
  gloat: { four: true, seconds: 1.7, steps: [[0.14, "fanned"], [0.55, "fannedOut"], [0.86, "fannedOut"]] }
};

const turned = new THREE.Euler(0, 0, 0, "YXZ");
const whole = new THREE.Quaternion();
// from the middle to the outer edge of a foot, for whoever has none that were measured
const FOOT = 0.4;
// off the floor by this much, it does not matter any more how the feet are held
const AIRBORNE = 0.3;

export const poseOf = (name, extra) => ({ ...POSES[name], body: { ...POSES[name].body, ...extra } });
// In a pose of General Grievous the body already moves, to keep his feet where they are, so what a move adds comes on top
const further = (name, extra = {}) => poseOf(name, Object.fromEntries(Object.entries(extra).map(([key, value]) => [key, value + (POSES[name].body[key] ?? 0)])));

// A pose for a weapon in the right hand, for whoever has it in the left or has one in each. A shield
// in the other hand stays in front.
const SHIELD = -58;
const across = value => {
  const [x, y, z] = angles(value);
  return [x, -y, -z];
};
export function wield(pose, { hand, shield }) {
  if (hand === "both") return { ...pose, armL: across(pose.armR), handL: across(pose.handR), reachL: pose.reachR };
  const held = shield ? { ...pose, armL: SHIELD, handL: 0, reachL: 0 } : pose;
  if (hand === "right") return held;
  const { armR, armL, handR, handL, legR, legL, reachR, reachL, head, body, chest } = held;
  const mirrored = part => ({ ...part, turn: -(part?.turn ?? 0), tilt: -(part?.tilt ?? 0) });
  return {
    armR: across(armL),
    armL: across(armR),
    handR: across(handL),
    handL: across(handR),
    legR: across(legL),
    legL: across(legR),
    reachR: reachL,
    reachL: reachR,
    head: across(head),
    body: mirrored(body),
    chest: mirrored(chest)
  };
}

export function applyPose(figure, pose) {
  const { bones } = figure;
  const bends = bendWaist(figure, pose.chest ?? {});
  for (const [name, bone] of Object.entries(bones)) {
    if (bends && (name === "torso" || name === "hips")) continue;
    // a second pair of arms follows the first, a little behind, unless the pose says otherwise or it hangs from the first
    const first = name.endsWith("2") && !(name in pose) ? name.slice(0, -1) : null;
    const follows = first && bone.parent !== bones[first];
    const value = follows ? angles(pose[first]).map(angle => angle * 0.6) : pose[name];
    if (name === "head") turnHead(figure, value);
    else if (name.startsWith("arm")) turnArm(figure, name, value, angles(pose[name.replace("arm", "reach")])[0]);
    else if (name.startsWith("leg")) turnLeg(figure, name, value);
    else turnOther(figure, name, value);
  }
  bendHoses(figure);
  const { x = 0, y = 0, z = 0, turn = 0, lean = 0, tilt = 0 } = pose.body ?? {};
  whole.setFromEuler(turned.set(radians(lean), 0, radians(tilt)));
  // it stands on what is lowest of its feet; without this one would go into the floor, or both would hang above it
  const lift = liftOf(figure, whole) ?? Math.abs(Math.sin(radians(tilt))) * FOOT;
  figure.body.position.set(x, y + lift * (1 - THREE.MathUtils.smoothstep(y, 0, AIRBORNE)), z);
  figure.body.rotation.set(radians(lean), radians(turn), radians(tilt), "YXZ");
}

// Where a move is at a moment, or null once it is over. The weapon is what the figure fights with, if anything
export function movePose(name, elapsed, start, end, weapon) {
  const move = MOVES[name];
  const at = elapsed / move.seconds;
  if (at >= 1) return null;
  let before = [0, move.from ? { ...POSES.spin, body: move.from } : start];
  for (const [when, pose, extra] of move.steps) {
    const target = move.four ? further(pose, extra) : move.weapon && weapon ? wield(poseOf(pose, extra), weapon) : poseOf(pose, extra);
    if (at < when) return mixPoses(before[1], target, ease((at - before[0]) / (when - before[0])));
    before = [when, target];
  }
  // a whole number of turns is where it began
  const settled = { ...before[1], body: { ...before[1].body, turn: (before[1].body.turn ?? 0) % 360 } };
  for (const hand of ["handR", "handL", "handR2", "handL2"]) if (settled[hand]) settled[hand] = angles(settled[hand]).map(angle => angle % 360);
  return mixPoses(settled, end, ease((at - before[0]) / Math.max(1 - before[0], 1e-6)));
}
