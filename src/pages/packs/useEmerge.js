import { useLayoutEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { cardsOut } from "../../lib/packStore.js";
import { Sequence } from "../../lib/sequence.js";
import { playCardsOut } from "../../lib/sound.js";
import { MOUTH } from "./Booster.jsx";

// how wide the cards are inside the pack, as a share of it
const INSIDE = 0.84;
const HOLD = 90;
const RISE = 720;
const DROP = 520;

// The cards coming out of the torn pack. The page draws the two halves of the open bag with
// the deck between them (`stage`, `deck`, `back` and `front` go on those elements); this puts
// the bag where the sealed pack was, slides the deck up out of it, and drops the bag while
// the deck grows into its place. `from` is null when there is nothing to play.
export function useEmerge(from) {
  const [playing, setPlaying] = useState(Boolean(from) && !prefersReducedMotion());
  const refs = { stage: useRef(null), deck: useRef(null), back: useRef(null), front: useRef(null) };
  const sequence = useRef(null);

  // before the first paint, so that the pack never jumps
  useLayoutEffect(() => {
    if (!playing) return;
    const seq = new Sequence();
    sequence.current = seq;
    const stage = refs.stage.current.getBoundingClientRect();
    const deck = refs.deck.current.getBoundingClientRect();
    const halves = [refs.back.current, refs.front.current];
    for (const half of halves) {
      half.style.width = `${from.width}px`;
      half.style.left = `${from.left - stage.left}px`;
      half.style.top = `${from.top - stage.top}px`;
    }

    const scale = (from.width * INSIDE) / deck.width;
    const height = deck.height * scale;
    const mouth = from.top + from.width * MOUTH;
    const x = from.left + from.width / 2 - (deck.left + deck.width / 2);
    // the deck with its middle at `y` on the screen
    const at = y => `translate(${x}px, ${y - (deck.top + deck.height / 2)}px) scale(${scale})`;
    const hidden = at(mouth + height / 2 + 4);
    const out = at(mouth - height * 0.28);

    const played = [];
    const animate = (...args) => played.push(seq.animate(...args));
    const clear = () => played.forEach(animation => animation.cancel());

    (async () => {
      animate(refs.deck.current, [{ transform: hidden }, { transform: hidden }], { duration: 1 });
      await seq.wait(HOLD);
      if (seq.cancelled) return;
      playCardsOut();
      animate(refs.deck.current, [{ transform: hidden }, { transform: out }], { duration: RISE, easing: "cubic-bezier(0.3, 0, 0.15, 1)" });
      await seq.wait(RISE);
      if (seq.cancelled) return;
      halves.forEach(half => animate(half, [{ transform: "none", opacity: 1 }, { transform: "translateY(70vh) rotate(5deg)", opacity: 0 }], { duration: DROP, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" }));
      animate(refs.deck.current, [{ transform: out }, { transform: "none" }], { duration: DROP, easing: "cubic-bezier(0.3, 1.25, 0.5, 1)" });
      await seq.wait(DROP);
      if (seq.cancelled) return;
      clear();
      setPlaying(false);
      cardsOut();
    })();
    // left clean, since React runs this twice in development and the second run measures again
    return () => {
      seq.cancel();
      clear();
    };
    // it plays once, for the pack this page opened with
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { ...refs, playing, skip: () => sequence.current?.skip() };
}
