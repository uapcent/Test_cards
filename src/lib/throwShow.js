// An open pack throwing out what is left in it, second by second, as the foil bags do in The LEGO Ninjago Movie Video
// Game: it flies up and out of sight, comes back upside down at the top, shakes over a blaze of light, and what is in it
// falls into its place from the feet up. Nothing here knows about three.js or the page.

export const UP = 0.45; // the pack leaves its place under the cards...
export const AWAY = 0.3; // ...is gone for a moment...
export const BACK = 0.25; // ...and looks in from the top, with its mouth down
export const SHAKES = 1.2; // it is shaken, and nothing comes out yet
export const GAP = 0.2; // from one piece to the next
export const FALL = 0.24; // from its mouth to where the piece goes
export const LEAVE = 0.4; // empty, it goes up again
export const FIRST = UP + AWAY + BACK + SHAKES;
// however many pieces there are, they are out in this time
const LONGEST = 2.6;
// how long one shake up and down takes, and how far it goes, as a share of how far the pack looks in
const SHAKE = 0.4;
const DEEP = 0.24;

const within = t => Math.min(1, Math.max(0, t));
const ease = t => within(t) ** 2 * (3 - 2 * within(t));

// When each of so many pieces leaves the pack, if it is ready to throw them at `from`
export function startsOf(count, from = FIRST) {
  const gap = Math.min(GAP, LONGEST / Math.max(1, count - 1));
  return Array.from({ length: count }, (_, index) => from + index * gap);
}

// The pack at `t`, with the last piece out at `emptied`, or null as long as it is not known:
//   up     how far it has flown up from its place under the cards, from 0 to 1. From there on it is upside down
//   seen   how far it looks in from the top, from 0 to 1, and a little more or less while it is shaken
//   tilt   how far it leans, in degrees
export function bagAt(t, emptied = null) {
  if (t < UP) return { up: within(t / UP) ** 2, seen: 0, tilt: 6 * within(t / UP) };
  const since = t - UP - AWAY;
  const going = emptied === null ? 0 : ease((t - emptied - FALL) / LEAVE);
  const turns = Math.max(0, since - BACK) / SHAKE;
  const seen = ease(since / BACK) * (1 - DEEP * Math.sin(turns * Math.PI) ** 2) * (1 - going);
  return { up: 1, seen, tilt: 3.5 * Math.sin(turns * Math.PI * 2) * (1 - going) };
}

// How bright the light under it is, from 0 to 1: it flares up as the pack comes back, and dies down once all is `built`
export function lightAt(t, built = null) {
  const lit = ease((t - UP - AWAY - BACK / 2) / 0.35);
  return built === null || t < built ? lit : lit * (1 - ease((t - built - 0.15) / 0.7));
}
