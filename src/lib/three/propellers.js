// Propellers, like the one of Agent Chase's jetpack. The build knows which parts are one, whoever wears them: their origin is
// on the axle, and `spins` says which way that points (`propellers` in scripts/figures3d.yaml).
import * as THREE from "three";

// Turns in a second. With three blades, more than 10 would seem to go backwards on a screen that draws 60 times in one
const FAST = 2.5;
// how many seconds it takes to get there
const STARTS = 1;

export function propellersOf(scene) {
  const found = [];
  scene.traverse(node => {
    if (node.userData.spins) found.push({ node, axle: new THREE.Vector3(...node.userData.spins) });
  });
  return found;
}

// How many times it has gone round after some seconds
export const turnsAt = s => FAST * (s < STARTS ? s ** 2 / (2 * STARTS) : s - STARTS / 2);

// Turns the propellers of somebody on a stage
//   actor   as in stage.js
//   still   whether nothing moves by itself, as for who asked for less motion
export function spinPropellers(actor, seconds, still) {
  const angle = still ? 0 : (turnsAt(seconds - actor.since) % 1) * Math.PI * 2;
  for (const { node, axle } of actor.figure.propellers ?? []) node.quaternion.setFromAxisAngle(axle, angle);
}
