import { useEffect, useRef } from "react";
import { hum } from "../lib/figureSound.js";
import { prefersReducedMotion } from "../lib/hooks.js";
import { createModel, frameFor, preloadModel } from "../lib/three/figures.js";
import { createStage } from "../lib/three/stage.js";
import { cannotDraw3D } from "../lib/webgl.js";
import { attacksOf, fightsFromAfar } from "../lib/three/weapons.js";

// One of the two figures on the Versus page, in 3D. The panel around it is a button, so it
// cannot be turned: a drag would be a vote. This file brings the 3D library with it, so it is
// loaded only when needed.
//   round    changes with every pair, since who fell may come straight back
//   side     "left" or "right"; it stands half turned towards the other
//   outcome  "won" or "lost" while the blow lands
//   next     the IDs that may be asked for soon
//   onReady(id), onFail(id)   as in FigureModel

const TOWARDS = { left: 0.42, right: -0.42 };
// and turns to it to strike
const STRIKING = 1.7;
const blowsOf = figure => (fightsFromAfar(figure) ? attacksOf(figure) : [...attacksOf(figure), "spinjitzu"]);
// when the blow of the winner reaches the loser, in milliseconds
const REACHES = 300;

export default function FighterModel({ id, round, side, outcome, next, className, onReady, onFail }) {
  const place = useRef(null);
  const stage = useRef(null);
  const actor = useRef(null);
  const facing = useRef(0);
  const quiet = useRef(null);
  const tell = useRef({});
  tell.current = { onReady, onFail };

  useEffect(() => {
    // a canvas of its own each time: one whose graphics were given back cannot draw again
    const canvas = document.createElement("canvas");
    place.current.append(canvas);
    try {
      stage.current = createStage(canvas, { camera: [0, 2, 12], target: [0, 1.6, 0], shadow: 5, turns: false, calm: prefersReducedMotion() });
    } catch {
      canvas.remove();
      cannotDraw3D();
      tell.current.onFail();
      return;
    }
    const stop = stage.current.onFrame((camera, seconds, delta) => {
      const turn = actor.current?.figure.root.rotation;
      if (!turn) return false;
      const left = facing.current - turn.y;
      turn.y += left * Math.min(1, delta * 16);
      return Math.abs(left) > 0.001;
    });
    const lost = () => tell.current.onFail();
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      stop();
      stage.current.dispose();
      stage.current = null;
      canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    let left = false;
    createModel(id).then(async figure => {
      if (!left) await stage.current?.prepare(figure);
      return figure;
    }).then(
      figure => {
        if (left || !stage.current) return;
        const { position, target } = frameFor(figure, place.current.clientWidth / place.current.clientHeight);
        // straight from the front, so that both sides mirror each other
        stage.current.look([0, position[1], Math.hypot(position[0], position[2])], target);
        facing.current = TOWARDS[side];
        actor.current = stage.current.add(figure, { facing: facing.current, seed: side === "left" ? 0 : 1.6 });
        quiet.current = hum(figure, side === "left" ? -0.5 : 0.5);
        tell.current.onReady(id);
      },
      () => !left && tell.current.onFail(id)
    );
    return () => {
      left = true;
      quiet.current?.();
      quiet.current = null;
      if (actor.current) stage.current?.remove(actor.current);
      actor.current = null;
    };
  }, [id, side, round]);

  useEffect(() => {
    if (!outcome || !actor.current) return;
    if (outcome === "won") {
      facing.current = TOWARDS[side] * STRIKING;
      const blows = blowsOf(actor.current.figure);
      stage.current.play(actor.current, blows[Math.floor(Math.random() * blows.length)]);
      return;
    }
    const timer = setTimeout(() => {
      if (!actor.current || !stage.current) return;
      stage.current.breakApart(actor.current);
      quiet.current?.();
      quiet.current = null;
      actor.current = null;
    }, REACHES);
    return () => clearTimeout(timer);
  }, [outcome, side]);

  useEffect(() => next.forEach(preloadModel), [next]);

  return <span ref={place} className={className} aria-hidden="true" />;
}
