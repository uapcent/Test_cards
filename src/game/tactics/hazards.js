import { SIZE, beside, buildingOn, mountainOn, pick, squareAt, unitOn } from "./board.js";
import { die, freeze, place } from "./effects.js";

// What strikes by itself, as in the missions of Into the Breach: shown at the start of your turn, it comes after the fire and
// before the enemies attack. A map has at most one kind.

const SQUARES = Array.from({ length: SIZE * SIZE }, (_, square) => square);
const row = y => SQUARES.slice(y * SIZE, (y + 1) * SIZE);
const column = x => SQUARES.filter(square => square % SIZE === x);

// Whatever its health, and no shield nor ice helps
function destroy(state, square, events) {
  const unit = unitOn(state, square);
  const mountain = mountainOn(state, square);
  if (unit && !unit.down) die(state, unit, events, null);
  if (mountain) {
    state.mountains = state.mountains.filter(other => other !== mountain);
    events.push({ type: "crumbled", square });
  }
}

// The ground is gone, or under water; buildings are spared
function sink(state, squares, kind, events) {
  for (const square of squares.filter(other => !buildingOn(state, other))) {
    state.mountains = state.mountains.filter(mountain => mountain.square !== square);
    for (const list of ["fire", "acid"]) state[list] = state[list].filter(other => other !== square);
    state.ground[square] = kind;
    events.push({ type: "sank", square, kind });
    const unit = unitOn(state, square);
    if (unit) place(state, unit, unit.squares, events);
  }
}

const free = state => SQUARES.filter(square => !buildingOn(state, square) && !state.marks.includes(square));

const HAZARDS = {
  // four squares, each its own
  lightning: {
    squares(state) {
      const left = free(state);
      return Array.from({ length: 4 }, () => left.splice(left.indexOf(pick(state, left)), 1)[0]);
    },
    strike: (state, squares, events) => squares.forEach(square => destroy(state, square, events))
  },
  // a cross of five
  bombs: {
    squares(state) {
      const crosses = SQUARES.map(square => [square, ...beside(square)]).filter(cross => cross.length === 5 && !cross.some(square => buildingOn(state, square)));
      return crosses.length > 0 ? pick(state, crosses) : [];
    },
    strike: (state, squares, events) => squares.forEach(square => destroy(state, square, events))
  },
  // a row more each turn, from the bottom
  tide: { squares: state => row(SIZE - state.turn).filter(square => !buildingOn(state, square)), strike: (state, squares, events) => sink(state, squares, "water", events) },
  // a column more each turn, from the right
  collapse: { squares: state => column(SIZE - state.turn).filter(square => !buildingOn(state, square)), strike: (state, squares, events) => sink(state, squares, "chasm", events) },
  // three by three, buildings too: ice keeps them safe
  snow: {
    squares(state) {
      const [x, y] = [pick(state, row(0).slice(0, SIZE - 2)), pick(state, row(0).slice(0, SIZE - 2))];
      return [0, 1, 2].flatMap(dy => [0, 1, 2].map(dx => squareAt(x + dx, y + dy)));
    },
    strike: (state, squares, events) => squares.forEach(square => freeze(state, square, events))
  }
};

export function markHazard(state, events) {
  const { hazard } = state.setup.map;
  if (!hazard) return;
  if (!HAZARDS[hazard]) throw new Error(`No such hazard: ${hazard}`);
  state.hazard = { kind: hazard, squares: HAZARDS[hazard].squares(state) };
  events.push({ type: "hazard", kind: hazard });
}

export function strikeHazard(state, events) {
  if (!state.hazard) return;
  const { kind, squares } = state.hazard;
  events.push({ type: "struck", kind });
  HAZARDS[kind].strike(state, squares, events);
  state.hazard = null;
}
