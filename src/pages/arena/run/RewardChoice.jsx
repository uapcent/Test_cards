import config from "../../../../data/tactics.yaml";
import { isOpen } from "../../../game/tactics/collection.js";
import { rewardsOf } from "../../../game/tactics/run.js";
import { tacticsCollection } from "../collection/store.js";
import { pictureOf } from "../parts.jsx";
import FigureCard from "./FigureCard.jsx";

// What there is to take after a battle, of which you take one
export default function RewardChoice({ run, onTake }) {
  const collection = tacticsCollection.use();
  const rewards = rewardsOf(config, run);
  const [joining, weapons] = [rewards.filter(({ recruit }) => recruit), rewards.filter(({ better }) => better)];
  const repairs = rewards.find(({ mend }) => mend);
  return (
    <div className="trun__rewards">
      {joining.length > 0 && (
        <section>
          <h2>Somebody joins</h2>
          {joining.map(reward => <button key={reward.recruit} type="button" className="trun__card" onClick={() => onTake(reward)}><FigureCard kind={reward.recruit} isNew={!isOpen(config, collection, reward.recruit)} /></button>)}
        </section>
      )}
      {weapons.length > 0 && (
        <section>
          <h2>A better weapon</h2>
          {weapons.map(reward => {
            const { name, attack, better } = config.pieces[reward.better];
            return (
              <button key={reward.better} type="button" className="trun__card" onClick={() => onTake(reward)}>
                <span className="trun__figure trun__figure--small">
                  <img src={pictureOf(reward.better)} alt="" />
                  <span><strong>{name}: {attack.name}</strong><small>{better.about}</small></span>
                </span>
              </button>
            );
          })}
        </section>
      )}
      <section>
        <h2>Repairs</h2>
        {repairs ? (
          <button type="button" className="trun__card" onClick={() => onTake(repairs)}>
            <span className="trun__figure trun__figure--small"><span><strong>The city gets {repairs.mend} health back</strong><small>It has {run.city} of {config.run.city}</small></span></span>
          </button>
        ) : (
          <p>The city is whole.</p>
        )}
      </section>
    </div>
  );
}
