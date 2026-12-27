// Helmets with a visor that opens. The build knows which parts do, whoever wears them: their origin is on the hinge
// and `opens` says how far they go up, in degrees (`visors` in scripts/figures3d.yaml).
import * as THREE from "three";
import { isGlad } from "./faces.js";
import { ease, now } from "./personalities.js";

// Up for a while, now and then, in seconds. It always starts shut
const LIFTS = { first: 4, every: 25, lasts: 5 };
// so that those who stand together do not open theirs at once
const APART = 7;
// how much of the way it goes in a second. For a fight it falls shut
const RISES = 2.5;
const FALLS = 6;

export const visorsOf = head => head?.children.filter(node => node.userData.opens) ?? [];

// Whether a visor is up: shut to fight, open to be glad, and otherwise now and then
//   shows   the move that somebody shows, if any (see faces.js)
//   s       for how many seconds they have been standing there, and `seed` keeps two of them apart
export function isUp(shows, s, seed, still = false) {
  if (shows) return isGlad(shows);
  if (still) return false;
  const { first, every, lasts } = LIFTS;
  return now(s, { first: first + ((seed * APART) % (every - lasts)), every, lasts }) !== null;
}

// Moves the visors of somebody on a stage a little further
//   actor   as in stage.js; `lifted` is how far they are up, from 0 to 1
//   still   whether nothing moves by itself, as in a pose on the review page
export function liftVisors(actor, seconds, delta, still) {
  const { visors } = actor.figure;
  if (!visors?.length) return;
  const up = isUp(actor.shows, seconds - actor.since, actor.seed, still);
  actor.lifted = up ? Math.min(1, actor.lifted + delta * RISES) : Math.max(0, actor.lifted - delta * FALLS);
  for (const visor of visors) visor.rotation.x = -THREE.MathUtils.degToRad(visor.userData.opens) * ease(actor.lifted);
}
