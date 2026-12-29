// Which 3D models are no longer what they were in a commit, for #/compare-3d. A correction to a part
// rebuilds every figure that has it, so this is how those are found that nobody meant to change.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { modelFile } from "./models.js";

const FOLDER = "assets/figures_3d";
// a figure's model, not those of items, minikits or canisters, which are in folders of their own
const FIGURE = new RegExp(`^${FOLDER}/([\\w-]+)\\.glb(\\.gz)?$`);
const REF = /^[\w][\w./~^-]*$/;

const git = (root, ...args) => execFileSync("git", args, { cwd: root, maxBuffer: 100 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
const plain = data => (data[0] === 0x1f && data[1] === 0x8b ? gunzipSync(data) : data);

// The commit a name stands for. Without one, what is live: origin/main, or main
export function commitOf(root, base) {
  for (const name of base ? [base] : ["origin/main", "main"]) {
    if (!REF.test(name)) break;
    try {
      return { base: name, commit: git(root, "rev-parse", "--verify", "--quiet", `${name}^{commit}`).toString().trim() };
    } catch {
      // try the next
    }
  }
  throw new Error(`There is no commit "${base || "origin/main"}".`);
}

// The file of a figure's model in that commit, as it is in git, or null
function oldFile(root, commit, id) {
  for (const ending of ["glb", "glb.gz"]) {
    try {
      return git(root, "cat-file", "blob", `${commit}:${FOLDER}/${id}.${ending}`);
    } catch {
      // not under that name
    }
  }
  return null;
}

// A model unpacked: as it was in the commit, or as it is now if no commit is given. Null without one
export function readModel(root, id, commit) {
  if (!/^[\w-]+$/.test(id)) return null;
  const now = () => {
    const file = modelFile(path.join(root, FOLDER, id));
    return file && readFileSync(file);
  };
  const data = commit ? oldFile(root, commit, id) : now();
  return data && plain(data);
}

// { base, commit, changes: [{ id, status: "changed" | "new" | "removed", approved }] }
// `approved` says that the model of that commit is the one marked as right in figure-checks.json
export function modelChanges(root, base) {
  const found = commitOf(root, base);
  const { commit } = found;
  const listed = [
    ...git(root, "diff", "--name-only", "--no-renames", commit, "--", FOLDER).toString().split("\n"),
    ...git(root, "ls-files", "--others", "--exclude-standard", "--", FOLDER).toString().split("\n")
  ];
  const ids = [...new Set(listed.map(file => FIGURE.exec(file)?.[1]).filter(Boolean))].sort();
  const checksFile = path.join(root, "scripts/figure-checks.json");
  const checks = existsSync(checksFile) ? JSON.parse(readFileSync(checksFile, "utf8")) : {};
  const changes = [];
  for (const id of ids) {
    const before = oldFile(root, commit, id);
    const after = readModel(root, id);
    // only packed or renamed, or changed and changed back
    if (before && after && plain(before).equals(after)) continue;
    if (!before && !after) continue;
    const approved = !!before && checks[id]?.model === createHash("md5").update(before).digest("hex");
    changes.push({ id, status: !before ? "new" : !after ? "removed" : "changed", approved });
  }
  return { ...found, changes };
}
