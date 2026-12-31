// Plays whole runs of the tactics game by itself, to see how hard they are, where they are lost, whether how rare the figures are
// makes them stronger, and how long the collection takes. The player thinks a turn ahead (scripts/lib/tacticsPlayer.js);
// somebody good at it should win more often.
//
//   npm run tactics-sim             25 runs for each way of choosing the rewards and for each kind of team
//   npm run tactics-sim -- 200      more runs, steadier numbers
//   npm run tactics-sim -- figures  instead, how much each figure is worth: all of them in the same battles, beside the same others.
//                                   With a number after it, so many times as many battles
import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { load } from "js-yaml";
import { NEW, buy, collect, lockedIn, priceOf, tierIn } from "../src/game/tactics/collection.js";
import { goalsOf } from "../src/game/tactics/goals.js";
import { createBattle } from "../src/game/tactics/rules.js";
import { optionsOf } from "../src/game/tactics/run.js";
import { LIKES, playBattle, playRun } from "./lib/tacticsPlayer.js";

const percent = (list, is) => `${Math.round((100 * list.filter(is).length) / Math.max(1, list.length))}%`;
const mean = list => (list.reduce((sum, each) => sum + each, 0) / Math.max(1, list.length)).toFixed(1);
const isWon = ({ phase }) => phase === "won";

// The teams that a run is begun with: those who are open at first, and to compare them, others
const START = "as it begins";
function teamsOf(config, rarity) {
  const of = tier => config.figures.filter(kind => tierIn(rarity, kind) === tier);
  const teams = { [START]: config.collection.open, "only rare": of("rare"), "only legendary": of("legendary"), "only new": lockedIn(config, NEW) };
  return Object.fromEntries(Object.entries(teams).filter(([, open]) => open.length >= config.run.team));
}

// On several threads, one processor being left for whoever is at the computer
async function playAll(config, todo) {
  const threads = Math.max(1, Math.min(8, availableParallelism() - 1));
  const played = [];
  await Promise.all(Array.from({ length: threads }, (_, n) => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { config, todo: todo.filter((_, i) => i % threads === n) } });
    worker.on("message", one => played.push(one));
    worker.on("error", fail);
    worker.on("exit", done);
  })));
  return played;
}

function howRunsWent(config, played, key) {
  const last = config.run.steps.length + 1;
  console.table(Object.fromEntries([...new Set(played.map(one => one[key]))].map(name => {
    const runs = played.filter(one => one[key] === name).map(({ run }) => run);
    return [name, {
      won: percent(runs, isWon),
      "reached the boss": percent(runs, ({ battles }) => battles.length === last),
      "city if won": mean(runs.filter(isWon).map(({ city }) => city)),
      "rules lost": mean(runs.map(({ team }) => team.filter(({ plain }) => plain).length)),
      "most kills of one": mean(runs.map(({ team }) => Math.max(...team.map(({ kills }) => kills)))),
      studs: mean(runs.map(({ studs }) => studs))
    }];
  })));
}

function howBattlesWent(config, played) {
  const last = config.run.steps.length + 1;
  const battles = played.flatMap(({ run }) => run.battles.map((battle, step) => ({ ...battle, step })));
  const row = is => {
    const these = battles.filter(is);
    return {
      battles: these.length,
      "city falls": percent(these, ({ city }) => city[1] === 0),
      mission: percent(these, ({ mission }) => mission),
      bonus: percent(these, ({ bonus }) => bonus),
      "city loses": mean(these.map(({ city }) => city[0] - city[1]))
    };
  };
  console.table(Object.fromEntries(Object.entries(config.maps).map(([map, { name }]) => [name, row(battle => battle.map === map)])));
  console.table(Object.fromEntries(Array.from({ length: last }, (_, step) => [`step ${step + 1}`, row(battle => battle.step === step)])));
}

// How many runs until somebody is unlocked, until half of them are and until all are: runs like those that were played, one after
// another. Somebody new is kept whenever one is won, the dearest, and studs go to the cheapest
function howLongItTakes(config, rarity, runs) {
  const price = kind => priceOf(config, rarity, kind);
  const marks = { "the first": 1, half: Math.ceil(lockedIn(config, NEW).length / 2), all: lockedIn(config, NEW).length };
  const taken = Object.fromEntries(Object.keys(marks).map(mark => [mark, []]));
  for (let i = 0; i < 500; i++) {
    let collection = NEW;
    const cheapest = () => lockedIn(config, collection).sort((a, b) => price(a) - price(b));
    while (cheapest().length > 0 && collection.runs < 1000) {
      const run = runs[Math.floor(Math.random() * runs.length)];
      collection = collect(collection, run);
      if (isWon(run)) collection = { ...collection, figures: [...collection.figures, cheapest().at(-1)] };
      while (cheapest().length > 0 && price(cheapest()[0]) <= collection.studs) collection = buy(config, rarity, collection, cheapest()[0]);
      for (const [mark, count] of Object.entries(marks)) if (collection.figures.length >= count && taken[mark].length === i) taken[mark].push(collection.runs);
    }
  }
  console.table({ "runs until": Object.fromEntries(Object.entries(taken).map(([mark, list]) => [mark, mean(list)])) });
}

// ---------- each figure by itself ----------

// Those it fights beside: a different two each time, so that nobody is only good with one other. Whoever is measured has
// somebody else in their place
const PAIRS = [["sh0177", "njo0012"], ["dim008", "sh0734"], ["dim007", "njo0009"], ["sh0034", "sw0442"]];
const INSTEAD = "idea180";

const battlesFor = (config, times) => config.figures.flatMap(figure => Object.keys(config.maps).flatMap(map => PAIRS.flatMap((pair, i) =>
  Array.from({ length: times }, (_, time) => ({ figure, map, pair: pair.map(kind => (kind === figure ? INSTEAD : kind)), seed: 1 + i + time * PAIRS.length }))
)));

function playFigure(config, { figure, map, pair, seed }) {
  const battle = createBattle(config, seed, { ...optionsOf(config, { map, options: { enemies: "led" } }), city: config.run.city, team: [figure, ...pair] });
  const { state } = playBattle(battle, { goals: true, careful: true });
  const [mission, bonus] = goalsOf(state).map(({ now }) => state.result === "won" && now === "done");
  const unit = state.units.find(({ kind }) => kind === figure);
  return { figure, won: state.result === "won", city: state.city, mission, bonus, kills: unit.kills, down: unit.down };
}

function howFiguresDid(config, rarity, played) {
  const rows = config.figures.map(figure => {
    const these = played.filter(one => one.figure === figure);
    return {
      figure: config.pieces[figure].name,
      rarity: tierIn(rarity, figure),
      "city left": Number(mean(these.map(({ city }) => city))),
      won: percent(these, ({ won }) => won),
      mission: percent(these, ({ mission }) => mission),
      bonus: percent(these, ({ bonus }) => bonus),
      kills: mean(these.map(({ kills }) => kills)),
      "knocked out": percent(these, ({ down }) => down)
    };
  });
  console.table(rows.sort((a, b) => b["city left"] - a["city left"]));
}

if (isMainThread) {
  const [config, rarity] = ["tactics", "rarity"].map(name => load(readFileSync(new URL(`../data/${name}.yaml`, import.meta.url), "utf8")));
  if (process.argv[2] === "figures") {
    howFiguresDid(config, rarity, await playAll(config, battlesFor(config, Number(process.argv[3]) || 1)));
    process.exit();
  }
  const count = Number(process.argv[2]) || 25;
  const teams = teamsOf(config, rarity);
  const kinds = [...Object.keys(LIKES).map(likes => ({ likes, team: START })), ...Object.keys(teams).filter(team => team !== START).map(team => ({ likes: "weapons", team }))];
  const played = await playAll(config, kinds.flatMap(kind => Array.from({ length: count }, (_, i) => ({ ...kind, open: teams[kind.team], seed: i + 1 }))));
  const begun = played.filter(({ team }) => team === START);
  howRunsWent(config, begun, "likes");
  howRunsWent(config, played.filter(({ likes }) => likes === "weapons"), "team");
  howBattlesWent(config, begun);
  howLongItTakes(config, rarity, begun.map(({ run }) => run));
} else {
  const { config, todo } = workerData;
  for (const each of todo) {
    if (each.figure) parentPort.postMessage(playFigure(config, each));
    else parentPort.postMessage({ likes: each.likes, team: each.team, run: playRun(config, each.seed, each) });
  }
}
