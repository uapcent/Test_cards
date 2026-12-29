import { useEffect, useRef, useState } from "react";
import { facesOf } from "../../../data/faces.js";
import { heldBy } from "../../../data/heldItems.js";
import { prefersReducedMotion } from "../../../lib/hooks.js";
import { buildUp } from "../../../lib/three/build.js";
import { createModel, timesFurther } from "../../../lib/three/figures.js";
import { gripsOf } from "../../../lib/three/grips.js";
import { PERSONALITIES } from "../../../lib/three/personalities.js";
import { POSES } from "../../../lib/three/poses.js";
import { createStage } from "../../../lib/three/stage.js";
import { attacksOf, cheerOf, guardOf, idleOf } from "../../../lib/three/weapons.js";

// The figure on the stage and everything that can be done with it. The rest of the page never sees
// the stage or the figure's actor, only what this returns.

// "picture" is straight on, as the real figure is photographed
export const VIEWS = { front: [2.2, 3, 9], back: [-2.2, 3, -9], side: [9.4, 2.6, 0.5], above: [2, 9, 4.5], picture: [0, 1.9, 9.4] };
const MIDDLE = [0, 1.6, 0];

//   figure   the open one, or null
//   hands    changes with what it holds, so that it comes back with that
//   builds   changes when models were built again
//   faces    changes with the faces chosen for it: its head turns
export function useReviewStage(figure, { hands, builds, faces }) {
  const canvas = useRef(null);
  const stage = useRef(null);
  const actor = useRef(null);
  const stopBuild = useRef(null);
  const further = useRef(1);
  const [view, setView] = useState("front");
  // a pose stays until another is chosen, also for the next figure
  const [pose, setPose] = useState(null);
  const hold = useRef(null);
  // whether it stands still only to be like the picture
  const stilled = useRef(false);
  // another way to stand, tried out on this figure only; again takes it back
  const [idle, setIdle] = useState(null);
  // the hands it has, how it uses its weapon and how it stands without one
  const [own, setOwn] = useState(null);
  const [failed, setFailed] = useState(null);
  // counts the falls: the figure comes back a moment after each
  const [falls, setFalls] = useState(0);
  const fell = useRef(false);
  // what was in its hands when it was last put on the stage
  const shown = useRef(null);

  const { id, error, flat } = figure ?? {};

  const choosePose = name => {
    setPose(name);
    stilled.current = false;
    hold.current = POSES[name] ?? null;
    if (actor.current) actor.current.hold = hold.current;
  };
  const point = from => stage.current?.look(VIEWS[from].map(at => at * further.current), MIDDLE.map(at => at * further.current));
  const lookFrom = from => {
    // in the picture it stands still; another view lets it go again, also after it was turned by hand
    if (from === "picture" && hold.current !== POSES.stand) {
      choosePose("stand");
      stilled.current = true;
    } else if (from !== "picture" && stilled.current) choosePose(null);
    setView(from);
    point(from);
  };
  const tryIdle = name => {
    const tried = name === idle ? null : name;
    setIdle(tried);
    choosePose(null);
    if (actor.current) Object.assign(actor.current, { idle: tried ? PERSONALITIES[tried] : idleOf(actor.current.figure), since: null });
  };
  const play = move => actor.current && stage.current.play(actor.current, move);
  const build = () => {
    if (!actor.current) return;
    const { figure: model } = actor.current;
    stage.current.remove(actor.current);
    actor.current = null;
    stopBuild.current = buildUp(stage.current, model, {
      onBuilt: built => {
        actor.current = built;
        built.hold = hold.current;
        stage.current.play(built, cheerOf(built.figure));
      }
    });
  };
  const fall = () => {
    if (!actor.current) return;
    stage.current.breakApart(actor.current);
    actor.current = null;
    fell.current = true;
    setFalls(value => value + 1);
  };

  const stand = model => {
    // only for another size, or each correction would undo how the owner turned it
    if (further.current !== timesFurther(model)) {
      further.current = timesFurther(model);
      // turned by hand there is no view to keep, and from where it stood this one may not fit
      lookFrom(view ?? "front");
    }
    actor.current = stage.current.add(model);
    actor.current.hold = hold.current;
    setIdle(null);
    setOwn({
      id,
      sides: ["right", "left"].filter(side => gripsOf(id, model.bones, side).length > 0),
      style: model.weapon?.style,
      personality: model.personality,
      idle: model.idle,
      moves: [...new Set([...attacksOf(model), guardOf(model), cheerOf(model)])]
    });
    // given something else, it shows what it does with it
    const { right, left } = heldBy(id);
    const holds = `${right} ${left}`;
    if (shown.current?.id === id && shown.current.holds !== holds && model.weapon) stage.current.play(actor.current, attacksOf(model)[0]);
    shown.current = { id, holds };
  };

  useEffect(() => {
    stage.current = createStage(canvas.current, { camera: VIEWS.front, target: MIDDLE, shadow: 5, zoom: true, saves: false, calm: prefersReducedMotion() });
    return () => {
      stage.current.dispose();
      stage.current = null;
      actor.current = null;
    };
  }, []);

  useEffect(() => {
    setFailed(null);
    if (!id || error || flat) return;
    let left = false;
    const timer = setTimeout(
      () =>
        createModel(id).then(
          model => {
            if (!left && stage.current) stand(model);
          },
          reason => !left && setFailed(reason.message)
        ),
      fell.current ? 1500 : 0
    );
    fell.current = false;
    return () => {
      left = true;
      clearTimeout(timer);
      stopBuild.current?.();
      stopBuild.current = null;
      if (actor.current) stage.current?.remove(actor.current);
      actor.current = null;
    };
  }, [id, error, flat, falls, builds, hands]);

  useEffect(() => {
    if (actor.current?.figure.faces) actor.current.figure.faces = facesOf(id);
  }, [id, faces]);

  return {
    canvas,
    // null until this figure is there
    own: own?.id === id ? own : null,
    failed,
    view,
    lookFrom,
    // the owner turned it by hand
    turned: () => setView(null),
    zoom: times => stage.current?.zoom(times),
    pose,
    tryPose: name => choosePose(name === pose ? null : name),
    idle,
    tryIdle,
    play,
    // what it does first in a fight
    strike: () => actor.current && play(attacksOf(actor.current.figure)[0]),
    build,
    fall
  };
}
