import config from "../../../../data/tactics.yaml";
import { nameOfGoal } from "../../../game/tactics/goals.js";

// How a battle of a run went

const goalsOf = ({ map, mission, bonus }) => config.maps[map].goals.map((goal, i) => ({ goal, kind: i ? "Bonus" : "Mission", done: i ? bonus : mission }));
const namesOf = kinds => new Intl.ListFormat("en").format(kinds.map(kind => config.pieces[kind].name));

// In short, for the map
export function Outcome({ battle }) {
  return (
    <span className="trun__outcome">
      {goalsOf(battle).map(({ goal, kind, done }) => <span key={goal} className={done ? "is-done" : "is-failed"}>{kind} {done ? "met" : "failed"}</span>)}
    </span>
  );
}

export function Report({ battle }) {
  const { map, city: [before, after], lost, grew } = battle;
  const change = after - before;
  return (
    <section className="trun__report" aria-label={`How ${config.maps[map].name} went`}>
      <h2>{config.maps[map].name}</h2>
      <ul>
        {goalsOf(battle).map(({ goal, kind, done }) => <li key={goal} className={done ? "is-done" : "is-failed"}>{kind} {done ? "met" : "failed"}: {nameOfGoal(goal)}</li>)}
        <li>The city {change === 0 ? `stays at ${after}` : `${change > 0 ? "gains" : "loses"} ${Math.abs(change)}: ${after} left`}</li>
        {grew.length > 0 && <li className="is-done">{namesOf(grew)} {grew.length > 1 ? "gain" : "gains"} a level</li>}
        {lost.length > 0 && <li className="is-failed">{namesOf(lost)} {lost.length > 1 ? "were left knocked out and fight on without their rules" : "was left knocked out and fights on without a rule"}</li>}
      </ul>
    </section>
  );
}
