import { TIER_INFO } from "../../data/tiers.js";
import { hasModel, loadFigureIndex } from "../../lib/figureIndex.js";
import { createModel, timesFurther } from "../../lib/three/figures.js";
import { gild } from "../../lib/three/gold.js";
import { figureToPour } from "../../lib/three/pour.js";
import { cheerOf } from "../../lib/three/weapons.js";
import { play } from "../../lib/unlockSound.js";
import ThrowShow from "./ThrowShow.jsx";

// The pull of a legendary figure: the pack throws out its pieces, and it is built before its card is turned over, so
// that who it is comes out piece by piece.

// how long the finished figure is looked at, in milliseconds
const ADMIRE = 2300;

// The figures among these cards that can be built, ready to go: card id -> model
export async function prepare(cards) {
  const index = await loadFigureIndex();
  const known = [...new Set(cards.map(card => card.id))].filter(id => hasModel(index[id]));
  await Promise.allSettled(known.map(createModel));
  return new Set(known);
}

export default function BuildShow({ card, tier, booster, contents, from, onDone }) {
  const load = async stage => {
    const figure = await createModel(card.id);
    if (tier === "gold") gild(figure, stage);
    return { ...figureToPour(stage, figure), larger: timesFurther(figure) };
  };
  const cheer = (actor, stage) => {
    stage.play(actor, card.themeKey === "ninjago" ? "twirl" : cheerOf(actor.figure));
    play("appear", { tier, at: 60 });
  };
  return (
    <ThrowShow
      booster={booster}
      contents={contents}
      from={from}
      look={{ "--tier": TIER_INFO[tier].color, "--theme-accent": card.accent, ...(card.art ? { "--theme-art": `url("${card.art}")` } : {}) }}
      load={load}
      onBuilt={cheer}
      admire={ADMIRE}
      label={`${card.name}, built. Show the card`}
      onDone={onDone}
    >
      <b>{card.name}</b>
      <i>{TIER_INFO[tier].label}</i>
    </ThrowShow>
  );
}
