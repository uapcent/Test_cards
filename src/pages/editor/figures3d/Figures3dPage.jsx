import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Sheet } from "../../../components/ui/ui.jsx";
import { facesOf } from "../../../data/faces.js";
import { heldBy } from "../../../data/heldItems.js";
import { mark, useFigureMarks } from "../figureMarks.js";
import { callDevServer } from "../registerShared.js";
import AnimatePanel from "./AnimatePanel.jsx";
import EquipPanel from "./EquipPanel.jsx";
import FaceChoice from "./FaceChoice.jsx";
import { changeFaces, useFaces } from "./faces.js";
import { checkFigure, useFigureChecks } from "./figureChecks.js";
import FigureList from "./FigureList.jsx";
import FigureStage from "./FigureStage.jsx";
import FixPanel from "./FixPanel.jsx";
import { LOOKS_WRONG, hasModel, isChecked, isExact, readView } from "./reviewFigures.js";
import { useReview } from "./useReview.js";
import { VIEWS, useReviewStage } from "./useReviewStage.js";
import "../editor.css";
import "./figures3d.css";

// Looking over the 3D figures one by one, next to the real picture: who to look at on the left, the figure
// in the middle, and what to do with it on the right. Local only; the models come from
// `npm run figures-3d`. See docs/figures-3d.md.

const TABS = { equip: "Equip", animate: "Animate", fix: "Fix" };
const KEYS = [
  ["/", "Search figures"],
  ["↑ ↓", "The one before, the next one"],
  ["1 to 5", "Front, back, side, above, like the picture"],
  ["+ −", "Closer, further away"],
  ["R L", "Choose for the right hand, the left hand"],
  ["F", "The other face in front, if its head has two"],
  ["C", "Looks right, next"],
  ["M", "Mark what is wrong"],
  ["Esc", "Empty the search, then leave it"]
];
// held down, only these go on: the others would be done to figures nobody has seen yet
const GO_ON = ["ArrowUp", "ArrowDown", "+", "-"];

export default function Figures3dPage() {
  const review = useReview();
  const { ready, figures, items, parts, view, change, open, before, after, builds, rebuilt } = review;
  const { right, left, idle } = heldBy(open?.id);
  const stage = useReviewStage(open, { hands: `${right} ${left} ${idle}`, builds, faces: useFaces().version });
  const { marks } = useFigureMarks();
  const { error: unchecked } = useFigureChecks();
  const [tab, setTab] = useState("equip");
  const [help, setHelp] = useState(false);
  // the hand chosen for this figure; the next one starts with the hand that has something
  const [asked, setAsked] = useState(null);
  const side = asked?.id === open?.id && asked ? asked.side : left && !right ? "left" : "right";
  const [building, setBuilding] = useState(null);
  const search = useRef(null);
  const itemSearch = useRef(null);
  const panel = useRef(null);

  const go = id => id && change({ id });
  const looksRight = async () => {
    if (!open || !hasModel(open)) return;
    if (isChecked(open)) return checkFigure(open.id, false);
    if (marks[open.id]) {
      if (!window.confirm(`${open.name} is marked as wrong. Take its marks away?`)) return;
      mark(open.id, { picture: [], model: [], holds: "", note: "" });
    }
    // who comes next is settled first, as this one may leave the list. While it is saved, the owner may
    // have gone to another
    const next = after;
    const { id } = open;
    if ((await checkFigure(id, true)) && next && readView(window.location.hash).id === id) change({ id: next });
  };
  // what is in a tab has to be there before it can be focused
  const showTab = (name, then) => {
    flushSync(() => setTab(name));
    then();
  };
  const chooseFor = hand => {
    if (!open) return;
    setAsked({ id: open.id, side: hand });
    showTab("equip", () => itemSearch.current?.focus());
  };
  const build = async () => {
    const { id } = open;
    setBuilding({ id });
    try {
      const { rebuilt: ids } = await callDevServer(`figure?id=${encodeURIComponent(id)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      await rebuilt(ids);
      setBuilding(null);
    } catch (problem) {
      setBuilding({ id, error: problem.message });
    }
  };

  const keys = {
    "/": () => search.current?.select(),
    ArrowUp: () => go(before),
    ArrowDown: () => go(after),
    "+": () => stage.zoom(1.3),
    "-": () => stage.zoom(1 / 1.3),
    r: () => chooseFor("right"),
    l: () => chooseFor("left"),
    f: () => open?.faces === 2 && changeFaces(open, { front: 3 - facesOf(open.id).front }),
    // only the button takes a check back, or going through the list would undo the ones there are
    c: () => (open && isChecked(open) ? go(after) : looksRight()),
    m: () => showTab("fix", () => panel.current?.querySelector(".fm button")?.focus()),
    "?": () => setHelp(true),
    ...Object.fromEntries(Object.keys(VIEWS).map((name, at) => [`${at + 1}`, () => open && stage.lookFrom(name)]))
  };
  const newest = useRef(keys);
  newest.current = keys;
  useEffect(() => {
    const onKey = event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      // whoever is typing, or has something open in front, means something else by them
      if (event.target.closest?.("input, textarea, select") || document.querySelector("dialog[open]")) return;
      // among the tools the arrows scroll
      if (event.key.startsWith("Arrow") && event.target.closest?.(".f3-tools")) return;
      const act = newest.current[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!act) return;
      event.preventDefault();
      if (!event.repeat || GO_ON.includes(event.key)) act();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const solid = figures.filter(hasModel);
  const wrong = (open?.notes ?? []).filter(note => LOOKS_WRONG.includes(note.kind)).length;

  return (
    <main className="ed f3">
      <header className="f3-top">
        <h1>
          3D figures <span className="ed-badge">local only</span>
        </h1>
        {ready && (
          <p>
            <b>{solid.filter(isChecked).length}</b> of <b>{solid.length}</b> checked · <b>{solid.filter(figure => !isExact(figure)).length}</b> not exact · <b>{Object.keys(marks).length}</b> marked
          </p>
        )}
        <button type="button" className="f3-button" aria-label="Keys and help" title="Keys and help" onClick={() => setHelp(true)}>?</button>
      </header>

      {ready && figures.length === 0 && (
        <p className="ed-hint">
          Nothing has been built yet. Run <code>npm run figures-3d</code>, then reload this page.
        </p>
      )}
      <div className="f3-columns" hidden={figures.length === 0}>
        <FigureList review={review} search={search} />

        <section className="f3-figure" aria-label="Figure">
          <div className="f3-head">
            <button type="button" className="f3-button" aria-label="The one before" disabled={!before} onClick={() => go(before)}>‹</button>
            <button type="button" className="f3-button" aria-label="The next one" disabled={!after} onClick={() => go(after)}>›</button>
            {open ? (
              <h2>
                {open.name} <small>{[open.label, open.theme].filter(Boolean).join(" · ")}</small>
              </h2>
            ) : (
              <h2>{view.id ? `There is no 3D figure ${view.id}` : ""}</h2>
            )}
            {open && <CopyId key={open.id} id={open.id} />}
          </div>
          <FigureStage figure={open} stage={stage} />
          {open && hasModel(open) && (
            <div className="f3-verdict">
              <button type="button" className={`f3-button f3-button--right ${isChecked(open) ? "is-on" : ""}`} aria-pressed={isChecked(open)} onClick={looksRight}>
                {isChecked(open) ? "✓ Checked" : "✓ Looks right, next"}
              </button>
              <button type="button" className="f3-button" onClick={keys.m}>Mark what is wrong</button>
              <small className={unchecked ? "ed-hint--warn" : ""} role="status">
                {unchecked ?? (open.marked ? "Marked as wrong." : open.check === "changed" ? "Built again since you checked it." : isChecked(open) ? "Until its model changes." : "")}
              </small>
            </div>
          )}
        </section>

        <section className="f3-tools" aria-label="Tools">
          <div className="ed-tabs" role="tablist">
            {Object.entries(TABS).map(([key, name]) => (
              <button key={key} type="button" role="tab" id={`f3-tab-${key}`} aria-selected={tab === key} aria-controls="f3-panel" onClick={() => setTab(key)}>
                {name}
                {key === "fix" && wrong > 0 && <small> {wrong}</small>}
              </button>
            ))}
          </div>
          <div ref={panel} className="f3-panel" id="f3-panel" role="tabpanel" aria-labelledby={`f3-tab-${tab}`}>
            {open && tab === "equip" && <FaceChoice figure={open} onFight={stage.strike} />}
            {open && tab === "equip" && <EquipPanel figure={open} own={stage.own} items={items} side={side} onSide={hand => setAsked({ id: open.id, side: hand })} search={itemSearch} />}
            {open && tab === "animate" && <AnimatePanel stage={stage} />}
            {open && tab === "fix" && (
              <FixPanel figure={open} parts={parts} building={building} onBuild={build} onRebuilt={rebuilt} onFind={part => change({ q: part, show: "all", theme: "all" }, { step: true })} />
            )}
          </div>
        </section>
      </div>

      {help && (
        <Sheet label="Keys and help" onClose={() => setHelp(false)}>
          <div className="f3-help">
            <h2>Keys</h2>
            <dl className="f3-keys">
              {KEYS.map(([key, does]) => (
                <div key={key}>
                  <dt><kbd>{key}</kbd></dt>
                  <dd>{does}</dd>
                </div>
              ))}
            </dl>
            <p className="ed-hint">Drag the figure to turn it, zoom with the wheel, and move it with the right button.</p>
          </div>
        </Sheet>
      )}
    </main>
  );
}

function CopyId({ id }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="f3-button f3-copy" title="Copy its ID" onClick={() => navigator.clipboard.writeText(id).then(() => setCopied(true), () => {})}>
      {copied ? "Copied" : id}
    </button>
  );
}
