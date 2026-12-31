import { useEffect, useRef, useState } from "react";
import { buildingOn, holdersOf, mountainOn, unitOn } from "../../../game/tactics/board.js";
import { prefersReducedMotion } from "../../../lib/hooks.js";
import { Change, Icon, Pips } from "../parts.jsx";
import { SQUARES, labelOf, statusesOf } from "../view.js";
import { houseHigh } from "./scenery.js";
import { createTable } from "./table.js";
import "./board3d.css";

// The board of the arena in 3D. It gets the same `view` as the flat one (see ArenaPage.jsx), and `beat`, what is happening just
// now (see playback.js). The board itself is drawn by table.js; what is written on it is plain HTML that follows it.
// The squares are also buttons nobody sees, for the keyboard and for who has the page read to them.
export default function Board3D({ view, beat, onFail }) {
  const { battle, changes, threats, moves, starts, targets, aim, aiming, ghosts, selected, over, onClick, onOver } = view;
  const canvas = useRef(null);
  const overlay = useRef(null);
  const table = useRef(null);
  const [failed, setFailed] = useState(false);
  // the table is made once, and what it calls is always the newest
  const calls = useRef(null);
  calls.current = { onClick, onOver };

  useEffect(() => {
    try {
      table.current = createTable(canvas.current, {
        overlay: overlay.current,
        calm: prefersReducedMotion(),
        onOver: square => calls.current.onOver(square),
        onPick: square => calls.current.onClick(square)
      });
    } catch (error) {
      console.warn("The browser gave no 3D canvas, so the flat board is shown", error);
      setFailed(true);
      onFail();
      return;
    }
    const onKeyDown = event => {
      if (event.target.matches?.("input, textarea, select") || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "q" || key === "e") table.current?.turn(key === "q" ? -1 : 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      table.current.dispose();
      table.current = null;
    };
  }, []);

  useEffect(() => {
    const pushes = Object.entries(changes?.to ?? {}).map(([id, to]) => [battle.units.find(unit => unit.id === id)?.squares[0], to]).filter(([from]) => from !== undefined);
    // while something happens there is nothing to choose
    const signs = beat ? {} : { threats, moves, starts, targets: aiming ? targets : [], aim, pushes, over, ghosts };
    table.current?.show(battle, { ...signs, beat, selected });
  });

  if (failed) return null;
  const changeOf = key => changes && { hurt: changes.hurt[key], end: changes.end[key] };
  const threatened = beat ? [] : [...new Set(threats.map(({ square }) => square))];
  const things = beat ? [] : [...battle.buildings, ...battle.mountains].map(({ square }) => square).filter(square => changes?.hurt[square]);
  // in front of whoever is there, but in the middle of an empty square, or it is behind the label of the next one
  const isTaken = square => !!(unitOn(battle, square) ?? buildingOn(battle, square) ?? mountainOn(battle, square));
  const heightOf = square => houseHigh(buildingOn(battle, square) ?? { health: 1 }) + 0.2;

  return (
    <div className="tac3" onMouseLeave={() => onOver(null)}>
      <canvas ref={canvas} className="tac3__canvas" aria-hidden="true" />
      <div ref={overlay} className="tac3__overlay" aria-hidden="true">
        {battle.units.filter(({ squares }) => squares.length > 0).map(unit => (
          <div key={unit.id} data-unit={unit.id} data-square={unit.squares[0]} data-up={1.6}>
            <span className={`tac3__tag tac3__tag--${unit.side}${unit.id === selected ? " is-selected" : ""}${unit.acted ? " is-done" : ""}`}>
              {!beat && !battle.result && unit.plan && <b>{unit.plan.order}</b>}
              <Pips have={unit.health} most={unit.most} />
              {statusesOf(unit).map(key => <Icon key={key} name={key} />)}
              {!beat && holdersOf(battle, unit).length > 0 && <em>held</em>}
              {!beat && <Change {...changeOf(unit.id)} />}
            </span>
          </div>
        ))}
        {things.map(square => (
          <div key={`thing ${square}`} data-square={square} data-up={mountainOn(battle, square) ? 1.9 : heightOf(square)}>
            <span className="tac3__tag tac3__tag--thing"><Change {...changeOf(square)} /></span>
          </div>
        ))}
        {threatened.map(square => (
          <div key={`hits ${square}`} data-square={square} data-up={0.1} data-near={isTaken(square) ? "" : undefined}>
            <span className="tac3__hits">
              {threats.filter(threat => threat.square === square).map(hit => <span key={hit.id}><b>{hit.order}</b>−{hit.amount}</span>)}
            </span>
          </div>
        ))}
      </div>
      <div className="tac3__keys" role="group" aria-label="Board" onBlur={() => onOver(null)}>
        {SQUARES.map(square => <button key={square} type="button" aria-label={labelOf(view, square)} onFocus={() => onOver(square)} onClick={() => onClick(square)} />)}
      </div>
      <div className="tac3__turns">
        <button type="button" aria-label="Turn the board to the left" title="Turn the board (Q)" onClick={() => table.current?.turn(-1)}>↺ <kbd>Q</kbd></button>
        <button type="button" aria-label="Turn the board to the right" title="Turn the board (E)" onClick={() => table.current?.turn(1)}><kbd>E</kbd> ↻</button>
      </div>
    </div>
  );
}
