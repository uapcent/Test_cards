// What the arena is built from, as lists of bricks (see bricks.js): the ground, what stands on it, the signs that lie on it and
// the plain around. It gets a state of the rules, or one in between (see replay.js), and draws nothing itself.
// A square is 6 by 6 studs, so the board is 48 by 48: the largest baseplate there is.
import { SIZE, xOf, yOf } from "../../../game/tactics/board.js";
import { PLATE, STUD } from "../../../lib/three/bricks.js";

const SIDE = 6;
export const WIDE = SIDE * STUD;
export const HALF = (SIZE * WIDE) / 2;
export const middleOf = square => [(xOf(square) - (SIZE - 1) / 2) * WIDE, (yOf(square) - (SIZE - 1) / 2) * WIDE];
export const squareUnder = (x, z) => {
  const [column, row] = [x, z].map(at => Math.floor((at + HALF) / WIDE));
  return column < 0 || row < 0 || column >= SIZE || row >= SIZE ? null : row * SIZE + column;
};

// The ground of a map, by its `look` in data/tactics.yaml: two shades for the board, and that of the plain around it. Red and
// blue mean something on this board, so no ground has them, and white skeletons have to be seen on the snow.
const LOOKS = {
  grass: { board: ["#4b9f4a", "#3f8b43"], plain: "#2f6d37" },
  sand: { board: ["#d9bf8a", "#ceb27a"], plain: "#a5884f" },
  snow: { board: ["#a9b9c6", "#9cadbb"], plain: "#7c8e9d" },
  stone: { board: ["#8d9396", "#7f8589"], plain: "#5d6367" }
};
export const lookOf = state => LOOKS[state.setup.map.look] ?? LOOKS.grass;

const C = {
  dark: "#1b2a34", brown: "#583927", grey: "#6c6e68", light: "#a0a5a9", white: "#ffffff", cream: "#fff0cf", roof: "#a95500", gold: "#e0a92b", glass: "#8fd3ff", black: "#15181b",
  water: "#4fb3e8", bed: "#1f5f9e", lava: "#ffc21a", glow: "#f08a00", ice: "#aee9ef", snow: "#d9f3f7", sand: ["#e4cd9e", "#d8bf8a"], leaf: "#2e7d3a",
  danger: "#e0322b", move: "#5ab0ff", aim: "#f2cd37", chosen: "#ffffff", yours: "#0055bf", done: "#4d6076", theirs: "#c91a09", ally: "#2f9e44", flame: "#ff8a2b", acid: "#9be03a"
};
const TILE = { studs: false };
const CLEAR = { studs: false, look: "clear" };
const NINE = [-2, 0, 2].flatMap(x => [-2, 0, 2].map(z => [x, z]));

// Puts bricks on a square: by their place in studs from its middle, and in plates above the ground
const onto = (list, square) => {
  const [cx, cz] = middleOf(square);
  return (x, z, up, size, color, more = {}) => list.push({ at: [cx + x * STUD, up * PLATE, cz + z * STUD], size, color, ...more });
};

// ---------- the ground ----------

// It is three plates thick, so that water, lava and holes are really lower
export function groundOf(state) {
  const bricks = [];
  const { board } = lookOf(state);
  for (let square = 0; square < SIZE * SIZE; square++) {
    const put = onto(bricks, square);
    const kind = state.ground[square];
    const shade = (xOf(square) + yOf(square)) % 2;
    if (kind === "water" || kind === "lava") {
      put(0, 0, -3, [6, 6], kind === "water" ? C.bed : C.glow, TILE);
      for (const [x, z] of NINE) put(x, z, -2, [2, 2], C[kind], CLEAR);
    } else if (kind === "ice" || kind === "cracked") {
      put(0, 0, -3, [6, 6], kind === "ice" ? C.snow : C.bed, { ...TILE, high: 2 });
      // some of it is gone already
      for (const [x, z] of NINE) if (kind === "ice" || (x + z) % 4) put(x, z, -1, [2, 2], C.ice, CLEAR);
    } else if (kind === "chasm") {
      put(0, 0, -4, [6, 6], C.black, { ...TILE, look: "matt" });
    } else {
      put(0, 0, -3, [6, 6], C.brown, { ...TILE, high: 2 });
      put(0, 0, -1, [6, 6], (kind === "sand" ? C.sand : board)[shade]);
    }
  }
  return bricks;
}

// The plain goes on behind the board on all sides, without studs: nobody can stand there. It is as far as the camera can see
// from wherever it may go (CAMERA in camera.js, and a test).
export const PLAIN = 120;
const SLAB = 12;
export function plainOf(state) {
  const bricks = [];
  const wide = SLAB * STUD;
  const { plain } = lookOf(state);
  // where the sea comes from, there is sea
  const isSea = z => state.setup.map.hazard === "tide" && z > HALF;
  for (let x = -PLAIN + wide / 2; x < PLAIN; x += wide) {
    for (let z = -PLAIN + wide / 2; z < PLAIN; z += wide) {
      if (Math.abs(x) < HALF && Math.abs(z) < HALF) continue;
      const slab = { size: [SLAB, SLAB], studs: false, look: "matt", shape: "slab" };
      if (isSea(z)) bricks.push({ ...slab, at: [x, -3 * PLATE, z], high: 2, color: "#2d76ad" });
      else bricks.push({ ...slab, at: [x, -3 * PLATE, z], high: 3, color: plain });
    }
  }
  return bricks;
}

// ---------- what stands on it ----------

// A storey for each point of health, and a roof. The one you have to keep has a golden roof
function house(put, { health }, valued) {
  for (let storey = 0; storey < health; storey++) {
    const up = storey * 4;
    const top = storey === health - 1;
    for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) put(x, z, up, [1, 1], C.cream, { ...TILE, high: 3 });
    for (const side of [-1.5, 1.5]) {
      put(0, side, up, [2, 1], C.glass, { ...CLEAR, high: 3 });
      put(side, 0, up, [1, 2], C.glass, { ...CLEAR, high: 3 });
    }
    put(0, 0, up + 3, [4, 4], top ? (valued ? C.gold : C.roof) : C.light, { studs: top });
  }
}

// Clear bricks around something: ice, or a shield
function block(put, high, color) {
  for (const side of [-2.25, 2.25]) {
    put(0, side, 0, [5, 0.5], color, { ...CLEAR, high });
    put(side, 0, 0, [0.5, 4], color, { ...CLEAR, high });
  }
}

const MOUNTAIN_TOP = [[-0.5, -0.5, 4, [3, 3], C.light], [-1, -0.5, 7, [2, 2], C.white]];
function mountain(put, { health }) {
  put(0, 0, 0, [6, 6], C.grey);
  put(-0.5, 0, 1, [4, 4], C.grey, { high: 3 });
  put(2, -1, 1, [1, 2], C.light, { high: 2 });
  if (health > 1) for (const [x, z, up, size, color] of MOUNTAIN_TOP) put(x, z, up, size, color, { high: 3 });
}

function trees(put) {
  for (const [x, z, tall] of [[-1.5, -1.5, 3], [2.5, -1.5, 2], [-1.5, 2.5, 2]]) {
    put(x, z, 0, [1, 1], C.brown, { high: tall, shape: "round" });
    for (const [layer, wide] of [[0, 2], [1, 2], [2, 1]]) put(x, z, tall + layer, [wide, wide], C.leaf);
  }
}

// What there is no figure for
const THINGS = {
  rock(put) {
    put(0, 0, 0, [4, 4], C.grey, { high: 3 });
    put(-0.5, 0.5, 3, [3, 3], C.light, { high: 3 });
  },
  camp(put, { health }) {
    for (const [up, wide] of [[0, 5], [3, 3], [6, 1]].slice(0, Math.max(1, health))) put(0, 0, up, [wide, wide], up % 2 ? C.cream : "#a04a3c", { high: 3 });
    put(2, 2, 0, [1, 1], C.brown, { high: 9, shape: "round" });
    put(1.5, 2, 9, [2, 1], C.danger, TILE);
  }
};

const FLAMES = [[-2, -2, 4], [2, -2, 3], [2, 2, 5], [-2, 2, 3], [0, -2.4, 2], [0, 2.4, 3]];
const PUFFS = [[-2, -1.5, 0, 2], [2, -2, 0, 2], [1.8, 1.8, 0, 2], [-2, 2, 0, 1.6], [-1.6, -1.8, 2, 1.4], [2, 2, 2, 1.4], [0, 2.4, 0, 1.4]];
const POOL = [[-2, 1], [-1, 2.3], [1, -2.2], [2.3, 0], [2, 2], [-2.3, -1], [0, 2.4], [-1, -2.2]];

// ---------- the same as models of real parts ----------

// By the `look` of a map. The layers of each are the submodels of its list in scripts/scenery-builds/
const HOUSES = { grass: "house", sand: "adobe", snow: "cabin", stone: "shrine" };
const HILLS = { grass: "mountain", sand: "mesa", snow: "mountain", stone: "mountain" };
// how high a storey of a house is, a layer of a mountain and one of the camp, in plates
const STOREY = 4;
const LAYER = 3;
const ROOF = 4;
export const houseHigh = ({ health }) => (health * STOREY + ROOF) * PLATE;

// What stands on the board as models: { model, layer, square, up }, `up` in plates. For models.js
export function modelsOf(state) {
  const look = state.setup.map.look in HOUSES ? state.setup.map.look : "grass";
  const pieces = [];
  const put = (model, square, ...layers) => layers.forEach(([layer, up]) => pieces.push({ model, layer, square, up }));
  for (const { square, health } of state.buildings) {
    for (let storey = 0; storey < health; storey++) put(HOUSES[look], square, [storey ? "storey" : "ground", storey * STOREY]);
    put(HOUSES[look], square, [state.asset === square ? "roof-gold" : "roof", health * STOREY]);
  }
  for (const { square, health } of state.mountains) put(HILLS[look], square, ["foot", 0], ...(health > 1 ? [["peak", LAYER]] : []));
  for (const [square, kind] of Object.entries(state.ground)) if (kind === "forest") put("trees", Number(square), ["whole", 0]);
  for (const { kind, squares: [square], health } of state.units) {
    if (square === undefined) continue;
    if (kind === "rock") put("rock", square, ["whole", 0]);
    if (kind === "camp") put("camp", square, ...["foot", "middle", "top"].slice(0, Math.max(1, health)).map((layer, index) => [layer, index * LAYER]));
  }
  if (state.pod !== null) put("golden-weapon", state.pod, ["whole", 0]);
  return pieces;
}

// What stands on the board, drawn in code.
//   built   the squares where a model stands: there it is only what lies around it or on top
export function thingsOf(state, built = new Set()) {
  const bricks = [];
  for (const each of state.buildings) {
    const put = onto(bricks, each.square);
    if (!built.has(each.square)) house(put, each, state.asset === each.square);
    if (each.frozen || each.shield) block(put, each.health * STOREY + ROOF, each.frozen ? C.ice : C.move);
  }
  for (const each of state.mountains) if (!built.has(each.square)) mountain(onto(bricks, each.square), each);
  for (const [square, kind] of Object.entries(state.ground)) if (kind === "forest" && !built.has(Number(square))) trees(onto(bricks, Number(square)));
  for (const unit of state.units) if (THINGS[unit.kind] && unit.squares.length > 0 && !built.has(unit.squares[0])) THINGS[unit.kind](onto(bricks, unit.squares[0]), unit);
  for (const square of state.smoke) for (const [x, z, up, wide] of PUFFS) onto(bricks, square)(x, z, up, [wide, wide], up ? "#e8ecef" : "#b9bec4", { ...TILE, high: 2, shape: "round" });
  for (const square of state.acid) for (const [x, z] of POOL) onto(bricks, square)(x, z, 0, [1, 1], C.acid, { ...CLEAR, shape: "round" });
  if (state.pod !== null && !built.has(state.pod)) {
    const put = onto(bricks, state.pod);
    put(0, 0, 0, [2, 2], C.dark, { high: 2 });
    put(0, 0, 2, [1, 1], C.gold, { high: 6, shape: "cone", look: "plastic" });
    for (const [x, z] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5]]) put(x, z, 0, [1, 1], C.gold);
  }
  return bricks;
}

// The flames on the ground and around who is on fire, in two lots that do not flicker together. `away` as in standsOf
export const flamesOf = (state, { away = new Set() } = {}) => [0, 1].map(lot => {
  const bricks = [];
  const burn = (square, color, more) => FLAMES.forEach(([x, z, high], i) => i % 2 === lot && onto(bricks, square)(x, z, 0, [1.6, 1.6], high % 2 ? C.flame : color, { ...CLEAR, high: high + more, shape: "cone" }));
  for (const square of state.fire) burn(square, C.aim, 0);
  for (const { id, fire, down, squares } of state.units) if (fire && !down && squares.length > 0 && !away.has(id) && !state.fire.includes(squares[0])) burn(squares[0], C.flame, 1);
  return bricks;
});

// ---------- the signs ----------

const RING = [[0, -2.5, [6, 1]], [0, 2.5, [6, 1]], [-2.5, 0, [1, 4]], [2.5, 0, [1, 4]]];
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]) => [[2 * x, 2.5 * z, [2, 1]], [2.5 * x, 1.5 * z, [1, 1]]]);
const ROUND = Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.785) * 2, Math.sin(i * 0.785) * 2]);
const lay = (put, pieces, color, up = 0, more = TILE) => pieces.forEach(([x, z, size]) => put(x, z, up, size, color, more));
const ALONG = { left: true, right: true };

// They lie flat, on the rim of a square if somebody can be on it, so that they hide nobody
//   threats    as in view.js: what every enemy is about to do
//   moves      the squares a figure can go to, and starts where one can be put
//   targets    what can be aimed at, aim the one that is, and pushes [[from, to]] what that would do
//   over      the square the pointer is on
export function signsOf(state, { threats = [], moves = [], starts = [], targets = [], aim = null, pushes = [], over = null }) {
  const bricks = [];
  const at = square => onto(bricks, square);
  for (const square of new Set(threats.map(threat => threat.square))) lay(at(square), RING, C.danger);
  for (const { path, way } of threats) for (const square of path) for (const step of [-2, 0, 2]) at(square)(ALONG[way] ? step : 0, ALONG[way] ? 0 : step, 0, [1, 1], C.danger, { ...CLEAR, shape: "round" });
  for (const square of moves) at(square)(0, 0, 0, [4, 4], C.move, CLEAR);
  for (const square of starts) if (!moves.includes(square)) lay(at(square), CORNERS, C.move, 0, CLEAR);
  for (const square of state.marks) ROUND.forEach(([x, z], i) => at(square)(x, z, 0, [1, 1], i % 2 ? C.dark : C.aim, { shape: "round" }));
  for (const square of state.hazard && !state.result ? state.hazard.squares : []) lay(at(square), CORNERS, C.aim, 0, CLEAR);
  // over a frame of danger, as both can be true
  for (const target of targets) {
    lay(at(target.square), target.square === aim?.square ? RING : CORNERS, C.aim, 1);
    for (const square of target.path) for (const step of [-1, 1]) at(square)(ALONG[target.way] ? step : 0, ALONG[target.way] ? 0 : step, 1, [1, 1], C.aim, { ...TILE, shape: "round" });
  }
  if (over !== null) lay(at(over), CORNERS, C.white, 2, CLEAR);
  for (const [from, to] of pushes) arrow(bricks, from, to);
  for (const unit of state.units) for (const held of unit.holds ?? []) chain(bricks, unit, state.units.find(({ id }) => id === held));
  return bricks;
}

// Tiles in the shape of an arrow, over whatever is on the ground
function arrow(bricks, from, to) {
  const [[ax, az], [bx, bz]] = [middleOf(from), middleOf(to)];
  const long = Math.round(Math.hypot(bx - ax, bz - az) / STUD);
  if (!long) return;
  const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
  const tile = (far, aside) => bricks.push({ at: [ax + dx * far + (dz ? aside * STUD : 0), 2 * PLATE, az + dz * far + (dx ? aside * STUD : 0)], color: C.aim, studs: false });
  for (let far = 2; far <= long - 1; far++) for (const aside of [-0.5, 0.5]) tile(far, aside);
  for (let step = 1; step < 3; step++) for (const side of [-1, 1]) tile(long - 1 - step, side * (0.5 + step));
}

// From whoever holds to whoever is held
function chain(bricks, { squares: [from] }, held) {
  if (!held || held.squares.length === 0) return;
  const [[ax, az], [bx, bz]] = [middleOf(from), middleOf(held.squares[0])];
  for (let link = 0; link < 6; link++) {
    const t = 0.2 + link * 0.12;
    bricks.push({ at: [ax + (bx - ax) * t, PLATE * (1 + (link % 2)), az + (bz - az) * t], size: [0.8, 0.8], color: link % 2 ? C.light : C.dark, studs: false, shape: "round" });
  }
}

// What somebody stands on, in the colour of their side: white for the one you chose, greyish for one that is done. It is not
// there while they walk. Under who is locked on to is a red one
//   away   the ids of those on their way
export function standsOf(state, { chosen = null, away = new Set() } = {}) {
  const bricks = [];
  const locked = new Set(state.units.filter(({ side }) => side === "enemy").map(({ plan }) => plan?.at));
  for (const unit of state.units) {
    if (THINGS[unit.kind] || unit.squares.length === 0) continue;
    const put = onto(bricks, unit.squares[0]);
    const colour = unit.side === "enemy" ? C.theirs : unit.side === "ally" ? C.ally : unit.id === chosen ? C.chosen : unit.acted ? C.done : C.yours;
    if (unit.down) wreck(put, colour);
    if (unit.down || away.has(unit.id)) continue;
    const up = isDeep(state, unit.squares[0]) ? -2 : 0;
    if (locked.has(unit.id)) lay(put, RING, C.danger, up);
    if (up === 0) put(0, 0, 0, [4, 4], colour);
    if (unit.frozen) block(put, 15, C.ice);
    else if (unit.shield) block(put, 4, C.move);
    if (unit.acid) for (const [x, z] of POOL) put(x, z, up, [1, 1], C.acid, { ...CLEAR, shape: "round" });
  }
  return bricks;
}

// What is left of a figure that was knocked out, until somebody gets it up again
function wreck(put, colour) {
  put(0, 0, 0, [4, 4], colour);
  put(-0.5, 0.5, 1, [2, 2], C.grey, { high: 2 });
  put(1, -1, 1, [2, 1], C.light, { high: 2 });
  put(-0.5, 0.5, 3, [1, 1], colour, { high: 2, shape: "round" });
}

const isDeep = (state, square) => ["water", "lava"].includes(state.ground[square]);
// how high somebody's feet are on a square: on a stand, or up to the waist in water
export const footing = (state, square) => (isDeep(state, square) ? -2 * PLATE - 0.55 : PLATE);
export const isThing = unit => unit.kind in THINGS;

// What flies up at an event, in small round plates: studs from an enemy, as in the LEGO games, and the pieces of what broke
const STUDS = ["#e0a92b", "#c8ced3"];
const some = (count, colours) => Array.from({ length: count }, (_, i) => colours[i % colours.length]);
const clear = (count, color, high = 1) => Array.from({ length: count }, () => ({ size: [1, 1], high, color, look: "clear" }));
export const BURSTS = {
  hurt: some(2, ["#ffffff", C.aim]),
  killed: some(8, STUDS),
  down: some(4, ["#ffffff", C.aim]),
  drowned: clear(5, C.water),
  shielded: clear(7, C.move, 2),
  thawed: clear(7, C.ice, 2),
  covered: clear(7, C.ice, 2),
  frozen: clear(5, C.ice),
  soaked: clear(4, C.water),
  iceBreaks: clear(6, C.ice),
  iceCracks: clear(3, C.ice),
  podTaken: some(10, [C.gold]),
  podLost: some(6, [C.gold, C.dark]),
  arrived: some(4, [C.brown, C.dark])
};

// The bricks that fly off when something is hit: what it is made of, a few of them
export const DEBRIS = {
  damaged: [C.cream, C.glass, C.roof, C.light, C.cream, C.roof],
  collapsed: [C.cream, C.cream, C.roof, C.roof, C.roof, C.light, C.glass, C.cream],
  cracked: [C.light, C.white, C.white, C.light],
  crumbled: [C.grey, C.grey, C.light, C.grey, C.light]
};
