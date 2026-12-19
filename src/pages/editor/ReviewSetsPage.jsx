import { useEffect, useMemo, useState } from "react";
import { isMap, isSeq } from "yaml";
import { setCatalogUrl, setNumber } from "../../data/sets.js";
import { themes } from "../../data/collection.js";
import { catalogUrl } from "../../../scripts/lib/bricklink.js";
import { themeText } from "./registerYaml.js";
import { download, useYamlDoc } from "./useYamlDoc.js";
import { useThemeFiles } from "./useThemeFiles.js";
import "./editor.css";

const BASE = import.meta.env.BASE_URL;
const UNKNOWN = `${BASE}minifigures_images/thumbnails/unknown_character.webp`;
const thumbnail = id => `${BASE}minifigures_images/thumbnails/${id}.webp`;
const themeName = key => themes.find(theme => theme.key === key)?.name ?? key;

// What a set or a figure was answered with, kept in the browser (localStorage) and not in
// the data: "the figures came loose, I can't say" changes nothing in the files, but it
// should stop the question coming back every time the page opens
const REVIEWED_KEY = "review-sets:reviewed";
function useReviewed() {
  const [reviewed, setReviewed] = useState(() => new Set(JSON.parse(localStorage.getItem(REVIEWED_KEY) ?? "[]")));
  useEffect(() => localStorage.setItem(REVIEWED_KEY, JSON.stringify([...reviewed])), [reviewed]);
  const toggle = (key, on = !reviewed.has(key)) =>
    setReviewed(current => {
      const next = new Set(current);
      on ? next.add(key) : next.delete(key);
      return next;
    });
  return { has: key => reviewed.has(key), toggle, clear: () => setReviewed(new Set()) };
}

// Puts `key: value` in a YAML map: in place if the key is there, otherwise right after the
// last of `after` that the map has, so the files keep their usual order of fields
function putField(doc, map, key, value, after) {
  if (!isMap(map)) return;
  const existing = map.items.findIndex(pair => pair.key?.value === key);
  if (existing >= 0) {
    map.items[existing].value = doc.createNode(value);
    return;
  }
  const anchor = Math.max(-1, ...after.map(name => map.items.findIndex(pair => pair.key?.value === name)));
  map.items.splice(anchor + 1, 0, doc.createPair(key, value));
}

const SET_ORDER = ["id", "name", "year", "theme", "owned", "wishlist"];
const VARIANT_ORDER = ["label", "image", "owned", "wishlist"];

// The questions this page asks, each a tab
const QUESTIONS = {
  own: {
    label: "Do you own the set?",
    help: "Sets you do not own (and do not want) that hold figures you do. Either you have the set, or the figures came on their own (from BrickLink, say). A figure moved or removed from such a set takes the set with it when it was the last one."
  },
  lacking: {
    label: "Owned sets lacking figures",
    help: "Sets marked owned where some figures are not owned, or not in the collection at all."
  },
  replica: {
    label: "Replica mix-ups",
    help: "A replica set's figures carry replica: true; an official set you own should not hold replica figures."
  },
  orphan: {
    label: "Figures in no set",
    help: "Owned figures that no set lists. Add one to a set, or leave it as a loose figure."
  }
};

// Looks at the sets and the figures and finds what needs a decision. DEV ONLY.
export default function ReviewSetsPage() {
  const setsDoc = useYamlDoc(themeText("sets"));
  const themeFiles = useThemeFiles();
  const reviewed = useReviewed();
  const [question, setQuestion] = useState("own");
  const [themeKey, setThemeKey] = useState("");
  const [showReviewed, setShowReviewed] = useState(false);
  const [query, setQuery] = useState("");

  // every variant with a code, from the theme files as edited so far
  const figures = new Map();
  for (const theme of themes) {
    themeFiles.data(theme.key).forEach((character, c) =>
      (character.variants ?? []).forEach((variant, v) => {
        const id = variant?.image == null ? "" : String(variant.image);
        if (!id || figures.has(id)) return;
        figures.set(id, { id, themeKey: theme.key, name: character.name, label: variant.label ?? "", owned: !!variant.owned, replica: !!variant.replica, c, v });
      })
    );
  }

  const sets = (Array.isArray(setsDoc.data) ? setsDoc.data : []).map((raw, index) => ({
    index,
    id: String(raw.id),
    name: raw.name ?? String(raw.id),
    year: raw.year ?? "",
    themeKey: raw.theme ?? "",
    owned: !!raw.owned,
    wishlist: !!raw.wishlist,
    replica: !!raw.replica,
    figureIds: (raw.figures ?? []).map(String)
  }));
  const setsOf = new Map();
  for (const set of sets) for (const id of set.figureIds) setsOf.set(id, [...(setsOf.get(id) ?? []), set]);

  const items = {
    // a set on the wishlist that holds a figure you own is no contradiction
    own: sets.filter(set => !set.owned && !set.wishlist && set.figureIds.some(id => figures.get(id)?.owned)).map(set => ({ key: `own:${set.id}`, set })),
    lacking: sets.filter(set => set.owned && set.figureIds.some(id => !figures.get(id)?.owned)).map(set => ({ key: `lacking:${set.id}`, set })),
    replica: sets
      .filter(set => {
        const owned = set.figureIds.map(id => figures.get(id)).filter(figure => figure?.owned);
        return set.owned && (set.replica ? owned.some(figure => !figure.replica) : owned.some(figure => figure.replica));
      })
      .map(set => ({ key: `replica:${set.id}`, set })),
    orphan: [...figures.values()].filter(figure => figure.owned && !setsOf.has(figure.id)).map(figure => ({ key: `orphan:${figure.id}`, figure }))
  };

  const matches = item => {
    const themeOf = item.set?.themeKey ?? item.figure.themeKey;
    if (themeKey && themeOf !== themeKey) return false;
    if (!query.trim()) return true;
    const text = item.set
      ? [item.set.id, item.set.name, ...item.set.figureIds.flatMap(id => [id, figures.get(id)?.name])].join(" ")
      : [item.figure.id, item.figure.name, item.figure.label].join(" ");
    return text.toLowerCase().includes(query.trim().toLowerCase());
  };
  const open = list => list.filter(item => !reviewed.has(item.key));
  const visible = items[question].filter(item => matches(item) && (showReviewed || !reviewed.has(item.key)));

  // ---------- edits ----------
  const setIndex = (doc, id) => (doc.toJS() ?? []).findIndex(entry => String(entry?.id) === id);
  const editSet = (id, edit) =>
    setsDoc.change(doc => {
      const index = setIndex(doc, id);
      if (index >= 0) edit(doc, doc.getIn([index], true), index);
    });
  const markOwned = (set, replica) =>
    editSet(set.id, (doc, map) => {
      putField(doc, map, "owned", true, SET_ORDER);
      map.delete("wishlist");
      if (replica) putField(doc, map, "replica", true, SET_ORDER);
    });
  const markNotOwned = set => editSet(set.id, (doc, map) => putField(doc, map, "owned", false, SET_ORDER));
  const removeSet = set => editSet(set.id, (doc, map, index) => doc.deleteIn([index]));
  const removeFigure = (set, figureId) =>
    editSet(set.id, (doc, map, index) => {
      const seq = map.get("figures", true);
      if (!isSeq(seq)) return;
      const at = seq.items.findIndex(item => String(item.value ?? item) === figureId);
      if (at >= 0) seq.items.splice(at, 1);
      // a set you do not own that is left with no figures was only there for that figure
      if (!seq.items.length && !set.owned) doc.deleteIn([index]);
    });
  const addFigure = (target, figureId) =>
    setsDoc.change(doc => {
      const index = setIndex(doc, target.id);
      if (index >= 0) {
        const seq = doc.getIn([index, "figures"], true);
        if (isSeq(seq) && !seq.items.some(item => String(item.value ?? item) === figureId)) seq.add(doc.createNode(figureId));
        return;
      }
      const fields = { id: target.id, name: target.name };
      if (target.year) fields.year = /^\d+$/.test(target.year) ? Number(target.year) : target.year;
      fields.theme = target.themeKey;
      fields.owned = !!target.owned;
      fields.figures = [figureId];
      const node = doc.createNode(fields);
      node.get("figures", true).flow = true;
      doc.add(node);
    });
  const setFigureFlags = (figureIds, flags) => {
    for (const id of figureIds) {
      const figure = figures.get(id);
      if (!figure) continue;
      themeFiles.change(figure.themeKey, doc => {
        const map = doc.getIn([figure.c, "variants", figure.v], true);
        for (const [key, value] of Object.entries(flags)) putField(doc, map, key, value, VARIANT_ORDER);
        if (flags.owned) map.delete("wishlist");
      });
    }
  };

  if (!import.meta.env.DEV) return null;

  const dirty = setsDoc.dirty || themeFiles.dirtyKeys.length > 0;
  const total = Object.values(items).reduce((sum, list) => sum + open(list).length, 0);

  return (
    <main className="ed">
      <header className="ed-header">
        <div>
          <h1>
            Review sets <span className="ed-badge">local only</span>
          </h1>
          <p>
            Finds where the sets and the figures disagree and asks what is true. Changes stay in this tab until you download the
            files and put them over the ones in <code>data/</code>. “Came loose” only hides the question, in this browser.
          </p>
        </div>
        <div className="ed-downloads">
          {setsDoc.dirty && (
            <button type="button" className="ed-button ed-button--primary" onClick={() => download("sets.yaml", setsDoc.text())}>
              sets.yaml
            </button>
          )}
          {themeFiles.dirtyKeys.map(key => (
            <button key={key} type="button" className="ed-button ed-button--primary" onClick={() => download(`${key}.yaml`, themeFiles.text(key))}>
              {key}.yaml
            </button>
          ))}
          {dirty && (
            <button
              type="button"
              className="ed-button ed-button--danger"
              onClick={() => {
                setsDoc.reset();
                themeFiles.reset();
              }}
            >
              Undo all
            </button>
          )}
        </div>
      </header>

      <p className="ed-summary">
        <b>{total}</b> question{total === 1 ? "" : "s"} open across <b>{sets.length}</b> sets.
        {dirty ? " Unsaved changes: download the files above." : ""}
      </p>

      <div className="ed-tabs" role="tablist" aria-label="Questions">
        {Object.entries(QUESTIONS).map(([key, info]) => (
          <button key={key} type="button" role="tab" aria-selected={question === key} onClick={() => setQuestion(key)}>
            {info.label} <small>{open(items[key]).length}</small>
          </button>
        ))}
      </div>
      <p className="ed-hint">{QUESTIONS[question].help}</p>

      <div className="ed-filters">
        <div className="ed-row">
          <input type="search" placeholder="Search a set, a figure or a code" value={query} onChange={event => setQuery(event.target.value)} aria-label="Search" />
          <select value={themeKey} onChange={event => setThemeKey(event.target.value)} aria-label="Theme">
            <option value="">All themes</option>
            {themes.map(theme => (
              <option key={theme.key} value={theme.key}>
                {theme.name}
              </option>
            ))}
          </select>
        </div>
        <label className="ed-check">
          <input type="checkbox" checked={showReviewed} onChange={event => setShowReviewed(event.target.checked)} /> Show answered
        </label>
      </div>

      {visible.length === 0 ? (
        <p className="ed-hint">Nothing left to answer here.</p>
      ) : (
        <ul className="ed-review">
          {visible.map(item => (
            <li key={item.key} className={reviewed.has(item.key) ? "is-answered" : ""}>
              {item.set ? (
                <SetCard set={item.set} figures={figures} setsOf={setsOf} onRemoveFigure={id => removeFigure(item.set, id)} sets={sets} onMove={(id, target) => {
                  addFigure(target, id);
                  removeFigure(item.set, id);
                }}>
                  {question === "own" && (
                    <>
                      <button type="button" className="ed-button ed-button--primary" onClick={() => markOwned(item.set, false)}>
                        I have this set
                      </button>
                      <button type="button" className="ed-button" onClick={() => {
                        markOwned(item.set, true);
                        setFigureFlags(item.set.figureIds.filter(id => figures.get(id)?.owned), { replica: true });
                      }}>
                        I have a replica
                      </button>
                      <button type="button" className="ed-button" onClick={() => reviewed.toggle(item.key)}>
                        {reviewed.has(item.key) ? "Ask again" : "Came loose / not sure"}
                      </button>
                      <button type="button" className="ed-button ed-button--danger" onClick={() => removeSet(item.set)}>
                        Remove set
                      </button>
                    </>
                  )}
                  {question === "lacking" && (
                    <>
                      <button type="button" className="ed-button ed-button--primary" onClick={() =>
                        setFigureFlags(item.set.figureIds.filter(id => figures.has(id) && !figures.get(id).owned), item.set.replica ? { owned: true, replica: true } : { owned: true })
                      }>
                        I have all its figures
                      </button>
                      <button type="button" className="ed-button" onClick={() => markNotOwned(item.set)}>
                        I don't have the set
                      </button>
                      <button type="button" className="ed-button" onClick={() => reviewed.toggle(item.key)}>
                        {reviewed.has(item.key) ? "Ask again" : "That's right"}
                      </button>
                    </>
                  )}
                  {question === "replica" &&
                    (item.set.replica ? (
                      <button type="button" className="ed-button ed-button--primary" onClick={() =>
                        setFigureFlags(item.set.figureIds.filter(id => figures.get(id)?.owned && !figures.get(id).replica), { replica: true })
                      }>
                        Its figures are replicas
                      </button>
                    ) : (
                      <button type="button" className="ed-button ed-button--primary" onClick={() => markOwned(item.set, true)}>
                        The set is a replica
                      </button>
                    ))}
                  {question === "replica" && (
                    <button type="button" className="ed-button" onClick={() => reviewed.toggle(item.key)}>
                      {reviewed.has(item.key) ? "Ask again" : "That's right"}
                    </button>
                  )}
                </SetCard>
              ) : (
                <FigureRow figure={item.figure} sets={sets} onAdd={target => addFigure(target, item.figure.id)}>
                  <button type="button" className="ed-button" onClick={() => reviewed.toggle(item.key)}>
                    {reviewed.has(item.key) ? "Ask again" : "Loose figure"}
                  </button>
                </FigureRow>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

// A figure as a round picture: gold ring owned, faded not owned, dashed lilac replica, a
// question mark when the collection does not have it
function Token({ id, figure }) {
  const state = !figure ? "unknown" : figure.owned ? "owned" : "missing";
  return (
    <span className={`ed-token ed-token--${state}${figure?.replica ? " ed-token--replica" : ""}`}>
      <img src={figure ? thumbnail(id) : UNKNOWN} alt="" width="48" height="48" loading="lazy" onError={event => (event.currentTarget.src = UNKNOWN)} />
    </span>
  );
}

function SetCard({ set, figures, setsOf, sets, onRemoveFigure, onMove, children }) {
  const [moving, setMoving] = useState(null);
  return (
    <>
      <div className="ed-review__set">
        <span className={`ed-set-box${set.replica ? " ed-set-box--replica" : ""}`}>{setNumber(set.id)}</span>
        <div>
          <b>{set.name}</b>
          <p className="ed-hint">
            <a href={setCatalogUrl(set.id)} target="_blank" rel="noreferrer">
              {set.id}
            </a>
            {set.year ? ` · ${set.year}` : ""} · {themeName(set.themeKey)} · {set.owned ? "owned" : set.wishlist ? "wanted" : "not owned"}
            {set.replica ? " · replica" : ""}
          </p>
        </div>
      </div>
      <ul className="ed-review__figures">
        {/* the figures you own first: they are what the question is about */}
        {[...set.figureIds].sort((a, b) => Number(!!figures.get(b)?.owned) - Number(!!figures.get(a)?.owned)).map(id => {
          const figure = figures.get(id);
          const others = (setsOf.get(id) ?? []).filter(other => other.id !== set.id);
          return (
            <li key={id}>
              <Token id={id} figure={figure} />
              <div className="ed-review__who">
                <span>
                  {figure ? figure.name : "not in the collection"}
                  {figure?.label && <small> · {figure.label}</small>}
                </span>
                <small>
                  <a href={catalogUrl(id)} target="_blank" rel="noreferrer">
                    {id}
                  </a>{" "}
                  · {figure ? (figure.owned ? "owned" : "not owned") : "register it from the Register page's Set tab"}
                  {figure?.replica ? ", replica" : ""}
                </small>
                {others.length > 0 && (
                  <small className={others.some(other => other.owned) ? "ed-review__also is-owned" : "ed-review__also"}>
                    also in {others.map(other => `${setNumber(other.id)}${other.owned ? " (owned)" : ""}`).join(", ")}
                  </small>
                )}
                {moving === id && (
                  <SetPicker
                    sets={sets.filter(other => other.id !== set.id)}
                    themeKey={figure?.themeKey ?? set.themeKey}
                    action="Move"
                    onPick={target => {
                      onMove(id, target);
                      setMoving(null);
                    }}
                    onCancel={() => setMoving(null)}
                  />
                )}
              </div>
              {moving !== id && (
                <div className="ed-row">
                  <button type="button" className="ed-link" onClick={() => setMoving(id)}>
                    Other set…
                  </button>
                  <button type="button" className="ed-link" onClick={() => onRemoveFigure(id)}>
                    Remove
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="ed-row">{children}</div>
    </>
  );
}

function FigureRow({ figure, sets, onAdd, children }) {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <div className="ed-review__set">
        <Token id={figure.id} figure={figure} />
        <div className="ed-review__who">
          <span>
            {figure.name}
            {figure.label && <small> · {figure.label}</small>}
          </span>
          <small>
            <a href={catalogUrl(figure.id)} target="_blank" rel="noreferrer">
              {figure.id}
            </a>{" "}
            · {themeName(figure.themeKey)}
            {figure.replica ? " · replica" : ""}
          </small>
        </div>
      </div>
      {adding ? (
        <SetPicker sets={sets} themeKey={figure.themeKey} action="Add" onPick={target => (onAdd(target), setAdding(false))} onCancel={() => setAdding(false)} />
      ) : (
        <div className="ed-row">
          <button type="button" className="ed-button ed-button--primary" onClick={() => setAdding(true)}>
            Add to a set…
          </button>
          {children}
        </div>
      )}
    </>
  );
}

// Choose a set by number: one already in sets.yaml, or a new one, which then needs a name
function SetPicker({ sets, themeKey, action, onPick, onCancel }) {
  const [number, setNumberText] = useState("");
  const [name, setName] = useState("");
  const [year, setYear] = useState("");
  const [theme, setTheme] = useState(themeKey);
  const [owned, setOwned] = useState(false);
  const id = /^[a-z0-9]+$/i.test(number.trim()) ? `${number.trim()}-1` : number.trim();
  const existing = sets.find(set => set.id.toLowerCase() === id.toLowerCase());
  const ready = existing || (id && name.trim());
  return (
    <form
      className="ed-review__picker"
      onSubmit={event => {
        event.preventDefault();
        if (!ready) return;
        onPick(existing ?? { id, name: name.trim(), year: year.trim(), themeKey: theme, owned });
      }}
    >
      <input type="text" list="review-sets-ids" placeholder="Set number, e.g. 6867" value={number} onChange={event => setNumberText(event.target.value)} aria-label="Set number" autoFocus />
      <datalist id="review-sets-ids">
        {sets.map(set => (
          <option key={set.id} value={set.id}>
            {set.name}
          </option>
        ))}
      </datalist>
      {existing ? (
        <small>
          {existing.name}
          {existing.owned ? " (owned)" : ""}
        </small>
      ) : (
        id && (
          <>
            <input type="text" placeholder="Name (new set)" value={name} onChange={event => setName(event.target.value)} aria-label="Set name" />
            <input type="text" placeholder="Year" value={year} onChange={event => setYear(event.target.value)} aria-label="Year" size="5" />
            <select value={theme} onChange={event => setTheme(event.target.value)} aria-label="Theme">
              {themes.map(each => (
                <option key={each.key} value={each.key}>
                  {each.name}
                </option>
              ))}
            </select>
            <label className="ed-check">
              <input type="checkbox" checked={owned} onChange={event => setOwned(event.target.checked)} /> owned
            </label>
          </>
        )
      )}
      <button type="submit" className="ed-button ed-button--primary" disabled={!ready}>
        {action}
      </button>
      <button type="button" className="ed-button" onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}
