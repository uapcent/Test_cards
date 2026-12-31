import { SIZE, buildingOn, enemiesOf, groundOn, holdersOf, landing, mountainOn, nameOf, unitOn, xOf, yOf } from "../../game/tactics/board.js";
import { unitOf } from "../../game/tactics/rules.js";
import { Change, Icon, Pips, pictureOf } from "./parts.jsx";
import { SQUARES, labelOf, statusesOf } from "./view.js";

// The board of the arena, flat. What it gets as `view` is said in ArenaPage.jsx, and Board3D.jsx gets the same.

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

// The ones there is no figure for
const DRAWN = {
  rock: <svg className="tac__drawn" viewBox="0 0 40 40"><path d="M6 32l4-15 10-9 11 6 4 18z" /><path className="is-dark" d="M20 8l-2 13 8 11h9l-4-18z" /></svg>,
  camp: <svg className="tac__drawn tac__camp" viewBox="0 0 40 40"><path d="M4 34L20 7l16 27z" /><path className="is-dark" d="M20 16l7 18H13z" /><path d="M20 7V2l8 2.500-8 2.500" /></svg>
};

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

export default function FlatBoard({ view }) {
  const { battle, tried, changes, threats, moves, starts, targets, aim, aiming, ghosts, selected, onClick, onOver } = view;
  const changeOf = key => changes && { hurt: changes.hurt[key], end: changes.end[key] };
  return (
    <div className="tac__board" role="group" aria-label="Board" onMouseLeave={() => onOver(null)}>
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
        return (
          <button
            key={square}
            type="button"
            className={names.filter(Boolean).join(" ")}
            aria-label={labelOf(view, square)}
            onClick={() => onClick(square)}
            onMouseEnter={() => onOver(square)}
            onFocus={() => onOver(square)}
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
  );
}
