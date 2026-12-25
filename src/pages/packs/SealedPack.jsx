import { useEffect, useRef, useState } from "react";
import { ThemeIcon } from "../../components/icons.jsx";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { openPack } from "../../lib/packStore.js";
import { playRip } from "../../lib/sound.js";

// The unopened pack, in its theme's colour: click to tear it
export default function SealedPack({ booster, size, sticker }) {
  const [ripping, setRipping] = useState(false);
  const timer = useRef(null);
  // leaving the page mid-tear must not open a pack in the background
  useEffect(() => () => clearTimeout(timer.current), []);

  const rip = () => {
    if (ripping) return;
    setRipping(true);
    playRip();
    timer.current = setTimeout(openPack, prefersReducedMotion() ? 0 : 650);
  };

  return (
    <button
      type="button"
      className={`pack${ripping ? " pack--ripping" : ""}${booster.mixed ? "" : " pack--themed"}`}
      style={{ "--theme-accent": booster.accent }}
      data-sound="none"
      onClick={rip}
      autoFocus
    >
      <span className="pack__top" />
      <span className="pack__body">
        <ThemeIcon name={booster.icon} size={52} />
        <b>{booster.name}</b>
        <small>
          {size} {size === 1 ? "card" : "cards"}
          {sticker ? " + 1 sticker" : ""}
        </small>
      </span>
      <span className="pack__bottom" />
      <span className="pack__cta">{ripping ? "…" : "Tear it open"}</span>
    </button>
  );
}
