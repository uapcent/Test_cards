import { useEffect, useRef, useState } from "react";
import config from "../../../data/tactics.yaml";
import { Button } from "../../components/ui/ui.jsx";
import { resolveImage } from "../../data/collection.js";
import { SIZE, buildingOn, damageOf, enemiesOf, groundOn, holdersOf, inSmoke, inWater, landing, lockedOn, mountainOn, nameOf, unitOn, xOf, yOf } from "../../game/tactics/board.js";
import { feltBy } from "../../game/tactics/effects.js";
import { goalsOf } from "../../game/tactics/goals.js";
import { describe } from "../../game/tactics/log.js";
import {
  attack, begin, canRepair, canUndo, canUndoTurn, createBattle, endTurn, move, movesOf, place, preview, repair, startsOf, swap, targetsOf, undo, undoTurn, unitOf
} from "../../game/tactics/rules.js";
import "./arena.css";

// The test arena of the tactics game: one battle on a flat board. Local only. It draws a state and asks the rules for the
// next one; it knows no rule itself. What it is for is in docs/tactics-prototype.md.

const SQUARES = Array.from({ length: SIZE * SIZE }, (_, square) => square);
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

const pictureOf = kind => resolveImage(config.pieces[kind].picture ?? kind);

const GROUNDS = {
  water: "water: enemies drown, your figures cannot attack from it",
  lava: "lava: like water, and it burns",
  chasm: "a hole: whoever falls is gone",
  forest: "forest: burns when it is hit",
  sand: "sand: turns to smoke when it is hit",
  ice: "ice: a hit cracks it, and another breaks it",
  cracked: "cracked ice: the next hit breaks it"
};
const AURAS = { health: "The others have 1 more health while he lives", heal: "The others get 1 health back each turn while he lives", armor: "Attacks do 1 less to the others while he lives", explode: "The others explode when they are destroyed while he lives" };
const STATUS = { fire: "on fire", acid: "in acid", frozen: "frozen", boosted: "stronger next time" };
const statusesOf = unit => Object.keys(STATUS).filter(key => unit[key]);

// What each enemy is about to do, for every square it damages: { id, order, way, square, path, amount }, the path being what
// its line crosses. Nothing any more once the battle is over.
const threatsOf = state =>
  enemiesOf(state).flatMap(enemy => {
    const hit = !state.result && enemy.plan && landing(state, enemy, enemy.plan);
    if (!hit) return [];
    return damageOf(state, enemy, enemy.plan).map(({ square, amount }) => {
      const there = unitOn(state, square);
      const path = square === hit.square ? hit.path : [];
      return { id: enemy.id, order: enemy.plan.order, way: enemy.plan.way, square, path, amount: there ? feltBy(state, there, amount) : amount };
    });
  });

// In words on the board: how it ends for a unit
const END = { killed: "destroyed", drowned: "drowns", down: "knocked out", locked: "locks on", shielded: "shield breaks", armored: "no damage", fell: "falls", flipped: "turns around", thawed: "ice breaks", frozen: "frozen", burns: "on fire", acid: "acid", cancelled: "no attack" };

// What an attack would do, by unit and by square, to draw it on the board
function changesOf(events) {
  const changes = { hurt: {}, to: {}, end: {} };
  const add = (key, amount) => (changes.hurt[key] = (changes.hurt[key] ?? 0) + amount);
  for (const event of events) {
    if (event.type === "hurt") add(event.unit.id, event.amount);
    if (event.type === "damaged") add(event.square, event.amount);
    if (["cracked", "crumbled"].includes(event.type)) add(event.square, 1);
    if (["pushed", "thrown", "pulled", "rushed"].includes(event.type)) changes.to[event.unit.id] = event.to;
    if (event.type in END) changes.end[event.unit.id] = event.type;
  }
  return changes;
}

// The way each enemy came since your last turn, while it is still where that took it, whom it holds and whom it is locked on to
function Walks({ state }) {
  const at = square => [xOf(square) + 0.5, yOf(square) + 0.5];
  const walks = enemiesOf(state).filter(({ path, squares }) => path?.length > 1 && path.at(-1) === squares[0]);
  const between = (enemy, id) => [enemy, unitOf(state, id)].map(({ squares }) => at(squares[0]));
  const holds = enemiesOf(state).flatMap(enemy => enemy.holds.map(id => between(enemy, id)));
  const locks = enemiesOf(state).filter(enemy => enemy.plan?.at && landing(state, enemy, enemy.plan)).map(enemy => between(enemy, enemy.plan.at));
  return (
    <svg className="tac__walks" viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
      <defs>
        <marker id="tac-arrow" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0l6 3-6 3z" />
        </marker>
      </defs>
      {walks.map(({ id, path }) => {
        const points = path.map(at);
        // it ends at the rim of the picture
        const [[fromX, fromY], [x, y]] = points.slice(-2);
        points[points.length - 1] = [x - (x - fromX) * 0.42, y - (y - fromY) * 0.42];
        return (
          <g key={id}>
            <circle cx={points[0][0]} cy={points[0][1]} r="0.09" />
            <polyline points={points.join(" ")} markerEnd="url(#tac-arrow)" />
          </g>
        );
      })}
      {/* from rim to rim */}
      {holds.map(([[x, y], [toX, toY]]) => {
        const [dx, dy] = [(toX - x) * 0.34, (toY - y) * 0.34];
        return <path key={`${x} ${y}`} className="tac__hold" d={`M${x + dx} ${y + dy}L${toX - dx} ${toY - dy}`} />;
      })}
      {locks.map(([[x, y], [toX, toY]]) => {
        const far = Math.hypot(toX - x, toY - y);
        const [dx, dy] = [((toX - x) / far) * 0.4, ((toY - y) / far) * 0.4];
        return (
          <g key={`${x} ${y}`} className="tac__lock">
            <path d={`M${x + dx} ${y + dy}L${toX - dx} ${toY - dy}`} />
            <circle cx={toX} cy={toY} r="0.44" />
            <path d={`M${toX - 0.5} ${toY}h.14M${toX + 0.5} ${toY}h-.14M${toX} ${toY - 0.5}v.14M${toX} ${toY + 0.5}v-.14`} />
          </g>
        );
      })}
    </svg>
  );
}

function Pips({ have, most }) {
  return (
    <span className="tac__pips" role="img" aria-label={`${have} of ${most} health`}>
      {Array.from({ length: most }, (_, i) => <i key={i} className={i < have ? "is-full" : ""} />)}
    </span>
  );
}

// The ones there is no figure for
const DRAWN = {
  rock: <svg className="tac__drawn" viewBox="0 0 40 40"><path d="M6 32l4-15 10-9 11 6 4 18z" /><path className="is-dark" d="M20 8l-2 13 8 11h9l-4-18z" /></svg>,
  camp: <svg className="tac__drawn tac__camp" viewBox="0 0 40 40"><path d="M4 34L20 7l16 27z" /><path className="is-dark" d="M20 16l7 18H13z" /><path d="M20 7V2l8 2.500-8 2.500" /></svg>
};

const ICONS = {
  fire: "M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9z",
  smoke: "M6 18a4 4 0 0 1 0-8 5 5 0 0 1 9-3 4.500 4.500 0 0 1 4 11z",
  acid: "M12 2c3 5 6 8 6 12a6 6 0 0 1-12 0c0-4 3-7 6-12z",
  frozen: "M11 2h2v5l4-3 1 2-4 3 5 0v2h-5l4 3-1 2-4-3v5h-2v-5l-4 3-1-2 4-3H5V9h5L6 6l1-2 4 3z",
  boosted: "M12 2l7 9h-4v10H9V11H5z",
  pod: "M12 2l3 7 7 .500-5.500 4.500 2 7.500-6.500-4-6.500 4 2-7.500L2 9.500 9 9z",
  strike: "M14 1L5 13h6l-2 10 10-13h-6z"
};
const Icon = ({ name }) => <svg className={`tac__icon tac__icon--${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;

function Piece({ unit, order, selected, held, change, ghost }) {
  const names = ["tac__piece", `tac__piece--${unit.side}`, unit.down && "is-down", unit.strong && "is-strong", unit.frozen && "is-frozen", unit.acted && "is-done", unit.shield && "is-shielded", held && "is-held", selected && "is-selected", ghost && "is-ghost"];
  return (
    <span className={names.filter(Boolean).join(" ")}>
      {DRAWN[unit.kind] ?? <img src={pictureOf(unit.kind)} alt="" draggable="false" />}
      {!ghost && statusesOf(unit).length > 0 && <span className="tac__statuses">{statusesOf(unit).map(key => <Icon key={key} name={key} />)}</span>}
      {!ghost && <Pips have={unit.health} most={unit.most} />}
      {order && <b className="tac__order">{order}</b>}
      {!ghost && change && <Change {...change} />}
    </span>
  );
}

const Change = ({ hurt, end }) => (hurt || end ? <em className="tac__change">{[hurt && `−${hurt}`, END[end]].filter(Boolean).join(" ")}</em> : null);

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
  }, [game.log]);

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

  const did = ({ state, events }) => setGame({ ...game, battle: state, log: [...game.log, ...events] });

  // after an action the figure stays chosen if it has another, but not aiming: a double click would spend it
  const acted = done => {
    did(done);
    if (targetsOf(done.state, selected).length > 0 || movesOf(done.state, selected).length > 0) setAiming(false);
    else choose(null);
  };

  const act = {
    place(square) {
      did(place(battle, selected, square));
    },
    // the team is kept for the next battle
    swap(kind) {
      const done = swap(battle, selected, kind);
      setGame({ ...game, battle: done.state, team: done.state.units.filter(({ side }) => side === "figure").map(other => other.kind) });
      setSelected(done.id);
    },
    begin() {
      did(begin(battle));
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
      did(done);
      // whose step it was can do something else at once
      setSelected(done.events[0].unit.id);
      setAiming(done.events[0].step === "action" && targetsOf(done.state, done.events[0].unit.id).length > 0);
    },
    undoTurn() {
      did(undoTurn(battle));
      choose(null);
    },
    endTurn() {
      did(endTurn(battle));
      choose(null);
    }
  };

  const click = square => {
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
  const changeOf = key => changes && { hurt: changes.hurt[key], end: changes.end[key] };
  const ghosts = changes ? Object.entries(changes.to).map(([id, square]) => ({ unit: unitOf(battle, id), square })) : [];
  const pointed = over === null || tried ? undefined : unitOn(battle, over);

  return (
    <main className="page page--screen tac">
      <div className="tac__board" role="group" aria-label="Board" onMouseLeave={() => setOver(null)}>
        {SQUARES.map(square => {
          const here = unitOn(battle, square);
          const building = buildingOn(battle, square);
          const mountain = mountainOn(battle, square);
          const held = !!here && holdersOf(battle, here).length > 0;
          const hits = threats.filter(threat => threat.square === square);
          const crossing = threats.filter(threat => threat.path.includes(square));
          const marked = battle.marks.includes(square);
          const ground = groundOn(battle, square);
          const [burns, smoked, acid] = [battle.fire, battle.smoke, battle.acid].map(list => list.includes(square));
          const strikes = !!battle.hazard?.squares.includes(square) && !battle.result;
          const valued = battle.asset === square && !!building;
          const names = [
            "tac__square",
            ground && `is-${ground}`,
            burns && "is-burning",
            acid && "is-acid",
            smoked && "is-smoked",
            strikes && "is-struck",
            starts.includes(square) && "is-start",
            moves.includes(square) && "is-move",
            aiming && targets.some(target => target.square === square) && "is-target",
            aiming && targets.some(target => target.path.includes(square)) && "is-path",
            aim?.square === square && "is-aimed",
            hits.length > 0 && "is-threatened"
          ];
          const label = [
            nameOf(square),
            here && [`${here.name}, ${here.health} health${here.shield ? " and a shield" : ""}`, ...statusesOf(here).map(key => STATUS[key])].join(", "),
            held && "held",
            here && lockedOn(battle, here).length > 0 && "locked on to",
            building && `building, ${building.health} health${building.frozen ? ", frozen" : ""}${valued ? ", the marked one" : ""}`,
            mountain && `mountain, stands ${mountain.health} more ${mountain.health === 1 ? "hit" : "hits"}`,
            GROUNDS[ground],
            burns && "burning",
            smoked && "smoke",
            acid && "acid",
            strikes && `${battle.hazard.kind} will strike here`,
            battle.pod === square && "the golden weapon",
            marked && "an enemy comes up here",
            starts.includes(square) && "a figure can start here",
            ...hits.map(hit => `attack ${hit.order}, ${hit.amount} damage`)
          ];
          return (
            <button
              key={square}
              type="button"
              className={names.filter(Boolean).join(" ")}
              aria-label={label.filter(Boolean).join(", ")}
              onClick={() => click(square)}
              onMouseEnter={() => setOver(square)}
              onFocus={() => setOver(square)}
            >
              <small>{nameOf(square)}</small>
              {marked && <span className="tac__mark" />}
              {burns && <Icon name="fire" />}
              {smoked && <Icon name="smoke" />}
              {strikes && <span className="tac__strike"><Icon name={battle.hazard.kind === "snow" ? "frozen" : "strike"} /></span>}
              {battle.pod === square && <Icon name="pod" />}
              {crossing.map(({ id, way }) => <span key={id} className={`tac__line tac__line--${way}`} />)}
              {building && (
                <span className={`tac__building${building.frozen ? " is-frozen" : ""}${building.shield ? " is-shielded" : ""}${valued ? " is-asset" : ""}`}>
                  <svg viewBox="0 0 40 40" aria-hidden="true">
                    <path d="M6 38V14l14-9 14 9v24z" />
                    <path className="tac__windows" d="M12 18h5v5h-5zM23 18h5v5h-5zM12 27h5v5h-5zM23 27h5v11h-5z" />
                  </svg>
                  <Pips have={building.health} most={battle.options.building} />
                  <Change {...changeOf(square)} />
                </span>
              )}
              {mountain && (
                <span className="tac__building tac__mountain">
                  <svg viewBox="0 0 40 40" aria-hidden="true">
                    <path d="M2 37L15 8l7 11 4-6 12 24z" />
                    <path className="tac__snow" d="M15 8l5.300 8.300-3.300 3-2.500-3-4 1.500z" />
                    {mountain.health < battle.options.mountain && <path className="tac__crack" d="M17 19l-3 6 5 4-3 8M26 20l2 7-4 4" />}
                  </svg>
                  <Pips have={mountain.health} most={battle.options.mountain} />
                  <Change {...changeOf(square)} />
                </span>
              )}
              {here && <Piece unit={here} held={held} order={battle.result ? null : here.plan?.order} selected={here.id === selected} change={changeOf(here.id)} />}
              {ghosts.filter(ghost => ghost.square === square).map(ghost => <Piece key={ghost.unit.id} unit={ghost.unit} ghost />)}
              {hits.length > 0 && (
                <span className="tac__hits">
                  {hits.map(hit => <span key={hit.id}><b>{hit.order}</b>−{hit.amount}</span>)}
                </span>
              )}
            </button>
          );
        })}
        {!battle.result && <Walks state={tried?.state ?? battle} />}
      </div>

      <aside className="tac__side">
        <header className="tac__state">
          <h1>{placing ? "Place your figures" : `Turn ${battle.turn} of ${battle.options.turns}`}</h1>
          <p>City <Pips have={battle.city} most={battle.options.city} /> <b>{battle.city}</b></p>
        </header>

        <ul className="tac__goals" aria-label="Goals">
          {goalsOf(battle).map(({ goal, text, now }) => <li key={goal} className={`is-${now}`}><Icon name="pod" />{text}{now !== "open" && <span> ({now})</span>}</li>)}
        </ul>

        {battle.result ? (
          <p className={`tac__result tac__result--${battle.result}`} role="status">
            {describe({ type: battle.result })}
          </p>
        ) : (
          <div className="tac__figures">
            {figures.map((figure, i) => (
              <button key={figure.id} type="button" aria-pressed={figure.id === selected} onClick={() => choose(figure.id)}>
                <img src={pictureOf(figure.kind)} alt="" />
                <span>
                  <strong><kbd>{i + 1}</kbd>{figure.name}</strong>
                  <small>{statusOf(battle, figure)}</small>
                  {!battle.result && lockedOn(battle, figure).length > 0 && (
                    <small className="tac__locked">{lockedOn(battle, figure).map(({ name }) => name).join(" and ")} locked on: moving does not help</small>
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
        {!placing && (!battle.result || undoable) && (
          <>
            <div className="tac__actions">
              <Button small on={aiming} disabled={targets.length === 0} onClick={() => setAiming(!aiming)}><kbd>A</kbd>{unit?.side === "figure" ? unit.attack.name : "Attack"}</Button>
              <Button small disabled={!repairable} onClick={act.repair}><kbd>R</kbd>Repair</Button>
              <Button small disabled={!undoable} onClick={act.undo}><kbd>Z</kbd>{undoAll ? "Undo" : "Undo move"}</Button>
            </div>
            <div className="tac__actions">
              <Button small primary disabled={!!battle.result} onClick={act.endTurn}>End turn</Button>
              <Button small disabled={!canUndoTurn(battle)} onClick={act.undoTurn}>Undo turn{!undoAll && ` (${Math.max(0, battle.options.undoTurns - battle.turnsUndone)})`}</Button>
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
            game.log.map((event, i) => (event.type === "turn" ? <h2 key={i}>{describe(event)}</h2> : <p key={i}>{describe(event)}</p>))
          )}
        </section>
        {switches}
        {seedForm}
      </aside>
    </main>
  );
}
