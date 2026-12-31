import { useLayoutEffect, useMemo, useState } from "react";
import config from "../../../../data/tactics.yaml";
import { Button } from "../../../components/ui/ui.jsx";
import { restored, saved } from "../../../game/tactics/rules.js";
import { battleAt, battleOf, canGoOn, chooseTeam, createRun, enter, finish, isBoss, isOver, take } from "../../../game/tactics/run.js";
import { createStore } from "../../../lib/store.js";
import Battle from "../Battle.jsx";
import { Pips } from "../parts.jsx";
import RewardChoice from "./RewardChoice.jsx";
import { Report } from "./Report.jsx";
import RunMap from "./RunMap.jsx";
import TeamChoice from "./TeamChoice.jsx";
import TeamRow from "./TeamRow.jsx";
import "./run.css";

// A run of the tactics game: choose a team, then battles one after another up to the boss. The rules of it are in
// src/game/tactics/run.js. It is kept in the browser, with the battle that is being fought as it was when its turn began.

const kept = createStore({ run: null, battle: null }, { key: "tactics-run" });
const newRun = () => createRun(config, 1 + Math.floor(Math.random() * 99999));
const go = run => kept.set({ run, battle: null });

// What each moment of a run asks of you
const TITLES = { team: "Choose your team", map: "Where to next?", reward: "Take one", won: "The run is won", lost: "The run is lost" };
const NOTES = {
  team: `Look at who is waiting, then take ${config.run.team} figures, of whom ${config.run.pick} go to each battle.`,
  map: "Every battle costs the city, and its health lasts the whole run. A mission that fails costs it too; a bonus gives some back.",
  reward: "Somebody new, a better weapon for one of yours, or repairs for the city."
};

export default function RunPage({ change }) {
  const { run: found } = kept.use();
  // one that cannot be gone on with, or none, is a new one
  const [first] = useState(newRun);
  const run = canGoOn(config, found) ? found : first;
  // what is asked next is at the top
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [run.phase]);

  if (run.phase === "battle") return <RunBattle run={run} change={change} />;
  return (
    <main className="page trun">
      <header className="trun__top">
        <h1>{TITLES[run.phase]}</h1>
        <p className="trun__city">City <Pips have={run.city} most={config.run.city} /> <b>{run.city}</b></p>
        <p>{run.studs} studs</p>
        <div className="trun__tools">
          {!isOver(run) && run.phase !== "team" && <GiveUp />}
          {change}
        </div>
      </header>
      {NOTES[run.phase] && <p className="trun__note">{NOTES[run.phase]}</p>}

      {isOver(run) && (
        <section className={`trun__end is-${run.phase}`} role="status">
          <p>{run.phase === "won" ? "Samukai is beaten and the city stands." : run.city > 0 ? "Samukai got away." : "The city has fallen."}</p>
          <Button primary onClick={() => go(newRun())}>New run</Button>
        </section>
      )}
      {run.battles.length > 0 && run.phase !== "map" && <Report battle={run.battles.at(-1)} />}
      {run.phase === "reward" && <RewardChoice run={run} onTake={reward => go(take(config, run, reward))} />}
      <RunMap run={run} onEnter={index => go(enter(run, index))} />
      {run.phase === "team" ? <TeamChoice run={run} onChoose={kinds => go(chooseTeam(config, run, kinds))} onNew={() => go(newRun())} /> : <TeamRow run={run} />}
    </main>
  );
}

// Asks first, in its own place
function GiveUp() {
  const [asked, setAsked] = useState(false);
  if (!asked) return <Button small onClick={() => setAsked(true)}>Give up</Button>;
  return (
    <span className="trun__sure">
      Lose this run? <Button small onClick={() => go(newRun())}>Yes, start again</Button> <Button small onClick={() => setAsked(false)}>No</Button>
    </span>
  );
}

function RunBattle({ run, change }) {
  // worked out once for each battle: from then on it is what is kept that follows it, not the other way round
  const { battle: start, error } = useMemo(() => {
    const { battle } = kept.get();
    try {
      return { battle: battle ? restored(config, battle) : battleOf(config, run) };
    } catch (caught) {
      return { error: caught.message };
    }
  }, [run.seed, run.at]);

  if (error) {
    return (
      <main className="page trun">
        <p role="alert">This battle cannot be played with what data/tactics.yaml says now: {error}</p>
        <div className="trun__tools"><GiveUp />{change}</div>
      </main>
    );
  }
  const { name, about } = config.maps[battleAt(run).map];
  return (
    <Battle
      start={start}
      about={`${name}. ${about}`}
      figures={run.team.map(({ kind }) => kind)}
      cityMost={config.run.city}
      onChange={battle => kept.set({ battle: saved(battle) })}
      ending={battle => (
        <div className="tac__actions">
          <Button primary onClick={() => go(finish(config, run, battle))}>{battle.result === "won" ? "Go on" : "End the run"}</Button>
        </div>
      )}
      tools={<><GiveUp />{change}</>}
    >
      <p className="trun__where">{isBoss(run) ? "The last battle" : `Battle ${run.at + 1} of ${run.map.length}`}: {name}</p>
    </Battle>
  );
}
