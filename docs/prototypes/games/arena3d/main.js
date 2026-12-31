// A real battle of the test arena (the rules and data are the arena's own), on a board built from bricks. It stands still:
// nothing can be clicked. In the address:
//   map=lake       one of the maps of data/tactics.yaml        seed=7         which battle
//   turns=2        how many turns have ended                   select=2       which figure is chosen, 0 for nobody
//   look=low       the camera: corner, board, low, top, phone or cornerphone
//   figures=0, labels=0, signs=0   leave those out              fit=0         Hulk as large as he is
import * as THREE from "three";
import config from "../../../../data/tactics.yaml";
import { SIZE, damageOf, enemiesOf, landing, unitOn, xOf, yOf } from "../../../../src/game/tactics/board.js";
import { begin, createBattle, endTurn, movesOf } from "../../../../src/game/tactics/rules.js";
import { createFigure } from "../../../../src/lib/three/figures.js";
import { createStage } from "../../../../src/lib/three/stage.js";
import { attacksOf } from "../../../../src/lib/three/weapons.js";
import { BRICK, PLATE, STUD, createBricks } from "./bricks.js";

const asked = new URLSearchParams(location.search);
const wants = name => asked.get(name) !== "0";

// ---------- the battle ----------

const map = asked.get("map") ?? "village";
let battle = begin(createBattle(config, Number(asked.get("seed") ?? 7), { map, ...(asked.get("team") ? { team: asked.get("team").split(",") } : {}) })).state;
for (let i = 0; i < Number(asked.get("turns") ?? 0) && !battle.result; i++) battle = endTurn(battle).state;
const figures = battle.units.filter(({ side }) => side === "figure");
const chosen = figures[Number(asked.get("select") ?? 2) - 1];

// ---------- the board: 8 squares of 6 studs are the 48 of a baseplate ----------

const SIDE = 6;
const WIDE = SIDE * STUD;
const middle = square => [(xOf(square) - (SIZE - 1) / 2) * WIDE, (yOf(square) - (SIZE - 1) / 2) * WIDE];
const C = {
  green: ["#4b9f4a", "#3f8b43"], tan: ["#e4cd9e", "#d8bf8a"], snow: ["#a9b9c6", "#9cadbb"], stone: ["#8d9396", "#7f8589"], dark: "#1b2a34", brown: "#583927",
  water: "#4fb3e8", ice: "#aee9ef", lava: "#ffc21a", leaf: "#2e7d3a", grey: "#6c6e68", light: "#a0a5a9", cream: "#fff0cf", roof: "#a95500", glass: "#8fd3ff",
  red: "#e0322b", you: "#0055bf", them: "#c91a09", move: "#5ab0ff", yellow: "#f2cd37"
};
const BASE = { village: C.green, woods: C.green, desert: C.tan, shore: C.tan, lake: C.snow, temple: C.stone }[map];
const bricks = createBricks();
// a brick by its place on a square, in studs from the middle and plates above the ground
const on = square => (x, z, up, size, color, more = {}) => {
  const [cx, cz] = middle(square);
  bricks.add({ at: [cx + x * STUD, up * PLATE, cz + z * STUD], size, color, ...more });
};
const tile = { studs: false };
const clear = { studs: false, clear: true };
const spread = [-2, 0, 2].flatMap(x => [-2, 0, 2].map(z => [x, z]));

// The ground is three plates thick, so that water, lava and holes are really lower
bricks.add({ at: [0, -4 * PLATE, 0], size: [48, 48], color: C.dark, studs: false });
for (let square = 0; square < SIZE * SIZE; square++) {
  const put = on(square);
  const ground = battle.ground[square];
  const shade = (xOf(square) + yOf(square)) % 2;
  if (ground === "water" || ground === "lava") {
    put(0, 0, -3, [6, 6], ground === "water" ? "#1f5f9e" : "#f08a00", tile);
    for (const [x, z] of spread) put(x, z, -2, [2, 2], ground === "water" ? C.water : C.lava, clear);
  } else if (ground === "ice" || ground === "cracked") {
    put(0, 0, -3, [6, 6], "#d9f3f7", { ...tile, high: 2 });
    for (const [x, z] of spread) if (ground === "ice" || (x + z) % 4) put(x, z, -1, [2, 2], C.ice, clear);
  } else if (ground !== "chasm") {
    put(0, 0, -3, [6, 6], C.brown, { ...tile, high: 2 });
    put(0, 0, -1, [6, 6], (ground === "sand" ? C.tan : BASE)[shade]);
  }
  if (ground === "forest")
    for (const [x, z, tall] of [[-2, -2, 3], [2, -2, 2], [-2, 2, 2]]) {
      put(x + 0.5, z + 0.5, 0, [1, 1], C.brown, { high: tall, round: true });
      for (const [layer, wide] of [[0, 2], [1, 2], [2, 1]]) put(x + 0.5, z + 0.5, tall + layer, [wide, wide], C.leaf);
    }
}

// ---------- what stands on it ----------

// one storey for each point of health, and a roof
for (const { square, health } of battle.buildings) {
  const put = on(square);
  for (let storey = 0; storey < health; storey++) {
    const up = storey * 4;
    for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) put(x, z, up, [1, 1], C.cream, { high: 3, studs: false });
    for (const side of [-1.5, 1.5]) {
      put(0, side, up, [2, 1], C.glass, { high: 3, ...clear });
      put(side, 0, up, [1, 2], C.glass, { high: 3, ...clear });
    }
    put(0, 0, up + 3, [4, 4], storey === health - 1 ? C.roof : C.light, { studs: storey === health - 1 });
  }
}
// a mountain loses its top with the first hit
for (const { square, health } of battle.mountains) {
  const put = on(square);
  put(0, 0, 0, [6, 6], C.grey, { high: 1 });
  put(-0.5, 0, 1, [4, 4], C.grey, { high: 3 });
  put(2, -1, 1, [1, 2], C.light, { high: 2 });
  if (health < 2) continue;
  put(-0.5, -0.5, 4, [3, 3], C.light, { high: 3 });
  put(-1, -0.5, 7, [2, 2], "#ffffff", { high: 3 });
}

// ---------- signs, flat on the ground ----------

const frame = (square, color, more = {}) => {
  const put = on(square);
  for (const side of [-2.5, 2.5]) {
    put(0, side, 0, [6, 1], color, { ...tile, ...more });
    put(side, 0, 0, [1, 4], color, { ...tile, ...more });
  }
};
if (wants("signs")) {
  const hit = new Set();
  for (const enemy of enemiesOf(battle)) {
    const lands = enemy.plan && landing(battle, enemy, enemy.plan);
    if (!lands) continue;
    for (const { square } of damageOf(battle, enemy, enemy.plan)) hit.add(square);
    for (const square of lands.path) {
      const along = ["left", "right"].includes(enemy.plan.way);
      for (const at of [-2, 0, 2]) on(square)(along ? at : 0, along ? 0 : at, 0, [1, 1], C.red, { round: true, clear: true });
    }
  }
  for (const square of hit) frame(square, C.red);
  // where the next ones come up
  for (const square of battle.marks) for (let i = 0; i < 8; i++) on(square)(Math.cos(i * 0.785) * 2, Math.sin(i * 0.785) * 2, 0, [1, 1], i % 2 ? C.dark : C.yellow, { round: true });
  if (chosen) for (const square of movesOf(battle, chosen.id)) if (!hit.has(square)) frame(square, C.move, { clear: true });
}

// ---------- who is on it ----------

// what they stand on: a plate in the colour of their side
const STAND = PLATE;
for (const { squares: [square], side } of battle.units) if (["figure", "enemy", "ally"].includes(side)) on(square)(0, 0, 0, [4, 4], side === "enemy" ? C.them : C.you);

const LOOKS = {
  board: { camera: [0, 33, 26], target: [0, 0, 0.8], wide: 1.25 },
  corner: { camera: [-23.5, 38, 23.5], target: [0, 0, 0], wide: 1.6 },
  cornerphone: { camera: [-23, 38, 23], target: [0, 0, 0], wide: 1.25 },
  low: { camera: [-8, 17, 33], target: [0, 0, 1], wide: 1.5 },
  top: { camera: [0, 44, 6], target: [0, 0, 0], wide: 1.05 },
  phone: { camera: [0, 38, 25], target: [0, 0, 0.5], wide: 1.08 }
};
const stage = createStage(document.getElementById("board"), { ...LOOKS[asked.get("look") ?? "corner"], shadow: 18, zoom: true, calm: true });
// the stage's own floor would lie in the top of the board
stage.scene.traverse(node => {
  if (node.material?.isShadowMaterial) node.visible = false;
});
stage.scene.add(bricks.build());

const tags = [];
const point = new THREE.Vector3();
stage.onFrame(camera => {
  for (const { element, x, y, z } of tags) {
    point.set(x, y, z).project(camera);
    element.style.transform = `translate(${((point.x + 1) / 2) * innerWidth}px, ${((1 - point.y) / 2) * innerHeight}px)`;
    element.style.zIndex = Math.round((1 - point.z) * 10000);
  }
});

const TURNS = { up: Math.PI, down: 0, left: -Math.PI / 2, right: Math.PI / 2 };
// nobody is wider than a square: Hulk is a big figure, half as wide again
const WIDEST = WIDE * 1.05;
const measured = [];
if (wants("figures"))
  await Promise.all(
    battle.units.filter(({ squares, side }) => squares.length && !["camp", "rock"].includes(side)).map(async unit => {
      const figure = await createFigure(config.pieces[unit.kind].picture ?? unit.kind, null);
      const [x, z] = middle(unit.squares[0]);
      stage.add(figure, { position: [x, STAND, z], facing: TURNS[unit.plan?.way ?? (unit.side === "enemy" ? "down" : "up")], seed: x });
      const size = new THREE.Box3().setFromObject(figure.root).getSize(new THREE.Vector3());
      measured.push({ name: unit.name, height: +size.y.toFixed(2), width: +size.x.toFixed(2), depth: +size.z.toFixed(2), attacks: attacksOf(figure) });
      const scale = asked.get("fit") === "0" ? 1 : Math.min(1, WIDEST / size.x);
      figure.root.scale.setScalar(scale);
      if (!wants("labels")) return;
      const element = document.createElement("div");
      element.className = unit.side === "enemy" ? "at enemy" : "at";
      element.innerHTML = `<div class="tag">${unit.plan ? `<b>${unit.plan.order}</b>` : ""}${Array.from({ length: unit.most }, (_, i) => `<i${i < unit.health ? "" : ' class="gone"'}></i>`).join("")}</div>`;
      document.body.append(element);
      tags.push({ element, x, y: figure.height * scale + STAND + 0.15, z });
    })
  );
stage.wake();
Object.assign(window, { stage, measured, battle, unitOn, ready: true });
