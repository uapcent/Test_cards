import { useEffect, useMemo, useRef, useState } from "react";
import { variants } from "../data/collection.js";
import FigureCredits from "../components/FigureCredits.jsx";
import { Icon } from "../components/icons.jsx";
import { Button, KeyHints, PageHeader } from "../components/ui/ui.jsx";
import PauseButton from "../components/PauseButton.jsx";
import Contender, { entryOf } from "../components/versus/Contender.jsx";
import { hasModel, useFigureIndex } from "../lib/figureIndex.js";
import { figureView } from "../lib/figureView.js";
import { prefersReducedMotion } from "../lib/hooks.js";
import { strike } from "../lib/figureSound.js";
import { SHOTS } from "../lib/shiningItems.js";
import { playUi } from "../lib/sound.js";
import { mayDraw3D } from "../lib/webgl.js";

const STORAGE_KEY = "ratings";
const K = 32;
const LEADERBOARD_SIZE = 15;
// how long the winner's blow takes before the next pair comes in
const STRIKE = 620;
// in 3D the loser falls to pieces, which has to be seen
const STRIKE_3D = 950;
// when it reaches the loser, in seconds: `knocked` in versus.css, and REACHES in FighterModel
const LANDS = 0.09;
const LANDS_3D = 0.3;
const NOBODY = [];

// One entry per picture, keyed the same way the old page keyed them,
// so votes saved earlier still count
function buildEntries() {
  const byId = new Map();
  for (const { theme, character, variant } of variants) {
    if (!variant.hasImage) continue;
    byId.set(variant.id, entryOf({ theme, character, variant }));
  }
  return [...byId.values()];
}

function loadRatings(entries) {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    saved = {};
  }

  const ratings = {};
  for (const entry of entries) {
    // two Lord of the Rings pictures used to come from BrickLink, so older
    // votes for them sit under keys ending in ".original"
    ratings[entry.id] = saved[entry.id] ?? saved[`${entry.id}.original`] ?? { rating: 1000, games: 0 };
  }
  return ratings;
}

function pickPair(entries, ratings) {
  const a = entries[Math.floor(Math.random() * entries.length)];
  const close = entries.filter(
    entry => entry.id !== a.id && Math.abs(ratings[entry.id].rating - ratings[a.id].rating) < 150
  );
  const pool = close.length ? close : entries.filter(entry => entry.id !== a.id);
  return [a, pool[Math.floor(Math.random() * pool.length)]];
}

// A number that runs to its new value
function Counting({ value }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    from.current = value;
    if (prefersReducedMotion()) return setShown(value);
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - began) / 400);
      setShown(start + (value - start) * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return Math.round(shown);
}

// Two figures, one question. Every vote moves both ratings, chess style, and the leaderboard
// follows. The vote counts at once; the blow and the next pair are only for show, and
// choosing again meanwhile does nothing.
export default function VersusPage() {
  const entries = useMemo(buildEntries, []);
  const [ratings, setRatings] = useState(() => loadRatings(entries));
  const [pair, setPair] = useState(() => pickPair(entries, ratings));
  const [lastRound, setLastRound] = useState(null);
  // the round being shown: who won, until the next pair is in
  const [striking, setStriking] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Both in 3D or both as pictures, or it would not be a fair fight. `failed` has the models
  // that did not load, or "all" if this browser shows none after all.
  const index = useFigureIndex();
  const { solid } = figureView.use();
  const [failed, setFailed] = useState(() => new Set(mayDraw3D() ? [] : ["all"]));
  const fail = id => setFailed(before => new Set(before).add(id ?? "all"));
  const canShow = entry => !failed.has("all") && !failed.has(entry.brickLinkId) && hasModel(index?.[entry.brickLinkId]);
  const inside = solid && pair.every(canShow);
  const [next, setNext] = useState(NOBODY);

  const leaderboard = useMemo(
    () =>
      entries
        .filter(entry => ratings[entry.id].games > 0)
        .sort((a, b) => ratings[b.id].rating - ratings[a.id].rating),
    [entries, ratings]
  );
  const rankOf = useMemo(() => new Map(leaderboard.map((entry, index) => [entry.id, index + 1])), [leaderboard]);
  const votes = Math.round(entries.reduce((total, entry) => total + ratings[entry.id].games, 0) / 2);

  const vote = winner => {
    if (striking) return;
    const loser = pair.find(entry => entry.id !== winner.id);
    const expected = 1 / (1 + Math.pow(10, (ratings[loser.id].rating - ratings[winner.id].rating) / 400));
    const change = K * (1 - expected);

    const next = {
      ...ratings,
      [winner.id]: { rating: ratings[winner.id].rating + change, games: ratings[winner.id].games + 1 },
      [loser.id]: { rating: ratings[loser.id].rating - change, games: ratings[loser.id].games + 1 }
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // a full or blocked storage should not stop the voting
    }

    setRatings(next);
    setLastRound({ winner, loser, change: Math.round(change) });
    setStriking(winner.id);
    const side = winner === pair[0] ? 1 : -1;
    const who = entry => ({ id: entry.brickLinkId, name: entry.name });
    const lands = inside ? LANDS_3D : LANDS;
    strike({ by: who(winner), on: who(loser), lands, shots: inside && !prefersReducedMotion() ? SHOTS : undefined, side, falls: true, apart: inside }, () => playUi("strike", { side, lands }));
    const following = pickPair(entries, next);
    // already on their way while the blow lands
    for (const entry of following) new Image().src = entry.cutout;
    if (solid && following.every(canShow)) setNext(following.map(entry => entry.brickLinkId));
    timer.current = setTimeout(
      () => {
        setPair(following);
        setStriking(null);
      },
      prefersReducedMotion() ? 0 : inside ? STRIKE_3D : STRIKE
    );
  };

  const skip = () => {
    if (striking) return;
    playUi("slide");
    setPair(pickPair(entries, ratings));
  };

  useEffect(() => {
    const onKeyDown = event => {
      const target = event.target;
      if (target instanceof HTMLElement && target.matches("input, textarea, [contenteditable]")) return;
      // holding a key must not cast a stream of votes, and Alt+Left is the browser's Back
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;

      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "a") vote(pair[0]);
      else if (key === "arrowright" || key === "d") vote(pair[1]);
      else if (key === "s") skip();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const standingOf = ({ id }) =>
    rankOf.has(id) ? (
      <>
        <strong>#{rankOf.get(id)}</strong> <Counting value={ratings[id].rating} />
      </>
    ) : (
      "Unrated"
    );
  const winnerRank = lastRound && rankOf.get(lastRound.winner.id);

  return (
    <main className="page page--screen versus">
      <PageHeader route="versus">
        <p className="versus__counter">
          <b>{votes}</b> {votes === 1 ? "vote" : "votes"} · {leaderboard.length} of {entries.length} figures rated
        </p>
      </PageHeader>

      <div className="versus__body">
        <section className="arena" aria-labelledby="arena-title">
          <h2 id="arena-title" className="arena__prompt">Which one is better?</h2>

          <Contender
            entry={pair[0]}
            round={pair}
            side="left"
            standing={standingOf(pair[0])}
            note={rankOf.has(pair[0].id) && `ranked ${rankOf.get(pair[0].id)}`}
            outcome={striking && (striking === pair[0].id ? "won" : "lost")}
            change={lastRound?.change}
            solid={inside}
            next={next}
            onFail={fail}
            onPick={() => vote(pair[0])}
          />

          <div className="arena__middle">
            <span className="arena__vs" aria-hidden="true">VS</span>
            <Button small className="arena__skip" data-sound="none" onClick={skip}>Skip</Button>
            {index && !failed.has("all") && (
              <button type="button" className="arena__solid" aria-pressed={solid} aria-label="Show in 3D" title={solid ? "Show the pictures" : "Show in 3D"} onClick={() => figureView.set({ solid: !solid })}>
                <Icon name="solid" size={17} />
                3D
              </button>
            )}
            {inside && <PauseButton className="arena__solid" />}
          </div>

          <Contender
            entry={pair[1]}
            round={pair}
            side="right"
            standing={standingOf(pair[1])}
            note={rankOf.has(pair[1].id) && `ranked ${rankOf.get(pair[1].id)}`}
            outcome={striking && (striking === pair[1].id ? "won" : "lost")}
            change={lastRound?.change}
            solid={inside}
            next={next}
            onFail={fail}
            onPick={() => vote(pair[1])}
          />
        </section>

        <aside className="leaderboard" aria-labelledby="leaderboard-title">
          <h2 id="leaderboard-title">
            Leaderboard
            <span>Top {LEADERBOARD_SIZE}</span>
          </h2>

          {leaderboard.length ? (
            <ol className="leaderboard__list">
              {leaderboard.slice(0, LEADERBOARD_SIZE).map((entry, index) => {
                const classes = ["leaderboard__row"];
                if (index < 3) classes.push("is-podium");
                if (lastRound && entry.id === lastRound.winner.id) classes.push("is-recent");

                return (
                  <li key={entry.id} className={classes.join(" ")}>
                    <span className="leaderboard__rank">{index + 1}</span>
                    <span className="leaderboard__disc">
                      <span>
                        <img src={entry.image} alt="" loading="lazy" />
                      </span>
                    </span>
                    <span className="leaderboard__who">
                      <span className="leaderboard__name">{entry.name}</span>
                      <span className="leaderboard__theme">
                        {entry.themeName}
                        {entry.label && ` · ${entry.label}`}
                      </span>
                    </span>
                    <span className="leaderboard__rating">{Math.round(ratings[entry.id].rating)}</span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="leaderboard__empty">No votes yet. Pick a figure and the ranking starts here.</p>
          )}
          {inside && <FigureCredits />}
        </aside>
      </div>

      <KeyHints hints={[["← →", "Pick"], ["S", "Skip"]]}>
        {lastRound ? (
          <>
            <b className="versus__up">▲ {lastRound.winner.name} +{lastRound.change}</b>
            {winnerRank && `, now #${winnerRank}`} · ▼ {lastRound.loser.name} −{lastRound.change}
          </>
        ) : (
          "Pairs are drawn from figures rated close to each other."
        )}
      </KeyHints>
    </main>
  );
}
