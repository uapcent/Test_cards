import { useEffect, useMemo, useRef, useState } from "react";
import { battleDefs } from "../../data/battle.js";
import { cardPool } from "../../data/cardPool.js";
import { themesByKey } from "../../data/collection.js";
import { heldBy, putInHandsOf } from "../../data/heldItems.js";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { buildUp } from "../../lib/three/build.js";
import { loadFigureIndex, loadItemIndex, readFigureIndexAgain } from "../../lib/figureIndex.js";
import { createModel, forgetModel, timesFurther } from "../../lib/three/figures.js";
import { gripsOf } from "../../lib/three/grips.js";
import { PERSONALITIES } from "../../lib/three/personalities.js";
import { MOVES, POSES } from "../../lib/three/poses.js";
import { createStage } from "../../lib/three/stage.js";
import { attacksOf, cheerOf, idleBy, idleOf } from "../../lib/three/weapons.js";
import FigureMarks from "./FigureMarks.jsx";
import FigureTextures from "./FigureTextures.jsx";
import { useFigureMarks } from "./figureMarks.js";
import HeldItems from "./HeldItems.jsx";
import { callDevServer } from "./registerShared.js";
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
// what somebody with a weapon does while nothing happens
const IDLES = ["weapon", "personality"];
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
        return { id: key, ...entry, name: card?.name ?? battleDefs[key]?.name ?? key, label: card?.label, theme: themesByKey.get(card?.themeKey)?.name, image: card?.cutout, looks, marked: !!marks[key] };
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
            <code>npm run figures-3d</code>; who stands how with empty hands is in <code>data/personalities.yaml</code>. A figure marked <code>flat</code> there keeps its picture.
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
  // another way to stand, tried out on this figure only; again takes it back
  const [idle, setIdle] = useState(null);
  // the hands it has, the style of its weapon and how it stands without one; null until it is there
  const [own, setOwn] = useState(null);
  const choosePose = name => {
    setPose(name);
    hold.current = POSES[name] ?? null;
    if (actor.current) actor.current.hold = hold.current;
  };
  const chooseIdle = name => {
    const tried = name === idle ? null : name;
    setIdle(tried);
    choosePose(null);
    if (actor.current) Object.assign(actor.current, { idle: tried ? PERSONALITIES[tried] : idleOf(actor.current.figure), since: null });
  };
  const [items, setItems] = useState({});
  useEffect(() => void loadItemIndex().then(setItems), [builds]);
  // counts the changes of what it holds: each brings the figure back, showing what it does with it
  const [changes, setChanges] = useState(0);
  const showOff = useRef(false);
  const [unsaved, setUnsaved] = useState(null);
  // `change` is of what data/held-items.yaml says of it: { right, left, idle }
  const save = async change => {
    const { id, name, theme } = figure;
    const before = heldBy(id);
    const now = { ...before, ...change };
    const give = hands => {
      putInHandsOf(id, hands);
      setChanges(value => value + 1);
    };
    choosePose(null);
    showOff.current = !!(change.right || change.left);
    setUnsaved(null);
    give(now);
    try {
      await callDevServer("held-items", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...now, name, theme }) });
    } catch (problem) {
      showOff.current = false;
      give(before);
      setUnsaved(`Not saved: ${problem.message}`);
    }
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
    setIdle(null);
    setOwn({ sides: ["right", "left"].filter(side => gripsOf(figure.id, model.bones, side).length > 0), style: model.weapon?.style, personality: model.personality, idle: model.idle });
    if (showOff.current && model.weapon) stage.current.play(actor.current, attacksOf(model)[0]);
    showOff.current = false;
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
  }, [figure.id, figure.error, figure.flat, falls, builds, changes]);
  useEffect(() => {
    setUnsaved(null);
    setOwn(null);
  }, [figure.id]);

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
      {own?.sides.length > 0 && <HeldItems key={figure.id} sides={own.sides} hands={heldBy(figure.id)} items={items} onPick={(side, item) => save({ [side]: item })} />}
      {own?.style && <Choices label="Idle" options={IDLES} value={own.idle} onPick={idle => idle !== own.idle && save({ idle: idle === idleBy(own.personality) ? null : idle })} />}
      {own && (
        <p className={unsaved ? "ed-hint ed-hint--warn" : "ed-hint"} role="status">
          {unsaved ??
            (own.style ? (
              <>
                Fights with <b>{own.style}</b> moves, from what it holds. Idle: <b>{own.idle === "weapon" ? own.style : own.personality}</b>.
              </>
            ) : (
              <>
                Idle: <b>{own.personality}</b>, its own way, as it {own.sides.length > 0 ? "holds no weapon" : "cannot hold anything"}.
              </>
            ))}
        </p>
      )}
      <Choices label="Try idle" options={Object.keys(PERSONALITIES)} value={pose ? null : (idle ?? (own?.idle === "weapon" ? null : own?.personality))} onPick={chooseIdle} />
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
