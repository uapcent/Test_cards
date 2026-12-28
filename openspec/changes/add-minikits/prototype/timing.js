// How long everything takes in LEGO Star Wars: The Complete Saga, in seconds, and where each group is at a moment.
// See design.md for where the numbers are from. Nothing here knows about three.js.
export const ENTER = 1; // the model comes down into the middle
export const GROW = 0.25; // a new group appears beside its place...
export const HOVER = 0.3; // ...and waits there
export const SLIDE = 0.25; // it slides in, faster and faster
export const KNOCK = 0.1; // the whole model gives way, and the count goes up
export const HOLD = 1; // the finished model, before it bursts
export const EACH = GROW + HOVER + SLIDE + KNOCK;
export const QUICK = 0.15; // a group in the gallery's row, on or off
export const REACH = 0.9; // how far out a group starts, for a model of radius 1
export const GIVES = 0.14; // how far the model gives way, as a share of that

const sin = turns => Math.sin(turns * Math.PI * 2);
export const ease = t => (1 - Math.cos(Math.min(1, Math.max(0, t)) * Math.PI)) / 2;

export const lengthOf = added => ENTER + added * EACH + HOLD;

// The show at `t`, with `had` groups on already and `added` new ones:
//   drop    how far above its place the model still is, from 1 to 0
//   size    of the group being put on, from 0 to 1; `out` how far from its place it is, from 1 to 0
//   knock   how far the model has given way, from 0 to 1 and back
export function showAt(t, had, added) {
  if (t < ENTER) return { on: had, count: had, drop: 1 - ease(t / ENTER), size: 0, out: 1, knock: 0, over: false };
  const step = Math.floor((t - ENTER) / EACH);
  if (step >= added) return { on: had + added, count: had + added, drop: 0, size: 1, out: 0, knock: 0, over: t >= lengthOf(added) };
  const since = t - ENTER - step * EACH;
  const sliding = Math.min(1, Math.max(0, (since - GROW - HOVER) / SLIDE));
  const knocking = Math.max(0, (since - GROW - HOVER - SLIDE) / KNOCK);
  return {
    on: had + step,
    count: had + step + (knocking >= 0.5 ? 1 : 0),
    drop: 0,
    size: sin(Math.min(1, since / GROW) / 4),
    out: sin((1 - sliding) / 4),
    knock: sin(knocking / 2),
    over: false
  };
}

// How the model turns in the show: round once every 2 seconds, nodding and rocking as it goes. In degrees
export const turnAt = t => ({ y: (t / 2) * 360, z: 15 * sin(t / 2.24), x: 30 + 15 * sin(t / 1.87) });
