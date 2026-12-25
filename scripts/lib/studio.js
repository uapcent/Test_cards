// Brick-built figures, drawn in Stud.io. Its .io file is a zip with, among other things, an LDraw
// list of which part goes where (model.ldr). Only that list is read: the shapes in the other
// files are Stud.io's own, and ours come from ldraw.org. See docs/figures-3d.md.
import fs from "node:fs";
import path from "node:path";
import { inflateRawSync } from "node:zlib";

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

// Every part in it: { file, colour, matrix }, submodels taken apart. 16 is "the colour of
// whatever it is in". `group` is the submodel of the main model it is in, in lower case, if any
export function partsOf(text) {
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
  const flat = (parts, depth = 0) =>
    parts.flatMap(part => {
      const inside = models.get(part.file);
      // a part Stud.io made itself has BrickLink's number behind bl_, and LDraw may have it too
      if (!inside || depth > 20) return [{ ...part, file: part.file.replace(/^bl_/, "") }];
      return flat(inside, depth + 1).map(each => ({ ...each, colour: each.colour === 16 ? part.colour : each.colour, matrix: times(part.matrix, each.matrix), group: part.file }));
    });
  return flat(unnamed.length ? unnamed : ([...models.values()][0] ?? []));
}
