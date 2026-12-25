import { useEffect, useState } from "react";
import { STYLES } from "../../lib/three/weapons.js";

// Chooses what a figure has in each hand. What it holds decides how it stands and fights, so the
// items are listed by that. DEV ONLY.
//   sides   which hands it has: "right", "left"
//   hands   { right, left }, the names of items
//   items   the index of the items, by name
//   onPick  (side, name or null) => ...
const USES = [...Object.keys(STYLES), "none"];
const useOf = use => (use === "none" ? "no weapon" : use);

export default function HeldItems({ sides, hands, items, onPick }) {
  const [side, setSide] = useState(null);
  const [query, setQuery] = useState("");
  const show = next => {
    setSide(next === side ? null : next);
    setQuery("");
  };
  useEffect(() => {
    if (!side) return;
    const close = event => event.key === "Escape" && setSide(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [side]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = Object.entries(items)
    .filter(([name, item]) => !item.error && words.every(word => `${item.name} ${name} ${useOf(item.use)}`.toLowerCase().includes(word)))
    .sort(([, a], [, b]) => a.name.localeCompare(b.name));
  // some have the same name in another colour; the one in the file tells them apart
  const often = Object.values(items).reduce((count, { name }) => count.set(name, (count.get(name) ?? 0) + 1), new Map());
  const pick = name => {
    setSide(null);
    onPick(side, name);
  };

  return (
    <div className="f3__held">
      <div className="ed-choice f3__choices" role="group" aria-label="Holds">
        <span>Holds</span>
        {sides.map(each => (
          <button key={each} type="button" className={each === side ? "is-on" : ""} aria-expanded={each === side} onClick={() => show(each)}>
            {each === "right" ? "Right hand" : "Left hand"}: <b>{hands[each] ? (items[hands[each]]?.name ?? hands[each]) : "nothing"}</b>
          </button>
        ))}
      </div>
      {side && (
        <div className="f3__items">
          <div className="f3__find">
            <input type="search" autoFocus value={query} placeholder="Search: katana, green, bow…" aria-label={`What to put in the ${side} hand`} onChange={event => setQuery(event.target.value)} />
            <button type="button" className="ed-button" disabled={!hands[side]} onClick={() => pick(null)}>
              Nothing
            </button>
          </div>
          <div className="f3__shelf">
            {USES.map(use => [use, found.filter(([, item]) => item.use === use)]).map(
              ([use, those]) =>
                those.length > 0 && (
                  <section key={use} aria-label={useOf(use)}>
                    <h3>{useOf(use)}</h3>
                    <div className="ed-choice">
                      {those.map(([name, item]) => (
                        <button key={name} type="button" className={hands[side] === name ? "is-on" : ""} title={name} onClick={() => pick(name)}>
                          {item.name} {often.get(item.name) > 1 && <small>{name}</small>}
                        </button>
                      ))}
                    </div>
                  </section>
                )
            )}
            {found.length === 0 && <p className="ed-hint">There is no such item. A new one goes in scripts/held-items.yaml, followed by npm run held-items.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
