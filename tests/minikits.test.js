import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { load } from "js-yaml";
import { loadThemes, localImageIds } from "../scripts/lib/collection.js";
import { groupsOf } from "../scripts/lib/studio.js";
import { AWARD, BURST, EACH, ENTER, GROUPS, GROW, HOLD, HOVER, KNOCK, SLIDE, cuesOf, lengthOf, nextOnRow, rowOf, seatOf, showAt } from "../src/lib/minikitShow.js";
import { AWAY, FALL, FIRST, LEAVE, UP, bagAt, lightAt } from "../src/lib/throwShow.js";
import { buildingOf, countOf, isFinished, withPiece, withoutPiece } from "../src/lib/minikits.js";

const root = path.join(import.meta.dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

// ---------- the ten groups in a file ----------

const BRICK = "1 4 0 0 0 1 0 0 0 1 0 0 0 1 3005.dat";
const NAMES = ["1 below", "2 above", "3 left", "4 right", "5 front", "6 back", "7 above", "8 above", "9 left", "10 above"];
const place = name => `1 16 0 0 0 1 0 0 0 1 0 0 0 1 ${name}`;
const fileOf = (names, { loose = [], bricks = [BRICK] } = {}) =>
  ["0 FILE kit", ...names.map(place), ...loose, "0 NOFILE", ...names.flatMap(name => [`0 FILE ${name}`, ...bricks, "0 NOFILE"])].join("\n");

test("ten submodels are the ten groups, in the order of their numbers", () => {
  const groups = groupsOf(fileOf([...NAMES].reverse()));
  assert.deepEqual(groups.map(({ side }) => side), ["below", "above", "left", "right", "front", "back", "above", "above", "left", "above"]);
  assert.ok(groups.every(({ parts }) => parts.length === 1));
});

test("a file with something wrong in its groups is refused, and says what", () => {
  const refused = (text, reason) => assert.throws(() => groupsOf(text), reason);
  refused(fileOf(NAMES.slice(0, 9), { bricks: [BRICK, BRICK] }), /10/);
  refused(fileOf([...NAMES.slice(0, 9), "9 right"]), /9/);
  refused(fileOf([...NAMES.slice(0, 9), "10 behind"]), /behind/);
  refused(fileOf(NAMES, { loose: [BRICK] }), /3005/);
  refused(Array(9).fill(BRICK).join("\n"), /at least 10/);
  refused(fileOf(NAMES, { loose: [BRICK.replace("3005", "3814")] }), /minifigure/);
});

test("a file without groups has none, and its bricks are split by height", t => {
  assert.equal(groupsOf(Array(12).fill(BRICK).join("\n")), null);
  // twelve bricks in a tower, out of order, and two of them stick out
  const heights = [5, 0, 11, 3, 8, 1, 9, 2, 10, 4, 7, 6];
  const bricks = heights.map(y => (y === 4 ? [[-3, y, 0], [-2, y + 1, 1]] : y === 6 ? [[3, y, 0], [4, y + 1, 1]] : [[0, y, 0], [1, y + 1, 1]]));
  const code = `import sys, json; sys.path.insert(0, 'scripts'); import minikits; print(json.dumps(minikits.split(${JSON.stringify(bricks)})))`;
  let printed;
  const python = ["python", "py", "python3"].find(name => {
    try {
      printed = execFileSync(name, ["-B", "-c", code], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      return true;
    } catch {
      return false;
    }
  });
  if (!python) return t.skip("no Python with numpy");
  const groups = JSON.parse(printed);
  assert.equal(groups.length, GROUPS);
  assert.deepEqual(groups.flatMap(([, which]) => which).map(at => heights[at]), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(groups[0][0], "below");
  const sideOf = height => groups.find(([, which]) => which.some(at => heights[at] === height))[0];
  assert.deepEqual([sideOf(4), sideOf(6), sideOf(11)], ["left", "right", "above"]);
});

// ---------- the show ----------

test("the seventh piece: six are there, and the count goes up as the seventh lands", () => {
  const touches = ENTER + GROW + HOVER + SLIDE;
  assert.deepEqual([showAt(0, 6, 1).on, showAt(0, 6, 1).count, showAt(0, 6, 1).drop], [6, 6, 1]);
  assert.deepEqual([showAt(touches - 0.01, 6, 1).coming, showAt(touches - 0.01, 6, 1).count], [6, 6]);
  assert.equal(showAt(touches + KNOCK * 0.6, 6, 1).count, 7);
  const end = showAt(lengthOf(6, 1), 6, 1);
  assert.deepEqual([end.on, end.count, end.away, end.burst, end.brick, end.over], [7, 7, 1, null, false, true]);
});

test("a first piece comes alone", () => {
  const state = showAt(ENTER + GROW, 0, 1);
  assert.deepEqual([state.on, state.coming, state.count], [0, 0, 0]);
});

test("the tenth makes it burst, and brings a gold brick", () => {
  const whole = ENTER + EACH;
  assert.deepEqual([showAt(whole + HOLD / 2, 9, 1).on, showAt(whole + HOLD / 2, 9, 1).burst], [10, null]);
  assert.ok(showAt(whole + HOLD + 0.1, 9, 1).burst > 0);
  assert.equal(showAt(whole + HOLD + BURST + 0.01, 9, 1).brick, true);
  assert.equal(lengthOf(9, 1), whole + HOLD + BURST + AWARD);
});

test("a whole kit goes on one group after another, and its count never goes back", () => {
  let count = 0;
  for (let t = 0; t < lengthOf(0, GROUPS); t += 1 / 60) {
    const state = showAt(t, 0, GROUPS);
    assert.ok(state.count - count === 0 || state.count - count === 1, `at ${t}`);
    count = state.count;
  }
  assert.equal(count, GROUPS);
  const cues = cuesOf(0, GROUPS);
  assert.equal(cues.filter(({ sound }) => sound === "panel").length, GROUPS);
  assert.deepEqual(cues.map(({ at }) => at), cues.map(({ at }) => at).toSorted((a, b) => a - b));
  assert.equal(cues.at(-1).sound, "fanfare");
});

test("with less motion a group is simply there", () => {
  const state = showAt(0, 6, 1, true);
  assert.deepEqual([state.count, state.drop, state.coming, state.away], [7, 0, null, 0]);
  assert.equal(showAt(lengthOf(9, 1, true), 9, 1, true).brick, true);
});

test("the row goes round, unless a kit would be there twice", () => {
  assert.deepEqual(rowOf(6, 0, 5), [[4, -2], [5, -1], [0, 0], [1, 1], [2, 2]]);
  assert.deepEqual(rowOf(2, 0, 5), [[0, 0], [1, 1]]);
  assert.equal(nextOnRow(6, 5, 1, 5), 0);
  assert.equal(nextOnRow(2, 1, 1, 5), null);
});

test("the one that leaves the row is seen going, and none is there twice", () => {
  assert.deepEqual(rowOf(6, 1, 5, 1).at(-1), [4, -3]);
  assert.deepEqual(rowOf(4, 3, 5, 1).at(-1), [0, -3]);
  assert.equal(rowOf(4, 1, 5, 1).length, 4);
  for (const count of [2, 4, 5, 6, 9]) {
    for (const by of [-1, 1]) {
      const row = rowOf(count, 1, 5, by);
      assert.equal(new Set(row.map(([index]) => index)).size, row.length);
    }
  }
  assert.deepEqual(seatOf(-3, 1, 6, 5), { at: -2, size: 1 });
  assert.equal(seatOf(-3, 0, 6, 5).size, 0);
  // five on five places: out at the left, in at the right
  assert.deepEqual([seatOf(2, 1, 5, 5), seatOf(2, 0, 5, 5)], [{ at: -2, size: 1 }, { at: 2, size: 1 }]);
});

// ---------- the progress ----------

const KITS = [{ id: "a" }, { id: "b" }, { id: "c" }];

test("a piece goes to the one being built, and after the tenth the next one follows", () => {
  let progress = { counts: { b: 9 }, building: "b" };
  const found = withPiece(KITS, progress);
  assert.deepEqual(found.piece, { id: "b", had: 9 });
  assert.equal(isFinished(found.progress, "b"), true);
  assert.notEqual(buildingOf(KITS, found.progress).id, "b");
  assert.equal(countOf(withoutPiece(found.progress, found.piece), "b"), 9);
});

test("another one can be chosen while a piece is still to be shown", () => {
  for (const had of [3, 9]) {
    const { progress, piece } = withPiece(KITS, { counts: { a: had }, building: "a" });
    assert.equal(buildingOf(KITS, withoutPiece(progress, piece)).id, "a");
    for (const id of ["b", "c"]) assert.equal(buildingOf(KITS, withoutPiece({ ...progress, building: id }, piece)).id, id);
  }
});

test("with everything finished, or no kits at all, there is no piece", () => {
  assert.equal(withPiece(KITS, { counts: { a: 10, b: 10, c: 10 }, building: null }), null);
  assert.equal(withPiece([], { counts: {}, building: null }), null);
});

// ---------- the packs, with three kits that do not exist ----------

let server;
before(async () => {
  const { createServer } = await import("vite");
  const kits = {
    name: "three-kits",
    enforce: "pre",
    load: id => (id.replaceAll("\\", "/").endsWith("/data/minikits.yaml") ? JSON.stringify(KITS.map(({ id: key }) => ({ id: key, name: key, theme: "star-wars", figures: [] }))) : null)
  };
  server = await createServer({ root, cacheDir: path.join(root, "figures-3d", "vite"), appType: "custom", logLevel: "error", plugins: [kits], server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
});
after(() => server?.close());

test("a thousand packs: six cards, no sticker, and a kit finished every ten canisters", async () => {
  const { DEFAULT_SETTINGS, rollPack } = await server.ssrLoadModule("/src/lib/packs.js");
  const { shelf } = await server.ssrLoadModule("/src/data/boosters.js");
  const { minikits } = await server.ssrLoadModule("/src/data/minikits.js");
  assert.equal(minikits.length, KITS.length);
  let progress = { counts: {}, building: null };
  for (let pack = 1; pack <= 1000; pack++) {
    const cards = rollPack(DEFAULT_SETTINGS, shelf[pack % shelf.length]);
    assert.equal(cards.length, 6);
    assert.ok(cards.every(({ tier }) => tier !== "sticker"));
    const found = withPiece(minikits, progress);
    assert.equal(found !== null, pack <= 30);
    if (found) progress = found.progress;
    assert.equal(minikits.filter(({ id }) => isFinished(progress, id)).length, Math.min(3, Math.floor(pack / 10)));
  }
});

test("a pack has a canister or a figure to build, never both, and starting over clears the pieces", async () => {
  const packs = await server.ssrLoadModule("/src/lib/packStore.js");
  const { addPiece } = await server.ssrLoadModule("/src/lib/minikitStore.js");
  const only = tier => ({ common: 0, rare: 0, epic: 0, legendary: 0, gold: 0, [tier]: 100 });
  // whatever its size
  packs.updateSettings({ size: 100, guarantee: false, odds: only("common") });
  packs.openPack();
  assert.equal(addPiece().had, 1);
  for (const tier of ["legendary", "gold"]) {
    packs.updateSettings({ size: 1, odds: only(tier) });
    packs.openPack();
  }
  assert.equal(addPiece().had, 2);
  packs.startOver();
  assert.equal(addPiece().had, 0);
});

test("ten packs at once: the cards of ten, and a piece for each without a figure, on into the next kit", async () => {
  const packs = await server.ssrLoadModule("/src/lib/packStore.js");
  const { DEFAULT_SETTINGS, PRESETS } = await server.ssrLoadModule("/src/lib/packs.js");
  const { tierRank } = await server.ssrLoadModule("/src/data/tiers.js");
  const { addPiece } = await server.ssrLoadModule("/src/lib/minikitStore.js");
  const now = packs.packState;
  const only = tier => ({ common: 0, rare: 0, epic: 0, legendary: 0, gold: 0, [tier]: 100 });

  packs.startOver();
  packs.replaceSettings(DEFAULT_SETTINGS);
  packs.updateSettings({ packs: 10 });
  packs.replaceSettings({ ...PRESETS.Normal, guarantee: false, odds: only("common") });
  // three pieces are there already, so ten more finish the kit and start the next
  for (let i = 0; i < 3; i++) addPiece();
  packs.openPack();
  let { pack, packsOpened } = now();
  assert.equal(packsOpened, 10);
  assert.equal(pack.cards.length, 60);
  assert.deepEqual(pack.canisters.map(({ had, added }) => [had, added]), [[3, 7], [0, 3]]);
  assert.equal(packs.piecesToCome({ pack }).length, 2);
  packs.canisterBuilt(pack.canisters[0].id);
  assert.deepEqual(packs.piecesToCome(now()).map(({ id }) => id), [pack.canisters[1].id]);

  // a figure in every pack leaves no canister
  packs.updateSettings({ odds: only("legendary") });
  packs.openPack();
  assert.deepEqual(now().pack.canisters, []);

  packs.replaceSettings(PRESETS.Normal);
  packs.openPack();
  ({ pack } = now());
  assert.ok(pack.cards.every(({ tier }, at) => !at || tierRank(pack.cards[at - 1].tier) <= tierRank(tier)));

  packs.replaceSettings(DEFAULT_SETTINGS);
  packs.startOver();
});

test("every pack has a canister with a model and a picture", async () => {
  const { shelf } = await server.ssrLoadModule("/src/data/boosters.js");
  const folder = path.join(root, "assets/figures_3d/canisters");
  const index = JSON.parse(fs.readFileSync(path.join(folder, "index.json"), "utf8"));
  for (const { key, canister } of shelf) {
    assert.ok(index[canister], `${key}: there is no canister ${canister}: npm run canisters`);
    assert.ok([".glb", ".glb.gz"].some(ending => fs.existsSync(path.join(folder, canister + ending))), `${canister} has a model`);
    assert.ok(fs.existsSync(path.join(folder, `${canister}.webp`)), `${canister} has a picture`);
  }
});

// ---------- the pack throwing it out ----------

test("a pack flies up, comes back upside down, and leaves once it is empty", () => {
  assert.deepEqual([bagAt(0).up, bagAt(0).seen], [0, 0]);
  assert.deepEqual([bagAt(UP + AWAY).up, bagAt(UP + AWAY).seen], [1, 0]);
  // it stays for as long as the model takes to load
  for (let t = FIRST; t < 30; t += 0.05) assert.ok(bagAt(t).seen > 0.7);
  const emptied = 5;
  assert.ok(bagAt(emptied, emptied).seen > 0.7);
  assert.equal(bagAt(emptied + FALL + LEAVE, emptied).seen, 0);
});

test("the light is up while pieces fall out, and out soon after the last", () => {
  assert.equal(lightAt(UP), 0);
  assert.equal(lightAt(FIRST), 1);
  assert.equal(lightAt(FIRST + 1, FIRST + 1), 1);
  assert.equal(lightAt(6, 5), 0);
});

// ---------- the kits of the site ----------

test("every kit in data/minikits.yaml has a theme, a model of ten groups, an icon and figures that exist", () => {
  const kits = load(read("data/minikits.yaml")) ?? [];
  const themes = loadThemes().map(({ key }) => key);
  const figures = new Set(localImageIds());
  const folder = path.join(root, "assets/figures_3d/minikits");
  const index = kits.length ? JSON.parse(fs.readFileSync(path.join(folder, "index.json"), "utf8")) : {};
  assert.equal(new Set(kits.map(({ id }) => id)).size, kits.length);
  for (const { id, name, theme, figures: owners = [] } of kits) {
    assert.match(id, /^[a-z0-9-]+$/);
    assert.ok(name, `${id} has a name`);
    assert.ok(themes.includes(theme), `${id}: there is no theme ${theme}`);
    for (const figure of owners) assert.ok(figures.has(figure), `${id}: there is no figure ${figure}`);
    assert.equal(index[id]?.sides.length, GROUPS, `${id} has ten groups: npm run minikits`);
    assert.ok([".glb", ".glb.gz"].some(ending => fs.existsSync(path.join(folder, id + ending))), `${id} has a model`);
    assert.ok(fs.existsSync(path.join(folder, `${id}.webp`)), `${id} has an icon`);
  }
});
