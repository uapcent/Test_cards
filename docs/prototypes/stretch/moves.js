// What stretchy figures do, for all of them. In the site these go into POSES and MOVES in src/lib/three/poses.js, and `elastic`
// into personalities.js. See stretch.js for what stretchR and the others are; the rest of a pose is as always.
import { actOut, angles, onTop, wave } from "../../../src/lib/three/motion.js";
import { left, MOVES, POSES, right } from "../../../src/lib/three/poses.js";

Object.assign(POSES, {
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
});

// A blow lands 0.3 seconds after it began, as everywhere: sounds, and whoever falls by it, go by that
Object.assign(MOVES, {
  snap: { seconds: 1.05, steps: [[0.17, "drawnOut", { z: -0.15 }], [0.31, "longPunch", { z: 0.25 }], [0.45, "longPunch", { z: 0.25 }], [0.6, "snapsBack", { z: -0.1 }], [0.74, "jellied"]] },
  whip: { seconds: 1.15, steps: [[0.16, "whipOut"], [0.29, "whipRound", { z: 0.15 }], [0.42, "whipAcross", { z: 0.15 }], [0.56, "whipAcross", { z: 0.15 }], [0.76, "jellied"]] },
  hammer: { seconds: 1.25, steps: [[0.17, "hoistsHand", { z: -0.1 }], [0.28, "dropsHand", { z: 0.2 }], [0.5, "dropsHand", { z: 0.2 }], [0.7, "snapsBack"], [0.82, "jellied"]] },
  clap: { seconds: 1.3, steps: [[0.16, "clapOpen", { z: -0.1 }], [0.26, "clapShut", { z: 0.2 }], [0.42, "clapShut", { z: 0.2 }], [0.54, "clapRings", { z: 0.1 }], [0.74, "jellied"]] },
  stilts: { seconds: 1.7, steps: [[0.1, "gathersUp"], [0.3, "towers"], [0.42, "lifts1", { z: 0.2 }], [0.54, "stomps", { z: 0.9 }], [0.68, "stomps", { z: 0.9 }], [0.84, "jellied", { z: 0.5 }]] },
  splat: { seconds: 1.05, steps: [[0.14, "flat"], [0.28, "flatter", { z: -0.12 }], [0.52, "flat", { z: -0.12 }], [0.68, "popsUp"], [0.84, "jellied"]] },
  boggle: { seconds: 1, steps: [[0.17, "headGone", { z: -0.35 }], [0.32, "headGone", { z: -0.4 }], [0.5, "headBack", { z: -0.3 }], [0.7, "jellied", { z: -0.2 }]] },
  sway: { seconds: 2, steps: [[0.12, "gathersUp"], [0.28, "allUp", { y: 0.25 }], [0.42, "swaysR"], [0.56, "swaysL"], [0.7, "swaysR"], [0.84, "allUp"]] },
  arrive: { seconds: 1.3, from: { y: 5 }, steps: [[0.24, "falling", { y: 0.4 }], [0.34, "flatter", { y: 0 }], [0.5, "flat"], [0.64, "popsUp"], [0.8, "jellied"]] }
});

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

const looks = (y, x = 0, z = 0) => [x, y, z];
const REST = { armR: right(4, 5), armL: left(12, 6), legR: [5, 0, -4], legL: [-7, 0, 5], head: looks(-8), body: { turn: 5, tilt: 2 }, chest: { tilt: -4, turn: -5 } };
const ELASTIC = [
  [0.6, 1.5, REST],
  // an arm has run out of its sleeve; it looks, and reels it in
  [1.3, 0.5, { ...REST, armR: right(14, 12), stretchR: [-0.2, -0.7, 0.35], head: looks(12) }],
  [0.4, 0.9, { ...REST, armR: right(20, 16), stretchR: [-0.3, -0.72, 0.5], head: looks(-34, 7, -5), chest: { tilt: -7, turn: -10, lean: 5 } }],
  [0.22, 0.8, { ...REST, armR: right(62, 14), head: looks(-14), squash: -0.08, chest: { lean: -5, turn: -4 } }],
  // what is over there? Its head goes to see
  [0.6, 0.8, { ...REST, neck: [0, 1.15, 0.1], head: looks(0), body: {}, chest: { lean: -3 } }],
  [0.4, 0.8, { ...REST, neck: [0.5, 1, 0.45], head: looks(58), body: {}, chest: { lean: 2 } }],
  [0.5, 0.8, { ...REST, neck: [-0.5, 1, 0.45], head: looks(-58), body: {}, chest: { lean: 2 } }],
  [0.24, 0.7, { ...REST, head: looks(0, 5), squash: -0.14 }],
  // and a good long stretch
  [0.8, 0.9, { armR: right(150, 26), stretchR: [-0.4, 0.8, 0], armL: left(150, 26), stretchL: [0.4, 0.8, 0], legR: [0, 0, -5], legL: [0, 0, 5], head: looks(0, -8), squash: 0.14, body: {}, chest: { lean: -11 } }],
  [0.35, 0.5, { ...REST, squash: -0.1 }]
];
// how it stands: never quite still, like something on a spring
export function elastic(s, seed = 0) {
  const breath = wave(s, 1.9, seed);
  return onTop(actOut(ELASTIC, s + seed * 3), { armR: right(breath * 2), armL: left(-breath * 2), squash: breath * 0.012, chest: { tilt: wave(s, 1.1, seed) * 1.4 } });
}
