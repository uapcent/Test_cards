import { useState } from "react";
import config from "../../../../data/tactics.yaml";
import { Button } from "../../../components/ui/ui.jsx";
import FigureCard from "./FigureCard.jsx";

// Who goes on the run. All twelve are open; choosing among those you have unlocked comes with the collection.
export default function TeamChoice({ onChoose, onNew }) {
  const [chosen, setChosen] = useState([]);
  const { team } = config.run;
  const full = chosen.length === team;
  const toggle = kind => setChosen(chosen.includes(kind) ? chosen.filter(other => other !== kind) : [...chosen, kind]);
  return (
    <section className="trun__team" aria-label="Figures to choose from">
      <div className="trun__bar">
        <h2 role="status">{chosen.length} of {team} chosen</h2>
        <Button small primary disabled={!full} onClick={() => onChoose(chosen)}>Set out</Button>
        <Button small onClick={onNew}>Other battles</Button>
      </div>
      <div className="trun__cards">
        {config.figures.map(kind => {
          const on = chosen.includes(kind);
          return (
            <button key={kind} type="button" className="trun__card" aria-pressed={on} disabled={full && !on} onClick={() => toggle(kind)}>
              <FigureCard kind={kind} />
            </button>
          );
        })}
      </div>
    </section>
  );
}
