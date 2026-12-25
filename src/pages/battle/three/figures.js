// The 3D figures, on this computer only: made by `npm run figures-3d` into figures-3d/,
// which git ignores and no build contains. See docs/figures-3d.md.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const FOLDER = `${import.meta.env.BASE_URL}figures-3d/`;
const loader = new GLTFLoader();
const pictures = new THREE.TextureLoader();
const models = new Map();
let index = null;

// What the last build says of each figure: { njo0009: { rig, flat, notes, ... } }. Empty if
// nothing has been built; the dev server then answers with the page itself instead of a file.
export function loadFigureIndex() {
  index ??= fetch(`${FOLDER}index.json`, { cache: "no-store" })
    .then(response => (response.headers.get("content-type")?.includes("json") ? response.json() : {}))
    .catch(() => ({}));
  return index;
}

// Every figure stands on y = 0 with its face to +z. A figure is
//   { root, body, bones, rest, height }
// where root is where it stands, body is what the poses move as a whole, from its feet, and
// bones are its joints by name. A flat one has no bones.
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

async function loadModel(id) {
  if (!models.has(id)) {
    const loading = loader.loadAsync(`${FOLDER}models/${id}.glb`).then(({ scene }) => scene);
    models.set(id, loading);
    // a failed one may be there next time
    loading.catch(() => models.delete(id));
  }
  return (await models.get(id)).clone(true);
}

export async function createModel(id) {
  const scene = await loadModel(id);
  const bones = {};
  scene.traverse(node => {
    if (node.name) bones[node.name] = node;
  });
  const { torso, head, armR, armL, armR2, armL2, handR, handL, hips, legR, legL } = bones;
  const joints = { torso, head, armR, armL, armR2, armL2, handR, handL, hips, legR, legL };
  return standUp(scene, Object.fromEntries(Object.entries(joints).filter(([, bone]) => bone)));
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
