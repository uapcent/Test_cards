import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { GROUPS, finishes } from "../../lib/minikitShow.js";
import { cut, play } from "../../lib/unlockSound.js";
import { canDraw3D } from "../../lib/webgl.js";
import Canister from "./Canister.jsx";
import GoldBrick from "./GoldBrick.jsx";
import styles from "./minikits.module.css";

// The minikit screen at the end of a level: the model comes down with the groups it had, and the new ones are put on.
// A press or a key takes it to its end. It is shown over the whole page after a pack, with what to do next as
// `children`, or with `inPlace` where it stands, in the gallery.
//   canister  which one the pieces came in
//   bricks  how many gold bricks there are with this one, and `of` how many there can be
//   onEnd   it is over, or was skipped
export default function MinikitShow({ kit, canister: which, had, added, bricks, of, inPlace, onEnd, children }) {
  const full = finishes(had, added);
  const [calm] = useState(prefersReducedMotion);
  const canvas = useRef(null);
  const canister = useRef(null);
  const counter = useRef(null);
  const show = useRef(null);
  const [flat, setFlat] = useState(() => !canDraw3D());
  const [playing, setPlaying] = useState(false);
  const [{ count, brick, over }, setState] = useState({ count: had, brick: false, over: false });
  const isOver = useRef(false);

  const end = () => {
    if (isOver.current) return;
    isOver.current = true;
    setState({ count: had + added, brick: full, over: true });
    onEnd?.();
  };

  // a layout effect, so that it stops drawing in the same moment as the elements it measures are gone
  useLayoutEffect(() => {
    if (flat) return end();
    let left = false;
    import("../../lib/three/minikits.js")
      .then(async ({ loadMinikit, playShow }) => {
        const model = await loadMinikit(kit.id);
        if (left || isOver.current) return;
        setPlaying(true);
        show.current = playShow(canvas.current, model, {
          had,
          added,
          calm,
          corner: () => {
            const [at, from] = [canister.current, canvas.current].map(element => element.getBoundingClientRect());
            return { x: at.left + at.width / 2 - from.left, y: at.top + at.height / 2 - from.top };
          },
          onFrame: state => {
            counter.current.style.scale = 1 + 0.25 * state.knock;
            // the model takes the place of the canister
            canister.current.style.opacity = 1 - state.away;
            setState(now => (isOver.current || (now.count === state.count && now.brick === state.brick) ? now : { ...now, count: state.count, brick: state.brick }));
          },
          onSound: ({ sound, ...options }) => play(sound, options),
          onEnd: end,
          onLost: () => setFlat(true)
        });
      })
      .catch(error => {
        console.warn(`The minikit ${kit.id} did not load, so only its count is shown`, error);
        if (!left) setFlat(true);
      });
    return () => {
      left = true;
      show.current?.dispose();
      show.current = null;
      if (!isOver.current) cut();
    };
    // it plays once; another show is another component
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flat]);

  const skip = () => {
    if (isOver.current) return;
    cut();
    play(full ? "fanfare" : "panel", { big: true });
    show.current?.finish();
    end();
  };

  useEffect(() => {
    const onKey = event => {
      if (![" ", "Enter", "Escape"].includes(event.key) || isOver.current || event.repeat) return;
      event.preventDefault();
      skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section className={`${styles.show} ${inPlace ? styles.inPlace : styles.overAll}${playing ? ` ${styles.playing}` : ""}`} aria-label={`Minikit: ${kit.name}`} onClick={skip}>
      {!flat && <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />}
      <h2 className={styles.title}>Minikit</h2>
      <p className={`${styles.counter}${flat && !brick ? ` ${styles.counterAlone}` : ""}`}>
        <span ref={canister}><Canister of={which} size={flat && !brick ? 160 : 92} /></span>
        <b ref={counter} aria-live="polite">{count}/{GROUPS}</b>
      </p>
      {brick && (
        <div className={`${styles.award}${calm && !flat ? ` ${styles.awardBelow}` : ""}`} aria-live="polite">
          <GoldBrick size={calm && !flat ? 90 : 150} />
          <b>{kit.name}</b>
          <span>Minikit · {bricks} of {of}</span>
        </div>
      )}
      {over && children && (
        <div className={styles.next}>
          {!full && <p>{kit.name}: {GROUPS - count} to go</p>}
          <div className="actions">{children}</div>
        </div>
      )}
      {!over && <p className={styles.skip}>Click to skip</p>}
    </section>
  );
}
