// How the figures move. A pose turns joints away from rest, in degrees: a number is about
// the joint's own axis (an arm or a leg swings forward when negative), a list is x, y, z.
//   body: { y, z, turn, lean, tilt }  moves the whole figure: up, forward, spin, bow, sideways
import * as THREE from "three";

export const POSES = {
  stand: {},
  ready: { armR: -48, armL: -30, legR: 12, legL: -14, head: [0, 8, 0], body: { turn: -10, lean: 3 } },
  guard: { armR: -95, armL: -95, legR: 14, legL: -10, body: { lean: -4 } },
  strike: { armR: -95, armL: 30, legR: 32, legL: -30, head: [0, 14, 0], body: { turn: -22, lean: 12 } },
  windUp: { armR: -165, armL: -40, legR: -8, legL: 14, body: { turn: 24, lean: -8 } },
  kick: { armR: 40, armL: -70, legR: -88, legL: 6, body: { lean: -16, y: 0.25 } },
  cheer: { armR: -165, armL: -165, head: [-10, 0, 0], body: { y: 0.1 } },
  hurt: { armR: 45, armL: 45, legR: -18, legL: -10, head: [18, 0, 0], body: { lean: -20, z: -0.25 } },
  spin: { armR: -80, armL: 80, body: {} }
};

// A move goes through poses: [when it is reached, 0 to 1; pose; extra body movement]. It
// starts from wherever the figure is and ends back at rest.
export const MOVES = {
  chop: { seconds: 0.62, steps: [[0.3, "windUp", { z: 0.3 }], [0.52, "strike", { z: 1.5 }], [0.66, "strike", { z: 1.5 }]] },
  kick: { seconds: 0.62, steps: [[0.25, "ready", { z: 0.4, y: 0.3 }], [0.5, "kick", { z: 1.5 }], [0.64, "kick", { z: 1.5 }]] },
  spinjitzu: { seconds: 0.75, steps: [[0.15, "spin", { turn: 90 }], [0.55, "spin", { z: 1.5, turn: 720 }], [0.8, "ready", { z: 1, turn: 1080 }], [1, "stand", { turn: 1080 }]] },
  // spinjitzu on the spot, to show off
  twirl: { seconds: 1.3, steps: [[0.12, "spin", { turn: 60 }], [0.5, "spin", { y: 0.5, turn: 1080 }], [0.62, "cheer", { turn: 1080 }], [0.85, "cheer", { turn: 1080 }]] },
  hit: { seconds: 0.45, steps: [[0.2, "hurt"], [0.5, "hurt"]] },
  guard: { seconds: 0.5, steps: [[0.2, "guard"], [0.65, "guard"]] },
  cheer: { seconds: 0.6, steps: [[0.3, "cheer", { y: 0.35 }], [0.6, "cheer"]] },
  land: { seconds: 0.6, from: { y: 4.5, turn: -720 }, steps: [[0.55, "ready", { y: 0, turn: 0 }], [0.75, "ready"]] }
};

const BODY = { y: 0, z: 0, turn: 0, lean: 0, tilt: 0 };
const angles = value => (Array.isArray(value) ? value : [value ?? 0, 0, 0]);
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);

const euler = new THREE.Euler();
const turned = new THREE.Quaternion();
const radians = THREE.MathUtils.degToRad;

export const poseOf = (name, extra) => ({ ...POSES[name], body: { ...POSES[name].body, ...extra } });

export function mixPoses(from, to, t) {
  const pose = { body: {} };
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (key === "body") continue;
    const [a, b] = [angles(from[key]), angles(to[key])];
    pose[key] = a.map((value, axis) => mix(value, b[axis], t));
  }
  for (const key of Object.keys(BODY)) pose.body[key] = mix(from.body?.[key] ?? 0, to.body?.[key] ?? 0, t);
  return pose;
}

export function applyPose(figure, pose) {
  for (const [name, bone] of Object.entries(figure.bones)) {
    // a second pair of arms follows the first, a little behind
    const value = angles(pose[name] ?? (name.endsWith("2") ? pose[name.slice(0, -1)] : 0));
    const share = name.endsWith("2") ? 0.6 : 1;
    euler.set(...value.map(angle => radians(angle * share)));
    bone.quaternion.copy(figure.rest[name].quaternion).multiply(turned.setFromEuler(euler));
  }
  const { y, z, turn, lean, tilt } = { ...BODY, ...pose.body };
  figure.body.position.set(0, y, z);
  figure.body.rotation.set(radians(lean), radians(turn), radians(tilt), "YXZ");
}

// Standing still, alive: a slow breath, and a look around now and then
export function idlePose(seconds, seed = 0) {
  const breath = Math.sin(seconds * 2.1 + seed * 1.7);
  const look = Math.sin(seconds * 0.45 + seed * 2.3) ** 5;
  return {
    armR: -8 + breath * 4,
    armL: -8 - breath * 4,
    head: [breath * 1.5, look * 28, 0],
    body: { turn: Math.sin(seconds * 0.6 + seed) * 3, lean: breath * 0.8 }
  };
}

// Where a move is at a moment, or null once it is over
export function movePose(name, elapsed, start, end) {
  const move = MOVES[name];
  const at = elapsed / move.seconds;
  if (at >= 1) return null;
  let before = [0, move.from ? { ...POSES.spin, body: move.from } : start];
  for (const [when, pose, extra] of move.steps) {
    const target = poseOf(pose, extra);
    if (at < when) return mixPoses(before[1], target, ease((at - before[0]) / (when - before[0])));
    before = [when, target];
  }
  // a whole number of turns is where it began
  const settled = { ...before[1], body: { ...before[1].body, turn: (before[1].body.turn ?? 0) % 360 } };
  return mixPoses(settled, end, ease((at - before[0]) / Math.max(1 - before[0], 1e-6)));
}
