import { OPPOSITE, groundOn, isWater, pathTo } from "./board.js";

// What happened, one thing after another, for a board that shows it instead of only its end. Plain data and no drawing.
// `beatsOf` says what is seen together and for how long, and `replay` what the board looks like after each of those. The rules
// give the end of it as well, so whatever this leaves out is put right by that.

// ---------- what the board looks like after an event ----------

const change = (list, is, how) => list.flatMap(each => (is(each) ? (how(each) ?? []) : [each]));
const without = (list, square) => list.filter(other => other !== square);
const withIt = (list, square) => [...without(list, square), square];

// What an event does to whoever it is about, and to the board. `now` is the state so far and `next` the one at the end
const to = ({ to: square }) => () => ({ squares: [square] });
const gone = () => () => null;
const OF_UNIT = {
  moved: to,
  pushed: to,
  thrown: to,
  pulled: to,
  swapped: to,
  rushed: to,
  // what it aims at is only known at the end, and nothing hurts it any more until then. Garmadon may lend it health meanwhile
  planned: (event, next) => unit => {
    const { plan, holds, lock, path, health, most, lent } = next.units.find(({ id }) => id === unit.id) ?? unit;
    return { squares: [event.to], plan, holds, lock, path, health, most, lent };
  },
  locked: (event, next) => unit => ({ plan: next.units.find(({ id }) => id === unit.id)?.plan ?? null, lock: event.on.id }),
  attack: () => unit => ({ boosted: false, ...(unit.side === "enemy" && { plan: null, holds: [] }) }),
  hurt: ({ amount }) => ({ health }) => ({ health: Math.max(0, health - amount) }),
  healed: ({ amount }) => ({ health }) => ({ health: health + amount, fire: false, acid: false, frozen: false }),
  // from nothing, whatever knocked them out
  risen: ({ amount }) => () => ({ health: amount, fire: false, acid: false, frozen: false, down: false }),
  shielded: () => () => ({ shield: false }),
  shieldUp: () => () => ({ shield: true }),
  frozen: () => () => ({ frozen: true, fire: false }),
  thawed: () => () => ({ frozen: false }),
  burns: () => () => ({ fire: true }),
  soaked: ({ lava }) => ({ fire }) => ({ fire: lava && fire }),
  acid: () => () => ({ acid: true }),
  boosted: () => () => ({ boosted: true }),
  cancelled: () => () => ({ plan: null, holds: [] }),
  flipped: () => ({ plan }) => ({ holds: [], plan: plan && { ...plan, way: OPPOSITE[plan.way] } }),
  down: () => () => ({ health: 0, down: true, fire: false }),
  // a figure can be healed, or is gone but still counts
  fell: () => ({ side }) => (side === "figure" ? { health: 0, down: true, squares: [] } : null),
  killed: gone,
  drowned: gone
};

const ground = (now, square, kind) => {
  const { [square]: was, ...rest } = now.ground;
  return kind ? { ...rest, [square]: kind } : rest;
};
const building = (now, square, how) => ({ buildings: change(now.buildings, each => each.square === square, each => ({ ...each, ...how(each) })) });
const mountain = (now, square, how) => ({ mountains: change(now.mountains, each => each.square === square, how) });
const OF_BOARD = {
  turn: ({ turn }, now, next) => ({ turn, marks: next.marks }),
  hazard: (event, now, next) => ({ hazard: next.hazard }),
  struck: () => ({ hazard: null }),
  freed: ({ unit }, now) => ({ units: now.units.map(each => ({ ...each, holds: each.holds.filter(id => id !== unit.id) })) }),
  arrived: ({ unit }, now, next) => {
    const comes = next.units.find(({ id }) => id === unit.id);
    return { marks: without(now.marks, unit.square), units: comes ? [...now.units, { ...comes, squares: [unit.square], health: comes.most, plan: null, holds: [], path: null }] : now.units };
  },
  rock: ({ unit }, now, next) => {
    const comes = next.units.find(({ id }) => id === unit.id);
    return comes ? { units: [...now.units, comes] } : {};
  },
  damaged: ({ square, amount }, now) => ({ city: Math.max(0, now.city - amount), ...building(now, square, ({ health }) => ({ health: health - amount })) }),
  collapsed: ({ square }, now) => ({ buildings: now.buildings.filter(each => each.square !== square) }),
  covered: ({ square, cover }, now) => building(now, square, () => ({ [cover]: false })),
  iced: ({ square }, now) => building(now, square, ({ shield }) => ({ frozen: !shield })),
  shieldUp: ({ unit, square }, now) => (unit ? {} : building(now, square, () => ({ shield: true }))),
  cracked: ({ square }, now) => mountain(now, square, each => ({ ...each, health: each.health - 1 })),
  crumbled: ({ square }, now) => mountain(now, square, () => null),
  fire: ({ square }, now) => ({ fire: withIt(now.fire, square), smoke: without(now.smoke, square), acid: without(now.acid, square), ...(groundOn(now, square) === "forest" && { ground: ground(now, square) }) }),
  smoke: ({ square }, now) => ({ smoke: withIt(now.smoke, square), fire: without(now.fire, square), ...(groundOn(now, square) === "sand" && { ground: ground(now, square) }) }),
  pool: ({ square }, now) => ({ acid: withIt(now.acid, square), fire: without(now.fire, square) }),
  // in water it stays
  acid: ({ unit }, now) => (isWater(now, unit.square) ? {} : { acid: without(now.acid, unit.square) }),
  frozen: ({ unit }, now) => ({ fire: without(now.fire, unit.square) }),
  iceForms: ({ square }, now) => ({ ground: ground(now, square, "ice") }),
  iceCracks: ({ square }, now) => ({ ground: ground(now, square, "cracked") }),
  iceBreaks: ({ square }, now) => ({ ground: ground(now, square, "water") }),
  sank: ({ square, kind }, now) => ({ ground: ground(now, square, kind), fire: without(now.fire, square), acid: without(now.acid, square), mountains: now.mountains.filter(each => each.square !== square) }),
  pod: ({ square }) => ({ pod: square }),
  podTaken: () => ({ pod: null, podTaken: true }),
  podLost: () => ({ pod: null, podLost: true }),
  won: () => ({ result: "won" }),
  lost: () => ({ result: "lost" })
};

export function replay(state, events, next) {
  let now = state;
  for (const event of events) {
    now = { ...now, ...OF_BOARD[event.type]?.(event, now, next) };
    const does = event.unit && OF_UNIT[event.type]?.(event, next);
    if (!does) continue;
    now.units = change(now.units, ({ id }) => id === event.unit.id, unit => {
      const after = does(unit);
      return after && { ...unit, ...after };
    });
  }
  return now;
}

// ---------- what is seen together ----------

const A_SQUARE = 0.15;
// how long it takes until the next thing may happen, in seconds. A blow lands after 0.3, as MOVES in poses.js says
export const SECONDS = { attack: 0.3, pushed: 0.26, thrown: 0.42, pulled: 0.3, swapped: 0.4, arrived: 0.5, repaired: 0.25, hurt: 0.4, killed: 0.5, down: 0.6, drowned: 0.6, fell: 0.6, damaged: 0.45, collapsed: 0.55, cracked: 0.35, crumbled: 0.45, exploded: 0.35, struck: 0.35, stopped: 0.3, healed: 0.45, frozen: 0.35, won: 0.5, lost: 0.5 };
const OTHERS = 0.12;
const TOLD_ONLY = new Set(["turn", "hazard", "undone", "turnUndone"]);
export const TRAVELS = new Set(["moved", "planned", "pushed", "thrown", "pulled", "swapped", "rushed"]);
// these begin something new
const LEADS = new Set(["attack", "moved", "planned", "arrived", "stopped", "struck", "repaired", "exploded", "won", "lost"]);
const ENDS = new Set(["killed", "drowned"]);

export const walkSeconds = path => (path.length < 2 ? 0.1 : 0.08 + A_SQUARE * (path.length - 1));

// A body that is pushed after it was destroyed is only seen to fall apart where it ends up. So its end goes behind that
function inOrder(events) {
  const all = [...events];
  for (const event of events) {
    if (!ENDS.has(event.type)) continue;
    const from = all.indexOf(event);
    const last = all.findLastIndex(({ type, unit }) => unit?.id === event.unit.id && (type === "bumped" || (TRAVELS.has(type) && type !== "planned")));
    if (last > from) all.splice(last, 0, ...all.splice(from, 1));
  }
  return all;
}

// after these comes what they do
const BLOWS = new Set(["attack", "struck", "rushed"]);

// [{ events, seconds, paths }], the paths being the squares that whoever goes somewhere by themselves walks over, by ID.
//   secondsOf   how long an event takes, or undefined for as long as here
export function beatsOf(events, state, next, secondsOf = () => undefined) {
  const beats = [];
  let beat = null;
  // who went somewhere in this one: what happens to them there comes after
  let went = new Set();
  const begin = () => {
    beat = { events: [], seconds: 0, paths: {} };
    went = new Set();
    beats.push(beat);
  };
  for (const event of inOrder(events)) {
    const { type, unit } = event;
    const last = beat?.events.at(-1)?.type;
    const about = [unit, ...(type === "bumped" ? event.into : [])].map(each => each?.id);
    if (!beat || (LEADS.has(type) && !TOLD_ONLY.has(last)) || BLOWS.has(last) || about.some(id => went.has(id))) begin();
    beat.events.push(event);
    let seconds = TOLD_ONLY.has(type) ? 0 : (secondsOf(event) ?? SECONDS[type] ?? OTHERS);
    if (TRAVELS.has(type)) went.add(unit.id);
    if (type === "moved" || type === "planned") {
      const walker = (type === "moved" ? state : next).units.find(({ id }) => id === unit.id);
      const path = (type === "moved" ? pathTo(state, walker, event.to) : walker?.path) ?? [unit.square];
      beat.paths[unit.id] = path;
      seconds = walkSeconds(path);
    }
    if (type === "rushed") {
      const far = Math.max(1, Math.abs((event.to % 8) - (unit.square % 8)) + Math.abs(Math.floor(event.to / 8) - Math.floor(unit.square / 8)));
      seconds = event.to === unit.square ? 0 : 0.12 + 0.1 * far;
    }
    beat.seconds = Math.max(beat.seconds, seconds);
  }
  return beats;
}
