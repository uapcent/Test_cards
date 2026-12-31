import { audio, playUi, voices } from "../../lib/sound.js";

// What is heard of a battle in the arena on the 3D board, one sound for each kind of thing that happens in a beat. Made in code, like
// all sounds of the site (lib/sound.js).

const { tone, noise, thud, crinkle, bell, snap } = voices;

// `at` is in seconds from now
const SOUNDS = {
  swing: at => noise({ at, length: 0.14, from: 700, to: 2800, gain: 0.1, q: 0.7 }),
  hit: at => playUi("strike", { lands: at + 0.09 }),
  // plastic against plastic
  bump: at => {
    snap({ at, gain: 0.26, pitch: 900 });
    thud({ at, gain: 0.3, low: 120 });
  },
  // bricks come apart
  breaks: at => {
    thud({ at, gain: 0.3, low: 110 });
    for (let i = 0; i < 9; i++) snap({ at: at + Math.random() ** 1.5 * 0.45, gain: 0.07 + Math.random() * 0.09, pitch: 700 + Math.random() * 1400 });
  },
  bow: at => {
    tone({ at, freq: 210, glideTo: 120, length: 0.16, gain: 0.16, type: "triangle" });
    noise({ at, length: 0.3, from: 3800, to: 1500, gain: 0.05, q: 2 });
  },
  // something turns in the air
  spins: at => {
    for (let i = 0; i < 4; i++) noise({ at: at + i * 0.09, length: 0.08, from: 900, to: 2000, gain: 0.07, q: 1.5 });
  },
  web: at => noise({ at, length: 0.16, from: 5200, to: 1300, gain: 0.12, q: 1.6 }),
  beam: at => {
    tone({ at, freq: 880, glideTo: 240, length: 0.34, gain: 0.09, type: "sawtooth" });
    noise({ at, length: 0.3, from: 3000, to: 900, gain: 0.08, q: 1.2 });
  },
  flame: at => {
    noise({ at, length: 0.5, from: 320, to: 1000, gain: 0.2, type: "lowpass" });
    crinkle({ at, count: 12, span: 0.5, gain: 0.05, low: 1200, high: 4200 });
  },
  water: at => {
    noise({ at, length: 0.45, from: 2600, to: 600, gain: 0.13, q: 0.6 });
    for (let i = 0; i < 4; i++) tone({ at: at + 0.1 + Math.random() * 0.3, freq: 380 + Math.random() * 500, glideTo: 1100, length: 0.05, gain: 0.03 });
  },
  acid: at => noise({ at, length: 0.6, from: 5200, to: 3200, gain: 0.05, type: "highpass" }),
  smoke: at => noise({ at, length: 0.4, from: 900, to: 300, gain: 0.09, type: "lowpass" }),
  lightning: at => {
    crinkle({ at, count: 22, span: 0.22, gain: 0.2, low: 2200, high: 9500 });
    noise({ at: at + 0.03, length: 0.6, from: 700, to: 70, gain: 0.26, type: "lowpass" });
  },
  explosion: at => {
    noise({ at, length: 0.6, from: 1500, to: 60, gain: 0.4, type: "lowpass" });
    tone({ at, freq: 95, glideTo: 32, length: 0.4, gain: 0.36 });
  },
  ice: at => {
    [1850, 2500, 3300].forEach((freq, i) => bell({ at: at + i * 0.05, freq, length: 0.5, gain: 0.035 }));
    crinkle({ at, count: 8, span: 0.2, gain: 0.07, low: 4500, high: 10000 });
  },
  iceBreaks: at => crinkle({ at, count: 16, span: 0.22, gain: 0.15, low: 3000, high: 9000 }),
  wind: at => noise({ at, length: 0.8, from: 380, to: 1100, gain: 0.12, q: 2.2 }),
  sea: at => noise({ at, length: 0.95, from: 260, to: 1700, gain: 0.17, q: 0.5 }),
  ground: at => {
    noise({ at, length: 0.8, from: 260, to: 70, gain: 0.36, type: "lowpass" });
    SOUNDS.breaks(at + 0.05);
  },
  rises: at => {
    noise({ at, length: 0.3, from: 200, to: 700, gain: 0.12, type: "lowpass" });
    snap({ at: at + 0.25, gain: 0.16 });
  },
  block: () => playUi("block"),
  heal: () => playUi("heal"),
  status: () => playUi("status"),
  gold: at => [1046.5, 1318.5, 1568].forEach((freq, i) => bell({ freq, at: at + i * 0.07, length: 0.9, gain: 0.07 })),
  victory: () => playUi("victory"),
  defeat: () => playUi("defeat"),
  step: at => snap({ at, gain: 0.05, pitch: 620 })
};

// what each event is heard as. What is not here is silent
const HEARD = {
  hurt: "hit",
  damaged: "breaks",
  cracked: "breaks",
  crumbled: "breaks",
  killed: "breaks",
  down: "breaks",
  bumped: "bump",
  thrown: "swing",
  swapped: "web",
  drowned: "water",
  soaked: "water",
  fell: "swing",
  fire: "flame",
  burns: "flame",
  smoke: "smoke",
  acid: "acid",
  pool: "acid",
  frozen: "ice",
  iced: "ice",
  iceForms: "ice",
  thawed: "iceBreaks",
  iceCracks: "iceBreaks",
  iceBreaks: "iceBreaks",
  exploded: "explosion",
  rock: "bump",
  arrived: "rises",
  shielded: "block",
  armored: "block",
  resisted: "block",
  shieldUp: "status",
  boosted: "status",
  repaired: "heal",
  podTaken: "gold",
  podLost: "breaks",
  won: "victory",
  lost: "defeat"
};
const STRUCK = { lightning: "lightning", bombs: "swing", tide: "sea", collapse: "ground", snow: "wind" };
// one step every so many seconds, both feet
const STEP = 0.16;

// What is heard in a beat: [[name, at]], each name once but steps.
//   lookOf    the look of a unit by its id, as in data/tactics-looks.yaml
//   leavesAt  as in three/looks.js
export function heardOf({ events, paths }, lookOf, leavesAt) {
  const heard = new Map();
  const hear = (name, at = 0) => name && !heard.has(name) && heard.set(name, at);
  let steps = 0;
  for (const event of events) {
    if (event.type === "attack") {
      const look = lookOf(event.unit.id);
      const at = leavesAt(look);
      if (look.runs || look.leaps) continue;
      if (look.lightning) hear("lightning", at - 0.05);
      else if (look.pours) hear(look.pours, at - 0.08);
      else if (look.beam) hear("beam", at);
      else if (look.web) hear("web", at);
      else if (look.throws) hear(look.throws === "arrow" ? "bow" : "spins", at);
      else hear("swing", Math.max(0, at - 0.12));
    } else if (event.type === "struck") hear(STRUCK[event.kind]);
    else if (event.type === "rushed") hear("swing");
    else hear(HEARD[event.type]);
    if (paths[event.unit?.id]?.length > 1) steps = Math.max(steps, paths[event.unit.id].length - 1);
  }
  return [...heard, ...Array.from({ length: steps }, (_, i) => ["step", i * STEP])];
}

export function hear(beat, lookOf, leavesAt) {
  if (!audio()) return;
  for (const [name, at] of heardOf(beat, lookOf, leavesAt)) SOUNDS[name](at);
}
export const isSound = name => name in SOUNDS;
