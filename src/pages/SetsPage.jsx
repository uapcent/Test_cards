import { useEffect, useState } from "react";
import DetailsDialog from "../components/DetailsDialog.jsx";
import { Icon, ThemeIcon } from "../components/icons.jsx";
import { catalogUrl } from "../../scripts/lib/bricklink.js";
import { themes } from "../data/collection.js";
import { sets } from "../data/sets.js";
import "./sets.css";

// The sets in data/sets.yaml, grouped by theme, newest first. A set is a tile; choosing one
// shows its minifigures as tokens, and a token opens the same details panel as everywhere
// else. Sets are added on the dev-only Register page (Set tab). See docs/ui-design.md.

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
        <button type="button" className={classes.join(" ")} onClick={() => onOpen(figure)} aria-label={`${name}${label ? `, ${label}` : ""}, ${status}`}>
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

export default function SetsPage() {
  const [filter, setFilter] = useState("all");
  const [themeKey, setThemeKey] = useState(null);
  const [chosen, setChosen] = useState(askedSet);
  const [details, setDetails] = useState(null);

  // a link to another set while this page is open (a figure's "In your sets") only changes
  // the address, so follow it
  useEffect(() => {
    const onHash = () => askedSet() && setChosen(askedSet());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const test = FILTERS.find(([key]) => key === filter)[2];
  const shown = sets.filter(test).filter(set => !themeKey || (set.theme?.key ?? "") === themeKey);

  // themes in their usual order, only those that have sets, then any set without a theme
  const groups = [...themes, OTHER]
    .map(theme => ({
      theme,
      sets: shown.filter(set => (set.theme?.key ?? "") === theme.key).sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.id.localeCompare(b.id))
    }))
    .filter(group => group.sets.length);

  const themeChoices = [...themes, OTHER].filter(theme => sets.some(set => (set.theme?.key ?? "") === theme.key));
  const current = shown.find(set => set.id === chosen) ?? groups[0]?.sets[0] ?? null;

  const choose = set => {
    setChosen(set.id);
    // keeps the address pointing at the set, without adding a history entry per click
    window.history.replaceState(null, "", `#/sets?set=${encodeURIComponent(set.id)}`);
  };

  const owned = sets.filter(set => set.owned).length;
  const wanted = sets.filter(set => set.wishlist).length;
  const figuresHave = sets.reduce((total, set) => total + set.have, 0);
  const figuresTotal = sets.reduce((total, set) => total + set.total, 0);
  const share = figuresTotal ? Math.round((figuresHave / figuresTotal) * 100) : 0;

  if (!sets.length) {
    return (
      <main className="sets sets--empty">
        <h1>No sets yet</h1>
        <p>
          Sets are added with <code>npm run dev</code>, on the Register page's Set tab. Give it a BrickLink set number and it
          brings the set's minifigures in with it.
        </p>
      </main>
    );
  }

  return (
    <main className="sets">
      <header className="sets-header">
        <div className="sets-header__count">
          <span className="sets-header__kicker">Sets in the collection</span>
          <div className="sets-header__numbers">
            <b>{owned}</b> <span>owned</span>
            <b className="is-gold">{wanted}</b> <span>wanted</span>
            <b>{sets.length - owned - wanted}</b> <span>not owned</span>
          </div>
          <span className="sets-header__figures">
            Their figures: <b>{figuresHave} of {figuresTotal}</b> in the collection ({share}%)
          </span>
          <span className="sets-header__bar" aria-hidden="true">
            <span style={{ width: `${share}%` }} />
          </span>
        </div>

        <div className="sets-header__filters">
          <div className="sets-filters" role="group" aria-label="Show">
            {FILTERS.map(([key, label, keep]) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label} <small>{sets.filter(keep).length}</small>
              </button>
            ))}
          </div>
          {themeChoices.length > 1 && (
            <div className="sets-themes" role="group" aria-label="Theme">
              <button type="button" aria-pressed={themeKey === null} onClick={() => setThemeKey(null)}>
                All themes
              </button>
              {themeChoices.map(theme => (
                <button key={theme.key} type="button" aria-pressed={themeKey === theme.key} onClick={() => setThemeKey(theme.key)}>
                  {theme.icon && <ThemeIcon name={theme.icon} size={16} />}
                  {theme.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="sets-body">
        <div className="sets-groups">
          {groups.length === 0 && <p className="sets-none">No set matches these filters.</p>}
          {groups.map(({ theme, sets: inTheme }) => (
            <section key={theme.key} className="sets-group" aria-labelledby={`sets-${theme.key || "other"}`}>
              <h2 id={`sets-${theme.key || "other"}`}>
                {theme.name} <small>{inTheme.length} {inTheme.length === 1 ? "set" : "sets"}</small>
              </h2>
              <div className="sets-grid">
                {inTheme.map(set => {
                  const [badge, kind] = badgeOf(set);
                  return (
                    <button
                      key={set.id}
                      type="button"
                      className={`set-tile${set === current ? " is-current" : ""}${set.owned ? "" : " is-wanted"}`}
                      aria-pressed={set === current}
                      onClick={() => choose(set)}
                      style={{ "--theme-accent": set.theme?.accent ?? "#3a404c", ...(set.theme?.art ? { "--theme-art": `url("${set.theme.art}")` } : {}) }}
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
                })}
              </div>
            </section>
          ))}
        </div>

        {current && (
          <aside
            className="sets-panel"
            aria-label={`Set ${current.number}`}
            style={{ "--theme-accent": current.theme?.accent ?? "#3a404c", ...(current.theme?.art ? { "--theme-art": `url("${current.theme.art}")` } : {}) }}
          >
            <div className={`sets-panel__hero${current.image ? " has-photo" : ""}`}>
              {current.image && <img className="sets-panel__photo" src={current.image} alt={`Set ${current.number}, ${current.name}`} />}
              <span className="sets-panel__kicker">
                {current.theme?.name ?? "No theme"}
                {current.year ? ` · ${current.year}` : ""}
              </span>
              <span className="sets-panel__number">{current.number}</span>
              <h2>{current.name}</h2>
            </div>
            <div className="sets-panel__body">
              <div className="sets-panel__row">
                <span className="sets-panel__label">Minifigures</span>
                <span>
                  {current.have} of {current.total} in the collection
                </span>
              </div>
              {current.figures.length ? (
                <ul className="sets-figures">
                  {current.figures.map(figure => (
                    <SetFigure key={figure.id} figure={figure} size="large" onOpen={setDetails} />
                  ))}
                </ul>
              ) : (
                <p className="sets-none">BrickLink lists no minifigures for this set.</p>
              )}
              <dl className="sets-facts">
                <dt>Status</dt>
                <dd>
                  {current.owned ? "Owned" : current.wishlist ? "Wanted, on the wishlist" : "Not owned"}
                  {current.owned && (current.complete ? " · every figure in the collection" : " · some figures missing")}
                </dd>
                <dt>Kind</dt>
                <dd>{current.replica ? "Replica, not official LEGO. Its figures are marked as replicas." : "Official LEGO"}</dd>
                <dt>BrickLink</dt>
                <dd>
                  <a href={current.url} target="_blank" rel="noopener noreferrer">
                    {current.id}
                  </a>
                </dd>
              </dl>
            </div>
          </aside>
        )}
      </div>

      {details && (
        <DetailsDialog
          character={details.character}
          variantIndex={details.variantIndex}
          onVariant={index => setDetails(open => ({ ...open, variantIndex: index }))}
          onClose={() => setDetails(null)}
        />
      )}
    </main>
  );
}
