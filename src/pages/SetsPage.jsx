import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import FigureSheet from "../components/FigureSheet.jsx";
import { Icon } from "../components/icons.jsx";
import { FilterBar, KeyHints, PageHeader, Progress, Sheet, ThemeTabs } from "../components/ui/ui.jsx";
import { catalogUrl } from "../../scripts/lib/bricklink.js";
import { themes } from "../data/collection.js";
import { sets } from "../data/sets.js";
import { moveFocus } from "../lib/gridNav.js";
import { prefersReducedMotion, useMediaQuery } from "../lib/hooks.js";
import { playUi } from "../lib/sound.js";
import "./sets.css";

// The sets in data/sets.yaml, grouped by theme, newest first. A set is a tile; choosing one
// shows its minifigures as tokens beside the tiles, or in a sheet where there is no room, and
// a token opens the same details as everywhere else. Sets are added on the dev-only Register page (Set tab). See docs/ui-design.md.

const FILTERS = [
  ["all", "All", () => true],
  ["owned", "Owned", set => set.owned],
  ["wanted", "Wanted", set => set.wishlist],
  // neither owned nor on the wishlist: usually a set one of your figures came in
  ["unowned", "Not owned", set => !set.owned && !set.wishlist],
  ["incomplete", "Missing figures", set => set.have < set.total],
  ["replica", "Replicas", set => set.replica]
];

const OTHER = { key: "", name: "Other" };

function badgeOf(set) {
  if (set.replica) return ["Replica", "replica"];
  if (set.wishlist) return ["Wanted", "wanted"];
  if (!set.owned) return ["Not owned", "unowned"];
  return set.complete ? ["Complete", "complete"] : ["Owned", "owned"];
}

// the set asked for in the address, #/sets?set=76026-1, as the details panel links to it
const askedSet = () => new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("set");

function SetFigure({ figure, size, onOpen }) {
  const { variant } = figure;
  const state = !variant ? "unknown" : !variant.hasImage ? "unknown" : figure.owned ? "owned" : "missing";
  const classes = ["token", `token--${state}`, `sets-token--${size}`];
  if (variant?.replica) classes.push("token--replica");
  const disc = (
    <>
      <span className="token__disc">
        {variant?.hasImage ? <img src={variant.image} alt="" loading="lazy" /> : <span className="token__unknown" aria-hidden="true">?</span>}
      </span>
      {state === "missing" && (
        <span className="token__badge token__badge--lock">
          <Icon name="lock" size={11} />
        </span>
      )}
    </>
  );

  if (size === "small") return <span className={classes.join(" ")} aria-hidden="true">{disc}</span>;

  const name = figure.character ? figure.character.name : "Not in the collection";
  const label = variant?.label;
  const status = !figure.character ? "not in the collection" : (figure.owned ? "owned" : "not owned") + (variant.replica ? ", replica" : "");

  return (
    <li className="sets-figure">
      {figure.character ? (
        <button type="button" className={classes.join(" ")} data-tick data-sound="none" onClick={() => onOpen(figure)} aria-label={`${name}${label ? `, ${label}` : ""}, ${status}`}>
          {disc}
        </button>
      ) : (
        <a className={classes.join(" ")} href={catalogUrl(figure.id)} target="_blank" rel="noopener noreferrer" aria-label={`${figure.id}, ${status}, on BrickLink`}>
          {disc}
        </a>
      )}
      <span className="sets-figure__name">{name}</span>
      {label && <span className="sets-figure__label">{label}</span>}
      <span className="sets-figure__id">{figure.id}</span>
    </li>
  );
}

const themeStyle = set => ({
  "--theme-accent": set.theme?.accent ?? "#3a404c",
  ...(set.theme?.art ? { "--theme-art": `url("${set.theme.art}")` } : {})
});

const inTheme = (set, key) => key === "all" || (set.theme?.key ?? "") === key;
const themesWithSets = themes.filter(theme => sets.some(set => set.theme?.key === theme.key)).map(theme => theme.key);

function SetTile({ set, current, first, onChoose }) {
  const [badge, kind] = badgeOf(set);
  return (
    <button
      type="button"
      className={`set-tile${current ? " is-current" : ""}${set.owned ? "" : " is-wanted"}`}
      aria-pressed={current}
      tabIndex={first ? 0 : -1}
      data-token={set.id}
      data-tick
      data-sound="none"
      onClick={event => onChoose(set, event.currentTarget)}
      style={themeStyle(set)}
    >
      <span className={`set-tile__box${set.image ? " has-photo" : ""}`}>
        {set.image && <img className="set-tile__photo" src={set.image} alt="" loading="lazy" />}
        <span className="set-tile__number">{set.number}</span>
        <span className={`set-badge set-badge--${kind}`}>{badge}</span>
      </span>
      <span className="set-tile__body">
        <span className="set-tile__name">{set.name}</span>
        <span className="set-tile__foot">
          <span className="set-tile__figs">
            {set.figures.slice(0, 6).map(figure => (
              <SetFigure key={figure.id} figure={figure} size="small" />
            ))}
          </span>
          <span className="set-tile__count">
            {set.year ?? "—"} · <b className={set.complete ? "is-gold" : ""}>{set.have}/{set.total}</b>
          </span>
        </span>
      </span>
    </button>
  );
}

// The chosen set. `from` is where its picture was on the tile, to grow out of.
function SetPanel({ set, from, onOpen }) {
  const photo = useRef(null);

  useLayoutEffect(() => {
    const image = photo.current;
    if (!image || !from || prefersReducedMotion()) return;
    const to = image.getBoundingClientRect();
    const scale = from.height / to.height;
    const x = from.x + from.width / 2 - (to.x + to.width / 2);
    const y = from.y + from.height / 2 - (to.y + to.height / 2);
    image.animate(
      [{ transform: `translate(${x}px, ${y}px) scale(${scale})` }, { transform: "none" }],
      { duration: 420, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
    );
  }, [set, from]);

  return (
    <article className="sets-panel" aria-label={`Set ${set.number}`} style={themeStyle(set)}>
      <div className={`sets-panel__hero${set.image ? " has-photo" : ""}`}>
        {set.image && <img ref={photo} className="sets-panel__photo" src={set.image} alt={`Set ${set.number}, ${set.name}`} />}
        <span className="sets-panel__kicker">
          {set.theme?.name ?? "No theme"}
          {set.year ? ` · ${set.year}` : ""}
        </span>
        <span className="sets-panel__number">{set.number}</span>
        <h2>{set.name}</h2>
      </div>
      <div className="sets-panel__body">
        <div className="sets-panel__row">
          <span className="sets-panel__label">Minifigures</span>
          <span>
            {set.have} of {set.total} in the collection
          </span>
        </div>
        {set.figures.length ? (
          <ul className="sets-figures">
            {set.figures.map(figure => (
              <SetFigure key={figure.id} figure={figure} size="large" onOpen={onOpen} />
            ))}
          </ul>
        ) : (
          <p className="sets-none">BrickLink lists no minifigures for this set.</p>
        )}
        <dl className="sets-facts">
          <dt>Status</dt>
          <dd>
            {set.owned ? "Owned" : set.wishlist ? "Wanted, on the wishlist" : "Not owned"}
            {set.owned && (set.complete ? " · every figure in the collection" : " · some figures missing")}
          </dd>
          <dt>Kind</dt>
          <dd>{set.replica ? "Replica, not official LEGO. Its figures are marked as replicas." : "Official LEGO"}</dd>
          <dt>BrickLink</dt>
          <dd>
            <a href={set.url} target="_blank" rel="noopener noreferrer">
              {set.id}
            </a>
          </dd>
        </dl>
      </div>
    </article>
  );
}

export default function SetsPage() {
  const wide = useMediaQuery("(min-width: 1001px)");
  const [filter, setFilter] = useState("all");
  const [themeKey, setThemeKey] = useState("all");
  const [chosen, setChosen] = useState(() => ({ id: askedSet(), from: null }));
  // a link to a set opens it, also where it has to come up in a sheet
  const [sheet, setSheet] = useState(() => !!askedSet());
  const [details, setDetails] = useState(null);
  const grid = useRef(null);

  // a link to another set while this page is open (a figure's "In your sets") only changes
  // the address, so follow it
  useEffect(() => {
    const onHash = () => {
      if (!askedSet()) return;
      setFilter("all");
      setThemeKey("all");
      setChosen({ id: askedSet(), from: null });
      setSheet(true);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // themes in their usual order, only those with something to show, then any set without one
  const groups = useMemo(() => {
    const test = FILTERS.find(([key]) => key === filter)[2];
    const shown = sets.filter(set => test(set) && inTheme(set, themeKey));
    return [...themes, OTHER]
      .map(theme => ({
        theme,
        sets: shown.filter(set => (set.theme?.key ?? "") === theme.key).sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.id.localeCompare(b.id))
      }))
      .filter(group => group.sets.length);
  }, [filter, themeKey]);

  const filters = useMemo(
    () => FILTERS.map(([key, label, test]) => ({ key, label, count: sets.filter(set => test(set) && inTheme(set, themeKey)).length })),
    [themeKey]
  );

  const current = groups.flatMap(group => group.sets).find(set => set.id === chosen.id) ?? groups[0]?.sets[0] ?? null;

  const choose = (set, tile) => {
    playUi("drop");
    setChosen({ id: set.id, from: wide ? tile.querySelector(".set-tile__photo")?.getBoundingClientRect() ?? null : null });
    if (!wide) setSheet(true);
    // keeps the address pointing at the set, without adding a history entry per click
    window.history.replaceState(null, "", `#/sets?set=${encodeURIComponent(set.id)}`);
  };

  const closeDetails = useCallback(() => setDetails(null), []);
  const changeVariant = useCallback(index => setDetails(open => ({ ...open, variantIndex: index })), []);

  const countOf = key => {
    const list = sets.filter(set => inTheme(set, key));
    return `${list.filter(set => set.owned).length} / ${list.length} owned`;
  };

  if (!sets.length) {
    return (
      <main className="page">
        <PageHeader route="sets" />
        <p className="sets-none">
          No sets yet. They are added with <code>npm run dev</code>, on the Register page's Set tab: give it a BrickLink set
          number and it brings the set's minifigures in with it.
        </p>
      </main>
    );
  }

  const have = sets.reduce((total, set) => total + set.have, 0);
  const total = sets.reduce((sum, set) => sum + set.total, 0);

  return (
    <main className="page page--screen sets">
      <PageHeader route="sets">
        <FilterBar label="Show" options={filters} value={filter} onChange={setFilter} />
      </PageHeader>
      <div className="sets-choices">
        <ThemeTabs value={themeKey} onChange={setThemeKey} only={themesWithSets} countOf={countOf} />
        <span className="sets-score">
          <span>
            <b>{have}</b> of {total} figures from these sets
          </span>
          <Progress have={have} total={total} />
        </span>
      </div>

      <div className="sets-body">
        <div key={`${filter}-${themeKey}`} ref={grid} className="sets-groups" onKeyDown={event => moveFocus(grid.current, event)}>
          {groups.length === 0 && <p className="sets-none">No set matches these filters.</p>}
          {groups.map(({ theme, sets: list }) => (
            <section key={theme.key} className="sets-group" aria-labelledby={`sets-${theme.key || "other"}`}>
              <h2 id={`sets-${theme.key || "other"}`}>
                {theme.name} <small>{list.length} {list.length === 1 ? "set" : "sets"}</small>
              </h2>
              <div className="sets-grid">
                {list.map((set, index) => (
                  <SetTile key={set.id} set={set} current={wide && set === current} first={index === 0} onChoose={choose} />
                ))}
              </div>
            </section>
          ))}
        </div>

        {wide && current && <SetPanel key={current.id} set={current} from={chosen.from} onOpen={setDetails} />}
      </div>

      <KeyHints hints={[["Arrows", "Move"], ["Enter", "Choose"], ["Q E", "Theme"]]} />

      {!wide && sheet && current && (
        <Sheet label={`Set ${current.number}`} onClose={() => setSheet(false)}>
          <SetPanel set={current} from={null} onOpen={setDetails} />
        </Sheet>
      )}
      {details && (
        <FigureSheet character={details.character} variantIndex={details.variantIndex} onVariant={changeVariant} onClose={closeDetails} />
      )}
    </main>
  );
}
