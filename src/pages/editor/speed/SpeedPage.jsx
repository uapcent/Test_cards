import { useEffect, useMemo, useRef, useState } from "react";
import PauseButton from "../../../components/PauseButton.jsx";
import FigureToken from "../../../components/FigureToken.jsx";
import TradingCard, { CARD_HEIGHT, CARD_WIDTH } from "../../../components/TradingCard.jsx";
import { cardPool } from "../../../data/cardPool.js";
import { characters } from "../../../data/collection.js";
import { TIERS, TIER_INFO } from "../../../data/tiers.js";
import { hasModel, useFigureIndex } from "../../../lib/figureIndex.js";
import { createModel, frameFor } from "../../../lib/three/figures.js";
import { createStage } from "../../../lib/three/stage.js";
import { attacksOf } from "../../../lib/three/weapons.js";
import { longestBlock, pause, scrollThrough, smoothness } from "./measure.js";
import "../editor.css";
import "../../packs/packs.css";
import "./speed.css";

// What was done to make the site faster, beside how it was, to see whether it still looks right and what it gains. The old
// way of the cards is in speed.css; the old way of the 3D figures is a stage with `saves` off. Local only.

const WAYS = [
  { key: "old", label: "Before" },
  { key: "new", label: "After" }
];
const VIEW = { camera: [2.2, 3, 9], target: [0, 1.6, 0], shadow: 5 };
const RESTS = 2;

const newStage = (canvas, way) => createStage(canvas, { ...VIEW, saves: way === "new", rests: way === "new" ? RESTS : 0 });

function putOn(stage, canvas, figure) {
  const { position, target } = frameFor(figure, canvas.clientWidth / canvas.clientHeight);
  stage.look(position, target);
  return stage.add(figure);
}

function giveBack(stage, canvas) {
  stage.dispose();
  canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  canvas.remove();
}

// ---------- the 3D figure ----------

// `blow` counts the attacks asked for
function Stand({ id, way, label, blow }) {
  const place = useRef(null);
  const stage = useRef(null);
  const actor = useRef(null);
  const [cost, setCost] = useState(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    place.current.append(canvas);
    const own = newStage(canvas, way);
    stage.current = own;
    let last = { at: performance.now(), ...own.stats };
    const timer = setInterval(() => {
      const now = { at: performance.now(), ...own.stats };
      const passed = now.at - last.at;
      setCost({ rate: ((now.drawn - last.drawn) / passed) * 1000, share: (now.spent - last.spent) / passed });
      last = now;
    }, 1000);
    return () => {
      clearInterval(timer);
      stage.current = null;
      giveBack(own, canvas);
    };
  }, [way]);

  useEffect(() => {
    let left = false;
    const own = stage.current;
    createModel(id)
      .then(async figure => {
        if (!left && way === "new") await own.prepare(figure);
        if (!left) actor.current = putOn(own, own.canvas, figure);
      })
      .catch(() => {});
    return () => {
      left = true;
      if (actor.current) own.remove(actor.current);
      actor.current = null;
    };
  }, [id, way]);

  useEffect(() => {
    if (blow && actor.current) stage.current.play(actor.current, attacksOf(actor.current.figure)[0]);
  }, [blow]);

  return (
    <figure className="spd-stand">
      <figcaption>
        <b>{label}</b>
        <span>{cost ? `drawn ${Math.round(cost.rate)} times a second, ${(cost.share * 100).toFixed(1)}% of the time` : "…"}</span>
      </figcaption>
      <div ref={place} />
    </figure>
  );
}

function FigurePart() {
  const index = useFigureIndex();
  const choice = useMemo(() => characters.filter(({ displayVariant }) => hasModel(index?.[displayVariant.brickLinkId])).slice(0, 240), [index]);
  const [chosen, setChosen] = useState(null);
  const [ways, setWays] = useState("both");
  const [blow, setBlow] = useState(0);
  const character = choice.find(({ id }) => id === chosen) ?? choice[0];

  return (
    <section>
      <ul className="spd-notes">
        <li>Choose figures quickly: the new one stands still for {RESTS} seconds before it starts to move.</li>
        <li>Scroll the list: the new one stops meanwhile.</li>
        <li>Pause it: the new one is only drawn when you turn it. An attack still plays.</li>
        <li>Standing there, the new one is drawn 30 times a second instead of 60. Look whether you see that.</li>
      </ul>
      <div className="ed-row">
        {[["both", "Both"], ["old", "Only before"], ["new", "Only after"]].map(([key, label]) => (
          <button key={key} className="ed-button" aria-pressed={ways === key} onClick={() => setWays(key)}>{label}</button>
        ))}
        <button className="ed-button" onClick={() => setBlow(blow + 1)}>Attack</button>
        <PauseButton className="ed-button" />
      </div>
      <div className="spd-figure">
        <div className="spd-list">
          {choice.map(entry => (
            <FigureToken key={entry.id} character={entry} selected={entry === character} onPreview={() => {}} onOpen={setChosen} />
          ))}
        </div>
        {character && WAYS.filter(({ key }) => ways === "both" || ways === key).map(({ key, label }) => <Stand key={key} id={character.displayVariant.brickLinkId} way={key} label={label} blow={blow} />)}
      </div>
    </section>
  );
}

// ---------- opening it for the first time ----------

const FIRST = "sw0812";

async function open(way, place) {
  const canvas = document.createElement("canvas");
  place.replaceChildren(canvas);
  const model = await createModel(FIRST);
  const began = performance.now();
  let stage;
  const blocked = await longestBlock(async () => {
    if (way === "old") {
      // it tried whether there is 3D at all, with graphics of its own
      const probe = document.createElement("canvas").getContext("webgl2");
      probe?.getExtension("WEBGL_lose_context")?.loseContext();
    }
    stage = newStage(canvas, way);
    if (way === "new") await stage.prepare(model);
    const drawn = new Promise(done => {
      const stop = stage.onFrame(() => {
        if (stage.stats.drawn < 1) return true;
        stop();
        done();
      });
    });
    putOn(stage, canvas, model);
    await drawn;
  });
  return { blocked, took: performance.now() - began, end: () => giveBack(stage, canvas) };
}

function OpeningPart() {
  const place = useRef(null);
  const end = useRef(null);
  const [found, setFound] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => end.current?.(), []);

  return (
    <section>
      <ul className="spd-notes">
        <li>
          The graphics card remembers what it prepared, so only the first press after loading the page counts. Try one, press
          Reload, and try the other. The browser may remember it even then; the first time after starting it is the fairest.
        </li>
        <li>What matters is how long the page stood still: meanwhile nothing on it answers.</li>
      </ul>
      <div className="ed-row">
        {WAYS.map(({ key, label }) => (
          <button
            key={key}
            className="ed-button"
            disabled={busy || !!found}
            onClick={async () => {
              setBusy(true);
              const result = await open(key, place.current);
              end.current = result.end;
              setFound({ label, ...result });
              setBusy(false);
            }}
          >
            {label}
          </button>
        ))}
        <button className="ed-button" onClick={() => window.location.reload()}>Reload</button>
      </div>
      <p role="status">{found && `${found.label}: the page stood still for ${Math.round(found.blocked)} ms at most, and the figure was there after ${Math.round(found.took)} ms.`}</p>
      <div ref={place} className="spd-opening" />
    </section>
  );
}

// ---------- the album ----------

const SCALE = 0.76;
const MANY = 400;
// the foil first, since that is what costs
const ORDER = ["legendary", "gold", "epic", "rare", "common"];
const CARDS = cardPool.slice(0, MANY).map((card, at) => ({ card, tier: ORDER[Math.floor((at / MANY) * ORDER.length)] }));
const SIZE = { "--card-width": `${CARD_WIDTH * SCALE}px`, "--card-height": `${CARD_HEIGHT * SCALE}px` };

function Cards({ way, cards = CARDS }) {
  return (
    <div className={way === "old" ? "album__grid spd-old" : "album__grid"} style={SIZE}>
      {cards.map(({ card, tier }) => (
        <div key={`${card.id}|${tier}`} className="album__item" style={{ "--i": 0 }}>
          <TradingCard flat={way === "new"} card={card} tier={tier} scale={SCALE} />
          <span className="album__count">×2</span>
        </div>
      ))}
    </div>
  );
}

const say = ({ rate, worst }) => `${Math.round(rate)} a second, longest wait ${Math.round(worst)} ms`;

function AlbumPart() {
  const box = useRef(null);
  const [way, setWay] = useState("new");
  const [results, setResults] = useState({});
  const [busy, setBusy] = useState(false);

  const measure = async () => {
    setBusy(true);
    setResults({});
    for (const { key } of WAYS) {
      setWay(key);
      await pause(1500);
      box.current.scrollTop = 0;
      const still = await smoothness(1500);
      const scrolled = await smoothness(() => scrollThrough(box.current));
      setResults(all => ({ ...all, [key]: { still, scrolled } }));
    }
    setBusy(false);
  };

  return (
    <section>
      <h2>How they look</h2>
      <div className="spd-looks">
        {WAYS.map(({ key, label }) => (
          <div key={key}>
            <b>{label}</b>
            <Cards way={key} cards={TIERS.map((tier, at) => ({ card: CARDS[at * 7].card, tier }))} />
          </div>
        ))}
      </div>

      <h2>How they run</h2>
      <div className="ed-row">
        {WAYS.map(({ key, label }) => (
          <button key={key} className="ed-button" aria-pressed={way === key} disabled={busy} onClick={() => setWay(key)}>{label}</button>
        ))}
        <button className="ed-button ed-button--primary" disabled={busy} onClick={measure}>{busy ? "Measuring…" : "Measure both"}</button>
        <PauseButton className="ed-button" />
      </div>
      <table className="spd-table">
        <thead>
          <tr><th /><th>Not touching anything</th><th>Scrolling</th></tr>
        </thead>
        <tbody>
          {WAYS.map(({ key, label }) => (
            <tr key={key}>
              <th>{label}</th>
              <td>{results[key] ? say(results[key].still) : "–"}</td>
              <td>{results[key] ? say(results[key].scrolled) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ed-hint">{MANY} cards, {TIER_INFO[ORDER[0]].label} first. A screen shows 60 pictures a second, or more on a fast one.</p>
      <div ref={box} className="spd-album">
        <Cards key={way} way={way} />
      </div>
    </section>
  );
}

// ---------- the page ----------

const PARTS = [
  { key: "figure", label: "3D figure", Part: FigurePart },
  { key: "album", label: "Album", Part: AlbumPart },
  { key: "opening", label: "First opening", Part: OpeningPart }
];
const asked = () => new URLSearchParams(window.location.hash.split("?")[1]).get("show");

export default function SpeedPage() {
  // in the address, so that it is still open after a reload
  const [shown, setShown] = useState(() => (PARTS.some(({ key }) => key === asked()) ? asked() : "figure"));
  const { Part } = PARTS.find(({ key }) => key === shown);
  return (
    <main className="ed">
      <header className="ed-header">
        <div>
          <h1>Compare speed</h1>
          <p>
            How the site was and how it is now, side by side. This computer may be too fast to show much of a difference: in the
            browser&apos;s tools (F12), Performance can slow the processor down 4 times.
          </p>
        </div>
      </header>
      <div className="ed-tabs" role="tablist">
        {PARTS.map(({ key, label }) => (
          <button
            key={key}
            role="tab"
            aria-selected={key === shown}
            onClick={() => {
              history.replaceState(null, "", `#/compare-speed?show=${key}`);
              setShown(key);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <Part key={shown} />
    </main>
  );
}
