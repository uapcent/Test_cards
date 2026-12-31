import { useState } from "react";
import config from "../../../../data/tactics.yaml";
import { Button } from "../../../components/ui/ui.jsx";
import { buy, lockedIn, openIn } from "../../../game/tactics/collection.js";
import FigureCard from "../run/FigureCard.jsx";
import { priceOf, rarity, tacticsCollection } from "./store.js";
import "../run/run.css";

// Which figures are yours, and those that studs can buy, the cheapest first

export default function CollectionPage({ change }) {
  const collection = tacticsCollection.use();
  const [bought, setBought] = useState(null);
  const { studs, runs, won } = collection;
  const open = openIn(config, collection);
  const locked = lockedIn(config, collection).map(kind => ({ kind, price: priceOf(kind) })).sort((a, b) => a.price - b.price);
  const take = kind => {
    tacticsCollection.set(buy(config, rarity, collection, kind));
    setBought(kind);
  };
  return (
    <main className="page trun">
      <header className="trun__top">
        <h1>Collection</h1>
        <p><b>{open.length}</b> of {config.figures.length} figures</p>
        <p><b>{studs}</b> studs</p>
        {runs > 0 && <p>{won} of {runs} {runs === 1 ? "run" : "runs"} won</p>}
        <div className="trun__tools">{change}</div>
      </header>
      <p className="trun__note">Every run brings studs, won or lost. Whoever joins you in a run that you win can stay for nothing: one each time.</p>
      <p role="status">{bought && `${config.pieces[bought].name} is yours, from the next run on.`}</p>

      {locked.length > 0 && (
        <section className="trun__team" aria-label="Figures to unlock">
          <h2>To unlock</h2>
          <ul className="trun__cards">
            {locked.map(({ kind, price }) => (
              <li key={kind} className="trun__card trun__sale">
                <FigureCard kind={kind} />
                <span className="trun__bar">
                  {studs < price && <span>{price - studs} more needed</span>}
                  <Button small primary={studs >= price} disabled={studs < price} aria-label={`Unlock ${config.pieces[kind].name} for ${price} studs`} onClick={() => take(kind)}>{price} studs</Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="trun__team" aria-label="Your figures">
        <h2>Yours</h2>
        <ul className="trun__cards">
          {open.map(kind => <li key={kind} className="trun__card"><FigureCard kind={kind} /></li>)}
        </ul>
      </section>
    </main>
  );
}
