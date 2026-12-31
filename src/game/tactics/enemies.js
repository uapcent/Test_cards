import { aimsOf, buildingOn, damageOf, distance, enemiesOf, hasRule, isAble, isEdge, isYours, landing, mountainOn, pathTo, pick, placesOf, reach, roll, unitOn, who } from "./board.js";
import { settle } from "./effects.js";

// What the enemies do between two of your turns: where the next ones will come up, where each goes and what it aims at.
// One at a time, with no plan together and no looking ahead. These change the state they are given and add to the events.

// As in Into the Breach (docs/tactics-prototype.md): what hitting something is worth, and what it is to hit the same again
const WORTH = { building: 5, yours: 5, own: -2, again: -5 };

// Adds to the marks that are still there, which are those of the arrivals that were stopped
function markArrivals(state) {
  const { turns, most, perTurn } = state.options;
  // whoever came after the last attack would do nothing
  if (state.turn >= turns) {
    state.marks = [];
    return;
  }
  const count = Math.min(perTurn, most - enemiesOf(state).length);
  while (state.marks.length < count) {
    const free = state.grounds.filter(square => !unitOn(state, square) && !state.marks.includes(square) && !["water", "chasm", "lava"].includes(state.ground[square]));
    if (free.length === 0) return;
    state.marks.push(pick(state, free));
  }
}

// How bad a place is to stand: worst a mark or what will strike by itself, then fire, acid and smoke, then where one that has
// aimed before it will hit, then the edge, where it could hardly be pushed. It takes the worse only when it reaches nothing
// better, whatever it could hit from there.
const WORSE = { edge: 1, attack: 2, ground: 3, mark: 4, hazard: 5 };
const nameOfWorse = bad => Object.keys(WORSE).find(key => WORSE[key] === bad);

function badness(state, unit, squares) {
  const on = list => squares.some(square => list.includes(square));
  if (on(state.hazard?.squares ?? [])) return WORSE.hazard;
  if (on(state.marks)) return WORSE.mark;
  if ((on(state.fire) && !unit.fire) || (on(state.acid) && !unit.acid) || on(state.smoke)) return WORSE.ground;
  const others = enemiesOf(state).filter(({ id, plan }) => plan && id !== unit.id);
  // in the line of one it would be hit as well, in place of who is at the end of it
  const hits = others.flatMap(other => [...damageOf(state, other, other.plan).map(({ square }) => square), ...(landing(state, other, other.plan)?.path ?? [])]);
  if (on(hits)) return WORSE.attack;
  return squares.some(isEdge) ? WORSE.edge : 0;
}

function worthOf(state, unit, aim) {
  let worth = 0;
  for (const { square } of damageOf(state, unit, aim)) {
    const other = state.units.find(({ id, squares }) => id !== unit.id && squares.includes(square));
    if (buildingOn(state, square)) worth += WORTH.building;
    else if (other && !other.down && other.side !== "rock") worth += isYours(other) ? WORTH.yours : WORTH.own;
  }
  // it had rather try another, but it is better than nothing
  return worth > 0 && aim.square === unit.aimed ? Math.max(1, worth + WORTH.again) : worth;
}

function choose(state, unit) {
  const goals = [...state.buildings.map(({ square }) => square), ...state.units.filter(other => isYours(other) && !other.down).flatMap(({ squares }) => squares)];
  const places = [unit.squares, ...reach(state, unit)].map(squares => ({ squares, bad: badness(state, unit, squares) }));
  const least = Math.min(...places.map(({ bad }) => bad));
  const options = places.filter(({ bad }) => bad === least).flatMap(({ squares }) => {
    // it reaches that figure from anywhere
    if (unit.lock) return [{ squares, aim: { way: "up", far: 1, at: unit.lock }, worth: 0 }];
    const there = { ...unit, squares };
    const aims = isAble(state, there) ? aimsOf(state, there).map(aim => ({ squares, aim, worth: worthOf(state, there, aim) })).filter(({ worth }) => worth > 0) : [];
    // with nothing to hit from anywhere, the closer the better; one that only helps the others keeps off instead
    const near = goals.length ? Math.min(...goals.map(goal => distance(goal, squares[0]))) : 0;
    return aims.length > 0 ? aims : [{ squares, aim: null, worth: unit.attack ? -near : near - 100 }];
  });
  const best = Math.max(...options.map(({ worth }) => worth));
  // one time in four it takes the second best there is
  const seconds = options.filter(({ worth }) => worth > 0 && worth < best);
  if (state.options.second > 0 && seconds.length > 0 && roll(state) < state.options.second) {
    const next = Math.max(...seconds.map(({ worth }) => worth));
    return pick(state, seconds.filter(({ worth }) => worth === next));
  }
  const equal = options.filter(({ worth }) => worth === best);
  const staying = state.options.stayPut ? equal.filter(({ squares }) => squares === unit.squares) : [];
  return pick(state, staying.length > 0 ? staying : equal);
}

// What it is about to hit, for the log: everything its attack is for, or could hit by the way
function targetsOf(state, enemy) {
  if (!enemy.plan) return [];
  return damageOf(state, enemy, enemy.plan).flatMap(({ square }) => {
    const unit = unitOn(state, square);
    if (unit) return unit.down ? [] : [who(unit)];
    if (buildingOn(state, square)) return [{ square }];
    return mountainOn(state, square) ? [{ square, mountain: true }] : [];
  });
}

// It holds the figures right in front of it, from now until one of the two is moved
function hold(state, enemy) {
  if (!state.options.holds || !enemy.attack?.holds || !enemy.plan || enemy.plan.at) return [];
  const hit = landing(state, enemy, enemy.plan);
  if (!hit) return [];
  return placesOf(state, enemy, { to: enemy.attack.holds === true ? "target" : enemy.attack.holds }, hit.square, enemy.plan.way)
    .map(({ square }) => unitOn(state, square))
    .filter(unit => unit?.side === "figure" && !unit.down && !hasRule(unit, "free"));
}

// Those that came up since get what gives the others more health, too
function lend(state) {
  if (!enemiesOf(state).some(({ aura }) => aura === "health")) return;
  for (const unit of enemiesOf(state)) {
    if (unit.lent || unit.aura === "health") continue;
    Object.assign(unit, { lent: true, most: unit.most + 1, health: unit.health + 1 });
  }
}

export function planEnemies(state, events) {
  lend(state);
  markArrivals(state);
  let order = 0;
  // what they were up to is over: nobody has to keep off it any more
  for (const enemy of enemiesOf(state)) {
    const locked = state.units.find(({ id }) => id === enemy.lock);
    Object.assign(enemy, { plan: null, holds: [], path: null, lock: locked && !locked.down ? locked.id : null });
  }
  for (const enemy of enemiesOf(state)) {
    if (enemy.frozen) {
      events.push({ type: "stuck", unit: who(enemy) });
      continue;
    }
    const { squares, aim } = choose(state, enemy);
    const before = who(enemy);
    const worse = badness(state, enemy, enemy.squares);
    enemy.path = pathTo(state, enemy, squares[0]);
    enemy.squares = squares;
    enemy.plan = aim && { way: aim.way, far: aim.far, at: aim.at, order: ++order };
    if (aim && !aim.at) enemy.aimed = aim.square;
    // what it had to get away from, which can be the only reason to move
    const leaves = worse > badness(state, enemy, squares) ? nameOfWorse(worse) : null;
    const held = hold(state, enemy);
    enemy.holds = held.map(({ id }) => id);
    events.push({ type: "planned", unit: before, to: squares[0], order: enemy.plan?.order, targets: targetsOf(state, enemy), held: held.map(who), locked: !!enemy.lock, leaves });
    // where it stops acts on it as on anybody
    settle(state, enemy, events);
  }
}
