// The 3D figures, made by `npm run figures-3d`. See docs/figures-3d.md.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { facesOf } from "../../data/faces.js";
import { heldBy } from "../../data/heldItems.js";
import { personalityOf } from "../../data/personality.js";
import { shotOf } from "../../data/shots.js";
import { stretchyOf } from "../../data/stretchy.js";
import { loadFigureIndex, loadItemIndex } from "../figureIndex.js";
import { faceFront, freeSkull, maskOf } from "./faces.js";
import { gripsOf } from "./grips.js";
import { connectHoses } from "./hoses.js";
import { jetsOf, palmsOf } from "./jets.js";
import { measureJoints } from "./joints.js";
import { FLYING, hovers, TALLER } from "./personalities.js";
import { applyPose } from "./poses.js";
import { propellersOf } from "./propellers.js";
import { sabersOf } from "./sabers.js";
import { gunsOf } from "./shots.js";
import { makeStretchy } from "./stretch.js";
import { throwablesOf } from "./throws.js";
import { visorsOf } from "./visors.js";
import { idleBy, idleOf, weaponOf } from "./weapons.js";

const FOLDER = `${import.meta.env.BASE_URL}figures_3d/`;
const loader = new GLTFLoader();
const pictures = new THREE.TextureLoader();
const models = new Map();

// Every figure stands on y = 0 with its face to +z. A figure is
//   { root, body, bones, rest, joints, height, personality, weapon, idle, hoses, skull, mask, faces, visors, propellers, jets, palms, sabers, guns, throwables, stretchy }
// where root is where it stands, body is what the poses move as a whole, from its feet, and
// bones are its joints by name. A flat one has no bones. What else is known of its joints is in joints.js. The weapon is as in weapons.js,
// and idle says whether it stands with that ("weapon") or in its own way ("personality").
// Only a head with two faces has a skull that turns, or a mask if it is built from bricks, and `faces` says which one is where (see faces.js).
// Its visors are the pieces on its head that open (see visors.js), and its propellers what goes round (see propellers.js).
// The jets are the thrusters under its feet, and the palms the repulsors in its hands (see jets.js);
// the sabers are the blades of its lightsabers (see sabers.js), and the guns
// what shoots (see shots.js). Only who stretches is `stretchy` (see stretch.js).
// The height is as it stands or, if it flies or stretches, as far up as it gets.
// Its lowest point is on the floor, unless `floor` says how high in the model that is.
function standUp(model, bones, floor = null) {
  const box = new THREE.Box3().setFromObject(model);
  if (floor !== null) box.min.y = floor;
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

// The models are compressed by the build (scripts/lib/models.js). Some servers undo that on the way, and
// `npm run dev` sends most as they are, so the first two bytes decide.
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

// A copy of a model by its path in figures_3d/ without the ending, as it is in the file
export async function loadModel(id) {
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
//   around   if the canvas is larger than the shape says: how many times half its width there is to the
//            nearer side. Someone too wide for that stands further away
const HALF_VIEW = Math.tan(THREE.MathUtils.degToRad(16));
const FILLS = 0.8;
const FEET = 0.13;
// how far to the side the camera goes back for, and how far if there is room around it
const REACH = 1.9;
const WIDEST = 2.75;
export function frameFor(figure, shape, around = null) {
  // as it is going to stand, or a weapon held up would reach out of the picture
  applyPose(figure, idleOf(figure)(0, 0));
  const box = new THREE.Box3().setFromObject(figure.root);
  // wide wings may reach out of the picture, or the one who wears them would be tiny
  const sideways = Math.max(-box.min.x, box.max.x) * 1.05;
  const reach = Math.max(
    Math.min(REACH, Math.max(sideways, -box.min.z * 1.05, box.max.z * 1.05)),
    around ? Math.min(WIDEST, sideways / around) : 0
  );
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

// The things in two hands: [{ side, name, use, scene, wrist }]. One that is not there or does not load is left out,
// and the figure stands there without it. One with sides is turned over in the left hand.
//   onLost(side)   may throw instead
async function loadHeld({ right, left }, onLost = () => null) {
  const items = await loadItemIndex();
  const hands = Object.entries({ right, left }).filter(([, name]) => name);
  const models = await Promise.all(
    hands.map(async ([side, name]) => {
      if (!items[name] || items[name].error) return onLost(side);
      const scene = await loadModel(`items/${name}`).catch(() => onLost(side));
      return scene && { side, name, use: items[name].use, scene, wrist: items[name].wrist ?? 0, sides: items[name].sides };
    })
  );
  return models.filter(Boolean);
}

const WRIST = new THREE.Vector3(0, 0, 1);

function putInHands(id, { bones, rest }, held) {
  const inHands = [];
  for (const { side, name, use, scene, wrist, sides } of held) {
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
      inHands.push({ side, name, use, scene, node: item });
    }
  }
  return inHands;
}

// Has it at hand for later
export const preloadModel = id => void Promise.allSettled([loadModel(id), loadHeld(heldBy(id))]);

const JOINTS = ["torso", "head", "armR", "armL", "armR2", "armL2", "handR", "handL", "handR2", "handL2", "hips", "legR", "legL"];

function bonesOf(scene) {
  const named = {};
  scene.traverse(node => {
    if (node.name) named[node.name] = node;
  });
  return Object.fromEntries(JOINTS.filter(name => named[name]).map(name => [name, named[name]]));
}

const STRETCHES_UP = 0.9;

// A figure from a model that is whole, with what it holds
//   id            the figure its arms are from
//   personality   how it stands with empty hands, if somebody said
//   idle          whether it stands with its weapon, if somebody said
//   floor         as in standUp
//   faces         { front, fight }, if its head has two
//   stretches     how it stretches, if it does: { attack, arms }
function bringToLife(scene, held, { id, personality, idle, floor, faces, stretches }) {
  const { head } = bonesOf(scene);
  const skull = faces && head && freeSkull(head);
  const figure = Object.assign(standUp(scene, bonesOf(scene), floor), { skull, mask: faces && maskOf(scene), faces });
  faceFront(figure);
  figure.joints = measureJoints(figure);
  figure.visors = visorsOf(figure.bones.head);
  figure.propellers = propellersOf(scene);
  const { armR, handR } = figure.bones;
  // after it was measured: a staff that reaches the floor should not lift it
  const inHands = putInHands(id, figure, held);
  figure.hoses = connectHoses(figure.bones.torso, inHands);
  figure.jets = jetsOf(figure.bones);
  figure.palms = palmsOf(inHands);
  figure.sabers = sabersOf(inHands);
  figure.guns = gunsOf(inHands, item => shotOf(id, item));
  figure.throwables = throwablesOf(inHands);
  if (stretches && handR) makeStretchy(figure, stretches);
  // a skeleton's hands are part of its arms, and something built from bricks has neither
  figure.personality = personality ?? (figure.stretchy ? "elastic" : handR || !armR ? "calm" : "rickety");
  // something without arms cannot use what it holds
  figure.weapon = armR ? weaponOf(Object.fromEntries(held.map(({ side, use }) => [side, use])), !!figure.bones.handR2) : null;
  figure.idle = figure.weapon ? (idle ?? idleBy(figure.personality)) : "personality";
  if (hovers(figure.personality) && figure.idle === "personality") figure.height += FLYING;
  if (figure.personality === "rubber" && figure.idle === "personality") figure.height += TALLER;
  // its neck and its arms go up now and then
  if (figure.stretchy && figure.personality === "elastic" && figure.idle === "personality") figure.height += STRETCHES_UP;
  return figure;
}

// The faces of a figure whose head has two, or null
const twoFaces = async id => ((await loadFigureIndex())[id]?.faces === 2 ? facesOf(id) : null);

export async function createModel(id) {
  const [scene, held, faces] = await Promise.all([loadModel(id), loadHeld(heldBy(id)), twoFaces(id)]);
  return bringToLife(scene, held, { id, personality: personalityOf(id), idle: heldBy(id).idle, faces, stretches: stretchyOf(id) });
}

// ---------- put together from several ----------

const isLoose = bone => node => node.name.startsWith(`${bone}-`);
// where the soles of ordinary legs are in a model. What goes on the torso and reaches lower than that,
// like Dr. Octopus's arms, carries whoever wears it
const SOLES = -1.85;

const lowestOf = (scene, nodes) => {
  scene.updateMatrixWorld(true);
  return nodes.reduce((low, node) => Math.min(low, new THREE.Box3().setFromObject(node).min.y), Infinity);
};

// How far the head of a figure is above where it would be, for what lies around its neck. It is part of the shape of its
// head and of its hat. LDraw's units are 40 to one of ours
const raisedBy = async id => ((id && (await loadFigureIndex())[id]?.raised) || 0) / 40;

// A figure of the parts of others, { head, torso, legs, headgear, back, right, left }: the ID of a figure that has
// each part, or nothing, and what goes in the hands (see src/pages/creator/recipe.js). The joints of all of them are in
// the same places, so the pieces only change figure. `face` is the one in front of a head with two, 1 or 2, if somebody
// said. If something does not load, the error says its `slot`.
export async function createMixed({ head, torso, legs, headgear, back, right, left, face }) {
  const owners = Object.entries({ torso, head, legs, headgear, back }).filter(([, id]) => id);
  const lost = slot => {
    throw Object.assign(new Error(`The ${slot} did not load`), { slot });
  };
  // each its own copy, so that taking a piece from one leaves the others whole
  const [held, ...models] = await Promise.all([loadHeld({ right, left }, lost), ...owners.map(([slot, id]) => loadModel(id).catch(() => lost(slot)))]);
  const from = Object.fromEntries(owners.map(([slot], at) => [slot, bonesOf(models[at])]));
  const take = (slot, bone) => from[slot]?.[bone].children.filter(isLoose(bone)) ?? [];

  const scene = models[0];
  const body = from.torso.torso;
  body.remove(from.torso.head, from.torso.hips, ...take("torso", "torso"));
  const itsHead = from.head.head;
  itsHead.remove(...take("head", "head"));
  const hat = take("headgear", "head");
  if (hat.length > 0) itsHead.add(...hat);
  // the head goes as far up as what is around this neck needs, and the hat stays on it
  const [headRaised, hatRaised, needed] = await Promise.all([head, headgear, back].map(raisedBy));
  itsHead.position.y += needed - headRaised;
  for (const piece of hat) piece.position.y += headRaised - hatRaised;
  const onTorso = take("back", "torso");
  body.add(itsHead, from.legs.hips, ...onTorso);

  // the feet are on the floor, however far down a cape reaches
  const feet = lowestOf(scene, [from.legs.hips]);
  const faces = await twoFaces(head);
  const under = lowestOf(scene, onTorso);
  return bringToLife(scene, held, { id: torso, personality: personalityOf(head), stretches: stretchyOf(head), floor: under < SOLES ? Math.min(feet, under) : feet, faces: faces && face ? { ...faces, front: face } : faces });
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
