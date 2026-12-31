import { damageOf, distance, enemiesOf, figuresOf, unitOn } from "../../src/game/tactics/board.js";
import { attack, begin, endTurn, move, movesOf, preview, targetsOf } from "../../src/game/tactics/rules.js";
import { battleOf, chooseTeam, createRun, enter, finish, isOver, rewardsOf, take } from "../../src/game/tactics/run.js";

// Someone to play the tactics game by itself, for the tests and for `npm run tactics-sim`. Every figure tries every place and
// every attack from it, and takes the one that leaves the enemies least to do. It looks no further than this turn, and never
// makes a figure do something only so that the next one can do better.

const sum = (list, of) => list.reduce((all, each) => all + of(each), 0);

// How bad a state is: what is about to be hit, what the city has lost, and how much of the enemies is left
function badness(state, goals) {
  const hits = enemiesOf(state).filter(({ plan }) => plan).flatMap(enemy => damageOf(state, enemy, enemy.plan));
  const planned = sum(hits, ({ square, amount }) => {
    const building = state.buildings.find(other => other.square === square);
    if (building) return 3 * Math.min(amount, building.health);
    const target = unitOn(state, square);
    return target?.side === "figure" ? Math.min(amount, target.health) : 0;
  });
  return planned - state.city * 3 + sum(enemiesOf(state), ({ health }) => health) * 0.3 + (goals ? missing(state) : 0);
}

// What going after the goals adds to it: the camp and the boss while they stand, the postman, and how far the golden weapon is
function missing(state) {
  const healthOf = is => sum(state.units.filter(is), ({ health }) => health);
  let bad = 0;
  if (state.goals.includes("camp")) bad += 1.5 * healthOf(({ side }) => side === "camp");
  if (state.goals.includes("boss")) bad += 1.2 * healthOf(({ boss }) => boss);
  if (state.goals.includes("ally")) bad -= 3 * healthOf(({ side }) => side === "ally");
  if (state.asset !== null && !state.buildings.some(({ square, health }) => square === state.asset && health === state.options.building)) bad += 4;
  if (state.podLost) bad += 6;
  if (state.pod !== null) {
    const standing = state.units.filter(({ side, down }) => side === "figure" && !down);
    bad += 2 + 0.3 * Math.min(14, ...standing.map(({ squares }) => distance(squares[0], state.pod)));
  }
  return bad;
}

// The best that one figure can do from here, as the steps it takes: { worth, steps }. Doing nothing is one of them.
function bestOf(state, id, goals) {
  let best = { worth: badness(state, goals), steps: [] };
  const consider = (after, steps) => {
    const worth = badness(after, goals);
    if (worth < best.worth) best = { worth, steps };
  };
  for (const to of [null, ...movesOf(state, id)]) {
    const there = to === null ? state : move(state, id, to).state;
    const walk = to === null ? [] : [now => move(now, id, to)];
    // only the golden weapon is a reason to walk somewhere and do nothing
    if (goals && to !== null) consider(there, walk);
    for (const aim of targetsOf(there, id)) consider(preview(there, id, aim).state, [...walk, now => attack(now, id, aim)]);
  }
  return best;
}

const ordersOf = list => (list.length < 2 ? [list] : list.flatMap((first, i) => ordersOf(list.toSpliced(i, 1)).map(rest => [first, ...rest])));

// What it does with a turn, everybody in that order: { state, events, states }
function turnOf(state, order, goals) {
  const [events, states] = [[], []];
  // twice each, for those who can act twice
  for (const id of order.flatMap(each => [each, each])) {
    if (state.result) break;
    for (const step of bestOf(state, id, goals).steps) {
      const done = step(state);
      state = done.state;
      events.push(...done.events);
      states.push(state);
    }
  }
  return { state, events, states };
}

// Plays a battle that has not begun to its end. With `idle` it only ends its turns, with `goals` it goes after them too, and
// with `careful` it tries its figures in every order and takes the best, as somebody does who can take everything back.
// `onStep` gets the state after each thing done. Gives { state, events }.
export function playBattle(battle, { idle = false, goals = false, careful = false, onStep = () => {} } = {}) {
  let { state, events } = begin(battle);
  onStep(state);
  while (!state.result) {
    if (!idle) {
      const ids = figuresOf(state).map(({ id }) => id);
      const turns = (careful ? ordersOf(ids) : [ids]).map(order => turnOf(state, order, goals));
      const best = turns.map(turn => ({ ...turn, worth: badness(turn.state, goals) })).sort((a, b) => a.worth - b.worth)[0];
      best.states.forEach(onStep);
      ({ state } = best);
      events = [...events, ...best.events];
    }
    if (state.result) break;
    const done = endTurn(state);
    ({ state } = done);
    events = [...events, ...done.events];
    onStep(state);
  }
  return { state, events };
}

// Which reward it takes, by what it likes best. If there is none of that it takes the first there is
export const LIKES = {
  weapons: rewards => rewards.find(({ better }) => better),
  recruits: rewards => rewards.find(({ recruit }) => recruit),
  city: rewards => rewards.find(({ mend }) => mend >= 2) ?? rewards.find(({ better }) => better)
};

// Plays a whole run, begun with some of the `open` figures. The team, and which battles it chooses, change with the seed. Gives
// the run as it ended.
export function playRun(config, seed, { likes = "weapons", careful = true, open = config.collection.open } = {}) {
  const team = Array.from({ length: config.run.team }, (_, i) => open[(seed * 5 + i) % open.length]);
  let run = chooseTeam(config, createRun(config, seed), team, open);
  while (!isOver(run)) {
    run = enter(run, seed % run.map[run.at].length);
    // whoever still has its rule goes, the better weapons first, and then who went to the last one
    const { last } = run;
    const ready = [...run.team].sort((a, b) => a.plain - b.plain || b.better - a.better || last.includes(b.kind) - last.includes(a.kind)).map(({ kind }) => kind);
    const { state } = playBattle(battleOf(config, { ...run, last: ready.slice(0, config.run.pick) }), { goals: true, careful });
    run = finish(config, run, state);
    if (run.phase !== "reward") continue;
    // of the weapons, that of whoever has destroyed the most
    const killsOf = kind => run.team.find(member => member.kind === kind)?.kills ?? 0;
    const rewards = rewardsOf(config, run).sort((a, b) => killsOf(b.better) - killsOf(a.better));
    run = take(config, run, LIKES[likes](rewards) ?? rewards[0]);
  }
  return run;
}
