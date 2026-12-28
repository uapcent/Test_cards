import { heldBy } from "../data/heldItems.js";
import { loadItemIndex } from "./figureIndex.js";
import { audio, setRecordedUi } from "./sound.js";

// DEV ONLY. What the figures say, how their weapons sound, the menus and the engines of the minikits, in the recordings of
// LEGO Star Wars: The Complete Saga. They are copyrighted, like those of the unlock (unlockSound.js): they are
// read from a folder that git ignores, recordings.js imports this file only under `npm run dev`, and
// a build has neither the sounds nor this list.
//
// The names are those of the files, without .WAV. Where there are several, one is picked at random.
const FOLDER = `${import.meta.env.BASE_URL}docs/prototypes/unlock/game-audio/figures/`;

// ---------- voices ----------

//   hello   when it is picked
//   fall    when it loses
const VOICES = {
  anakin: { hello: ["JP_ANA_JUMP", "JP_ANA_DJUMP"], fall: ["ANA_DEATH"] },
  anakinBoy: { hello: ["ANB_HURT1", "ANB_HURT2", "ANB_HURT3"], fall: ["ANB_DEATH"] },
  obiWan: { hello: ["JP_OQ_JUMP", "JP_OQ_DJUMP"], fall: ["OBI_DEATH"] },
  quiGon: { hello: ["JP_OQ_JUMP", "JP_OQ_DJUMP"], fall: ["QUI_DEATH"] },
  padme: { hello: ["JP_AMI_JUMP"], fall: ["AMI_DEATH"] },
  luke: { hello: ["LUKE_JUMP", "LUKE_PUSH", "LUKE_DIVE"], fall: ["LUKE_DEATH"] },
  leia: { hello: ["LEIA_JUMP", "LEIA_GRUNT"], fall: ["LEIA_DEATH"] },
  yoda: { hello: ["YODAHURT2", "YODAHURT3"], fall: ["YODADEATH"] },
  maul: { hello: ["MAULHURT1", "MAULHURT2"], fall: ["MAULDEATH"] },
  vader: { hello: ["VADERBREATHELP"] },
  emperor: { hello: ["CHR_EMP_LAUGH_02"], fall: ["CHR_EMP_DEATH_01"] },
  jarJar: { hello: ["JJ_HURT1", "JJ_HURT2"], fall: ["JJ_DEATH1", "JJ_DEATH2"] },
  chewbacca: { hello: ["CHEWYIDLE1", "CHEWYIDLE2", "CHEWYIDLE3"], fall: ["CHEWYDEATH"] },
  ewok: { hello: ["CTR_EWOK_CHATTER_03", "CTR_EWOK_CHATTER_05", "CTR_EWOK_CHATTER_06"], fall: ["CTR_EWOK_DEATH_01"] },
  boba: { hello: ["CHR_BOBA_GRUNT_04"], fall: ["CHR_BOBA_DEATH_02"] },
  jango: { hello: ["JGHURT"], fall: ["JGDEATH"] },
  // the packs have no other voice of Lando's
  lando: { hello: ["REBEL_GRUNT"], fall: ["LANDO_DEATH_06"] },
  royalGuard: { hello: ["CHR_IMPGUARD_HIT_01"], fall: ["CHR_IMPGUARD_DEATH_01"] },
  ackbar: { hello: ["CHR_ACKBAR_HIT_01"], fall: ["CHR_ACKBAR_DEATH_01"] },
  trooper: { hello: ["STROOP_GRUNT"], fall: ["STROOP_DEATH"] },
  rebel: { hello: ["REBEL_GRUNT"], fall: ["REBEL_DEATH"] },
  r2: { hello: ["R2D201", "R2D202", "R2D203", "R2D204", "R2D2_VLA"], fall: ["R2D2SCREAM"] },
  astromech: { hello: ["R2Q501", "R2Q502", "R2Q503", "R2Q504"], fall: ["R2Q5SCREAM"] },
  protocol: { hello: ["C3_HURT1", "C3_HURT2", "C3_HURT3"], fall: ["C3_DEATH1", "C3_DEATH2"] },
  battleDroid: { hello: ["DRD_UHOH"] },
  gonk: { hello: ["GONK"] },
  indy: { hello: ["IJ_GRUNT", "IJ_LAUGHMALESILLY"], fall: ["IJ_DEATH"] }
};

// Whose voice each one has: by a character's name, which covers all its variants, or by a BrickLink
// ID for one of them, which goes first. null keeps it quiet. Whoever is not here and has a
// lightsaber or a blaster is heard drawing it.
const WHO = {
  "Anakin Skywalker": "anakin",
  sw1332: "anakinBoy",
  "Obi-Wan Kenobi": "obiWan",
  "Ben Kenobi": "obiWan",
  "Qui-Gon Jinn": "quiGon",
  "Padmé Amidala": "padme",
  "Queen Amidala": "padme",
  "Luke Skywalker": "luke",
  "Princess Leia": "leia",
  Yoda: "yoda",
  "Darth Maul": "maul",
  "Darth Vader": "vader",
  "Chancellor Palpatine": "emperor",
  "Emperor Palpatine": "emperor",
  "Imperial Royal Guard": "royalGuard",
  "Jar Jar Binks": "jarJar",
  "Gungan Soldier": "jarJar",
  Chewbacca: "chewbacca",
  Wicket: "ewok",
  "Boba Fett": "boba",
  sw0844: null, // still a boy
  "Jango Fett": "jango",
  "Mandalorian Super Commando": "jango",
  "Lando Calrissian": "lando",
  "Ackbar Trooper": "ackbar",
  "Imperial Stormtrooper": "trooper",
  Clone: "trooper",
  "Captain Rex": "trooper",
  "Commander Cody": "trooper",
  "Clone Bomb Squad Trooper": "trooper",
  "Clone ARF Trooper": "trooper",
  "Clone ARF Trooper Razor": "trooper",
  "Clone ARC Trooper Hammer": "trooper",
  "Clone Scout Trooper": "trooper",
  "Clone Trooper, Horn Company": "trooper",
  "Clone Trooper Pilot (Phase 1)": "trooper",
  "Clone Trooper, 501st Legion, 332nd Company (Phase 2)": "trooper",
  "Han Solo": "rebel",
  "Rebel Friend": "rebel",
  "Captain Antilles": "rebel",
  "Captain Panaka": "rebel",
  "Jek Porkins": "rebel",
  "R2-D2": "r2",
  "R4-P17": "astromech",
  "R5-D8 / R5-D4": "astromech",
  "R7-A7": "astromech",
  "C-3PO": "protocol",
  "TC-14": "protocol",
  "Battle Droid": "battleDroid",
  "Battle Droid Pilot": "battleDroid",
  "Commando Droid": "battleDroid",
  "Super Battle Droid": "battleDroid",
  "Gonk Droid": "gonk",
  "PK Droid": "gonk",
  "Indiana Jones": "indy"
};

const voiceOf = ({ id, name }) => VOICES[Object.hasOwn(WHO, id) ? WHO[id] : WHO[name]];

// ---------- weapons ----------

//   swing   a blade, a fist: loudest just before it lands
//   shot    a gun, a spell: starts just before it lands
//   hit     when it lands
//   clash   instead, on somebody with the same kind of weapon
//   draw    for whoever has it and no voice, when picked
const HANDS = ["WOOSH1", "WOOSH2", "WOOSH3"];
const PUNCHES = ["PUNCH1", "PUNCH2", "PUNCH3", "PUNCH4"];
const HEAVY = ["WPN_PUNCH_01", "WPN_PUNCH_05"];
const BLASTED = ["BLASTHIT1", "BLASTHIT2", "BLASTHIT3", "BLASTHIT4", "BLASTHIT5", "BLASTHIT6"];
const STABBED = ["WPN_BIB_STAB_01"];
const SABER = {
  swing: ["SABERMOVE1", "SABERMOVE2", "SABERMOVE3", "SABERMOVE4"],
  hit: ["SABERSMACK02", "SABERSMACK03", "SABERSMACK05"],
  clash: ["SABERSABER01", "SABERSABER02", "SABERSABER03", "SABERSABER04"],
  draw: ["SABERONJ"]
};
const WEAPONS = {
  saber: SABER,
  doubleSaber: { ...SABER, swing: ["COMBOSABER1", "COMBOSABER2"] },
  blaster: { shot: ["BLASTER"], hit: BLASTED, draw: ["BLASTERDRAW"] },
  pistol: { shot: ["PISTOLSHOT", "MAGNUMSHOT3"], hit: ["IMP_PISTOL_01"] },
  rifle: { shot: ["RIFLESHOT"], hit: ["IMP_PISTOL_01"] },
  bowcaster: { shot: ["CHEWYBOWC"], hit: BLASTED },
  bow: { shot: ["WPN_WICKET_FIRE_DW"], hit: STABBED },
  whip: { swing: ["WHIPSWISH"], hit: ["WHIPHIT1", "WHIPHIT2", "WHIPHIT3", "WHIPHIT4"] },
  blade: { swing: HANDS, hit: STABBED },
  heavy: { swing: ["WPN_AXE_SWING_01", "WPN_AXE_SWING_02"], hit: HEAVY },
  magic: { shot: ["FORCELIGHTNING2"], hit: HEAVY },
  throw: { swing: ["THROWDET"], hit: HEAVY },
  // it goes off with the site's own sound (figureSound.js)
  repulsor: { hit: BLASTED },
  bare: { swing: HANDS, hit: PUNCHES }
};
const BLOCKED = ["RICOCHETHARD1", "RICOCHETHARD2"];
const FALL_APART = ["FALLAPART01", "FALLAPART02", "FALLAPART03", "FALLAPART04"];

// Which of them an item is, by its name in held-items.yaml; the first that fits
const ITEMS = [
  [/^double-lightsaber/, "doubleSaber"],
  [/^lightsaber/, "saber"],
  [/bowcaster/, "bowcaster"],
  [/crossbow|spear-gun/, "bow"],
  [/pistol|revolver/, "pistol"],
  [/^rifle$|^gatling-gun$/, "rifle"],
  [/whip|(^|-)lasso$|^web$/, "whip"],
  [/(^|-)repulsor$/, "repulsor"]
];
// The others go by how they are used
const USES = { blade: "blade", gun: "blaster", hip: "blaster", bow: "bow", polearm: "heavy", heavy: "heavy", double: "blade", magic: "magic", throw: "throw", shield: "bare" };

// Some have a blaster of their own
const BLASTERS = {
  "Han Solo": "HAN_FIRE1",
  "Luke Skywalker": "LUKE_FIRE1",
  "Princess Leia": "LEIA_BLASTER",
  "Lando Calrissian": "LANDO_FIRE3",
  "Boba Fett": "BOBA_FIRE3",
  "Padmé Amidala": "AMIBLAST",
  "Imperial Stormtrooper": "STTRBLAST"
};
const isClone = name => WHO[name] === "trooper";

let items = {};

function weaponOf({ id, name }) {
  const { right, left } = heldBy(id);
  // as in three/weapons.js: the right hand, unless it has no weapon or only a shield
  const fights = item => item && !["none", "shield", undefined].includes(items[item]?.use);
  const item = [right, left].find(fights);
  const kind = item ? (ITEMS.find(([pattern]) => pattern.test(item))?.[1] ?? USES[items[item].use]) : "bare";
  const weapon = WEAPONS[kind];
  if (kind !== "blaster") return weapon;
  const own = BLASTERS[name] ?? (isClone(name) ? "TROOPER_FIRE1" : null);
  return own ? { ...weapon, shot: [own] } : weapon;
}

// ---------- menus, canisters and engines ----------

// The everyday sounds of sound.js that the game has too, by their name there, and how loud. The others stay the site's own
const MENUS = {
  tick: ["MENUMOVE", 0.03],
  click: ["MENUSELECT", 0.07],
  back: ["MENUBACK", 0.07],
  locked: ["MENUNOENTRY", 0.1],
  heal: ["HEART", 0.13],
  victory: ["VICTORY1", 0.16]
};

// A minikit's canister: it appears, shimmers for as long as it is there, and is picked up
const CANISTER = { appears: "MK-APPEAR", shimmers: "MK-LOOP", taken: "MK-PICKUP" };

// A lightsaber that is lit, and it going out
const HUM = "SABERLOOPJ";
const HUM_ENDS = "SABEROFFJ";

// The engine of a minikit, by its id in minikits.yaml. The packs have none for the others
const ENGINES = {
  "royal-starship": "NABOOSTARSHIP_LP",
  "sebulbas-podracer": "POD_ENGSEBULBA_LP",
  "naboo-starfighter": "EP1_7_SFHOVERLP",
  "zams-airspeeder": "ZAMSPEEDER_LP",
  "jedi-starfighter": "DOG_JEDISTFIGHTERENGLP",
  "republic-gunship": "GC_GUNSHIPENGINELP",
  "jedi-interceptor": "DOG_JEDISTFIGHTERENGLP",
  "arc-170": "DOG_CLONEARC170ENGLP",
  landspeeder: "LANDSPEEDER_ENGINELP",
  "millennium-falcon": "MFALCON_ENGINELP",
  "tie-fighter": "TIE_ENGINELP",
  "x-wing": "XWING_ENGINELP",
  "y-wing": "YWING_ENGINELP",
  "star-destroyer": "STARDEST_ENGINELP",
  snowspeeder: "SNOWSPEEDER_ENG_LP",
  "at-at": "AT_AT_ENGINELP",
  "tie-bomber": "TIE_BOM_ENGINELP",
  "slave-i": "SLAVE1_ENGINELP",
  "at-st": "AT_ST_ENGINELP",
  "tie-interceptor": "TIE_ENGINELP",
  "tie-advanced": "TIE_ADV_ENGINELP"
};

// ---------- the recordings ----------

const every = [
  ...Object.values(VOICES).flatMap(voice => Object.values(voice)),
  ...Object.values(WEAPONS).flatMap(weapon => Object.values(weapon)),
  ...Object.values(BLASTERS),
  "TROOPER_FIRE1",
  BLOCKED,
  FALL_APART,
  ...Object.values(MENUS).map(([name]) => name),
  ...Object.values(CANISTER),
  HUM,
  HUM_ENDS,
  ...Object.values(ENGINES)
].flat();

// name: { buffer, starts, peak, loudness }. They were not made equally loud, nor do they begin
// at once, so both are measured: a blow has to be heard when it lands.
const sounds = new Map();

function measure(buffer) {
  const samples = buffer.getChannelData(0);
  const step = Math.round(buffer.sampleRate * 0.01);
  const levels = [];
  for (let from = 0; from < samples.length; from += step) {
    const part = samples.subarray(from, from + step * 2);
    levels.push(Math.sqrt(part.reduce((sum, each) => sum + each * each, 0) / part.length));
  }
  const loudness = Math.max(...levels);
  return { buffer, loudness, peak: levels.indexOf(loudness) * 0.01, starts: levels.findIndex(level => level > loudness * 0.2) * 0.01 };
}

async function read(name) {
  const decoder = new OfflineAudioContext(1, 1, 48000);
  const response = await fetch(`${FOLDER}${name}.WAV`);
  sounds.set(name, measure(await decoder.decodeAudioData(await response.arrayBuffer())));
}

// Resolves to whether all of them are there, so that real and made-up sounds never mix
export async function load() {
  const names = [...new Set(every)];
  try {
    // where there are none, asking for one is enough
    await read(names[0]);
  } catch {
    return false;
  }
  const results = await Promise.allSettled([loadItemIndex().then(index => (items = index)), ...names.slice(1).map(read)]);
  const missing = names.filter(name => !sounds.has(name));
  if (missing.length) console.warn(`The site keeps its made-up sounds: ${missing.join(", ")} missing in game-audio/figures/`);
  const complete = results.every(({ status }) => status === "fulfilled");
  if (complete) setRecordedUi(playMenu);
  return complete;
}

// Plays one of these. `at` is when, in seconds from now, `by` which moment of the sound falls then:
// where it "starts" or its "peak". `level` is how loud its loudest moment is.
function play(names, { at = 0, by = "starts", level, pan = 0 }) {
  const shared = names && audio();
  if (!shared) return null;
  const { ctx, out } = shared;
  const { buffer, loudness, [by]: moment } = sounds.get(names[Math.floor(Math.random() * names.length)]);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const amp = ctx.createGain();
  amp.gain.value = level / loudness;
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan;
  source.connect(amp).connect(panner).connect(out);
  // too late for its beginning: it comes in further on
  source.start(ctx.currentTime + Math.max(0, at - moment), Math.max(0, moment - at));
  return { source, amp, ctx };
}

// Goes round for as long as it is there to see. `level` is as above, `after` how many seconds until it starts. Returns
// what ends it, and says whether it had been heard for a moment. Before the first press the browser would refuse it.
function loop(name, { level, pan = 0, after = 0 }) {
  const shared = navigator.userActivation?.hasBeenActive !== false && audio();
  if (!shared) return () => false;
  const { ctx, out } = shared;
  const { buffer, loudness } = sounds.get(name);
  const start = ctx.currentTime + after;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan;
  source.connect(amp).connect(panner).connect(out);
  // nothing is seen of it in another tab, so nothing is heard either
  const loudEnough = () => {
    amp.gain.cancelScheduledValues(ctx.currentTime);
    amp.gain.setTargetAtTime(document.hidden ? 0 : level / loudness, Math.max(start, ctx.currentTime), 0.15);
  };
  loudEnough();
  source.start(start);
  document.addEventListener("visibilitychange", loudEnough);
  return () => {
    document.removeEventListener("visibilitychange", loudEnough);
    amp.gain.cancelScheduledValues(ctx.currentTime);
    amp.gain.setTargetAtTime(0, ctx.currentTime, 0.07);
    source.stop(ctx.currentTime + 0.5);
    source.onended = () => panner.disconnect();
    return !document.hidden && ctx.currentTime > start + 0.3;
  };
}

// ---------- what the pages ask for ----------

// One of the everyday sounds. Returns whether the game has it
function playMenu(name) {
  if (!Object.hasOwn(MENUS, name)) return false;
  const [file, level] = MENUS[name];
  play([file], { level });
  return true;
}

// A lit lightsaber. Returns what puts it out
export function humSaber(pan) {
  const end = loop(HUM, { level: 0.045, pan });
  return () => {
    if (end()) play([HUM_ENDS], { level: 0.07, pan });
  };
}

// The engine of the minikit in the middle of the row, once the row has moved. Returns what stops it, if it has one
export const engine = id => (Object.hasOwn(ENGINES, id) ? loop(ENGINES[id], { level: 0.06, after: 0.35 }) : undefined);

// A canister comes out of a pack. Returns what silences it
export function canister() {
  play([CANISTER.appears], { level: 0.14 });
  return loop(CANISTER.shimmers, { level: 0.05, after: 0.6 });
}
export const takeCanister = () => play([CANISTER.taken], { level: 0.15 });

let speaking = null;

// Somebody was picked. Whoever was still talking stops.
export function speak(figure) {
  if (speaking) {
    const { source, amp, ctx } = speaking;
    amp.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    source.stop(ctx.currentTime + 0.15);
  }
  const quiet = WHO[figure.id] === null;
  // after the figure has come down
  speaking = quiet ? null : play(voiceOf(figure)?.hello ?? weaponOf(figure).draw, { at: 0.22, level: 0.2 });
}

// A blow of `by` on `on`, each { id, name }.
//   lands     when, in seconds from now
//   shots     when a gun goes off, if that is seen; without it, once, just before it lands
//   side      where to: -1 left, 1 right
//   outcome   "hit", "block", or null if it reached nobody
//   falls     whether the other one is beaten; `apart` if it is also seen falling to pieces
export function strike({ by, on, lands, shots, side = 0, outcome = "hit", falls = false, apart = false }) {
  const weapon = weaponOf(by);
  const pan = side * 0.4;
  play(weapon.swing, { at: lands - 0.07, by: "peak", level: 0.13, pan: -pan });
  // a spell and an arrow go only once
  const once = weapon === WEAPONS.magic || weapon === WEAPONS.bow;
  for (const at of (!once && shots) || [lands - 0.06]) play(weapon.shot, { at, level: 0.17, pan: -pan });
  if (outcome === "block") play(BLOCKED, { at: lands, level: 0.14, pan });
  if (outcome === "hit") play(weapon.clash && on && weaponOf(on).clash ? weapon.clash : weapon.hit, { at: lands, level: 0.18, pan });
  if (falls && on) play(voiceOf(on)?.fall, { at: lands + 0.08, level: 0.19, pan });
  if (apart) play(FALL_APART, { at: lands + 0.04, level: 0.15, pan });
}
