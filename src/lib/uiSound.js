import { playUi } from "./sound.js";

// The everyday sounds, in one place, so that every page has them without asking.
//   A press on any button or link clicks. An element, or anything around it, can ask for
//   another sound with data-sound="slide", or for none with data-sound="none".
//   Moving onto anything marked data-tick, with the mouse or the arrow keys, ticks.
const PRESSABLE = "button, a[href], summary, [role='button']";

export function startUiSounds() {
  let over = null;
  let byKeyboard = false;

  const onClick = event => {
    const target = event.target.closest?.(PRESSABLE);
    if (!target || target.disabled) return;
    const name = target.closest("[data-sound]")?.dataset.sound ?? "click";
    if (name !== "none") playUi(name);
  };
  const onOver = event => {
    if (event.pointerType !== "mouse") return;
    const target = event.target.closest?.("[data-tick]") ?? null;
    if (target && target !== over) playUi("tick");
    over = target;
  };
  const onFocus = event => {
    if (byKeyboard && event.target.closest?.("[data-tick]")) playUi("tick");
  };
  const onKey = () => { byKeyboard = true; };
  const onPointer = () => { byKeyboard = false; };

  document.addEventListener("click", onClick, true);
  document.addEventListener("pointerover", onOver);
  document.addEventListener("focusin", onFocus);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onPointer, true);
  return () => {
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("pointerover", onOver);
    document.removeEventListener("focusin", onFocus);
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onPointer, true);
  };
}
