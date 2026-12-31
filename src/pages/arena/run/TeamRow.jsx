import config from "../../../../data/tactics.yaml";
import { levelOf } from "../../../game/tactics/run.js";
import FigureCard from "./FigureCard.jsx";

// Your team, and what has become of each so far
export default function TeamRow({ run }) {
  return (
    <section className="trun__team" aria-label="Your team">
      <h2>Your team</h2>
      <ul className="trun__cards">
        {run.team.map(member => <li key={member.kind} className="trun__card"><FigureCard kind={member.kind} member={member} level={levelOf(config, member)} /></li>)}
      </ul>
    </section>
  );
}
