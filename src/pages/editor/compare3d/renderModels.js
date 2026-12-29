// Draws a model before and after a change the same way, and finds where the two pictures differ.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export const WIDTH = 240;
export const HEIGHT = 320;
// how far the figure is turned, in radians
export const VIEWS = { Front: 0, Side: -0.8, Back: Math.PI - 0.5 };
// how far apart two colours have to be to count: less is the edge of something
const DIFFERENT = 24;

export async function fetchScene(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? `HTTP ${response.status}`);
  return (await new GLTFLoader().parseAsync(await response.arrayBuffer(), "")).scene;
}

let stage = null;
function theStage() {
  if (stage) return stage;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(WIDTH, HEIGHT, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#50586a", 2));
  const sun = new THREE.DirectionalLight("#ffffff", 1.6);
  sun.position.set(2, 4, 5);
  scene.add(sun);
  const camera = new THREE.OrthographicCamera();
  stage = { renderer, scene, camera };
  return stage;
}

// One picture per view of each of the two, framed alike, so that a part that moved is seen to have moved.
// Either may be null. Gives [{ view, before, after, difference, share }]: pictures as data URLs, and
// how much of the figure is another, from 0 to 1
export function compare(before, after) {
  const { renderer, scene, camera } = theStage();
  const models = [before, after].map(model => {
    if (!model) return null;
    const turn = new THREE.Group();
    turn.add(model);
    return turn;
  });
  return Object.entries(VIEWS).map(([view, angle]) => {
    const box = new THREE.Box3();
    for (const model of models.filter(Boolean)) {
      model.rotation.y = angle;
      box.union(new THREE.Box3().setFromObject(model));
    }
    const middle = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const half = Math.max(size.y / 2, (size.x / 2) * (HEIGHT / WIDTH)) * 1.05;
    Object.assign(camera, { left: (-half * WIDTH) / HEIGHT, right: (half * WIDTH) / HEIGHT, top: half, bottom: -half, near: 0.1, far: 200 });
    camera.position.set(middle.x, middle.y, middle.z + 50);
    camera.updateProjectionMatrix();

    const [was, is] = models.map(model => {
      const canvas = document.createElement("canvas");
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (model) {
        scene.add(model);
        renderer.render(scene, camera);
        scene.remove(model);
        context.drawImage(renderer.domElement, 0, 0);
      }
      return canvas;
    });
    const { canvas, share } = difference(was, is);
    return { view, before: was.toDataURL(), after: is.toDataURL(), difference: canvas.toDataURL(), share };
  });
}

// The new picture faded, with what differs in magenta
function difference(was, is) {
  const [a, b] = [was, is].map(canvas => canvas.getContext("2d").getImageData(0, 0, WIDTH, HEIGHT).data);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  const out = context.createImageData(WIDTH, HEIGHT);
  let covered = 0;
  let changed = 0;
  for (let at = 0; at < a.length; at += 4) {
    if (!a[at + 3] && !b[at + 3]) continue;
    covered++;
    const differs = [0, 1, 2, 3].some(channel => Math.abs(a[at + channel] - b[at + channel]) > DIFFERENT);
    if (differs) changed++;
    out.data.set(differs ? [255, 0, 200, 255] : [b[at], b[at + 1], b[at + 2], b[at + 3] * 0.25], at);
  }
  context.putImageData(out, 0, 0);
  return { canvas, share: covered ? changed / covered : 0 };
}

export const forget = model =>
  model?.traverse(({ geometry, material }) => {
    geometry?.dispose();
    material?.map?.dispose();
    material?.dispose();
  });
