import { beside, buildingOn, enemiesOf, flies, groundOn, hasRule, holdersOf, inSmoke, inWater, isChasm, isWater, isYours, mountainOn, roll, shifted, solidOn, unitOn, who } from "./board.js";

// What happens to those on the board and to its squares: damage, pushes, fire, smoke, acid and ice. All of these change the
// state they are given and add to the events. `by` is whose attack it comes from, if it is anybody's.

const drop = (list, square) => list.filter(other => other !== square);

// ---------- holds and locks ----------

// A unit has been moved from its square, or can hold nobody any more: it lets go, and is let go
export function letGo(state, unit, events) {
  const held = state.units.filter(other => !other.down && state.units.some(({ holds }) => holds.includes(other.id)));
  for (const enemy of state.units) enemy.holds = enemy === unit ? [] : enemy.holds.filter(id => id !== unit.id);
  for (const other of held) if (holdersOf(state, other).length === 0) events.push({ type: "freed", unit: who(other) });
}

// Smoke, ice, water and webs do away with what it was about to do, even if it gets out of them before its turn
export function cancel(state, unit, events) {
  if (unit.side !== "enemy") return;
  letGo(state, unit, events);
  if (!unit.plan) return;
  unit.plan = null;
  events.push({ type: "cancelled", unit: who(unit) });
}

// From now on its attack is for that figure and goes where it goes, whatever it was aiming at. One that had nothing to do
// attacks after all the others.
function lockOn(state, unit, figure, events) {
  if (unit.plan?.at === figure.id) return;
  const order = unit.plan?.order ?? 1 + Math.max(0, ...enemiesOf(state).map(({ plan }) => plan?.order ?? 0));
  unit.lock = figure.id;
  unit.plan = { way: "up", far: 1, at: figure.id, order };
  events.push({ type: "locked", unit: who(unit), on: who(figure) });
}

// ---------- damage ----------

// Your figures with a rule that helps the others, while they are not knocked out
export const standing = (state, does) => state.units.filter(unit => unit.side === "figure" && !unit.down && hasRule(unit, does));

const auraOf = (state, does) => enemiesOf(state).find(unit => unit.aura === does);
const isArmored = (state, unit) => hasRule(unit, "armor") || (unit.side === "enemy" && unit.aura !== "armor" && !!auraOf(state, "armor"));

// What an attack does to a unit, before its shield and its ice. Acid doubles it, and eats through armour.
export const feltBy = (state, unit, amount) => (unit.acid ? amount * 2 : isArmored(state, unit) ? Math.max(0, amount - 1) : amount);

// An enemy is only taken off the board once the attack is over (see bury): until then its body can be pushed into others
export function die(state, unit, events, by, type = "killed", how = null) {
  unit.health = 0;
  if (unit.side === "figure") {
    if (type === "killed" && hasRule(unit, "rises") && !unit.rose) {
      Object.assign(unit, { rose: true, health: 1 });
      events.push({ type: "risen", unit: who(unit), amount: 1 });
      return;
    }
    Object.assign(unit, { down: true, fire: false, boosted: false });
    state.tally.down += 1;
    events.push({ type: type === "killed" ? "down" : type, unit: who(unit) });
    return;
  }
  unit.dead = true;
  events.push({ type, unit: who(unit) });
  letGo(state, unit, events);
  if (unit.side !== "enemy") return;
  state.tally.kills += 1;
  if (by?.side !== "figure") return;
  by.kills += 1;
  if (by.down) return;
  if (hasRule(by, "boost") && !by.boosted) {
    by.boosted = true;
    events.push({ type: "boosted", unit: who(by) });
  }
  // a kill by a push into something does not count for this
  if (how === "attack" && state.units.some(other => other.side === "figure" && hasRule(other, "leech"))) heal(state, by, 1, events);
}

// `how` is "attack", or else armour and acid have no say in it: "push" (into something, by an arrival or by an explosion),
// "fire" or "storm"
export function hurtUnit(state, unit, amount, events, by = null, how = "push") {
  if (unit.down || unit.dead || amount <= 0) return;
  if (how === "push" && hasRule(unit, "sturdy")) {
    events.push({ type: "armored", unit: who(unit) });
    return;
  }
  if (unit.shield) {
    unit.shield = false;
    events.push({ type: "shielded", unit: who(unit) });
    return;
  }
  if (unit.frozen) {
    unit.frozen = false;
    events.push({ type: "thawed", unit: who(unit) });
    settle(state, unit, events, by);
    return;
  }
  const felt = how === "attack" ? feltBy(state, unit, amount) : amount;
  if (felt === 0) {
    events.push({ type: "armored", unit: who(unit) });
    return;
  }
  unit.health = Math.max(0, unit.health - felt);
  events.push({ type: "hurt", unit: who(unit), amount: felt });
  if (unit.health === 0) die(state, unit, events, by, "killed", how);
  else if (state.options.lock && unit.attack?.locks && by?.side === "figure" && !by.down) lockOn(state, unit, by, events);
}

export function hurtBuilding(state, building, amount, events) {
  const { square } = building;
  for (const cover of ["shield", "frozen"]) {
    if (!building[cover]) continue;
    building[cover] = false;
    events.push({ type: "covered", square, cover });
    return;
  }
  if (state.options.resist > 0 && roll(state) < state.options.resist) {
    events.push({ type: "resisted", square });
    return;
  }
  // it cannot lose more than it had left, and neither can the city through it
  const lost = Math.min(amount, building.health);
  building.health -= lost;
  state.city = Math.max(0, state.city - lost);
  state.tally.lost += lost;
  events.push({ type: "damaged", square, amount: lost });
  if (building.health === 0) {
    state.buildings = state.buildings.filter(other => other !== building);
    events.push({ type: "collapsed", square });
  }
  if (state.city === 0 && !state.result) {
    state.result = "lost";
    events.push({ type: "lost" });
  }
}

// One hit is one, however strong
function hurtMountain(state, mountain, events) {
  mountain.health -= 1;
  events.push({ type: mountain.health > 0 ? "cracked" : "crumbled", square: mountain.square });
  if (mountain.health === 0) state.mountains = state.mountains.filter(other => other !== mountain);
}

// By an attack, whatever is there, and the ground itself: a forest burns, sand flies up as smoke and ice breaks
export function hurt(state, square, amount, events, by) {
  if (amount <= 0) return;
  const unit = unitOn(state, square);
  const building = buildingOn(state, square);
  const mountain = mountainOn(state, square);
  if (unit) hurtUnit(state, unit, amount, events, by, "attack");
  if (building) hurtBuilding(state, building, amount, events);
  if (mountain) hurtMountain(state, mountain, events);
  if (state.pod === square) losePod(state, events);

  const ground = groundOn(state, square);
  // whoever is on it burns too, unless this same attack takes it away from there (see bury)
  if (ground === "forest") ignite(state, square, events, false);
  if (ground === "sand") smoke(state, square, events);
  if (ground === "ice") {
    state.ground[square] = "cracked";
    events.push({ type: "iceCracks", square });
  }
  if (ground === "cracked") {
    state.ground[square] = "water";
    events.push({ type: "iceBreaks", square });
  }
}

export function heal(state, unit, amount, events) {
  if (unit.down && unit.squares.length === 0) return;
  const gained = Math.min(amount, unit.most - unit.health);
  const cured = unit.fire || unit.acid || unit.frozen;
  if (gained === 0 && !cured) return;
  Object.assign(unit, { health: unit.health + gained, fire: false, acid: false, frozen: false });
  events.push({ type: unit.down ? "risen" : "healed", unit: who(unit), amount: gained });
  unit.down = false;
}

// ---------- what stays on a square or on a unit ----------

// A shield keeps all of these off, without breaking
export function burn(state, unit, events) {
  if (unit.shield || unit.down || unit.dead) return;
  if (unit.frozen) {
    unit.frozen = false;
    events.push({ type: "thawed", unit: who(unit) });
  }
  if (unit.fire || (isWater(state, unit.squares[0]) && groundOn(state, unit.squares[0]) !== "lava" && !flies(unit))) return;
  unit.fire = true;
  events.push({ type: "burns", unit: who(unit) });
}

// Fire melts ice, does not take on water or over a hole, and drives smoke away
export function ignite(state, square, events, all = true) {
  const ground = groundOn(state, square);
  if (ground === "ice" || ground === "cracked") {
    state.ground[square] = "water";
    events.push({ type: "iceBreaks", square });
  } else if (!ground || ground === "forest" || ground === "sand") {
    if (ground === "forest") delete state.ground[square];
    state.smoke = drop(state.smoke, square);
    state.acid = drop(state.acid, square);
    if (!state.fire.includes(square) && !solidOn(state, square)) {
      state.fire.push(square);
      events.push({ type: "fire", square });
    }
  }
  const unit = unitOn(state, square);
  if (unit && all) burn(state, unit, events);
}

// It puts out who is on fire
function choke(state, unit, events) {
  if (unit.dead || !unit.squares.some(square => state.smoke.includes(square))) return;
  unit.fire = false;
  if (inSmoke(state, unit)) cancel(state, unit, events);
}

export function smoke(state, square, events) {
  // the sand is in the air now, and does not come again
  if (groundOn(state, square) === "sand") delete state.ground[square];
  state.fire = drop(state.fire, square);
  if (!state.smoke.includes(square)) {
    state.smoke.push(square);
    events.push({ type: "smoke", square });
  }
  const unit = unitOn(state, square);
  if (unit) choke(state, unit, events);
}

export function acidify(state, square, events) {
  const unit = unitOn(state, square);
  if (unit && !unit.down && !unit.dead) {
    if (unit.shield || unit.acid) return;
    unit.acid = true;
    events.push({ type: "acid", unit: who(unit) });
  } else if (!solidOn(state, square) && !isChasm(state, square) && !state.acid.includes(square)) {
    state.acid.push(square);
    state.fire = drop(state.fire, square);
    events.push({ type: "pool", square });
  }
}

export function freeze(state, square, events) {
  state.fire = drop(state.fire, square);
  const unit = unitOn(state, square);
  const building = buildingOn(state, square);
  if (building && !building.shield) building.frozen = true;
  if (building) events.push({ type: "iced", square });
  if (["water", "cracked"].includes(groundOn(state, square))) {
    state.ground[square] = "ice";
    events.push({ type: "iceForms", square });
  }
  if (!unit || unit.shield || unit.down || unit.dead) return;
  Object.assign(unit, { frozen: true, fire: false });
  events.push({ type: "frozen", unit: who(unit) });
  cancel(state, unit, events);
  settle(state, unit, events);
}

export function shield(state, square, events) {
  const unit = unitOn(state, square) ?? buildingOn(state, square);
  if (!unit || unit.down || unit.shield) return;
  unit.shield = true;
  events.push({ type: "shieldUp", unit: unit.squares ? who(unit) : null, square });
}

// ---------- where a unit ends up ----------

// What it costs to be pushed into something, or to stand where somebody comes up
export const bumpOf = (state, unit) => (unit.side === "enemy" && standing(state, "force").length > 0 ? 2 : 1);

const losePod = (state, events) => {
  events.push({ type: "podLost", square: state.pod });
  state.pod = null;
  state.podLost = true;
};

// After it has stopped on a square, by walking or by force: what is there acts on it
export function settle(state, unit, events, by = null) {
  const [square] = unit.squares;
  if (square === undefined || unit.dead) return;
  if (!flies(unit)) {
    if (isChasm(state, square)) {
      const figure = unit.side === "figure";
      if (!unit.down || !figure) die(state, unit, events, by, "fell");
      else events.push({ type: "fell", unit: who(unit) });
      // nothing is left of it to be healed
      if (figure) {
        letGo(state, unit, events);
        unit.squares = [];
      }
      return;
    }
    if (inWater(state, unit)) {
      if (unit.side !== "figure" && !unit.boss) {
        die(state, unit, events, by, "drowned");
        return;
      }
      const lava = groundOn(state, square) === "lava";
      if (!lava) unit.fire = false;
      if (!unit.down) events.push({ type: "soaked", unit: who(unit), lava });
      if (lava) burn(state, unit, events);
      cancel(state, unit, events);
    }
  }
  if (unit.down) return;
  choke(state, unit, events);
  if (state.fire.includes(square)) burn(state, unit, events);
  if (state.acid.includes(square) && !unit.acid && !unit.shield) {
    // on the ground it is taken up, in water it stays
    if (!isWater(state, square)) state.acid = drop(state.acid, square);
    acidify(state, square, events);
  }
  if (state.pod === square) {
    if (unit.side === "figure") {
      state.pod = null;
      state.podTaken = true;
      events.push({ type: "podTaken", unit: who(unit) });
    } else losePod(state, events);
  }
}

// Puts a unit on other squares
export function place(state, unit, squares, events, by = null) {
  unit.squares = squares;
  letGo(state, unit, events);
  settle(state, unit, events, by);
}

export function push(state, square, way, events, by) {
  const unit = unitOn(state, square);
  if (!unit || unit.fixed) return;
  const to = shifted(unit.squares, way);
  if (!to) return;

  const inTheWay = [...new Set(to.map(next => unitOn(state, next) ?? solidOn(state, next)))].filter(thing => thing && thing !== unit);
  if (inTheWay.length > 0) {
    events.push({ type: "bumped", unit: who(unit), into: inTheWay.map(thing => (thing.squares ? who(thing) : { square: thing.square, mountain: state.mountains.includes(thing) })) });
    hurtUnit(state, unit, bumpOf(state, unit), events, by);
    for (const thing of inTheWay) {
      if (thing.squares) hurtUnit(state, thing, bumpOf(state, thing), events, by);
      else if (state.mountains.includes(thing)) hurtMountain(state, thing, events);
      else hurtBuilding(state, thing, 1, events);
    }
    return;
  }
  events.push({ type: "pushed", unit: who(unit), to: to[0] });
  place(state, unit, to, events, by);
}

// Once an attack is over: the dead leave the board, and what they leave behind acts
export function bury(state, events, by = null) {
  // those who were not pushed away from a forest that burns now, or from ice that broke
  for (const unit of [...state.units]) {
    const [square] = unit.squares;
    if (unit.dead || square === undefined) continue;
    if (events.some(event => event.type === "fire" && event.square === square) && state.fire.includes(square)) burn(state, unit, events);
    if (events.some(event => event.type === "iceBreaks" && event.square === square) && inWater(state, unit)) settle(state, unit, events, by);
  }
  let dead;
  while ((dead = state.units.filter(unit => unit.dead)).length > 0) {
    // those that an explosion kills explode too, once these are gone
    const explode = dead.some(unit => unit.aura === "explode") || !!auraOf(state, "explode");
    state.units = state.units.filter(unit => !unit.dead);
    for (const unit of dead) {
      const [square] = unit.squares;
      if (unit.acid && !isChasm(state, square)) acidify(state, square, events);
      if (unit.side !== "enemy" || !explode || unit.aura === "explode") continue;
      events.push({ type: "exploded", unit: who(unit) });
      for (const next of beside(square)) {
        const other = unitOn(state, next);
        const building = buildingOn(state, next);
        const mountain = mountainOn(state, next);
        if (other) hurtUnit(state, other, 1, events, by);
        if (building) hurtBuilding(state, building, 1, events);
        if (mountain) hurtMountain(state, mountain, events);
      }
    }
  }
  // the extra health goes with whoever gave it
  if (!auraOf(state, "health")) {
    for (const unit of enemiesOf(state).filter(({ lent }) => lent)) {
      Object.assign(unit, { lent: false, most: unit.most - 1, health: unit.health - 1 });
      if (unit.health <= 0) die(state, unit, events, by);
    }
    if (state.units.some(unit => unit.dead)) bury(state, events, by);
  }
}

export { auraOf, isYours };
