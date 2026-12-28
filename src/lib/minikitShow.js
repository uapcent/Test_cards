// The putting together of a minikit, second by second, as at the end of a level in LEGO Star Wars: The Complete Saga.
// Where the numbers are from is in openspec/changes/add-minikits/design.md. Nothing here knows about three.js.

// a minikit is ten groups of pieces, and a canister is one of them
export const GROUPS = 10;

export const ENTER = 1; // the model comes down into the middle
export const GROW = 0.25; // a new group appears beside its place...
export const HOVER = 0.3; // ...and waits there
export const SLIDE = 0.25; // it slides in, faster and faster
export const KNOCK = 0.1; // the whole model gives way, and the count goes up
export const HOLD = 1; // a finished model is looked at; one that is not goes off into the corner
export const BURST = 1.6; // it flies apart...
export const AWARD = 1.4; // ...and there is a gold brick for it
export const EACH = GROW + HOVER + SLIDE + KNOCK;
export const QUICK = 0.15; // a group in the gallery's row, on or off
export const STILL = 0.5; // for each group, for who asked for less motion
export const REACH = 0.9; // how far out a group starts, for a model of radius 1
export const GIVES = 0.14; // how far the model gives way, as a share of that

const sin = turns => Math.sin(turns * Math.PI * 2);
const within = t => Math.min(1, Math.max(0, t));
export const ease = t => (1 - Math.cos(within(t) * Math.PI)) / 2;

export const finishes = (had, added) => had + added >= GROUPS;

export const lengthOf = (had, added, calm = false) => (calm ? added * STILL : ENTER + added * EACH + HOLD + (finishes(had, added) ? BURST + AWARD : 0));

// The show at `t`, with `had` groups on already and `added` new ones:
//   on      how many groups are in their place
//   count   what the counter says
//   coming  the group being put on, counted from 0, or null
//   drop    how far above its place the model still is, from 1 to 0
//   size    of the group being put on, from 0 to 1; `out` how far from its place it is, from 1 to 0
//   knock   how far the model has given way, from 0 to 1 and back
//   away    how far an unfinished one has gone into the corner, from 0 to 1
//   burst   seconds since a finished one flew apart, or null
//   brick   whether the gold brick is there
//   over    whether there is nothing more to see
export function showAt(t, had, added, calm = false) {
  const full = finishes(had, added);
  const state = { on: had, count: had, coming: null, drop: 0, size: 0, out: 1, knock: 0, away: 0, burst: null, brick: false, over: t >= lengthOf(had, added, calm) };
  if (calm) {
    // one after another in its place, and nothing else
    const on = had + Math.min(added, Math.floor(Math.max(0, t) / STILL) + 1);
    return { ...state, on, count: on, brick: full && state.over };
  }
  if (t < ENTER) return { ...state, drop: 1 - ease(t / ENTER) };

  const step = Math.floor((t - ENTER) / EACH + 1e-9);
  if (step >= added) {
    const since = t - ENTER - added * EACH;
    const all = { ...state, on: had + added, count: had + added };
    if (!full) return { ...all, away: ease(since / HOLD) };
    return { ...all, burst: since >= HOLD ? since - HOLD : null, brick: since >= HOLD + BURST };
  }
  const since = t - ENTER - step * EACH;
  const knocking = within((since - GROW - HOVER - SLIDE) / KNOCK);
  return {
    ...state,
    on: had + step,
    count: had + step + (knocking >= 0.5 ? 1 : 0),
    coming: had + step,
    size: sin(within(since / GROW) / 4),
    out: sin((1 - within((since - GROW - HOVER) / SLIDE)) / 4),
    knock: sin(knocking / 2)
  };
}

// The sounds of a show in the order they come: [{ at, sound, step }], in seconds. A landing is heard as the group touches
export function cuesOf(had, added, calm = false) {
  const full = finishes(had, added);
  if (calm) return Array.from({ length: added }, (_, step) => ({ at: step * STILL, sound: "panel", step })).concat(full ? [{ at: added * STILL, sound: "fanfare" }] : []);
  const groups = Array.from({ length: added }, (_, step) => ENTER + step * EACH).flatMap((start, step) => [
    { at: start + GROW + HOVER, sound: "spring" },
    { at: start + GROW + HOVER + SLIDE, sound: "panel", step, big: had + step + 1 === GROUPS }
  ]);
  const end = ENTER + added * EACH;
  return [...groups, ...(full ? [{ at: end + HOLD, sound: "burst" }, { at: end + HOLD + BURST, sound: "fanfare" }] : [{ at: end, sound: "unfinished" }])];
}

// How the model turns in the show: round once every 2 seconds, nodding and rocking as it goes. In degrees
export const turnAt = t => ({ y: (t / 2) * 360, z: 15 * sin(t / 2.24), x: 30 + 15 * sin(t / 1.87) });

// ---------- the gallery's row ----------

// Which kits are on the row and where: [[index, step]], step 0 being the middle. It goes round, unless
// there are fewer kits than places: then one would be there twice. While it moves `by` places, the one that goes out of
// sight is still on it, a step beyond the end
export function rowOf(count, chosen, places, by = 0) {
  const side = (places - 1) / 2;
  const steps = Array.from({ length: places }, (_, at) => at - side);
  // with as many kits as places, the one that leaves is also the one that comes in
  if (by && count !== places) steps.push(-Math.sign(by) * (side + 1));
  if (count >= places) return steps.map(step => [(chosen + step + count) % count, step]);
  return steps.map(step => [chosen + step, step]).filter(([index]) => index >= 0 && index < count);
}

// Where on the row a kit is seen that is on its way to `step`, and has `off` places to go: { at, size }. Beyond the ends it
// shrinks to nothing. If it leaves at one end to come in at the other, it is seen at the nearer one
export function seatOf(step, off, count, places) {
  const end = (places - 1) / 2;
  const at = step + off;
  const seen = count === places && Math.abs(at) > places / 2 ? at - Math.sign(at) * places : at;
  return { at: seen, size: within(end + 1 - Math.abs(seen)) };
}

// The kit `by` places further on the row, or null at the end of a short one
export function nextOnRow(count, chosen, by, places) {
  const next = chosen + by;
  if (count >= places) return (next + count) % count;
  return next >= 0 && next < count ? next : null;
}
