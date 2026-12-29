import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { modelChanges, readModel } from "../scripts/lib/modelChanges.js";

// a project of its own, with models that are only words
function project() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "models-"));
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd: root });
  const put = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), data);
  };
  const model = (name, data) => put(`assets/figures_3d/${name}`, data);
  git("init", "-q", "-b", "main");
  model("same.glb.gz", gzipSync("same"));
  model("packed.glb.gz", gzipSync("packed"));
  model("edited.glb", "before");
  model("gone.glb", "gone");
  model("items/katana.glb", "before");
  put("scripts/figure-checks.json", JSON.stringify({ edited: { model: createHash("md5").update("before").digest("hex") } }));
  git("add", "-A");
  git("commit", "-qm", "before");
  return { root, model };
}

test("only the figures whose model is another are listed", t => {
  const { root, model } = project();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.rmSync(path.join(root, "assets/figures_3d/packed.glb.gz"));
  model("packed.glb", "packed");
  model("edited.glb", "after");
  model("added.glb", "added");
  model("items/katana.glb", "after");
  fs.rmSync(path.join(root, "assets/figures_3d/gone.glb"));

  const { base, commit, changes } = modelChanges(root, "");
  assert.equal(base, "main");
  assert.deepEqual(changes, [
    { id: "added", status: "new", approved: false },
    { id: "edited", status: "changed", approved: true },
    { id: "gone", status: "removed", approved: false }
  ]);
  assert.equal(readModel(root, "edited", commit).toString(), "before");
  assert.equal(readModel(root, "edited").toString(), "after");
  assert.equal(readModel(root, "same").toString(), "same");
});

test("a name that is no commit is refused", t => {
  const { root } = project();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const base of ["nowhere", "--all", "main; ls"]) assert.throws(() => modelChanges(root, base), /no commit/);
});
