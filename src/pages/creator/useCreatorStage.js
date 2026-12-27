import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { buildUp } from "../../lib/three/build.js";
import { createMixed, frameFor } from "../../lib/three/figures.js";
import { applyPose } from "../../lib/three/poses.js";
import { createStage } from "../../lib/three/stage.js";
import { attacksOf, cheerOf, guardOf, idleOf } from "../../lib/three/weapons.js";
import { cut, play as playSound } from "../../lib/unlockSound.js";

// The figure on the stage. The rest of the page never sees the stage or the figure's actor, only what this returns.

// another figure moves the camera only if this much more or less of it is needed, or each item would shake the picture
const NOTICEABLE = 0.08;
const manner = figure => JSON.stringify([figure.weapon, figure.idle, figure.personality]);

//   recipe             what to show; a new object for each change
//   onFail(slot, last) that part did not load. `last` is the recipe still on the stage, or null
export function useCreatorStage(recipe, onFail) {
  const place = useRef(null);
  const stage = useRef(null);
  const actor = useRef(null);
  const stopBuild = useRef(null);
  // the recipe on the stage, and what the camera looks at
  const shown = useRef(null);
  const target = useRef(null);
  const tell = useRef(onFail);
  tell.current = onFail;
  const [broken, setBroken] = useState(false);
  const [busy, setBusy] = useState(true);
  const [building, setBuilding] = useState(false);
  const [moves, setMoves] = useState([]);
  // counts the attempts, for trying the same one again
  const [tries, setTries] = useState(0);
  const calm = prefersReducedMotion();

  useEffect(() => {
    // a canvas of its own each time: one whose graphics were given back cannot draw again
    const canvas = document.createElement("canvas");
    place.current.append(canvas);
    try {
      stage.current = createStage(canvas, { camera: [2.2, 3, 9], target: [0, 1.6, 0], shadow: 5, calm: prefersReducedMotion() });
    } catch {
      canvas.remove();
      setBroken(true);
      return;
    }
    // sideways turns the figure, up and down still scrolls the page
    canvas.style.touchAction = "pan-y";
    const lost = () => setBroken(true);
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      stopBuild.current?.();
      cut();
      stage.current.dispose();
      stage.current = stopBuild.current = actor.current = shown.current = target.current = null;
      canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, []);

  const frame = figure => {
    // as it is going to stand, or a spear held up would reach out of the picture
    applyPose(figure, idleOf(figure)(0, 0));
    const next = frameFor(figure, place.current.clientWidth / place.current.clientHeight);
    const { camera } = stage.current;
    const far = Math.hypot(...next.position.map((at, axis) => at - next.target[axis]));
    if (target.current) {
      // seen from the side it was turned to
      const from = camera.position.toArray().map((at, axis) => at - target.current[axis]);
      const now = Math.hypot(...from);
      if (Math.abs(far / now - 1) < NOTICEABLE) return;
      next.position = from.map((at, axis) => next.target[axis] + (at * far) / now);
    }
    target.current = next.target;
    stage.current.look(next.position, next.target);
  };

  const show = (figure, next) => {
    if (stopBuild.current) cut();
    stopBuild.current?.();
    stopBuild.current = null;
    setBuilding(false);
    const before = actor.current;
    if (before) stage.current.remove(before);
    frame(figure);
    actor.current = stage.current.add(figure);
    // the same head, so it turns to its other face from the one it had
    if (before?.figure.skull && figure.skull && shown.current?.head === next.head) figure.skull.rotation.y = before.figure.skull.rotation.y;
    if (before && manner(before.figure) === manner(figure)) Object.assign(actor.current, { since: before.since, last: before.last });
    // given another weapon, it shows what it does with it
    else if (before && figure.weapon) stage.current.play(actor.current, attacksOf(figure)[0]);
    setMoves([...new Set([...attacksOf(figure), guardOf(figure), cheerOf(figure)])]);
  };

  useEffect(() => {
    if (!recipe || broken || recipe === shown.current) return;
    let left = false;
    setBusy(true);
    createMixed(recipe).then(
      figure => {
        if (left || !stage.current) return;
        show(figure, recipe);
        shown.current = recipe;
        setBusy(false);
      },
      error => {
        if (left) return;
        setBusy(false);
        tell.current(error.slot, shown.current);
      }
    );
    return () => {
      left = true;
    };
  }, [recipe, broken, tries]);

  const build = () => {
    if (!actor.current) return;
    const { figure } = actor.current;
    stage.current.remove(actor.current);
    actor.current = null;
    setBuilding(true);
    stopBuild.current = buildUp(stage.current, figure, {
      onDrop: () => playSound("deal"),
      onPlace: (number, isLast) => playSound("land", { step: number, big: isLast }),
      onBuilt: built => {
        actor.current = built;
        stopBuild.current = null;
        setBuilding(false);
        stage.current.play(built, cheerOf(figure));
      }
    });
  };

  return {
    place,
    broken,
    // a recipe is on its way
    busy,
    building,
    // none for who asked for less motion: the figure stands still
    moves: calm ? [] : moves,
    calm,
    play: move => actor.current && stage.current.play(actor.current, move),
    build,
    turn: angle => stage.current?.turn(angle),
    retry: () => setTries(count => count + 1)
  };
}
