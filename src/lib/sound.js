// Every sound of the site is synthesised with the Web Audio API, so there are no audio
// files to ship. Nothing plays until the first click (a browser rule), and the audio context
// is only created then. The unlock show has its own voices, in unlockSound.js, which play
// through the same output; uiSound.js decides which everyday sound goes with what.
//
// The aim is the sound of real cards, not of a game awarding points: tearing a foil
// wrapper, paper sliding, a card being laid on a table. Only the rewards carry a note,
// and those are soft glassy bells (a sine plus two quiet, inharmonic overtones), never
// buzzy square or sawtooth tones.

let ctx = null;
let master = null;
let reverb = null;
let volume = 0.7;
let muted = false;

// A pack's worth of cards is a run of "good pulls"; the bells climb a semitone for each
// one in a row, up to a cap, and start over on a common
let streak = 0;

function context() {
  if (!ctx) {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    const limiter = ctx.createDynamicsCompressor();
    master.connect(limiter).connect(ctx.destination);

    // a small, soft room, so the bells ring a little without turning into a cathedral
    const length = Math.floor(ctx.sampleRate * 1.4);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    }
    reverb = ctx.createConvolver();
    reverb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.4;
    reverb.connect(wet).connect(limiter);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

// The shared output, for sounds made elsewhere
export const audio = () => context() && { ctx, out: master };

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : volume;
}

export function setVolume(value) {
  volume = value;
  if (master && !muted) master.gain.value = volume;
}

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// One oscillator note with an attack/decay envelope
function tone({ freq, at = 0, length = 0.4, type = "sine", gain = 0.2, glideTo, wet = 0, attack = 0.005, detune = 0 }) {
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.detune.value = detune;
  osc.frequency.setValueAtTime(freq, start);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + length);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(amp).connect(master);
  if (wet) {
    const send = ctx.createGain();
    send.gain.value = wet;
    amp.connect(send).connect(reverb);
  }
  osc.start(start);
  osc.stop(start + length + 0.05);
}

// Filtered noise, optionally sweeping between two cut-off frequencies
function noise({ at = 0, length = 0.3, from = 2000, to = from, gain = 0.2, type = "bandpass", q = 1, rise = false, pan = 0, panTo = pan }) {
  const start = ctx.currentTime + at;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(length + 0.05);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(rise ? 0.0001 : gain, start);
  if (rise) amp.gain.exponentialRampToValueAtTime(gain, start + length * 0.95);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(amp);
  if (pan || panTo) {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, start);
    panner.pan.linearRampToValueAtTime(panTo, start + length);
    amp.connect(panner).connect(master);
  } else amp.connect(master);
  source.start(start);
}

const semitones = n => Math.pow(2, n / 12);
const between = (low, high) => low + Math.random() * (high - low);

// Crinkling foil or card stock: a scatter of very short, bright noise clicks at random
// moments and pitches, which is what crumpling paper is made of
function crinkle({ at = 0, count = 10, span = 0.25, gain = 0.1, low = 3000, high = 9000 }) {
  for (let i = 0; i < count; i++) {
    const pitch = between(low, high);
    noise({
      at: at + Math.random() * span,
      length: between(0.006, 0.02),
      from: pitch,
      gain: gain * between(0.35, 1),
      q: 1.4
    });
  }
}

// A card laid on a table: a short, dull knock
function thud({ at = 0, gain = 0.3, low = 150 }) {
  tone({ freq: low, glideTo: low * 0.4, at, length: 0.11, gain, type: "sine" });
  noise({ at, length: 0.06, from: 900, to: 250, gain: gain * 0.6, type: "lowpass" });
}

// A glassy bell: a sine, and two quieter overtones that are not whole multiples of it
function bell({ freq, at = 0, length = 1.3, gain = 0.12, wet = 0.5 }) {
  tone({ freq, at, length, gain, wet, attack: 0.003 });
  tone({ freq: freq * 2.76, at, length: length * 0.45, gain: gain * 0.32, wet, attack: 0.002 });
  tone({ freq: freq * 5.4, at, length: length * 0.2, gain: gain * 0.12, wet, attack: 0.002 });
}

// A card turning over: the flap of the paper, then it landing
function flick(gain = 0.2) {
  noise({ length: 0.09, from: 1800, to: 5200, gain, q: 0.7 });
  noise({ at: 0.03, length: 0.05, from: 6500, to: 2800, gain: gain * 0.5, type: "highpass" });
  thud({ at: 0.07, gain: gain * 1.1 });
}

function buzz(pattern) {
  try {
    // browsers refuse (and log) a vibration that no tap has unlocked yet
    if (navigator.userActivation?.isActive !== false) navigator.vibrate?.(pattern);
  } catch {
    // vibration is a bonus; some browsers refuse it
  }
}

// Tearing open the foil wrapper: a ripping hiss that climbs, torn by crackle, then the
// crinkle of the wrapper being pulled apart
export function playRip() {
  if (!context()) return;
  streak = 0;
  noise({ length: 0.5, from: 900, to: 4200, gain: 0.2, q: 0.6 });
  crinkle({ count: 26, span: 0.5, gain: 0.14, low: 2200, high: 8000 });
  noise({ at: 0.4, length: 0.22, from: 5200, to: 2200, gain: 0.1, type: "highpass" });
  crinkle({ at: 0.4, count: 16, span: 0.3, gain: 0.12 });
  thud({ at: 0.55, gain: 0.16, low: 110 });
  buzz(30);
}

// A little of the tear, for a finger dragging along the seam
export function playTear() {
  if (!context()) return;
  noise({ length: 0.07, from: between(1400, 2600), to: 4200, gain: 0.09, q: 0.6 });
  crinkle({ count: 5, span: 0.07, gain: 0.12, low: 2200, high: 8000 });
}

// The cards sliding out of the wrapper: card on foil, then a soft tap as they are squared up
export function playCardsOut() {
  if (!context()) return;
  noise({ length: 0.6, from: 700, to: 2600, gain: 0.1, q: 0.5, rise: true });
  crinkle({ at: 0.1, count: 14, span: 0.5, gain: 0.05 });
  noise({ at: 0.75, length: 0.35, from: 2400, to: 500, gain: 0.08, q: 0.5 });
  thud({ at: 1.2, gain: 0.2 });
}

// How long the build-up before a flip lasts, in milliseconds. The page waits this long
// before turning the card, so the sound has room to grow.
const BUILD_UP = { common: 0, rare: 0, sticker: 0, epic: 450, legendary: 750, gold: 1100 };

// Holding a good card back: the paper rustles faster and faster under a soft rush of
// air and a low swell, instead of a synthesiser climbing
export function anticipation(tier) {
  const delay = BUILD_UP[tier] ?? 0;
  if (delay && context()) {
    const seconds = delay / 1000;
    noise({ length: seconds, from: 250, to: 3000, gain: 0.16, rise: true, q: 1.1 });
    tone({ freq: 55, glideTo: tier === "gold" ? 110 : 82, length: seconds, gain: 0.2, attack: seconds * 0.9 });
    // the rustle thickens as the moment comes
    const grains = Math.round(seconds * 26);
    for (let i = 0; i < grains; i++) {
      const progress = Math.pow(i / grains, 0.6);
      noise({
        at: progress * seconds,
        length: between(0.006, 0.016),
        from: between(3500, 8500),
        gain: 0.03 + progress * 0.07,
        q: 1.4
      });
    }
    buzz(tier === "gold" ? [40, 40, 60, 40, 90] : 25);
  }
  return delay;
}

// The notes of each reward, as a bell chord
const CHORDS = {
  rare: [659.25, 987.77],
  epic: [523.25, 659.25, 783.99, 1046.5],
  legendary: [392, 523.25, 659.25, 783.99, 1046.5],
  gold: [392, 523.25, 659.25, 783.99, 1046.5, 1318.5]
};

// A little foil glitter after the chord: small high glass ticks at random moments
function glitter(count, from, lift) {
  for (let i = 0; i < count; i++) {
    bell({
      freq: 1568 * semitones([0, 4, 7, 12, 16][i % 5]) * lift,
      at: from + Math.random() * 0.5,
      length: 0.5,
      gain: 0.035,
      wet: 0.6
    });
  }
  crinkle({ at: from, count: count * 2, span: 0.5, gain: 0.05, low: 5000, high: 11000 });
}

// The moment the card turns face up
export function playReveal(tier) {
  if (!context()) return;

  if (tier === "sticker") {
    // a sticker peeling off its backing, then pressed down
    noise({ length: 0.28, from: 5200, to: 1400, gain: 0.16, q: 0.9 });
    crinkle({ count: 6, span: 0.22, gain: 0.07 });
    thud({ at: 0.3, gain: 0.14, low: 200 });
    return;
  }

  if (tier === "common") {
    streak = 0;
    flick(0.2);
    return;
  }

  streak = Math.min(streak + 1, 7);
  const lift = semitones(streak - 1);
  const chord = CHORDS[tier];

  if (tier === "rare") {
    flick(0.2);
    chord.forEach((freq, i) => bell({ freq: freq * lift, at: 0.06 + i * 0.09, length: 1.1, gain: 0.1 }));
    crinkle({ at: 0.05, count: 8, span: 0.3, gain: 0.05, low: 5500, high: 11000 });
    return;
  }

  // Epic and up: the card lands hard, a warm low chord swells under a ring of bells,
  // and foil glitter falls after
  const big = tier !== "epic";
  flick(0.28);
  thud({ at: 0.06, gain: big ? 0.5 : 0.38, low: 90 });
  noise({ at: 0.06, length: 0.4, from: 3500, to: 350, gain: big ? 0.2 : 0.14, type: "lowpass" });
  chord.forEach((freq, i) => {
    tone({ freq: (freq / 2) * lift, at: 0.08, length: 1.7, gain: 0.05, wet: 0.5, attack: 0.25 });
    bell({ freq: freq * lift, at: 0.1 + i * 0.07, length: 1.7, gain: 0.11 });
  });
  glitter(tier === "gold" ? 12 : tier === "legendary" ? 8 : 4, 0.3, tier === "gold" ? 1 : lift);
  if (tier === "gold") {
    // a longer, brighter ring, like a coin spun on a table
    [0, 0.14, 0.28].forEach(at =>
      tone({ freq: 2093, at: 0.45 + at, length: 1.4, gain: 0.05, wet: 0.5, attack: 0.002 })
    );
    tone({ freq: 2093 * 2.76, at: 0.45, length: 0.7, gain: 0.025, wet: 0.5, attack: 0.002 });
  }
  buzz(tier === "gold" ? [120, 40, 120, 40, 200] : big ? [90, 30, 90] : 60);
}

// A brick snapping onto another: a dry tick, then a sharper one with a little body
function snap({ at = 0, gain = 0.2, pitch = 1300 } = {}) {
  noise({ at, length: 0.018, from: pitch * 2.2, gain, q: 0.9 });
  tone({ freq: pitch, at, length: 0.045, gain: gain * 0.35, attack: 0.001 });
  tone({ freq: pitch * 0.16, glideTo: pitch * 0.09, at, length: 0.06, gain: gain * 0.7, attack: 0.001 });
}

// What sounds are made of, for those made elsewhere. Only after audio() gave something
export const voices = { tone, noise, thud, crinkle, bell, snap };

// One sound per meaning, the same on every page
const UI = {
  // moving over a figure: barely there
  tick: () => tone({ freq: 2100, glideTo: 1700, length: 0.022, gain: 0.028, attack: 0.001 }),
  // pressing something
  click: () => snap(),
  // closing, going back
  back: () => snap({ pitch: 760, gain: 0.17 }),
  // changing theme or place; `side` is where it goes, -1 left or 1 right
  slide: ({ side = 1 } = {}) => {
    noise({ length: 0.2, from: 500, to: 2200, gain: 0.08, q: 0.7, pan: -0.5 * side, panTo: 0.5 * side });
    snap({ at: 0.13, gain: 0.12 });
  },
  // a figure you do not have
  locked: () => {
    noise({ length: 0.05, from: 700, to: 250, gain: 0.16, type: "lowpass" });
    thud({ gain: 0.2, low: 125 });
    thud({ at: 0.09, gain: 0.12, low: 110 });
  },
  // a figure coming down onto the stage
  drop: () => {
    noise({ length: 0.12, from: 2600, to: 900, gain: 0.05, q: 0.8 });
    snap({ at: 0.15, gain: 0.24, pitch: 1150 });
    thud({ at: 0.15, gain: 0.2, low: 120 });
  },
  // Versus: the winner strikes. `lands` is when, in seconds from now
  strike: ({ side = 1, lands = 0.09 } = {}) => {
    noise({ at: lands - 0.09, length: 0.1, from: 900, to: 3200, gain: 0.12, q: 0.7, pan: -0.5 * side, panTo: 0.5 * side });
    noise({ at: lands, length: 0.14, from: 2400, to: 300, gain: 0.3, type: "lowpass" });
    thud({ at: lands, gain: 0.42, low: 135 });
    crinkle({ at: lands + 0.01, count: 7, span: 0.16, gain: 0.07, low: 1800, high: 5200 });
  },
  // a repulsor charges and goes off; what it hits is another sound. `lands` is when, in seconds from now
  repulsor: ({ side = 1, lands = 0.3 } = {}) => {
    const pan = -0.4 * side;
    tone({ freq: 240, glideTo: 1500, length: lands, gain: 0.05, attack: lands * 0.9 });
    noise({ length: lands, from: 500, to: 3600, gain: 0.06, q: 3, rise: true, pan });
    tone({ freq: 760, glideTo: 70, at: lands, length: 0.42, gain: 0.2, attack: 0.004, wet: 0.35 });
    noise({ at: lands, length: 0.38, from: 5200, to: 260, gain: 0.24, type: "lowpass", pan, panTo: 0.5 * side });
  },
  // a blaster: a note that falls as fast as the bolt flies off
  blaster: ({ side = 1, at = 0 } = {}) => {
    tone({ freq: 1750, glideTo: 170, at, length: 0.2, gain: 0.13, attack: 0.002, type: "triangle", wet: 0.2 });
    tone({ freq: 2600, glideTo: 320, at, length: 0.12, gain: 0.05, attack: 0.002 });
    noise({ at, length: 0.12, from: 4200, to: 700, gain: 0.13, q: 0.8, pan: -0.4 * side, panTo: 0.4 * side });
  },
  // a gun with powder: a crack, and the air after it
  gunshot: ({ side = 1, at = 0 } = {}) => {
    noise({ at, length: 0.05, from: 7000, to: 1800, gain: 0.3, type: "lowpass", pan: -0.4 * side });
    noise({ at: at + 0.02, length: 0.26, from: 1500, to: 180, gain: 0.2, type: "lowpass", pan: -0.4 * side });
    thud({ at, gain: 0.3, low: 170 });
  },
  // a lightsaber swings, its note bending as it goes by, and crackles where it lands
  saber: ({ side = 1, lands = 0.3 } = {}) => {
    const from = Math.max(0, lands - 0.2);
    for (const [freq, gain] of [[105, 0.13], [211, 0.08], [318, 0.04]]) {
      tone({ freq, glideTo: freq * 1.9, at: from, length: 0.24, gain, attack: 0.12 });
      tone({ freq: freq * 1.9, glideTo: freq * 0.9, at: from + 0.16, length: 0.3, gain: gain * 0.8, attack: 0.05 });
    }
    noise({ at: from, length: 0.34, from: 500, to: 1900, gain: 0.1, q: 2.2, pan: -0.5 * side, panTo: 0.5 * side });
    noise({ at: lands, length: 0.2, from: 6000, to: 900, gain: 0.12, q: 0.8, pan: 0.4 * side });
    crinkle({ at: lands, count: 14, span: 0.2, gain: 0.1, low: 1500, high: 6500 });
  },
  // Battle
  act: () => noise({ length: 0.12, from: 700, to: 2800, gain: 0.09, q: 0.7 }),
  hit: () => {
    noise({ length: 0.1, from: 2200, to: 300, gain: 0.24, type: "lowpass" });
    thud({ gain: 0.34, low: 140 });
  },
  block: () => {
    bell({ freq: 1180, length: 0.35, gain: 0.07, wet: 0.2 });
    thud({ gain: 0.16, low: 200 });
  },
  heal: () => [523.25, 659.25, 783.99].forEach((freq, i) => bell({ freq, at: i * 0.06, length: 0.7, gain: 0.06 })),
  status: () => bell({ freq: 440, length: 0.5, gain: 0.06 }),
  place: () => snap({ gain: 0.28, pitch: 1000 }),
  victory: () => {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => bell({ freq, at: i * 0.11, length: 1.4, gain: 0.12 }));
    glitter(6, 0.4, 1);
  },
  defeat: () => [392, 329.63, 261.63].forEach((freq, i) => tone({ freq, at: i * 0.2, length: 0.7, gain: 0.1, wet: 0.4, attack: 0.02 }))
};

// What hums for as long as it is there to see: thrusters light with a rush and settle low, a lightsaber comes on
// and stays a clear, wavering note.
//   burns   noise, from how it starts to how it settles; the first one wavers
//   notes   [frequency, how loud]; two a little apart beat slowly
//   rises   how much lower the notes start
//   waver   how often a second, and how much
const HUMS = {
  jets: {
    burns: [
      { type: "lowpass", from: 1100, to: 320, loud: 0.2, quiet: 0.07 },
      { type: "bandpass", from: 2600, to: 900, loud: 0.06, quiet: 0.014 }
    ],
    // the higher ones are for speakers too small for the others
    notes: [[73.4, 0.022], [74.1, 0.022], [147.2, 0.01], [220.5, 0.01]],
    rises: 0.6,
    waver: [5.3, 0.014]
  },
  saber: {
    burns: [{ type: "bandpass", from: 3400, to: 420, loud: 0.1, quiet: 0.012 }],
    notes: [[92, 0.024], [93.3, 0.024], [184.6, 0.014], [277.4, 0.008], [369, 0.004]],
    rises: 0.45,
    waver: [7.1, 0.004]
  }
};
const NO_HUM = () => {};
const LOOP = 3;
//   kind    one of HUMS
//   level   how strong, 1 for thrusters in the air
//   pan     where from, -1 left to 1 right
// Returns what puts it out. Before the first press the browser would refuse it, and there is none.
export function startHum(kind, { level = 1, pan = 0 } = {}) {
  if (navigator.userActivation?.hasBeenActive === false || !context()) return NO_HUM;
  const { burns, notes, rises, waver } = HUMS[kind];
  const start = ctx.currentTime;
  const out = ctx.createGain();
  const place = ctx.createStereoPanner();
  place.pan.value = pan;
  out.connect(place).connect(master);
  const loudness = () => {
    out.gain.cancelScheduledValues(ctx.currentTime);
    out.gain.setTargetAtTime(document.hidden ? 0 : level, ctx.currentTime, 0.12);
  };
  out.gain.value = 0;
  loudness();

  const sources = [];
  const burning = burns.map(({ type, from, to, loud, quiet }) => {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(LOOP);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = 0.7;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.setTargetAtTime(to, start + 0.1, 0.35);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(loud, start);
    amp.gain.setTargetAtTime(quiet, start + 0.15, 0.5);
    source.connect(filter).connect(amp).connect(out);
    source.start(start, Math.random() * LOOP);
    sources.push(source);
    return amp;
  });
  for (const [freq, loud] of notes) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.frequency.setValueAtTime(freq * rises, start);
    osc.frequency.setTargetAtTime(freq, start, 0.15);
    amp.gain.value = loud;
    osc.connect(amp).connect(out);
    osc.start(start);
    sources.push(osc);
  }
  const [often, much] = waver;
  const wave = ctx.createOscillator();
  const depth = ctx.createGain();
  wave.frequency.value = often;
  depth.gain.value = much;
  wave.connect(depth).connect(burning[0].gain);
  wave.start(start);
  sources.push(wave);

  // nothing is seen of it in another tab, so nothing is heard either
  document.addEventListener("visibilitychange", loudness);
  return () => {
    document.removeEventListener("visibilitychange", loudness);
    out.gain.cancelScheduledValues(ctx.currentTime);
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.07);
    for (const source of sources) source.stop(ctx.currentTime + 0.5);
    sources[0].onended = () => place.disconnect();
  };
}

// Under `npm run dev` the game's own can take the place of some of these (gameSounds.js). It is asked by name, and
// says whether it had one.
let recorded = null;
export const setRecordedUi = player => {
  recorded = player;
};

let lastTick = 0;

export function playUi(name, options) {
  if (name === "tick") {
    // before the first press the browser would refuse it, and a sweep across the grid must
    // not become a buzz
    if (!ctx || performance.now() - lastTick < 50) return;
    lastTick = performance.now();
  }
  if (recorded?.(name)) return;
  if (UI[name] && context()) UI[name](options);
}
