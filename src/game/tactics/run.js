import { pick, roll } from "./board.js";
import { goalsOf } from "./goals.js";
import { createBattle } from "./rules.js";

// A run of the tactics game (docs/tactics-design.md, section 1): battles one after another, with the same city and the same
// team, up to the boss. No React and nothing drawn. As in rules.js, what you do takes a run and gives a new one, the old one
// being left as it was. The battles themselves are played with rules.js. Its numbers are `run` in data/tactics.yaml.
//
// A run is plain data, and small, so it can be written down as it is:
//   version    of this shape, so that one saved before a change is not taken for a new one
//   seed, rng  the seed it began with, and how far along it is
//   phase      what is to be done: "team" (choose it), "map" (choose the next battle), "battle", "reward", or how it
//              ended, "won" or "lost"
//   map        one step after another, each a list of battles to choose from: { map, seed, options }; the last is the boss
//   at, way    the step it is at, and which battle was chosen at each so far
//   city, studs
//   team       those you set out with and then those who joined: { kind, kills, plain (it was left knocked out, and its rule,
//              if it has one, is lost), better (its weapon is) }
//   last       the kinds that went to the last battle
//   open       the kinds that were in the collection when it set out (collection.js)
//   recruits   the kinds that can join now
//   kept       the one that was kept for the collection once it was won
//   battles    how each one went: { map, won, mission, bonus, city: [before, after], lost, grew } (the last two, kinds)

const VERSION = 1;

const refuse = what => {
  throw new Error(`Not allowed: ${what}`);
};

// So many different ones of a list, by chance
function draw(run, list, count) {
  const left = [...list];
  return Array.from({ length: Math.min(count, left.length) }, () => left.splice(left.indexOf(pick(run, left)), 1)[0]);
}

const LAST_SEED = 99999;

export function createRun(config, seed) {
  const { steps, maps, boss, city } = config.run;
  const run = { version: VERSION, seed, rng: seed, phase: "team", map: [], at: 0, way: [], city, studs: 0, team: [], open: config.figures, last: [], recruits: [], battles: [], kept: null };
  const battle = (map, options = {}) => ({ map, options, seed: 1 + Math.floor(roll(run) * LAST_SEED) });
  let left = maps;
  for (const { battles, from = maps, options } of steps) {
    const drawn = draw(run, left.filter(map => from.includes(map)), battles);
    if (drawn.length < battles) throw new Error("The run has too few maps for its steps");
    left = left.filter(map => !drawn.includes(map));
    run.map.push(drawn.map(map => battle(map, options)));
  }
  run.map.push([battle(boss)]);
  return run;
}

export const isOver = run => run.phase === "won" || run.phase === "lost";

// Whether a saved one can be gone on with: the file may have changed since
export const canGoOn = (config, run) =>
  run?.version === VERSION &&
  run.map.flat().every(({ map }) => config.maps[map]) &&
  [...run.team.map(({ kind }) => kind), ...run.recruits].every(kind => config.figures.includes(kind));

const newMember = kind => ({ kind, kills: 0, plain: false, better: false });

// Of those that are `open`
export function chooseTeam(config, run, kinds, open = config.figures) {
  const known = new Set(kinds.filter(kind => open.includes(kind)));
  if (run.phase !== "team" || kinds.length !== config.run.team || known.size !== kinds.length) refuse("that team");
  return { ...run, phase: "map", team: kinds.map(newMember), open };
}

// ---------- a battle ----------

export const battleAt = run => run.map[run.at][run.way[run.at]];
export const isBoss = run => run.at === run.map.length - 1;

export function enter(run, index) {
  if (run.phase !== "map" || !run.map[run.at][index]) refuse("that battle");
  return { ...run, phase: "battle", way: [...run.way, index] };
}

// What a figure has got from its levels: { level, health, move, next (how many it has to destroy for the next one, or null) }
export function levelOf(config, { kills }) {
  const { levels } = config.run;
  const has = levels.filter(level => kills >= level.kills);
  const sum = what => has.reduce((all, level) => all + (level[what] ?? 0), 0);
  return { level: has.length, health: sum("health"), move: sum("move"), next: levels[has.length]?.kills ?? null };
}

// The options a battle of a run is played with, but for what the run itself brings
export function optionsOf(config, { map, options }) {
  const switched = config.run.switches.map(key => {
    if (!config.switches[key]) throw new Error(`No such switch: ${key}`);
    return config.switches[key].options;
  });
  return Object.assign({}, ...switched, options, { map });
}

// Who can come in a battle, each once, and whoever leads them first
export function enemiesIn(config, battle) {
  const { enemies, map } = createBattle(config, battle.seed, optionsOf(config, battle)).setup;
  return [...new Set([...(map.boss ? [map.boss] : []), ...enemies.start, ...enemies.more].map(kind => kind.replace("+", "")))];
}

// The battle that was entered, with your figures still to be placed. It begins with those who went to the last one.
export function battleOf(config, run) {
  if (run.phase !== "battle") refuse("a battle");
  const roster = Object.fromEntries(run.team.map(member => {
    const { health, move } = levelOf(config, member);
    return [member.kind, { plain: member.plain, better: member.better, health, move }];
  }));
  const team = [...new Set([...run.last, ...run.team.map(({ kind }) => kind)])].slice(0, config.run.pick);
  return createBattle(config, battleAt(run).seed, { ...optionsOf(config, battleAt(run)), team, roster, city: run.city });
}

// Who could join: one who is not in the collection yet, if there is anybody left, and the rest by chance
function drawRecruits(config, run) {
  const others = config.figures.filter(kind => !run.team.some(member => member.kind === kind));
  // a run saved before there was a collection does not say
  const first = draw(run, others.filter(kind => !(run.open ?? config.figures).includes(kind)), 1);
  return [...first, ...draw(run, others.filter(kind => !first.includes(kind)), config.run.recruits - first.length)];
}

// It is over: what it cost, what was learned, and who could join
export function finish(config, run, battle) {
  if (run.phase !== "battle" || !battle.result) refuse("finish");
  const { failed, prize, most, studs } = config.run;
  const survived = battle.result === "won";
  const [mission, bonus] = goalsOf(battle).map(({ now }) => survived && now === "done");
  const boss = isBoss(run);
  const won = survived && (mission || !boss);
  const city = !survived ? 0 : Math.min(config.run.city, Math.max(1, battle.city - (mission ? 0 : failed)) + (bonus ? prize : 0));
  const went = new Map(battle.units.filter(({ side }) => side === "figure").map(unit => [unit.kind, unit]));
  const team = run.team.map(member => {
    const unit = went.get(member.kind);
    return unit ? { ...member, kills: member.kills + unit.kills, plain: member.plain || (unit.down && !!config.pieces[member.kind].rule) } : member;
  });
  const changed = is => team.filter((member, i) => is(member, run.team[i])).map(({ kind }) => kind);
  const next = {
    ...run,
    phase: !won ? "lost" : boss ? "won" : "reward",
    team,
    city,
    last: [...went.keys()],
    studs: run.studs + (won ? studs.battle + (bonus ? studs.bonus : 0) + (boss ? studs.boss : 0) : 0),
    battles: [
      ...run.battles,
      {
        map: battleAt(run).map,
        won,
        mission,
        bonus,
        city: [run.city, city],
        lost: changed((now, was) => now.plain && !was.plain),
        grew: changed((now, was) => levelOf(config, now).level > levelOf(config, was).level)
      }
    ]
  };
  if (next.phase === "reward" && team.length < most) next.recruits = drawRecruits(config, next);
  return next;
}

// ---------- after a battle ----------

// Everything there is to choose from, of which you take one: { recruit: kind }, { better: kind } or { mend: how much }
export function rewardsOf(config, run) {
  if (run.phase !== "reward") return [];
  const mend = Math.min(config.run.mend, config.run.city - run.city);
  return [
    ...run.recruits.map(recruit => ({ recruit })),
    ...run.team.filter(({ kind, better }) => !better && config.pieces[kind].better).map(({ kind }) => ({ better: kind })),
    ...(mend > 0 ? [{ mend }] : [])
  ];
}

export function take(config, run, { recruit, better, mend }) {
  if (!rewardsOf(config, run).some(reward => reward.recruit === recruit && reward.better === better && reward.mend === mend)) refuse("that reward");
  const team = recruit ? [...run.team, newMember(recruit)] : run.team.map(member => (member.kind === better ? { ...member, better: true } : member));
  return { ...run, phase: "map", at: run.at + 1, recruits: [], team, city: run.city + (mend ?? 0) };
}
