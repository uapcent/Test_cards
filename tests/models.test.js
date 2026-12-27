import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { gunzipSync, gzipSync } from "node:zlib";
import { fingerprint, modelFile, packModels } from "../scripts/lib/models.js";

const md5 = bytes => createHash("md5").update(bytes).digest("hex");

function folderWith(t, files) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "models-"));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  for (const [name, bytes] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    fs.writeFileSync(path.join(folder, name), bytes);
  }
  return folder;
}

test("a build has every model compressed, and leaves the rest alone", t => {
  const old = gzipSync("old");
  const folder = folderWith(t, { "sw0001.glb": "new", "sw0002.glb.gz": old, "index.json": "{}", "items/mug.glb": "mug", "items/mug.webp": "icon" });
  assert.equal(packModels(folder), 2);
  assert.deepEqual(fs.readdirSync(folder, { recursive: true }).sort(), ["index.json", "items", path.join("items", "mug.glb.gz"), path.join("items", "mug.webp"), "sw0001.glb.gz", "sw0002.glb.gz"]);
  assert.equal(gunzipSync(fs.readFileSync(path.join(folder, "sw0001.glb.gz"))).toString(), "new");
  assert.deepEqual(fs.readFileSync(path.join(folder, "sw0002.glb.gz")), old);
  assert.equal(packModels(path.join(folder, "none")), 0);
});

test("a check of a .glb.gz still holds, until the figure is another model", t => {
  const old = gzipSync("old");
  const folder = folderWith(t, { "sw0002.glb.gz": old });
  const base = path.join(folder, "sw0002");
  assert.equal(fingerprint(base), md5(old));
  fs.writeFileSync(`${base}.glb`, "new");
  assert.equal(modelFile(base), `${base}.glb`);
  assert.equal(fingerprint(base), md5("new"));
  assert.equal(fingerprint(path.join(folder, "sw0003")), null);
});

test("no model is there both plain and compressed", () => {
  const files = fs.readdirSync(new URL("../assets/figures_3d/", import.meta.url), { recursive: true });
  assert.deepEqual(files.filter(file => file.endsWith(".glb") && files.includes(`${file}.gz`)), []);
});
