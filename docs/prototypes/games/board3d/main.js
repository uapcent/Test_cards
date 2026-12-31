// The moment of docs/prototypes/games/tabletop.webp, on a board built from bricks: Qui-Gon is about to push an Uruk-hai
// along Zane's ice, through Rex's line of fire. In the address, ?look=phone has the camera of a narrow screen,
// ?figures=0 leaves the figures out and ?labels=0 the names, to measure or to see the board alone.
import * as THREE from "three";
import { createFigure } from "../../../../src/lib/three/figures.js";
import { createStage } from "../../../../src/lib/three/stage.js";
import { BRICK, PLATE, STUD, createBricks } from "./bricks.js";

const asked = new URLSearchParams(location.search);
const SQUARES = 7;
const SIDE = 6; // studs along a square
const WIDE = SIDE * STUD;
const COLOURS = { grass: ["#4b9f4a", "#3f8b43"], earth: "#583927", dark: "#352100", table: "#6c6e68", ice: "#aee9ef", cream: "#fff0cf", orange: "#fe8a18", yellow: "#f2cd37", red: "#e0322b", you: "#0055bf", them: "#c91a09" };

const middleOf = ([column, row]) => [(column - 3) * WIDE, (row - 3) * WIDE];
const bricks = createBricks();

// ---------- the board: its top is at 0 ----------

for (let column = 0; column < SQUARES; column++)
  for (let row = 0; row < SQUARES; row++) {
    const [x, z] = middleOf([column, row]);
    bricks.add({ at: [x, -PLATE, z], size: [SIDE, SIDE], color: COLOURS.grass[(column + row) % 2] });
  }
// two rows of bricks below it, each half a brick further along than the one under it
const EDGES = (SQUARES * SIDE) / 2;
for (const [layer, color] of [COLOURS.earth, COLOURS.dark].entries())
  for (const side of [-1, 1])
    for (let at = -EDGES - (layer ? 2 : 0); at < EDGES; at += 4) {
      const from = Math.max(at, -EDGES);
      const long = Math.min(at + 4, EDGES) - from;
      if (long <= 0) continue;
      const along = (from + long / 2) * STUD;
      const y = -PLATE - BRICK * (layer + 1);
      bricks.add({ at: [along, y, side * (EDGES - 1) * STUD], size: [long, 2], high: 3, color, studs: false });
      bricks.add({ at: [side * (EDGES - 1) * STUD, y, along], size: [2, long], high: 3, color, studs: false });
    }
const TABLE = -PLATE - 2 * BRICK;
// the baseplate all of it stands on: 48 studs, as the largest there is
bricks.add({ at: [0, TABLE - PLATE, 0], size: [48, 48], color: COLOURS.table });

// ---------- what lies on it ----------

// ice is tiles: no studs, so nobody can hold on
for (const column of [2, 3, 4, 5])
  for (const x of [-2, 0, 2])
    for (const z of [-2, 0, 2]) {
      const [cx, cz] = middleOf([column, 3]);
      bricks.add({ at: [cx + x * STUD, 0, cz + z * STUD], size: [2, 2], color: COLOURS.ice, studs: false, clear: true });
    }

function wall(square) {
  const [x, z] = middleOf(square);
  const rows = [[[-1, 4], [2, 2]], [[-2, 2], [1, 4]]];
  for (let layer = 0; layer < 4; layer++)
    for (const [at, long] of rows[layer % 2]) bricks.add({ at: [x + at * STUD, layer * BRICK, z], size: [long, 2], high: 3, color: layer === 1 || layer === 2 ? COLOURS.orange : COLOURS.cream });
}
wall([2, 1]);
wall([5, 5]);

// where the push goes: tiles in the shape of an arrow
{
  const [x, z] = middleOf([1, 3]);
  const tile = (along, across) => bricks.add({ at: [x + along * STUD, PLATE, z + across * STUD], color: COLOURS.yellow, studs: false });
  for (let along = 4; along <= 25; along++) for (const across of [-0.5, 0.5]) tile(along, across);
  for (let step = 0; step < 4; step++) for (const side of [-1, 1]) for (const back of [0, 1]) tile(26 - step - back, side * (0.5 + step));
}

// what Rex watches: round plates to the edge
{
  const [x, z] = middleOf([3, 6]);
  for (let step = 5; step < 38; step += 2) {
    const onIce = step > 14 && step < 22;
    if (!onIce) bricks.add({ at: [x + STUD / 2, 0, z - (step + 0.5) * STUD], color: COLOURS.red, round: true, clear: true });
  }
}

// a strike that was announced: the square has a frame
function threat(square) {
  const [x, z] = middleOf(square);
  for (const side of [-2.5, 2.5]) {
    bricks.add({ at: [x, 0, z + side * STUD], size: [6, 1], color: COLOURS.red, studs: false });
    bricks.add({ at: [x + side * STUD, 0, z], size: [1, 4], color: COLOURS.red, studs: false });
  }
}
threat([1, 4]);

// what is left of somebody who fell
{
  const [x, z] = middleOf([4, 1]);
  const heap = [[-0.7, 0, 0.3, 2, 2, "#352100", 0.4], [0.5, 0, 0.6, 2, 1, "#9ba19d", 1.2], [0.2, 0, -0.6, 1, 2, "#9ba19d", 2.1], [0, 0.62, 0.1, 2, 1, "#352100", 0.9]];
  for (const [dx, y, dz, w, d, color, turn] of heap)
    bricks.add({ at: [x + dx, y + 0.1, z + dz], size: [w, d], high: 3, color, turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn) });
}

// ---------- who stands on it ----------

const CAST = [
  { id: "sw1404", name: "Qui-Gon", square: [0, 3], to: [1, 3], health: [5, 5] },
  { id: "njo0859", name: "Zane", square: [1, 4], to: [3, 3], health: [3, 5] },
  { id: "sw0450", name: "Rex", square: [3, 6], to: [3, 3], health: [5, 5] },
  { id: "tlm018", name: "Emmet", square: [5, 6], to: [5, 5], health: [6, 7] },
  { id: "lor022", name: "Uruk-hai", square: [1, 3], to: [1, 4], health: [4, 6], enemy: true },
  { id: "lor018", name: "Nazgûl", square: [6, 3], to: [5, 3], health: [3, 5], enemy: true },
  { id: "lor069", name: "Soldier of the Dead", square: [2, 0], to: [2, 3], health: [3, 3], enemy: true },
  { id: "lor071", name: "King of the Dead", square: [5, 1], to: [3, 4], health: [4, 5], enemy: true }
];
// each on the stand of a collectible minifigure, in the colour of its side
for (const { square, enemy } of CAST) {
  const [x, z] = middleOf(square);
  bricks.add({ at: [x, 0, z], size: [4, 4], color: enemy ? COLOURS.them : COLOURS.you });
}

const narrow = asked.get("look") === "phone";
const stage = createStage(document.getElementById("board"), {
  camera: narrow ? [-7, 30, 25] : [-9.5, 21, 27],
  target: narrow ? [0, 0, 0.6] : [0, 0, 0.4],
  shadow: 15,
  wide: narrow ? 0.98 : 1.5,
  zoom: true,
  calm: true
});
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

const measured = [];
if (asked.get("figures") !== "0")
  await Promise.all(
    CAST.map(async ({ id, name, square, to, health: [has, most], enemy }) => {
      const figure = await createFigure(id, null);
      const [x, z] = middleOf(square);
      const [tx, tz] = middleOf(to);
      stage.add(figure, { position: [x, PLATE, z], facing: Math.atan2(tx - x, tz - z), seed: x });
      const size = new THREE.Box3().setFromObject(figure.root).getSize(new THREE.Vector3());
      measured.push({ id, height: +figure.height.toFixed(2), width: +size.x.toFixed(2), depth: +size.z.toFixed(2) });
      if (asked.get("labels") === "0") return;
      const element = document.createElement("div");
      element.className = enemy ? "at enemy" : "at";
      element.innerHTML = `<div class="tag">${name}<div class="life">${Array.from({ length: most }, (_, i) => `<i${i < has ? "" : ' class="gone"'}></i>`).join("")}</div></div>`;
      document.body.append(element);
      tags.push({ element, x, y: figure.height + PLATE + 0.25, z });
    })
  );
stage.wake();
Object.assign(window, { stage, measured, ready: true });
