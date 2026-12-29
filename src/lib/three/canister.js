// The canister with a piece of a minikit in it, made by `npm run canisters`: it falls out of a pack, and then hangs in
// the air and turns, as in the games.
import * as THREE from "three";
import { FALL } from "../throwShow.js";
import { loadModel } from "./figures.js";

// how large it is from corner to corner, where a minifigure is 4 high
const SIZE = 4.6;
// Its middle hangs this high, clear of the words below, and gets there in so many seconds. A bottle on its side has further to go
const HANGS = 2.5;
const RISE = 0.9;
// once round, in seconds, as in the games
const ROUND = 4;
// How much of its glass shows, where there is something behind it to see: a wall is several layers thick, and at the half
// that is right for a lamp the ship would be lost in white
const GLASS = { "pirate-bottle": 0.2 };
const LEANS = THREE.MathUtils.degToRad(9);

const ease = t => t * t * (3 - 2 * t);

// Around its own middle, standing on y = 0
export async function createCanister(name) {
  const model = await loadModel(`canisters/${name}`);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = SIZE / size.length();
  const middle = box.getCenter(new THREE.Vector3());
  model.position.sub(middle).multiplyScalar(scale);
  model.scale.multiplyScalar(scale);
  model.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = !node.material.transparent;
    // what is inside a bottle is drawn before the glass
    if (!node.material.transparent) return;
    node.material.depthWrite = false;
    if (GLASS[name]) Object.assign(node.material, { opacity: GLASS[name], side: THREE.FrontSide });
  });
  const canister = new THREE.Group();
  canister.add(model);
  canister.position.y = (size.y * scale) / 2;
  return canister;
}

// As pour.js wants it: it falls out of the pack, and then hangs and turns
export function canisterToPour(stage, canister) {
  return {
    start({ mouth, onEmpty, onDrop, onPlace, onBuilt, flash }) {
      const start = canister.position.clone();
      const from = mouth();
      let fallen = 0;
      let since = null;
      stage.scene.add(canister);
      onDrop?.();
      onEmpty?.();
      const stop = stage.onFrame((camera, seconds, delta) => {
        if (since === null) {
          fallen += delta / FALL;
          const t = Math.min(1, fallen);
          // faster and faster
          canister.position.lerpVectors(from, start, 0.35 * t + 0.65 * t * t);
          if (t < 1) return true;
          since = 0;
          flash(start);
          onPlace?.(0, true);
          onBuilt?.(canister);
        }
        since += delta;
        const up = ease(Math.min(1, since / RISE));
        canister.position.y = start.y + up * (HANGS - start.y + 0.08 * Math.sin(since * 1.7));
        // from still to its pace, without a jerk
        canister.rotation.y = ((since < RISE ? (since * since) / (2 * RISE) : since - RISE / 2) / ROUND) * Math.PI * 2;
        canister.rotation.x = LEANS * up;
        return true;
      });
      return { stop, finish: () => (fallen = 1) };
    }
  };
}
