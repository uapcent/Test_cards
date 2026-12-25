import { useEffect, useMemo, useRef, useState } from "react";
import { battleDefs } from "../../data/battle.js";
import { cardPool } from "../../data/cardPool.js";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { buildUp } from "../../lib/three/build.js";
import { loadFigureIndex, readFigureIndexAgain } from "../../lib/figureIndex.js";
import { createModel, forgetModel, timesFurther } from "../../lib/three/figures.js";
import { PERSONALITIES } from "../../lib/three/personalities.js";
import { MOVES, POSES } from "../../lib/three/poses.js";
import { createStage } from "../../lib/three/stage.js";
import { cheerOf, idleOf, STYLES } from "../../lib/three/weapons.js";
import FigureMarks from "./FigureMarks.jsx";
import FigureTextures from "./FigureTextures.jsx";
import { useFigureMarks } from "./figureMarks.js";
import "./editor.css";
import "./figures3d.css";

// Looking over the 3D figures one by one, next to the real picture. Local only; the models
// come from `npm run figures-3d`. See docs/figures-3d.md.

const cards = new Map(cardPool.map(card => [card.id, card]));
// what a note means, the ones worth a look first
const NOTES = {
  missing: "Missing",
  standIn: "Stand-in",
  plain: "Without its print",
  photo: "Print from a photo"
};
const SHOWN = {
  all: () => true,
  marked: figure => figure.marked,
  "not exact": figure => figure.looks > 0 || figure.error
};
const LOOKS_WRONG = ["missing", "standIn", "plain"];
const VIEWS = { front: [2.2, 3, 9], back: [-2.2, 3, -9], side: [9.4, 2.6, 0.5], above: [2, 9, 4.5] };

// #/figures-3d?id=njo0009 opens on that one
const askedFigure = () => new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("id");

export default function Figures3dPage() {
  const [index, setIndex] = useState(null);
  const [id, setId] = useState(null);
  const [show, setShow] = useState("all");
  const { marks } = useFigureMarks();
  // counts the times models were built again from this page
  const [builds, setBuilds] = useState(0);
  // kept in the address, so that it is still open after a reload
  const choose = next => {
    setId(next);
    window.history.replaceState(null, "", `#/figures-3d?id=${encodeURIComponent(next)}`);
  };

  useEffect(() => {
    loadFigureIndex().then(found => {
      setIndex(found);
      const asked = askedFigure();
      setId(found[asked] ? asked : (Object.keys(found)[0] ?? null));
    });
  }, []);
  const rebuilt = ids => {
    ids.forEach(forgetModel);
    readFigureIndexAgain().then(found => {
      setIndex(found);
      setBuilds(value => value + 1);
    });
  };

  const figures = useMemo(
    () =>
      Object.entries(index ?? {}).map(([key, entry]) => {
        const card = cards.get(key);
        const looks = (entry.notes ?? []).filter(note => LOOKS_WRONG.includes(note.kind)).length;
        return { id: key, ...entry, name: card?.name ?? battleDefs[key]?.name ?? key, label: card?.label, image: card?.cutout, looks, marked: !!marks[key] };
      }),
    [index, marks]
  );
  // the open one stays in the list when its last mark goes
  const shown = figures.filter(figure => SHOWN[show](figure) || figure.id === id);
  const open = figures.find(figure => figure.id === id);
  const flat = figures.filter(figure => figure.flat).length;
  const exact = figures.filter(figure => figure.looks === 0 && !figure.error && !figure.flat).length;

  return (
    <main className="ed">
      <header className="ed-header">
        <div>
          <h1>
            3D figures <span className="ed-badge">local only</span>
          </h1>
          <p>
            The figures rebuilt from LDraw parts, next to the real ones. Corrections go in <code>scripts/figures3d.yaml</code>, followed by{" "}
            <code>npm run figures-3d</code>; who stands how is in <code>data/personalities.yaml</code>. A figure marked <code>flat</code> there keeps its picture.
          </p>
        </div>
      </header>

      {index && figures.length === 0 && (
        <p className="ed-hint">
          Nothing has been built yet. Run <code>npm run figures-3d</code>, then reload this page.
        </p>
      )}
      {open && (
        <>
          <p className="ed-summary">
            <b>{figures.length}</b> figures, <b>{exact}</b> with every part, <b>{figures.length - exact - flat}</b> with a part missing or replaced, <b>{flat}</b> that keep their picture. <b>{Object.keys(marks).length}</b> marked.
          </p>
          <div className="ed-split">
            <div className="ed-side">
              <Choices label="Show" options={Object.keys(SHOWN)} value={show} onPick={setShow} />
              <ul className="ed-list ed-list--tall">
                {shown.map(figure => (
                  <li key={figure.id}>
                    <button type="button" className={figure.id === id ? "is-on" : ""} onClick={() => choose(figure.id)}>
                      <span>
                        {figure.name} <small>{figure.id}</small>
                      </span>
                      {figure.marked && <b className="f3__mark" title="Marked by hand">✕</b>}
                      {(figure.looks > 0 || figure.error) && <i className="ed-dot" title="Has a part missing or replaced" />}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <Viewer figure={open} builds={builds} onRebuilt={rebuilt} />
          </div>
        </>
      )}
    </main>
  );
}

function Viewer({ figure, builds, onRebuilt }) {
  const canvas = useRef(null);
  const stage = useRef(null);
  const actor = useRef(null);
  const stopBuild = useRef(null);
  // a pose stays until another is chosen, also for the next figure
  const [pose, setPose] = useState(null);
  const hold = useRef(null);
  // how it stands without one; trying another way is only for this figure
  const [idle, setIdle] = useState(null);
  const choosePose = name => {
    setPose(name);
    hold.current = POSES[name];
    if (actor.current) actor.current.hold = hold.current;
  };
  const chooseIdle = name => {
    setIdle(name);
    setPose(null);
    hold.current = null;
    if (!actor.current) return;
    const { figure: model } = actor.current;
    if (PERSONALITIES[name]) model.personality = name;
    model.stands = PERSONALITIES[name] ? "personality" : name;
    Object.assign(actor.current, { idle: idleOf(model), since: null, hold: null });
  };
  // the way it uses its weapon; also for one with empty hands
  const [style, setStyle] = useState(null);
  const chooseStyle = name => {
    if (!actor.current) return;
    const { figure: model } = actor.current;
    model.weapon = { hand: "right", shield: false, ...model.weapon, style: name };
    setStyle(name);
    chooseIdle("weapon");
  };
  const further = useRef(1);
  const lookFrom = view => stage.current.look(VIEWS[view].map(at => at * further.current), [0, 1.6 * further.current, 0]);
  const stand = model => {
    // only for another size, or each correction would undo how the owner turned it
    if (further.current !== timesFurther(model)) {
      further.current = timesFurther(model);
      lookFrom("front");
    }
    actor.current = stage.current.add(model);
    actor.current.hold = hold.current;
    setStyle(model.weapon?.style ?? null);
    setIdle(model.weapon && model.stands !== "personality" ? model.stands : model.personality);
  };
  const [error, setError] = useState(null);
  // counts the falls: the figure comes back a moment after each
  const [falls, setFalls] = useState(0);
  const fell = useRef(false);

  useEffect(() => {
    stage.current = createStage(canvas.current, { camera: VIEWS.front, target: [0, 1.6, 0], shadow: 5, calm: prefersReducedMotion() });
    return () => {
      stage.current.dispose();
      stage.current = null;
      actor.current = null;
    };
  }, []);

  useEffect(() => {
    let left = false;
    setError(figure.error ?? (figure.flat ? `It keeps its picture: ${figure.flat}.` : null));
    const timer = setTimeout(() => {
      if (figure.error || figure.flat) return;
      createModel(figure.id).then(
        model => {
          if (!left && stage.current) stand(model);
        },
        reason => !left && setError(reason.message)
      );
    }, fell.current ? 1500 : 0);
    fell.current = false;
    return () => {
      left = true;
      clearTimeout(timer);
      stopBuild.current?.();
      stopBuild.current = null;
      if (actor.current) stage.current?.remove(actor.current);
      actor.current = null;
    };
  }, [figure.id, figure.error, figure.flat, falls, builds]);

  return (
    <section className="f3">
      <h2>
        {figure.name} <small>{[figure.id, figure.label].filter(Boolean).join(" · ")}</small>
      </h2>
      <div className="f3__pair">
        <div className="f3__stage">
          <canvas ref={canvas} aria-label={`${figure.name} in 3D. Drag to turn.`} />
          {error && <p className="ed-hint ed-hint--warn">{error}</p>}
        </div>
        {figure.image && <img src={figure.image} alt={`The real ${figure.name}`} />}
      </div>
      <Choices label="Look from" options={Object.keys(VIEWS)} onPick={lookFrom} />
      <Choices label="Idle" options={[...Object.keys(PERSONALITIES), ...(style ? ["weapon", "turns"] : [])]} value={pose ? null : idle} onPick={chooseIdle} />
      <Choices label="Weapon" options={Object.keys(STYLES)} value={style} onPick={chooseStyle} />
      <Choices label="Pose" options={Object.keys(POSES)} value={pose} onPick={choosePose} />
      <Choices
        label="Move"
        options={[...Object.keys(MOVES), "fall", "build"]}
        onPick={move => {
          if (!actor.current) return;
          if (move === "build") {
            const { figure: model } = actor.current;
            stage.current.remove(actor.current);
            actor.current = null;
            stopBuild.current = buildUp(stage.current, model, {
              onBuilt: built => {
                actor.current = built;
                built.hold = hold.current;
                stage.current.play(built, cheerOf(built.figure));
              }
            });
            return;
          }
          if (move !== "fall") return stage.current.play(actor.current, move);
          stage.current.breakApart(actor.current);
          actor.current = null;
          fell.current = true;
          setFalls(falls + 1);
        }}
      />
      <FigureMarks variant={{ brickLinkId: figure.id, cutout: figure.image }} solid={!figure.flat} open />
      {!figure.flat && <FigureTextures id={figure.id} onRebuilt={onRebuilt} />}
      {figure.notes?.length > 0 && (
        <ul className="f3__notes">
          {[...figure.notes]
            .sort((a, b) => Object.keys(NOTES).indexOf(a.kind) - Object.keys(NOTES).indexOf(b.kind))
            .map((note, at) => (
              <li key={at} className={LOOKS_WRONG.includes(note.kind) ? "is-wrong" : ""}>
                <b>{NOTES[note.kind]}:</b> {note.text}. <small>{note.name} ({note.part})</small>
              </li>
            ))}
        </ul>
      )}
      {figure.triangles && (
        <p className="ed-hint">
          {figure.triangles.toLocaleString()} triangles. Parts from the LDraw library (CC BY), by {figure.authors?.join(", ")}.
        </p>
      )}
    </section>
  );
}

function Choices({ label, options, value, onPick }) {
  return (
    <div className="ed-choice f3__choices" role="group" aria-label={label}>
      <span>{label}</span>
      {options.map(option => (
        <button key={option} type="button" className={option === value ? "is-on" : ""} onClick={() => onPick(option)}>
          {option}
        </button>
      ))}
    </div>
  );
}
