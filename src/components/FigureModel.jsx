import { useEffect, useRef, useState } from "react";
import { hum } from "../lib/figureSound.js";
import { figureView } from "../lib/figureView.js";
import { prefersReducedMotion } from "../lib/hooks.js";
import { createModel, frameFor } from "../lib/three/figures.js";
import { createStage } from "../lib/three/stage.js";
import styles from "./figureModel.module.css";

// how long someone has to stay chosen before their model is fetched, in milliseconds
const SETTLE = 180;
// how far an arrow key turns it, in radians
const TURN = Math.PI / 8;

// A figure in 3D, to turn with the pointer or the arrow keys. The scene stays while figures
// come and go. This file brings the 3D library with it, so it is loaded only when needed.
//   onReady(id)   the figure can be seen; until then the page shows its picture
//   onFail(id)    there is no showing this one, or without an id, any
export default function FigureModel({ id, name, onReady, onFail }) {
  const place = useRef(null);
  const stage = useRef(null);
  const { turned } = figureView.use();
  const tell = useRef({});
  tell.current = { onReady, onFail };
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // a canvas of its own each time: one whose graphics were given back cannot draw again
    const canvas = document.createElement("canvas");
    place.current.append(canvas);
    try {
      stage.current = createStage(canvas, { camera: [2.2, 3, 9], target: [0, 1.6, 0], shadow: 5, calm: prefersReducedMotion() });
    } catch {
      canvas.remove();
      tell.current.onFail();
      return;
    }
    // sideways turns the figure, up and down still scrolls the page
    canvas.style.touchAction = "pan-y";
    const lost = () => tell.current.onFail();
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      stage.current.dispose();
      stage.current = null;
      canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    let left = false;
    let actor = null;
    let quiet = null;
    setReady(false);
    const timer = setTimeout(() => {
      createModel(id).then(
        figure => {
          if (left || !stage.current) return;
          const { position, target } = frameFor(figure, place.current.clientWidth / place.current.clientHeight);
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
      if (actor) stage.current?.remove(actor);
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
