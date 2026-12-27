// The thrusters of figures like Iron Man: a flame and a glow under each foot, and a flash in the palm when they
// attack with a repulsor. Nobody is named for it. A see-through piece against a sole is a thruster, and so is a narrow
// upright one behind the back, and what burns has the colour of that piece.
import * as THREE from "three";
import { isRepulsor } from "../shiningItems.js";
import { colourOf, dim, forget, glow, lightUp, paler, shines, spot } from "./glow.js";

// ---------- where they are ----------

// a leg ends this far below its joint
const SOLE = -0.6;
const TOUCHES = 0.05;
const LEGS = ["legR", "legL"];

// The see-through shapes that belong to a bone and not to the next one: [{ mesh, box }], seen from the bone
function seeThrough(bones, name) {
  const bone = bones[name];
  if (!bone) return [];
  const others = new Set(Object.values(bones).filter(each => each !== bone));
  const found = [];
  const walk = (node, matrix) => {
    if (node.isMesh && node.material.transparent) {
      node.geometry.computeBoundingBox();
      found.push({ mesh: node, box: node.geometry.boundingBox.clone().applyMatrix4(matrix) });
    }
    for (const child of node.children) {
      if (others.has(child)) continue;
      child.updateMatrix();
      walk(child, matrix.clone().multiply(child.matrix));
    }
  };
  walk(bone, new THREE.Matrix4());
  return found;
}

// one under another, from the sole down
function underFoot(shapes) {
  const column = [];
  let end = SOLE;
  for (const shape of [...shapes].sort((a, b) => b.box.max.y - a.box.max.y)) {
    if (Math.abs(shape.box.max.y - end) > TOUCHES) continue;
    column.push(shape);
    end = shape.box.min.y;
  }
  return column;
}

function isNozzle({ box }) {
  const size = box.getSize(new THREE.Vector3());
  const besides = Math.abs(box.min.x + box.max.x) / 2;
  return box.max.z < -0.5 && besides < 0.3 && size.x < 0.6 && size.z < 0.6 && size.y > Math.max(size.x, size.z);
}

function jetFrom(bone, shapes) {
  const { box } = shapes.at(-1);
  const at = box.getCenter(new THREE.Vector3());
  at.y = box.min.y;
  return { bone, at, wide: (box.max.x - box.min.x) / 2, colour: colourOf(shapes[0].mesh), meshes: shapes.map(({ mesh }) => mesh) };
}

// The thrusters of a figure: [{ bone, at, wide, colour, meshes }], where `at` is where the flame leaves it, seen from its bone
export function jetsOf(bones) {
  const feet = LEGS.map(name => [name, underFoot(seeThrough(bones, name))]).filter(([, shapes]) => shapes.length > 0);
  const back = seeThrough(bones, "torso").filter(isNozzle);
  return [...feet.map(([name, shapes]) => jetFrom(bones[name], shapes)), ...back.map(shape => jetFrom(bones.torso, [shape]))];
}

// The repulsors in its hands: [{ side, node, at, colour }], from [{ side, name, node }]
export function palmsOf(inHands) {
  return inHands.flatMap(({ side, name, node }) => {
    if (!isRepulsor(name)) return [];
    let shape = null;
    node.traverse(each => (shape ??= each.isMesh ? each : null));
    if (!shape) return [];
    shape.geometry.computeBoundingBox();
    return [{ side, node: shape, at: shape.geometry.boundingBox.getCenter(new THREE.Vector3()), colour: colourOf(shape) }];
  });
}

// ---------- how they burn ----------

// it starts a little inside the thruster
const INSIDE = 0.12;
// how long a flame is with nothing in its way
const LONG = 1;
// below this there is no room for one, and the thruster only glows
const ROOM = 0.1;
// from how high it still lights the floor
const LIGHTS = 1.7;
// how much of the way it comes up in a second
const STARTS = 2.2;

// The flash of a repulsor during a move, in seconds: it charges, goes off as the arm is out, and dies away
const GOES_OFF = 0.3;
const DIES = 0.4;
export function flashAt(elapsed) {
  if (elapsed === null || elapsed < 0) return 0;
  if (elapsed < GOES_OFF) return 0.4 * (elapsed / GOES_OFF) ** 2;
  return Math.max(0, 1 - (elapsed - GOES_OFF) / DIES) ** 2;
}

// How long a flame can be, from where it leaves and the way it goes. The floor is at 0
export function roomFor(height, down) {
  if (down >= -0.05) return LONG;
  return THREE.MathUtils.clamp(height / -down, 0, LONG);
}

// Open at both ends, from 0 to 1 below where it hangs
const tube = new THREE.CylinderGeometry(1, 1, 1, 24, 14, true).translate(0, -0.5, 0);
const disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

const flameVertex = `
  uniform float time;
  varying float far;
  varying vec3 facing;
  varying vec3 toEye;
  void main() {
    far = -position.y;
    float shake = sin(far * 9.0 - time * 31.0) * 0.6 + sin(far * 17.0 - time * 47.0 + position.x * 2.0) * 0.4;
    vec3 place = position;
    place.xz *= pow(1.0 - far * far, 0.9) * (1.0 - 0.25 * far) * (1.0 + 0.16 * shake * far) + 0.02;
    place.x += sin(time * 23.0 + far * 5.0) * 0.12 * far * far;
    vec4 seen = modelViewMatrix * vec4(place, 1.0);
    facing = normalMatrix * normal;
    toEye = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;
// its edges are thin, so it has none that can be seen
const flameFragment = `
  uniform vec3 colour;
  uniform float strength;
  uniform float time;
  varying float far;
  varying vec3 facing;
  varying vec3 toEye;
  void main() {
    float deep = pow(abs(dot(normalize(facing), normalize(toEye))), 1.3);
    float bands = 0.88 + 0.12 * sin(far * 21.0 - time * 38.0);
    gl_FragColor = vec4(colour, clamp(deep * pow(1.0 - far, 0.8) * bands * strength, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`;

function flame(colour, strength) {
  const uniforms = { colour: { value: colour }, strength: { value: strength }, time: { value: 0 } };
  const mesh = new THREE.Mesh(tube, new THREE.ShaderMaterial({ ...shines, uniforms, vertexShader: flameVertex, fragmentShader: flameFragment }));
  mesh.renderOrder = 2;
  return mesh;
}

// Lights the thrusters of a figure that comes on a stage. Until then it has none of this, so that it is measured, and
// built out of its pieces, without
export function lightJets(figure) {
  if (!figure.jets?.length && !figure.palms?.length) return;
  const jets = figure.jets.map(({ bone, at, wide, colour, meshes }) => {
    const nozzle = new THREE.Group();
    nozzle.position.copy(at);
    const flames = [flame(colour, 1.15), flame(paler(colour, 0.7), 1.5)];
    const halo = glow(colour);
    for (const mesh of flames) mesh.position.y = INSIDE;
    nozzle.add(...flames, halo);
    bone.add(nozzle);
    const pool = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ ...shines, map: spot, color: colour, opacity: 0 }));
    pool.renderOrder = 1;
    figure.root.add(pool);
    // the piece itself shines too
    return { nozzle, flames, halo, pool, plastic: lightUp(meshes, colour), wide };
  });
  const palms = figure.palms.map(({ side, node, at, colour }) => {
    const halo = glow(colour);
    const core = glow(paler(colour, 0.8));
    halo.position.copy(at);
    core.position.copy(at);
    node.add(halo, core);
    return { side, halo, core };
  });
  figure.lit = { jets, palms, level: 0 };
}

// And puts them out again: it leaves the stage, or falls to pieces
export function douseJets(figure) {
  if (!figure.lit) return;
  const { jets, palms } = figure.lit;
  for (const { halo, core } of palms) [halo, core].forEach(forget);
  for (const { nozzle, flames, halo, pool, plastic } of jets) {
    [...flames, halo, pool].forEach(forget);
    nozzle.removeFromParent();
    dim(plastic);
  }
  figure.lit = null;
}

const place = new THREE.Vector3();
const down = new THREE.Vector3();

// Makes the thrusters of somebody on a stage burn a little further, after they were moved
//   actor   as in stage.js
//   still   for who asked for less motion: they burn, without flickering
export function burnJets(actor, seconds, delta, still) {
  const { root, lit, weapon } = actor.figure;
  if (!lit) return;
  lit.level = still ? 1 : Math.min(1, lit.level + delta * STARTS);
  const time = still ? 0 : seconds + actor.seed * 3;
  root.updateWorldMatrix(true, true);
  lit.jets.forEach(({ nozzle, flames, halo, pool, plastic, wide }, index) => {
    const flicker = still ? 1 : 1 + 0.07 * Math.sin(time * 27 + index * 2) + 0.05 * Math.sin(time * 41 + index);
    const power = lit.level * flicker;
    place.setFromMatrixPosition(nozzle.matrixWorld);
    down.setFromMatrixColumn(nozzle.matrixWorld, 1).normalize().negate();
    const long = roomFor(place.y, down.y);
    flames.forEach((mesh, inner) => {
      mesh.visible = long > ROOM;
      mesh.scale.set(wide * (inner ? 0.5 : 0.95), Math.max((long + INSIDE) * power * (inner ? 0.7 : 1), 0.01), wide * (inner ? 0.5 : 0.95));
      mesh.material.uniforms.time.value = time + index * 1.7;
    });
    halo.scale.setScalar(wide * 4.4 * flicker);
    halo.material.opacity = 0.55 * power;
    // where the flame points at on the floor
    const near = down.y < -0.05 ? THREE.MathUtils.clamp(1 - place.y / -down.y / LIGHTS, 0, 1) : 0;
    pool.visible = near > 0;
    if (near > 0) {
      place.addScaledVector(down, place.y / -down.y);
      root.worldToLocal(place);
      pool.position.set(place.x, 0.02, place.z);
      pool.scale.setScalar(wide * (9 - 2.5 * near));
      pool.material.opacity = 0.95 * near * power;
    }
    for (const { mesh } of plastic) mesh.material.emissiveIntensity = 0.55 * power;
  });
  const flash = flashAt(actor.move === "cast" ? seconds - actor.began : null);
  for (const { side, halo, core } of lit.palms) {
    const fires = weapon?.style === "magic" && (weapon.hand === "both" || weapon.hand === side) ? flash : 0;
    halo.scale.setScalar(0.8 + fires * 2.6);
    halo.material.opacity = Math.min(1, (0.3 + fires) * lit.level);
    core.scale.setScalar(0.3 + fires * 1.3);
    core.material.opacity = Math.min(1, (0.15 + fires) * lit.level);
  }
}
