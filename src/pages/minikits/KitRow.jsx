import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { play } from "../../lib/unlockSound.js";
import styles from "./minikits.module.css";

// how far the chosen one turns for each pixel the pointer moves, in degrees
const TURN = 0.5;

// The kits on their stands. `kits` is [{ id, have }]; `move` is { index, by }, the one in the middle and which way the row
// went to get there; `held` takes it apart. `onFail` if there is no 3D after all.
export default function KitRow({ kits, move, places, held, onFail }) {
  const canvas = useRef(null);
  const row = useRef(null);
  const wanted = useRef(null);
  wanted.current = { kits, move, places };

  const show = by => {
    const { kits: all, move: { index }, places: wide } = wanted.current;
    row.current?.show(all, index, { places: wide, by });
  };

  useEffect(() => {
    let left = false;
    import("../../lib/three/minikits.js")
      .then(({ createRow }) => {
        if (left) return;
        row.current = createRow(canvas.current, { calm: prefersReducedMotion(), onStep: step => play("land", { step }), onLost: () => onFail() });
        show(0);
      })
      .catch(() => !left && onFail());
    return () => {
      left = true;
      row.current?.dispose();
      row.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // `move` is another object each time the row goes somewhere
  useEffect(() => show(move.by), [move]);
  const looks = JSON.stringify(kits);
  useEffect(() => show(0), [looks, places]);
  useEffect(() => row.current?.hold(held), [held]);

  const drag = event => {
    if (event.buttons & 1) row.current?.turn({ x: event.movementX * TURN, y: event.movementY * TURN });
  };
  const letGo = () => row.current?.turn(null);

  return (
    <canvas
      ref={canvas}
      className={`${styles.canvas} ${styles.turns}`}
      aria-hidden="true"
      onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={drag}
      onPointerUp={letGo}
      onPointerCancel={letGo}
    />
  );
}
