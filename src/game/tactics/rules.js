import { OPPOSITE, aimsOf, buildingOn, enemiesOf, figuresOf, flies, hasRule, holdersOf, inWater, isAble, isChasm, landing, pick, placesOf, reach, solidOn, squareAt, step, unitOn, who } from "./board.js";
import { acidify, auraOf, bumpOf, bury, cancel, freeze, heal, hurt, hurtUnit, ignite, place as putOn, push, settle, shield, smoke, standing } from "./effects.js";
import { planEnemies } from "./enemies.js";
import { setGoals } from "./goals.js";
import { markHazard, strikeHazard } from "./hazards.js";

// The rules of the tactics game (docs/tactics-prototype.md). No React and nothing drawn. What you do takes a state and
// gives { state, events }: a new state, the old one being left as it was, and what happened, which log.js puts in words.
//
// A state is plain data:
//   options    what can be changed about the rules, from data/tactics.yaml
//   setup      the pieces, the enemies there can be and the map, from the same file; and in a run the roster (see run.js), which
//              says by kind what your figures have become: { plain (its rule is lost), better (its weapon is), health, move }
//   seed, rng  the seed it began with, and how far along it is
//   placing    true until begin(): your figures can still be put on other squares of `zone`, or changed for others
//   turn, city, result    result is null, "won" or "lost"
//   ground     { square: kind } for what is not plain ground: water, lava, chasm, forest, sand, ice or cracked
//   fire, smoke, acid     the squares that have it
//   grounds, marks        squares; enemies come up in the grounds, and the next ones on the marks
//   hazard     { kind, squares } of what will strike by itself before the enemies do, or null
//   buildings, mountains    { square, health, shield, frozen }; of a mountain, how many more hits it stands
//   goals, tally, asset, pod, podTaken, podLost    see goals.js
//   units      { id, kind, name, side, health, most, move, attack, squares, rule (with the option rules), flies, leaps, fixed
//              (cannot be pushed), kills, aura (what it does for the other enemies), fire, acid, frozen, shield, boosted, and:
//                for a figure, walked { from, to } once it has moved, once (acted and can do it again), acted, bonus (how far
//                it can still go after acting), down (knocked out; with no squares if it fell), rose (it has got up by its rule);
//                for an enemy, plan { way, far, order, at (the id of the figure it is locked on to) }, lock (the same id,
//                from one turn to the next), holds (the ids of the figures it keeps from moving), aimed (the square it
//                aimed at last) and path (the squares it last walked over) }
//              side is "figure", "enemy", "ally" (to be kept safe), "camp" (to be destroyed) or "rock"
//   turnStart, turnsUndone    the state this turn began with, and how many turns were taken back
//   before, last    the state before the last thing you did, or null if that cannot be taken back; and what it was

// What never changes is not copied: what a battle was made of, the states before this one, and the weapon and rule of a unit.
// Written out because it is done for everything that is tried, and structuredClone takes several times as long
const SAME = new Set(["setup", "options", "turnStart", "before", "attack", "rule"]);
function copy(value) {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(copy);
  const made = {};
  for (const key of Object.keys(value)) made[key] = SAME.has(key) ? value[key] : copy(value[key]);
  return made;
}
// The copy that something you do is done to. Moves can be taken back until somebody acts; everything, with undoAll.
const after = (state, id, what) => ({ ...copy(state), before: what === "move" || state.options.undoAll ? state : null, last: { id, step: what } });

// What the rule of a piece can be: what each does is where hasRule or standing asks for it
const RULES = [
  "armor", "shield", "twice", "flies", "shove", "through", "again", "sidestep", "free", "boost", "nurse", "leech",
  "firm", "sprint", "storm", "sturdy", "regrows", "force", "ward", "rises"
];
// how much further somebody with "sprint" goes on the first turn
const SPRINT = 3;

// A kind with a + is the stronger one
export function addUnit(state, name, side, square) {
  const kind = name.replace("+", "");
  const piece = state.setup.pieces[kind];
  if (!piece) throw new Error(`No such piece: ${name}`);
  const strong = name !== kind ? piece.strong : null;
  if (name !== kind && !strong) throw new Error(`No stronger one of: ${kind}`);
  const mine = (side === "figure" && state.setup.roster?.[kind]) || {};
  const rule = (state.options.rules && !mine.plain && piece.rule) || null;
  if (rule && !RULES.includes(rule.does)) throw new Error(`No such rule: ${rule.does}`);
  const weapon = mine.better && piece.better ? { ...piece.attack, ...piece.better } : piece.attack ?? null;
  const attack = weapon && strong ? { ...weapon, effects: weapon.effects.map(effect => (effect.do === "damage" ? { ...effect, amount: strong.damage } : effect)) } : weapon;
  const health = (strong?.health ?? piece.health) + (mine.health ?? 0);
  const unit = {
    id: `unit-${state.nextId++}`,
    kind,
    side,
    name: strong ? `${piece.name} the strong` : piece.name,
    strong: !!strong,
    health,
    most: health,
    move: (piece.move ?? 0) + (mine.move ?? 0),
    attack,
    squares: [square],
    rule,
    flies: !!piece.flies,
    leaps: !!piece.leaps,
    fixed: !!piece.fixed || rule?.does === "firm",
    boss: !!piece.boss, // too big to drown
    kills: 0,
    aura: piece.auras ? pick(state, piece.auras) : null,
    fire: false,
    acid: false,
    frozen: false,
    shield: ["shield", "ward"].includes(rule?.does),
    boosted: false,
    walked: null,
    once: false,
    acted: false,
    bonus: 0,
    down: false,
    rose: false,
    plan: null,
    lock: null,
    holds: [],
    aimed: null,
    path: null
  };
  state.units.push(unit);
  return unit;
}

const GROUND = { "~": "water", "#": "chasm", L: "lava", T: "forest", s: "sand", i: "ice" };

function readMap(lines) {
  const found = { ground: {}, grounds: [], zone: [], buildings: [], mountains: [], allies: [], camps: [], starts: {} };
  const lists = { B: "buildings", M: "mountains", e: "grounds", o: "zone", V: "allies", C: "camps" };
  if (lines?.length !== 8 || lines.some(line => line.length !== 8)) throw new Error("The map has to be eight lines of eight characters");
  lines.forEach((line, y) =>
    [...line].forEach((mark, x) => {
      const square = squareAt(x, y);
      if (GROUND[mark]) found.ground[square] = GROUND[mark];
      else if (lists[mark]) found[lists[mark]].push(square);
      else if (/[1-9]/.test(mark)) {
        found.zone.push(square);
        found.starts[mark] = square;
      } else if (mark !== ".") throw new Error(`The map has a "${mark}", which means nothing`);
    })
  );
  return found;
}

// What a battle needs of the file and never changes: worked out from its options, so that a saved one does without it
function setupOf(config, options) {
  const map = config.maps[options.map];
  if (!map) throw new Error(`No such map: ${options.map}`);
  const [first, also] = [options.enemies, options.also].map(group => {
    if (group && !config.enemies[group]) throw new Error(`No such enemies: ${group}`);
    return config.enemies[group] ?? { start: [], more: [] };
  });
  // those who join take the place of the last ones, so that there are as many
  const enemies = { start: [...first.start.slice(0, Math.max(0, first.start.length - also.start.length)), ...also.start], more: [...first.more, ...also.more] };
  return { pieces: config.pieces, enemies, map, roster: options.roster ?? null };
}

// config is data/tactics.yaml; options go over those of the map, and those over the ones in it. The enemies are there but do
// nothing until begin(). Besides those of the file, options can have the `team` (three kinds) and a `roster`.
export function createBattle(config, seed, options = {}) {
  const name = options.map ?? config.options.map;
  const all = { ...config.options, ...config.maps[name]?.options, ...options, map: name };
  const setup = setupOf(config, all);
  const { map: about, enemies } = setup;
  const map = readMap(about.lines);
  const state = {
    options: all,
    setup,
    seed,
    rng: seed,
    nextId: 1,
    placing: true,
    turn: 1,
    city: all.city,
    result: null,
    ground: map.ground,
    fire: [],
    smoke: [],
    acid: [],
    grounds: map.grounds,
    zone: map.zone,
    marks: [],
    hazard: null,
    buildings: map.buildings.map(square => ({ square, health: all.building, shield: false, frozen: false })),
    // without them that ground is like any other
    mountains: all.mountain > 0 ? map.mountains.map(square => ({ square, health: all.mountain })) : [],
    goals: [],
    tally: { kills: 0, stopped: 0, lost: 0, down: 0 },
    asset: null,
    pod: null,
    podTaken: false,
    podLost: false,
    units: [],
    turnStart: null,
    turnsUndone: 0,
    before: null,
    last: null
  };
  (options.team ?? config.team).forEach((kind, i) => {
    const start = map.starts[i + 1];
    if (start === undefined) throw new Error(`The map has no ${i + 1} for ${kind}`);
    addUnit(state, kind, "figure", start);
  });
  for (const square of map.allies) addUnit(state, "villager", "ally", square);
  for (const square of map.camps) addUnit(state, "camp", "camp", square);
  for (const kind of [...(about.boss ? [about.boss] : []), ...enemies.start].slice(0, enemies.start.length)) {
    const free = state.grounds.filter(square => !unitOn(state, square));
    if (free.length === 0) throw new Error("The map has too few e for the enemies that start");
    addUnit(state, kind, "enemy", pick(state, free));
  }
  setGoals(state, about.goals ?? []);
  return state;
}

// A battle as it can be written down: how it was when this turn began, without what is in the file and what could be taken
// back. One that is over, and cannot be taken back, stays over.
export const saved = state => ({ ...(state.result && !state.before ? state : state.turnStart ?? state), setup: null, turnStart: null, before: null, last: null });

export function restored(config, battle) {
  const state = { ...battle, setup: setupOf(config, battle.options) };
  return state.placing ? state : { ...state, turnStart: copy(state) };
}

// ---------- an attack ----------

const DO = {
  damage: (state, { square }, effect, { unit, events, extra }) => hurt(state, square, effect.amount + extra, events, unit),
  push: (state, { square, way }, effect, { unit, events }) => push(state, square, way, events, unit),
  // the other way: towards who attacks
  pull: (state, { square, way }, effect, { unit, events }) => push(state, square, OPPOSITE[way], events, unit),
  fire: (state, { square }, effect, { events }) => ignite(state, square, events),
  smoke: (state, { square }, effect, { events }) => smoke(state, square, events),
  acid: (state, { square }, effect, { events }) => acidify(state, square, events),
  freeze: (state, { square }, effect, { events }) => freeze(state, square, events),
  shield: (state, { square }, effect, { events }) => shield(state, square, events),
  // whatever it was about to do
  tie(state, { square }, effect, { events }) {
    const target = unitOn(state, square);
    if (target && !target.dead) cancel(state, target, events);
  },
  // only what it was about to do; one that is locked on does not aim any way
  flip(state, { square }, effect, { events }) {
    const target = unitOn(state, square);
    if (target?.side !== "enemy" || target.dead || !target.plan || target.plan.at) return;
    target.plan.way = OPPOSITE[target.plan.way];
    letGoOf(target);
    events.push({ type: "flipped", unit: who(target) });
  },
  // to the other side of who attacks
  throw(state, { square, way }, effect, { unit, events }) {
    const target = unitOn(state, square);
    const back = step(unit.squares[0], OPPOSITE[way]);
    if (!target || target.fixed || back === null) return;
    events.push({ type: "thrown", unit: who(target), to: back });
    putOn(state, target, [back], events, unit);
  },
  // whoever is there comes along the line, or who attacks goes to what cannot come
  hook(state, { square, way }, effect, { unit, events }) {
    const target = unitOn(state, square);
    const comes = target && !target.fixed;
    const [who1, to] = comes ? [target, step(unit.squares[0], way)] : [unit, step(square, OPPOSITE[way])];
    events.push({ type: "pulled", unit: who(who1), to });
    putOn(state, who1, [to], events, unit);
  },
  // who attacks goes there, and whoever is there to where it was
  swap(state, { square }, effect, { unit, events }) {
    const [own] = unit.squares;
    const target = unitOn(state, square);
    events.push({ type: "swapped", unit: who(unit), to: square });
    if (target) events.push({ type: "swapped", unit: who(target), to: own });
    // both are there before anything acts on either
    unit.squares = [square];
    if (target) target.squares = [own];
    putOn(state, unit, [square], events, unit);
    if (target) putOn(state, target, [own], events, unit);
  },
  // on a square with nobody; it stays there, in the way
  rock(state, { square }, effect, { events }) {
    if (unitOn(state, square) || solidOn(state, square) || isChasm(state, square)) return;
    const rock = addUnit(state, "rock", "rock", square);
    events.push({ type: "rock", unit: who(rock), square });
    settle(state, rock, events);
  }
};

const letGoOf = enemy => (enemy.holds = []);

function strike(state, unit, aim, events) {
  const hit = landing(state, unit, aim);
  if (!hit) return;
  events.push({ type: "attack", unit: who(unit), attack: unit.attack.name, square: hit.square });
  const extra = unit.boosted ? 1 : 0;
  unit.boosted = false;
  // where everything goes is settled before anybody moves
  const all = unit.attack.effects.map(effect => ({ effect, places: placesOf(state, unit, effect, hit.square, aim.way) }));
  const { shape } = unit.attack;
  const free = !unitOn(state, hit.square) && !solidOn(state, hit.square);
  const burning = !!unitOn(state, hit.square)?.fire;
  // one that charges stops in front of what it runs into, or goes as far as there is nothing
  const stop = shape === "leap" ? hit.square : shape === "charge" ? (free ? hit.square : hit.path.at(-1)) : undefined;
  if (stop !== undefined) {
    events.push({ type: "rushed", unit: who(unit), to: stop });
    putOn(state, unit, [stop], events, unit);
  }
  for (const { effect, places } of all) {
    // a rock is instead of the rest, where there is nobody to hit
    if (effect.unless === "empty" && free) continue;
    if (effect.only === "empty" && !free) continue;
    if (effect.only === "burning" && !burning) continue;
    const does = DO[effect.do];
    if (!does) throw new Error(`No such effect: ${effect.do}`);
    for (const spot of places) {
      if (effect.spares === "buildings" && buildingOn(state, spot.square)) continue;
      does(state, spot, effect, { unit, events, extra: effect.do === "damage" ? extra : 0 });
    }
  }
  bury(state, events, unit);
}

// ---------- before the first turn ----------

export const unitOf = (state, id) => state.units.find(unit => unit.id === id);

const refuse = what => {
  throw new Error(`Not allowed: ${what}`);
};

// Where a figure can be put
export const startsOf = state => (state.placing ? state.zone.filter(square => !unitOn(state, square)) : []);

export function place(state, id, square) {
  if (unitOf(state, id)?.side !== "figure" || !startsOf(state).includes(square)) refuse("place");
  const next = copy(state);
  unitOf(next, id).squares = [square];
  return { state: next, events: [] };
}

// Another figure in the place of that one
export function swap(state, id, kind) {
  const unit = unitOf(state, id);
  if (!state.placing || unit?.side !== "figure" || (state.setup.roster && !state.setup.roster[kind]) || figuresOf(state).some(other => other.kind === kind)) refuse("swap");
  const next = copy(state);
  const at = next.units.findIndex(other => other.id === id);
  next.units[at] = addUnit(next, kind, "figure", unit.squares[0]);
  next.units.pop();
  return { state: next, events: [], id: next.units[at].id };
}

export function begin(state) {
  if (!state.placing) refuse("begin");
  return startTurn({ ...copy(state), placing: false }, []);
}

// The golden weapon comes down on the second turn, on ground where it could be reached
function dropPod(state, events) {
  if (!state.goals.includes("pod") || state.turn !== 2) return;
  const free = Array.from({ length: 64 }, (_, square) => square).filter(
    square => !unitOn(state, square) && !solidOn(state, square) && !state.ground[square] && !state.grounds.includes(square) && !state.fire.includes(square)
  );
  if (free.length === 0) return;
  state.pod = pick(state, free);
  events.push({ type: "pod", square: state.pod });
}

// What strikes by itself is shown, the enemies move and aim, and it is your turn
function startTurn(state, events) {
  events.push({ type: "turn", turn: state.turn });
  dropPod(state, events);
  markHazard(state, events);
  planEnemies(state, events);
  bury(state, events);
  Object.assign(state, { turnStart: null, before: null, last: null });
  state.turnStart = copy(state);
  return { state, events };
}

// ---------- what you can do ----------

const isIn = (state, unit) => !state.placing && !state.result && unit?.side === "figure" && !unit.down;
const canAct = (state, unit) => isIn(state, unit) && !unit.acted && isAble(state, unit);

// Its action is spent, unless it has another
function spend(unit) {
  if (hasRule(unit, "twice") && !unit.walked && !unit.once) unit.once = true;
  else {
    unit.acted = true;
    unit.bonus = hasRule(unit, "again") ? unit.move : hasRule(unit, "sidestep") ? 1 : 0;
  }
}

export const movesOf = (state, id) => {
  const unit = unitOf(state, id);
  if (!isIn(state, unit) || unit.frozen || holdersOf(state, unit).length > 0) return [];
  const further = hasRule(unit, "sprint") && state.turn === 1 ? SPRINT : 0;
  const far = unit.acted ? unit.bonus : unit.walked || unit.once ? 0 : unit.move + further;
  return reach(state, unit, far).map(squares => squares[0]);
};

export const targetsOf = (state, id) => {
  const unit = unitOf(state, id);
  return canAct(state, unit) ? aimsOf(state, unit) : [];
};

export const canRepair = (state, id) => {
  const unit = unitOf(state, id);
  // it is also the way out of the ice
  return (
    isIn(state, unit) && !unit.acted && isAble(state, { ...unit, frozen: false }) && (unit.health < unit.most || unit.fire || unit.acid || unit.frozen || hasRule(unit, "shove"))
  );
};

// The last step, whatever it was, and then the one before. With undoAll also the one that lost the battle, which is not over
// until you end the turn.
export const canUndo = state => !!state.before && (state.options.undoAll || !state.result);

export const canUndoTurn = state =>
  state.options.undoAll
    ? canUndo(state)
    : !state.placing && !state.result && state.turnsUndone < state.options.undoTurns && state.units.some(unit => unit.walked || unit.once || unit.acted);

export function move(state, id, square) {
  if (!movesOf(state, id).includes(square)) refuse("move");
  const next = after(state, id, "move");
  const unit = unitOf(next, id);
  const events = [{ type: "moved", unit: who(unit), to: square }];
  if (unit.acted) unit.bonus = 0;
  else unit.walked = { from: unit.squares, to: [square] };
  putOn(next, unit, [square], events);
  if (hasRule(unit, "nurse")) {
    for (const other of next.units) {
      if (other !== unit && other.side === "figure" && other.squares.some(own => [0, 1, 2, 3].some(i => step(square, ["up", "right", "down", "left"][i]) === own))) heal(next, other, 1, events);
    }
  }
  bury(next, events);
  return { state: next, events };
}

export function attack(state, id, { way, far }) {
  if (!targetsOf(state, id).some(aim => aim.way === way && aim.far === far)) refuse("attack");
  const next = after(state, id, "action");
  const unit = unitOf(next, id);
  const events = [];
  spend(unit);
  strike(next, unit, { way, far }, events);
  return { state: next, events };
}

// The same attack, tried on a copy. A building is taken to feel it: whether it will is not known, nor given away.
export const preview = (state, id, aim) => attack({ ...state, options: { ...state.options, resist: 0 } }, id, aim);

export function repair(state, id) {
  if (!canRepair(state, id)) refuse("repair");
  const next = after(state, id, "action");
  const unit = unitOf(next, id);
  const events = [{ type: "repaired", unit: who(unit) }];
  heal(next, unit, unit.boosted ? 2 : 1, events);
  unit.boosted = false;
  spend(unit);
  if (hasRule(unit, "shove")) {
    for (const { square, way } of placesOf(next, unit, { to: "around" }, unit.squares[0], "up")) push(next, square, way, events, unit);
    bury(next, events, unit);
  }
  return { state: next, events };
}

export function undo(state) {
  if (!canUndo(state)) refuse("undo");
  return { state: state.before, events: [{ type: "undone", unit: who(unitOf(state.before, state.last.id)), step: state.last.step }] };
}

export function undoTurn(state) {
  if (!canUndoTurn(state)) refuse("undo the turn");
  const next = copy(state.turnStart);
  next.turnStart = state.turnStart;
  // only counted where it is limited
  next.turnsUndone = state.turnsUndone + (state.options.undoAll ? 0 : 1);
  return { state: next, events: [{ type: "turnUndone", turn: next.turn }] };
}

// ---------- the end of the turn ----------

// Who is stopped stays under its mark and tries again the next turn
function arrive(state, events) {
  const { marks } = state;
  state.marks = [];
  for (const square of marks) {
    const above = unitOn(state, square);
    if (above) {
      state.marks.push(square);
      state.tally.stopped += 1;
      events.push({ type: "stopped", unit: who(above) });
      hurtUnit(state, above, bumpOf(state, above), events);
    } else if (!solidOn(state, square) && !["water", "lava", "chasm"].includes(state.ground[square])) {
      const unit = addUnit(state, pick(state, state.setup.enemies.more), "enemy", square);
      events.push({ type: "arrived", unit: who(unit) });
      settle(state, unit, events);
    }
  }
  bury(state, events);
}

// In the order of the game: what holds lets go, fire burns, smoke hurts if there is a storm, what strikes by itself does, the enemies attack in their order,
// new ones come up, and all move and aim again
export function endTurn(state) {
  if (state.placing || state.result) refuse("end the turn");
  const next = { ...copy(state), before: null, last: null };
  const events = [];
  for (const enemy of enemiesOf(next)) enemy.holds = [];

  for (const unit of [...next.units]) if (unit.fire) hurtUnit(next, unit, 1, events, null, "fire");
  const [storm] = standing(next, "storm");
  if (storm) for (const enemy of enemiesOf(next)) if (enemy.squares.some(square => next.smoke.includes(square))) hurtUnit(next, enemy, 1, events, storm, "storm");
  if (auraOf(next, "heal")) for (const enemy of enemiesOf(next)) if (enemy.health < enemy.most && enemy.aura !== "heal") heal(next, enemy, 1, events);
  bury(next, events);
  strikeHazard(next, events);
  bury(next, events);
  if (next.result) return { state: next, events };

  const attackers = enemiesOf(next).filter(({ plan }) => plan).sort((a, b) => a.plan.order - b.plan.order);
  for (const enemy of attackers) {
    // one of the others may have finished it off
    if (!next.units.includes(enemy)) continue;
    // smoke or ice may have come to it since
    if (enemy.plan && isAble(next, enemy)) strike(next, enemy, enemy.plan, events);
    if (next.result) return { state: next, events };
  }
  if (next.turn >= next.options.turns) {
    next.result = "won";
    return { state: next, events: [...events, { type: "won" }] };
  }
  arrive(next, events);
  next.turn += 1;
  for (const unit of next.units) Object.assign(unit, { walked: null, once: false, acted: false, bonus: 0 });
  for (const unit of standing(next, "regrows")) heal(next, unit, 1, events);
  for (const unit of standing(next, "ward")) if (unit.squares.length > 0) shield(next, unit.squares[0], events);
  return startTurn(next, events);
}

export { flies, inWater };
