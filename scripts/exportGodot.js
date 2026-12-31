// Copies figures of the collection into the game Into the Brick, with what the game has to know of them:
//
//   npm run godot-export -- D:\Documents\ProjectesProgramming\into-the-brick
//
// Which ones is chosen there, as `figure` in data/pilots.json: a BrickLink ID. Everything goes to imported/ in the game,
// which is made anew each time, so never correct anything there. See docs/godot-migration.md.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { parse } from "yaml";
import { MOVES, POSES } from "../src/lib/three/poses.js";
import { allVariants, DATA_DIR, ROOT } from "./lib/collection.js";
import { modelFile } from "./lib/models.js";

const MODELS = path.join(ROOT, "assets", "figures_3d");
const stop = message => {
  console.error(message);
  process.exit(1);
};
const readJson = file => JSON.parse(readFileSync(file, "utf8"));
// not js-yaml or Python: many readers take a key like `on` for true
const readYaml = name => parse(readFileSync(path.join(DATA_DIR, `${name}.yaml`), "utf8")) ?? {};

const [folder] = process.argv.slice(2);
if (!folder) stop("Say where the game is: npm run godot-export -- <folder>");
const chosen = path.join(folder, "data", "pilots.json");
if (!existsSync(path.join(folder, "project.godot")) || !existsSync(chosen)) stop(`${folder} is not the game: it has no project.godot, or no data/pilots.json.`);

const ids = [...new Set(readJson(chosen).pilots.map(({ figure }) => figure).filter(Boolean))];
const index = readJson(path.join(MODELS, "index.json"));
const items = readJson(path.join(MODELS, "items", "index.json"));
const [held, faces, personalities] = ["held-items", "faces", "personalities"].map(readYaml);
const names = new Map(allVariants().map(({ character, variant }) => [String(variant.image), character.name]));
const stands = new Map(Object.entries(personalities).flatMap(([kind, who]) => (who ?? []).map(each => [String(each), kind])));

// everything is looked for before anything is changed
const files = new Map();
const wants = (kind, id) => {
  const file = modelFile(path.join(MODELS, kind === "items" ? "items" : "", id));
  if (!file) stop(`${id} has no 3D model. Nothing was changed.`);
  files.set(`${kind}/${id}.glb`, file);
};
const authors = new Set();
const figures = {};
for (const id of ids) {
  if (!names.has(id)) stop(`${id} is not in the collection. Nothing was changed.`);
  wants("figures", id);
  const { rig, faces: count, authors: own = [] } = index.figures[id] ?? {};
  own.forEach(at => authors.add(index.authors[at]));
  const figure = { name: names.get(id), rig, stands: stands.get(id) ?? stands.get(names.get(id)) ?? (rig === "skeleton" ? "rickety" : "calm") };
  if (count === 2) figure.faces = { front: 1, fight: 2, ...faces[id] };
  const { right, left, idle } = held[id] ?? {};
  if (idle) figure.idle = idle;
  for (const [side, item] of Object.entries({ right, left })) {
    if (!item) continue;
    wants("items", item);
    const { use, wrist = 0, sides = false, authors: its = [] } = items[item];
    its.forEach(name => authors.add(name));
    figure[side] = { id: item, use, wrist, sides: !!sides };
  }
  figures[id] = figure;
}

const to = path.join(folder, "imported");
for (const kind of ["figures", "items"]) {
  mkdirSync(path.join(to, kind), { recursive: true });
  // what is no longer chosen goes, with what Godot noted about it
  for (const file of readdirSync(path.join(to, kind))) {
    const model = file.match(/^[^.]+/)?.[0];
    // Godot takes the pictures out of a model, as <model>_<number>.webp
    const base = files.has(`${kind}/${model}.glb`) ? model : model?.replace(/_\d+$/, "");
    if (!files.has(`${kind}/${base}.glb`)) rmSync(path.join(to, kind, file));
  }
}
for (const [name, file] of files) {
  const data = readFileSync(file);
  writeFileSync(path.join(to, name), file.endsWith(".gz") ? gunzipSync(data) : data);
}
const save = (name, content) => writeFileSync(path.join(to, name), `${JSON.stringify(content, null, "\t")}\n`);
save("figures.json", { authors: [...authors].sort(), figures });
save("poses.json", { poses: POSES, moves: MOVES });
console.log(ids.length ? `${ids.length} figures and ${files.size - ids.length} items are in ${to}. Open the game in Godot to import them.` : `No pilot has a figure yet. Give one a BrickLink ID in ${chosen}.`);
