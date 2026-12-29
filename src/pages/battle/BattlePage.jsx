import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { battleConfig as config, battleDefs as defs, battleIcons as ICONS, ninjagoArt, statusText } from "../../data/battle.js";
import { rewardChoices } from "../../lib/battleCards.js";
import { LANES, createBattle, pileSizes, playCard, validTargets, wait } from "../../lib/battleEngine.js";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { strike } from "../../lib/figureSound.js";
import { playUi } from "../../lib/sound.js";
import { canDraw3D } from "../../lib/webgl.js";
import PauseButton from "../../components/PauseButton.jsx";
import { Button, PageHeader } from "../../components/ui/ui.jsx";
import { HandCard, UnitTile } from "./BattleCard.jsx";
import "./battle.css";

const STARTER = config.starters.ninja;

// The 3D library and the models are only fetched once a fight is shown with them. A browser
// that cannot draw 3D gets the flat board and no button. See docs/figures-3d.md.
const Board3D = lazy(() => import("./three/Board3D.jsx"));

// Several things can happen in one frame. Only the weightiest is heard, so that a blow that
// also poisons does not turn into a chord.
const LOUDEST = ["hit", "block", "heal", "place", "status", "act"];
function playLoudest(fx) {
  const kind = LOUDEST.find(name => fx.some(entry => entry.kind === name));
  if (kind) playUi(kind);
}
// `before` is the state it changes: whoever falls is no longer in the new one
function playFrame({ fx, state }, before) {
  const attack = fx.find(entry => entry.kind === "act");
  if (!attack) return playLoudest(fx);
  const who = ({ uid }) => {
    const unit = state.units[uid] ?? before.units[uid];
    return unit && { id: unit.defId, name: unit.name };
  };
  const struck = fx.find(entry => entry.kind === "hit") ?? fx.find(entry => entry.kind === "block");
  const falls = Object.keys(before.units).some(uid => !state.units[uid]);
  strike({ by: who(attack), on: struck && who(struck), lands: 0.15, outcome: struck?.kind ?? null, falls, apart: falls }, () => playLoudest(fx));
}

// The battle prototype: open the starter pack, fight the run's encounters in order, pick
// a card after each win. Nothing is saved, like the packs.
export default function BattlePage() {
  const [run, setRun] = useState({ phase: "intro", deck: STARTER.cards, fight: 0, choices: [] });
  const [in3D, setIn3D] = useState(canDraw3D);

  const startFight = (deck, fight) => setRun({ phase: "fight", deck, fight, choices: [] });
  const onFightEnd = result => {
    playUi(result === "lost" ? "defeat" : "victory");
    if (result === "lost") setRun(current => ({ ...current, phase: "lost" }));
    else if (run.fight === config.run.length - 1) setRun(current => ({ ...current, phase: "won" }));
    else setRun(current => ({ ...current, phase: "reward", choices: rewardChoices(config, current.deck) }));
  };

  return (
    <main className="battle" style={{ "--art": ninjagoArt ? `url("${ninjagoArt}")` : "none" }}>
      {/* a fight needs the height: the hand has to stay in sight */}
      {run.phase !== "fight" && <PageHeader route="battle" />}
      {run.phase === "intro" && <Intro onStart={() => startFight(STARTER.cards, 0)} />}
      {run.phase === "fight" && (
        <Fight key={run.fight} deck={run.deck} encounter={config.run[run.fight]} onEnd={onFightEnd} in3D={in3D} onView={setIn3D} />
      )}
      {run.phase === "reward" && (
        <Reward
          choices={run.choices}
          onPick={id => startFight(id ? [...run.deck, id] : run.deck, run.fight + 1)}
          next={config.run[run.fight + 1]}
        />
      )}
      {(run.phase === "won" || run.phase === "lost") && (
        <div className="battle__panel battle__end">
          <h2>{run.phase === "won" ? "Garmadon is defeated" : "Sensei Wu has fallen"}</h2>
          <p>
            {run.phase === "won"
              ? `The run is over, with a deck of ${run.deck.length} cards.`
              : `You fell in fight ${run.fight + 1} of ${config.run.length}: ${config.run[run.fight].name}.`}
          </p>
          <Button primary onClick={() => setRun({ phase: "intro", deck: STARTER.cards, fight: 0, choices: [] })}>
            New run
          </Button>
        </div>
      )}
    </main>
  );
}

// The starter pack, opened: the leader known beforehand, then the cards of its theme
function Intro({ onStart }) {
  const [open, setOpen] = useState(false);
  const leader = defs[STARTER.leader];
  return (
    <div className="battle__panel battle__intro">
      <h2>Lead the ninja</h2>
      <p className="battle__lede">
        A prototype. Lead {leader.name}'s ninja through {config.run.length} fights: {config.run.map(fight => fight.name).join(", then ")}. Play one card
        a turn; every figure attacks when its {ICONS.counter} reaches zero. Play a ninja on the same ninja to change disguise: the
        health and attack stay, the ability changes.
      </p>
      {!open ? (
        <button type="button" className="battle__pack" data-sound="none" onClick={() => { playUi("victory"); setOpen(true); }}>
          <span>{STARTER.name}</span>
          <small>Starter pack · {STARTER.cards.length} cards · tap to open</small>
        </button>
      ) : (
        <>
          <div className="battle__reveal">
            <div className="battle__reveal-card" style={{ "--i": 0 }}>
              <HandCard def={leader} />
            </div>
            {STARTER.cards.map((id, index) => (
              <div key={index} className="battle__reveal-card" style={{ "--i": index + 1 }}>
                <HandCard def={defs[id]} />
              </div>
            ))}
          </div>
          <Button primary onClick={onStart}>
            Fight: {config.run[0].name}
          </Button>
        </>
      )}
    </div>
  );
}

function Reward({ choices, onPick, next }) {
  return (
    <div className="battle__panel">
      <h2>Victory</h2>
      <p className="battle__lede">Choose a card for your deck. Next: {next.name}.</p>
      <div className="battle__choices">
        {choices.map(id => (
          <HandCard key={id} def={defs[id]} onClick={() => onPick(id)} />
        ))}
      </div>
      <Button onClick={() => onPick(null)}>
        Skip
      </Button>
    </div>
  );
}

// One fight. The engine returns a frame per event; they are played back one by one,
// and the hand is locked until the last has shown.
function Fight({ deck, encounter, onEnd, in3D, onView }) {
  const [state, setState] = useState(() => createBattle({ defs, leader: STARTER.leader, deck, encounter }));
  const [queue, setQueue] = useState([]);
  const [frame, setFrame] = useState({ n: 0, fx: [], text: `${encounter.name}. Your turn.` });
  const [selected, setSelected] = useState(null);
  const [inspect, setInspect] = useState(null);
  const [log, setLog] = useState([]);
  const ended = useRef(false);
  const endTimer = useRef(null);
  // leaving the page during the pause after the last blow must not end a fight no one sees
  useEffect(() => () => clearTimeout(endTimer.current), []);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  const busy = queue.length > 0;

  useEffect(() => {
    if (queue.length === 0) return;
    const delay = prefersReducedMotion() ? 120 : queue[0].fx.length ? 520 : 260;
    const timer = setTimeout(() => {
      const [next, ...rest] = queue;
      playFrame(next, state);
      setState(next.state);
      setFrame(current => ({ n: current.n + 1, fx: next.fx, text: next.text }));
      setLog(current => [next.text, ...current].slice(0, 30));
      setQueue(rest);
    }, delay);
    return () => clearTimeout(timer);
  }, [queue]);

  useEffect(() => {
    if (state.over && !busy && !ended.current) {
      ended.current = true;
      endTimer.current = setTimeout(() => onEndRef.current(state.over), 1200);
    }
  }, [state.over, busy]);

  const targets = useMemo(() => (selected === null || busy ? [] : validTargets(state, defs, selected)), [state, selected, busy]);

  const play = slot => {
    if (selected === null) return;
    const { frames } = playCard(state, defs, selected, slot);
    setSelected(null);
    setQueue(frames);
  };

  const fxFor = uid => frame.fx.filter(entry => entry.uid === uid);
  const piles = pileSizes(state);
  const targetAt = ({ side, row, lane }) => side === "player" && targets.some(t => t.row === row && t.lane === lane);
  const isDisguise = defs[state.player.hand[selected]]?.kind === "unit";

  const renderSide = side => {
    const rows = side === "enemy" ? [1, 0] : [0, 1];
    return (
      <div className={`side side--${side}`}>
        {rows.map(row => (
          <div key={row} className={`side__row side__row--${row === 0 ? "front" : "back"}`}>
            {Array.from({ length: LANES }, (_, lane) => {
              const unit = state.units[state.sides[side].grid[row][lane]];
              const target = targetAt({ side, row, lane });
              const fx = unit ? fxFor(unit.uid) : [];
              const disguise = target && unit && isDisguise;
              return (
                <div
                  key={lane}
                  className={`slot${target ? " slot--target" : ""}${disguise ? " slot--disguise" : ""}`}
                  onClick={target ? () => play({ row, lane }) : undefined}
                  data-sound="none"
                  role={target ? "button" : undefined}
                  aria-label={target ? `Play on ${row === 0 ? "front" : "back"} row, lane ${lane + 1}` : undefined}
                >
                  {unit ? (
                    <UnitTile
                      key={fx.length ? `${unit.uid}-${frame.n}` : unit.uid}
                      unit={unit}
                      fx={fx}
                      frameKey={frame.n}
                      onHover={setInspect}
                    />
                  ) : state.sides[side].bones[row][lane] ? (
                    <span className="slot__bones" title="Bones: Garmadon can raise a Skeleton here">
                      🦴
                    </span>
                  ) : null}
                  {disguise && <span className="slot__tag">Disguise</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="fight">
      <header className="fight__bar">
        <div>
          <h2>{encounter.name}</h2>
          <span className="fight__meta">
            Turn {state.turn} · enemy deck {piles.enemyDeck} · your draw pile {piles.draw} · discard {piles.discard}
          </span>
        </div>
        <p className="fight__text" aria-live="polite">
          {frame.text}
        </p>
        {in3D && <PauseButton />}
        {canDraw3D() && <Button onClick={() => onView(!in3D)}>{in3D ? "Flat board" : "3D board"}</Button>}
        <Button disabled={busy || !!state.over} onClick={() => setQueue(wait(state, defs).frames)}>
          Wait
        </Button>
      </header>

      <div className="fight__main">
        {in3D ? (
          <Suspense fallback={null}>
            <Board3D state={state} frame={frame} targetAt={targetAt} isDisguise={isDisguise} onPlay={play} onHover={setInspect} onFail={() => onView(false)} />
          </Suspense>
        ) : (
          <div className="board">
            {renderSide("enemy")}
            <div className="board__line" />
            {renderSide("player")}
          </div>
        )}
        <Inspector inspect={inspect} log={log} />
      </div>

      <div className="hand" aria-label="Your hand">
        {state.player.hand.map((id, index) => (
          <HandCard
            key={`${id}-${index}`}
            def={defs[id]}
            selected={selected === index}
            disabled={busy || !!state.over}
            onClick={() => setSelected(selected === index ? null : index)}
            onHover={setInspect}
          />
        ))}
        {state.player.hand.length === 0 && <p className="hand__empty">No cards in hand.</p>}
      </div>
    </div>
  );
}

// What the pointer is on: a unit's ability, statuses and gear, or a card's text
function Inspector({ inspect, log }) {
  const unit = inspect?.unit;
  const def = inspect?.def;
  return (
    <aside className="inspector">
      {unit && (
        <>
          <h2>
            {unit.leader && `${ICONS.leader} `}
            {unit.name}
          </h2>
          {unit.label && <p className="inspector__label">{unit.label}</p>}
          <p>{unit.ability?.text || "No ability."}</p>
          {unit.phase2 && !unit.enraged && (
            <p className="inspector__phase">
              <b>At half health:</b> {unit.phase2.text}
            </p>
          )}
          {unit.gear.map((gear, index) => (
            <p key={index}>
              {gear.icon} <b>{gear.name}.</b> {gear.text}
            </p>
          ))}
          {Object.entries(unit.status)
            .filter(([, value]) => value > 0)
            .map(([key, value]) => (
              <p key={key} className="inspector__status">
                {ICONS[key]} <b>
                  {key} {value}:
                </b>{" "}
                {statusText[key]}
              </p>
            ))}
        </>
      )}
      {def && (
        <>
          <h2>{def.name}</h2>
          {def.label && <p className="inspector__label">{def.label}</p>}
          <p>{def.kind === "gear" ? def.text : def.ability?.text || "No ability."}</p>
          {def.disguise && <p className="inspector__hint">Play it on {def.name} already on the board to change disguise.</p>}
        </>
      )}
      {!unit && !def && <p className="inspector__hint">Point at a figure or a card to read it.</p>}
      <ul className="inspector__log" aria-label="What happened, newest first">
        {log.slice(0, 8).map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </aside>
  );
}

