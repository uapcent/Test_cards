// How the figures move. A pose turns joints away from rest, in degrees: a number is about
// the joint's own axis (an arm or a leg swings forward when negative), a list is x, y, z.
//   body: { x, y, z, turn, lean, tilt }   moves the whole figure: to its left, up, forward, spin, bow, sideways
//   chest: { turn, lean, tilt, y }     bends it at the waist, over legs that stay where they are
//   reachR, reachL                     how far an arm comes out of its shoulder, from 0 to 1
//   stretch: { armR, armL, legR, legL, torso, bowR, bowL }   how much longer they get, like rubber, and how far the arms bow up (see lengthen.js)
//   stretchR, growR, neck, longR, squash    only for who stretches: see stretch.js
//   both                               what is different with a weapon in each hand, in a move
// How far the joints really go is up to joints.js, and how they get from one pose to the next up to motion.js.
import * as THREE from "three";
import { bendHoses } from "./hoses.js";
import { bendWaist, liftOf, turnArm, turnHead, turnLeg, turnOther } from "./joints.js";
import { angles, ease, follow, mixPoses } from "./motion.js";
import { carryHands, stretchLimbs } from "./lengthen.js";
import { stretch } from "./stretch.js";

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
  // both arms in front of the face, and what comes pushes it back
  guard: { armR: right(94, -34), armL: left(82, -34), legR: [18, 0, -5], legL: [-20, 0, 5], head: [8, 0, 0], body: { lean: 2 }, chest: { lean: 14, y: -0.05 } },
  jolted: { armR: right(104, -30), armL: left(92, -30), legR: [-26, 0, -5], legL: [16, 0, 5], head: [8, 8, 5], body: { lean: -9 }, chest: { lean: 8, turn: 8, y: -0.05 } },
  // one, two: the left fist, and all of the right shoulder behind the other
  jab: { armR: right(50, -8), armL: left(70, -6), reachL: 1, legR: [14, 0, -3], legL: [-16, 0, 3], head: [0, 12, 0], body: { turn: 6 }, chest: { turn: -17, lean: 8 } },
  strike: { armR: right(72, -6), reachR: 1, armL: left(14, 34), legR: [-30, 0, -3], legL: [32, 0, 3], head: [0, -14, 0], body: { turn: 10, lean: 6 }, chest: { turn: 18, lean: 12 } },
  // down before a leap, and down again after it
  ducked: { armR: right(-42, 22), armL: left(-42, 22), legR: [18, 0, -4], legL: [-22, 0, 4], body: { lean: 4 }, chest: { lean: 14, y: -0.05 } },
  landed: { armR: right(26, 46), armL: left(-24, 46), legR: [-34, 0, -5], legL: [32, 0, 5], body: { lean: 3 }, chest: { lean: 14, turn: 8, y: -0.05 } },
  kick: { armR: right(-30, 44), armL: left(70, 36), legR: [-98, 0, 0], legL: [34, 0, 4], head: [0, -8, 0], body: { turn: 14, lean: -24 }, chest: { turn: 12, lean: 6 } },
  // up it leaps, then one fist and the other, and both arms wide open
  leaps: { armR: right(160, 24), reachR: 0.7, armL: left(160, 24), reachL: 0.7, legR: [-46, 0, -8], legL: [38, 0, 8], head: [-14, 0, 0], body: { lean: -4 }, chest: { lean: -10 } },
  whoops: { armR: right(170, 8), reachR: 0.8, armL: left(58, -14), legR: [0, 0, -9], legL: [-34, 0, 4], head: [-8, -12, 8], body: { tilt: 6 }, chest: { tilt: -9, turn: 10, lean: -4 } },
  whoopsToo: { armR: right(58, -14), armL: left(170, 8), reachL: 0.8, legR: [-34, 0, -4], legL: [0, 0, 9], head: [-8, 12, -8], body: { tilt: -6 }, chest: { tilt: 9, turn: -10, lean: -4 } },
  cheer: { armR: right(148, 46), reachR: 0.5, armL: left(148, 46), reachL: 0.5, legR: [0, 0, -9], legL: [0, 0, 9], head: [-16, 0, 0], body: { lean: -2 }, chest: { lean: -13, y: 0.02 } },
  // on one leg like a crane, with its wings spread
  crane: { armR: right(118, 62), reachR: 0.5, armL: left(118, 62), reachL: 0.5, legR: [-80, 0, 0], legL: [4, 0, 2], head: [-4, 0, 0], body: { tilt: -3 }, chest: { lean: -6 } },
  // the blow takes the body, and the arms and the legs come after it. It staggers one way and the other
  hurt: { armR: right(78, 34), armL: left(66, 40), legR: [-48, 0, -4], legL: [-26, 0, 4], head: [8, -24, -6], body: { lean: -20, turn: -14 }, chest: { lean: 14, turn: -14 } },
  staggers: { armR: right(-30, 48), armL: left(64, 48), legR: [20, 0, -6], legL: [-22, 0, 6], head: [4, 22, 6], body: { lean: -8, tilt: 9 }, chest: { lean: -8, tilt: -9, turn: 8 } },
  reels: { armR: right(34, 40), armL: left(-22, 40), legR: [-12, 0, -8], legL: [12, 0, 8], head: [8, -16, -6], body: { lean: 4, tilt: -7 }, chest: { lean: 12, tilt: 7, turn: -6 } },
  // down on one knee, or as near as it gets, with a fist on the floor; and up again, taller than before
  touchdown: { armR: right(16, -8), reachR: 1, armL: left(-64, 40), legR: [-58, 0, -4], legL: [46, 0, 6], head: [8, 0, 0], body: { lean: 10 }, chest: { lean: 14, turn: 12, y: -0.05 } },
  risen: { armR: right(-14, 26), armL: left(-14, 26), legR: [0, 0, -7], legL: [0, 0, 7], head: [-8, 0, 0], body: { lean: -2 }, chest: { lean: -9, y: 0.02 } },
  // wound up the other way, then all of it goes round with the arms flung out, and it stops dead
  coiled: { armR: right(60, -30), armL: left(-34, 20), legR: [16, 0, -5], legL: [-18, 0, 5], head: [0, 30, 0], body: { lean: 3 }, chest: { turn: -18, lean: 13, y: -0.05 } },
  cyclone: { armR: right(70, 48), armL: left(70, 48), legR: [6, 0, 5], legL: [-6, 0, -5], body: { lean: 7 }, chest: { lean: -5 } },
  unwound: { armR: right(74, 8), armL: left(28, 40), legR: [-28, 0, -5], legL: [28, 0, 5], body: { lean: 3 }, chest: { turn: 14, lean: 11, y: -0.04 } },

  // like rubber. The fist is drawn far back, gets there long before its owner, and snaps home
  farDrawn: { armR: right(-46, 6), armL: left(66, 6), legR: [20, 0, -4], legL: [-24, 0, 4], head: [0, 16, 0], body: { turn: -14, lean: -5 }, chest: { turn: -18, lean: -6 }, stretch: { armR: 0.9, torso: 0.1 } },
  reachesFar: { armR: right(66, -4), reachR: 1, armL: left(-30, 30), legR: [-30, 0, -3], legL: [32, 0, 3], head: [0, -12, 0], body: { turn: 10, lean: 6 }, chest: { turn: 16, lean: 10 }, stretch: { armR: 2.2, torso: 0.15 } },
  farBack: { armR: right(84, 26), armL: left(20, 40), legR: [-14, 0, -4], legL: [10, 0, 4], head: [0, 8, 0], body: { lean: -7 }, chest: { lean: -10, turn: -8 } },
  // the same with a foot: the other one stays where it is
  footBack: { armR: right(20, 40), armL: left(20, 40), legR: [36, 0, 0], legL: [-8, 0, 3], head: [0, 10, 0], body: { turn: -8, lean: 5 }, chest: { lean: 10, y: -0.04 }, stretch: { legR: 0.2 } },
  footFar: { armR: right(-24, 44), armL: left(40, 44), legR: [-78, 0, 0], legL: [16, 0, 4], head: [0, -8, 0], body: { turn: 12, lean: -16 }, chest: { turn: 10, lean: 12 }, stretch: { legR: 1.6, legL: 0.15, torso: 0.2 } },
  // up on long legs, and whatever comes goes by underneath
  stepsOver: { armR: right(30, 44), armL: left(24, 46), legR: [0, 0, -13], legL: [0, 0, 13], head: [8, 0, 0], body: {}, chest: { lean: 12 }, stretch: { legR: 1.1, legL: 1.1, torso: 0.1 } },
  // pressed together like a spring, and all of it goes off
  pressed: { armR: right(-20, 30), armL: left(-20, 30), legR: [14, 0, -6], legL: [-14, 0, 6], head: [6, 0, 0], body: {}, chest: { lean: 14, y: -0.05 } },
  allOfIt: { armR: right(150, 26), armL: left(150, 26), legR: [0, 0, -6], legL: [0, 0, 6], head: [-10, 0, 0], body: {}, chest: { lean: -8 }, stretch: { armR: 0.75, armL: 0.75, bowR: 0.2, bowL: 0.2, legR: 0.4, legL: 0.4, torso: 0.3 } },

  // with a weapon in the right hand: see `wield` and weapons.js
  swungBack: { armR: right(140, 32), armL: left(62, 6), legR: [16, 0, -4], legL: [-18, 0, 4], head: [0, 18, 0], body: { turn: -10, lean: -6 }, chest: { turn: -18, lean: -9, tilt: 6 } },
  // from high on one side to low on the other, with the whole body after it
  cut: { armR: right(8, -34), reachR: 1, armL: left(-44, 42), legR: [-34, 0, -3], legL: [36, 0, 3], head: [0, -16, 0], body: { turn: 22, lean: 9 }, chest: { turn: 18, lean: 14, tilt: -7 } },
  drawnBack: { armR: right(-58, 8), armL: left(74, 0), legR: [20, 0, -2], legL: [-22, 0, 2], head: [0, 20, 0], body: { turn: -22, lean: -4 }, chest: { turn: -18, lean: 5, y: -0.03 } },
  // one long line from the foot behind to the point
  stab: { armR: right(-30), reachR: 1, armL: left(-52, 30), legR: [-46, 0, 0], legL: [48, 0, 0], head: [0, -14, 0], body: { turn: 14, lean: 7 }, chest: { turn: 18, lean: 13 } },
  pulledOut: { armR: right(-50, 6), armL: left(30, 28), legR: [-14, 0, -3], legL: [16, 0, 3], body: { turn: 4, lean: -4 }, chest: { turn: -14, lean: -8 } },
  overhead: { armR: right(168, 8), reachR: 0.8, armL: left(150, 14), legR: [30, 0, -4], legL: [44, 0, 4], body: { lean: -12 }, chest: { lean: -14 } },
  smashed: { armR: right(4), reachR: 1, armL: left(-48, 40), legR: [-40, 0, -8], legL: [40, 0, 8], body: { lean: 14 }, chest: { lean: 14, turn: 8, y: -0.05 } },
  // across, in the way; and it throws the other blade aside
  parry: { armR: right(76, -12), handR: [0, 0, 55], armL: left(-20, 34), legR: [22, 0, -4], legL: [-24, 0, 4], head: [0, -6, 0], body: { turn: 10, lean: -3 }, chest: { turn: 14, lean: 8, y: -0.04 } },
  parried: { armR: right(92, 46), handR: [0, 0, 8], armL: left(-34, 44), legR: [-20, 0, -5], legL: [22, 0, 5], head: [0, 14, 0], body: { turn: -12, lean: -7 }, chest: { turn: -18, lean: -9 } },
  // nothing of it is left to hit; the blow shakes it, and it looks whether that was all
  cover: { armR: right(88, -20), armL: left(34, -30), legR: [30, 0, -4], legL: [-34, 0, 4], head: [8, 0, 0], body: { turn: 16, lean: 6 }, chest: { turn: 8, lean: 14, y: -0.05 } },
  shaken: { armR: right(74, -26), armL: left(44, -34), legR: [-30, 0, -5], legL: [28, 0, 5], head: [8, -8, 6], body: { turn: 16, lean: -7 }, chest: { turn: 8, lean: 14, y: -0.05 } },
  peeps: { armR: right(58, -12), armL: left(-14, 20), legR: [-20, 0, -4], legL: [20, 0, 4], head: [0, -20, 5], body: { turn: 16, tilt: 5 }, chest: { lean: 7, turn: 2, tilt: 8 } },
  // the shoulder goes in behind it, and then it shoves
  braced: { armR: right(56, -22), armL: left(-26, 20), legR: [24, 0, -3], legL: [-26, 0, 3], head: [0, 0, 0], body: { turn: 20, lean: 6 }, chest: { turn: 8, lean: 14, y: -0.05 } },
  bash: { armR: right(82, -14), reachR: 1, armL: left(-48, 24), legR: [-38, 0, 0], legL: [42, 0, 0], head: [0, -30, 0], body: { turn: 34, lean: 14 }, chest: { turn: 18, lean: 12 } },
  shoved: { armR: right(112, 14), reachR: 1, armL: left(-20, 40), legR: [-24, 0, -4], legL: [26, 0, 4], head: [0, -8, 0], body: { turn: 8, lean: 2 }, chest: { turn: 10, lean: -8 } },
  // side on behind it, with the waist turned back, so that it still points ahead
  aim: { armR: right(49), armL: left(38, -30), legR: [-20, 0, -5], legL: [22, 0, 5], head: [0, 0, 0], body: { turn: 10 }, chest: { turn: -10, lean: 5 } },
  recoil: { armR: right(88, 6), armL: left(20, 34), legR: [-24, 0, -5], legL: [14, 0, 5], head: [0, 0, 4], body: { turn: 4, lean: -5 }, chest: { turn: -16, lean: -12 } },
  // and the barrel goes up, smoking
  smokes: { armR: right(104, 14), armL: left(-22, 32), legR: [-6, 0, -5], legL: [8, 0, 5], head: [0, -14, 0], body: { turn: 6 }, chest: { lean: -8, turn: -8 } },
  // a gun that goes through the hand like a sword is level with the arm this far back
  hipAim: { armR: right(-41), armL: left(26, -30), legR: [-20, 0, -7], legL: [22, 0, 7], head: [0, 0, 0], body: { turn: 8 }, chest: { turn: -8, lean: 4 } },
  hipRecoil: { armR: right(-14, 10), armL: left(58, 30), legR: [-32, 0, -7], legL: [10, 0, 7], head: [0, 8, -5], body: { turn: 2, lean: -9 }, chest: { turn: -14, lean: -13 } },
  winded: { armR: right(-32, 8), armL: left(12, 10), legR: [-14, 0, -7], legL: [14, 0, 7], head: [8, 0, 0], body: { lean: 4 }, chest: { lean: 14, y: -0.03 } },
  drawn: { armR: right(52, 12), reachR: 0.8, armL: left(74, 2), legR: [-20, 0, -4], legL: [22, 0, 4], head: [0, -30, 0], body: { turn: 22, lean: -2 }, chest: { turn: 16, lean: -6 } },
  loosed: { armR: right(44, 14), reachR: 1, armL: left(34, 48), legR: [-24, 0, -4], legL: [24, 0, 4], head: [0, -32, 0], body: { turn: 26, lean: 2 }, chest: { turn: 18, lean: 4 } },
  // drawn in behind the head with both hands, and all of it let go
  gather: { armR: right(134, 24), armL: left(116, 20), legR: [22, 0, -4], legL: [-18, 0, 4], head: [-6, 14, 0], body: { turn: -12, lean: -9 }, chest: { turn: -18, lean: -13 } },
  // a wand points along the arm when that is low; two hands full of light push straight ahead
  cast: { both: { armR: right(82, -4) }, armR: right(26, -4), reachR: 1, armL: left(-56, 42), legR: [-42, 0, -2], legL: [44, 0, 2], head: [0, -12, 0], body: { turn: 14, lean: 7 }, chest: { turn: 18, lean: 12 } },
  spent: { armR: right(70, 10), armL: left(20, 46), legR: [-34, 0, -4], legL: [20, 0, 4], head: [0, -4, 0], body: { turn: 6, lean: -8 }, chest: { turn: 4, lean: -8 } },
  cocked: { armR: right(150, 34), armL: left(80, 0), legR: [30, 0, -2], legL: [-34, 0, 2], head: [0, 26, 0], body: { turn: -26, lean: -9 }, chest: { turn: -18, lean: -11, tilt: 5 } },
  // so hard that it nearly goes along: on one foot, with the other leg in the air
  thrown: { armR: right(26, -30), reachR: 1, armL: left(-60, 40), legR: [-8, 0, 0], legL: [64, 0, 4], head: [0, -20, 0], body: { turn: 24, lean: 14 }, chest: { turn: 18, lean: 13 } },
  // over the head like the rotor of a helicopter; then low, with the blades behind it and an open hand in front
  aloft: { armR: right(168, 4), reachR: 0.9, handR: [0, 0, 770], armL: left(-14, 44), legR: [4, 0, -9], legL: [-6, 0, 9], head: [-16, 0, 0], body: { lean: -2 }, chest: { lean: -10, turn: 6 } },
  trails: { armR: right(-46, 30), handR: [0, 0, 1130], armL: left(86, 4), reachL: 1, legR: [34, 0, -9], legL: [-38, 0, 9], head: [4, 16, 0], body: { turn: -16, lean: 5 }, chest: { turn: -18, lean: 12, y: -0.05 } },
  // takes another one from behind the back, and shows it
  behindBack: { armR: right(-48, 4), armL: left(40, 24), legR: [-10, 0, -3], legL: [12, 0, 3], head: [0, 22, 4], body: { turn: -6 }, chest: { turn: -16, lean: -4, tilt: 4 } },
  another: { armR: right(84, 20), armL: left(-10, 20), legR: [6, 0, -4], legL: [-7, 0, 4], head: [0, -14, 0], body: { turn: 4 }, chest: { lean: -5, turn: 4 } },
  // from the belt, and out it goes with the back of the hand; the last time with everything
  fromBelt: { armR: right(30, -34), armL: left(-30, 24), legR: [-18, 0, -5], legL: [20, 0, 5], head: [0, -20, 0], body: { turn: 16 }, chest: { turn: 18, lean: 12, y: -0.04 } },
  flicked: { armR: right(66, 24), reachR: 1, armL: left(-20, 34), legR: [-22, 0, -5], legL: [22, 0, 5], head: [0, 0, 0], body: { turn: 6 }, chest: { turn: -12, lean: 2 } },
  flung: { armR: right(76, 40), reachR: 1, armL: left(-50, 46), legR: [-40, 0, -4], legL: [42, 0, 4], head: [0, 10, 0], body: { turn: -6, lean: 6 }, chest: { turn: -18, lean: 5 } },
  // where is it? There it comes
  awaits: { armR: right(-6, 20), armL: left(122, -4), legR: [8, 0, -5], legL: [-8, 0, 5], head: [0, 0, 6], body: { lean: 2 }, chest: { lean: 8, tilt: -5 } },
  catches: { armR: right(112, 24), reachR: 1, armL: left(10, 34), legR: [-6, 0, -5], legL: [8, 0, 5], head: [-6, 10, 0], body: {}, chest: { lean: -6, turn: 8 } },
  caught: { armR: right(82, 34), armL: left(-24, 44), legR: [-30, 0, -5], legL: [18, 0, 5], head: [0, 14, 0], body: { lean: -8, turn: -10 }, chest: { lean: -8, turn: -14 } },
  // a wheel in front that nothing gets through
  screens: { armR: right(84, -8), handR: [0, 0, 770], armL: left(-30, 44), legR: [-18, 0, -6], legL: [24, 0, 6], body: { turn: 4, lean: -8 }, chest: { lean: 6, y: -0.04 } },
  // the same, driven into them
  wheels: { armR: right(66, 10), handR: [0, 0, 50], armL: left(-20, 42), legR: [18, 0, -5], legL: [-20, 0, 5], head: [0, 10, 0], body: { turn: -14 }, chest: { turn: -14, lean: 7, y: -0.03 } },
  drives: { armR: right(88), reachR: 0.6, handR: [0, 0, 410], armL: left(-34, 46), legR: [-24, 0, -4], legL: [26, 0, 4], body: { lean: 5 }, chest: { lean: 8 } },
  drivenIn: { armR: right(70, -10), reachR: 1, handR: [0, 0, 770], armL: left(-50, 40), legR: [-38, 0, -4], legL: [40, 0, 4], head: [0, -12, 0], body: { turn: 16, lean: 10 }, chest: { turn: 18, lean: 13 } },
  swept: { armR: right(76, 34), reachR: 1, handR: [0, 0, 90], armL: left(-30, 48), legR: [-30, 0, -10], legL: [30, 0, 10], body: { lean: 6 }, chest: { lean: 14, turn: 14, y: -0.05 } },
  // turned round in the hand, or it would point down behind the back
  dips: { armR: right(-34, -4), armL: left(34, 10), legR: [20, 0, -5], legL: [-24, 0, 5], head: [8, 0, 0], body: { turn: -8, lean: 4 }, chest: { turn: -16, lean: 14, y: -0.05 } },
  raised: { armR: right(172, 4), reachR: 1, handR: [0, 0, 180], armL: left(-26, 40), legR: [-30, 0, -6], legL: [28, 0, 6], head: [-14, 0, 0], body: { turn: 8 }, chest: { lean: -14, turn: 12 } },
  shakes: { armR: right(150, 14), reachR: 0.5, handR: [0, 0, 180], armL: left(-10, 34), legR: [-30, 0, -6], legL: [28, 0, 6], head: [-6, 0, 6], body: { turn: 8 }, chest: { lean: -5, turn: 6, tilt: -5 } },
  // the shaft on the floor, once and again, and then over the head with both hands
  lifts: { armR: right(80, 6), reachR: 0.4, armL: left(-12, 22), legR: [0, 0, -5], legL: [-30, 0, 4], head: [-8, 0, 0], body: { lean: -3 }, chest: { lean: -6 } },
  thumps: { armR: right(40, 6), armL: left(18, 26), legR: [4, 0, -8], legL: [-6, 0, 8], head: [8, 0, 0], body: { lean: 2 }, chest: { lean: 13, y: -0.05 } },
  hoisted: { armR: right(166, 6), reachR: 0.9, handR: [0, 0, -90], armL: left(166, 6), reachL: 0.9, legR: [0, 0, -9], legL: [0, 0, 9], head: [-14, 0, 0], body: {}, chest: { lean: -10, y: 0.02 } },
  pumps: { armR: right(140, 10), reachR: 0.2, handR: [0, 0, -90], armL: left(140, 10), reachL: 0.2, legR: [4, 0, -8], legL: [-6, 0, 8], head: [-6, 0, 0], body: {}, chest: { lean: -2, y: -0.05 } },
  // to attention, with the barrel up and the other hand at the brow. With one in each hand both barrels go up, and then into the air
  salutes: { both: { armR: right(104, 48) }, armR: right(108, 14), armL: left(124, -12), reachL: 0.8, legR: [0, 0, 0], legL: [0, 0, 0], head: [-6, 0, 0], body: {}, chest: { lean: -8, y: 0.02 } },
  dismissed: { both: { armR: right(166, 22), reachR: 0.8 }, armR: right(108, 14), armL: left(100, 34), reachL: 0.8, legR: [0, 0, -4], legL: [-10, 0, 4], head: [6, -10, 0], body: {}, chest: { lean: 2, turn: -8 } },

  // General Grievous, with a lightsaber in each of four hands. Only the outer ones go round, clear of his arms and his head
  bared: { ...four(-100, 14), head: [-14, 0, 0], ...stalk(-8, 12, -16), chest: { lean: -10 } },
  // one step after another, lower each time
  milling: { ...four(-106, -10, 20), head: [-14, 0, 0], ...stalk(14, 32, -30), chest: { turn: -10, lean: 4 } },
  millsOn: { ...four(-107, -10, 20), head: [-16, 0, 0], ...stalk(20, -30, 34), chest: { turn: 10, lean: 6 } },
  milled: { ...four(-108, -10, 20), head: [-18, 0, 0], ...stalk(28, 36, -34), chest: { turn: 0, lean: 10 } },
  // open like the claws of a crab, and shut; and torn open again
  spread: { ...four(-84, 40, -40, 20), ...pair("arm", -84, -46), head: [-14, 0, 0], ...stalk(-10, -14, 18), chest: { lean: -12 } },
  snapped: { ...four(-80, -56, 25, 30), ...pair("arm", -80, 24), head: [-16, 0, 0], ...stalk(26, 34, -32), chest: { lean: 12 } },
  riven: { ...four(-48, 26, -30, 10), ...pair("arm", -48, -46), head: [-18, 0, 0], ...stalk(18, 34, -32), chest: { lean: -6 } },
  crouched: { ...four(-10, 66), head: [-26, 0, 0], ...stalk(34, 28, -28), chest: { lean: 12 } },
  pouncing: { ...four(-165, -20), ...pair("arm", -165, -20), head: [-6, 0, 0], ...stalk(-10, 30, 44), chest: { lean: -13 } },
  // like a spider on whatever it caught
  pounced: { ...four(-26, -5, 20), ...pair("arm", -26, -30), head: [-24, 0, 0], ...stalk(34, 38, -34), chest: { lean: 13 } },
  sniffs: { ...four(-34, 10, 20), ...pair("arm", -34, -24), head: [-20, 34, 6], ...stalk(26, 34, -30), chest: { lean: 6, turn: 12 } },
  caged: { ...four(-98, -46, 20, 65), head: [-4, 0, 0], ...stalk(6, 26, -24), chest: { lean: 8 } },
  jarred: { ...four(-108, -40, 26, 60), head: [4, 10, 5], ...stalk(-12, -20, 14), chest: { lean: -8, turn: 10 } },
  // he laughs with all of him, and it is too much for his lungs again
  fanned: { ...four(-112, 5, 25), ...pair("arm", -112, -34), head: [-8, 0, 0], ...stalk(-4, 8, -10), chest: { lean: 0 } },
  laughs: { ...four(-122, 0, 25), ...pair("arm", -122, -40), head: [-26, 0, 5], ...stalk(-12, 6, -12), chest: { lean: -14 } },
  chokes: { ...four(-28, 34, 40), armR: -98, handR: 0, head: [16, 12, 0], ...stalk(26, 20, -16, { turn: 8 }), chest: { lean: 6 } },
  coughs: { ...four(-22, 38, 40), armR: -108, handR: 0, head: [30, 12, 0], ...stalk(35, 22, -18, { turn: 8 }), chest: { lean: 14 } },

  // figures that stretch: what stretchR and the others are is in stretch.js
  // the arm is pulled out behind it first: that is what tells you what comes
  drawnOut: { armR: right(-52, 12), stretchR: [-0.5, -0.1, -1.5], armL: left(62, 8), legR: [22, 0, -3], legL: [-24, 0, 3], head: [0, 18, 0], squash: -0.06, body: { turn: -8, lean: -5 }, chest: { turn: -18, lean: -7 } },
  longPunch: { armR: right(47, -4), stretchR: [0.4, 0.95, 4.1], growR: 0.35, armL: left(-44, 30), legR: [-34, 0, -3], legL: [36, 0, 3], head: [0, -8, 0], squash: 0.04, body: { lean: 6 }, chest: { turn: 18, lean: 12 } },
  // it comes back faster than it left, and knocks it back a little
  snapsBack: { armR: right(84, 18), stretchR: [0, 0, 0], armL: left(30, 34), legR: [-20, 0, -4], legL: [14, 0, 4], head: [6, 8, 4], squash: -0.12, body: { lean: -8 }, chest: { turn: -10, lean: -8 } },

  // out to the side, round in front, and across. In between it has to pass the front, or it would go through the figure
  whipOut: { armR: right(34, 46), stretchR: [-2.5, 0.5, -0.9], armL: left(40, -10), legR: [14, 0, -7], legL: [-16, 0, 7], head: [0, -22, 0], body: { turn: -6 }, chest: { turn: -18, lean: 2 } },
  whipRound: { armR: right(46, 16), stretchR: [-0.7, 0.85, 4.2], growR: 0.2, armL: left(-10, 40), legR: [-18, 0, -8], legL: [18, 0, 8], head: [0, 0, 0], body: { lean: 4 }, chest: { turn: 4, lean: 8 } },
  whipAcross: { armR: right(44, -30), stretchR: [3.3, 0.5, 2.3], armL: left(-46, 46), legR: [-28, 0, -8], legL: [30, 0, 8], head: [0, 24, 0], body: { turn: 8, lean: 4 }, chest: { turn: 18, lean: 10 } },

  // one very large hand, from very high up
  hoistsHand: { armR: right(138, 8), stretchR: [0.1, 1.7, -0.5], growR: 1.9, armL: left(40, 30), legR: [16, 0, -8], legL: [-18, 0, 8], head: [-14, -6, 0], squash: -0.1, body: { lean: -6 }, chest: { lean: -12, tilt: 4 } },
  dropsHand: { armR: right(62, -6), stretchR: [0.4, 1.05, 2.95], growR: 2.3, armL: left(-50, 42), legR: [-38, 0, -8], legL: [38, 0, 8], head: [8, 0, 0], squash: -0.08, body: { lean: 10 }, chest: { turn: 14, lean: 14, y: -0.05 } },

  // two very large hands, wide open, and whatever is between them. The arms go round it, or they would go through
  clapOpen: { armR: right(58, 46), stretchR: [-2.3, 1, 0.9], growR: 2.2, armL: left(58, 46), stretchL: [2.3, 1, 0.9], growL: 2.2, legR: [10, 0, -8], legL: [-12, 0, 8], head: [-8, 0, 0], squash: 0.08, body: { lean: -5 }, chest: { lean: -10 } },
  clapShut: { armR: right(50, 14), stretchR: [-0.3, 0.95, 2.95], growR: 3, armL: left(50, 14), stretchL: [0.3, 0.95, 2.95], growL: 3, legR: [-30, 0, -8], legL: [30, 0, 8], head: [6, 0, 0], squash: -0.08, body: { lean: 6 }, chest: { lean: 12 } },
  clapRings: { armR: right(50, 30), stretchR: [-1.25, 1.05, 2.6], growR: 2.4, armL: left(50, 30), stretchL: [1.25, 1.05, 2.6], growL: 2.4, legR: [-24, 0, -8], legL: [24, 0, 8], head: [0, 0, 5], body: { lean: 2 }, chest: { lean: 4 } },

  // up on long legs, a step, and down on them
  towers: { armR: right(20, 48), armL: left(20, 48), longR: 1.9, longL: 1.9, legR: [4, 0, -4], legL: [-4, 0, 4], head: [8, 0, 0], squash: 0.1, body: {}, chest: { lean: 8 } },
  lifts1: { armR: right(-26, 44), armL: left(60, 44), longR: 0.9, longL: 2.1, legR: [-64, 0, -4], legL: [6, 0, 4], head: [8, 0, 0], body: { lean: -4 }, chest: { lean: 10, turn: -10 } },
  stomps: { armR: right(46, 46), armL: left(-30, 46), longR: 2.05, longL: 1.7, legR: [-42, 0, -4], legL: [26, 0, 4], head: [8, 0, 0], squash: -0.08, body: { lean: 8 }, chest: { lean: 14, turn: 10 } },

  // nothing of it is left to hit
  flat: { armR: right(4, 48), armL: left(4, 48), stretchR: [-0.35, 0, 0], stretchL: [0.35, 0, 0], legR: [0, 0, -14], legL: [0, 0, 14], head: [0, 0, 0], squash: -0.76 },
  flatter: { armR: right(4, 48), armL: left(4, 48), stretchR: [-0.7, 0, -0.1], stretchL: [0.7, 0, -0.1], legR: [0, 0, -14], legL: [0, 0, 14], head: [0, 10, 0], squash: -0.84 },
  popsUp: { armR: right(150, 12), armL: left(150, 12), legR: [0, 0, 0], legL: [0, 0, 0], neck: [0, 0.35, 0], squash: 0.38, body: { y: 0.35 } },
  jellied: { armR: right(24, 34), armL: left(24, 34), legR: [0, 0, -6], legL: [0, 0, 6], squash: -0.16 },

  // the head goes with the blow, and the rest finds out later
  headGone: { armR: right(60, 40), stretchR: [-0.3, 0.2, 0.8], armL: left(66, 40), stretchL: [0.3, 0.2, 0.8], neck: [0.25, 0.25, -1.7], legR: [-30, 0, -5], legL: [-16, 0, 5], head: [-8, -14, 0], body: { lean: -8 }, chest: { lean: -8 } },
  headBack: { armR: right(-20, 44), armL: left(-20, 44), neck: [-0.1, 0.1, 0.85], legR: [14, 0, -5], legL: [-14, 0, 5], head: [8, 12, 0], squash: -0.08, body: { lean: 4 }, chest: { lean: 10 } },

  gathersUp: { armR: right(-30, 20), armL: left(-30, 20), legR: [10, 0, -5], legL: [-12, 0, 5], head: [8, 0, 0], squash: -0.38, chest: { lean: 12 } },
  allUp: { armR: right(150, 20), stretchR: [-0.7, 1.9, 0], armL: left(150, 20), stretchL: [0.7, 1.9, 0], neck: [0, 0.55, 0], legR: [0, 0, -8], legL: [0, 0, 8], head: [-6, 0, 0], squash: 0.14, chest: { lean: -8 } },
  swaysR: { armR: right(150, 20), stretchR: [-1.9, 1.3, 0], armL: left(150, 20), stretchL: [-0.7, 1.9, 0], neck: [-0.45, 0.5, 0], legR: [0, 0, -8], legL: [0, 0, 8], head: [0, -10, 5], body: { tilt: 3 }, chest: { tilt: 8 } },
  swaysL: { armR: right(150, 20), stretchR: [0.7, 1.9, 0], armL: left(150, 20), stretchL: [1.9, 1.3, 0], neck: [0.45, 0.5, 0], legR: [0, 0, -8], legL: [0, 0, 8], head: [0, 10, -5], body: { tilt: -3 }, chest: { tilt: -8 } },
  falling: { armR: right(160, 34), stretchR: [-0.2, 1.2, 0], armL: left(160, 34), stretchL: [0.2, 1.2, 0], legR: [10, 0, -10], legL: [-10, 0, 10], neck: [0, 0.4, 0], squash: 0.3 }
};

// A move goes through poses: [when it is reached, 0 to 1; pose; extra body movement]. It
// starts from wherever the figure is and ends back at rest. With `weapon` it is done with the hand that
// has the weapon, and one with `four` is for General Grievous alone. The body swings through the poses, as in motion.js, and
// hops back at the end. With `whirls` his outer blades go round meanwhile: [from, to, how many turns].
// In `throws` are the seconds after which something leaves the hand, and after which there is one in it again.
// A blow lands 0.3 seconds after it began: the sounds, and whoever falls by it, go by that. Guns go off by SHOTS in shiningItems.js,
// and repulsors by jets.js.
export const MOVES = {
  chop: { seconds: 0.85, steps: [[0.18, "jab", { z: 0.8 }], [0.42, "strike", { z: 1.5 }], [0.66, "strike", { z: 1.5 }]] },
  kick: { seconds: 0.9, steps: [[0.15, "ducked", { z: 0.1 }], [0.38, "kick", { z: 1.4, y: 0.6 }], [0.46, "kick", { z: 1.5, y: 0.6 }], [0.62, "landed", { z: 1.5 }], [0.74, "landed", { z: 1.5 }]] },
  spinjitzu: { seconds: 1.05, steps: [[0.14, "coiled", { turn: -60 }], [0.52, "cyclone", { z: 1.5, y: 0.14, turn: 1080 }], [0.62, "unwound", { z: 1.5, turn: 1080 }], [0.78, "unwound", { z: 1.5, turn: 1080 }]] },
  // spinjitzu on the spot, to show off
  twirl: { seconds: 1.5, steps: [[0.12, "coiled", { turn: -60 }], [0.46, "cyclone", { y: 0.6, turn: 1080, lean: 0 }], [0.58, "crane", { turn: 1080 }], [0.86, "crane", { turn: 1080 }]] },
  hit: { seconds: 0.8, steps: [[0.16, "hurt", { z: -0.4, y: 0.16 }], [0.34, "staggers", { z: -0.5 }], [0.6, "reels", { z: -0.35 }]] },
  guard: { seconds: 0.75, steps: [[0.17, "guard"], [0.32, "jolted", { z: -0.25 }], [0.66, "guard", { z: -0.25 }]] },
  cheer: { seconds: 1.55, steps: [[0.1, "ducked"], [0.26, "leaps", { y: 0.9 }], [0.36, "landed"], [0.48, "whoops", { y: 0.2 }], [0.6, "whoopsToo", { y: 0.2 }], [0.72, "cheer"], [0.86, "cheer"]] },
  land: { seconds: 1, from: { y: 4.5, turn: -720 }, steps: [[0.32, "touchdown", { y: 0, turn: 0 }], [0.52, "touchdown"], [0.76, "risen"]] },

  // for who is made of rubber: from its place, since the arm or the leg goes there alone
  farPunch: { seconds: 0.95, steps: [[0.16, "farDrawn", { z: -0.1 }], [0.32, "reachesFar", { z: 0.3 }], [0.5, "reachesFar", { z: 0.3 }], [0.68, "farBack", { z: 0.1 }]] },
  farKick: { seconds: 0.95, steps: [[0.16, "footBack"], [0.32, "footFar"], [0.5, "footFar"], [0.7, "landed"]] },
  stepOver: { seconds: 0.85, steps: [[0.2, "stepsOver"], [0.6, "stepsOver"], [0.8, "pressed"]] },
  springs: { seconds: 1.6, steps: [[0.1, "pressed"], [0.26, "allOfIt", { y: 0.3 }], [0.38, "pressed"], [0.54, "allOfIt", { y: 0.3 }], [0.66, "allOfIt"], [0.86, "allOfIt"]] },

  slash: { weapon: true, seconds: 0.85, steps: [[0.19, "swungBack", { z: 0.1 }], [0.41, "cut", { z: 1.5 }], [0.7, "cut", { z: 1.5 }]] },
  stab: { weapon: true, seconds: 0.9, steps: [[0.19, "drawnBack", { z: -0.2 }], [0.38, "stab", { z: 1.5 }], [0.54, "stab", { z: 1.5 }], [0.72, "pulledOut", { z: 1.1 }]] },
  smash: { weapon: true, seconds: 1, steps: [[0.2, "overhead", { z: 0.5, y: 0.7 }], [0.34, "smashed", { z: 1.4 }], [0.41, "smashed", { z: 1.4, y: 0.12 }], [0.48, "smashed", { z: 1.4 }], [0.74, "smashed", { z: 1.4 }]] },
  bash: { weapon: true, seconds: 0.9, steps: [[0.18, "braced", { z: -0.2 }], [0.38, "bash", { z: 1.4 }], [0.52, "bash", { z: 1.4 }], [0.72, "shoved", { z: 1.7 }]] },
  whirl: { weapon: true, seconds: 1.1, steps: [[0.12, "wheels", { z: -0.1 }], [0.32, "drives", { z: 1.1 }], [0.52, "drivenIn", { z: 1.5 }], [0.74, "drivenIn", { z: 1.5 }]] },
  sweep: { weapon: true, seconds: 1.05, steps: [[0.16, "swept", { turn: 60 }], [0.5, "swept", { turn: -360, z: 1.4 }], [0.74, "swept", { turn: -360, z: 1.4 }]] },
  whirlGuard: { weapon: true, seconds: 0.85, steps: [[0.13, "wheels"], [0.72, "screens", { z: -0.2 }]] },
  flourish: { weapon: true, seconds: 1.6, steps: [[0.1, "wheels"], [0.4, "aloft", { y: 0.15 }], [0.6, "trails"], [0.86, "trails"]] },
  shoot: { weapon: true, seconds: 0.95, steps: [[0.17, "aim"], [0.25, "recoil", { z: -0.12 }], [0.38, "aim", { z: -0.12 }], [0.47, "recoil", { z: -0.26 }], [0.76, "smokes", { z: -0.2 }]] },
  shootLow: { weapon: true, seconds: 0.95, steps: [[0.17, "hipAim"], [0.25, "hipRecoil", { z: -0.16 }], [0.38, "hipAim", { z: -0.16 }], [0.47, "hipRecoil", { z: -0.36 }], [0.76, "winded", { z: -0.36 }]] },
  loose: { weapon: true, seconds: 0.95, steps: [[0.2, "drawn"], [0.28, "drawn"], [0.35, "loosed"], [0.74, "loosed"]] },
  cast: { weapon: true, seconds: 0.95, steps: [[0.17, "gather", { z: -0.1 }], [0.34, "cast", { z: 0.35 }], [0.56, "cast", { z: 0.35 }], [0.74, "spent", { z: 0.15 }]] },
  // what they throw leaves the hand: see throws.js
  throw: { weapon: true, seconds: 1.35, flies: "lobbed", throws: [[0.27, 0.86]], steps: [[0.14, "cocked", { z: -0.15 }], [0.26, "thrown", { z: 0.4 }], [0.46, "thrown", { z: 0.4 }], [0.64, "behindBack", { z: 0.2 }], [0.8, "another", { z: 0.1 }]] },
  volley: { weapon: true, seconds: 1.3, flies: "straight", throws: [[0.21, 0.34], [0.45, 0.59], [0.74, 1.05]], steps: [[0.09, "fromBelt"], [0.18, "flicked", { z: 0.15 }], [0.27, "fromBelt", { z: 0.15 }], [0.37, "flicked", { z: 0.3 }], [0.46, "fromBelt", { z: 0.2 }], [0.58, "flung", { z: 0.5 }], [0.7, "flung", { z: 0.5 }], [0.8, "fromBelt", { z: 0.2 }]] },
  fetch: { weapon: true, seconds: 1.45, flies: "returns", throws: [[0.27, 0.83]], steps: [[0.13, "cocked", { z: -0.15 }], [0.235, "thrown", { z: 0.3 }], [0.36, "awaits", { z: 0.1 }], [0.5, "awaits", { z: 0.1 }], [0.62, "catches", { z: 0.1 }], [0.74, "caught", { z: -0.15 }], [0.84, "caught", { z: -0.15 }]] },
  parry: { weapon: true, seconds: 0.75, steps: [[0.17, "parry"], [0.36, "parried", { z: -0.15 }], [0.66, "parried", { z: -0.15 }]] },
  cover: { weapon: true, seconds: 0.85, steps: [[0.15, "cover"], [0.28, "shaken", { z: -0.25 }], [0.46, "cover", { z: -0.25 }], [0.72, "peeps", { z: -0.2 }]] },
  raise: { weapon: true, seconds: 1.4, steps: [[0.16, "dips"], [0.32, "raised", { y: 0.4 }], [0.46, "raised"], [0.55, "shakes"], [0.64, "raised"], [0.86, "raised"]] },
  hoist: { weapon: true, seconds: 1.6, steps: [[0.1, "lifts"], [0.18, "thumps"], [0.28, "lifts"], [0.36, "thumps"], [0.52, "hoisted", { y: 0.4 }], [0.62, "pumps"], [0.72, "hoisted", { y: 0.15 }], [0.86, "hoisted"]] },
  salute: { weapon: true, seconds: 1.4, steps: [[0.12, "salutes", { y: 0.15 }], [0.24, "salutes"], [0.6, "salutes"], [0.74, "dismissed"], [0.84, "dismissed"]] },

  // General Grievous's, with `four` arms: he comes on with the outer blades going round like saws, shuts all of them like scissors, or leaps
  buzzsaw: { four: true, whirls: [0.05, 0.84, 4], seconds: 1.2, steps: [[0.11, "bared", { z: -0.1 }], [0.27, "milling", { z: 0.8 }], [0.44, "millsOn", { z: 1.2 }], [0.6, "milled", { z: 1.5 }], [0.84, "milled", { z: 1.5 }]] },
  crosscut: { four: true, seconds: 1, steps: [[0.18, "spread"], [0.34, "snapped", { z: 1.35 }], [0.5, "snapped", { z: 1.35 }], [0.62, "riven", { z: 1.35 }], [0.8, "riven", { z: 1.35 }]] },
  pounce: { four: true, seconds: 1.15, steps: [[0.12, "crouched", { z: -0.1 }], [0.25, "pouncing", { y: 1.3, z: 0.8 }], [0.36, "pounced", { z: 1.3 }], [0.56, "pounced", { z: 1.3 }], [0.8, "sniffs", { z: 1.3 }]] },
  cage: { four: true, seconds: 0.85, steps: [[0.16, "caged"], [0.32, "jarred", { z: -0.3 }], [0.54, "caged", { z: -0.3 }], [0.76, "riven", { z: -0.2 }]] },
  gloat: { four: true, whirls: [0.06, 0.6, 5], seconds: 2, steps: [[0.14, "fanned", { y: 0.3 }], [0.21, "laughs"], [0.28, "fanned"], [0.35, "laughs"], [0.42, "fanned"], [0.5, "laughs"], [0.62, "chokes"], [0.68, "coughs"], [0.75, "chokes"], [0.81, "coughs"], [0.88, "chokes"]] },

  // for figures that stretch, with empty hands
  snap: { seconds: 1.05, steps: [[0.17, "drawnOut", { z: -0.15 }], [0.31, "longPunch", { z: 0.25 }], [0.45, "longPunch", { z: 0.25 }], [0.6, "snapsBack", { z: -0.1 }], [0.74, "jellied"]] },
  whip: { seconds: 1.15, steps: [[0.16, "whipOut"], [0.29, "whipRound", { z: 0.15 }], [0.42, "whipAcross", { z: 0.15 }], [0.56, "whipAcross", { z: 0.15 }], [0.76, "jellied"]] },
  hammer: { seconds: 1.25, steps: [[0.17, "hoistsHand", { z: -0.1 }], [0.28, "dropsHand", { z: 0.2 }], [0.5, "dropsHand", { z: 0.2 }], [0.7, "snapsBack"], [0.82, "jellied"]] },
  clap: { seconds: 1.3, steps: [[0.16, "clapOpen", { z: -0.1 }], [0.26, "clapShut", { z: 0.2 }], [0.42, "clapShut", { z: 0.2 }], [0.54, "clapRings", { z: 0.1 }], [0.74, "jellied"]] },
  stilts: { seconds: 1.5, steps: [[0.1, "towers"], [0.16, "lifts1", { z: 0.2 }], [0.215, "stomps", { z: 0.9 }], [0.42, "stomps", { z: 0.9 }], [0.58, "towers", { z: 0.7 }], [0.8, "jellied", { z: 0.4 }]] },
  splat: { seconds: 1.05, steps: [[0.14, "flat"], [0.28, "flatter", { z: -0.12 }], [0.52, "flat", { z: -0.12 }], [0.68, "popsUp"], [0.84, "jellied"]] },
  boggle: { seconds: 1, steps: [[0.17, "headGone", { z: -0.35 }], [0.32, "headGone", { z: -0.4 }], [0.5, "headBack", { z: -0.3 }], [0.7, "jellied", { z: -0.2 }]] },
  sway: { seconds: 2, steps: [[0.12, "gathersUp"], [0.28, "allUp", { y: 0.25 }], [0.42, "swaysR"], [0.56, "swaysL"], [0.7, "swaysR"], [0.84, "allUp"]] },
  arrive: { seconds: 1.3, from: { y: 5 }, steps: [[0.24, "falling", { y: 0.4 }], [0.34, "flatter", { y: 0 }], [0.5, "flat"], [0.64, "popsUp"], [0.8, "jellied"]] }
};

// ---------- the other hand ----------

// Everything on the other side: what is right becomes left, and what goes to one side goes to the other
const PLACES = /^(stretch[RL]|neck)$/;
const SAME = /^(squash|(grow|long)[RL])$/;
const swapped = name => name.replace(/[RL]$/, side => (side === "R" ? "L" : "R"));
function mirrored(pose) {
  return Object.fromEntries(Object.entries(pose).map(([name, value]) => {
    if (name === "body" || name === "chest") return [name, { ...value, ...(value.turn && { turn: -value.turn }), ...(value.tilt && { tilt: -value.tilt }) }];
    if (SAME.test(name)) return [swapped(name), value];
    const [x, y, z] = angles(value);
    // a place goes to the other side, an angle turns the other way
    return [swapped(name), PLACES.test(name) ? [-x, y, z] : [x, -y, -z]];
  }));
}

// The moves that begin with one side. Each has a twin, `snapLeft` to `snap`, and they take turns, so nobody has a favourite hand
export const SIDED = ["snap", "whip", "hammer", "stilts", "boggle", "sway"];
for (const name of SIDED) {
  const steps = MOVES[name].steps.map(([when, pose, extra]) => {
    POSES[`${pose}Left`] ??= mirrored(POSES[pose]);
    return [when, `${pose}Left`, extra];
  });
  MOVES[`${name}Left`] = { ...MOVES[name], steps };
}

const turned = new THREE.Euler(0, 0, 0, "YXZ");
const whole = new THREE.Quaternion();
// from the middle to the outer edge of a foot, for whoever has none that were measured
const FOOT = 0.4;
// off the floor by this much, it does not matter any more how the feet are held
const AIRBORNE = 0.3;

const poseOf = (name, extra) => ({ ...POSES[name], body: { ...POSES[name].body, ...extra } });

// Between two poses of General Grievous his feet have to stay on the floor as well. So what `stalk` did to his body is taken off
// before anything is mixed, and what comes out stands on its feet again
const standsBy = ({ legR, legL, body = {} }) => {
  const lean = body.lean ?? 0;
  return stalk(lean, angles(legR)[0] + lean, angles(legL)[0] + lean).body;
};
const moved = (pose, { y, z }, by) => ({ ...pose, body: { ...pose.body, y: (pose.body?.y ?? 0) + by * y, z: (pose.body?.z ?? 0) + by * z } });
const offFeet = pose => moved(pose, standsBy(pose), -1);
const onFeet = pose => moved(pose, standsBy(pose), 1);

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
  const { armR, armL, handR, handL, legR, legL, reachR, reachL, head, body, chest, stretch = {} } = held;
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
    chest: mirrored(chest),
    stretch: { armR: stretch.armL, armL: stretch.armR, bowR: stretch.bowL, bowL: stretch.bowR, legR: stretch.legL, legL: stretch.legR, torso: stretch.torso }
  };
}

// `delta` is the seconds since the pose before, for what stretches; without it nothing swings after
export function applyPose(figure, pose, delta = 0) {
  const { bones } = figure;
  stretchLimbs(figure, pose.stretch);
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
  carryHands(figure);
  bendHoses(figure);
  const { x = 0, y = 0, z = 0, turn = 0, lean = 0, tilt = 0 } = pose.body ?? {};
  whole.setFromEuler(turned.set(radians(lean), 0, radians(tilt)));
  // it stands on what is lowest of its feet; without this one would go into the floor, or both would hang above it
  const lift = liftOf(figure, whole) ?? Math.abs(Math.sin(radians(tilt))) * FOOT;
  // in the air only legs that got longer still count, or they would hang down into the floor
  const longer = Math.max(0, figure.stretched?.legR ?? 0, figure.stretched?.legL ?? 0);
  figure.body.position.set(x, y + THREE.MathUtils.lerp(lift, longer, THREE.MathUtils.smoothstep(y, 0, AIRBORNE)), z);
  figure.body.rotation.set(radians(lean), radians(turn), radians(tilt), "YXZ");
  stretch(figure, pose, delta);
}

// how high it hops on the way back
const HOPS = 0.28;
const HANDS = ["handR", "handL", "handR2", "handL2"];
// a whole number of turns is where it began
const turnsOf = angle => Math.trunc((angle ?? 0) / 360) * 360;
export function unturned(pose, last = pose) {
  const settled = { ...pose, body: { ...pose.body, turn: (pose.body?.turn ?? 0) - turnsOf(last.body?.turn) } };
  for (const hand of HANDS) if (last[hand]) settled[hand] = angles(pose[hand]).map((angle, axis) => angle - turnsOf(angles(last[hand])[axis]));
  return settled;
}

// Where a move is at a moment, or null once it is over. The weapon is what the figure fights with, if anything
export function movePose(name, elapsed, start, end, weapon) {
  const { steps, seconds, from, four: his, whirls, weapon: held } = MOVES[name];
  if (elapsed >= seconds) return null;
  if (his) [start, end] = [offFeet(start), offFeet(end)];
  const keys = steps.map(([when, pose, extra], at) => {
    const begins = at === 0 ? 0 : steps[at - 1][0];
    const { both, ...one } = his ? offFeet(POSES[pose]) : POSES[pose];
    const target = { ...one, ...(weapon?.hand === "both" ? both : null), body: { ...one.body, ...extra } };
    return { pose: held && weapon ? wield(target, weapon) : target, begins: begins * seconds, takes: (when - begins) * seconds };
  });
  let pose = follow(from ? poseOf("cyclone", from) : start, keys, elapsed);
  const ends = steps.at(-1)[0] * seconds;
  if (elapsed > ends) {
    const back = (elapsed - ends) / (seconds - ends);
    const far = Math.abs((pose.body.z ?? 0) - (end.body?.z ?? 0));
    pose = mixPoses(unturned(pose, keys.at(-1).pose), end, ease(back));
    // feet that slide back look like a toy that is pushed. The further it has to go, the higher
    pose.body.y += Math.sin(back * Math.PI) * HOPS * Math.min(1, far);
  }
  if (whirls) {
    const [begins, stops, turns] = whirls;
    const round = 360 * turns * ease(THREE.MathUtils.clamp((elapsed / seconds - begins) / (stops - begins), 0, 1));
    for (const [hand, way] of [["handR2", -1], ["handL2", 1]]) pose[hand] = [0, 0, angles(pose[hand])[2] + way * round];
  }
  return his ? onFeet(pose) : pose;
}
