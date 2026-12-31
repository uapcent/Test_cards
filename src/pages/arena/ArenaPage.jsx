import { Suspense, lazy, useEffect, useRef, useState } from "react";
import config from "../../../data/tactics.yaml";
import FigureCredits from "../../components/FigureCredits.jsx";
import PauseButton from "../../components/PauseButton.jsx";
import { Button } from "../../components/ui/ui.jsx";
import { holdersOf, inSmoke, inWater, lockedOn, nameOf, unitOn } from "../../game/tactics/board.js";
import { goalsOf } from "../../game/tactics/goals.js";
import { describe } from "../../game/tactics/log.js";
import {
  attack, begin, canRepair, canUndo, canUndoTurn, createBattle, endTurn, move, movesOf, place, preview, repair, startsOf, swap, targetsOf, undo, undoTurn, unitOf
} from "../../game/tactics/rules.js";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { createStore } from "../../lib/store.js";
import { canDraw3D } from "../../lib/webgl.js";
import FlatBoard from "./FlatBoard.jsx";
import { Icon, Pips, pictureOf } from "./parts.jsx";
import { usePlayback } from "./playback.js";
import { STATUS, changesOf, statusesOf, threatsOf } from "./view.js";
import "./arena.css";

// The test arena of the tactics game: one battle, on a flat board or on one in 3D. Local only. It draws a state and asks the
// rules for the next one; it knows no rule itself. What it is for is in docs/tactics-prototype.md.

const Board3D = lazy(() => import("./three/Board3D.jsx"));
// the flat one opens first, until the other is as quick to read (docs/arena-3d-proposal.md)
const arenaBoard = createStore({ in3D: false }, { key: "arena-board" });

const LAST_SEED = 99999;
const newSeed = () => 1 + Math.floor(Math.random() * LAST_SEED);

const SWITCHES = Object.entries(config.switches ?? {}).map(([key, about]) => ({ key, ...about }));
const keptSwitches = () => SWITCHES.filter(({ on }) => on).map(({ key }) => key);

// A battle set up as in `chosen`: { on (the keys of the switches), map, team }. A mistake in the YAML is shown, not thrown: it
// is edited while this is open.
function start(seed, chosen) {
  const about = { config, seed, ...chosen };
  try {
    const options = Object.assign({}, ...SWITCHES.filter(({ key }) => chosen.on.includes(key)).map(({ options }) => options));
    return { ...about, battle: createBattle(config, seed, { ...options, map: chosen.map, team: chosen.team }), log: [] };
  } catch (error) {
    return { ...about, error: error.message };
  }
}

const AURAS = { health: "The others have 1 more health while he lives", heal: "The others get 1 health back each turn while he lives", armor: "Attacks do 1 less to the others while he lives", explode: "The others explode when they are destroyed while he lives" };
const statusOf = (state, unit) => {
  if (state.placing) return `On ${nameOf(unit.squares[0])}`;
  if (unit.down) return unit.squares.length > 0 ? "Knocked out" : "Gone";
  if (unit.acted) return unit.bonus > 0 && !unit.frozen ? "Can still move" : "Done";
  if (unit.frozen) return "Frozen: can only repair";
  if (inWater(state, unit)) return "In the water: cannot act";
  if (inSmoke(state, unit)) return "In smoke: cannot act";
  if (unit.once) return "Can act once more";
  if (unit.walked) return "Moved";
  const holders = holdersOf(state, unit);
  return holders.length > 0 ? `Held by ${holders.map(({ name }) => name).join(" and ")}: cannot move` : "Ready";
};

// Whoever the pointer is on, in words
function About({ state, unit }) {
  const { attack: weapon, rule } = unit;
  const helps = AURAS[unit.aura];
  return (
    <>
      <h2>{unit.name}</h2>
      <p>
        {unit.health} of {unit.most} health{unit.move > 0 && `, moves ${unit.move}`}{unit.flies && ", flies"}{unit.leaps && ", leaps over anything"}{unit.shield && ", with a shield"}
        {statusesOf(unit).map(key => `, ${STATUS[key]}`)}
      </p>
      {weapon && <p><b>{weapon.name}:</b> {weapon.about}{weapon.holds && state.options.holds && ". Who it aims at cannot move"}</p>}
      {(rule?.about ?? helps) && <p>{rule?.about ?? helps}</p>}
    </>
  );
}

export default function ArenaPage() {
  const [game, setGame] = useState(() => start(newSeed(), { on: keptSwitches(), map: config.options.map, team: config.team }));
  const [selected, setSelected] = useState(null);
  const [aiming, setAiming] = useState(false);
  const [over, setOver] = useState(null);
  const [typed, setTyped] = useState(String(game.seed));
  const log = useRef(null);
  const { battle } = game;
  const in3D = arenaBoard.use().in3D && canDraw3D();
  // what happened is played on the 3D board; meanwhile `battle` is already how it ends
  const playing = usePlayback(game.step ?? null, in3D && !prefersReducedMotion());
  // the enemies' turn is to be seen before anything else is done
  const busy = !!playing && game.step.waits;

  // with what was chosen before, but for `changed`
  const restart = (seed, changed) => {
    const { on, map, team } = game;
    setGame(start(seed, { on, map, team, ...changed }));
    setTyped(String(seed));
    setSelected(null);
    setAiming(false);
  };

  // data/tactics.yaml was saved: the battle begins again with what it says now
  useEffect(() => {
    if (game.config !== config) restart(game.seed, { on: keptSwitches(), map: config.maps[game.map] ? game.map : config.options.map, team: config.team });
  });

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [game.log, playing?.told]);

  const unit = battle && unitOf(battle, selected);
  const placing = !!battle?.placing;
  const starts = placing ? startsOf(battle) : [];
  const moves = unit && !aiming ? (placing ? (unit.side === "figure" ? starts : []) : movesOf(battle, selected)) : [];
  const targets = unit ? targetsOf(battle, selected) : [];
  // with the switch everything, without it only moves
  const undoAll = !!battle?.options.undoAll;
  const undoable = !!battle && canUndo(battle);
  const repairable = !!unit && canRepair(battle, selected);
  // a line can be aimed at any square along it
  const aimAt = square => (aiming ? targets.find(aim => aim.square === square || aim.path.includes(square)) : undefined);

  const choose = id => {
    setSelected(id);
    // one that has moved, or acted once of two, can only act
    const chosen = battle && unitOf(battle, id);
    setAiming(!!battle && (chosen?.walked || chosen?.once) ? targetsOf(battle, id).length > 0 : false);
  };

  // `plays` is false for what is taken back, and `waits` true for what has to be over before you go on
  const did = ({ state, events }, { plays = true, waits = false } = {}) =>
    setGame({ ...game, battle: state, log: [...game.log, ...events], step: plays ? { from: battle, to: state, events, waits } : null });

  // after an action the figure stays chosen if it has another, but not aiming: a double click would spend it
  const acted = done => {
    did(done);
    if (targetsOf(done.state, selected).length > 0 || movesOf(done.state, selected).length > 0) setAiming(false);
    else choose(null);
  };

  const act = {
    place(square) {
      did(place(battle, selected, square), { plays: false });
    },
    // the team is kept for the next battle
    swap(kind) {
      const done = swap(battle, selected, kind);
      setGame({ ...game, battle: done.state, step: null, team: done.state.units.filter(({ side }) => side === "figure").map(other => other.kind) });
      setSelected(done.id);
    },
    begin() {
      did(begin(battle), { waits: true });
      choose(null);
    },
    move(square) {
      const done = move(battle, selected, square);
      did(done);
      setAiming(targetsOf(done.state, selected).length > 0);
    },
    attack({ way, far }) {
      acted(attack(battle, selected, { way, far }));
    },
    repair() {
      acted(repair(battle, selected));
    },
    undo() {
      const done = undo(battle);
      did(done, { plays: false });
      // whose step it was can do something else at once
      setSelected(done.events[0].unit.id);
      setAiming(done.events[0].step === "action" && targetsOf(done.state, done.events[0].unit.id).length > 0);
    },
    undoTurn() {
      did(undoTurn(battle), { plays: false });
      choose(null);
    },
    endTurn() {
      did(endTurn(battle), { waits: true });
      choose(null);
    }
  };

  const click = square => {
    if (busy) return playing.skip();
    const aim = aimAt(square);
    const there = unitOn(battle, square);
    if (aim) act.attack(aim);
    else if (moves.includes(square)) act[placing ? "place" : "move"](square);
    else if (there?.side === "figure" && there.id !== selected) choose(there.id);
    else choose(null);
  };

  const figures = battle?.units.filter(({ side }) => side === "figure") ?? [];

  const keys = useRef(null);
  keys.current = key => {
    if (busy) return key === "escape" && playing.skip();
    const figure = figures[Number(key) - 1];
    if (figure) choose(figure.id);
    else if (key === "a" && targets.length > 0) setAiming(!aiming);
    else if (key === "r" && repairable) act.repair();
    else if (key === "z" && undoable) act.undo();
    else if (key === "escape") choose(null);
  };
  useEffect(() => {
    const onKeyDown = event => {
      if (event.target.matches?.("input, textarea, select") || event.ctrlKey || event.metaKey || event.altKey) return;
      keys.current(event.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const switches = SWITCHES.length > 0 && (
    <fieldset className="tac__switches">
      <legend>Not as in Into the Breach: the battle starts again</legend>
      {SWITCHES.map(({ key, name }) => (
        <label key={key}>
          <input
            type="checkbox"
            checked={game.on.includes(key)}
            onChange={event => restart(game.seed, { on: event.target.checked ? [...game.on, key] : game.on.filter(other => other !== key) })}
          />
          {name}
        </label>
      ))}
    </fieldset>
  );

  const seedForm = (
    <form
      className="tac__seed"
      onSubmit={event => {
        event.preventDefault();
        const seed = Number(typed);
        if (Number.isInteger(seed) && seed > 0) restart(seed);
      }}
    >
      <label>
        Battle{" "}
        <select value={game.map} onChange={event => restart(game.seed, { map: event.target.value })}>
          {Object.entries(config.maps).map(([key, { name }]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      <label>
        Seed <input inputMode="numeric" value={typed} onChange={event => setTyped(event.target.value)} />
      </label>
      <Button small type="submit">Restart</Button>
      <Button small onClick={() => restart(newSeed())}>New battle</Button>
    </form>
  );

  if (game.error) {
    return (
      <main className="page tac">
        <p role="alert">data/tactics.yaml cannot be played: {game.error}</p>
        {switches}
        {seedForm}
      </main>
    );
  }

  const aim = over === null ? undefined : aimAt(over);
  const tried = aim && preview(battle, selected, aim);
  const changes = tried && changesOf(tried.events);
  // with a preview, the attacks are shown as they would be after it
  const threats = threatsOf(tried?.state ?? battle);
  const ghosts = changes ? Object.entries(changes.to).map(([id, square]) => ({ unit: unitOf(battle, id), square })) : [];
  const pointed = over === null || tried ? undefined : unitOn(battle, over);

  // What both boards get:
  //   battle     the state to show, and tried what it would be after the attack that is aimed
  //   changes    what that would do, by unit and square (changesOf), and ghosts who would be where
  //   threats    what the enemies are about to do (threatsOf)
  //   moves, starts, targets    the squares to go to and to begin on, and what can be aimed at while `aiming`
  //   selected   the id of the chosen figure, over the square the pointer is on
  const view = { battle, tried, changes, ghosts, threats, moves, starts, targets, aim, aiming, selected, over, onClick: click, onOver: setOver };
  // beside the board nothing is told before it is seen
  const now = playing?.state ?? battle;
  const told = playing ? game.log.slice(0, game.log.length - game.step.events.length + playing.told) : game.log;

  return (
    <main className="page page--screen tac">
      {in3D ? (
        <Suspense fallback={<p className="tac__loading">Building the board…</p>}>
          <Board3D view={{ ...view, battle: now }} beat={playing?.beat ?? null} onFail={() => arenaBoard.set({ in3D: false })} />
        </Suspense>
      ) : (
        <FlatBoard view={view} />
      )}

      <aside className="tac__side">
        <header className="tac__state">
          <h1>{placing ? "Place your figures" : `Turn ${now.turn} of ${battle.options.turns}`}</h1>
          <p>City <Pips have={now.city} most={battle.options.city} /> <b>{now.city}</b></p>
        </header>

        <ul className="tac__goals" aria-label="Goals">
          {goalsOf(now).map(({ goal, text, now: stands }) => <li key={goal} className={`is-${stands}`}><Icon name="pod" />{text}{stands !== "open" && <span> ({stands})</span>}</li>)}
        </ul>

        {now.result ? (
          <p className={`tac__result tac__result--${now.result}`} role="status">
            {describe({ type: now.result })}
          </p>
        ) : (
          <div className="tac__figures">
            {now.units.filter(({ side }) => side === "figure").map((figure, i) => (
              <button key={figure.id} type="button" aria-pressed={figure.id === selected} disabled={busy} onClick={() => choose(figure.id)}>
                <img src={pictureOf(figure.kind)} alt="" />
                <span>
                  <strong><kbd>{i + 1}</kbd>{figure.name}</strong>
                  <small>{statusOf(now, figure)}</small>
                  {!now.result && lockedOn(now, figure).length > 0 && (
                    <small className="tac__locked">{lockedOn(now, figure).map(({ name }) => name).join(" and ")} locked on: moving does not help</small>
                  )}
                  {figure.rule && <small className="tac__rule">{figure.rule.about}</small>}
                </span>
                <Pips have={figure.health} most={figure.most} />
              </button>
            ))}
          </div>
        )}

        {placing && unit?.side === "figure" && (
          <div className="tac__team" role="group" aria-label={`In the place of ${unit.name}`}>
            {config.figures.map(kind => (
              <button key={kind} type="button" title={config.pieces[kind].name} aria-label={config.pieces[kind].name} disabled={figures.some(figure => figure.kind === kind)} onClick={() => act.swap(kind)}>
                <img src={pictureOf(kind)} alt="" />
              </button>
            ))}
          </div>
        )}
        {/* a battle lost by your own hand can still be taken back */}
        {placing && (
          <div className="tac__actions">
            <Button small primary onClick={act.begin}>Start</Button>
          </div>
        )}
        {!placing && (!now.result || undoable) && (
          <>
            <div className="tac__actions">
              <Button small on={aiming} disabled={busy || targets.length === 0} onClick={() => setAiming(!aiming)}><kbd>A</kbd>{unit?.side === "figure" ? unit.attack.name : "Attack"}</Button>
              <Button small disabled={busy || !repairable} onClick={act.repair}><kbd>R</kbd>Repair</Button>
              <Button small disabled={busy || !undoable} onClick={act.undo}><kbd>Z</kbd>{undoAll ? "Undo" : "Undo move"}</Button>
            </div>
            <div className="tac__actions">
              {busy ? <Button small primary onClick={playing.skip}>Skip</Button> : <Button small primary disabled={!!battle.result} onClick={act.endTurn}>End turn</Button>}
              <Button small disabled={busy || !canUndoTurn(battle)} onClick={act.undoTurn}>Undo turn{!undoAll && ` (${Math.max(0, battle.options.undoTurns - battle.turnsUndone)})`}</Button>
            </div>
          </>
        )}

        <section className="tac__log" ref={log} aria-label={tried ? "What it would do" : pointed ? "Who this is" : "What happened"}>
          {tried ? (
            <>
              <h2>It would do this</h2>
              {tried.events.map((event, i) => <p key={i}>{describe(event)}</p>)}
              {tried.events.some(({ type }) => type === "damaged") && battle.options.resist > 0 && (
                <p className="tac__chance">A building has a {Math.round(battle.options.resist * 100)}% chance to hold instead.</p>
              )}
            </>
          ) : pointed ? (
            <About state={battle} unit={pointed} />
          ) : placing && unit?.side === "figure" ? (
            <>
              <About state={battle} unit={unit} />
              <p className="tac__chance">Choose a blue square, or somebody else to go in this place.</p>
            </>
          ) : placing ? (
            <p>{config.maps[game.map].about} Choose a figure and then one of the blue squares, or somebody else to go instead. The enemies are where you see them; when you start they move and aim, and then it is your turn.</p>
          ) : (
            told.map((event, i) => (event.type === "turn" ? <h2 key={i}>{describe(event)}</h2> : <p key={i}>{describe(event)}</p>))
          )}
        </section>
        {switches}
        {seedForm}
        {canDraw3D() && (
          <div className="tac__actions">
            <Button small on={in3D} onClick={() => arenaBoard.set({ in3D: !in3D })}>{in3D ? "Flat board" : "3D board"}</Button>
            {in3D && <PauseButton />}
          </div>
        )}
        {in3D && <FigureCredits scenery />}
      </aside>
    </main>
  );
}
