import { useMemo, useState } from "react";
import config from "../../../data/tactics.yaml";
import { Button } from "../../components/ui/ui.jsx";
import { createBattle } from "../../game/tactics/rules.js";
import Battle from "./Battle.jsx";

// One battle by itself, on any map and with any of the figures, yours or not, for trying the rules: each switch is ticked, played and then
// kept or dropped (docs/tactics-prototype.md)

const LAST_SEED = 99999;
const newSeed = () => 1 + Math.floor(Math.random() * LAST_SEED);

const SWITCHES = Object.entries(config.switches ?? {}).map(([key, about]) => ({ key, ...about }));
const firstChoice = () => ({ on: SWITCHES.filter(({ on }) => on).map(({ key }) => key), map: config.options.map, team: config.team });

// A mistake in the YAML is shown, not thrown: it is edited while this is open
function build({ seed, on, map, team }) {
  try {
    const options = Object.assign({}, ...SWITCHES.filter(({ key }) => on.includes(key)).map(({ options }) => options));
    return { battle: createBattle(config, seed, { ...options, map, team }) };
  } catch (error) {
    return { error: error.message };
  }
}

export default function SingleBattle({ change }) {
  // `times` is only there so that the same choice again is another battle
  const [chosen, setChosen] = useState(() => ({ ...firstChoice(), seed: newSeed(), times: 0, config }));
  const [typed, setTyped] = useState(String(chosen.seed));
  // the team is kept for the next battle, but changing it does not begin another
  const [team, setTeam] = useState(chosen.team);

  const restart = changed => {
    const next = { ...chosen, team, ...changed, times: chosen.times + 1 };
    setChosen(next);
    setTeam(next.team);
    setTyped(String(next.seed));
  };

  // data/tactics.yaml was saved: the battle begins again with what it says now
  if (chosen.config !== config) restart({ ...firstChoice(), config, ...(config.maps[chosen.map] && { map: chosen.map }) });

  const { battle, error } = useMemo(() => build(chosen), [chosen]);

  const controls = (
    <>
      {SWITCHES.length > 0 && (
        <fieldset className="tac__switches">
          <legend>Not as in Into the Breach: the battle starts again</legend>
          {SWITCHES.map(({ key, name }) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={chosen.on.includes(key)}
                onChange={event => restart({ on: event.target.checked ? [...chosen.on, key] : chosen.on.filter(other => other !== key) })}
              />
              {name}
            </label>
          ))}
        </fieldset>
      )}
      <form
        className="tac__seed"
        onSubmit={event => {
          event.preventDefault();
          const seed = Number(typed);
          if (Number.isInteger(seed) && seed > 0) restart({ seed });
        }}
      >
        <label>
          Battle{" "}
          <select value={chosen.map} onChange={event => restart({ map: event.target.value })}>
            {Object.entries(config.maps).map(([key, { name }]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <label>
          Seed <input inputMode="numeric" value={typed} onChange={event => setTyped(event.target.value)} />
        </label>
        <Button small type="submit">Restart</Button>
        <Button small onClick={() => restart({ seed: newSeed() })}>New battle</Button>
      </form>
    </>
  );

  if (error) {
    return (
      <main className="page tac">
        <p role="alert">data/tactics.yaml cannot be played: {error}</p>
        {controls}
        <div className="tac__actions">{change}</div>
      </main>
    );
  }
  return (
    <Battle start={battle} about={config.maps[chosen.map].about} figures={config.figures} cityMost={battle.options.city} onTeam={setTeam} tools={change}>
      {controls}
    </Battle>
  );
}
