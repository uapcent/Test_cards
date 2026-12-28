// Propellers, like the one of Agent Chase's jetpack. The build knows which parts are one, whoever wears them: their origin is
// on the axle, and `spins` says which way that points (`propellers` in scripts/figures3d.yaml).
import * as THREE from "three";
import { wave } from "./motion.js";

// Turns in a second. With three blades, more than 10 would seem to go backwards on a screen that draws 60 times in one
const FAST = 2.5;
// how much of that it gains in a second, and how much it loses when the engine fails
const RISES = 2;
const FALLS = 5;

export function propellersOf(scene) {
  const found = [];
  scene.traverse(node => {
    if (node.userData.spins) found.push({ node, axle: new THREE.Vector3(...node.userData.spins) });
  });
  return found;
}

// How much of its speed a propeller has a moment later, from 0 to 1
//   splutters   how much the engine does, from 0 to 1. It coughs: nothing, a little, nothing
export function powerAfter(power, splutters, seconds, delta) {
  const failing = Math.min(1, Math.max(0, splutters));
  const wanted = Math.max(0, 1 - failing * (0.8 + 0.35 * wave(seconds, 28)));
  return wanted > power ? Math.min(wanted, power + delta * RISES) : Math.max(wanted, power - delta * FALLS);
}

// Turns the propellers of somebody on a stage a little further
//   actor   as in stage.js; `power` is how much of their speed they have, and `turned` how far round they are, both from 0 to 1
//   pose    how it stands at the moment. Its `splutters` is the engine's (see personalities.js)
//   still   whether nothing moves by itself, as for who asked for less motion
export function spinPropellers(actor, pose, seconds, delta, still) {
  const { propellers } = actor.figure;
  if (!propellers?.length) return;
  actor.power = still ? 0 : powerAfter(actor.power, pose.splutters?.[0] ?? 0, seconds, delta);
  actor.turned = still ? 0 : (actor.turned + actor.power * FAST * delta) % 1;
  for (const { node, axle } of propellers) node.quaternion.setFromAxisAngle(axle, actor.turned * Math.PI * 2);
}
