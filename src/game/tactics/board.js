// The board of the tactics game: squares, who is on them, how far a unit gets and where an attack lands. Plain
// functions that change nothing (except roll, which uses up chance), for the rules and for the enemies. What a state
// looks like is at the top of rules.js.

export const SIZE = 8;
const WAY = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
export const WAYS = Object.keys(WAY);
export const OPPOSITE = { up: "down", right: "left", down: "up", left: "right" };

// A square is a number, row by row from the top left. Off the board there is none: null.
export const squareAt = (x, y) => (x < 0 || y < 0 || x >= SIZE || y >= SIZE ? null : y * SIZE + x);
export const xOf = square => square % SIZE;
export const yOf = square => Math.floor(square / SIZE);
export const step = (square, way) => squareAt(xOf(square) + WAY[way][0], yOf(square) + WAY[way][1]);
export const distance = (a, b) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));
export const isEdge = square => [xOf(square), yOf(square)].some(at => at === 0 || at === SIZE - 1);
export const beside = square => WAYS.map(way => step(square, way)).filter(next => next !== null);
// as written along the edges of the board: C4
export const nameOf = square => `${"ABCDEFGH"[xOf(square)]}${yOf(square) + 1}`;

// Everything a unit covers, one square further; null if any of it would be off the board
export function shifted(squares, way) {
  const moved = squares.map(square => step(square, way));
  return moved.includes(null) ? null : moved;
}

// ---------- what is where ----------

export const unitOn = (state, square) => state.units.find(unit => unit.squares.includes(square));
export const buildingOn = (state, square) => state.buildings.find(building => building.square === square);
export const mountainOn = (state, square) => state.mountains.find(mountain => mountain.square === square);
// What stands on a square for good, in the way of everyone and of a line
export const solidOn = (state, square) => buildingOn(state, square) ?? mountainOn(state, square);

// water, lava, chasm, forest, sand, ice, cracked (ice that was hit once), or undefined for plain ground
export const groundOn = (state, square) => state.ground[square];
const LIQUID = ["water", "lava"];
export const isWater = (state, square) => LIQUID.includes(groundOn(state, square));
export const isChasm = (state, square) => groundOn(state, square) === "chasm";

export const hasRule = (unit, does) => unit.rule?.does === does;
// Ice brings down whoever flies
export const flies = unit => (unit.flies || hasRule(unit, "flies")) && !unit.frozen;
export const inWater = (state, unit) => unit.squares.length > 0 && !flies(unit) && unit.squares.every(square => isWater(state, square));
export const inSmoke = (state, unit) => !hasRule(unit, "free") && unit.squares.some(square => state.smoke.includes(square));
// Whether it could attack from where it is
export const isAble = (state, unit) => !unit.down && !unit.frozen && !inWater(state, unit) && !inSmoke(state, unit);

// Who an event is about, as it was at that moment
export const who = unit => ({ name: unit.name, side: unit.side, id: unit.id, square: unit.squares[0] });
// `dead` is one that an attack that is still going on has destroyed: its body is still there, and can be pushed
export const enemiesOf = state => state.units.filter(unit => unit.side === "enemy" && !unit.dead);
export const figuresOf = state => state.units.filter(unit => unit.side === "figure");
// Those the enemies are after: your figures and whoever you have to keep safe
export const isYours = unit => ["figure", "ally"].includes(unit.side);
// The enemies that keep a figure from moving, and those locked on to it
export const holdersOf = (state, unit) => (unit.down ? [] : enemiesOf(state).filter(({ holds }) => holds.includes(unit.id)));
export const lockedOn = (state, unit) => (unit.down ? [] : enemiesOf(state).filter(({ plan }) => plan?.at === unit.id));

// ---------- chance ----------

// The next number of the seed, from 0 to 1. The only chance there is; it changes the state it is given.
export function roll(state) {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}
export const pick = (state, list) => list[Math.floor(roll(state) * list.length)];

// ---------- moving ----------

const sameSide = (a, b) => a.side === b.side || (isYours(a) && isYours(b));

// Whether it can be on those squares by its own will. Your figures can wade into water and lava, enemies cannot.
const bears = (state, unit, squares) =>
  squares.every(square => !solidOn(state, square) && (flies(unit) || (!isChasm(state, square) && (unit.side === "figure" || !isWater(state, square)))));

// Where a unit can walk: `found` has every place it can stop, as the squares it would cover, and `last` the square it comes
// from to each square. It passes its own side, except those knocked out. One that leaps or flies goes over everything.
function explore(state, unit, far = unit.move) {
  const others = squares => state.units.filter(other => other.id !== unit.id && squares.some(square => other.squares.includes(square)));
  const passes = squares =>
    bears(state, unit, squares) && others(squares).every(other => (sameSide(unit, other) && !other.down) || (hasRule(unit, "through") && other.side === "enemy"));

  const last = new Map([[unit.squares[0], null]]);
  const found = [];
  let edge = [unit.squares];
  for (let i = 0; i < far; i++) {
    const next = [];
    for (const from of edge) {
      for (const way of WAYS) {
        const squares = shifted(from, way);
        if (!squares || last.has(squares[0]) || !(unit.leaps || flies(unit) || passes(squares))) continue;
        last.set(squares[0], from[0]);
        next.push(squares);
        if (others(squares).length === 0 && bears(state, unit, squares)) found.push(squares);
      }
    }
    edge = next;
  }
  return { found, last };
}

export const reach = (state, unit, far) => explore(state, unit, far).found;

// The squares it walks over to get to one of those, both ends included. However far: it may have gone further than it can now
export function pathTo(state, unit, square) {
  const { last } = explore(state, unit, SIZE * SIZE);
  const path = [];
  for (let at = square; at !== null; at = last.get(at)) path.unshift(at);
  return path;
}

// ---------- attacks ----------

// The squares in front of a unit, one after another to the edge of the board
function ahead(unit, way) {
  const row = [];
  let square = unit.squares.find(own => !unit.squares.includes(step(own, way)));
  while ((square = step(square, way)) !== null) row.push(square);
  return row;
}

const isBlocked = (state, unit, square) => !!solidOn(state, square) || state.units.some(other => other.id !== unit.id && other.squares.includes(square));

// Where an attack lands from where the unit is now: { square, path }, the path being what a line crosses before it.
// Null if that is off the board. An aim is { way, far }, never a square, so that it goes along with whoever is pushed. With
// `at`, the id of a figure, it is locked on to it: it lands wherever that one is.
export function landing(state, unit, { way, far, at }) {
  if (at) {
    const { squares } = state.units.find(({ id }) => id === at);
    return squares.length > 0 ? { square: squares[0], path: [] } : null;
  }
  const { shape } = unit.attack;
  if (shape === "all") return { square: unit.squares[0], path: [] };
  const row = ahead(unit, way);
  if (row.length === 0) return null;
  if (shape === "adjacent") return { square: row[0], path: [] };
  if (shape === "lobbed" || shape === "leap") return far <= row.length ? { square: row[far - 1], path: [] } : null;
  if (shape === "beam") {
    const wall = row.findIndex(square => solidOn(state, square));
    const last = wall < 0 ? row.length - 1 : wall;
    return { square: row[last], path: row.slice(0, last) };
  }
  if (shape !== "line" && shape !== "charge") throw new Error(`No such shape of attack: ${shape}`);
  // the unit itself is never in its own way: an enemy tries out squares it has not moved to
  const first = row.findIndex(square => isBlocked(state, unit, square) || (shape === "charge" && !bears(state, unit, [square])));
  const end = first < 0 ? row.length - 1 : first;
  return { square: row[end], path: row.slice(0, end) };
}

// Every unit an attack passes on to from the first, one touching the next; never back to who attacks
function chainFrom(state, unit, square) {
  const found = [square];
  for (const at of found) {
    for (const next of beside(at)) {
      const other = unitOn(state, next);
      if (other && other.id !== unit.id && !found.includes(next)) found.push(next);
    }
  }
  return found;
}

// The squares an effect is for, each with the way it pushes
export function placesOf(state, unit, effect, square, way) {
  const around = (from, ways) => ways.map(out => ({ square: step(from, out), way: out }));
  const own = unit.squares[0];
  const places = {
    target: () => [{ square, way }],
    behind: () => around(square, [way]),
    back: () => around(own, [OPPOSITE[way]]),
    sides: () => around(square, WAYS.filter(out => (WAY[out][0] === 0) !== (WAY[way][0] === 0))),
    around: () => around(square, WAYS),
    ring: () => around(own, WAYS),
    self: () => [{ square: own, way }],
    // what a leap went over
    under: () => ahead(unit, way).slice(0, ahead(unit, way).indexOf(square)).map(under => ({ square: under, way })),
    chain: () => chainFrom(state, unit, square).map(next => ({ square: next, way })),
    // all that a beam goes through, and where it ends
    along: () => ahead(unit, way).slice(0, ahead(unit, way).indexOf(square) + 1).map(next => ({ square: next, way })),
    // the same line, the other way
    opposite: () => {
      const other = landing(state, unit, { way: OPPOSITE[way], far: 1 });
      return other ? [{ square: other.square, way: OPPOSITE[way] }] : [];
    }
  }[effect.to ?? "target"];
  if (!places) throw new Error(`No such place for an effect: ${effect.to}`);
  return places().filter(place => place.square !== null);
}

// What an attack cannot do from there: there has to be somewhere to land, or someone to take hold of
function isPossible(state, unit, aim, { square, path }) {
  const { shape, needs } = unit.attack;
  const target = state.units.find(other => other.id !== unit.id && other.squares.includes(square));
  const back = needs === "throw" && step(unit.squares[0], OPPOSITE[aim.way]);
  if (shape === "leap") return !isBlocked(state, unit, square) && bears(state, unit, [square]);
  if (needs === "throw") return !!target && back !== null && !isBlocked(state, unit, back);
  if (needs === "someone") return !!target;
  if (needs === "room") return !target?.fixed && bears(state, unit, [square]);
  if (needs === "hook") return path.length > 0 && isBlocked(state, unit, square);
  return true;
}

// Every way a unit could attack from where it is: { way, far, square, path }
export function aimsOf(state, unit) {
  const { attack } = unit;
  if (!attack) return [];
  if (attack.shape === "all") return [{ way: "up", far: 1, ...landing(state, unit, { way: "up", far: 1 }) }];
  return WAYS.flatMap(way => {
    const far = ["lobbed", "leap"].includes(attack.shape) ? Array.from({ length: SIZE }, (_, i) => i + 1) : [1];
    return far
      .filter(n => n >= (attack.min ?? 1) && n <= (attack.max ?? SIZE))
      .map(n => ({ way, far: n, ...landing(state, unit, { way, far: n }) }))
      .filter(aim => aim.square !== undefined && isPossible(state, unit, aim, aim));
  });
}

// Every square an attack damages from where the unit is now: { square, amount }
export function damageOf(state, unit, aim) {
  const hit = landing(state, unit, aim);
  if (!hit) return [];
  return unit.attack.effects
    .filter(effect => effect.do === "damage")
    .flatMap(effect => placesOf(state, unit, effect, hit.square, aim.way).map(({ square }) => ({ square, amount: effect.amount + (unit.boosted ? 1 : 0) })));
}
