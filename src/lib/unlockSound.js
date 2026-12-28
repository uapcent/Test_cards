import { audio } from "./sound.js";
import { soundSettings } from "./soundSettings.js";

// The sounds of the unlock show, twice over: these voices, synthesised like the ones in
// sound.js, which are what the site plays; and, only under `npm run dev`, the game's own
// recordings when they are on this computer (further down).
//
// Every voice takes a kit (an audio context and where to send the sound) and a start time.
// To tune them, use the bench in docs/prototypes/unlock/.

const semitones = n => Math.pow(2, n / 12);
// each landing in a pack is one step higher, on notes that always sound right together
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const stepUp = step => semitones(STEPS[Math.min(step, STEPS.length - 1)]);

export function makeKit(ctx, destination) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const length = Math.floor(ctx.sampleRate * 1.2);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const room = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) room[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.5);
  }
  const out = ctx.createGain();
  out.connect(destination);
  const reverb = ctx.createConvolver();
  reverb.buffer = impulse;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  reverb.connect(wet).connect(out);
  return { ctx, noise, out, reverb };
}

function connect({ ctx, out, reverb }, amp, { wet = 0, pan = 0, panTo = pan, start, length }) {
  let last = amp;
  if (pan || panTo) {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, start);
    panner.pan.linearRampToValueAtTime(panTo, start + length);
    last = amp.connect(panner);
  }
  last.connect(out);
  if (wet) {
    const send = ctx.createGain();
    send.gain.value = wet;
    last.connect(send).connect(reverb);
  }
}

function tone(kit, start, { freq, to, length, gain, attack = 0.002, type = "sine", ...route }) {
  const osc = kit.ctx.createOscillator();
  const amp = kit.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + length);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(amp);
  connect(kit, amp, { ...route, start, length });
  osc.start(start);
  osc.stop(start + length + 0.02);
}

function air(kit, start, { from, to = from, length, gain, attack = 0.001, type = "bandpass", q = 1, ...route }) {
  const source = kit.ctx.createBufferSource();
  source.buffer = kit.noise;
  const filter = kit.ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  const amp = kit.ctx.createGain();
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(amp);
  connect(kit, amp, { ...route, start, length });
  source.start(start, Math.random());
  source.stop(start + length + 0.02);
}

const SPARKLE = { sticker: 0, common: 0, rare: 1, epic: 2, legendary: 3, gold: 4 };

export const voices = {
  // a card dealt onto the table
  deal(kit, t) {
    air(kit, t, { from: 2200, to: 5200, length: 0.07, gain: 0.16, q: 0.7 });
    tone(kit, t + 0.04, { freq: 150, to: 70, length: 0.08, gain: 0.16 });
  },

  // the roster coming up from below, with a soft stop as it settles
  rise(kit, t, { length = 0.8 } = {}) {
    air(kit, t, { from: 220, to: 1100, length, gain: 0.16, attack: length * 0.55, q: 0.8 });
    tone(kit, t, { freq: 62, to: 98, length, gain: 0.2, attack: length * 0.6 });
    tone(kit, t + length * 0.8, { freq: 130, to: 65, length: 0.16, gain: 0.22 });
  },

  // one theme's roster pushing the last one aside, from right to left
  slide(kit, t, { length = 0.65 } = {}) {
    air(kit, t, { from: 500, to: 2400, length, gain: 0.17, attack: length * 0.4, q: 0.8, pan: 0.6, panTo: -0.6 });
    tone(kit, t + length * 0.78, { freq: 130, to: 65, length: 0.16, gain: 0.22 });
  },

  // the portrait appearing: a bright metallic shimmer. Better cards add bells under it.
  appear(kit, t, { tier = "common" } = {}) {
    air(kit, t, { from: 7500, length: 0.06, gain: 0.12, q: 2 });
    tone(kit, t, { freq: 7512, length: 0.16, gain: 0.05, wet: 0.4 });
    tone(kit, t, { freq: 5918, length: 2.2, gain: 0.06, wet: 0.5 });
    tone(kit, t + 0.02, { freq: 4090, length: 1.2, gain: 0.04, wet: 0.4 });
    tone(kit, t, { freq: 1568, length: 1.4, gain: 0.05, wet: 0.5 });
    [784, 988, 1175, 1568].slice(0, SPARKLE[tier]).forEach((freq, i) => {
      tone(kit, t + 0.05 + i * 0.07, { freq, length: 1.1, gain: 0.08, wet: 0.6 });
      tone(kit, t + 0.05 + i * 0.07, { freq: freq * 2.76, length: 0.4, gain: 0.02, wet: 0.6 });
    });
  },

  // the portrait leaving for its slot
  launch(kit, t, { pan = 0 } = {}) {
    air(kit, t, { from: 5200, to: 1300, length: 0.6, gain: 0.4, attack: 0.07, q: 0.7, panTo: pan });
    air(kit, t, { from: 7400, length: 0.2, gain: 0.05, attack: 0.05, q: 3, panTo: pan });
  },

  // the landing, and the reason for all the rest: it touches (a dry click), then is pressed
  // home a tenth of a second later (a sharper click, with a low thump under it)
  land(kit, t, { step = 0, big = false, pan = 0 } = {}) {
    const up = stepUp(step);
    const route = { pan, panTo: pan };
    air(kit, t, { from: 3200, length: 0.018, gain: 0.5, q: 0.9, ...route });
    tone(kit, t, { freq: 2168, length: 0.022, gain: 0.16, attack: 0.001, ...route });

    const home = t + PRESS / 1000;
    air(kit, home, { from: 2600, length: 0.026, gain: 0.7, q: 0.8, ...route });
    tone(kit, home, { freq: 1300 * up, length: 0.07, gain: 0.2, attack: 0.001, wet: 0.15, ...route });
    tone(kit, home, { freq: 2600 * up, length: 0.045, gain: 0.14, attack: 0.001, ...route });
    tone(kit, home, { freq: 234, to: 150, length: 0.06, gain: 0.26, ...route });
    tone(kit, home, { freq: 117, to: 62, length: big ? 0.3 : 0.16, gain: big ? 0.6 : 0.46 });
  },

  // someone you already have: a tap on their slot
  tap(kit, t) {
    air(kit, t, { from: 900, to: 400, length: 0.04, gain: 0.3, type: "lowpass" });
    tone(kit, t, { freq: 210, to: 120, length: 0.09, gain: 0.24 });
  },

  // a group of a minikit starting to slide into its place
  spring(kit, t) {
    tone(kit, t, { freq: 190, to: 620, length: 0.2, gain: 0.12, type: "triangle" });
    tone(kit, t, { freq: 380, to: 1240, length: 0.14, gain: 0.04 });
    air(kit, t, { from: 900, to: 2600, length: 0.18, gain: 0.05, attack: 0.05 });
  },

  // a minikit that is not finished yet
  unfinished(kit, t) {
    [196, 146.83].forEach((freq, i) => {
      tone(kit, t + i * 0.2, { freq, length: 0.45, gain: 0.16, attack: 0.02, type: "triangle", wet: 0.3 });
      tone(kit, t + i * 0.2, { freq: freq / 2, length: 0.5, gain: 0.14, attack: 0.02 });
    });
  },

  // a finished minikit flying apart, and its studs falling after
  burst(kit, t) {
    air(kit, t, { from: 1800, to: 160, length: 0.45, gain: 0.55, type: "lowpass", wet: 0.3 });
    tone(kit, t, { freq: 150, to: 42, length: 0.4, gain: 0.5 });
    for (let i = 0; i < 16; i++) {
      const freq = 2100 * semitones([0, 4, 7, 12][i % 4]);
      tone(kit, t + 0.22 + i * 0.075, { freq, length: 0.12, gain: 0.05, pan: Math.sin(i * 2.4) * 0.6, wet: 0.3 });
    }
  },

  // a whole theme finished, or a minikit
  fanfare(kit, t) {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const at = t + i * 0.1;
      const length = i === 4 ? 1.6 : 0.8;
      tone(kit, at, { freq, length, gain: 0.13, wet: 0.6 });
      tone(kit, at, { freq: freq * 2.76, length: length * 0.4, gain: 0.03, wet: 0.6 });
      tone(kit, at, { freq: freq / 2, length, gain: 0.06, attack: 0.03, wet: 0.4 });
    });
    air(kit, t + 0.4, { from: 6000, to: 9500, length: 0.7, gain: 0.05, attack: 0.15, wet: 0.4 });
  }
};
// a group of a minikit lands, and one goes on or off while a kit is taken apart: the same click, but the game has another
// recording for each
voices.panel = voices.land;
voices.form = voices.land;

// how long after touching the slot the portrait is pressed home, in milliseconds
export const PRESS = 100;

// ---------- the game's own recordings ----------
//
// The real sounds of LEGO Star Wars: The Complete Saga, from
// docs/prototypes/unlock/game-audio/. They are copyrighted, so git ignores that folder and a
// build never looks for it: they are only ever heard on the owner's computer. Everywhere
// else the voices above play, and there is no music. Each was matched to the unlock in
// the reference video by its frequencies: CHAR_ICON_APP is the portrait appearing,
// CHAR_ICON_SLIDE the flight and LEGOCLICKS1 the landing. The others are picked from the
// same game for moments its own unlock does not have. The gains keep the video's balance
// between effects and music.
//
// Those of the minikits are the ones the game itself uses, by the names in openspec/changes/add-minikits/design.md, except
// the burst: its Explode1 is not in the packs, so another explosion stands in.
//   files    one is picked at random
//   fadeAt   cuts it short, in milliseconds
//   also     another sound with it, [name, how many milliseconds later]
const RECORDINGS = {
  appear: { files: ["CHAR_ICON_APP.WAV"], gain: 0.45 },
  launch: { files: ["CHAR_ICON_SLIDE.WAV"], gain: 0.4 },
  land: { files: ["LEGOCLICKS1.WAV"], gain: 0.5 },
  deal: { files: ["LEGOSMALL_1.WAV", "LEGOSMALL_2.WAV", "LEGOSMALL_3.WAV", "LEGOSMALL_4.WAV"], gain: 0.4 },
  slide: { files: ["WIPESCREEN.WAV"], gain: 0.3 },
  tap: { files: ["MENUNOENTRY.WAV"], gain: 0.25 },
  fanfare: { files: ["TRUEJEDI_100PC.WAV"], gain: 0.55 },
  spring: { files: ["figures/JP_ANA_JUMP.WAV"], gain: 0.35 },
  panel: { files: ["MK-PANEL.WAV"], gain: 0.32 },
  form: { files: ["LEGOFORM1.WAV"], gain: 1.1, fadeAt: 350 },
  unfinished: { files: ["TRUEJEDI_NOT.WAV"], gain: 0.45 },
  burst: { files: ["EP3_1_EXPLOSIONM.WAV"], gain: 0.55, also: ["studs", 450] },
  studs: { files: ["COINSLAND.WAV"], gain: 1.6 },
  // a button; it goes on ringing when the show it closes is silenced
  select: { files: ["MENUSELECT.WAV"], gain: 0.5, keep: true },
  // the game raises its roster in silence, under the music
  rise: { files: [], gain: 0 }
};
const MUSIC = "music.mp3";
const MUSIC_GAIN = 0.8;
// Where the music, "Panaka and the Queen's Protectors", can be entered without cutting into a
// phrase. The game knows it as Ep1_5_Action, and its MUSIC.CFG lists these seconds for it.
// The unlock in the video plays from 55.8 s on, so the third leads up to that passage.
export const MUSIC_ENTRIES = [0, 20.06, 45.68, 68.92];
let musicEntry = 45.68;
export const setMusicEntry = seconds => {
  musicEntry = seconds;
};

const buffers = new Map();

export let hasMusic = false;
let loading = null;

// Resolves to whether the recordings are there. Asked for when the packs open, so that the
// first pack already has them.
export function loadRecordings() {
  loading ??= import.meta.env.DEV ? readRecordings() : Promise.resolve(false);
  return loading;
}

async function readRecordings() {
  const decoder = new OfflineAudioContext(2, 1, 48000);
  const names = [MUSIC, ...Object.values(RECORDINGS).flatMap(entry => entry.files)];
  await Promise.all(
    names.map(async name => {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}docs/prototypes/unlock/game-audio/${name}`);
        buffers.set(name, await decoder.decodeAudioData(await response.arrayBuffer()));
      } catch {
        // not on this computer
      }
    })
  );
  hasMusic = buffers.has(MUSIC);
  return buffers.size === names.length;
}

function playRecording({ files, gain, keep, fadeAt: short = null }, start, { pan = 0, fadeAt = short }) {
  if (!files.length) return;
  const source = ctx.createBufferSource();
  source.buffer = buffers.get(files[Math.floor(Math.random() * files.length)]);
  const amp = ctx.createGain();
  amp.gain.value = gain;
  if (fadeAt !== null) amp.gain.setTargetAtTime(0, start + fadeAt / 1000, 0.04);
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan * 0.5;
  source.connect(amp).connect(panner).connect(keep ? kit.master : kit.out);
  source.start(start);
}

// The recording is made to go round: it stops dead and carries on from its beginning. The
// file has silence at both ends, which the loop has to leave out.
let musicLoop = null;
function loopOf(buffer) {
  const samples = buffer.getChannelData(0);
  let first = 0;
  let last = samples.length - 1;
  while (first < last && Math.abs(samples[first]) < 0.001) first++;
  while (last > first && Math.abs(samples[last]) < 0.001) last--;
  return { start: first / buffer.sampleRate, end: (last + 1) / buffer.sampleRate };
}

let music = null;
// music on its way out, hurried along if the next show starts its own
const leaving = new Set();

function fade({ source, amp }, seconds) {
  const now = ctx.currentTime;
  const level = amp.gain.value;
  amp.gain.cancelScheduledValues(now);
  amp.gain.setValueAtTime(level, now);
  amp.gain.linearRampToValueAtTime(0, now + seconds);
  source.stop(now + seconds);
}

// Starts the music at full strength on one of its entries, so that its first note is heard
// whole. It goes round until it is stopped.
export function startMusic() {
  stopMusic();
  if (!live()) return;
  leaving.forEach(old => fade(old, 0.3));
  if (!buffers.has(MUSIC) || !soundSettings.get().music) return;
  const source = ctx.createBufferSource();
  source.buffer = buffers.get(MUSIC);
  musicLoop ??= loopOf(source.buffer);
  source.loop = true;
  source.loopStart = musicLoop.start;
  source.loopEnd = musicLoop.end;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, ctx.currentTime);
  amp.gain.linearRampToValueAtTime(MUSIC_GAIN, ctx.currentTime + 0.01);
  source.connect(amp).connect(kit.master);
  // the entries count from the first note, which the file has a moment of silence before
  source.start(ctx.currentTime, Math.max(0, musicLoop.start + musicEntry - 0.01));
  music = { source, amp };
}

export function stopMusic(seconds = 3.5) {
  if (!music) return;
  const old = music;
  music = null;
  leaving.add(old);
  old.source.onended = () => leaving.delete(old);
  fade(old, seconds);
}

// ---------- playing ----------

let ctx = null;
let kit = null;

function live() {
  const shared = audio();
  if (!shared) return null;
  if (!kit) {
    ctx = shared.ctx;
    kit = { ...makeKit(ctx, shared.out), master: shared.out };
  }
  return kit;
}

// `at` is in milliseconds from now, so a landing can be booked when the flight starts
export function play(name, { at = 0, ...options } = {}) {
  const target = live();
  if (!target) return;
  const start = ctx.currentTime + 0.005 + at / 1000;
  const recording = RECORDINGS[name];
  // all or nothing, so real and made-up sounds never mix
  if (recording && buffers.has(MUSIC) && recording.files.every(file => buffers.has(file))) {
    playRecording(recording, start, options);
    if (recording.also) play(recording.also[0], { at: at + recording.also[1] });
  } else voices[name]?.(target, start, options);
}

// Silences whatever is ringing or booked, for a skipped show. The music carries on.
export function cut() {
  if (!kit) return;
  const old = kit.out;
  const { master } = kit;
  old.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  setTimeout(() => old.disconnect(), 200);
  kit = { ...makeKit(ctx, master), master };
}
