import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { openPack } from "../../lib/packStore.js";
import { playRip, playTear } from "../../lib/sound.js";
import Booster from "./Booster.jsx";

// how far along the seam a swipe has to get for the strip to come off by itself
const ENOUGH = 0.45;
// the rest of the tear, and the strip flying off
const FINISH = 240;
const FLY = 380;

// The unopened pack: swipe along the top to tear it, or press it. `onOpen` gets the pack's
// place on the screen, for the cards to come out of.
export default function SealedPack({ booster, contents, onOpen = openPack }) {
  const [tearing, setTearing] = useState(false);
  const root = useRef(null);
  const drag = useRef(null);
  const swiped = useRef(false);
  const timers = useRef([]);
  // leaving the page mid-tear must not open a pack in the background
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const tearTo = amount => root.current.style.setProperty("--tear", amount);

  const finish = () => {
    if (tearing) return;
    setTearing(true);
    playRip();
    const open = () => {
      const { left, top, width } = root.current.getBoundingClientRect();
      onOpen({ left, top, width }, contents);
    };
    if (prefersReducedMotion()) return open();
    tearTo(1);
    timers.current = [
      setTimeout(() => root.current.setAttribute("data-torn", ""), FINISH),
      setTimeout(open, FINISH + FLY)
    ];
  };

  const down = event => {
    swiped.current = false;
    if (event.button || tearing) return;
    // focused by the page, it shows its focus as for a keyboard; a press takes it afresh
    event.currentTarget.blur();
    drag.current = { x: event.clientX, width: event.currentTarget.offsetWidth, heard: 0 };
  };

  const move = event => {
    const element = root.current;
    const start = drag.current;
    if (start && !tearing) {
      const dx = event.clientX - start.x;
      if (!swiped.current && Math.abs(dx) < 8) return;
      if (!swiped.current) {
        swiped.current = true;
        element.setPointerCapture(event.pointerId);
        element.dataset.from = dx > 0 ? "left" : "right";
        element.dataset.dragging = "";
      }
      const along = element.dataset.from === "left" ? dx : -dx;
      const amount = Math.min(1, Math.max(0, along / (start.width * 0.85)));
      tearTo(amount);
      if (amount - start.heard > 0.09) {
        start.heard = amount;
        playTear();
      }
      return;
    }
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const box = element.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    for (const [name, value] of [["--px", x], ["--py", y], ["--mx", `${(x + 0.5) * 100}%`]]) element.style.setProperty(name, value);
  };

  const up = () => {
    const start = drag.current;
    drag.current = null;
    delete root.current.dataset.dragging;
    if (!start || !swiped.current || tearing) return;
    if (Number(root.current.style.getPropertyValue("--tear")) >= ENOUGH) finish();
    else tearTo(0);
  };

  const leave = () => {
    for (const name of ["--px", "--py", "--mx"]) root.current.style.removeProperty(name);
  };

  // a swipe also ends in a click, which must not count as a press
  const press = () => {
    if (swiped.current) swiped.current = false;
    else finish();
  };

  return (
    <button
      ref={root}
      type="button"
      className="pack"
      aria-label={`Open the pack: ${booster.name}, ${booster.title}, ${contents}`}
      data-sound="none"
      data-from="left"
      onClick={press}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={leave}
      autoFocus
    >
      <span className="pack__tilt"><Booster booster={booster} contents={contents} /></span>
      <span className="pack__cta">{tearing ? "" : "Swipe the top to tear it"}</span>
    </button>
  );
}
