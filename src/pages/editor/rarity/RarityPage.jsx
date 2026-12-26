import { useEffect, useMemo, useRef, useState } from "react";
import { Button, KeyHints, ThemeTabs } from "../../../components/ui/ui.jsx";
import Contender, { entryOf } from "../../../components/versus/Contender.jsx";
import { themes as collectionThemes, themeName, variants } from "../../../data/collection.js";
import { TIER_INFO } from "../../../data/tiers.js";
import { prefersReducedMotion } from "../../../lib/hooks.js";
import { playUi } from "../../../lib/sound.js";
import { createStore } from "../../../lib/store.js";
import NewFigure from "./NewFigure.jsx";
import { loadRarity, saveRarity } from "./rarityFile.js";
import * as sort from "./raritySort.js";
import "./rarity.css";

// how long the answer stays up before the next pair, in milliseconds
const ANSWERED = 240;
const place = createStore({ theme: null }, { key: "rarity-sorter" });

const byId = new Map(variants.filter(({ variant }) => variant.brickLinkId).map(each => [each.variant.id, each]));

// The look that stands for a character: a favourite before others, one you own before all
function faceOf(looks) {
  const found = looks.map(id => byId.get(id)).filter(Boolean);
  const score = ({ variant }) => (variant.owned ? 2 : 0) + (variant.favourite ? 1 : 0);
  return found.reduce((best, each) => (!best || score(each) > score(best) ? each : best), null);
}

function contenderOf(theme, name) {
  const looks = theme.looks[name];
  const entry = entryOf(faceOf(looks));
  return { ...entry, id: name, name, label: looks.length > 1 ? `${looks.length} looks` : entry.label, year: looks.length > 1 ? null : entry.year };
}

// The figures with a picture that are in no line of rarity.yaml, by theme
function newFigures(themes) {
  const known = new Set(Object.values(themes).flatMap(theme => Object.values(theme.looks).flat()));
  const found = {};
  for (const each of byId.values()) if (!known.has(each.variant.id)) (found[each.theme.key] ??= []).push(each);
  return found;
}

// Another variant of the same character is in a line already, or somebody there has its name
function guessWho(theme, { character }) {
  const names = Object.keys(theme.looks);
  const siblings = new Set(character.variants.map(variant => variant.id));
  return names.find(name => theme.looks[name].some(id => siblings.has(id))) ?? names.find(name => name.toLowerCase() === character.name.toLowerCase()) ?? null;
}

const Tier = ({ tier }) => <span className="rs-tier" style={{ "--tier": TIER_INFO[tier].color }}>{TIER_INFO[tier].label}</span>;
const inWords = list => list.map(({ name, to }) => `${name} is now ${TIER_INFO[to].label}`).join(", ");

// Everybody of the theme by rarity. Choosing one shows what can be done with it.
function Ranking({ theme, recent, onChange }) {
  const [chosen, setChosen] = useState(null);
  const list = useRef(null);
  useEffect(() => {
    const row = recent && list.current?.querySelector(".is-recent");
    if (row) list.current.scrollTo({ top: row.offsetTop - list.current.clientHeight / 2, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [recent]);

  const change = next => {
    setChosen(null);
    onChange(next);
  };

  let rank = 0;
  return (
    <div className="rs-ranking" ref={list}>
      {sort.ALL.map(tier => (
        <section key={tier} aria-label={TIER_INFO[tier].label}>
          <h3>
            <Tier tier={tier} />
            <small>{theme[tier].length}</small>
            {sort.RANKED.includes(tier) && (
              <span className="rs-places">
                <button type="button" aria-label={`One ${TIER_INFO[tier].label} fewer`} title="One place fewer: the lowest goes down" disabled={!theme[tier].length} onClick={() => change(sort.resize(theme, tier, -1))}>−</button>
                <button
                  type="button"
                  aria-label={`One ${TIER_INFO[tier].label} more`}
                  title={tier === "epic" ? `One place more: the ${theme.rare.length} Rares are asked again, one question each` : "One place more: the best Epic goes up"}
                  disabled={!(tier === "epic" ? theme.rare : theme.epic).length}
                  onClick={() => change(sort.resize(theme, tier, 1))}
                >
                  +
                </button>
              </span>
            )}
          </h3>
          <ul>
            {theme[tier].map(name => {
              const waiting = theme.toSort.includes(name);
              const position = sort.RANKED.includes(tier) ? ++rank : null;
              return (
                <li key={name} className={name === recent ? "is-recent" : undefined}>
                  <button type="button" className={waiting ? "is-waiting" : undefined} aria-expanded={chosen === name} onClick={() => setChosen(chosen === name ? null : name)}>
                    <span className="rs-rank">{waiting ? "?" : position}</span>
                    <span className="leaderboard__disc"><span><img src={faceOf(theme.looks[name])?.variant.image} alt="" loading="lazy" /></span></span>
                    <span className="leaderboard__name">{name}</span>
                  </button>
                  {chosen === name && (
                    <span className="rs-actions">
                      {tier !== "common" && !waiting && <Button small onClick={() => change(sort.sortAgain(theme, [name]))}>Compare again</Button>}
                      <Button small onClick={() => change(sort.setKind(theme, name, tier !== "common"))}>{tier === "common" ? "Has a name" : "A nameless kind"}</Button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

// Sorts the characters of a theme by rarity, two at a time, into data/rarity.yaml. raritySort.js
// says who meets whom. A figure that is in no line of the file yet comes first, to say who it is.
//
// DEV ONLY, like the card editor: App.jsx only imports this page when import.meta.env.DEV.
export default function RarityPage() {
  // `themes` as the file will be; `search` the character being placed; `report` where the last one went
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(null);
  const text = useRef("");
  const past = useRef([]);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const load = async () => {
    try {
      text.current = await loadRarity();
      const saved = sort.readRarity(text.current);
      const themes = Object.fromEntries(collectionThemes.map(({ key }) => [key, saved[key] ?? sort.EMPTY]));
      const fresh = newFigures(themes);
      const keys = Object.keys(themes);
      const key = keys.find(each => fresh[each]) ?? (themes[place.get().theme] ? place.get().theme : (keys.find(each => themes[each].toSort.length) ?? keys[0]));
      past.current = [];
      setError("");
      setState(open(themes, key));
    } catch (problem) {
      setError(problem.message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const fresh = useMemo(() => (state ? newFigures(state.themes) : {}), [state?.themes]);

  if (!import.meta.env.DEV) return null;
  if (!state) return <main className="page"><p role="status">{error}</p></main>;

  const { themes, key, search, report } = state;
  const theme = themes[key];
  const rival = search && sort.rivalOf(search);
  const figure = fresh[key]?.[0];

  // the next state, saved if the file changes by it
  const go = next => {
    past.current.push(state);
    show(next);
  };
  const show = next => {
    setState(next);
    if (next.themes !== themes) saveRarity(sort.writeRarity(text.current, next.themes), setError);
  };
  const change = (nextThemes, nextReport = null) => go({ ...open(nextThemes, key), report: nextReport });
  const changeTheme = next => change({ ...themes, [key]: next });

  const reply = result => {
    if (!rival || figure || picked || error) return;
    setPicked(result);
    playUi(result === "same" ? "slide" : "click");
    timer.current = setTimeout(
      () => {
        setPicked(null);
        const after = sort.answer(search, result);
        if (sort.rivalOf(after)) return go({ ...state, search: after });
        const settled = sort.settle(theme, after);
        change({ ...themes, [key]: settled.theme }, settled.report);
      },
      prefersReducedMotion() ? 0 : ANSWERED
    );
  };
  const undo = () => {
    if (!picked && past.current.length) show(past.current.pop());
  };
  const showTheme = next => {
    clearTimeout(timer.current);
    setPicked(null);
    place.set({ theme: next });
    past.current = [];
    setState(open(themes, next));
  };

  const outcome = side => {
    if (!picked || picked === "same") return null;
    return (picked === "won") === (side === "left") ? "won" : "lost";
  };
  const left = sort.questionsLeft(theme);

  return (
    <main className="page page--screen versus rs">
      <Keys onKey={{ arrowleft: () => reply("won"), a: () => reply("won"), arrowright: () => reply("lost"), d: () => reply("lost"), s: () => reply("same"), z: undo }} />
      <header className="rs-header">
        <h1>Rarity</h1>
        <ThemeTabs all={false} value={key} onChange={showTheme} countOf={each => (fresh[each] ? `${fresh[each].length} new` : themes[each].toSort.length ? `${themes[each].toSort.length} to place` : "sorted")} />
      </header>
      {error && (
        <p className="rs-error" role="alert">
          {error} <Button small onClick={load}>Load the file again</Button>
        </p>
      )}

      <div className="versus__body">
        {figure ? (
          <NewFigure
            key={figure.variant.id}
            figure={figure}
            more={fresh[key].length - 1}
            themes={themes}
            themeKey={key}
            guess={guessWho(theme, figure)}
            onLook={(where, name) => change({ ...themes, [where]: sort.addLook(themes[where], name, figure.variant.id) })}
            onNew={(name, isKind) => changeTheme(sort.addCharacter(theme, name, [figure.variant.id], isKind))}
          />
        ) : rival ? (
          <section className="arena" aria-labelledby="arena-title">
            <h2 id="arena-title" className="arena__prompt">Who would you rather pull?</h2>
            <Contender entry={contenderOf(theme, search.name)} side="left" standing={<Tier tier={search.tier} />} note={TIER_INFO[search.tier].label} outcome={outcome("left")} onPick={() => reply("won")} />
            <div className="arena__middle">
              <span className="arena__vs" aria-hidden="true">VS</span>
              <Button small className="arena__skip" data-sound="none" title={`${search.name} goes just below ${rival}`} onClick={() => reply("same")}>Same</Button>
              <Button small className="arena__skip" disabled={!past.current.length} onClick={undo}>Undo</Button>
            </div>
            <Contender entry={contenderOf(theme, rival)} side="right" standing={<Tier tier={sort.tierOf(theme, rival)} />} note={TIER_INFO[sort.tierOf(theme, rival)].label} outcome={outcome("right")} onPick={() => reply("lost")} />
          </section>
        ) : (
          <section className="rs-done">
            <h2>{themeName(key)} is sorted</h2>
            <p>New figures come up here by themselves. Choose somebody in the list to compare them again.</p>
            <Button small disabled={!past.current.length} onClick={undo}>Undo</Button>
          </section>
        )}

        <aside className="leaderboard" aria-labelledby="leaderboard-title">
          <h2 id="leaderboard-title">
            {themeName(key)}
            <span>{left ? `about ${left} questions left` : "sorted"}</span>
          </h2>
          <Ranking key={key} theme={theme} recent={report?.name} onChange={next => !picked && !error && changeTheme(next)} />
        </aside>
      </div>

      <KeyHints hints={[["← →", "Pick"], ["S", "Same"], ["Z", "Undo"]]}>
        {report ? (
          <>
            <b className="versus__up">{report.name}: {TIER_INFO[report.to].label}</b>
            {report.moved.length > 0 && (
              <>
                {" "}· {inWords(report.moved)}{" "}
                <button type="button" className="rs-room" onClick={() => changeTheme(sort.makeRoom(theme, report))}>
                  Leave {report.moved.length > 1 ? "them" : report.moved[0].name} there: {theme[report.to].length + 1} {TIER_INFO[report.to].label}
                </button>
              </>
            )}
          </>
        ) : (
          "Every answer is saved in data/rarity.yaml once somebody has their place, so stop whenever you like."
        )}
      </KeyHints>
    </main>
  );
}

// A theme with its next question
function open(themes, key) {
  const { theme, search } = sort.advance(themes[key]);
  return { themes: theme === themes[key] ? themes : { ...themes, [key]: theme }, key, search, report: null };
}

function Keys({ onKey }) {
  useEffect(() => {
    const onKeyDown = event => {
      if (event.target.matches?.("input, textarea, select, [contenteditable]")) return;
      // holding a key must not answer what has not been seen
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const act = onKey[event.key.toLowerCase()];
      if (!act) return;
      event.preventDefault();
      act();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
  return null;
}
