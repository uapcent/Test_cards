import { enemiesOf, figuresOf, pick, unitOn } from "./board.js";

// What a battle asks for besides the city still standing. A failed goal does not lose the battle: it is a star less. They
// are the bonus goals of Into the Breach; the golden weapon is its time pod.
//
// What they are counted from is in the state: tally { kills, stopped, lost (by the city) },
// asset (the square of the building that matters), pod (where the golden weapon lies), podTaken and podLost.

const KILLS = 7;
const missing = state => figuresOf(state).reduce((sum, unit) => sum + unit.most - unit.health, 0);
const some = (state, side) => state.units.some(unit => unit.side === side);

// text, and how it stands: true or false once it is settled, otherwise what it would be if the battle ended now
const GOALS = {
  asset: { text: () => "Keep the marked building whole", stands: state => state.buildings.some(({ square, health }) => square === state.asset && health === state.options.building), breaks: true },
  kills: { text: state => `Destroy ${KILLS} enemies: ${Math.min(KILLS, state.tally.kills)}`, stands: state => state.tally.kills >= KILLS, holds: true },
  city: { text: state => `The city loses less than 3: ${state.tally.lost}`, stands: state => state.tally.lost < 3, breaks: true },
  // at the end: what was repaired does not count
  health: { text: state => `End with less than 4 health lost: ${missing(state)}`, stands: state => missing(state) < 4 },
  block: { text: state => `Stop 3 arrivals: ${Math.min(3, state.tally.stopped)}`, stands: state => state.tally.stopped >= 3, holds: true },
  // if nobody broke it, it is yours in the end
  pod: { text: () => "Take the golden weapon before it is broken", stands: state => state.podTaken || (state.result === "won" && state.pod !== null), holds: true, lost: state => state.podLost },
  ally: { text: () => "Keep the postman alive", stands: state => some(state, "ally"), breaks: true },
  camp: { text: () => "Destroy the camp", stands: state => !some(state, "camp"), holds: true },
  boss: { text: () => "Beat Samukai", stands: state => !enemiesOf(state).some(({ boss }) => boss), holds: true }
};

export function setGoals(state, goals) {
  for (const goal of goals) if (!GOALS[goal]) throw new Error(`No such goal: ${goal}`);
  state.goals = goals;
  if (goals.includes("asset")) state.asset = pick(state, state.buildings.filter(({ square }) => !unitOn(state, square))).square;
}

// { goal, text, now: "open", "done" or "failed" }
export const goalsOf = state =>
  state.goals.map(goal => {
    const { text, stands, holds, breaks, lost } = GOALS[goal];
    const good = stands(state);
    const settled = state.result || (good ? holds : breaks || lost?.(state));
    return { goal, text: text(state), now: !settled ? "open" : good ? "done" : "failed" };
  });
