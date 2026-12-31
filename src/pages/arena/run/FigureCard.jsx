import config from "../../../../data/tactics.yaml";
import { TIER_INFO } from "../../../data/tiers.js";
import { tierOf } from "../collection/store.js";
import { pictureOf } from "../parts.jsx";

// A figure as it would fight: how rare it is, its health, how far it moves, its weapon and its rule
//   member   what it has become in this run (see run.js), if it is in the team
//   level    what levelOf says of it
//   isNew    it is not in the collection yet
export default function FigureCard({ kind, member, level, isNew }) {
  const { name, health, move, attack, better, rule } = config.pieces[kind];
  const tier = TIER_INFO[tierOf(kind)];
  return (
    <span className="trun__figure" style={{ "--tier": tier.color }}>
      <img src={pictureOf(kind)} alt="" />
      <span>
        <strong>{name} <em className="trun__tier">{tier.label}</em>{" "}{isNew && <em className="trun__new">Not yours yet</em>}</strong>
        <small>{health + (level?.health ?? 0)} health, moves {move + (level?.move ?? 0)}{level && `, level ${level.level}`}</small>
        <small><b>{attack.name}{member?.better && " +"}</b> {member?.better ? better.about : attack.about}</small>
        {member?.plain ? <small className="is-failed">Its rule is lost</small> : rule && <small className="is-rule">{rule.about}</small>}
        {level?.next && <small>{member.kills} of {level.next} destroyed for the next level</small>}
      </span>
    </span>
  );
}
