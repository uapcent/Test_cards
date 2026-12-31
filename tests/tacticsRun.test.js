import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { load } from "js-yaml";
import { LIKES, playBattle, playRun } from "../scripts/lib/tacticsPlayer.js";
import { figuresOf } from "../src/game/tactics/board.js";
import { goalsOf } from "../src/game/tactics/goals.js";
import { begin, createBattle, endTurn, move, movesOf, restored, saved, swap } from "../src/game/tactics/rules.js";
import { NEW, buy, collect, isOpen, keep, keepable, lockedIn, openIn, priceOf, tierIn } from "../src/game/tactics/collection.js";
import { battleAt, battleOf, canGoOn, chooseTeam, createRun, enter, finish, isBoss, isOver, levelOf, optionsOf, rewardsOf, take } from "../src/game/tactics/run.js";

const config = load(fs.readFileSync(path.join(import.meta.dirname, "../data/tactics.yaml"), "utf8"));
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
const [HULK, CAPTAIN, LEGOLAS, THOR] = ["sh0013", "sh0177", "dim008", "sh0734"];
const rarity = load(fs.readFileSync(path.join(import.meta.dirname, "../data/rarity.yaml"), "utf8"));
const SIX = config.figures.slice(0, config.run.team);

// A run that is at its first battle, and that battle as it ended: `change` gets the state, and is given what to put over it
const atBattle = (seed = 1) => enter(chooseTeam(config, createRun(config, seed), SIX), 0);
function ended(run, change = () => ({})) {
  const battle = structuredClone({ ...battleOf(config, run), setup: null });
  return { ...battle, placing: false, result: "won", ...change(battle) };
}
const unitOf = ({ units }, kind) => units.find(unit => unit.kind === kind);

// ---------- the map ----------

test("a run has the steps of the file and the boss at the end, and no map comes up twice", () => {
  for (const seed of SEEDS) {
    const { map } = createRun(config, seed);
    assert.deepEqual(map.map(step => step.length), [...config.run.steps.map(({ battles }) => battles), 1]);
    const names = map.flat().map(battle => battle.map);
    assert.equal(new Set(names).size, names.length);
    assert.equal(names.at(-1), config.run.boss);
    config.run.steps.forEach(({ from }, i) => assert.ok(!from || map[i].every(battle => from.includes(battle.map))));
  }
  assert.deepEqual(createRun(config, 3), createRun(config, 3));
  assert.ok(new Set(SEEDS.map(seed => JSON.stringify(createRun(config, seed).map.flat().map(({ map }) => map)))).size > SEEDS.length / 3, "they are not all the same");
});

test("what the file says of a run is there: maps, switches, options and a better weapon for everybody", () => {
  const { run } = config;
  for (const map of [...run.maps, run.boss, ...run.steps.flatMap(({ from = [] }) => from)]) assert.ok(config.maps[map], map);
  for (const key of run.switches) assert.ok(config.switches[key], key);
  for (const { options = {} } of run.steps) assert.ok(Object.keys(options).every(option => option in config.options));
  for (const [name, { goals }] of Object.entries(config.maps)) assert.equal(goals.length, 2, `${name} has a mission and a bonus`);
  assert.equal(config.maps[run.boss].goals[0], "boss");
  assert.ok(run.pick <= run.team && run.team <= run.most && run.most <= config.figures.length);
  for (const kind of config.figures) {
    const { attack, better } = config.pieces[kind];
    assert.ok(better.about && better.effects.length > 0, kind);
    assert.notDeepEqual(better.effects, attack.effects, kind);
  }
});

test("a mistake in the run says what is wrong", () => {
  const wrong = changed => ({ ...config, run: { ...config.run, ...changed } });
  assert.throws(() => createRun(wrong({ maps: ["village"] }), 1), /too few maps/);
  assert.throws(() => optionsOf(wrong({ switches: ["nothing"] }), { map: "village" }), /No such switch/);
});

// ---------- the team and the battle ----------

test("the team is so many different figures", () => {
  const run = createRun(config, 1);
  for (const kinds of [SIX.slice(1), [...SIX, config.figures.at(-1)], [...SIX.slice(1), SIX[1]], [...SIX.slice(1), "gen047"]]) assert.throws(() => chooseTeam(config, run, kinds));
  const chosen = chooseTeam(config, run, SIX);
  assert.deepEqual(chosen.team.map(({ kind }) => kind), SIX);
  assert.throws(() => chooseTeam(config, chosen, SIX), "only once");
});

test("a battle is played with the health of the city, the switches of the run and only your team", () => {
  const run = { ...atBattle(), city: 4 };
  const battle = battleOf(config, run);
  assert.equal(battle.city, 4);
  assert.equal(battle.options.undoAll, true);
  assert.equal(battle.options.map, battleAt(run).map);
  assert.deepEqual(figuresOf(battle).map(({ kind }) => kind), SIX.slice(0, config.run.pick));
  const [first] = figuresOf(battle);
  assert.equal(unitOf(swap(battle, first.id, SIX[4]).state, SIX[4]).side, "figure");
  assert.throws(() => swap(battle, first.id, config.figures.find(kind => !SIX.includes(kind))), "somebody who is not in the team");
  // those who went last go first the next time
  assert.deepEqual(figuresOf(battleOf(config, { ...run, last: [SIX[5], SIX[3]] })).map(({ kind }) => kind), [SIX[5], SIX[3], SIX[0]]);
});

test("a figure fights as what it has become: without its rule, with a better weapon and with its levels", () => {
  const run = atBattle();
  const [first, second] = config.run.levels;
  const members = { [HULK]: { plain: true }, [CAPTAIN]: { better: true }, [LEGOLAS]: { kills: second.kills } };
  const battle = battleOf(config, { ...run, team: run.team.map(member => ({ ...member, ...members[member.kind] })) });
  assert.equal(unitOf(battle, HULK).rule, null);
  assert.deepEqual(unitOf(battle, CAPTAIN).attack.effects, config.pieces[CAPTAIN].better.effects);
  assert.equal(unitOf(battle, CAPTAIN).attack.name, config.pieces[CAPTAIN].attack.name);
  assert.equal(unitOf(battle, CAPTAIN).shield, true);
  const legolas = unitOf(battle, LEGOLAS);
  assert.deepEqual([legolas.health, legolas.most, legolas.move], [config.pieces[LEGOLAS].health + first.health, legolas.health, config.pieces[LEGOLAS].move + second.move]);
  assert.deepEqual(levelOf(config, { kills: 0 }), { level: 0, health: 0, move: 0, next: first.kills });
  assert.equal(levelOf(config, { kills: 99 }).next, null);
});

// ---------- how a battle ends ----------

test("the city goes on with what it has left, and a mission that failed costs it, but never the last", () => {
  const run = atBattle(SEEDS.find(seed => createRun(config, seed).map[0][0].map === "village"));
  const after = (city, lost, kills = 0) => finish(config, run, ended(run, ({ tally }) => ({ city, tally: { ...tally, lost, kills } })));
  assert.equal(after(5, 2).city, 5);
  assert.equal(after(4, 3).city, 4 - config.run.failed);
  assert.equal(after(1, 6).city, 1);
  assert.equal(after(5, 2, 7).city, 5 + config.run.prize, "the bonus gives some back");
  assert.equal(after(config.run.city, 0, 7).city, config.run.city, "never more than it can have");
  assert.equal(after(5, 2, 7).studs - after(5, 2).studs, config.run.studs.bonus);
});

test("a city that falls ends the run, and so does a boss that gets away", () => {
  const run = atBattle();
  const lost = finish(config, run, ended(run, () => ({ city: 0, result: "lost" })));
  assert.deepEqual([lost.phase, lost.city, isOver(lost)], ["lost", 0, true]);
  assert.deepEqual(rewardsOf(config, lost), []);

  const last = { ...run, at: run.map.length - 1, way: run.map.map(() => 0) };
  assert.ok(isBoss(last));
  assert.equal(finish(config, last, ended(last)).phase, "lost");
  const won = finish(config, last, ended(last, ({ units }) => ({ units: units.filter(({ boss }) => !boss) })));
  assert.equal(won.phase, "won");
  assert.ok(won.studs >= config.run.studs.battle + config.run.studs.boss);
});

test("whoever is left knocked out loses its rule for good, and who destroys enemies gains levels", () => {
  const run = atBattle();
  const { kills } = config.run.levels[0];
  const battle = ended(run, ({ units }) => ({ units: units.map(unit => (unit.kind === HULK ? { ...unit, down: true, health: 0 } : unit.kind === CAPTAIN ? { ...unit, kills } : unit)) }));
  const next = finish(config, run, battle);
  const memberOf = kind => next.team.find(member => member.kind === kind);
  assert.deepEqual([memberOf(HULK).plain, memberOf(CAPTAIN).plain, memberOf(CAPTAIN).kills], [true, false, kills]);
  assert.deepEqual([next.battles[0].lost, next.battles[0].grew], [[HULK], [CAPTAIN]]);
  assert.equal(memberOf(THOR).plain, false, "who was not there");
});

test("what a figure destroys is counted for it, also by a push, and not what others do", () => {
  const { state, events } = playBattle(createBattle(config, 3, { map: "village" }));
  const destroyed = events.filter(({ type, unit }) => ["killed", "drowned", "fell"].includes(type) && unit.side === "enemy").length;
  const counted = figuresOf(state).reduce((sum, { kills }) => sum + kills, 0);
  assert.ok(counted > 0 && counted <= destroyed, `${counted} of ${destroyed}`);
});

// ---------- the reward ----------

test("after a battle you take one thing: a figure, a better weapon or health for the city", () => {
  const run = atBattle();
  const next = finish(config, run, ended(run, () => ({ city: 3 })));
  assert.equal(next.phase, "reward");
  assert.equal(next.recruits.length, config.run.recruits);
  assert.ok(next.recruits.every(kind => !SIX.includes(kind)));
  const joined = take(config, next, { recruit: next.recruits[0] });
  assert.deepEqual([joined.team.at(-1).kind, joined.phase, joined.at, joined.recruits], [next.recruits[0], "map", 1, []]);
  assert.ok(take(config, next, { better: HULK }).team.find(({ kind }) => kind === HULK).better);
  assert.equal(take(config, next, { mend: config.run.mend }).city, next.city + config.run.mend);
  for (const wrong of [{}, { recruit: HULK }, { better: next.recruits[0] }, { mend: 5 }]) assert.throws(() => take(config, next, wrong), JSON.stringify(wrong));
  assert.throws(() => take(config, joined, { better: HULK }), "only one");
});

test("nobody joins a full team, no weapon gets better twice, and a whole city is not mended", () => {
  const run = atBattle();
  const full = { ...run, team: config.figures.slice(0, config.run.most).map(kind => ({ kind, kills: 0, plain: false, better: kind === HULK })) };
  const next = finish(config, full, ended(full, () => ({ city: config.run.city, tally: { kills: 0, stopped: 0, lost: 0, down: 0 } })));
  const rewards = rewardsOf(config, { ...next, city: config.run.city });
  assert.ok(rewards.every(({ better }) => better && better !== HULK));
  assert.equal(rewards.length, config.run.most - 1);
});

// ---------- the collection ----------

const LOCKED = lockedIn(config, NEW);
const OPEN = openIn(config, NEW);

test("every figure has a rarity with a price, and only the common ones have no rule", () => {
  assert.ok(OPEN.length >= config.run.team && LOCKED.length > 0);
  assert.deepEqual([...config.collection.open].sort(), [...OPEN].sort(), "all of them are figures");
  const { common, rare, epic, legendary } = config.collection.prices;
  assert.ok(0 < common && common < rare && rare < epic && epic < legendary);
  for (const kind of config.figures) {
    assert.ok(priceOf(config, rarity, kind) > 0, kind);
    assert.equal(tierIn(rarity, kind) === "common", !config.pieces[kind].rule, `${kind}: a common one has no rule, and the others do`);
  }
  assert.throws(() => priceOf(config, rarity, "nobody"), /no price for nobody/);
});

test("a run sets out with those of the collection, and one who is not in it can join after each battle", () => {
  const run = createRun(config, 1);
  assert.throws(() => chooseTeam(config, run, [...OPEN.slice(1, config.run.team), LOCKED[0]], OPEN));
  for (const seed of SEEDS.slice(0, 20)) {
    const there = enter(chooseTeam(config, createRun(config, seed), SIX, OPEN), 0);
    const { recruits } = finish(config, there, ended(there));
    assert.ok(recruits.some(kind => LOCKED.includes(kind)));
    assert.equal(new Set(recruits).size, config.run.recruits);
  }
  // one that was saved before there was a collection
  const { open, ...old } = atBattle();
  assert.ok(open && finish(config, old, ended(old)).recruits.length === config.run.recruits);
});

test("studs are yours however the run went, and buy a figure once", () => {
  const [cheap] = [...LOCKED].sort((a, b) => priceOf(config, rarity, a) - priceOf(config, rarity, b));
  const price = priceOf(config, rarity, cheap);
  const poor = collect(NEW, { phase: "lost", studs: price - 1 });
  assert.deepEqual(poor, { studs: price - 1, figures: [], runs: 1, won: 0 });
  assert.throws(() => buy(config, rarity, poor, cheap));
  const rich = collect(poor, { phase: "won", studs: price });
  assert.deepEqual([rich.runs, rich.won], [2, 1]);
  const after = buy(config, rarity, rich, cheap);
  assert.deepEqual([after.studs, isOpen(config, after, cheap), isOpen(config, rich, cheap)], [price - 1, true, false]);
  assert.throws(() => buy(config, rarity, { ...after, studs: 9999 }, cheap), "it is yours already");
  assert.throws(() => buy(config, rarity, { ...after, studs: 9999 }, OPEN[0]));
});

test("of a run that is won one who joined on the way can be kept, if they are not yours yet", () => {
  const team = [...SIX, LOCKED[0], LOCKED[1], OPEN.at(-1)].map(kind => ({ kind }));
  const run = { phase: "won", team, kept: null };
  assert.deepEqual(keepable(config, NEW, run), [LOCKED[0], LOCKED[1]]);
  assert.deepEqual(keepable(config, NEW, { ...run, phase: "lost" }), []);
  assert.throws(() => keep(config, NEW, run, OPEN.at(-1)));
  const kept = keep(config, NEW, run, LOCKED[1]);
  assert.ok(isOpen(config, kept.collection, LOCKED[1]));
  assert.deepEqual(keepable(config, kept.collection, kept.run), [], "only one");
});

test("whoever has no rule loses nothing by being knocked out", () => {
  const plain = config.figures.find(kind => !config.pieces[kind].rule);
  const run = enter(chooseTeam(config, createRun(config, 1), [plain, ...SIX.slice(1)]), 0);
  const next = finish(config, run, ended(run, ({ units }) => ({ units: units.map(unit => (unit.kind === plain ? { ...unit, down: true } : unit)) })));
  assert.deepEqual([next.team[0].plain, next.battles[0].lost], [false, []]);
});

// ---------- writing it down ----------

test("a run and a battle go on as they were after being written down", () => {
  const run = JSON.parse(JSON.stringify(atBattle()));
  assert.deepEqual(run, atBattle());
  const start = battleOf(config, run);
  const { state } = begin(start);
  const [figure] = figuresOf(state);
  const moved = move(state, figure.id, movesOf(state, figure.id)[0]).state;
  // in the middle of a turn it goes back to where that turn began
  const text = JSON.stringify(saved(moved));
  assert.ok(text.length < 30000, `${text.length} characters`);
  const back = restored(config, JSON.parse(text));
  assert.deepEqual(endTurn(back), endTurn(state));
  assert.deepEqual(begin(restored(config, JSON.parse(JSON.stringify(saved(start))))).state, state);
  // one that is over stays over
  const { state: over } = playBattle(start);
  assert.deepEqual([saved(over).result, saved(over).city], [over.result, over.city]);
});

test("a run that was saved by another version, or about something that is gone, is not gone on with", () => {
  const run = atBattle();
  assert.ok(canGoOn(config, run));
  assert.ok(!canGoOn(config, null));
  assert.ok(!canGoOn(config, { ...run, version: 0 }));
  assert.ok(!canGoOn({ ...config, maps: {} }, run));
  assert.ok(!canGoOn({ ...config, figures: [] }, run));
});

// ---------- whole runs ----------

test("whole runs can be won and lost, and everything in them adds up", () => {
  const runs = Object.keys(LIKES).flatMap(likes => SEEDS.slice(0, 12).map(seed => playRun(config, seed, { likes, careful: false })));
  const phases = new Set(runs.map(({ phase }) => phase));
  assert.ok(phases.has("lost"));
  for (const run of runs) {
    assert.ok(run.battles.length >= 1 && run.battles.length <= run.map.length);
    assert.equal(run.battles.length, run.way.length);
    assert.ok(run.battles.slice(0, -1).every(({ won }) => won));
    assert.equal(run.phase === "won", run.battles.length === run.map.length && run.battles.at(-1).won);
    assert.ok(run.team.length <= config.run.most && new Set(run.team.map(({ kind }) => kind)).size === run.team.length);
    for (const { city: [before, after] } of run.battles) assert.ok(before > 0 && after >= 0 && after <= config.run.city);
    run.battles.slice(1).forEach(({ city }, i) => assert.ok(city[0] >= run.battles[i].city[1]));
  }
  assert.deepEqual(playRun(config, 5, { careful: false }), playRun(config, 5, { careful: false }));
  // one is enough, and they are tried until there is one
  assert.ok(SEEDS.some(seed => playRun(config, seed, { likes: "city" }).phase === "won"));
});

test("every goal of a run is settled when its battle is over", () => {
  for (const map of Object.keys(config.maps)) {
    const { state } = playBattle(createBattle(config, 2, optionsOf(config, { map })), { goals: true });
    assert.ok(goalsOf(state).every(({ now }) => now !== "open"), map);
  }
});
