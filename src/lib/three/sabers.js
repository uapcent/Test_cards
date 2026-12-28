// Lightsabers: the blade glows in its own colour, and leaves a trail where it swings. Which items are one is in
// shiningItems.js; where the blade is and its colour come from its see-through piece.
import * as THREE from "three";
import { isLightsaber } from "../shiningItems.js";
import { colourOf, dim, forget, lightUp, shines, streak } from "./glow.js";

// ---------- where they are ----------

// their colours are deeper than those of other lights, or blue and light blue would look the same
const DEEP = 0.93;

// How far up and down its hilt a shape goes: the nearest and the furthest corner on that side, or null with none there
function reach({ geometry }, up) {
  const { position } = geometry.attributes;
  let [near, far] = [Infinity, 0];
  for (let corner = 0; corner < position.count; corner++) {
    const y = position.getY(corner) * up;
    if (y <= 0) continue;
    near = Math.min(near, y);
    far = Math.max(far, y);
  }
  return far > 0 ? { near, far } : null;
}

// The blades in its hands: [{ node, mesh, from, to, colour }], one for each end that has one. They go along y, seen from the node.
// inHands is as in figures.js: [{ side, name, node }]
export function sabersOf(inHands) {
  return inHands.flatMap(({ name, node }) => {
    if (!isLightsaber(name)) return [];
    const [blades, hilts] = [[], []];
    node.traverse(each => each.isMesh && (each.material.transparent ? blades : hilts).push(each));
    if (blades.length === 0) return [];
    const [mesh] = blades;
    return [1, -1].flatMap(up => {
      const blade = reach(mesh, up);
      if (!blade) return [];
      // what is inside the hilt does not shine
      const covered = Math.max(0, ...hilts.map(hilt => reach(hilt, up)?.far ?? 0));
      const from = Math.min(Math.max(blade.near, covered), blade.far);
      return from < blade.far ? [{ node: mesh, mesh, from: from * up, to: blade.far * up, colour: colourOf(mesh, DEEP) }] : [];
    });
  });
}

// ---------- the glow ----------

// how far the light reaches from the middle of the blade, which is 0.1 thick
const REACH = 0.62;
// how much of the blade lights up in a second
const STARTS = 3.2;

// ---------- the trail ----------

// for how long it can be seen where the blade was, in seconds
const LASTS = 0.17;
// how many moments it remembers, and how many steps are drawn from one to the next, so that a fast swing is round
const MOMENTS = 14;
const STEPS = 4;
const COLUMNS = (MOMENTS - 1) * STEPS + 1;
// how fast the tip goes when it starts to leave a trail, and when that is at its strongest
const SLOW = 7;
const FAST = 24;

const trailVertex = `
  attribute float strength;
  varying float seen;
  void main() {
    seen = strength;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const trailFragment = `
  uniform vec3 colour;
  varying float seen;
  void main() {
    gl_FragColor = vec4(colour, clamp(seen, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`;

function trailOf({ colour }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COLUMNS * 6), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("strength", new THREE.BufferAttribute(new Float32Array(COLUMNS * 2), 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(Array.from({ length: COLUMNS - 1 }, (_, at) => [0, 1, 2, 2, 1, 3].map(corner => at * 2 + corner)).flat());
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({ ...shines, uniforms: { colour: { value: colour } }, vertexShader: trailVertex, fragmentShader: trailFragment, side: THREE.DoubleSide })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.visible = false;
  return mesh;
}

export const trailStrength = speed => THREE.MathUtils.smoothstep(speed, SLOW, FAST);

const point = new THREE.Vector3();
// a smooth line through b and c, coming from a and going on to d
function between(a, b, c, d, t) {
  for (const axis of ["x", "y", "z"]) {
    const [p, q, r, s] = [a[axis], b[axis], c[axis], d[axis]];
    point[axis] = 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
  }
  return point;
}

function drawTrail(mesh, moments, seconds) {
  mesh.visible = moments.length > 1 && moments.some(({ strength }) => strength > 0);
  if (!mesh.visible) return;
  const { position, strength } = mesh.geometry.attributes;
  const last = moments.length - 1;
  const moment = at => moments[THREE.MathUtils.clamp(at, 0, last)];
  for (let column = 0; column < COLUMNS; column++) {
    // columns nobody needs yet lie on the oldest one
    const at = Math.min(column / STEPS, last);
    const first = Math.min(Math.floor(at), last - 1);
    const t = at - first;
    const [a, b, c, d] = [first - 1, first, first + 1, first + 2].map(moment);
    ["hilt", "tip"].forEach((end, row) => position.setXYZ(column * 2 + row, ...between(a[end], b[end], c[end], d[end], t).toArray()));
    const age = seconds - THREE.MathUtils.lerp(b.when, c.when, t);
    const seen = THREE.MathUtils.lerp(b.strength, c.strength, t) * Math.max(0, 1 - age / LASTS) ** 2.2;
    // fainter towards the hilt, which hardly moves
    strength.setX(column * 2, seen * 0.04);
    strength.setX(column * 2 + 1, seen * 0.55);
  }
  position.needsUpdate = strength.needsUpdate = true;
}

// ---------- on a stage ----------

// Switches the blades of a figure on, once it is in the scene. Until then it has none of this, as with thrusters
export function igniteSabers(figure) {
  if (!figure.sabers?.length) return;
  const colours = new Map(figure.sabers.map(({ mesh, colour }) => [mesh, colour]));
  figure.ignited = {
    level: 0,
    plastic: [...colours].flatMap(([mesh, colour]) => lightUp([mesh], colour)),
    blades: figure.sabers.map(saber => {
      const halo = streak({ colour: saber.colour, from: saber.from, to: saber.from, reach: REACH, white: 0.1 });
      const trail = trailOf(saber);
      saber.node.add(halo);
      // it stays where the blade was, whatever the figure does next
      figure.root.parent.add(trail);
      return { ...saber, halo, trail, moments: [] };
    })
  };
}

// And off again: it leaves the stage, or falls to pieces
export function switchOffSabers(figure) {
  if (!figure.ignited) return;
  for (const { halo, trail } of figure.ignited.blades) {
    trail.geometry.dispose();
    forget(halo);
    forget(trail);
  }
  dim(figure.ignited.plastic);
  figure.ignited = null;
}

// Follows the blades of somebody on a stage, after they were moved
//   actor   as in stage.js
//   still   for who asked for less motion: they glow evenly
export function swingSabers(actor, seconds, delta, still) {
  const { root, ignited } = actor.figure;
  if (!ignited) return;
  ignited.level = still ? 1 : Math.min(1, ignited.level + delta * STARTS);
  const { level, plastic, blades } = ignited;
  const time = seconds + actor.seed * 3;
  const power = still ? 1 : 1 + 0.05 * Math.sin(time * 37) + 0.04 * Math.sin(time * 61);
  root.updateWorldMatrix(true, true);
  for (const { mesh } of plastic) mesh.material.emissiveIntensity = 0.7 * level * power;
  for (const { node, from, to, halo, trail, moments } of blades) {
    const { uniforms } = halo.material;
    // the light runs up the blade
    uniforms.to.value = THREE.MathUtils.lerp(from, to, level);
    uniforms.power.value = power * Math.min(1, level * 4);
    if (still) continue;
    const hilt = new THREE.Vector3(0, THREE.MathUtils.lerp(from, to, 0.15), 0).applyMatrix4(node.matrixWorld);
    const tip = new THREE.Vector3(0, uniforms.to.value, 0).applyMatrix4(node.matrixWorld);
    const [before] = moments;
    const passed = before ? seconds - before.when : 0;
    if (before && passed <= 0) continue;
    // after a pause, as in another tab, there is no way from there to here
    if (passed > LASTS) moments.length = 0;
    // it is held still between two poses (see figureTiming.js), so it did not move, however fast it is going to
    if (moments.length && tip.distanceTo(before.tip) < 1e-6) {
      drawTrail(trail, moments, seconds);
      continue;
    }
    const speed = moments.length && level === 1 ? tip.distanceTo(before.tip) / passed : 0;
    moments.unshift({ hilt, tip, when: seconds, strength: trailStrength(speed) });
    while (moments.length > MOMENTS || seconds - moments.at(-1).when > LASTS) moments.pop();
    drawTrail(trail, moments, seconds);
  }
}
