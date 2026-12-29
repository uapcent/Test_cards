import { useEffect, useRef, useState } from "react";
import { FALL, FIRST, bagAt } from "../../lib/throwShow.js";
import { createPour } from "../../lib/three/pour.js";
import { createStage } from "../../lib/three/stage.js";
import { playCardsOut, playTear } from "../../lib/sound.js";
import { cut, play } from "../../lib/unlockSound.js";
import { MOUTH, OpenBack, OpenFront } from "./Booster.jsx";
import "./build.css";

// The open pack throws out what is left in it, over the whole page: it flies up from under the cards, comes back upside
// down at the top, is shaken, and out it falls. This file brings the 3D library with it, so it is only loaded for a pack
// that needs it.

const CAMERA = { camera: [0, 4.2, 18.5], target: [0, 2.6, 0], shadow: 6, wide: 0.8, turns: false };
// how much nearer the camera is once it is all there; a phone held upright shows it from far away, so there it comes closer
const NEARER = 0.56;
const NEARER_UPRIGHT = 0.44;
// and how much of that way it goes when the pack is empty, to see the pieces being put together
const TO_BUILD = 0.4;
// how high the wrapper is for its width, and how far it looks in from the top, as a share of the screen
const HIGH = 1.62;
const LOOKS_IN = 0.2;
// where its shakes are heard, in seconds
const RUSTLES = [FIRST - 1.15, FIRST - 0.85, FIRST - 0.55, FIRST - 0.25];

//   from          where the open pack is on the screen, { left, top, width }
//   load(stage)   what to throw, as pour.js has it, with `larger`: how many times larger than a minifigure it is.
//                 Nothing if whoever asked for it shows something else instead
//   onBuilt(whole, stage)  it is all there
//   admire        how long it is then looked at, in milliseconds, or null until it is pressed
//   label         what it is, for a screen reader, or null as long as it is a secret
//   onDone        it is over, or was skipped
export default function ThrowShow({ booster, contents, from, look, load, onBuilt, admire = null, label, onDone, children }) {
  const canvas = useRef(null);
  const back = useRef(null);
  const front = useRef(null);
  const [built, setBuilt] = useState(false);
  const toEnd = useRef(null);
  const now = useRef(null);
  now.current = { load, onBuilt, onDone };

  useEffect(() => {
    let left = false;
    let timer = null;
    let stage = null;
    const end = () => !left && now.current.onDone();
    try {
      stage = createStage(canvas.current, { ...CAMERA, saves: false });
    } catch {
      // no 3D after all
      end();
      return;
    }
    const { clientWidth, clientHeight } = canvas.current;
    const wide = Math.min(360, clientWidth * 0.62, clientHeight * 0.42);
    const rustles = [...RUSTLES];
    let mouthAt = 0;
    let time = 0;
    let emptied = null;

    // Its middle, its turn and its size; the two halves are one, and what falls out is between them
    function placeBag() {
      const { clientWidth: across, clientHeight: down } = canvas.current;
      const { up, seen, tilt } = bagAt(time, emptied);
      let middle, turn, size;
      if (up < 1) {
        const high = from.width * HIGH;
        middle = [from.left + from.width / 2, from.top + high / 2 - up * (from.top + high * 1.2)];
        [turn, size] = [tilt, from.width / wide];
      } else {
        // its mouth is below it now
        mouthAt = seen * down * LOOKS_IN - (1 - seen) * wide * 0.12;
        middle = [across / 2, mouthAt - (wide * HIGH) / 2 + wide * MOUTH];
        [turn, size] = [180 + tilt, 1];
      }
      const transform = `translate(${middle[0] - wide / 2}px, ${middle[1] - (wide * HIGH) / 2}px) rotate(${turn}deg) scale(${size})`;
      for (const half of [back.current, front.current]) Object.assign(half.style, { width: `${wide}px`, transform });
    }

    const pour = createPour(stage, {
      // a little inside it, straight above where things are built
      mouth() {
        const { clientHeight: down } = canvas.current;
        const point = stage.camera.position.clone().set(0, 1 - ((mouthAt - wide * 0.22) / down) * 2, 0.5).unproject(stage.camera);
        const eye = stage.camera.position;
        const along = eye.z / (eye.z - point.z);
        return eye.clone().lerp(point, along).setX(0);
      },
      onDrop: () => play("deal"),
      onPlace(number, isLast) {
        play("land", { step: number, big: isLast });
        if (isLast) goal = 1;
      },
      onBuilt(whole) {
        now.current.onBuilt?.(whole, stage);
        setBuilt(true);
        if (admire !== null) timer = setTimeout(end, admire);
      }
    });

    let nearer = 0;
    let goal = 0;
    const far = stage.camera.position.clone();
    const upright = clientWidth < clientHeight * 0.8;
    const near = far.clone().multiplyScalar(upright ? NEARER_UPRIGHT : NEARER);
    playCardsOut();
    placeBag();
    stage.onFrame((camera, seconds, delta) => {
      // a page that was hidden goes on where it was
      time += Math.min(delta, 0.1);
      while (rustles.length > 0 && rustles[0] <= time) if (time - rustles.shift() < 0.2) playTear();
      placeBag();
      emptied = pour.move(time, delta);
      if (emptied !== null && time > emptied + FALL) goal = Math.max(goal, TO_BUILD);
      nearer += (goal - nearer) * Math.min(1, delta * 2.6);
      camera.position.lerpVectors(far, near, nearer);
    });
    toEnd.current = () => {
      time = Math.max(time, FIRST);
      pour.hurry();
    };

    now.current.load(stage).then(what => {
      if (left || !what) return;
      const { larger = 1 } = what;
      if (larger > 1) {
        far.multiplyScalar(larger);
        // a little more room the taller it is, or a cheer takes its head out of the picture
        near.multiplyScalar(larger ** 1.17);
        stage.look(far.toArray(), CAMERA.target.map(at => at * larger));
      }
      pour.throwOut(what);
    }, end);

    return () => {
      left = true;
      clearTimeout(timer);
      pour.stop();
      stage.dispose();
    };
    // one show for each; another one is a new component
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const press = () => {
    cut();
    // what stays until it is pressed is first all there
    if (admire === null && !built) toEnd.current?.();
    else onDone();
  };

  return (
    <button type="button" className={`build${built ? " build--done" : ""}`} style={look} data-sound="none" onClick={press} aria-label={(built && label) || "The pack is being emptied. Skip"} autoFocus>
      <span className="build__rays" aria-hidden="true" />
      <span ref={back} className="build__bag" aria-hidden="true"><OpenBack booster={booster} /></span>
      <canvas ref={canvas} className="build__canvas" aria-hidden="true" />
      <span ref={front} className="build__bag" aria-hidden="true"><OpenFront booster={booster} contents={contents} /></span>
      <span className="build__caption" aria-live="polite">{built && children}</span>
      <span className="build__skip">{!built ? "Click to skip" : admire === null ? "Click to go on" : ""}</span>
    </button>
  );
}
