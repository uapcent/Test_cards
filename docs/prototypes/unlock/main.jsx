import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../../src/styles/app.css";
import "../../../src/pages/packs/packs.css";
import { ThemeIcon } from "../../../src/components/icons.jsx";
import { Button } from "../../../src/components/ui/ui.jsx";
import { MAX_THEMES, MIXED } from "../../../src/data/boosters.js";
import { cardsById } from "../../../src/data/cardPool.js";
import { DEFAULT_SETTINGS, rollPack } from "../../../src/lib/packs.js";
import { playRip } from "../../../src/lib/sound.js";
import { soundSettings, updateSound } from "../../../src/lib/soundSettings.js";
import { ownerOf, rosters } from "../../../src/lib/unlock.js";
import { MUSIC_ENTRIES, loadRecordings, setMusicEntry } from "../../../src/lib/unlockSound.js";
import UnlockShow from "../../../src/pages/packs/unlock/UnlockShow.jsx";
import "./bench.css";

// A bench for tuning the unlock show of the Packs page: any pack, any pace, any starting
// point, over and over, without touching the saved collection. Everything it plays is the
// site's own code.

// a pack of so many characters, the sticker being one of them
const roll = (mode, themeKey, size) =>
  rollPack({ ...DEFAULT_SETTINGS, size: size - 1, sticker: true }, mode === "mixed" ? MIXED : { themes: [themeKey] });

// What is unlocked before the pack is opened: character id -> the ids of its unlocked looks
function startingPoint(kind, current, pack) {
  if (kind === "keep") return current;
  const unlocked = new Map();
  if (kind === "empty") return unlocked;
  const inPack = new Set(pack.map(item => ownerOf.get(item.card.id)));
  for (const character of rosters.flatMap(roster => roster.characters)) {
    const have = kind === "last" ? !inPack.has(character.id) : Math.random() < 0.5;
    if (have) unlocked.set(character.id, [character.variants.find(variant => cardsById.has(variant.id)).id]);
  }
  return unlocked;
}

const MODES = [
  ["themed", "Themed pack", "Every card is from one theme, so they all land in the same roster."],
  ["mixed", "Mixed pack", `Up to ${MAX_THEMES} themes, picked at random. Each one's roster comes up in turn.`]
];
const PACES = [["relaxed", "Relaxed"], ["game", "As in the game"], ["brisk", "Brisk"]];
const STARTS = [
  ["keep", "What I have unlocked so far"],
  ["empty", "Nobody unlocked"],
  ["half", "Half unlocked"],
  ["last", "Everyone but this pack"]
];

function Choice({ label, value, options, onChange }) {
  return (
    <label className="choice">
      <span>{label}</span>
      <select value={value} onChange={event => onChange(event.target.value)}>
        {options.map(([key, text]) => (
          <option key={key} value={key}>{text}</option>
        ))}
      </select>
    </label>
  );
}

function App() {
  const [mode, setMode] = useState("themed");
  const [themeKey, setThemeKey] = useState("ninjago");
  const [size, setSize] = useState("6");
  const [pace, setPace] = useState("relaxed");
  const [start, setStart] = useState("keep");
  const { muted, music } = soundSettings.use();
  const [entry, setEntry] = useState("45.68");
  // whether the game's recordings are on this computer; null until known
  const [recorded, setRecorded] = useState(null);
  useEffect(() => {
    loadRecordings().then(setRecorded);
  }, []);
  const [unlocked, setUnlocked] = useState(() => new Map());
  const [show, setShow] = useState(null);
  const [ripping, setRipping] = useState(false);

  const theme = rosters.find(roster => roster.key === themeKey);
  const themed = mode === "themed";

  const open = () => {
    if (ripping) return;
    setRipping(true);
    playRip();
    setTimeout(() => {
      const pack = roll(mode, themeKey, Number(size));
      setShow({ run: 1, pack, before: startingPoint(start, unlocked, pack) });
      setRipping(false);
    }, 650);
  };

  const change = setter => value => {
    setter(value);
    setShow(null);
  };

  return (
    <div className="proto">
      <header className="proto__bar">
        <Choice label="Kind of pack" value={mode} options={MODES} onChange={change(setMode)} />
        {themed && <Choice label="Theme" value={themeKey} options={rosters.map(roster => [roster.key, `${roster.name} (${roster.characters.length})`])} onChange={change(setThemeKey)} />}
        <Choice label="Characters" value={size} options={["3", "6", "10"].map(n => [n, n])} onChange={change(setSize)} />
        <Choice label="Pace" value={pace} options={PACES} onChange={setPace} />
        <Choice label="Roster before" value={start} options={STARTS} onChange={change(setStart)} />
        <Button small aria-pressed={!muted} onClick={() => updateSound({ muted: !muted })}>
          Sound {muted ? "off" : "on"}
        </Button>
        {recorded && (
          <Button small aria-pressed={music} onClick={() => updateSound({ music: !music })}>
            Music {music ? "on" : "off"}
          </Button>
        )}
        {recorded && (
          <Choice
            label="Music starts at"
            value={entry}
            options={MUSIC_ENTRIES.map(at => [String(at), `${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, "0")}`])}
            onChange={value => {
              setMusicEntry(Number(value));
              setEntry(value);
            }}
          />
        )}
        {recorded === false && <p className="proto__note">Made-up sounds: the game's are not in game-audio/</p>}
      </header>

      {show ? (
        <UnlockShow
          key={show.run}
          {...show}
          pace={pace}
          onDone={setUnlocked}
        >
          <Button primary onClick={() => setShow(null)}>Open another</Button>
          <Button onClick={() => setShow({ ...show, run: show.run + 1 })}>Play it again</Button>
        </UnlockShow>
      ) : (
        <main className="proto__idle">
          <button
            type="button"
            className={`pack${ripping ? " pack--ripping" : ""}${themed ? " pack--themed" : ""}`}
            style={themed ? { "--theme-accent": theme.accent } : undefined}
            onClick={open}
          >
            <span className="pack__top" />
            <span className="pack__body">
              <ThemeIcon name={themed ? theme.icon : "brick"} size={48} />
              <b>{themed ? theme.name : "Minifigure Booster"}</b>
              <small>{size} characters</small>
            </span>
            <span className="pack__bottom" />
            <span className="pack__cta">{ripping ? "…" : "Tear it open"}</span>
          </button>
          <p>{MODES.find(([key]) => key === mode)[2]}</p>
        </main>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
