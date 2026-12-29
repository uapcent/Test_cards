import { useEffect, useRef, useState } from "react";
import { variants } from "../../../data/collection.js";
import { hasModel, useFigureIndex } from "../../../lib/figureIndex.js";
import Choices from "../figures3d/Choices.jsx";
import "../editor.css";
import "../figures3d/figures3d.css";
import "./stretch.css";
import { MOVES_OF_BOTH, OWN, useBothWays, VIEWS } from "./useBothWays.js";

// The two ways to stretch a 3D figure, side by side: the same figure twice, and both do the same thing at the same moment.
// Local only, and nothing is saved. See docs/figures-3d.md.

const WAYS = [
  {
    key: "parts",
    title: "Longer parts",
    file: "lengthen.js",
    says: "The arm, the leg or the waist itself gets longer, with its prints and folds. Reaches less far, and has two attacks. The neck and the hands keep their size."
  },
  {
    key: "tubes",
    title: "Bendy tubes",
    file: "stretch.js",
    says: "The parts move apart and a tube fills the gap, which whips after them. The neck stretches, hands grow and the body goes flat. Five attacks, with either hand."
  }
];

const nameOf = ({ character, variant }) => [character.name, variant.label].filter(Boolean).join(" · ");
const readId = () => new URLSearchParams(window.location.hash.split("?")[1]).get("id") ?? OWN;

export default function StretchPage() {
  const index = useFigureIndex();
  const [id, setId] = useState(readId);
  const [view, setView] = useState("corner");
  const [slow, setSlow] = useState(false);
  const [again, setAgain] = useState(false);
  const [asked, setAsked] = useState("idle");
  const canvases = { parts: useRef(null), tubes: useRef(null) };
  const counts = { parts: useRef(null), tubes: useRef(null) };
  const { failed, look, play } = useBothWays({ id, canvases, counts, slow, again });

  // another figure begins by standing there
  useEffect(() => setAsked("idle"), [id]);

  const figures = variants.filter(({ variant }) => hasModel(index?.[variant.brickLinkId])).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const choose = next => {
    setId(next);
    window.history.replaceState(null, "", next === OWN ? "#/stretch" : `#/stretch?id=${encodeURIComponent(next)}`);
  };
  const ask = name => {
    setAsked(name);
    play(name);
  };

  return (
    <main className="ed st">
      <h1>
        Two ways to stretch <span className="ed-badge">local only</span>
      </h1>
      <div className="st-set">
        <label>
          Figure
          <select value={id} onChange={event => choose(event.target.value)}>
            <option value={OWN}>Test figure, with a bobble hat</option>
            {figures.map(each => (
              <option key={each.variant.brickLinkId} value={each.variant.brickLinkId}>{nameOf(each)} ({each.variant.brickLinkId})</option>
            ))}
          </select>
        </label>
        <label className="st-check"><input type="checkbox" checked={slow} onChange={event => setSlow(event.target.checked)} /> Quarter speed</label>
        <label className="st-check"><input type="checkbox" checked={again} onChange={event => setAgain(event.target.checked)} /> Again and again</label>
      </div>
      {failed && <p className="ed-hint" role="alert">It did not load: {failed}</p>}

      <div className="st-both">
        {WAYS.map(({ key, title, file, says }) => (
          <section key={key} aria-label={title}>
            <h2>{title} <code>{file}</code></h2>
            <canvas ref={canvases[key]} aria-label={`The figure, stretching with ${title.toLowerCase()}`} />
            <p className="st-doing"><b>{MOVES_OF_BOTH[asked][key] ?? "has no such move"}</b> <span ref={counts[key]} /></p>
            <p className="ed-hint">{says}</p>
          </section>
        ))}
      </div>

      <Choices label="Do" options={Object.keys(MOVES_OF_BOTH)} value={asked} onPick={ask} />
      <Choices label="Look from" options={Object.keys(VIEWS)} value={view} onPick={from => { setView(from); look(from); }} />
      <p className="ed-hint">Drag either of them to turn both.</p>
    </main>
  );
}
