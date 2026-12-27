import { useLayoutEffect, useMemo, useRef, useState } from "react";
import ItemKinds from "../../components/ItemKinds.jsx";
import PartIcon from "../../components/PartIcon.jsx";
import { moveFocus } from "../../lib/gridNav.js";
import { searchShelf } from "../../lib/itemShelf.js";
import { searchParts } from "./partShelf.js";
import { SLOTS, isHand } from "./recipe.js";
import { LockButton } from "./SlotList.jsx";

// Every part for the open slot, by its picture. The arrow keys go through them.
//   shelf    from shelves.js
//   chosen   the ID of what is in the slot, or null
//   reason   why it cannot be used now, or nothing
export default function PartPicker({ slot, shelf, chosen, reason, locked, onLock, onPick }) {
  const [query, setQuery] = useState("");
  const [use, setUse] = useState("all");
  const list = useRef(null);
  const { label, optional } = SLOTS.find(each => each.key === slot);
  const hand = isHand(slot);
  const found = useMemo(() => (hand ? searchShelf(shelf, { query, use }) : searchParts(shelf, query)), [hand, shelf, query, use]);
  const searching = query.trim() !== "" || (hand && use !== "all");
  const nothing = optional && !searching;
  // the one that Tab goes to
  const entry = found.some(part => part.id === chosen) ? chosen : nothing ? null : found[0]?.id;

  // the chosen one is in sight when a slot is opened; the page itself does not move
  useLayoutEffect(() => {
    const box = list.current;
    const tile = box?.querySelector("[aria-pressed='true']");
    if (box) box.scrollTop = tile ? tile.offsetTop - (box.clientHeight - tile.offsetHeight) / 2 : 0;
  }, []);

  const tile = (id, icon, said, whole) => (
    <button key={id ?? "nothing"} type="button" data-token aria-pressed={id === chosen} title={whole} tabIndex={id === entry ? 0 : -1} onClick={() => onPick(slot, id)}>
      <PartIcon src={icon} size={54} blank="–" />
      <span>{said}</span>
    </button>
  );

  return (
    <section className="cr-parts" aria-label={`Parts: ${label}`}>
      <header>
        <h2>{label}</h2>
        <LockButton slot={slot} label={label} locked={locked} onLock={onLock} />
        <small role="status">{reason ? "" : searching ? `${found.length} of ${shelf.length}` : shelf.length}</small>
      </header>
      {reason ? (
        <p className="cr-reason">{reason}.</p>
      ) : (
        <>
          <input
            type="search"
            value={query}
            placeholder={hand ? "Search: katana, gold, bow…" : "Search: Kai, Gandalf, Star Wars…"}
            aria-label={`Search: ${label}`}
            onChange={event => setQuery(event.target.value)}
          />
          {hand && <ItemKinds shelf={shelf} value={use} onChange={setUse} />}
          <div ref={list} className="cr-tiles" role="group" aria-label={label} onKeyDown={event => moveFocus(list.current, event)}>
            {nothing && tile(null, null, "Nothing", "Nothing")}
            {found.map(part => tile(part.id, part.icon, part.label, hand ? part.label : `${part.label} (${part.id})`))}
            {found.length === 0 && <p className="cr-reason">Nothing like that. {hand ? "Try another word or kind." : "Try a character, an ID or a theme."}</p>}
          </div>
        </>
      )}
    </section>
  );
}
