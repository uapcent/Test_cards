// Plays whole runs of the tactics game by itself, to see how hard they are and where they are lost. The player thinks a
// turn ahead (scripts/lib/tacticsPlayer.js); somebody good at it should win more often.
//
//   npm run tactics-sim             25 runs for each way of choosing the rewards
//   npm run tactics-sim -- 200      more runs, steadier numbers
import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { load } from "js-yaml";
import { LIKES, playRun } from "./lib/tacticsPlayer.js";

const percent = (list, is) => `${Math.round((100 * list.filter(is).length) / Math.max(1, list.length))}%`;
const mean = list => (list.reduce((sum, each) => sum + each, 0) / Math.max(1, list.length)).toFixed(1);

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

function report(config, played) {
  const last = config.run.steps.length + 1;
  console.table(Object.fromEntries(Object.keys(LIKES).map(likes => {
    const runs = played.filter(one => one.likes === likes).map(({ run }) => run);
    return [likes, {
      won: percent(runs, ({ phase }) => phase === "won"),
      "reached the boss": percent(runs, ({ battles }) => battles.length === last),
      "city if won": mean(runs.filter(({ phase }) => phase === "won").map(({ city }) => city)),
      "rules lost": mean(runs.map(({ team }) => team.filter(({ plain }) => plain).length)),
      "most kills of one": mean(runs.map(({ team }) => Math.max(...team.map(({ kills }) => kills)))),
      studs: mean(runs.map(({ studs }) => studs))
    }];
  })));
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

if (isMainThread) {
  const count = Number(process.argv[2]) || 25;
  const config = load(readFileSync(new URL("../data/tactics.yaml", import.meta.url), "utf8"));
  const todo = Object.keys(LIKES).flatMap(likes => Array.from({ length: count }, (_, i) => ({ seed: i + 1, likes })));
  report(config, await playAll(config, todo));
} else {
  const { config, todo } = workerData;
  for (const { seed, likes } of todo) parentPort.postMessage({ likes, run: playRun(config, seed, { likes }) });
}
