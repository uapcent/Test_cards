import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { load } from "js-yaml";
import { SIZE, damageOf, distance, enemiesOf, groundOn, holdersOf, isWater, landing, lockedOn, nameOf, squareAt, unitOn } from "../src/game/tactics/board.js";
import { goalsOf } from "../src/game/tactics/goals.js";
import { describe } from "../src/game/tactics/log.js";
import {
  addUnit, attack, begin, canRepair, canUndo, canUndoTurn, createBattle, endTurn, move, movesOf, place, preview, repair, startsOf, swap, targetsOf, undo,
  undoTurn, unitOf
} from "../src/game/tactics/rules.js";
import { playBattle as playOne } from "../scripts/lib/tacticsPlayer.js";

const config = load(fs.readFileSync(path.join(import.meta.dirname, "../data/tactics.yaml"), "utf8"));
const [HULK, CAPTAIN, LEGOLAS] = ["sh0013", "sh0177", "dim008"];
const [SKELETON, KRAZI, CHOPOV, WYPLASH, FRAKJAW, BONEZAI] = ["gen047", "njo0017", "njo0005", "njo0028", "njo0244", "njo0008"];

// The battle of data/tactics.yaml with your figures left where they are, at your first turn
// The smallest version of the game, which most of these are about: the rest is asked for by each test
const CORE = { ...config.switches.core.options, stayPut: true, second: 0 };
const begun = (seed, options) => begin(createBattle(config, seed, { ...CORE, ...options })).state;

const on = name => squareAt("ABCDEFGH".indexOf(name[0]), name[1] - 1);

// An empty board with only what a test puts on it. The first of `units` is the one that acts.
//   units      [[kind, square], ...]
//   buildings, water, mountains    names of squares
function scene(units, { buildings = [], water = [], mountains = [], ground = {}, ...options } = {}) {
  const empty = { lines: Array(SIZE).fill(".".repeat(SIZE)) };
  const { state } = begin(createBattle({ ...config, maps: { empty }, team: [], enemies: { ...config.enemies, few: { ...config.enemies.few, start: [] } } }, 1, { ...CORE, map: "empty", resist: 0, ...options }));
  state.buildings = buildings.map(name => ({ square: on(name), health: state.options.building }));
  for (const [kind, squares] of Object.entries({ water, ...ground })) for (const name of squares) state.ground[on(name)] = kind;
  state.mountains = mountains.map(name => ({ square: on(name), health: 2 }));
  const all = units.map(([kind, name]) => addUnit(state, kind, config.figures.includes(kind) ? "figure" : "enemy", on(name)).id);
  return { state, ids: all };
}

const types = events => events.map(({ type }) => type);
const hit = (state, id, way, far = 1) => attack(state, id, { way, far });

// ---------- a push ----------

test("a push moves one square, along the attack", () => {
  const { state, ids: [hulk, skeleton] } = scene([[HULK, "C4"], [SKELETON, "D4"]]);
  const after = hit(state, hulk, "right");
  assert.deepEqual(unitOf(after.state, skeleton).squares, [on("E4")]);
  assert.equal(unitOf(after.state, skeleton).health, 1);
  assert.deepEqual(types(after.events), ["attack", "hurt", "pushed"]);
});

test("a push into someone hurts both, and neither moves", () => {
  const { state, ids: [captain, first, second] } = scene([[CAPTAIN, "A4"], [SKELETON, "D4"], [SKELETON, "E4"]]);
  const after = hit(state, captain, "right").state;
  assert.deepEqual([first, second].map(id => unitOf(after, id).health), [1, 2]);
  assert.deepEqual([first, second].map(id => unitOf(after, id).squares[0]), [on("D4"), on("E4")]);
});

test("a push into a building hurts it, the city and whoever was pushed", () => {
  const { state, ids: [captain, skeleton] } = scene([[CAPTAIN, "A4"], [SKELETON, "D4"]], { buildings: ["E4"] });
  const after = hit(state, captain, "right").state;
  assert.equal(unitOf(after, skeleton).health, 1);
  assert.equal(after.buildings[0].health, 1);
  assert.equal(after.city, state.city - 1);
});

test("a push off the board does nothing", () => {
  const { state, ids: [hulk, skeleton] } = scene([[HULK, "B1"], [SKELETON, "A1"]]);
  const after = hit(state, hulk, "left");
  assert.deepEqual(types(after.events), ["attack", "hurt"]);
  assert.equal(unitOf(after.state, skeleton).squares[0], on("A1"));
});

test("a push into water drowns an enemy", () => {
  const { state, ids: [captain, skeleton] } = scene([[CAPTAIN, "A4"], [SKELETON, "D4"]], { water: ["E4"] });
  const after = hit(state, captain, "right");
  assert.equal(unitOf(after.state, skeleton), undefined);
  assert.equal(after.events.at(-1).type, "drowned");
});

test("a figure in the water lives, cannot attack, and can walk out and then attack", () => {
  const { state, ids: [captain, hulk] } = scene([[CAPTAIN, "A4"], [HULK, "D4"]], { water: ["E4"] });
  const soaked = hit(state, captain, "right").state;
  assert.equal(unitOf(soaked, hulk).squares[0], on("E4"));
  assert.deepEqual(targetsOf(soaked, hulk), []);
  unitOf(soaked, hulk).health = 1;
  assert.ok(!canRepair(soaked, hulk));
  const out = move(soaked, hulk, on("E5")).state;
  assert.equal(targetsOf(out, hulk).length, 4);
});

test("a figure knocked out stays on the board, in the way, and can still be pushed", () => {
  const { state, ids: [captain, legolas, skeleton] } = scene([[CAPTAIN, "A4"], [LEGOLAS, "D4"], [SKELETON, "D6"]]);
  unitOf(state, legolas).health = 1;
  const after = hit(state, captain, "right").state;
  assert.equal(unitOf(after, legolas).down, true);
  assert.equal(unitOf(after, legolas).squares[0], on("E4"));
  assert.deepEqual(movesOf(after, legolas), []);
  // and whoever is pushed into it takes the 1 alone
  const { state: other, ids: [hulk, bumped] } = scene([[HULK, "A4"], [SKELETON, "B4"], [LEGOLAS, "C4"]]);
  Object.assign(other.units[2], { down: true, health: 0 });
  assert.equal(unitOf(hit(other, hulk, "right").state, bumped), undefined, "2 of the blow and 1 of the bump");
  assert.ok(unitOf(after, skeleton));
});

// ---------- attacks ----------

test("a line hits the first thing in the way, over water, and a lob goes over everything", () => {
  const { state, ids: [captain] } = scene([[CAPTAIN, "A4"], [SKELETON, "D4"], [SKELETON, "F4"]], { water: ["B4"] });
  const right = targetsOf(state, captain).find(({ way }) => way === "right");
  assert.equal(right.square, on("D4"));
  assert.deepEqual(right.path, [on("B4"), on("C4")]);
  assert.equal(targetsOf(state, captain).find(({ way }) => way === "down").square, on("A8"), "with nothing there it ends at the edge");

  const { state: other, ids: [legolas] } = scene([[LEGOLAS, "A4"], [SKELETON, "B4"]]);
  const lobs = targetsOf(other, legolas).filter(({ way }) => way === "right").map(({ square }) => nameOf(square));
  assert.deepEqual(lobs, ["C4", "D4", "E4", "F4", "G4", "H4"]);
});

test("a lob hurts who is there and pushes the four around it outwards", () => {
  const { state, ids: [legolas, middle, ...around] } = scene([[LEGOLAS, "D8"], [SKELETON, "D4"], [SKELETON, "D3"], [SKELETON, "E4"], [SKELETON, "D5"], [SKELETON, "C4"]]);
  const after = hit(state, legolas, "up", 4).state;
  assert.equal(unitOf(after, middle).health, 2);
  assert.equal(unitOf(after, middle).squares[0], on("D4"));
  assert.deepEqual(around.map(id => nameOf(unitOf(after, id).squares[0])), ["D2", "F4", "D6", "B4"]);
  assert.ok(around.every(id => unitOf(after, id).health === 3));
});

test("an attack hits friends and buildings too", () => {
  const { state, ids: [hulk, legolas] } = scene([[HULK, "C4"], [LEGOLAS, "D4"]], { buildings: ["C5"] });
  assert.equal(unitOf(hit(state, hulk, "right").state, legolas).down, true);
  const after = hit(state, hulk, "down").state;
  assert.equal(after.buildings.length, 0);
  assert.equal(after.city, state.city - 2);
});

test("a building that falls takes no more from the city than it had left", () => {
  const { state, ids: [hulk] } = scene([[HULK, "C4"]], { buildings: ["C5"] });
  state.buildings[0].health = 1;
  assert.equal(hit(state, hulk, "down").state.city, state.city - 1);
});

test("a hit on a building does nothing about 15 times in 100, and a preview never says which", () => {
  let held = 0;
  for (let seed = 1; seed <= 2000; seed++) {
    const { state, ids: [hulk] } = scene([[HULK, "C4"]], { buildings: ["C5"], resist: 0.15 });
    state.rng = seed;
    if (hit(state, hulk, "down").state.city === state.city) held++;
    assert.equal(preview(state, hulk, { way: "down", far: 1 }).state.city, state.city - 2);
  }
  assert.ok(held > 240 && held < 360, `${held} of 2000`);
});

test("with the switch no-chance a hit on a building always counts, and is what the preview said", () => {
  const { options } = config.switches["no-chance"];
  for (let seed = 1; seed <= 200; seed++) {
    const { state, ids: [hulk] } = scene([[HULK, "C4"]], { buildings: ["C5"], ...options });
    state.rng = seed;
    const after = hit(state, hulk, "down");
    assert.equal(after.state.city, state.city - 2);
    assert.deepEqual(after.events, preview(state, hulk, { way: "down", far: 1 }).events);
  }
});

// ---------- the rules of the three figures ----------

const RULES = { rules: true };

test("armor takes 1 off an attack, but not off a push or an arrival", () => {
  const { state, ids: [captain, hulk, skeleton] } = scene([[CAPTAIN, "A4"], [HULK, "D4"], [SKELETON, "E4"]], RULES);
  const after = hit(state, captain, "right");
  assert.deepEqual(types(after.events), ["attack", "armored", "bumped", "hurt", "hurt"]);
  assert.equal(unitOf(after.state, hulk).health, 2, "only from the bump");
  assert.equal(unitOf(after.state, skeleton).health, 2);

  const alone = scene([[HULK, "D4"]], RULES);
  alone.state.marks = [on("D4")];
  assert.equal(unitOf(endTurn(alone.state).state, alone.ids[0]).health, 2);

  const strong = scene([[HULK, "D4"], [HULK, "E4"]], RULES);
  assert.equal(unitOf(hit(strong.state, strong.ids[0], "right").state, strong.ids[1]).health, 2, "2 less 1");
});

test("a shield takes the first damage of any kind, whole, and breaks, without stopping a push", () => {
  const { state, ids: [hulk, captain] } = scene([[HULK, "C4"], [CAPTAIN, "D4"]], RULES);
  assert.ok(unitOf(state, captain).shield);
  const after = hit(state, hulk, "right").state;
  const { health, shield, squares } = unitOf(after, captain);
  assert.deepEqual([health, shield, squares[0]], [3, false, on("E4")]);
  const again = scene([[HULK, "C4"], [CAPTAIN, "D4"]], RULES);
  unitOf(again.state, again.ids[1]).shield = false;
  assert.equal(unitOf(hit(again.state, again.ids[0], "right").state, again.ids[1]).health, 1);

  again.state.marks = [on("D4")];
  unitOf(again.state, again.ids[1]).shield = true;
  const stopped = endTurn(again.state).state;
  assert.deepEqual([unitOf(stopped, again.ids[1]).health, unitOf(stopped, again.ids[1]).shield], [3, false]);
});

test("acting twice is for a turn without moving, and nobody moves in between", () => {
  const { state, ids: [legolas] } = scene([[LEGOLAS, "D4"]], RULES);
  unitOf(state, legolas).health = 1;
  const once = hit(state, legolas, "up", 2).state;
  assert.ok(targetsOf(once, legolas).length > 0);
  assert.deepEqual(movesOf(once, legolas), []);
  assert.ok(canUndoTurn(once));
  const twice = repair(once, legolas).state;
  assert.equal(unitOf(twice, legolas).health, 2);
  assert.deepEqual([targetsOf(twice, legolas), canRepair(twice, legolas)], [[], false]);

  const moved = move(state, legolas, on("D5")).state;
  assert.deepEqual(targetsOf(hit(moved, legolas, "up", 2).state, legolas), []);
  // and the next turn there are two again
  assert.ok(targetsOf(hit(endTurn(twice).state, legolas, "up", 2).state, legolas).length > 0);
});

test("both actions of a turn are taken back one by one", () => {
  const { state, ids: [legolas] } = scene([[LEGOLAS, "D4"]], { ...RULES, undoAll: true });
  const once = hit(state, legolas, "up", 2).state;
  const twice = hit(once, legolas, "up", 3).state;
  const back = undo(twice);
  assert.deepEqual([back.state, describe(back.events[0])], [once, "The action of Legolas is taken back"]);
  assert.deepEqual(undo(back.state).state, state);
});

test("without the option nobody has a rule, and one that does not exist is said", () => {
  assert.ok(begun(1).units.every(({ rule, shield }) => !rule && !shield));
  const pieces = { ...config.pieces, [HULK]: { ...config.pieces[HULK], rule: { does: "fly" } } };
  assert.throws(() => createBattle({ ...config, pieces }, 1, RULES), /No such rule: fly/);
});

// ---------- mountains, holds and attacks on several squares ----------

test("a mountain is in the way of walking and of a line, and falls at the second hit, however strong", () => {
  const { state, ids: [hulk, captain] } = scene([[HULK, "C4"], [CAPTAIN, "A5"], [SKELETON, "F5"]], { mountains: ["D4", "D5"] });
  assert.ok(!movesOf(state, hulk).includes(on("D4")));
  assert.equal(targetsOf(state, captain).find(({ way }) => way === "right").square, on("D5"));
  const once = hit(state, hulk, "right");
  assert.deepEqual([types(once.events), once.state.mountains[0].health], [["attack", "cracked"], 1]);
  const again = hit({ ...once.state, units: once.state.units.map(unit => ({ ...unit, acted: false })) }, hulk, "right");
  assert.equal(again.events.at(-1).type, "crumbled");
  assert.deepEqual(again.state.mountains.map(({ square }) => square), [on("D5")]);
  assert.equal(again.state.city, state.city);
});

test("a push into a mountain hurts both", () => {
  const { state, ids: [captain, skeleton] } = scene([[CAPTAIN, "A4"], [SKELETON, "D4"]], { mountains: ["E4"] });
  const after = hit(state, captain, "right");
  assert.equal(unitOf(after.state, skeleton).health, 1);
  assert.equal(after.state.mountains[0].health, 1);
  assert.match(describe(after.events.find(({ type }) => type === "bumped")), /into the mountain at E4$/);
});

// A skeleton that has just aimed at Hulk, who has nowhere to be hit from but where it is
function holding(...others) {
  const { state, ids } = scene([[HULK, "D4"], [SKELETON, "D3"], ...others], { holds: true });
  for (const id of ids.slice(1)) unitOf(state, id).move = 0;
  const after = endTurn(state);
  return { state: after.state, events: after.events, ids };
}

test("a held figure cannot move, but can act, until one of the two is moved or the enemy is gone", () => {
  const { state, events, ids: [hulk, skeleton, captain, legolas] } = holding([CAPTAIN, "A3"], [LEGOLAS, "D7"]);
  assert.match(describe(events.at(-1)), /to attack Hulk \(D4\); Hulk cannot move$/);
  assert.equal(holdersOf(state, unitOf(state, hulk))[0].id, skeleton);
  assert.deepEqual(movesOf(state, hulk), []);
  assert.ok(targetsOf(state, hulk).length > 0);

  const free = ({ state: now, events: all }) => {
    assert.equal(all.filter(({ type }) => type === "freed").length, 1);
    assert.ok(movesOf(now, hulk).length > 0);
  };
  free(hit(state, captain, "right"));
  // the four around D5 are pushed outwards, and Hulk is one of them, but the skeleton is in the way
  const still = hit(state, legolas, "up", 2).state;
  assert.deepEqual(movesOf(still, hulk), []);
  unitOf(state, skeleton).health = 1;
  free(hit(state, captain, "right"));

  const pushed = holding([CAPTAIN, "A4"]);
  free(hit(pushed.state, pushed.ids[2], "right"));
});

test("two hold until both let go, and without the option nobody holds", () => {
  const { state, ids: [hulk, , , captain] } = holding([SKELETON, "E4"], [CAPTAIN, "A3"]);
  const after = hit(state, captain, "right");
  assert.ok(!types(after.events).includes("freed"));
  assert.deepEqual(movesOf(after.state, hulk), []);
  const { state: other, ids } = scene([[HULK, "D4"], [SKELETON, "D3"]]);
  assert.ok(movesOf(endTurn(other).state, ids[0]).length > 0);
});

test("Wyplash also hits the square behind, and Frakjaw the two beside", () => {
  const { state, ids: [wyplash, frakjaw, near, far, side] } = scene([[WYPLASH, "A4"], [FRAKJAW, "D8"], [HULK, "C4"], [CAPTAIN, "D4"], [LEGOLAS, "E4"]]);
  unitOf(state, wyplash).plan = { way: "right", far: 2, order: 1 };
  unitOf(state, frakjaw).plan = { way: "up", far: 1, order: 2 };
  assert.deepEqual(damageOf(state, unitOf(state, wyplash), unitOf(state, wyplash).plan).map(({ square }) => nameOf(square)), ["C4", "D4"]);
  assert.deepEqual(damageOf(state, unitOf(state, frakjaw), unitOf(state, frakjaw).plan).map(({ square }) => nameOf(square)).sort(), ["C4", "D4", "E4"]);
  const after = endTurn(state).state;
  assert.deepEqual([near, far, side].map(id => unitOf(after, id).health), [1, 1, 1]);
});

test("an enemy keeps off the squares that one before it is going to hit", () => {
  // it stands beside the building at D5, but Wyplash is about to hit C4 and D4
  const { state, ids: [wyplash, skeleton] } = scene([[WYPLASH, "A4"], [SKELETON, "D4"]], { buildings: ["C4", "D5"] });
  unitOf(state, wyplash).move = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { state: after, events } = endTurn({ ...state, rng: seed });
    const hits = damageOf(after, unitOf(after, wyplash), unitOf(after, wyplash).plan).map(({ square }) => nameOf(square));
    assert.deepEqual(hits, ["C4", "D4"]);
    assert.notEqual(unitOf(after, skeleton).squares[0], on("D4"));
    assert.match(describe(events.at(-1)), /\(away from another's attack\) to attack the building/);
  }
});

test("an enemy keeps out of the line of one before it", () => {
  // the skeleton stands in front of the building, but also between it and Krazi
  const { state, ids: [krazi, skeleton] } = scene([[KRAZI, "B4"], [SKELETON, "E5"]], { buildings: ["F4"] });
  unitOf(state, krazi).move = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const after = endTurn({ ...state, rng: seed }).state;
    assert.equal(landing(after, unitOf(after, krazi), unitOf(after, krazi).plan).square, on("F4"));
    assert.ok(unitOf(after, skeleton).plan);
  }
});

test("the enemies of every group are pieces, and without the option there are no mountains", () => {
  for (const { start, more } of Object.values(config.enemies)) assert.ok([...start, ...more].every(kind => config.pieces[kind.replace("+", "")]));
  assert.throws(() => createBattle(config, 1, { enemies: "none" }), /No such enemies: none/);
  assert.ok(createBattle(config, 1).mountains.length > 0);
  assert.deepEqual(createBattle(config, 1, { mountain: 0 }).mountains, []);
});

// ---------- lock-on ----------

const LOCK = { lock: true };
const planOf = (state, id, plan) => Object.assign(unitOf(state, id), { plan: { far: 2, order: 1, ...plan } });

test("whoever hurts Bonezai gets his attack, wherever it goes and wherever he is pushed", () => {
  const { state, ids: [captain, bonezai] } = scene([[CAPTAIN, "A4"], [BONEZAI, "D4"]], { buildings: ["D6"], ...LOCK });
  planOf(state, bonezai, { way: "down" });
  const after = hit(state, captain, "right");
  assert.deepEqual(types(after.events), ["attack", "hurt", "locked", "pushed"]);
  assert.equal(landing(after.state, unitOf(after.state, bonezai), unitOf(after.state, bonezai).plan).square, on("A4"));
  // it moves on, by being pushed: the attack goes with it, and leaves the building alone
  const elsewhere = structuredClone(after.state);
  unitOf(elsewhere, captain).squares = [on("B7")];
  const ended = endTurn(elsewhere);
  assert.equal(unitOf(ended.state, captain).health, 2);
  assert.equal(ended.state.city, state.city);
  // and he is still after it the next turn
  assert.deepEqual(lockedOn(ended.state, unitOf(ended.state, captain)).map(({ id }) => id), [bonezai]);
  assert.match(describe(ended.events.at(-1)), /to attack Captain America \(B7\), wherever that figure goes$/);
});

test("another figure takes the lock over, also by the bump of a push", () => {
  const { state, ids: [captain, bonezai, hulk] } = scene([[CAPTAIN, "A4"], [BONEZAI, "D4"], [HULK, "D5"], [SKELETON, "D3"]], LOCK);
  unitOf(state, bonezai).health = 5;
  const first = hit(state, captain, "right").state;
  assert.equal(unitOf(first, bonezai).lock, captain);
  Object.assign(unitOf(first, bonezai), { squares: [on("D4")] });
  assert.equal(unitOf(hit(first, hulk, "up").state, bonezai).lock, hulk);

  const { state: other, ids: [legolas, pushed] } = scene([[LEGOLAS, "D8"], [BONEZAI, "C5"], [SKELETON, "B5"]], LOCK);
  const after = hit(other, legolas, "up", 3).state;
  assert.equal(unitOf(after, pushed).health, 1);
  assert.equal(unitOf(after, pushed).lock, legolas);
});

test("one with nothing to do attacks last once it is hurt, and one that is destroyed locks on to nobody", () => {
  const { state, ids: [captain, bonezai, skeleton] } = scene([[CAPTAIN, "A4"], [BONEZAI, "D4"], [SKELETON, "H1"]], LOCK);
  planOf(state, skeleton, { way: "left", far: 1, order: 1 });
  assert.equal(unitOf(hit(state, captain, "right").state, bonezai).plan.order, 2);
  unitOf(state, bonezai).health = 1;
  assert.ok(!types(hit(state, captain, "right").events).includes("locked"));
});

test("a figure knocked out is let go, and nobody locks on through an enemy, without the option or without being such a one", () => {
  const { state, ids: [captain, bonezai] } = scene([[CAPTAIN, "A4"], [BONEZAI, "D4"]], LOCK);
  const locked = hit(state, captain, "right").state;
  unitOf(locked, captain).health = 1;
  const after = endTurn(locked).state;
  assert.equal(unitOf(after, captain).down, true);
  assert.deepEqual([unitOf(after, bonezai).lock, unitOf(after, bonezai).plan], [null, null]);

  const friends = scene([[SKELETON, "D3"], [BONEZAI, "D4"]], LOCK);
  planOf(friends.state, friends.ids[0], { way: "down", far: 1 });
  assert.equal(unitOf(endTurn(friends.state).state, friends.ids[1]).lock, null);
  for (const [kind, options] of [[BONEZAI, {}], [SKELETON, LOCK]]) {
    const { state: none, ids } = scene([[CAPTAIN, "A4"], [kind, "D4"]], options);
    assert.equal(unitOf(hit(none, ids[0], "right").state, ids[1]).lock, null);
  }
});

test("a group that joins takes the place of the last ones", () => {
  const kinds = options => enemiesOf(createBattle(config, 1, { enemies: "few", ...options })).map(({ kind }) => kind);
  const { few, locking } = config.enemies;
  assert.deepEqual(kinds({ also: "locking" }), [...few.start.slice(0, -locking.start.length), ...locking.start]);
  assert.throws(() => kinds({ also: "nobody" }), /No such enemies: nobody/);
});

// ---------- the weapons of the twelve ----------

const [THOR, OBIWAN, SPIDERMAN, FLASH, KAI, ZANE, NYA, WU, CLERIC, NUCKAL, GARMADON, SAMUKAI] = [
  "sh0734", "sw1255", "sh0038", "sh0087", "njo0009", "njo0018", "njo0012", "njo0996", "idea180", "njo0003", "njo0013", "njo0014"
];
const where = (state, id) => unitOf(state, id)?.squares.map(nameOf)[0];
const healths = (state, ids) => ids.map(id => unitOf(state, id)?.health);

test("Thor's whip goes through all who touch one another, but not back to him nor through buildings", () => {
  const { state, ids: [thor, ...others] } = scene([[THOR, "C4"], [SKELETON, "D4"], [HULK, "E4"], [SKELETON, "E5"], [SKELETON, "G5"], [CAPTAIN, "B4"]], { buildings: ["F5"] });
  const after = hit(state, thor, "right").state;
  assert.deepEqual(healths(after, [thor, ...others]), [3, 1, 1, 1, 3, 3]);
  assert.equal(after.city, state.city);
  assert.ok(!targetsOf(state, thor).some(({ way }) => way === "up"), "somebody has to be there");
});

test("Obi-Wan turns an enemy's attack around, and it lets go", () => {
  const { state, ids: [obiwan, skeleton, hulk] } = scene([[OBIWAN, "D5"], [SKELETON, "D4"], [HULK, "D3"], [KRAZI, "A8"]]);
  Object.assign(unitOf(state, skeleton), { plan: { way: "up", far: 1, order: 1 }, holds: [hulk] });
  const { state: after, events } = hit(state, obiwan, "up");
  assert.ok(types(events).includes("flipped"));
  assert.equal(unitOf(after, skeleton).health, 1);
  assert.equal(where(after, skeleton), "D4");
  assert.ok(movesOf(after, hulk).length > 0);
  assert.equal(healths(endTurn(after).state, [obiwan])[0], 2, "it hits him instead");
});

test("Spider-Man pulls who can be pulled to him, and himself to what cannot", () => {
  const { state, ids: [spider, skeleton] } = scene([[SPIDERMAN, "A4"], [SKELETON, "E4"]], { buildings: ["A8"], mountains: ["A3"] });
  assert.equal(where(hit(state, spider, "right").state, skeleton), "B4");
  assert.equal(where(hit(state, spider, "down").state, spider), "A7");
  assert.throws(() => hit(state, spider, "up"), "it is right beside him");
  const near = scene([[SPIDERMAN, "A1"], [SKELETON, "D1"]]);
  assert.deepEqual(targetsOf(near.state, near.ids[0]).map(({ way }) => way), ["right"], "there has to be something");
  unitOf(state, skeleton).plan = { way: "up", far: 1, order: 1 };
  const webbed = hit(state, spider, "right").state;
  assert.deepEqual([unitOf(webbed, skeleton).plan, unitOf(webbed, spider).shield], [null, true], "who he pulls cannot attack, and he has a shield");
});

test("The Flash leaps over a square, which takes 1 and is left in smoke, and that cancels an attack", () => {
  const { state, ids: [flash, skeleton] } = scene([[FLASH, "C4"], [SKELETON, "D4"], [KRAZI, "C6"]]);
  unitOf(state, skeleton).plan = { way: "up", far: 1, order: 1 };
  const { state: after, events } = hit(state, flash, "right", 2);
  assert.equal(where(after, flash), "E4");
  assert.equal(unitOf(after, skeleton).health, 2);
  assert.ok(after.smoke.includes(on("D4")));
  assert.equal(unitOf(after, skeleton).plan, null);
  assert.ok(types(events).includes("cancelled"));
  assert.throws(() => hit(state, flash, "down", 2), "somebody is where it would land");
  assert.throws(() => hit(state, flash, "right", 5), "too far");
  const { state: row, ids: [runs, ...under] } = scene([[FLASH, "A4"], [SKELETON, "B4"], [SKELETON, "C4"], [KRAZI, "D4"]]);
  const passed = hit(row, runs, "right", 4).state;
  assert.deepEqual([where(passed, runs), ...under.map(id => unitOf(passed, id).health)], ["E4", 2, 2, 2], "all he passes");
  assert.deepEqual([...passed.smoke].sort((a, b) => a - b), ["B4", "C4", "D4"].map(on));
});

test("Kai sets on fire and pushes, and hurts only who was burning", () => {
  const { state, ids: [kai, skeleton] } = scene([[KAI, "C4"], [SKELETON, "D4"]]);
  const first = hit(state, kai, "right").state;
  assert.deepEqual([where(first, skeleton), unitOf(first, skeleton).health, unitOf(first, skeleton).fire], ["E4", 3, true]);
  assert.ok(first.fire.includes(on("D4")));
  unitOf(state, skeleton).fire = true;
  assert.equal(unitOf(hit(state, kai, "right").state, skeleton).health, 1);
});

test("Zane freezes from afar, and himself; the next hit only breaks the ice", () => {
  const { state, ids: [zane, skeleton, hulk] } = scene([[ZANE, "A4"], [SKELETON, "D4"], [HULK, "D5"]], { buildings: ["A7"] });
  unitOf(state, skeleton).plan = { way: "down", far: 1, order: 1 };
  const after = hit(state, zane, "right", 3).state;
  assert.deepEqual([zane, skeleton].map(id => unitOf(after, id).frozen), [true, true]);
  assert.equal(unitOf(after, skeleton).plan, null);
  const thawed = hit(after, hulk, "up").state;
  assert.deepEqual([unitOf(thawed, skeleton).health, unitOf(thawed, skeleton).frozen, where(thawed, skeleton)], [3, false, "D3"]);

  const next = endTurn(after).state;
  assert.deepEqual([movesOf(next, zane), targetsOf(next, zane)], [[], []]);
  assert.equal(unitOf(repair(next, zane).state, zane).frozen, false, "repairing is the way out");
  assert.equal(where(next, skeleton), "D4", "and an enemy does nothing");

  const building = hit(state, zane, "down", 3).state;
  building.units.find(({ id }) => id === hulk).squares = [on("A6")];
  assert.equal(hit(building, hulk, "down").state.city, state.city, "ice keeps a building safe once");
});

test("Nya shoots both ways", () => {
  const { state, ids: [nya, right, left] } = scene([[NYA, "D4"], [SKELETON, "F4"], [SKELETON, "B4"]]);
  const after = hit(state, nya, "right").state;
  assert.deepEqual(healths(after, [right, left]), [2, 2]);
  assert.deepEqual([where(after, right), where(after, left)], ["G4", "A4"]);
});

test("Sensei Wu throws to his other side, where there has to be room", () => {
  const { state, ids: [wu, skeleton] } = scene([[WU, "D4"], [SKELETON, "E4"]], { buildings: ["D5"] });
  const after = hit(state, wu, "right").state;
  assert.deepEqual([where(after, skeleton), unitOf(after, skeleton).health], ["B4", 1], "thrown to C4, and pushed on from there");
  assert.equal(after.city, state.city, "a building beside him is not pushed");
  const { state: ring, ids: [master, , other] } = scene([[WU, "D4"], [SKELETON, "E4"], [SKELETON, "D3"]]);
  assert.equal(where(hit(ring, master, "right").state, other), "D2", "and whoever else is beside him");
  state.ground[on("C4")] = "water";
  assert.equal(unitOf(hit(state, wu, "right").state, skeleton), undefined, "into the water");
  state.mountains = [{ square: on("C4"), health: 2 }];
  assert.throws(() => hit(state, wu, "right"));
});

test("the Dwarf Cleric hits who is there or leaves a rock, and pushes the two beside it", () => {
  const { state, ids: [cleric, target, side] } = scene([[CLERIC, "A4"], [SKELETON, "D4"], [SKELETON, "D3"], [SKELETON, "E5"]]);
  const after = hit(state, cleric, "right", 3).state;
  assert.deepEqual([where(after, target), unitOf(after, target).health, where(after, side)], ["D4", 1, "D2"]);
  const empty = hit(state, cleric, "right", 4).state;
  assert.equal(unitOn(empty, on("E4")).side, "rock");
  assert.equal(where(empty, state.units[3].id), "E6");
});

// ---------- the rules of the other nine ----------

test("Thor flies: over anything, and he stays over water and holes, until he is frozen", () => {
  const { state, ids: [thor] } = scene([[THOR, "A1"], [SKELETON, "B1"]], { ...RULES, buildings: ["A2"], ground: { chasm: ["C1"], water: ["A3"] } });
  const moves = movesOf(state, thor).map(nameOf);
  assert.ok(moves.includes("C1") && moves.includes("A3") && !moves.includes("A2") && !moves.includes("B1"));
  const over = move(state, thor, on("A3")).state;
  assert.ok(targetsOf(over, thor).length > 0 || !unitOf(over, thor).down);
  const cold = scene([[ZANE, "A4"], [THOR, "D4"]], { ...RULES, ground: { chasm: ["D4"] } });
  assert.ok(unitOf(hit(cold.state, cold.ids[0], "right", 3).state, cold.ids[1]).down);
});

test("Obi-Wan's repair pushes the four around him, even when he is whole", () => {
  const { state, ids: [obiwan, skeleton] } = scene([[OBIWAN, "D4"], [SKELETON, "D5"]], RULES);
  assert.equal(where(repair(state, obiwan).state, skeleton), "D6");
});

test("Spider-Man moves through enemies, without stopping on them", () => {
  const { state, ids: [spider] } = scene([[SPIDERMAN, "A1"], [SKELETON, "B1"]], { ...RULES, buildings: ["A2", "B2"] });
  assert.deepEqual(movesOf(state, spider).map(nameOf).sort(), ["C1", "C2", "D1"]);
});

test("The Flash moves again after acting, and Kai one square, and then they are done", () => {
  for (const [kind, far, way, n] of [[FLASH, 4, "right", 2], [KAI, 1, "right", 1]]) {
    const { state, ids: [id] } = scene([[kind, "A1"], [SKELETON, "H8"]], RULES);
    const acted = hit(move(state, id, on("A2")).state, id, way, n).state;
    const moves = movesOf(acted, id);
    assert.equal(Math.max(...moves.map(square => distance(square, unitOf(acted, id).squares[0]))), far);
    const done = move(acted, id, moves[0]).state;
    assert.deepEqual([movesOf(done, id), targetsOf(done, id)], [[], []]);
  }
});

test("Zane is never held and acts in smoke, where the others cannot", () => {
  const { state, ids: [zane, hulk] } = scene([[ZANE, "A1"], [HULK, "D1"], [SKELETON, "B1"]], { ...RULES, holds: true });
  state.smoke = [on("A1"), on("D1")];
  unitOf(state, hulk).health = 1;
  assert.ok(targetsOf(state, zane).length > 0);
  assert.deepEqual([targetsOf(state, hulk).length, canRepair(state, hulk)], [0, false]);
  assert.ok(enemiesOf(endTurn(state).state).every(({ holds }) => !holds.includes(zane)));
});

test("Nya is stronger once after destroying an enemy, and it goes with whatever she does next", () => {
  const { state, ids: [nya, weak, strong] } = scene([[NYA, "A4"], [SKELETON, "D4"], [SKELETON, "A6"]], RULES);
  unitOf(state, weak).health = 1;
  const after = hit(state, nya, "right").state;
  assert.ok(unitOf(after, nya).boosted);
  Object.assign(unitOf(after, nya), { acted: false });
  const again = hit(after, nya, "down").state;
  assert.deepEqual([unitOf(again, strong).health, unitOf(again, nya).boosted], [1, false]);
  unitOf(after, nya).health = 1;
  assert.equal(unitOf(repair(after, nya).state, nya).health, 3);
});

test("Sensei Wu heals those beside him after moving, and gets up who was knocked out", () => {
  const { state, ids: [wu, hulk, captain] } = scene([[WU, "A1"], [HULK, "C2"], [CAPTAIN, "D1"]], RULES);
  Object.assign(unitOf(state, hulk), { health: 1, fire: true });
  Object.assign(unitOf(state, captain), { health: 0, down: true });
  const after = move(state, wu, on("C1")).state;
  assert.deepEqual([unitOf(after, hulk).health, unitOf(after, hulk).fire], [2, false]);
  assert.deepEqual([unitOf(after, captain).health, unitOf(after, captain).down], [1, false]);
});

test("with the Dwarf Cleric about, whoever destroys an enemy with an attack gets 1 back, but not by a bump", () => {
  const { state, ids: [captain, skeleton] } = scene([[CAPTAIN, "A4"], [SKELETON, "D4"], [CLERIC, "H8"]], { ...RULES, mountains: ["E4"] });
  unitOf(state, captain).health = 1;
  unitOf(state, skeleton).health = 2;
  assert.equal(unitOf(hit(state, captain, "right").state, captain).health, 1);
  unitOf(state, skeleton).health = 1;
  assert.equal(unitOf(hit(state, captain, "right").state, captain).health, 2);
});

// ---------- fire, smoke, acid, ice ----------

// ---------- those to unlock ----------

test("the Clone Trooper pushes the four around what he hits, and the Combat Robot the four around itself, without damage", () => {
  const { state, ids: [, hitOne, beside1] } = scene([["sw0442", "A4"], [SKELETON, "D4"], [SKELETON, "D3"]]);
  const after = hit(state, state.units[0].id, "right").state;
  assert.deepEqual([unitOf(after, hitOne).squares[0], unitOf(after, beside1).squares[0]], [on("D4"), on("D2")]);
  assert.deepEqual([hitOne, beside1].map(id => unitOf(after, id).health), [3, 3]);
  const { state: around, ids: [robot, left, right] } = scene([["sh0166", "D4"], [SKELETON, "C4"], [SKELETON, "E4"]]);
  const aims = targetsOf(around, robot);
  assert.deepEqual(aims.map(({ square }) => square), [on("D4")], "it is aimed at its own square");
  const pushed = attack(around, robot, aims[0]).state;
  assert.deepEqual([left, right].map(id => unitOf(pushed, id).squares[0]), [on("B4"), on("F4")]);
});

test("the spear goes through two and pushes the second, and the sword hits three and pushes them apart", () => {
  const { state, ids: [guard, near, far] } = scene([["lor156", "C4"], [SKELETON, "D4"], [SKELETON, "E4"]]);
  const speared = hit(state, guard, "right").state;
  assert.deepEqual([near, far].map(id => [unitOf(speared, id).health, unitOf(speared, id).squares[0]]), [[1, on("D4")], [1, on("F4")]]);
  const { state: three, ids: [pawn, ...others] } = scene([["cas513", "C4"], [SKELETON, "D3"], [SKELETON, "D4"], [SKELETON, "D5"]]);
  const cut = hit(three, pawn, "right").state;
  assert.deepEqual(others.map(id => [unitOf(cut, id).health, unitOf(cut, id).squares[0]]), [[2, on("D2")], [2, on("E4")], [2, on("D6")]]);
});

test("Gimli cannot be moved by anybody, his own blow too, until he loses his rule", () => {
  const { state, ids: [gimli, skeleton, beside1] } = scene([["dim007", "C4"], [SKELETON, "D4"], [SKELETON, "D3"]], { rules: true });
  const after = hit(state, gimli, "right").state;
  assert.deepEqual([gimli, skeleton, beside1].map(id => unitOf(after, id).squares[0]), [on("C4"), on("D4"), on("D2")]);
  assert.equal(unitOf(after, skeleton).health, 1);
  const { state: plain, ids: [other] } = scene([["dim007", "C4"], [SKELETON, "D4"]]);
  assert.equal(unitOf(hit(plain, other, "right").state, other).squares[0], on("B4"));
  const { state: thrown, ids: [wu] } = scene([["njo0996", "C4"], ["dim007", "D4"]], { rules: true });
  assert.equal(unitOf(hit(thrown, wu, "right").state, unitOn(thrown, on("D4")).id).squares[0], on("D4"));
});

test("Hawkeye sets on fire from afar, and goes further on the first turn only", () => {
  const { state, ids: [hawkeye, skeleton] } = scene([["sh0034", "A1"], [SKELETON, "H8"]], { rules: true });
  const far = now => Math.max(...movesOf(now, hawkeye).map(square => distance(on("A1"), square)));
  assert.equal(far(state), 6);
  const there = move(state, hawkeye, on("G1"));
  assert.equal(there.events[0].to, on("G1"));
  assert.equal(far(endTurn(state).state), 3);
  const shot = hit({ ...state, units: state.units.map(unit => (unit.id === skeleton ? { ...unit, squares: [on("D1")] } : unit)) }, hawkeye, "right", 3).state;
  assert.ok(unitOf(shot, skeleton).fire);
});

test("Storm's smoke stops an attack, and with her about it hurts the enemies in it", () => {
  const { state, ids: [storm, skeleton, hulk] } = scene([["colmar23", "A4"], [SKELETON, "D4"], [HULK, "D8"]], { rules: true });
  unitOf(state, skeleton).plan = { way: "down", far: 1, order: 1 };
  const smoked = hit(state, storm, "right", 3).state;
  assert.equal(unitOf(smoked, skeleton).plan, null);
  assert.equal(unitOf(endTurn(smoked).state, skeleton).health, 2);
  assert.equal(unitOf(endTurn(smoked).state, hulk).health, 3);
  unitOf(smoked, storm).down = true;
  assert.equal(unitOf(endTurn(smoked).state, skeleton).health, 3, "not once she is knocked out");
});

test("She-Hulk leaps, hits all around where she lands, and is hurt by attacks only", () => {
  const { state, ids: [hulk, skeleton, next] } = scene([["colmar17", "A4"], [SKELETON, "D4"], [SKELETON, "E4"]], { rules: true });
  const after = hit(state, hulk, "right", 2).state;
  assert.deepEqual([hulk, skeleton].map(id => unitOf(after, id).squares[0]), [on("C4"), on("D4")]);
  assert.deepEqual([hulk, skeleton, next].map(id => unitOf(after, id).health), [3, 1, 2], "1 from her and 1 from being pushed into the other");
  const { state: pushed, ids: [captain, she] } = scene([[CAPTAIN, "A4"], ["colmar17", "D4"]], { rules: true, buildings: ["E4"] });
  const bumped = hit(pushed, captain, "right");
  assert.equal(unitOf(bumped.state, she).health, 2, "the attack, and not the building");
  assert.ok(types(bumped.events).includes("armored"));
});

test("Poison Ivy covers in acid along a line, and gets 1 back each turn", () => {
  const { state, ids: [ivy, skeleton] } = scene([["sh0327", "A4"], [SKELETON, "D4"]], { rules: true });
  const after = hit(state, ivy, "right").state;
  assert.deepEqual([unitOf(after, skeleton).acid, unitOf(after, skeleton).health, unitOf(after, skeleton).squares[0]], [true, 3, on("E4")]);
  unitOf(state, ivy).health = 1;
  state.units = state.units.filter(({ id }) => id === ivy);
  assert.equal(unitOf(endTurn(state).state, ivy).health, 2);
});

test("the Scarlet Witch pulls from afar, and with her about a push into something costs an enemy 2", () => {
  const { state, ids: [witch, skeleton] } = scene([["sh0897", "A4"], [SKELETON, "D4"]], { rules: true });
  assert.equal(unitOf(hit(state, witch, "right", 3).state, skeleton).squares[0], on("C4"));
  const { state: wall, ids: [pulls, pulled, captain] } = scene([["sh0897", "A4"], [SKELETON, "D4"], [CAPTAIN, "C4"]], { rules: true });
  unitOf(wall, captain).shield = false;
  const after = hit(wall, pulls, "right", 3).state;
  assert.deepEqual([pulled, captain].map(id => unitOf(after, id).health), [1, 2], "and one of yours 1");
});

test("Doctor Strange changes places, only where he can stand, and has a new shield each turn", () => {
  const { state, ids: [strange, skeleton] } = scene([["sh0802", "C4"], [SKELETON, "D4"]], { rules: true, buildings: ["C5"], ground: { chasm: ["C3"] } });
  const after = hit(state, strange, "right");
  assert.deepEqual([strange, skeleton].map(id => unitOf(after.state, id).squares[0]), [on("D4"), on("C4")]);
  assert.deepEqual(types(after.events), ["attack", "swapped", "swapped"]);
  assert.equal(unitOf(hit(state, strange, "right", 2).state, strange).squares[0], on("E4"), "also where there is nobody");
  assert.deepEqual(targetsOf(state, strange).map(({ square }) => nameOf(square)).sort(), ["A4", "B4", "C2", "C6", "D4", "E4"].sort());
  // whoever stood on dry land is in the water now
  const { state: wet, ids: [wades, drowns] } = scene([["sh0802", "C4"], [SKELETON, "D4"]], { rules: true, water: ["C4"] });
  assert.equal(targetsOf(wet, wades).length, 0, "but not from the water");
  assert.ok(unitOf(wet, drowns));
  unitOf(state, strange).shield = false;
  state.units = state.units.filter(({ id }) => id === strange);
  assert.equal(unitOf(endTurn(state).state, strange).shield, true);
});

test("Iron Man's beam goes through everybody up to a building, and he gets up once a battle", () => {
  const { state, ids: [iron, first, second, behind] } = scene([["sh0565", "A4"], [SKELETON, "C4"], [SKELETON, "E4"], [SKELETON, "G4"]], { rules: true, buildings: ["F4"] });
  const after = hit(state, iron, "right").state;
  assert.deepEqual([first, second, behind].map(id => unitOf(after, id).health), [1, 1, 3]);
  assert.equal(after.city, state.city, "which takes nothing");
  const { state: beaten, ids: [hulk, falls] } = scene([[HULK, "C4"], ["sh0565", "D4"]], { rules: true });
  const once = hit(beaten, hulk, "right");
  assert.deepEqual([unitOf(once.state, falls).health, unitOf(once.state, falls).down, once.state.tally.down], [1, false, 0]);
  const again = structuredClone(once.state);
  Object.assign(unitOf(again, hulk), { acted: false, squares: [on("D4")] });
  assert.equal(unitOf(hit(again, hulk, "right").state, falls).down, true);
});

test("fire takes 1 before the enemies attack, whatever the armor, until it is repaired or put out by water", () => {
  const { state, ids: [hulk, skeleton] } = scene([[HULK, "D4"], [SKELETON, "D5"]], RULES);
  for (const unit of state.units) unit.fire = true;
  unitOf(state, skeleton).health = 1;
  unitOf(state, skeleton).plan = { way: "up", far: 1, order: 1 };
  const { state: after, events } = endTurn(state);
  assert.equal(unitOf(after, hulk).health, 2);
  assert.ok(!types(events).includes("attack"), "it burned before it could");
  assert.equal(unitOf(repair(state, hulk).state, hulk).fire, false);
  state.ground[on("D3")] = "water";
  assert.equal(unitOf(move(state, hulk, on("D3")).state, hulk).fire, false);
});

test("who stops on a burning square burns, and who passes does not", () => {
  const { state, ids: [hulk] } = scene([[HULK, "A1"]], { buildings: ["A2", "B2"] });
  state.fire = [on("B1")];
  assert.ok(unitOf(move(state, hulk, on("B1")).state, hulk).fire);
  assert.ok(!unitOf(move(state, hulk, on("C1")).state, hulk).fire);
});

test("a forest burns when it is hit, and who is pushed off it by the same attack does not", () => {
  const { state, ids: [hulk, skeleton] } = scene([[HULK, "C4"], [SKELETON, "D4"]], { ground: { forest: ["D4"] } });
  const after = hit(state, hulk, "right").state;
  assert.ok(after.fire.includes(on("D4")));
  assert.equal(groundOn(after, on("D4")), undefined);
  assert.ok(!unitOf(after, skeleton).fire);
  state.mountains = [{ square: on("E4"), health: 2 }];
  unitOf(state, skeleton).health = 5;
  assert.ok(unitOf(hit(state, hulk, "right").state, skeleton).fire, "it could not be pushed");
});

test("sand turns to smoke when it is hit, and smoke puts out fire", () => {
  const { state, ids: [hulk] } = scene([[HULK, "C4"]], { ground: { sand: ["D4"] } });
  const after = hit(state, hulk, "right").state;
  assert.deepEqual([after.smoke, groundOn(after, on("D4"))], [[on("D4")], undefined]);
  unitOf(state, hulk).fire = true;
  state.smoke = [on("C5")];
  assert.equal(unitOf(move(state, hulk, on("C5")).state, hulk).fire, false);
});

test("acid doubles an attack and undoes armor, but not a push, and is left behind by the dead", () => {
  const { state, ids: [captain, hulk] } = scene([[CAPTAIN, "A4"], [HULK, "D4"]], { ...RULES, mountains: ["E4"] });
  unitOf(state, hulk).acid = true;
  assert.equal(unitOf(hit(state, captain, "right").state, hulk).health, 0, "2 and 1");
  const { state: other, ids: [shooter, skeleton] } = scene([[CAPTAIN, "A4"], [SKELETON, "D4"], [HULK, "E7"]]);
  Object.assign(unitOf(other, skeleton), { acid: true, health: 2 });
  const after = hit(other, shooter, "right").state;
  assert.deepEqual(after.acid, [on("E4")], "where the push took it");
  const walked = move(after, other.units[2].id, on("E4")).state;
  assert.deepEqual([walked.acid, unitOf(walked, other.units[2].id).acid], [[], true]);
});

test("ice cracks and then breaks, and fire melts it", () => {
  const { state, ids: [captain, skeleton] } = scene([[CAPTAIN, "A4"], [SKELETON, "D4"]], { ground: { ice: ["D4"] }, mountains: ["E4"] });
  unitOf(state, skeleton).health = 9;
  const once = hit(state, captain, "right").state;
  assert.equal(groundOn(once, on("D4")), "cracked");
  unitOf(once, captain).acted = false;
  const twice = hit(once, captain, "right").state;
  assert.deepEqual([groundOn(twice, on("D4")), unitOf(twice, skeleton)], ["water", undefined]);
  const { state: warm, ids } = scene([[KAI, "C4"]], { ground: { ice: ["D4"] } });
  assert.equal(groundOn(hit(warm, ids[0], "right").state, on("D4")), "water");
});

test("a hole takes anyone, for good, even with a shield", () => {
  const { state, ids: [hulk, captain] } = scene([[HULK, "C4"], [CAPTAIN, "D4"]], { ...RULES, ground: { chasm: ["E4"] } });
  const after = hit(state, hulk, "right").state;
  assert.deepEqual([unitOf(after, captain).down, unitOf(after, captain).squares], [true, []]);
  endTurn(after);
});

test("lava is water that burns", () => {
  const { state, ids: [captain, hulk, skeleton] } = scene([[CAPTAIN, "A4"], [HULK, "D4"], [SKELETON, "A6"]], { ground: { lava: ["E4", "A7"] } });
  const after = hit(state, captain, "right").state;
  assert.deepEqual([unitOf(after, hulk).fire, targetsOf(after, hulk)], [true, []]);
  assert.equal(unitOf(hit(state, captain, "down").state, skeleton), undefined);
});

test("one that is destroyed by an attack is still pushed, into whoever is behind", () => {
  const { state, ids: [hulk, first, second] } = scene([[HULK, "C4"], [SKELETON, "D4"], [SKELETON, "E4"]]);
  unitOf(state, first).health = 1;
  const after = hit(state, hulk, "right").state;
  assert.deepEqual([unitOf(after, first), unitOf(after, second).health], [undefined, 2]);
});

// ---------- the other enemies ----------

test("Nuckal charges along a line, and drowns if there is water in it", () => {
  const { state, ids: [nuckal, hulk] } = scene([[NUCKAL, "A4"], [HULK, "D4"]]);
  unitOf(state, nuckal).plan = { way: "right", far: 1, order: 1 };
  unitOf(state, nuckal).move = 0;
  const after = endTurn(state).state;
  assert.deepEqual([where(after, nuckal), where(after, hulk), unitOf(after, hulk).health], ["C4", "E4", 2]);
  state.ground[on("B4")] = "water";
  assert.equal(unitOf(endTurn(state).state, nuckal), undefined);
});

test("Chopov leaps over anything, and Frakjaw leaves acid", () => {
  const { state, ids: [chopov] } = scene([[CHOPOV, "A1"]], { buildings: ["A2", "B1", "B2", "C1"], ground: { water: ["A3"] } });
  const there = endTurn(state).state;
  assert.ok(unitOf(there, chopov).path.length > 1);
  const { state: other, ids } = scene([[FRAKJAW, "A4"], [HULK, "D4"], [CAPTAIN, "D5"]]);
  unitOf(other, ids[0]).plan = { way: "right", far: 1, order: 1 };
  assert.deepEqual(ids.slice(1).map(id => unitOf(endTurn(other).state, id).acid), [true, true]);
});

test("Samukai holds all beside him, hits the four with a push, and does not drown", () => {
  const { state, ids: [samukai, hulk, captain] } = scene([[SAMUKAI, "D4"], [HULK, "D3"], [CAPTAIN, "E4"]], { holds: true });
  unitOf(state, samukai).move = 0;
  const now = endTurn(state).state;
  assert.deepEqual(unitOf(now, samukai).holds, [hulk, captain]);
  const after = endTurn(now).state;
  assert.deepEqual([where(after, hulk), where(after, captain), ...healths(after, [hulk, captain])], ["D2", "F4", 1, 1]);
  state.ground[on("D5")] = "water";
  assert.equal(where(hit(state, hulk, "down").state, samukai), "D5");
});

test("what Garmadon gives the others goes with him", () => {
  const led = aura => {
    const made = scene([[KRAZI, "H1"], [GARMADON, "D4"], [SKELETON, "D5"], [SKELETON, "D6"], [HULK, "C5"], [CAPTAIN, "D1"]]);
    unitOf(made.state, made.ids[1]).aura = aura;
    return made;
  };
  const health = led("health");
  const lent = endTurn(health.state).state;
  assert.equal(unitOf(lent, health.ids[0]).health, 4);
  Object.assign(unitOf(lent, health.ids[1]), { squares: [on("D4")], health: 1 });
  lent.units.filter(({ id }) => [health.ids[4], health.ids[5]].includes(id)).forEach((unit, i) => (unit.squares = [on(["C4", "A8"][i])]));
  assert.equal(unitOf(hit(lent, health.ids[4], "right").state, health.ids[0]).health, 3);

  const armor = led("armor");
  assert.equal(unitOf(hit(armor.state, armor.ids[4], "right").state, armor.ids[2]).health, 2);
  const explode = led("explode");
  unitOf(explode.state, explode.ids[2]).health = 2;
  const after = hit(explode.state, explode.ids[4], "right").state;
  // it is pushed to E5 and explodes there, away from the rest
  assert.deepEqual(healths(after, [explode.ids[1], explode.ids[3]]), [2, 3]);
  const heals = led("heal");
  unitOf(heals.state, heals.ids[0]).health = 1;
  assert.equal(unitOf(endTurn(heals.state).state, heals.ids[0]).health, 2);
});

test("the strong ones have more health and hit harder", () => {
  const { state } = scene([[HULK, "A1"]]);
  const unit = addUnit(state, `${SKELETON}+`, "enemy", on("D4"));
  assert.deepEqual([unit.health, unit.attack.effects[0].amount, unit.kind], [5, 3, SKELETON]);
  assert.equal(config.pieces[SKELETON].attack.effects[0].amount, 1);
});

// ---------- goals and what strikes by itself ----------

test("each goal is settled by what it says", () => {
  const { state } = scene([[HULK, "A1"], [SKELETON, "D4"]], { buildings: ["C5"] });
  const now = (goal, change) => {
    const other = structuredClone({ ...state, setup: null, turnStart: null });
    Object.assign(other, { goals: [goal], asset: on("C5"), ...change(other) });
    return goalsOf(other)[0].now;
  };
  const nothing = () => ({});
  const won = { result: "won" };
  assert.equal(now("asset", nothing), "open");
  assert.equal(now("asset", ({ buildings }) => ({ buildings: [{ ...buildings[0], health: 1 }] })), "failed");
  assert.equal(now("asset", () => won), "done");
  assert.equal(now("kills", ({ tally }) => ({ tally: { ...tally, kills: 7 } })), "done");
  assert.equal(now("city", ({ tally }) => ({ tally: { ...tally, lost: 3 } })), "failed");
  assert.equal(now("health", () => won), "done");
  assert.equal(now("block", () => won), "failed");
  assert.equal(now("ally", nothing), "failed");
  assert.equal(now("camp", nothing), "done");
  assert.equal(now("pod", () => ({ podLost: true })), "failed");
  assert.equal(now("pod", () => ({ ...won, pod: 3 })), "done");
});

test("the golden weapon comes down on the second turn, for a figure to take or an enemy to break", () => {
  const first = begun(4, { map: "woods" });
  assert.equal(first.pod, null);
  const { state, events } = endTurn(first);
  assert.ok(state.pod !== null && types(events).includes("pod"));
  const { state: near, ids: [hulk, captain, skeleton] } = scene([[HULK, "A1"], [CAPTAIN, "C1"], [SKELETON, "D1"]]);
  near.pod = on("A2");
  assert.ok(move(near, hulk, on("A2")).state.podTaken);
  near.pod = on("E1");
  assert.ok(hit(near, captain, "right").state.podLost);
  assert.ok(unitOf(near, skeleton));
});

test("what strikes by itself is shown first, and spares the buildings", () => {
  const { state, ids: [captain, skeleton] } = scene([[CAPTAIN, "D4"], [SKELETON, "H8"]], { ...RULES, buildings: ["B8"] });
  const strike = (kind, squares) => endTurn({ ...state, hazard: { kind, squares: squares.map(on) } }).state;
  assert.ok(unitOf(strike("lightning", ["D4"]), captain).down, "no shield helps");
  assert.equal(unitOf(strike("tide", ["H8"]), skeleton), undefined);
  assert.equal(groundOn(strike("collapse", ["H8"]), on("H8")), "chasm");
  const cold = strike("snow", ["B8", "H8"]);
  assert.deepEqual([cold.buildings[0].frozen, unitOf(cold, skeleton).frozen], [true, true]);
  for (const map of Object.keys(config.maps)) {
    const { hazard, buildings } = begun(5, { map });
    assert.equal(!!hazard, !!config.maps[map].hazard);
    if (hazard && hazard.kind !== "snow") assert.ok(buildings.every(({ square }) => !hazard.squares.includes(square)));
  }
});

test("a figure can be changed for another before the battle, not for one that is there", () => {
  const start = createBattle(config, 7);
  const { state, id } = swap(start, start.units[1].id, THOR);
  assert.deepEqual([state.units[1].kind, state.units[1].id, state.units[1].squares], [THOR, id, start.units[1].squares]);
  assert.equal(state.units.length, start.units.length);
  assert.throws(() => swap(start, start.units[1].id, HULK));
  assert.throws(() => swap(begin(start).state, start.units[1].id, THOR));
});

// ---------- moving and taking back ----------

test("a figure walks through its own side, but not through enemies, buildings or the knocked out; it can wade", () => {
  // a corridor along the top row
  const blocked = (kind, down, about) => {
    const { state, ids: [hulk] } = scene([[HULK, "A1"], ...(kind ? [[kind, "B1"]] : [])], { ...about, buildings: ["A2", "B2", "C2", ...(about?.buildings ?? [])] });
    if (down) state.units[1].down = true;
    return movesOf(state, hulk).map(nameOf).sort();
  };
  assert.deepEqual(blocked(null), ["B1", "C1", "D1"]);
  assert.deepEqual(blocked(LEGOLAS), ["C1", "D1"]);
  assert.deepEqual(blocked(LEGOLAS, true), []);
  assert.deepEqual(blocked(SKELETON), []);
  assert.deepEqual(blocked(null, false, { water: ["B1"] }), ["B1", "C1", "D1"]);
  assert.deepEqual(blocked(null, false, { ground: { chasm: ["B1"] } }), []);
  assert.deepEqual(blocked(null, false, { buildings: ["B1"] }), []);
});

test("one move and one action a turn, and the action ends it", () => {
  const { state, ids: [hulk] } = scene([[HULK, "D4"], [SKELETON, "A1"]]);
  const moved = move(state, hulk, on("D6")).state;
  assert.deepEqual(movesOf(moved, hulk), []);
  assert.throws(() => move(moved, hulk, on("D5")));
  const acted = hit(moved, hulk, "up").state;
  assert.deepEqual(targetsOf(acted, hulk), []);
  assert.throws(() => hit(acted, hulk, "up"));
  assert.deepEqual(movesOf(hit(state, hulk, "up").state, hulk), []);
});

test("repairing gives 1 back, never more than it had", () => {
  const { state, ids: [hulk] } = scene([[HULK, "D4"]]);
  assert.throws(() => repair(state, hulk));
  unitOf(state, hulk).health = 1;
  const after = repair(state, hulk).state;
  assert.equal(unitOf(after, hulk).health, 2);
  assert.ok(!canRepair(after, hulk));
});

test("moves can be taken back one by one, until somebody acts", () => {
  const { state, ids: [hulk, captain] } = scene([[HULK, "D4"], [CAPTAIN, "A6"]]);
  const moved = move(state, hulk, on("D6")).state;
  const both = move(moved, captain, on("A7")).state;
  assert.deepEqual(undo(both).state, moved);
  assert.deepEqual(undo(undo(both).state).state.units, state.units);
  assert.ok(!canUndo(hit(both, hulk, "up").state));
  // and after that, the ones that come later
  const later = move(hit(moved, hulk, "up").state, captain, on("A7")).state;
  assert.equal(unitOf(undo(later).state, captain).squares[0], on("A6"));
  assert.ok(!canUndo(undo(later).state));
});

test("a whole turn can be taken back, once a battle", () => {
  const start = begun(7);
  assert.ok(!canUndoTurn(start), "nothing to take back");
  const id = start.units[0].id;
  const play = state => move(state, id, movesOf(state, id)[0]).state;
  const back = undoTurn(play(start)).state;
  assert.deepEqual({ ...back, turnsUndone: 0, turnStart: null }, { ...start, turnStart: null });
  assert.ok(!canUndoTurn(play(back)));
  assert.ok(!canUndoTurn(play(endTurn(play(back)).state)), "nor in a later turn");
});

test("with undoAll every step can be taken back, the last first, and done again", () => {
  const { state, ids: [captain, hulk, skeleton] } = scene([[CAPTAIN, "A4"], [HULK, "D6"], [SKELETON, "D4"]], { undoAll: true });
  unitOf(state, hulk).health = 1;
  assert.ok(!canUndo(state));
  const moved = move(state, captain, on("B4")).state;
  const shot = hit(moved, captain, "right").state;
  const repaired = repair(shot, hulk).state;
  assert.equal(unitOf(repaired, skeleton).squares[0], on("E4"));

  const said = [];
  let now = repaired;
  for (const was of [shot, moved, state]) {
    const back = undo(now);
    assert.deepEqual(back.state, was);
    said.push(describe(back.events[0]));
    now = back.state;
  }
  assert.deepEqual(said, ["The action of Hulk is taken back", "The action of Captain America is taken back", "The move of Captain America is taken back"]);
  assert.throws(() => undo(now));
  assert.deepEqual(hit(move(now, captain, on("B4")).state, captain, "right").state, shot);
});

test("with undoAll a turn can be taken back as often as you like, but not once it has ended", () => {
  const start = begun(7, { undoAll: true });
  const id = start.units[0].id;
  let now = start;
  for (let i = 0; i < 3; i++) {
    now = undoTurn(hit(move(now, id, movesOf(now, id)[0]).state, id, "up").state).state;
    assert.deepEqual({ ...now, turnStart: null }, { ...start, turnStart: null });
  }
  const ended = endTurn(move(now, id, movesOf(now, id)[0]).state).state;
  assert.ok(!canUndo(ended) && !canUndoTurn(ended));
});

test("with undoAll the blow that lost the battle can be taken back, but not the enemies'", () => {
  const { state, ids: [hulk] } = scene([[HULK, "C4"], [SKELETON, "D6"]], { buildings: ["C5"], city: 2, undoAll: true });
  const lost = hit(state, hulk, "down").state;
  assert.equal(lost.result, "lost");
  assert.equal(undo(lost).state.result, null);
  unitOf(state, state.units[1].id).plan = { way: "up", far: 1, order: 1 };
  state.buildings = [{ square: on("D5"), health: 2 }];
  state.city = 1;
  const fallen = endTurn(move(state, hulk, on("B4")).state).state;
  assert.equal(fallen.result, "lost");
  assert.ok(!canUndo(fallen) && !canUndoTurn(fallen));
});

test("every switch has a name and changes only options there are", () => {
  for (const [key, { name, on: kept, options }] of Object.entries(config.switches)) {
    assert.ok(name, key);
    assert.equal(typeof kept, "boolean", key);
    assert.ok(Object.keys(options).every(option => option in config.options), key);
  }
});

test("nothing you do changes the state you did it to", () => {
  const start = begun(3);
  const before = structuredClone(start);
  const id = start.units[0].id;
  move(start, id, movesOf(start, id)[0]);
  preview(start, id, targetsOf(start, id)[0]);
  endTurn(start);
  assert.deepEqual(start, before);
});

// ---------- before the first turn ----------

test("your figures can be put on any free square of the zone, and nothing else can be done until the battle begins", () => {
  const start = createBattle(config, 7, CORE);
  const [hulk, captain] = start.units;
  assert.ok(enemiesOf(start).length === config.enemies.few.start.length && enemiesOf(start).every(({ plan }) => !plan));
  assert.ok(startsOf(start).every(square => !unitOn(start, square)));
  for (const [id, square] of [[hulk.id, captain.squares[0]], [hulk.id, on("A8")], [enemiesOf(start)[0].id, startsOf(start)[0]]]) {
    assert.throws(() => place(start, id, square), nameOf(square));
  }
  assert.deepEqual([movesOf(start, hulk.id), targetsOf(start, hulk.id)], [[], []]);
  assert.throws(() => endTurn(start));

  const to = startsOf(start)[0];
  const placed = place(start, hulk.id, to).state;
  assert.equal(unitOf(placed, hulk.id).squares[0], to);
  assert.ok(startsOf(placed).includes(hulk.squares[0]), "where it was is free again");
  const first = begin(placed);
  assert.deepEqual(types(first.events), ["turn", ...config.enemies.few.start.map(() => "planned")]);
  assert.ok(movesOf(first.state, hulk.id).length > 0);
  assert.deepEqual(startsOf(first.state), []);
  assert.throws(() => place(first.state, hulk.id, hulk.squares[0]));
  assert.throws(() => begin(first.state));
});

test("in the first map no enemy starts or comes up beside a building", () => {
  const { grounds, buildings } = createBattle(config, 1);
  assert.ok(grounds.every(ground => buildings.every(({ square }) => distance(ground, square) > 1)));
});

// ---------- the enemies and the turn ----------

test("an attack goes along with an enemy that is pushed", () => {
  const { state, ids: [captain, skeleton, hulk] } = scene([[CAPTAIN, "A4"], [SKELETON, "D4"], [HULK, "D5"]], { buildings: ["E5"] });
  unitOf(state, skeleton).plan = { way: "down", far: 1, order: 1 };
  const after = endTurn(hit(state, captain, "right").state);
  assert.equal(unitOf(after.state, hulk).health, 3);
  assert.equal(after.state.city, state.city - 1);
});

test("the enemies attack in their order, and one finished off by another does not", () => {
  const { state, ids: [first, second] } = scene([[SKELETON, "D4"], [SKELETON, "E4"]], { buildings: ["F4"] });
  Object.assign(unitOf(state, first), { plan: { way: "right", far: 1, order: 1 } });
  Object.assign(unitOf(state, second), { health: 1, plan: { way: "right", far: 1, order: 2 } });
  assert.equal(endTurn(state).state.city, state.city);
  unitOf(state, first).plan.order = 3;
  assert.equal(endTurn(state).state.city, state.city - 1);
});

test("standing on a mark stops who was coming and costs 1, and the next turn it tries again", () => {
  const { state, ids: [hulk] } = scene([[HULK, "D4"]]);
  state.marks = [on("D4"), on("A1")];
  const after = endTurn(state);
  assert.equal(unitOf(after.state, hulk).health, 2);
  assert.deepEqual(types(after.events), ["stopped", "hurt", "arrived", "turn", "planned"]);
  assert.equal(enemiesOf(after.state).length, 1);
  assert.deepEqual(after.state.marks, [on("D4")]);
  const away = move(after.state, hulk, movesOf(after.state, hulk).at(-1)).state;
  assert.equal(endTurn(away).events.filter(({ type }) => type === "arrived").length, 1);
});

test("an enemy goes for what it can hit, keeps off its own side, and comes closer when it reaches nothing", () => {
  const near = scene([[SKELETON, "D1"]], { buildings: ["D5"] });
  const [enemy] = endTurn(near.state).state.units;
  assert.equal(landing(near.state, enemy, enemy.plan).square, on("D5"));

  const far = scene([[SKELETON, "D1"]], { buildings: ["D8"] });
  const [walker] = endTurn(far.state).state.units;
  assert.equal(walker.plan, null);
  assert.equal(walker.squares[0], on("D4"));

  // it could hit the building from the edge too
  const edge = scene([[SKELETON, "C3"]], { buildings: ["B2"] });
  for (let seed = 1; seed <= 20; seed++) {
    const [there] = endTurn({ ...edge.state, rng: seed }).state.units;
    assert.ok(["C2", "B3"].includes(nameOf(there.squares[0])), "not from A2 or B1, on the edge");
  }

  // the only thing it could hit is the other skeleton, which is in front of the building
  const { state, ids: [krazi, skeleton] } = scene([[KRAZI, "A1"], [SKELETON, "C1"]], { buildings: ["D1"] });
  for (const id of [krazi, skeleton]) unitOf(state, id).move = 0;
  const after = endTurn(state).state;
  assert.equal(unitOf(after, krazi).plan, null);
  assert.equal(unitOf(after, skeleton).plan.way, "right");
});

test("an enemy stays where it is when moving gets it nothing better, and otherwise says why it moves", () => {
  // it can hit either building from many places, and already hits one
  const { state } = scene([[SKELETON, "D4"]], { buildings: ["D5", "F4"] });
  const said = (from, seed, options = {}) => {
    const { state: after, events } = endTurn({ ...from, rng: seed, options: { ...from.options, ...options } });
    return { after, event: events.find(({ type }) => type === "planned") };
  };
  const seeds = Array.from({ length: 20 }, (_, i) => i + 1);
  for (const seed of seeds) {
    const { after, event } = said(state, seed);
    assert.equal(after.units[0].squares[0], on("D4"));
    assert.equal(describe(event), "1: Skeleton stays at D4 to attack the building at D5");
  }
  assert.ok(seeds.some(seed => said(state, seed, { stayPut: false }).after.units[0].squares[0] !== on("D4")), "without the option");

  const edge = scene([[SKELETON, "A4"]], { buildings: ["A5", "C4"] }).state;
  const { after, event } = said(edge, 1);
  assert.match(describe(event), /^1: Skeleton moves from A4 to .. \(away from the edge\) to attack the building at C4$/);
  const { path } = after.units[0];
  assert.deepEqual([path[0], path.at(-1)], [on("A4"), after.units[0].squares[0]]);
  assert.ok(path.slice(1).every((square, i) => distance(square, path[i]) === 1), "one square at a time");

  const far = scene([[SKELETON, "D2"]], { buildings: ["D8"] }).state;
  assert.equal(describe(said(far, 1).event), "Skeleton moves from D2 to D5 with nothing in reach");
});

test("an enemy leaves a mark, even for the edge and with something to hit from it", () => {
  const { state, ids: [captain, skeleton] } = scene([[CAPTAIN, "H8"], [SKELETON, "B2"]], { buildings: ["B3", "C2"] });
  state.marks = [on("B2")];
  unitOf(state, skeleton).move = 1;
  const after = endTurn(state).state;
  assert.deepEqual(after.marks.includes(on("B2")), true, "the one that was stopped");
  assert.ok(["A2", "B1"].includes(nameOf(unitOf(after, skeleton).squares[0])));
  assert.equal(unitOf(after, captain).health, 3);
});

test("the city falls when its health is gone, at once, and nothing more can be done", () => {
  const { state, ids: [hulk] } = scene([[HULK, "C4"]], { buildings: ["C5"], city: 2 });
  const lost = hit(state, hulk, "down").state;
  assert.equal(lost.result, "lost");
  assert.throws(() => endTurn(lost));
  assert.ok(!canUndoTurn(lost));
});

// A whole battle, played by scripts/lib/tacticsPlayer.js
const playBattle = (seed, { idle, core = true, ...others } = {}) =>
  playOne(createBattle(config, seed, core ? { ...CORE, ...others } : others), { idle, onStep: checkBoard });

// What has to be true at any moment
function checkBoard(state) {
  const taken = [...state.units.flatMap(({ squares }) => squares), ...[...state.buildings, ...state.mountains].map(({ square }) => square)];
  assert.equal(new Set(taken).size, taken.length, "two on one square");
  assert.ok(enemiesOf(state).every(({ squares, health, flies, boss }) => health > 0 && (flies || boss || !squares.some(square => isWater(state, square)))));
  assert.ok(enemiesOf(state).length <= state.options.most);
  assert.ok(state.marks.length <= state.options.perTurn);
  assert.ok(state.city >= 0 && state.city <= state.options.city);
  assert.ok(enemiesOf(state).every(({ holds, squares }) => holds.every(id => distance(squares[0], unitOf(state, id).squares[0]) === 1)), "held from afar");
}

test("whole battles are played to the end: doing nothing mostly loses, playing mostly wins", () => {
  const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);
  const won = options => SEEDS.map(seed => playBattle(seed, options)).filter(({ state, events }) => {
    assert.ok(state.turn <= state.options.turns);
    assert.equal(state.result === "won", state.city > 0);
    // every event has its words
    assert.ok(events.every(event => !/undefined|null/.test(describe(event))));
    return state.result === "won";
  }).length;
  const [idle, played] = [won({ idle: true }), won()];
  assert.ok(idle < SEEDS.length / 2, `${idle} won doing nothing`);
  assert.ok(played > SEEDS.length / 2, `${played} won playing`);
});

test("every map is played to the end, with every figure and every switch", () => {
  const all = config.figures;
  for (const [i, map] of Object.keys(config.maps).entries()) {
    for (let seed = 1; seed <= Math.ceil(all.length / 3); seed++) {
      // so that everybody comes up in each map
      const team = [0, 1, 2].map(n => all[((seed - 1) * 3 + n + i) % all.length]);
      const switched = Object.values(config.switches)[(seed + i) % Object.keys(config.switches).length].options;
      for (const options of [{}, switched]) {
        const { state, events } = playBattle(seed, { core: false, map, team, ...options });
        assert.ok(state.result);
        assert.ok(goalsOf(state).every(({ text, now }) => text && now !== "open"), map);
        for (const event of events) assert.doesNotMatch(describe(event), /undefined|null|NaN/, event.type);
      }
    }
  }
});

test("the same seed is the same battle", () => {
  assert.deepEqual(playBattle(5), playBattle(5));
  assert.notDeepEqual(playBattle(5).events, playBattle(6).events);
});

test("a map with a mistake in it says what is wrong", () => {
  const { lines } = config.maps.village;
  const wrong = changed => () => createBattle({ ...config, maps: { village: { lines: changed } } }, 1);
  assert.throws(wrong(lines.slice(1)), /eight lines/);
  assert.throws(wrong(lines.map(line => line.replace("~", "?"))), /"\?"/);
  assert.throws(wrong(lines.map(line => line.replace("2", "."))), /no 2/);
  assert.throws(() => createBattle(config, 1, { map: "nowhere" }), /No such map/);
});
