// Brick-built figures and minikits, drawn in Stud.io. Its .io file is a zip with, among other things, an LDraw
// list of which part goes where (model.ldr). Only that list is read: the shapes in the other
// files are Stud.io's own, and ours come from ldraw.org. See docs/figures-3d.md.
import fs from "node:fs";
import path from "node:path";
import { inflateRawSync } from "node:zlib";
import { GROUPS } from "../../src/lib/minikitShow.js";

function fromZip(data, name) {
  // the list of contents is found from the end of the file
  const end = data.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error("it is not a .io file");
  let at = data.readUInt32LE(end + 16);
  for (let left = data.readUInt16LE(end + 10); left > 0; left--) {
    const nameLength = data.readUInt16LE(at + 28);
    if (data.toString("utf8", at + 46, at + 46 + nameLength) === name) {
      if (data.readUInt16LE(at + 8) & 1) throw new Error("it is locked with a password; export it from Stud.io as LDraw (.ldr) instead");
      const start = data.readUInt32LE(at + 42);
      const from = start + 30 + data.readUInt16LE(start + 26) + data.readUInt16LE(start + 28);
      const packed = data.subarray(from, from + data.readUInt32LE(at + 20));
      return (data.readUInt16LE(at + 10) === 0 ? packed : inflateRawSync(packed, { maxOutputLength: 20_000_000 })).toString("utf8");
    }
    at += 46 + nameLength + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32);
  }
  throw new Error(`there is no ${name} in it`);
}

// The list in a .io or .ldr file, with nothing in it but the parts and the submodels
export function readBuild(file) {
  const data = fs.readFileSync(file);
  const text = path.extname(file).toLowerCase() === ".io" ? fromZip(data, "model.ldr") : data.toString("utf8");
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => /^1 |^0 (FILE|NOFILE)\b/.test(line));
  if (!lines.some(line => line.startsWith("1 "))) throw new Error("there are no parts in it");
  return `${lines.join("\n")}\n`;
}

const times = (a, b) => a.map(row => b[0].map((_, column) => row.reduce((sum, value, k) => sum + value * b[k][column], 0)));

// The models of a file: the main one, and the submodels by their name in lower case. Each is a list of { file, colour, matrix }
function readModels(text) {
  const models = new Map();
  // without a FILE line it is all one model
  const unnamed = [];
  let current = unnamed;
  for (const line of text.split("\n")) {
    const named = line.match(/^0 FILE (.+)$/);
    if (named) models.set(named[1].toLowerCase(), (current = []));
    if (line.startsWith("1 ")) {
      const fields = line.split(/\s+/);
      const [x, y, z, ...turn] = fields.slice(2, 14).map(Number);
      current.push({
        file: fields.slice(14).join(" ").toLowerCase(),
        colour: Number(fields[1]),
        matrix: [[...turn.slice(0, 3), x], [...turn.slice(3, 6), y], [...turn.slice(6, 9), z], [0, 0, 0, 1]]
      });
    }
  }
  return { main: unnamed.length ? unnamed : ([...models.values()][0] ?? []), models };
}

// Every part in a list, with its submodels taken apart
const flatten = (models, parts, depth = 0) =>
  parts.flatMap(part => {
    const inside = models.get(part.file);
    // a part Stud.io made itself has BrickLink's number behind bl_, and LDraw may have it too
    if (!inside || depth > 20) return [{ ...part, file: part.file.replace(/^bl_/, "") }];
    return flatten(models, inside, depth + 1).map(each => ({ ...each, colour: each.colour === 16 ? part.colour : each.colour, matrix: times(part.matrix, each.matrix), group: part.file }));
  });

// Every part in it: { file, colour, matrix }, submodels taken apart. 16 is "the colour of
// whatever it is in". `group` is the submodel of the main model it is in, in lower case, if any
export function partsOf(text) {
  const { main, models } = readModels(text);
  return flatten(models, main);
}

// It would be a second minifigure, without its joints and its prints
export const hasMinifigure = parts => parts.some(part => /^(973|3814|3626)/.test(part.file));

// Where a group of a minikit can come from, as you look at the front of the model
export const SIDES = ["below", "above", "left", "right", "front", "back"];

// The ten groups of a minikit, in the order they are put on: [{ side, parts }]. In the file each is a submodel, named
// by its number and its side: "3 left". Null if no submodel has a number, and then buildFigures3d.py splits it.
// Whatever else is wrong with the file is an error that says what.
export function groupsOf(text) {
  const { main, models } = readModels(text);
  const all = flatten(models, main);
  if (hasMinifigure(all)) throw new Error("it has a minifigure's torso or head in it, and a minikit is only bricks");
  if (all.length < GROUPS) throw new Error(`a minikit needs at least ${GROUPS} bricks, one for each group, and this has ${all.length}`);

  const groups = new Map();
  const outside = [];
  for (const part of main) {
    // "3 left", or "3 left.ldr" in an export. A part is a .dat, and those start with a number too
    const [, digits, side] = (models.has(part.file) && part.file.match(/^(\d+)(?:[\s_]+(.*?))?(?:\.(?:ldr|mpd))?$/)) || [];
    if (!digits) {
      outside.push(...flatten(models, [part]));
      continue;
    }
    const number = Number(digits);
    if (number < 1 || number > GROUPS) throw new Error(`there is a group ${number}, and they go from 1 to ${GROUPS}`);
    if (groups.has(number)) throw new Error(`group ${number} is there twice`);
    if (!SIDES.includes(side)) throw new Error(`group ${number} ${side ? `says "${side}"` : "does not say where it comes from"}. It is one of: ${SIDES.join(", ")}`);
    const parts = flatten(models, [part]);
    if (parts.length === 0) throw new Error(`group ${number} has no bricks in it`);
    groups.set(number, { side, parts });
  }
  if (groups.size === 0) return null;

  const numbers = Array.from({ length: GROUPS }, (_, index) => index + 1);
  const missing = numbers.filter(number => !groups.has(number));
  if (missing.length > 0) throw new Error(`${missing.length > 1 ? "groups" : "group"} ${missing.join(", ")} ${missing.length > 1 ? "are" : "is"} missing`);
  if (outside.length > 0) {
    const names = [...new Set(outside.map(part => part.file.replace(/\.dat$/, "")))];
    throw new Error(`${names.join(", ")} ${outside.length > 1 ? "are" : "is"} in none of the ten groups`);
  }
  return numbers.map(number => groups.get(number));
}

// The parts of a piece of scenery that can come off, from the ground up: [{ side, parts }], where `side` is the name of the submodel.
// It is an error if a brick is in none
export function layersOf(text) {
  const { main, models } = readModels(text);
  const outside = flatten(models, main.filter(part => !models.has(part.file)));
  if (outside.length > 0) throw new Error(`${outside.length} of its bricks, ${outside[0].file} for one, are in no submodel`);
  const names = main.map(part => part.file.replace(/\.(ldr|mpd)$/, ""));
  if (new Set(names).size < names.length) throw new Error("a submodel is there twice");
  const wrong = names.find(name => !/^[a-z][a-z-]*$/.test(name));
  if (wrong) throw new Error(`"${wrong}" is no name for a submodel: letters and hyphens, like roof-gold`);
  // each from its own floor: what is under it may be gone, or higher
  return main.map((part, index) => ({ side: names[index], parts: flatten(models, models.get(part.file)) }));
}
