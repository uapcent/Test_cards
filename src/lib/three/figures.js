// The 3D figures, made by `npm run figures-3d`. See docs/figures-3d.md.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { heldBy } from "../../data/heldItems.js";
import { personalityOf } from "../../data/personality.js";
import { loadFigureIndex, loadItemIndex } from "../figureIndex.js";
import { gripsOf } from "./grips.js";
import { FLYING } from "./personalities.js";
import { idleBy, weaponOf } from "./weapons.js";

const FOLDER = `${import.meta.env.BASE_URL}figures_3d/`;
const loader = new GLTFLoader();
const pictures = new THREE.TextureLoader();
const models = new Map();

// Every figure stands on y = 0 with its face to +z. A figure is
//   { root, body, bones, rest, height, personality, weapon, idle }
// where root is where it stands, body is what the poses move as a whole, from its feet, and
// bones are its joints by name. A flat one has no bones. The weapon is as in weapons.js,
// and idle says whether it stands with that ("weapon") or in its own way ("personality").
// The height is as it stands or, if it flies, as it hangs there.
function standUp(model, bones) {
  const box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.add(model);
  root.add(body);
  root.traverse(node => {
    if (node.isMesh) node.castShadow = node.receiveShadow = true;
  });
  const rest = Object.fromEntries(Object.entries(bones).map(([name, bone]) => [name, { position: bone.position.clone(), quaternion: bone.quaternion.clone() }]));
  return { root, body, bones, rest, height: box.max.y - box.min.y };
}

// The models are stored compressed. Some servers undo that on the way and some do not, so
// the first two bytes decide.
async function fetchModel(id) {
  const response = await fetch(`${FOLDER}${id}.glb.gz`);
  if (!response.ok) throw new Error(`${id}: ${response.status}`);
  let data = await response.arrayBuffer();
  const [first, second] = new Uint8Array(data, 0, 2);
  if (first === 0x1f && second === 0x8b) data = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return (await loader.parseAsync(data, "")).scene;
}

// More than a fight needs. Beyond that, whoever has not been asked for the longest goes.
const KEPT = 80;

async function loadModel(id) {
  const loading = models.get(id) ?? fetchModel(id);
  // asked for again: to the end of the line
  models.delete(id);
  models.set(id, loading);
  // a failed one may be there next time
  loading.catch(() => models.delete(id));
  if (models.size > KEPT) {
    const [oldest, model] = models.entries().next().value;
    models.delete(oldest);
    model.then(forget, () => {});
  }
  return (await loading).clone(true);
}

// Off the graphics card. If a scene still shows it, it is simply sent there again.
function forget(scene) {
  scene.traverse(({ geometry, material }) => {
    geometry?.dispose();
    material?.map?.dispose();
    material?.dispose();
  });
}

// How many times further away a camera set for an ordinary figure has to be for this one: 1, or
// more for someone on stilts. Its place and what it looks at both go by it, since the floor is at 0
const ORDINARY = 4.1;
export const timesFurther = figure => Math.max(1, figure.height / ORDINARY);

// Where a stage's camera has to be to see all of a figure, whichever way it is turned, on a
// canvas of this shape (width / height). The figure takes most of the height, and its feet
// are a little above the bottom.
const HALF_VIEW = Math.tan(THREE.MathUtils.degToRad(16));
const FILLS = 0.8;
const FEET = 0.13;
export function frameFor(figure, shape) {
  const box = new THREE.Box3().setFromObject(figure.root);
  // wide wings may reach out of the picture, or the one who wears them would be tiny
  const reach = Math.min(1.9, Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) * 1.05);
  // a stage shows as much to the sides of a narrow canvas as of a square one
  const high = (Math.max(box.max.y, figure.height) / FILLS / 2) * Math.min(shape, 1);
  const distance = Math.max(high, reach / Math.max(shape, 1)) / HALF_VIEW + reach * 0.4;
  const seen = (2 * distance * HALF_VIEW) / Math.min(shape, 1);
  const middle = seen * (0.5 - FEET);
  const from = new THREE.Vector3(0.24, 0.1, 0.96).setLength(distance);
  return { position: [from.x, middle + from.y, from.z], target: [0, middle, 0] };
}

// It was built again, so the one here is no longer it
export const forgetModel = id => void models.delete(id);

// The things a figure holds: [{ side, use, scene, wrist }]. One that is not there or does not load is left out,
// and the figure stands there without it. One with sides is turned over in the left hand.
async function loadHeld(id) {
  const items = await loadItemIndex();
  const { right, left } = heldBy(id);
  const hands = Object.entries({ right, left }).filter(([, name]) => items[name] && !items[name].error);
  const models = await Promise.all(hands.map(([side, name]) => loadModel(`items/${name}`).then(scene => ({ side, use: items[name].use, scene, wrist: items[name].wrist ?? 0, sides: items[name].sides }), () => null)));
  return models.filter(Boolean);
}

const WRIST = new THREE.Vector3(0, 0, 1);

function putInHands(id, { bones, rest }, held) {
  for (const { side, scene, wrist, sides } of held) {
    const hand = side === "right" ? "handR" : "handL";
    if (wrist && bones[hand]) {
      // the poses start from how it rests, so it stays turned in all of them
      bones[hand].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(WRIST, THREE.MathUtils.degToRad(wrist)));
      rest[hand].quaternion.copy(bones[hand].quaternion);
    }
    for (const { bone, position, turn } of gripsOf(id, bones, side)) {
      const item = scene.children[0].clone(true);
      // a loose piece of that bone, like its armour, but the last of them: see build.js
      item.name = `${bone.name}-9`;
      item.position.set(...position);
      item.quaternion.copy(turn);
      if (sides && side === "left") item.rotateZ(Math.PI);
      item.traverse(node => {
        if (node.isMesh) node.castShadow = node.receiveShadow = true;
      });
      bone.add(item);
    }
  }
}

// Has it at hand for later
export const preloadModel = id => void Promise.allSettled([loadModel(id), loadHeld(id)]);

export async function createModel(id) {
  const [scene, held] = await Promise.all([loadModel(id), loadHeld(id)]);
  const bones = {};
  scene.traverse(node => {
    if (node.name) bones[node.name] = node;
  });
  const { torso, head, armR, armL, armR2, armL2, handR, handL, hips, legR, legL } = bones;
  const joints = { torso, head, armR, armL, armR2, armL2, handR, handL, hips, legR, legL };
  const figure = standUp(scene, Object.fromEntries(Object.entries(joints).filter(([, bone]) => bone)));
  // after it was measured: a staff that reaches the floor should not lift it
  putInHands(id, figure, held);
  // a skeleton's hands are part of its arms, and something built from bricks has neither
  figure.personality = personalityOf(id) ?? (handR || !armR ? "calm" : "rickety");
  // something without arms cannot use what it holds
  figure.weapon = armR ? weaponOf(Object.fromEntries(held.map(({ side, use }) => [side, use]))) : null;
  figure.idle = figure.weapon ? (heldBy(id).idle ?? idleBy(figure.personality)) : "personality";
  if (figure.personality === "flying" && figure.idle === "personality") figure.height += FLYING;
  return figure;
}

// The picture on a stand, for a figure without a model
const STANDEE_HEIGHT = 2.9;
export async function createStandee(image) {
  const stand = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.12, 40), new THREE.MeshStandardMaterial({ color: "#20242d", roughness: 0.5 }));
  base.position.y = 0.06;
  stand.add(base);
  if (image) {
    const texture = await pictures.loadAsync(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    const width = (STANDEE_HEIGHT * texture.image.width) / texture.image.height;
    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(width, STANDEE_HEIGHT),
      new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 })
    );
    card.position.y = STANDEE_HEIGHT / 2 + 0.1;
    stand.add(card);
  }
  return standUp(stand, {});
}

// The model if there is an approved one, else the picture
export async function createFigure(id, image) {
  const entry = (await loadFigureIndex())[id];
  if (entry && !entry.error && !entry.flat) {
    try {
      return await createModel(id);
    } catch (error) {
      console.warn(`The 3D model of ${id} did not load, so its picture is shown`, error);
    }
  }
  return createStandee(image);
}
