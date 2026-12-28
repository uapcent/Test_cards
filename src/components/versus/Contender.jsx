import { Suspense, lazy, useEffect, useState } from "react";
import { Icon, ThemeIcon } from "../icons.jsx";
import "./versus.css";

// It comes with the 3D library, so only when there is a model to show
const FighterModel = lazy(() => import("../FighterModel.jsx"));

// What the versus screen shows of a figure
export const entryOf = ({ theme, character, variant }) => ({
  id: variant.id,
  brickLinkId: variant.brickLinkId,
  name: character.name,
  label: variant.label,
  year: variant.year,
  owned: variant.owned,
  digital: variant.digital,
  image: variant.image,
  cutout: variant.cutout,
  hasCutout: variant.hasCutout,
  themeName: theme.name,
  icon: theme.icon,
  accent: theme.accent,
  art: theme.art
});

// One side of the versus screen, on the Versus page and the rarity sorter. The whole panel is the
// button. `standing` goes in its corner, and `note` is that in words. `outcome` is "won" or "lost"
// while the blow lands, with `change` the points it was worth, if any. `solid` is whether to show the
// 3D model, of which `next` may come soon; the picture stands there until it has loaded.
export default function Contender({ entry, round, side, standing: corner, note, outcome, change, solid, next, onFail, onPick }) {
  const [modelOf, setModelOf] = useState(null);
  const standing = solid && modelOf === entry.brickLinkId;
  // switched off, and on again: the picture first, once more
  useEffect(() => {
    if (!solid) setModelOf(null);
  }, [solid]);
  const details = [entry.label || "Standard", entry.year].filter(Boolean).join(" · ");
  const classes = ["contender", `contender--${side}`];
  if (!entry.hasCutout) classes.push("contender--photo");
  if (outcome) classes.push(`contender--${outcome}`);
  if (standing) classes.push("contender--solid");

  return (
    <button
      type="button"
      className={classes.join(" ")}
      style={{
        ...(entry.accent ? { "--theme-accent": entry.accent } : {}),
        ...(entry.art ? { "--theme-art": `url("${entry.art}")` } : {})
      }}
      aria-label={`${entry.name}, ${details}, ${entry.themeName}${note ? `, ${note}` : ""}`}
      data-tick
      data-sound="none"
      onClick={onPick}
    >
      <span className="contender__backdrop" aria-hidden="true" />

      {/* keyed so each new pair slides in rather than swapping in place; not the 3D stage,
          which stays for whoever comes next */}
      <span className="contender__inner">
        <span className="contender__top" key={`${entry.id}-top`}>
          <span className="contender__theme">
            <ThemeIcon name={entry.icon} size={18} />
            <span>{entry.themeName}</span>
          </span>
          <span className="contender__standing">{corner}</span>
        </span>

        <span className="contender__stage">
          {outcome && change != null && <span className="contender__change">{outcome === "won" ? "+" : "−"}{change}</span>}
          <span className="contender__picture" key={entry.id}>
            <img className="contender__figure" src={entry.cutout} alt="" />
            <span className="contender__reflection-clip">
              <img className="contender__reflection" src={entry.cutout} alt="" />
            </span>
          </span>
          {solid && (
            <Suspense fallback={null}>
              <FighterModel id={entry.brickLinkId} round={round} side={side} outcome={outcome} next={next} className="contender__model" onReady={setModelOf} onFail={onFail} />
            </Suspense>
          )}
        </span>

        <span className="contender__plate" key={`${entry.id}-plate`}>
          <span className="contender__text">
            <span className="contender__name">{entry.name}</span>
            <span className="contender__sub">
              {details}
              {!entry.owned && !entry.digital && (
                <span className="contender__lock">
                  <Icon name="lock" size={13} /> Not owned
                </span>
              )}
            </span>
          </span>
          <kbd aria-hidden="true">{side === "left" ? "←" : "→"}</kbd>
        </span>
      </span>
    </button>
  );
}
