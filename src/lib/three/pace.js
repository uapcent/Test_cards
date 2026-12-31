// When a stage draws, and which of its figures stand still meanwhile. Drawing one costs most of a slow computer's time,
// so it is done as often as it can be seen: every time the screen is while something happens, half of that while they
// only stand there, and not at all while nothing changes. Plain JS, which the tests run.

// pictures in a second while the figures only stand there
export const IDLE_RATE = 30;
// a screen is never exactly on time, in milliseconds
const EARLY = 4;
// how long somebody goes on after a move, in seconds: the face turns back and the visor shuts (see faces.js and visors.js)
const SETTLES = 0.4;

const flies = ({ loaded, throwing }) => !!(loaded?.flying.length || throwing?.flying.length);

// Whether somebody is in the middle of something that has to be seen well
export const isBusy = ({ move, going, figure }) => !!move || !!going || flies(figure);

// Whether they may be left as they are now, if there is a reason to
export const mayFreeze = (actor, seconds) => !isBusy(actor) && seconds > actor.until + SETTLES;

// What to do this time: "draw", "wait" for a later one, or "sleep" until something wakes the stage
//   busy      something happens
//   alive     somebody moves by themselves
//   changed   something is no longer as it was drawn
//   passed    milliseconds since it was last drawn
export function nextStep({ busy, alive, changed }, passed) {
  if (busy || changed) return "draw";
  if (!alive) return "sleep";
  return passed >= 1000 / IDLE_RATE - EARLY ? "draw" : "wait";
}
