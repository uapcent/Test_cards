import { useEffect, useRef, useState } from "react";
import { TIER_INFO } from "../../data/tiers.js";
import { hasModel, loadFigureIndex } from "../../lib/figureIndex.js";
import { buildUp } from "../../lib/three/build.js";
import { createModel, timesFurther } from "../../lib/three/figures.js";
import { gild } from "../../lib/three/gold.js";
import { createStage } from "../../lib/three/stage.js";
import { cheerOf } from "../../lib/three/weapons.js";
import { cut, play } from "../../lib/unlockSound.js";
import "./build.css";

// The pull of a legendary figure: it is built out of its pieces before its card is turned
// over, so that who it is comes out piece by piece. This file brings the 3D library with it,
// so PackOpening only loads it for a pack that has someone to build.

const CAMERA = { camera: [0, 3.4, 13], target: [0, 1.25, 0], shadow: 6, wide: 1, turns: false };
// how much nearer the camera is once the figure stands; a phone held upright shows the pieces
// from far away, so there it comes closer
const NEARER = 0.74;
const NEARER_UPRIGHT = 0.56;
// how long the finished figure is looked at, in milliseconds
const ADMIRE = 2300;

// The figures among these cards that can be built, ready to go: card id -> model
export async function prepare(cards) {
  const index = await loadFigureIndex();
  const known = [...new Set(cards.map(card => card.id))].filter(id => hasModel(index[id]));
  await Promise.allSettled(known.map(createModel));
  return new Set(known);
}

export default function BuildShow({ card, tier, onDone }) {
  const canvas = useRef(null);
  const [built, setBuilt] = useState(false);
  const finish = useRef(onDone);
  finish.current = onDone;

  useEffect(() => {
    let left = false;
    let stop = null;
    let timer = null;
    let stage = null;
    const end = () => !left && finish.current();
    try {
      stage = createStage(canvas.current, CAMERA);
    } catch {
      // no 3D after all: the card is simply turned over
      end();
      return;
    }
    let nearer = 0;
    let goal = 0;
    const far = stage.camera.position.clone();
    const upright = canvas.current.clientWidth < canvas.current.clientHeight * 0.8;
    const near = far.clone().multiplyScalar(upright ? NEARER_UPRIGHT : NEARER);
    const stopCamera = stage.onFrame((camera, seconds, delta) => {
      nearer += (goal - nearer) * Math.min(1, delta * 2.2);
      camera.position.lerpVectors(far, near, nearer);
    });

    createModel(card.id).then(figure => {
      if (left) return;
      if (tier === "gold") gild(figure, stage);
      const further = timesFurther(figure);
      if (further > 1) {
        far.multiplyScalar(further);
        // a little more room the taller it is, or a cheer takes its head out of the picture
        near.multiplyScalar(further ** 1.17);
        stage.look(far.toArray(), CAMERA.target.map(at => at * further));
      }
      stop = buildUp(stage, figure, {
        onDrop: () => play("deal"),
        onPlace: (number, isLast) => {
          play("land", { step: number, big: isLast });
          goal = isLast ? 1 : 0.35;
        },
        onBuilt: actor => {
          stage.play(actor, card.themeKey === "ninjago" ? "twirl" : cheerOf(figure));
          play("appear", { tier, at: 60 });
          setBuilt(true);
          timer = setTimeout(end, ADMIRE);
        }
      });
    }, end);

    return () => {
      left = true;
      clearTimeout(timer);
      stop?.();
      stopCamera();
      stage.dispose();
    };
    // one show per card; a new card is a new component
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const skip = () => {
    cut();
    finish.current();
  };

  return (
    <button
      type="button"
      className={`build${built ? " build--done" : ""}`}
      style={{ "--tier": TIER_INFO[tier].color, "--theme-accent": card.accent, ...(card.art ? { "--theme-art": `url("${card.art}")` } : {}) }}
      data-sound="none"
      onClick={skip}
      aria-label={built ? `${card.name}, built. Show the card` : "A figure is being built. Skip"}
      autoFocus
    >
      <span className="build__rays" aria-hidden="true" />
      <canvas ref={canvas} className="build__canvas" aria-hidden="true" />
      <span className="build__caption" aria-live="polite">
        {built && (
          <>
            <b>{card.name}</b>
            <i>{TIER_INFO[tier].label}</i>
          </>
        )}
      </span>
      {!built && <span className="build__skip">Click to skip</span>}
    </button>
  );
}
