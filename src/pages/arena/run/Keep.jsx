import config from "../../../../data/tactics.yaml";
import { keep, keepable } from "../../../game/tactics/collection.js";
import { tacticsCollection } from "../collection/store.js";
import FigureCard from "./FigureCard.jsx";

// What winning a run is for: one of those who joined on the way stays. `onKeep` gets the run, which remembers it
export default function Keep({ run, onKeep }) {
  const collection = tacticsCollection.use();
  const kinds = keepable(config, collection, run);
  if (run.kept) return <p role="status">{config.pieces[run.kept].name} is in your collection now.</p>;
  if (kinds.length === 0) return <p className="trun__note">Nobody new joined you in this run, so there is nobody to keep.</p>;
  const take = kind => {
    const done = keep(config, collection, run, kind);
    tacticsCollection.set(done.collection);
    onKeep(done.run);
  };
  return (
    <section className="trun__team" aria-label="Who to keep">
      <h2>Keep one of those who joined you</h2>
      <div className="trun__cards">
        {kinds.map(kind => <button key={kind} type="button" className="trun__card" onClick={() => take(kind)}><FigureCard kind={kind} /></button>)}
      </div>
    </section>
  );
}
