import { useState } from "react";
import cardsRaw from "../../../data/cards.yaml?raw";
import themesRaw from "../../../data/themes.yaml?raw";
import FiguresPanel from "./FiguresPanel.jsx";
import SubthemesPanel from "./SubthemesPanel.jsx";
import ThemesPanel from "./ThemesPanel.jsx";
import { useThemeFiles } from "./useThemeFiles.js";
import SaveFiles from "./SaveFiles.jsx";
import { useYamlDoc } from "./useYamlDoc.js";
import "./editor.css";

const TABS = [
  ["themes", "Themes"],
  ["subthemes", "Sub-themes"],
  ["figures", "Figures"]
];

// A local tool for setting up the look of the trading cards: a theme's icon, colour and
// backdrop, the sub-themes, and corrections to single figures (and, per variant, its
// favourite, description and source, which live in the theme files). It edits the YAML
// files in memory, and Save writes them to data/.
//
// DEV ONLY. App.jsx only imports this page when import.meta.env.DEV is true, which
// Vite replaces with false in a build, so none of this code (or the `yaml` package it
// uses) reaches the deployed site. The check below is a second lock, not the first.
export default function CardEditorPage() {
  const cards = useYamlDoc(cardsRaw);
  const themes = useYamlDoc(themesRaw);
  const files = useThemeFiles();
  const [tab, setTab] = useState("themes");

  if (!import.meta.env.DEV) return null;

  return (
    <main className="ed">
      <header className="ed-header">
        <div>
          <h1>
            Card editor <span className="ed-badge">local only</span>
          </h1>
          <p>
            Changes live in this tab until you press Save, which writes them to the files in <code>data/</code>.
          </p>
        </div>
        <div className="ed-downloads">
          <SaveFiles
            files={[
              ...(cards.dirty ? [{ name: "cards", text: cards.text() }] : []),
              ...(themes.dirty ? [{ name: "themes", text: themes.text() }] : []),
              ...files.dirtyKeys.map(name => ({ name, text: files.text(name) }))
            ]}
          />
          <button
            type="button"
            className="ed-button"
            disabled={!cards.dirty && !themes.dirty && files.dirtyKeys.length === 0}
            onClick={() => {
              if (window.confirm("Throw away every change made in this tab?")) {
                cards.reset();
                themes.reset();
                files.reset();
              }
            }}
          >
            Discard changes
          </button>
        </div>
      </header>

      <div className="ed-tabs" role="tablist" aria-label="What to edit">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "themes" && <ThemesPanel themes={themes} />}
      {tab === "subthemes" && <SubthemesPanel cards={cards} themes={themes} />}
      {tab === "figures" && <FiguresPanel cards={cards} themes={themes} files={files} />}
    </main>
  );
}
