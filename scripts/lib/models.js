import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

// The finished 3D models. In git they are plain .glb files, of which it stores only what changed
// between two versions; those from before that are still .glb.gz, until they are built differently.
// The site asks for .glb.gz whichever it is. See "Size" in docs/figures-3d.md, and scripts/models.py.

// the file of a model by its path without the ending, or null without one
export const modelFile = base => [`${base}.glb`, `${base}.glb.gz`].find(file => existsSync(file)) ?? null;

// Which model it is. Not of the unpacked bytes: the checks made before a model became a .glb are of the
// .glb.gz as it was, and an unchanged model keeps that file
export function fingerprint(base) {
  const file = modelFile(base);
  return file && createHash("md5").update(readFileSync(file)).digest("hex");
}

// Compresses every .glb in a folder and those in it, and takes the plain one away
export function packModels(folder) {
  const plain = existsSync(folder) ? readdirSync(folder, { recursive: true }).filter(file => file.endsWith(".glb")) : [];
  for (const file of plain) {
    const from = path.join(folder, file);
    writeFileSync(`${from}.gz`, gzipSync(readFileSync(from), { level: 9 }));
    rmSync(from);
  }
  return plain.length;
}
