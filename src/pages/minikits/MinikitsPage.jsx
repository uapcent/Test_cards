import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import FigureCredits from "../../components/FigureCredits.jsx";
import FigureSheet from "../../components/FigureSheet.jsx";
import { Button, KeyHints, PageHeader, ThemeTabs } from "../../components/ui/ui.jsx";
import { canisterOfTheme } from "../../data/boosters.js";
import { themes } from "../../data/collection.js";
import { minikits } from "../../data/minikits.js";
import { prefersReducedMotion, useMediaQuery } from "../../lib/hooks.js";
import { GROUPS, nextOnRow } from "../../lib/minikitShow.js";
import { chooseMinikit, useMinikitStore } from "../../lib/minikitStore.js";
import { buildingOf, countOf, isFinished, withoutPiece } from "../../lib/minikits.js";
import { piecesToCome, usePackStore } from "../../lib/packStore.js";
import { recordings } from "../../lib/recordings.js";
import { playUi } from "../../lib/sound.js";
import { loadRecordings } from "../../lib/unlockSound.js";
import { canDraw3D } from "../../lib/webgl.js";
import Canister from "./Canister.jsx";
import GoldBrick from "./GoldBrick.jsx";
import KitRow from "./KitRow.jsx";
import MinikitShow from "./MinikitShow.jsx";
import styles from "./minikits.module.css";

const ICONS = `${import.meta.env.BASE_URL}figures_3d/minikits/`;
const groups = themes.map(theme => ({ theme, kits: minikits.filter(kit => kit.theme === theme.key) })).filter(group => group.kits.length > 0);
const themesWithKits = groups.map(group => group.theme.key);
const inTheme = key => (key === "all" ? minikits : minikits.filter(kit => kit.theme === key));

// the minikit asked for in the address, #/minikits?kit=delorean, as the Packs page links to it
const askedKit = () => minikits.find(kit => kit.id === new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("kit"));

// All minikits by theme, as outside the Cantina: a row of them on their stands, with the pieces found so far. The chosen
// one can be watched being built, taken apart, or made the one whose pieces are found next.
export default function MinikitsPage() {
  const packs = usePackStore();
  const saved = useMinikitStore();
  const progress = useMemo(() => piecesToCome(packs).reduce((shown, piece) => withoutPiece(shown, piece), saved), [saved, packs]);
  const building = buildingOf(minikits, progress);

  const [theme, setTheme] = useState("all");
  const kits = inTheme(theme);
  const row = useMemo(() => inTheme(theme).map(({ id }) => ({ id, have: countOf(progress, id) })), [theme, progress]);
  // which one is in the middle, and which way the row went to get there
  const [move, setMove] = useState(() => ({ index: Math.max(0, minikits.indexOf(askedKit() ?? building)), by: 0 }));
  const kit = kits[move.index];
  const have = countOf(progress, kit.id);
  const finished = have === GROUPS;
  const bricks = minikits.filter(({ id }) => isFinished(progress, id)).length;

  const [watching, setWatching] = useState(false);
  const stage = useRef(null);
  const actions = useRef(null);
  const wasWatching = useRef(false);
  // the button could not be pressed meanwhile, which takes the focus off it
  useEffect(() => {
    if (wasWatching.current && !watching && document.activeElement === document.body) actions.current?.querySelector("button").focus({ preventScroll: true });
    wasWatching.current = watching;
  }, [watching]);
  const [held, setHeld] = useState(false);
  const [details, setDetails] = useState(null);
  const [flat, setFlat] = useState(() => !canDraw3D());
  const places = useMediaQuery("(max-width: 760px)") ? 3 : 5;

  useEffect(() => {
    loadRecordings();
  }, []);
  // a finished one runs its engine while it is in the middle, if the game's recordings are here
  const runs = finished && !watching && !details;
  useEffect(() => (runs ? recordings()?.engine(kit.id) : undefined), [runs, kit.id]);

  const showTheme = key => {
    setWatching(false);
    setTheme(key);
    // the one in the middle stays there if it is of this theme
    setMove({ index: Math.max(0, inTheme(key).indexOf(kit)), by: 0 });
  };

  const goTo = (index, by = index - move.index) => {
    if (index === null || watching || index === move.index) return;
    playUi("slide", { side: by });
    setHeld(false);
    setMove({ index, by });
  };
  // the tiles go on below the row, which has to be seen moving
  const goToTile = each => {
    stage.current.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    goTo(kits.indexOf(each));
  };
  const step = by => goTo(nextOnRow(kits.length, move.index, by, places), by);
  const [before, after] = [-1, 1].map(by => nextOnRow(kits.length, move.index, by, places));

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]") || event.target.matches?.("input, textarea, select")) return;
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // a link to another one while this page is open only changes the address
  useEffect(() => {
    const onHash = () => {
      const asked = askedKit();
      if (!asked) return;
      setWatching(false);
      setTheme("all");
      setMove({ index: minikits.indexOf(asked), by: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // let go anywhere
  useEffect(() => {
    if (!held) return;
    const letGo = () => setHeld(false);
    const events = ["pointerup", "pointercancel", "blur"];
    events.forEach(name => window.addEventListener(name, letGo));
    return () => events.forEach(name => window.removeEventListener(name, letGo));
  }, [held]);
  const isPress = event => event.key === " " || event.key === "Enter";

  const closeDetails = useCallback(() => setDetails(null), []);
  const changeVariant = useCallback(variantIndex => setDetails(open => ({ ...open, variantIndex })), []);

  const tabCount = key => {
    const list = inTheme(key);
    return `${list.filter(({ id }) => isFinished(progress, id)).length} / ${list.length}`;
  };

  return (
    <main className={`page ${styles.page}`}>
      <PageHeader route="minikits">
        <span className={styles.score} aria-label={`${bricks} of ${minikits.length} minikits finished`}>
          <GoldBrick size={30} /> <b>{bricks}</b> of {minikits.length}
        </span>
      </PageHeader>
      {themesWithKits.length > 1 && <ThemeTabs value={theme} onChange={showTheme} only={themesWithKits} countOf={tabCount} />}

      <section ref={stage} className={styles.stage} aria-label={kit.name}>
        {watching ? (
          <MinikitShow key={kit.id} kit={kit} canister={canisterOfTheme(kit.theme)} had={0} added={have} bricks={bricks} of={minikits.length} inPlace onEnd={() => setWatching(false)} />
        ) : (
          <>
            {flat ? (
              <span className={styles.still}>{finished ? <img src={`${ICONS}${kit.id}.webp`} alt="" /> : <Canister of={canisterOfTheme(kit.theme)} size={260} />}</span>
            ) : (
              <KitRow kits={row} move={move} places={places} held={held} onFail={() => setFlat(true)} />
            )}
            <div key={kit.id} className={styles.name} aria-live="polite">
              {finished ? (
                <b>{kit.name}</b>
              ) : (
                <b className={styles.count}><Canister of={canisterOfTheme(kit.theme)} size={64} /> {have}/{GROUPS}</b>
              )}
              <span>{finished ? kit.themeName : `${kit.name} · ${kit.themeName}`}</span>
            </div>
            {kits.length > 1 && (
              <>
                <button type="button" className={styles.previous} aria-label="Previous minikit" data-sound="none" disabled={before === null} onClick={() => step(-1)}>◀</button>
                <button type="button" className={styles.following} aria-label="Next minikit" data-sound="none" disabled={after === null} onClick={() => step(1)}>▶</button>
              </>
            )}
          </>
        )}
      </section>

      <div ref={actions} className={`actions ${styles.actions}`}>
        {!flat && (
          <>
            <Button primary disabled={have === 0 || watching} data-sound="none" onClick={() => setWatching(true)}>Watch it being built</Button>
            <Button
              disabled={!finished || watching}
              data-sound="none"
              on={held}
              className={styles.hold}
              onPointerDown={() => setHeld(true)}
              onKeyDown={event => {
                if (!isPress(event)) return;
                event.preventDefault();
                if (!event.repeat) setHeld(true);
              }}
              onKeyUp={event => isPress(event) && setHeld(false)}
              onBlur={() => setHeld(false)}
              onContextMenu={event => event.preventDefault()}
            >
              Hold to take it apart
            </Button>
          </>
        )}
        {!finished && (
          <Button on={kit === building} aria-pressed={kit === building} disabled={watching} onClick={() => chooseMinikit(kit.id)}>
            {kit === building ? "You are building this one" : "Build this one"}
          </Button>
        )}
      </div>

      {kit.owners.length > 0 && (
        <p className={styles.owners}>
          Whose it is:
          {kit.owners.map(owner => (
            <button key={owner.character.id} type="button" onClick={() => setDetails(owner)}>
              <img src={owner.character.variants[owner.variantIndex].image} alt="" width="32" height="32" />
              {owner.character.name}
            </button>
          ))}
        </p>
      )}

      {groups.filter(group => theme === "all" || group.theme.key === theme).map(group => (
        <section key={group.theme.key} className={styles.group}>
          <h2>{group.theme.name}</h2>
          <div className={styles.tiles}>
            {group.kits.map(each => {
              const count = countOf(progress, each.id);
              return (
                <button key={each.id} type="button" className={styles.tile} aria-pressed={each === kit} data-tick data-sound="none" disabled={watching} onClick={() => goToTile(each)}>
                  <span className={styles.picture}>
                    {count === GROUPS ? <img src={`${ICONS}${each.id}.webp`} alt="Finished" loading="lazy" /> : <b>{count ? `${count}/${GROUPS}` : "?"}</b>}
                  </span>
                  <span>{each.name}</span>
                  {each === building && <small>Building</small>}
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <FigureCredits />
      <KeyHints hints={[...(kits.length > 1 ? [["← →", "Move"]] : []), ...(themesWithKits.length > 1 ? [["Q E", "Theme"]] : [])]}>
        {building ? <>Every <a href="#/packs">pack</a> has a piece of the {building.name}.</> : "All minikits are built."}
      </KeyHints>

      {details && <FigureSheet character={details.character} variantIndex={details.variantIndex} onVariant={changeVariant} onClose={closeDetails} />}
    </main>
  );
}
