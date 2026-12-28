import { poolByTier } from "../../data/cardPool.js";
import { minikits } from "../../data/minikits.js";
import { TIERS, TIER_INFO } from "../../data/tiers.js";
import { DEFAULT_SETTINGS, MAX_PACK_SIZE, PACKS_AT_ONCE, PRESETS } from "../../lib/packs.js";
import FigureCredits from "../../components/FigureCredits.jsx";
import { replaceSettings, startOver, updateSettings, usePackStore } from "../../lib/packStore.js";
import { Button } from "../../components/ui/ui.jsx";
import { useState } from "react";

// Pack size, how many at once, odds and the guarantee, and starting over
export default function Settings({ settings }) {
  const { packsOpened } = usePackStore();
  const [sure, setSure] = useState(false);
  const total = TIERS.reduce((sum, tier) => sum + (poolByTier[tier].length ? Math.max(0, Number(settings.odds[tier]) || 0) : 0), 0);

  return (
    <aside className="settings" aria-label="Pack settings">
      <h3>Pack settings</h3>

      <div className="presets" role="group" aria-label="Presets">
        {Object.entries(PRESETS).map(([name, preset]) => (
          <button key={name} type="button" className="chip" onClick={() => replaceSettings(preset)}>
            {name}
          </button>
        ))}
      </div>

      <label className="field">
        <span>Cards per pack</span>
        <span className="field__row">
          <input
            type="range"
            min="1"
            max={MAX_PACK_SIZE}
            value={settings.size}
            onChange={event => updateSettings({ size: Number(event.target.value) })}
          />
          <output>{settings.size}</output>
        </span>
      </label>

      <div className="field">
        <span id="packs-at-once">Packs at once</span>
        <div className="presets" role="group" aria-labelledby="packs-at-once">
          {PACKS_AT_ONCE.map(packs => (
            <button key={packs} type="button" className="chip" aria-pressed={settings.packs === packs} onClick={() => updateSettings({ packs })}>
              {packs}
            </button>
          ))}
        </div>
      </div>

      <fieldset className="odds">
        <legend>Odds</legend>
        {TIERS.map(tier => {
          const usable = poolByTier[tier].length > 0;
          const weight = Number(settings.odds[tier]) || 0;
          return (
            <label key={tier} className="field">
              <span style={{ color: TIER_INFO[tier].color }}>{TIER_INFO[tier].label}</span>
              <span className="field__row">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={weight}
                  disabled={!usable}
                  onChange={event => updateSettings({ odds: { ...settings.odds, [tier]: Number(event.target.value) } })}
                />
                <output>{usable && total ? `${((weight / total) * 100).toFixed(1)}%` : "–"}</output>
              </span>
            </label>
          );
        })}
      </fieldset>

      <label className="check">
        <input type="checkbox" checked={settings.guarantee} onChange={event => updateSettings({ guarantee: event.target.checked })} />
        Guarantee a Rare or better
      </label>

      <Button small onClick={() => replaceSettings(DEFAULT_SETTINGS)}>
        Reset to defaults
      </Button>

      {packsOpened > 0 && (
        <div className="settings__over">
          <p>Your cards and roster{minikits.length > 0 && ", and your minikits,"} are saved in this browser.</p>
          {sure ? (
            <>
              <p><b>This erases everything from {packsOpened} {packsOpened === 1 ? "pack" : "packs"}{minikits.length > 0 && ", minikits included"}, for good.</b></p>
              <Button small onClick={() => { startOver(); setSure(false); }}>Erase it all</Button>
              <Button small onClick={() => setSure(false)}>Keep it</Button>
            </>
          ) : (
            <Button small onClick={() => setSure(true)}>Start over…</Button>
          )}
        </div>
      )}
      <FigureCredits />
    </aside>
  );
}
