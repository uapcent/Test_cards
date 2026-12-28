// Where a figure can hold something. An item's model is drawn around the hole of a hand, upright
// and with its front to the front, so it only has to be put there: { bone, position, turn }, in
// the bone's own space. scripts/holding.py makes the items.
import * as THREE from "three";

const about = (axis, degrees) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axis), THREE.MathUtils.degToRad(degrees));
const AS_IT_IS = about([1, 0, 0], 0);
// a clip that lies across the arm: what is held points outwards
const outwards = side => about([0, 0, 1], side === "right" ? 90 : -90);

// The arms without a hand of their own, a skeleton's, by how far down they reach
const ARMS = [
  { reach: 0.79, position: [0, -0.624, 0.416], turn: outwards },
  { reach: 0.92, position: [0, -0.77, 0.36], turn: () => about([1, 0, 0], 36.87) },
  { reach: 1.12, position: [0, -1, 0], turn: () => about([1, 0, 0], 90) }
];

// Droids are all one piece, so each says itself where its hands are
const DROIDS = {
  sw0001c: { right: { position: [-0.4, 0.15, 1], turn: AS_IT_IS }, left: { position: [0.4, -0.85, 0], turn: about([1, 0, 0], 90) } },
  sw0300: { right: { position: [-0.4, -0.805, 0.301], turn: outwards("right") }, left: { position: [0.4, -0.805, 0.301], turn: outwards("left") } }
};

// A bone's own shape: one mesh, or several if it has several materials. What hangs from it is not
const LOOSE_OR_BONE = /^(torso|head|hips|(arm|hand|leg)[RL]2?)(-\d+)?$/;
const shapesOf = bone => (bone.isMesh ? [bone] : bone.children.filter(child => child.isMesh && !LOOSE_OR_BONE.test(child.name)));

export function gripsOf(id, bones, side) {
  const letter = side === "right" ? "R" : "L";
  const droid = DROIDS[id]?.[side];
  if (droid) return [{ bone: bones.torso, ...droid }];
  const hand = bones[`hand${letter}`];
  // General Grievous has four, each a bone where the hole of its clip is, and holds the same in both of a side
  const second = bones[`hand${letter}2`];
  if (second) return [hand, second].map(bone => ({ bone, position: [0, 0, 0], turn: AS_IT_IS }));
  if (hand && shapesOf(hand).length > 0) return [{ bone: hand, position: [0, 0, 0.25], turn: AS_IT_IS }];
  // Samukai has a second pair, and holds the same in it
  return [bones[`arm${letter}`], bones[`arm${letter}2`]].flatMap(arm => {
    const shapes = arm ? shapesOf(arm) : [];
    if (shapes.length === 0) return [];
    const reach = Math.max(
      ...shapes.map(({ geometry }) => {
        geometry.computeBoundingBox();
        return -geometry.boundingBox.min.y;
      })
    );
    const { position, turn } = ARMS.reduce((best, each) => (Math.abs(each.reach - reach) < Math.abs(best.reach - reach) ? each : best));
    return [{ bone: arm, position, turn: turn(side) }];
  });
}
