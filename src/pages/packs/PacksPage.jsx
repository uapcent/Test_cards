import { useEffect, useMemo, useRef, useState } from "react";
import { Button, PageHeader, Progress } from "../../components/ui/ui.jsx";
import { shelf } from "../../data/boosters.js";
import { minikits } from "../../data/minikits.js";
import { GROUPS } from "../../lib/minikitShow.js";
import { useMinikitStore } from "../../lib/minikitStore.js";
import { buildingOf, countOf } from "../../lib/minikits.js";
import { boosterByKey, chooseBooster, shownCounts, usePackStore } from "../../lib/packStore.js";
import { rosterSize, rostersOf, unlockedFrom, unlockedIn } from "../../lib/unlock.js";
import { loadRecordings } from "../../lib/unlockSound.js";
import Booster from "./Booster.jsx";
import PackOpening from "./PackOpening.jsx";
import SealedPack from "./SealedPack.jsx";
import Settings from "./Settings.jsx";
import "./packs.css";

const total = booster => rostersOf(booster).reduce((sum, roster) => sum + roster.characters.length, 0);

// Booster packs of trading cards: choose one from the shelf, tear it open, turn its cards
// over, and watch the characters in it join their roster. All state is in packStore, so a
// pack left half open is still there on coming back.
export default function PacksPage() {
  const state = usePackStore();
  const { settings, pack, packsOpened, counts } = state;
  const [showSettings, setShowSettings] = useState(false);
  const booster = boosterByKey(state.booster);
  const unlocked = useMemo(() => unlockedFrom(shownCounts({ counts, pack })), [counts, pack]);

  const progress = useMinikitStore();
  const building = buildingOf(minikits, progress);

  // which of the two it is, a figure or a canister, is for the pack to show
  const cards = `${settings.size} ${settings.size === 1 ? "card" : "cards"}`;
  const contents = pack ? pack.printed : settings.packs > 1 ? `${settings.packs} packs of ${cards}` : `${cards}${building ? " + something to build" : ""}`;

  useEffect(() => {
    loadRecordings();
  }, []);

  // on a phone the shelf is a row to swipe along: start with the chosen booster in view
  const shelfRow = useRef(null);
  useEffect(() => {
    const row = shelfRow.current;
    const chosen = row?.querySelector('[aria-pressed="true"]');
    if (chosen) row.scrollLeft = chosen.offsetLeft - row.offsetLeft - (row.clientWidth - chosen.clientWidth) / 2;
  }, [pack]);

  return (
    <main className="page packs">
      <PageHeader route="packs">
        <span className="packs__score">
          <b>{unlocked.size}</b> of {rosterSize} characters · <b>{packsOpened}</b> {packsOpened === 1 ? "pack" : "packs"} opened
        </span>
        <Button small on={showSettings} aria-expanded={showSettings} onClick={() => setShowSettings(value => !value)}>
          Settings
        </Button>
      </PageHeader>

      <div className={`packs__body${showSettings ? " packs__body--with-settings" : ""}`}>
        <section className="packs__main">
          {pack ? (
            <PackOpening key={packsOpened} pack={pack} booster={booster} contents={contents} />
          ) : (
            <div className="idle">
              <SealedPack key={booster.key} booster={booster} contents={contents} />
              <p className="idle__pools">
                {booster.mixed
                  ? "Up to three themes at random, each with its own roster."
                  : booster.themes.length > 1
                    ? rostersOf(booster).map(roster => roster.name).join(", ")
                    : `${unlockedIn(rostersOf(booster), unlocked)} of ${total(booster)} characters unlocked`}
              </p>
              {building && (
                <p className="idle__minikit">
                  Building <a href={`#/minikits?kit=${building.id}`}>{building.name}</a> <b>{countOf(progress, building.id)}/{GROUPS}</b>
                </p>
              )}
              <div ref={shelfRow} className="shelf" role="group" aria-label="Choose a booster">
                {shelf.map(entry => (
                  <button
                    key={entry.key}
                    type="button"
                    className="shelf__pack"
                    aria-pressed={entry === booster}
                    data-tick
                    data-sound="slide"
                    onClick={() => chooseBooster(entry.key)}
                  >
                    <Booster booster={entry} mini />
                    <span className="shelf__name">{entry.name}</span>
                    {!entry.mixed && <Progress have={unlockedIn(rostersOf(entry), unlocked)} total={total(entry)} />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
        {showSettings && <Settings settings={settings} />}
      </div>
    </main>
  );
}
