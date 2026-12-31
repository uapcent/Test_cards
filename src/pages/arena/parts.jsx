import config from "../../../data/tactics.yaml";
import { resolveImage } from "../../data/collection.js";
import { END } from "./view.js";

// Small things that both boards of the arena and what is beside them show

export const pictureOf = kind => resolveImage(config.pieces[kind].picture ?? kind);

export function Pips({ have, most }) {
  return (
    <span className="tac__pips" role="img" aria-label={`${have} of ${most} health`}>
      {Array.from({ length: most }, (_, i) => <i key={i} className={i < have ? "is-full" : ""} />)}
    </span>
  );
}

const ICONS = {
  fire: "M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9z",
  smoke: "M6 18a4 4 0 0 1 0-8 5 5 0 0 1 9-3 4.500 4.500 0 0 1 4 11z",
  acid: "M12 2c3 5 6 8 6 12a6 6 0 0 1-12 0c0-4 3-7 6-12z",
  frozen: "M11 2h2v5l4-3 1 2-4 3 5 0v2h-5l4 3-1 2-4-3v5h-2v-5l-4 3-1-2 4-3H5V9h5L6 6l1-2 4 3z",
  boosted: "M12 2l7 9h-4v10H9V11H5z",
  pod: "M12 2l3 7 7 .500-5.500 4.500 2 7.500-6.500-4-6.500 4 2-7.500L2 9.500 9 9z",
  strike: "M14 1L5 13h6l-2 10 10-13h-6z"
};
export const Icon = ({ name }) => <svg className={`tac__icon tac__icon--${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;

export const Change = ({ hurt, end }) => (hurt || end ? <em className="tac__change">{[hurt && `−${hurt}`, END[end]].filter(Boolean).join(" ")}</em> : null);
