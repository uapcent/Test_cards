// A figure of our own to try the stretching on: a toy in a mint jersey with a bobble hat. Nobody in the collection. Its joints are where
// those of the models in assets/figures_3d/ are, with the same names, so what works on it works on them.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { measureJoints } from "../../../src/lib/three/joints.js";

const plastic = color => new THREE.MeshStandardMaterial({ color, roughness: 0.32, side: THREE.DoubleSide });
export const COLOURS = { skin: plastic("#f2b48c"), jersey: plastic("#2fae93"), stripe: plastic("#fff3df"), trousers: plastic("#3a3f63"), hat: plastic("#ef6a4c"), dark: plastic("#2b2430") };
const { skin, jersey, stripe, trousers, hat, dark } = COLOURS;

const mesh = (geometry, material, position = [0, 0, 0], turned = [0, 0, 0]) => {
  const node = new THREE.Mesh(geometry, material);
  node.position.set(...position);
  node.rotation.set(...turned);
  node.castShadow = node.receiveShadow = true;
  return node;
};
const bone = (name, position, ...parts) => {
  const node = new THREE.Group();
  node.name = name;
  node.position.set(...position);
  if (parts.length) node.add(...parts);
  return node;
};

// narrower at the top
function trunk(low, high, height, material, y) {
  const shape = new RoundedBoxGeometry(1, height, 0.5, 5, 0.05);
  const { position } = shape.attributes;
  for (let at = 0; at < position.count; at++) position.setX(at, position.getX(at) * (low + (high - low) * (position.getY(at) / height + 0.5)));
  shape.computeVertexNormals();
  return mesh(shape, material, [0, y, 0]);
}

function arm(side) {
  const sleeve = new THREE.CatmullRomCurve3([[0.02, 0.02, 0], [0.09, -0.13, 0], [0.13, -0.3, 0.05], [0.13, -0.42, 0.17]].map(([x, y, z]) => new THREE.Vector3(x * side, y, z)));
  const node = bone(side < 0 ? "armR" : "armL", [0.42 * side, -0.2, 0],
    mesh(new THREE.TubeGeometry(sleeve, 24, 0.15, 18), jersey),
    mesh(new THREE.SphereGeometry(0.15, 20, 14), jersey, [0.02 * side, 0.02, 0]),
    mesh(new THREE.TorusGeometry(0.125, 0.045, 12, 24), stripe, [0.13 * side, -0.42, 0.17], [Math.PI / 4, 0, 0]));
  node.rotation.z = 0.17 * side;
  // a mitten: a stem, a palm and a thumb
  const hand = bone(side < 0 ? "handR" : "handL", [0.13 * side, -0.47, 0.24],
    mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 16), skin, [0, 0, -0.06], [Math.PI / 2, 0, 0]),
    mesh(new RoundedBoxGeometry(0.25, 0.3, 0.3, 6, 0.11), skin, [0, 0, 0.17]),
    mesh(new THREE.CapsuleGeometry(0.055, 0.1, 6, 12), skin, [-0.13 * side, 0.06, 0.13], [Math.PI / 3, 0, 0]));
  hand.rotation.x = Math.PI / 4;
  node.add(hand);
  return node;
}

const leg = side => bone(side < 0 ? "legR" : "legL", [0, -0.3, 0],
  mesh(new RoundedBoxGeometry(0.43, 0.66, 0.42, 5, 0.06), trousers, [0.245 * side, -0.27, 0]),
  mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.43, 24), trousers, [0.245 * side, 0, 0], [0, 0, Math.PI / 2]),
  mesh(new RoundedBoxGeometry(0.45, 0.2, 0.56, 5, 0.07), hat, [0.245 * side, -0.6, 0.05]));

export function createTestFigure() {
  const smile = new THREE.TorusGeometry(0.11, 0.017, 8, 24, Math.PI * 0.8);
  const head = bone("head", [0, 0.6, 0],
    mesh(new RoundedBoxGeometry(0.66, 0.54, 0.62, 8, 0.2), skin, [0, -0.25, 0]),
    // the stem it stands on, which is what gets longer
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 24), skin, [0, -0.54, 0]),
    ...[-0.12, 0.12].map(x => mesh(new THREE.SphereGeometry(0.043, 16, 12), dark, [x, -0.24, 0.295])),
    mesh(smile, dark, [0, -0.36, 0.305], [0, 0, Math.PI * 1.1]),
    bone("head-1", [0, 0, 0],
      mesh(new THREE.SphereGeometry(0.37, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), hat, [0, -0.1, 0]),
      mesh(new THREE.TorusGeometry(0.345, 0.065, 12, 32), stripe, [0, -0.1, 0], [Math.PI / 2, 0, 0]),
      mesh(new THREE.SphereGeometry(0.12, 18, 14), stripe, [0, 0.31, 0])));
  const hips = bone("hips", [0, -0.8, 0], mesh(new RoundedBoxGeometry(0.92, 0.18, 0.46, 4, 0.05), trousers, [0, -0.07, 0]), leg(-1), leg(1));
  const torso = bone("torso", [0, 0, 0],
    trunk(0.94, 0.7, 0.8, jersey, -0.4), trunk(0.905, 0.86, 0.13, stripe, -0.52),
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 24), skin, [0, 0.02, 0]), head, arm(-1), arm(1), hips);
  torso.children[1].scale.z = 1.03;
  torso.children[1].scale.x = 1.015;

  const model = new THREE.Group();
  model.add(torso);
  const box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;
  const [root, body] = [new THREE.Group(), new THREE.Group()];
  root.add(body);
  body.add(model);
  const names = ["torso", "head", "armR", "armL", "handR", "handL", "hips", "legR", "legL"];
  const bones = Object.fromEntries(names.map(name => [name, model.getObjectByName(name)]));
  const rest = Object.fromEntries(names.map(name => [name, { position: bones[name].position.clone(), quaternion: bones[name].quaternion.clone() }]));
  const figure = { root, body, bones, rest, height: box.max.y - box.min.y };
  figure.joints = measureJoints(figure);
  return figure;
}

// something to hit: a stuffed sack on a post, that swings
export function createSack() {
  const root = new THREE.Group();
  const swings = new THREE.Group();
  swings.add(
    mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 16), stripe, [0, 0.6, 0]),
    mesh(new THREE.CapsuleGeometry(0.52, 1.15, 10, 28), hat, [0, 1.95, 0]),
    mesh(new THREE.TorusGeometry(0.52, 0.05, 10, 32), stripe, [0, 2.3, 0], [Math.PI / 2, 0, 0]),
    mesh(new THREE.TorusGeometry(0.52, 0.05, 10, 32), stripe, [0, 1.6, 0], [Math.PI / 2, 0, 0]));
  root.add(mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.16, 32), trousers, [0, 0.08, 0]), swings);
  return { root, swings };
}
