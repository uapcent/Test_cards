import { useEffect, useRef, useState } from "react";
import { hum } from "../lib/figureSound.js";
import { figureView } from "../lib/figureView.js";
import { prefersReducedMotion } from "../lib/hooks.js";
import { createModel, frameFor } from "../lib/three/figures.js";
import { createStage } from "../lib/three/stage.js";
import { cannotDraw3D } from "../lib/webgl.js";
import styles from "./figureModel.module.css";

// how long someone has to stay chosen before their model is fetched, in milliseconds
const SETTLE = 180;
// how long they stand still when they come, in seconds: whoever goes through many has no animation to wait for
const RESTS = 2;
// how far an arrow key turns it, in radians
const TURN = Math.PI / 8;
// how far below its place it may still be seen, in pixels
const BELOW = 24;

// The canvas covers `room` from its top to below the figure, so that wings and long blades are
// not cut where the figure's own place ends. Measured without what animations move
function spread(canvas, place, room) {
  let left = 0;
  let top = 0;
  for (let each = place; each && each !== room; each = each.offsetParent) {
    left += each.offsetLeft;
    top += each.offsetTop;
  }
  const below = Math.min(BELOW, room.clientHeight - top - place.clientHeight);
  Object.assign(canvas.style, { left: `${-left}px`, top: `${-top}px`, width: `${room.clientWidth}px`, height: `${top + place.clientHeight + below}px` });
}

// The stage of the last one that left the page, for the next one: to make another takes the graphics card a while.
// { canvas, stage, calm, lost, onLost }
let kept = null;

function takeStage(place, room) {
  const calm = prefersReducedMotion();
  if (kept?.calm === calm) {
    const held = kept;
    kept = null;
    place.append(held.canvas);
    spread(held.canvas, place, room);
    held.stage.moveTo(place);
    return held;
  }
  const canvas = document.createElement("canvas");
  place.append(canvas);
  spread(canvas, place, room);
  try {
    const stage = createStage(canvas, { camera: [2.2, 3, 9], target: [0, 1.6, 0], shadow: 5, within: place, calm, rests: RESTS });
    const held = { canvas, stage, calm, lost: false, onLost: null };
    // sideways turns the figure, up and down still scrolls the page
    canvas.style.touchAction = "pan-y";
    canvas.addEventListener("webglcontextlost", () => {
      held.lost = true;
      if (kept === held) kept = null;
      held.onLost?.();
    });
    return held;
  } catch {
    canvas.remove();
    return null;
  }
}

function leaveStage(held) {
  held.onLost = null;
  held.canvas.remove();
  if (!held.lost && !kept) {
    kept = held;
    return;
  }
  held.stage.dispose();
  held.canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
}

// A figure in 3D, to turn with the pointer or the arrow keys. The scene stays while figures
// come and go. This file brings the 3D library with it, so it is loaded only when needed.
//   room          a ref to the positioned element around it, all of which it may reach over
//   onReady(id)   the figure can be seen; until then the page shows its picture
//   onFail(id)    there is no showing this one, or without an id, any
export default function FigureModel({ id, name, room, onReady, onFail }) {
  const place = useRef(null);
  const stage = useRef(null);
  const { turned } = figureView.use();
  const tell = useRef({});
  tell.current = { onReady, onFail };
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // as they are now: they are gone before this is cleaned up
    const [inside, around] = [place.current, room.current];
    const held = takeStage(inside, around);
    if (!held) {
      cannotDraw3D();
      tell.current.onFail();
      return;
    }
    stage.current = held.stage;
    held.onLost = () => tell.current.onFail();
    const watcher = new ResizeObserver(() => spread(held.canvas, inside, around));
    watcher.observe(inside);
    watcher.observe(around);
    return () => {
      watcher.disconnect();
      stage.current = null;
      leaveStage(held);
    };
  }, [room]);

  useEffect(() => {
    let left = false;
    let actor = null;
    let quiet = null;
    // it may be gone from the page before the figure is, and is kept for the next one
    const on = stage.current;
    setReady(false);
    const timer = setTimeout(() => {
      createModel(id).then(async figure => {
        if (!left) await on?.prepare(figure);
        return figure;
      }).then(
        figure => {
          if (left || !stage.current) return;
          const { clientWidth: width, clientHeight: height } = place.current;
          const { offsetLeft, clientWidth } = stage.current.canvas;
          const around = Math.min(width / 2 - offsetLeft, offsetLeft + clientWidth - width / 2) / (width / 2);
          const { position, target } = frameFor(figure, width / height, around);
          stage.current.look(position, target);
          actor = stage.current.add(figure);
          quiet = hum(figure);
          setReady(true);
          tell.current.onReady(id);
        },
        () => !left && tell.current.onFail(id)
      );
    }, SETTLE);
    return () => {
      left = true;
      clearTimeout(timer);
      quiet?.();
      if (actor) on.remove(actor);
    };
  }, [id]);

  const found = () => !figureView.get().turned && figureView.set({ turned: true });

  return (
    <div
      ref={place}
      className={`${styles.model}${ready ? ` ${styles.ready}` : ""}`}
      role="img"
      aria-label={`${name} in 3D. The left and right arrow keys turn it`}
      tabIndex={ready ? 0 : -1}
      onPointerMove={event => event.buttons && found()}
      onKeyDown={event => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        // the arrows also choose the next variant or figure; not while this is in focus
        event.preventDefault();
        event.nativeEvent.stopPropagation();
        event.stopPropagation();
        stage.current?.turn(event.key === "ArrowRight" ? TURN : -TURN);
        found();
      }}
    >
      {ready && !turned && <span className={styles.hint} aria-hidden="true">Drag to turn</span>}
    </div>
  );
}
