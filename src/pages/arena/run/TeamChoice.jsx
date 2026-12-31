import { useState } from "react";
import config from "../../../../data/tactics.yaml";
import { Button } from "../../../components/ui/ui.jsx";
import { lockedIn, openIn } from "../../../game/tactics/collection.js";
import { tacticsCollection } from "../collection/store.js";
import FigureCard from "./FigureCard.jsx";

// Who goes on the run, of those in your collection
export default function TeamChoice({ onChoose, onNew, toCollection }) {
  const [chosen, setChosen] = useState([]);
  const { team } = config.run;
  const collection = tacticsCollection.use();
  const [open, locked] = [openIn(config, collection), lockedIn(config, collection)];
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
        {open.map(kind => {
          const on = chosen.includes(kind);
          return (
            <button key={kind} type="button" className="trun__card" aria-pressed={on} disabled={full && !on} onClick={() => toggle(kind)}>
              <FigureCard kind={kind} />
            </button>
          );
        })}
      </div>
      {locked.length > 0 && <p className="trun__bar trun__note">{locked.length} more to unlock, for studs or by winning a run with them. {toCollection}</p>}
    </section>
  );
}
