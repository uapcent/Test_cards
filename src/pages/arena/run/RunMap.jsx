import { useMemo } from "react";
import config from "../../../../data/tactics.yaml";
import { nameOfGoal } from "../../../game/tactics/goals.js";
import { enemiesIn, isOver } from "../../../game/tactics/run.js";
import { pictureOf } from "../parts.jsx";
import { Outcome } from "./Report.jsx";

// The whole run at once, one step after another, so that a team can be chosen for what is coming. The battles that can be
// entered now are buttons.

const HAZARDS = { lightning: "Lightning", bombs: "Bombs", tide: "The sea rises", collapse: "The ground gives way", snow: "Snowstorms" };

function Place({ battle }) {
  const { name, goals, hazard } = config.maps[battle.map];
  const enemies = useMemo(() => enemiesIn(config, battle), [battle]);
  const [mission, bonus] = goals.map(nameOfGoal);
  return (
    <>
      <strong>{name}</strong>
      <span className="trun__goal"><b>Mission</b> {mission}</span>
      <span className="trun__goal"><b>Bonus</b> {bonus}</span>
      {hazard && <span className="trun__hazard">{HAZARDS[hazard]}</span>}
      <span className="trun__enemies">
        {enemies.map(kind => <img key={kind} src={pictureOf(kind)} alt={config.pieces[kind].name} title={config.pieces[kind].name} />)}
      </span>
    </>
  );
}

export default function RunMap({ run, onEnter }) {
  // after a battle its reward is still to be taken, but it is behind you
  const behind = run.phase === "reward" || isOver(run) ? run.at : run.at - 1;
  return (
    <ol className="trun__map" aria-label="The battles of this run">
      {run.map.map((step, i) => {
        const boss = i === run.map.length - 1;
        return (
          <li key={i} className={`trun__step${boss ? " is-boss" : ""}`} aria-current={run.phase === "map" && i === run.at ? "step" : undefined}>
            <h2>{boss ? "The boss" : `Battle ${i + 1}`}</h2>
            {step.map((battle, index) => {
              const chosen = run.way[i] === index;
              const report = chosen && run.battles[i];
              if (run.phase === "map" && i === run.at) {
                return <button key={battle.map} type="button" className="trun__place is-open" onClick={() => onEnter(index)}><Place battle={battle} /></button>;
              }
              return (
                <div key={battle.map} className={`trun__place${i <= behind ? (chosen ? " is-done" : " is-passed") : ""}`}>
                  <Place battle={battle} />
                  {report && <Outcome battle={report} />}
                </div>
              );
            })}
          </li>
        );
      })}
    </ol>
  );
}
