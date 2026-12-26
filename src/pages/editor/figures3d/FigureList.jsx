import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { themes } from "../../../data/collection.js";
import { ItemIcon } from "../../../components/PartIcon.jsx";
import { FILTERS, ORDERS, isChecked, isExact } from "./reviewFigures.js";

// The figures on the left: what to look for, and who was found.
//   search   a ref to the search field, for the page's "/"
export default function FigureList({ review, search }) {
  const { figures, list, view, change, open, before, after } = review;
  const rows = useRef(null);
  const choose = useCallback(id => change({ id }, { step: true }), [change]);
  const known = useMemo(() => new Set(figures.map(figure => figure.themeKey)), [figures]);

  // The open one stays in sight. Only the list is moved, never the page
  useEffect(() => {
    const box = rows.current;
    const row = box.querySelector('[aria-current="true"]');
    if (!row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top >= box.scrollTop && bottom <= box.scrollTop + box.clientHeight) return;
    const near = top < box.scrollTop ? box.scrollTop - top < box.clientHeight : bottom - box.scrollTop < 2 * box.clientHeight;
    // the next one just comes in; from far away it is put in the middle
    box.scrollTop = !near ? top - box.clientHeight / 2 : top < box.scrollTop ? top : bottom - box.clientHeight;
  }, [open?.id, list]);

  const onKeyDown = event => {
    if (event.key === "Escape") {
      // the browser would empty it
      event.preventDefault();
      if (view.q) change({ q: "" });
      else event.target.blur();
    }
    if (event.key === "Enter" && list.shown[0]) choose((list.shown.find(figure => figure.id === view.id) ?? list.shown[0]).id);
    const next = event.key === "ArrowDown" ? after : event.key === "ArrowUp" ? before : null;
    if (next) {
      event.preventDefault();
      change({ id: next });
    }
  };

  return (
    <section className="f3-list" aria-label="Figures">
      <label className="f3-search">
        <span className="f3-search__sign" aria-hidden="true">⌕</span>
        <input ref={search} type="search" value={view.q} placeholder="Name, ID, item, part…" aria-label="Search figures" onChange={event => change({ q: event.target.value })} onKeyDown={onKeyDown} />
        <kbd aria-hidden="true">/</kbd>
      </label>
      <div className="f3-chips" role="group" aria-label="Show">
        {Object.entries(FILTERS).map(([key, { label }]) => (
          <button key={key} type="button" aria-pressed={view.show === key} onClick={() => change({ show: key })}>
            {label} <small>{list.counts[key]}</small>
          </button>
        ))}
      </div>
      <div className="f3-sorting">
        <select aria-label="Theme" value={view.theme} onChange={event => change({ theme: event.target.value })}>
          <option value="all">All themes</option>
          {themes.filter(theme => known.has(theme.key)).map(theme => (
            <option key={theme.key} value={theme.key}>{theme.name}</option>
          ))}
        </select>
        <select aria-label="Order" value={view.sort} onChange={event => change({ sort: event.target.value })}>
          {Object.entries(ORDERS).map(([key, { label }]) => (
            <option key={key} value={key}>By {label.toLowerCase() === "id" ? "ID" : label.toLowerCase()}</option>
          ))}
        </select>
      </div>
      <p className="f3-count" role="status">{list.shown.length} of {figures.length}</p>
      <ul ref={rows} className="f3-rows">
        {list.shown.map(figure => (
          <Row key={figure.id} figure={figure} open={figure.id === view.id} onOpen={choose} />
        ))}
        {list.shown.length === 0 && (
          <li className="f3-none">
            No figure is like that.{" "}
            <button type="button" className="ed-link" onClick={() => change({ q: "", show: "all", theme: "all" })}>Show all</button>
          </li>
        )}
      </ul>
    </section>
  );
}

const Row = memo(function Row({ figure, open, onOpen }) {
  const { id, name, label, thumbnail, holds } = figure;
  return (
    <li>
      <button type="button" aria-current={open || undefined} onClick={() => onOpen(id)}>
        {thumbnail ? <img src={thumbnail} alt="" loading="lazy" width="38" height="38" /> : <i className="f3-rows__blank" />}
        <span>
          <b>{name}</b>
          <small title={label}>{id}{label && ` · ${label}`}</small>
        </span>
        {holds[0] && <ItemIcon slug={holds[0].slug} size={26} title={`Holds: ${holds.map(item => item.name).join(", ")}`} />}
        <State figure={figure} />
      </button>
    </li>
  );
});

function State({ figure }) {
  if (figure.marked) return <Sign className="is-marked" title="Marked by hand">✕</Sign>;
  if (isChecked(figure)) return <Sign className="is-right" title="Looks right">✓</Sign>;
  if (figure.check === "changed") return <Sign className="is-changed" title="Built again since you checked it">↻</Sign>;
  if (!figure.flat && !isExact(figure)) return <Sign className="is-off" title="Has a part missing or replaced">●</Sign>;
  return null;
}

const Sign = ({ className, title, children }) => (
  <i className={`f3-sign ${className}`} role="img" aria-label={title} title={title}>
    {children}
  </i>
);
