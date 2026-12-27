import { useMemo, useRef, useState } from "react";
import ItemKinds from "../../../components/ItemKinds.jsx";
import { ItemIcon } from "../../../components/PartIcon.jsx";
import { searchShelf } from "../../../lib/itemShelf.js";
import { mark, markOf, useFigureMarks } from "../figureMarks.js";
import { useRecentItems } from "./hands.js";

// Everything a figure can hold, by its picture
//   shelf    from shelve()
//   side     the hand it is for
//   held     what is in it now
//   ready    whether the figure is there to take it
export default function ItemPicker({ figure, shelf, side, held, ready, search, onPick }) {
  const [query, setQuery] = useState("");
  const [use, setUse] = useState("all");
  const found = useMemo(() => searchShelf(shelf, { query, use }), [shelf, query, use]);
  const slugs = useRecentItems();
  const recent = slugs.map(slug => shelf.find(item => item.slug === slug)).filter(Boolean);
  const onKeyDown = event => {
    if (event.key === "Enter" && found.length === 1 && ready) onPick(found[0]);
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (query) setQuery("");
    else event.target.blur();
  };

  return (
    <div className="f3-picker">
      <label className="f3-search">
        <span className="f3-search__sign" aria-hidden="true">⌕</span>
        <input ref={search} type="search" value={query} placeholder={`Search ${shelf.length} items: green, bow, katana…`} aria-label={`What to put in the ${side} hand`} onChange={event => setQuery(event.target.value)} onKeyDown={onKeyDown} />
      </label>
      <ItemKinds shelf={shelf} value={use} onChange={setUse} />
      {recent.length > 0 && !query && use === "all" && (
        <div className="f3-recent" role="group" aria-label="Used recently">
          <span>Recent</span>
          {recent.map(item => (
            <button key={item.slug} type="button" aria-pressed={item.slug === held} aria-label={item.label} title={item.label} disabled={!ready} onClick={() => onPick(item)}>
              <ItemIcon slug={item.slug} size={38} />
            </button>
          ))}
        </div>
      )}
      <Wish key={figure.id} id={figure.id} asked={found.length === 0} query={query} />
      <div className="f3-shelf" role="group" aria-label={`Items for the ${side} hand`}>
        {found.map(item => (
          <button key={item.slug} type="button" aria-pressed={item.slug === held} title={`${item.label} (${item.slug})`} disabled={!ready} onClick={() => onPick(item)}>
            <ItemIcon slug={item.slug} size={48} />
            <span>{item.label}</span>
            {item.used > 0 && <small aria-label={`held by ${item.used}`}>×{item.used}</small>}
          </button>
        ))}
        {found.length === 0 && (
          <p className="f3-none">
            There is no such item. A new one goes in <code>scripts/held-items.yaml</code>, followed by <code>npm run held-items</code>.
          </p>
        )}
      </div>
    </div>
  );
}

// An item that has to be made first: what it should be is kept with the figure's marks. Shown when nothing
// was found, and for a figure that already has a wish
function Wish({ id, asked, query }) {
  const { marks, error } = useFigureMarks();
  const { holds } = markOf(marks, id);
  // it stays while its text is being replaced
  const had = useRef(false);
  had.current ||= !!holds;
  if (!asked && !had.current) return null;
  return (
    <label className="f3-wish">
      What it should hold, kept with its marks
      <input type="text" value={holds} maxLength={200} placeholder={query || "e.g. golden sword in the right hand"} onChange={event => mark(id, { holds: event.target.value })} />
      {error && <span className="ed-hint ed-hint--warn">{error}</span>}
    </label>
  );
}
