import { ThemeIcon } from "../../components/icons.jsx";
import s from "./booster.module.css";

const longest = text => Math.max(...text.split(" ").map(word => word.length));

// A booster's foil wrapper: the strip on top that tears off, with the theme's name, and the
// bag under it, with the title and the characters who star on it. Everything is sized from
// the wrapper's own width, so the big pack and the small ones on the shelf are one drawing.
const looks = booster => ({ "--accent": booster.accent, "--art": booster.art ? `url("${booster.art}")` : "none" });

function Bag({ booster, contents, mini }) {
  return (
    <span className={`${s.bag}${booster.mixed ? ` ${s.rainbow}` : ""}`}>
      <span className={s.scene} />
      <span className={s.rays} />
      {booster.stars.map((card, index) => (
        <img
          key={card.id}
          className={`${s.star} ${[s.first, s.left, s.right][index]}`}
          src={mini ? card.thumbnail : (card.fullArt ?? card.cutout)}
          alt=""
          draggable="false"
        />
      ))}
      <span className={s.foot}>
        <b className={s.title} style={{ "--word": longest(booster.title) }}>{booster.title}</b>
        {!mini && <small className={s.contents}>{contents}</small>}
      </span>
      <span className={s.shine} />
    </span>
  );
}

export default function Booster({ booster, contents, mini = false }) {
  return (
    <span className={`${s.booster}${mini ? ` ${s.mini}` : ""}`} style={looks(booster)}>
      <span className={s.glow} />
      <Bag booster={booster} contents={contents} mini={mini} />
      <span className={s.strip}>
        <span className={s.brand} style={{ "--letters": booster.name.length }}>
          {!mini && <ThemeIcon name={booster.icon} size={22} />}
          {booster.name}
        </span>
        <span className={s.shine} />
      </span>
      {!mini && <span className={s.seam} />}
    </span>
  );
}

// The torn bag, in two halves for cards to slide out from between
export const OpenBack = ({ booster }) => (
  <span className={s.booster} style={looks(booster)}><span className={s.inside} /></span>
);

export const OpenFront = ({ booster, contents }) => (
  <span className={s.booster} style={looks(booster)}><Bag booster={booster} contents={contents} /></span>
);

// How far down the pack its mouth is, as a share of its width
export const MOUTH = 0.27;
