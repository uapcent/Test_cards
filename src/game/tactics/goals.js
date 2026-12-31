import { enemiesOf, figuresOf, pick, unitOn } from "./board.js";

// What a battle asks for besides the city still standing. A failed goal does not lose the battle: it is a star less. They
// are the bonus goals of Into the Breach; the golden weapon is its time pod.
//
// What they are counted from is in the state: tally { kills, stopped, lost (by the city) },
// asset (the square of the building that matters), pod (where the golden weapon lies), podTaken and podLost.

const KILLS = 7;
const missing = state => figuresOf(state).reduce((sum, unit) => sum + unit.most - unit.health, 0);
const some = (state, side) => state.units.some(unit => unit.side === side);

// Its name, how far it is if that can be counted, and how it stands: once it is settled for good (holds when it is good, breaks
// when it is not), and otherwise what it would be if the battle ended now
const GOALS = {
  asset: { name: "Keep the marked building whole", stands: state => state.buildings.some(({ square, health }) => square === state.asset && health === state.options.building), breaks: true },
  kills: { name: `Destroy ${KILLS} enemies`, count: state => Math.min(KILLS, state.tally.kills), stands: state => state.tally.kills >= KILLS, holds: true },
  city: { name: "The city loses less than 3", count: state => state.tally.lost, stands: state => state.tally.lost < 3, breaks: true },
  // at the end: what was repaired does not count
  health: { name: "End with less than 4 health lost", count: missing, stands: state => missing(state) < 4 },
  block: { name: "Stop 3 arrivals", count: state => Math.min(3, state.tally.stopped), stands: state => state.tally.stopped >= 3, holds: true },
  // if nobody broke it, it is yours in the end
  pod: { name: "Take the golden weapon before it is broken", stands: state => state.podTaken || (state.result === "won" && state.pod !== null), holds: true, lost: state => state.podLost },
  ally: { name: "Keep the postman alive", stands: state => some(state, "ally"), breaks: true },
  camp: { name: "Destroy the camp", stands: state => !some(state, "camp"), holds: true },
  boss: { name: "Beat Samukai", stands: state => !enemiesOf(state).some(({ boss }) => boss), holds: true }
};

export function setGoals(state, goals) {
  for (const goal of goals) if (!GOALS[goal]) throw new Error(`No such goal: ${goal}`);
  state.goals = goals;
  if (goals.includes("asset")) state.asset = pick(state, state.buildings.filter(({ square }) => !unitOn(state, square))).square;
}

export const nameOfGoal = goal => GOALS[goal].name;

// { goal, text, now: "open", "done" or "failed" }
export const goalsOf = state =>
  state.goals.map(goal => {
    const { name, count, stands, holds, breaks, lost } = GOALS[goal];
    const good = stands(state);
    const settled = state.result || (good ? holds : breaks || lost?.(state));
    return { goal, text: count ? `${name}: ${count(state)}` : name, now: !settled ? "open" : good ? "done" : "failed" };
  });
