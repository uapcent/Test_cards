import config from "../../../../data/tactics.yaml";
import { pictureOf } from "../parts.jsx";

// A figure as it would fight: its health, how far it moves, its weapon and its rule
//   member   what it has become in this run (see run.js), if it is in the team
//   level    what levelOf says of it
export default function FigureCard({ kind, member, level }) {
  const { name, health, move, attack, better, rule } = config.pieces[kind];
  return (
    <span className="trun__figure">
      <img src={pictureOf(kind)} alt="" />
      <span>
        <strong>{name}</strong>
        <small>{health + (level?.health ?? 0)} health, moves {move + (level?.move ?? 0)}{level && `, level ${level.level}`}</small>
        <small><b>{attack.name}{member?.better && " +"}</b> {member?.better ? better.about : attack.about}</small>
        {member?.plain ? <small className="is-failed">Its rule is lost</small> : <small className="is-rule">{rule.about}</small>}
        {level?.next && <small>{member.kills} of {level.next} destroyed for the next level</small>}
      </span>
    </span>
  );
}
