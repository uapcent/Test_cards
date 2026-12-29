import { useMemo, useState } from "react";
import PauseButton from "../../components/PauseButton.jsx";
import TradingCard, { CARD_HEIGHT, CARD_WIDTH } from "../../components/TradingCard.jsx";
import { FilterBar, PageHeader } from "../../components/ui/ui.jsx";
import { cardPool } from "../../data/cardPool.js";
import { TIERS, TIER_INFO, tierRank } from "../../data/tiers.js";
import { useNarrow } from "../../lib/hooks.js";
import { albumFrom, shownCounts, usePackStore } from "../../lib/packStore.js";
import "./packs.css";

// Every card pulled so far, best first, with a filter by rarity
export default function AlbumPage() {
  const { counts, pack } = usePackStore();
  const narrow = useNarrow();
  const [filter, setFilter] = useState("all");
  const entries = useMemo(
    () =>
      albumFrom(shownCounts({ counts, pack })).sort(
        (a, b) => tierRank(b.tier) - tierRank(a.tier) || a.card.name.localeCompare(b.card.name)
      ),
    [counts, pack]
  );
  const scale = narrow ? 0.68 : 0.76;
  const shown = entries.filter(entry => filter === "all" || entry.tier === filter);
  const total = entries.reduce((sum, entry) => sum + entry.count, 0);
  const figures = new Set(entries.map(entry => entry.card.id)).size;

  // only an album from before the minikits has stickers
  const tiers = entries.some(entry => entry.tier === "sticker") ? [...TIERS, "sticker"] : TIERS;
  const options = ["all", ...tiers].map(key => ({
    key,
    label: key === "all" ? "All" : TIER_INFO[key].label,
    count: key === "all" ? entries.length : entries.filter(entry => entry.tier === key).length
  }));

  return (
    <main className="page">
      <PageHeader route="album">
        <span className="packs__score">
          <b>{figures}</b> of {cardPool.length} figures · <b>{total}</b> cards pulled
        </span>
        {entries.some(entry => TIER_INFO[entry.tier].finish === "foil") && <PauseButton />}
      </PageHeader>
      <FilterBar label="Rarity" options={options} value={filter} onChange={setFilter} />

      {entries.length === 0 ? (
        <p className="empty">
          Nothing here yet. <a href="#/packs">Open a pack</a> and its cards will land here.
        </p>
      ) : shown.length === 0 ? (
        <p className="empty">No {TIER_INFO[filter].label} cards yet.</p>
      ) : (
        <div className="album__grid" key={filter} style={{ "--card-width": `${CARD_WIDTH * scale}px`, "--card-height": `${CARD_HEIGHT * scale}px` }}>
          {shown.map(({ card, tier, count }, index) => (
            <div key={`${card.id}|${tier}`} className="album__item" style={{ "--i": Math.min(index, 24) }}>
              <TradingCard flat card={card} tier={tier} scale={scale} />
              {count > 1 && <span className="album__count">×{count}</span>}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
