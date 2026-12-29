import { animations } from "../lib/animations.js";
import { prefersReducedMotion } from "../lib/hooks.js";
import { Icon } from "./icons.jsx";
import { Button } from "./ui/ui.jsx";

// Stops what moves by itself, on every page (see lib/animations.js). An ordinary small button, or with a `className` one
// that looks like others beside it. Whoever asked their system for less motion has nothing to pause
export default function PauseButton({ className }) {
  const { paused } = animations.use();
  if (prefersReducedMotion()) return null;
  const about = {
    "aria-pressed": paused,
    "aria-label": "Pause the animations",
    title: paused ? "Let the animations go on" : "Pause the animations",
    onClick: () => animations.set({ paused: !paused })
  };
  const inside = (
    <>
      <Icon name={paused ? "resume" : "pause"} size={17} />
      Pause
    </>
  );
  return className ? <button type="button" className={className} {...about}>{inside}</button> : <Button small on={paused} {...about}>{inside}</Button>;
}
