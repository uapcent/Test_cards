import { useMemo, useRef, useState } from "react";
import TradingCard from "../../components/TradingCard.jsx";
import { KeyHints, PageHeader, Sheet, ThemeTabs } from "../../components/ui/ui.jsx";
import { tierRank } from "../../data/tiers.js";
import { moveFocus } from "../../lib/gridNav.js";
import { useNarrow } from "../../lib/hooks.js";
import { albumFrom, shownCounts, usePackStore } from "../../lib/packStore.js";
import { looks, ownerOf, rosterSize, rosters, unlockedFrom, unlockedIn } from "../../lib/unlock.js";
import Roster from "./unlock/Roster.jsx";
import "./packs.css";

// Everyone the packs can unlock, a "?" until they are. Choosing someone unlocked shows the
// cards you have of them.
export default function RosterPage() {
  const { counts, pack } = usePackStore();
  const narrow = useNarrow();
  const [theme, setTheme] = useState("all");
  const [open, setOpen] = useState(null);
  const grid = useRef(null);
  const shownNow = useMemo(() => shownCounts({ counts, pack }), [counts, pack]);
  const unlocked = useMemo(() => unlockedFrom(shownNow), [shownNow]);

  const visible = rosters.filter(roster => theme === "all" || roster.key === theme);
  const countOf = key => {
    const list = key === "all" ? rosters : rosters.filter(roster => roster.key === key);
    return `${unlockedIn(list, unlocked)} / ${list.reduce((sum, roster) => sum + roster.characters.length, 0)}`;
  };

  const press = (character, button) => {
    if (unlocked.has(character.id)) return setOpen(character);
    const seat = button.closest(".seat");
    seat.classList.remove("is-refused");
    // restart the shake if it is still going
    void seat.offsetWidth;
    seat.classList.add("is-refused");
  };

  const cards = open
    ? albumFrom(shownNow)
        .filter(entry => ownerOf.get(entry.card.id) === open.id)
        .sort((a, b) => tierRank(b.tier) - tierRank(a.tier))
    : [];

  return (
    <main className="page">
      <PageHeader route="roster">
        <span className="packs__score">
          <b>{unlocked.size}</b> of {rosterSize} characters unlocked
        </span>
      </PageHeader>
      <ThemeTabs value={theme} onChange={setTheme} countOf={countOf} />

      <div key={theme} ref={grid} className="rosters" onKeyDown={event => moveFocus(grid.current, event)}>
        {visible.map(roster => (
          <Roster key={roster.key} roster={roster} unlocked={unlocked} pitch={narrow ? 54 : 66} onOpen={press} />
        ))}
      </div>

      <KeyHints hints={[["Arrows", "Move"], ["Enter", "See the cards"], ["Q E", "Theme"]]}>
        {unlocked.size === 0 && <>Everyone starts locked. <a href="#/packs">Open a pack</a> to unlock the first ones.</>}
      </KeyHints>

      {open && (
        <Sheet label={open.name} onClose={() => setOpen(null)}>
          <div className="roster-cards">
            <h2>{open.name}</h2>
            <p>
              {open.themeName} · {unlocked.get(open.id).length} of {looks(open)} {looks(open) === 1 ? "look" : "looks"} unlocked
            </p>
            <div>
              {cards.map(({ card, tier, count }) => (
                <span key={`${card.id}|${tier}`} className="album__item">
                  <TradingCard card={card} tier={tier} scale={narrow ? 0.68 : 0.9} />
                  {count > 1 && <span className="album__count">×{count}</span>}
                </span>
              ))}
            </div>
          </div>
        </Sheet>
      )}
    </main>
  );
}
