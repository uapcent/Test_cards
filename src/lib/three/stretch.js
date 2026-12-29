// Figures that stretch. This knows a figure only by its joints, so it works on every model that has them and none is built
// again: the parts move away from each other, and a bendy tube fills the gap, like a hose in hoses.js. Who stretches is in data/stretchy.yaml.
//
// What it adds to a pose. All are x, y, z lists or numbers, so motion.js mixes them, and swings past the end, as with any joint:
//   stretchR, stretchL   [x, y, z]  how far a hand is from where its arm would have it: to the figure's left, up, forward
//   growR, growL         how much larger a hand is; 1 is twice as large
//   neck                 [x, y, z]  the same for the head
//   longR, longL         how much longer a leg is
//   squash               below 0 flat and wide, above 0 tall and thin
// Whoever does not stretch takes no notice of them.
import * as THREE from "three";
import { angles } from "./motion.js";

const ALONG = 56;
const ROUND = 16;
// shorter than this and there is no tube
const LEAST = 0.015;
// how fast the middle of a limb comes after its ends: this is what makes it whip
const PULL = 190;
const DRAG = 15;

// from the joint of a head down to its chin
const CHIN = 0.6;

const vector = () => new THREE.Vector3();
const [spot, along, side, front, facing, before] = Array.from({ length: 6 }, vector);

// One tube. It hangs from `parent` and is drawn again for every pose
function tubeOn(parent, material, name) {
  const geometry = new THREE.BufferGeometry();
  const count = (ALONG + 1) * (ROUND + 1);
  for (const kind of ["position", "normal"]) geometry.setAttribute(kind, new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const faces = [];
  for (let at = 0; at < ALONG; at++) {
    for (let turn = 0; turn < ROUND; turn++) {
      const a = at * (ROUND + 1) + turn;
      const b = a + ROUND + 1;
      faces.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  geometry.setIndex(faces);
  // whoever measures the figure should not count it: it is only there now and then
  geometry.boundingBox = new THREE.Box3();
  const mesh = new THREE.Mesh(geometry, material);
  Object.assign(mesh, { name, castShadow: true, receiveShadow: true, frustumCulled: false, visible: false });
  parent.add(mesh);
  // the two in the middle of the curve, which come after the ends
  return { mesh, points: Array.from({ length: 4 }, vector), wants: [vector(), vector()], speeds: [vector(), vector()], fresh: true };
}

const curveAt = ([a, b, c, d], t, into) => {
  const u = 1 - t;
  return into.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
};
const wayAt = ([a, b, c, d], t, into) => {
  const u = 1 - t;
  into.set(0, 0, 0).addScaledVector(a, -u * u).addScaledVector(b, u * u - 2 * u * t).addScaledVector(c, 2 * u * t - t * t).addScaledVector(d, t * t);
  return into.lengthSq() > 1e-10 ? into.normalize() : into.set(0, 0, 1);
};

// from `start`, which it leaves along `leaves`, to `end`, which it reaches along `comes`
function pullTube(tube, start, leaves, end, comes, delta) {
  const { points, wants, speeds } = tube;
  const far = start.distanceTo(end);
  wants[0].copy(start).addScaledVector(leaves, far * 0.36);
  wants[1].copy(end).addScaledVector(comes, -far * 0.36);
  points[0].copy(start);
  points[3].copy(end);
  const steps = Math.max(1, Math.ceil(delta / 0.008));
  for (const inner of [0, 1]) {
    const point = points[inner + 1];
    if (tube.fresh || !delta) {
      point.copy(wants[inner]);
      speeds[inner].set(0, 0, 0);
      continue;
    }
    for (let step = 0; step < steps; step++) {
      const passed = delta / steps;
      speeds[inner].addScaledVector(spot.subVectors(wants[inner], point), PULL * passed).multiplyScalar(Math.exp(-DRAG * passed));
      point.addScaledVector(speeds[inner], passed);
    }
    // never further behind than half of the whole
    spot.subVectors(point, wants[inner]).clampLength(0, far * 0.5);
    point.copy(wants[inner]).add(spot);
  }
  tube.fresh = false;
  return far;
}

// the longer it is, the thinner, as if there was only so much of it. Both ends keep the size of what they are fixed to
function drawTube({ mesh, points }, far, [wideA, deepA], [wideB, deepB]) {
  const { position, normal } = mesh.geometry.attributes;
  const thin = THREE.MathUtils.clamp((1 + far) ** -0.34, 0.5, 1);
  side.set(1, 0, 0);
  for (let at = 0; at <= ALONG; at++) {
    const t = at / ALONG;
    wayAt(points, t, along);
    if (at === 0 && Math.abs(along.x) > 0.9) side.set(0, 1, 0);
    side.addScaledVector(along, -side.dot(along)).normalize();
    front.crossVectors(along, side);
    curveAt(points, t, before);
    const edge = Math.min(1, (Math.min(t, 1 - t) * Math.max(far, 0.4)) / 0.4);
    const size = 1 + (thin - 1) * edge * edge * (3 - 2 * edge);
    const [wide, deep] = [(wideA + (wideB - wideA) * t ** 3) * size, (deepA + (deepB - deepA) * t ** 3) * size];
    for (let turn = 0; turn <= ROUND; turn++) {
      const angle = (turn / ROUND) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const corner = at * (ROUND + 1) + turn;
      facing.set(0, 0, 0).addScaledVector(side, c / wide).addScaledVector(front, s / deep).normalize();
      normal.setXYZ(corner, facing.x, facing.y, facing.z);
      spot.copy(before).addScaledVector(side, c * wide).addScaledVector(front, s * deep);
      position.setXYZ(corner, spot.x, spot.y, spot.z);
    }
  }
  position.needsUpdate = normal.needsUpdate = true;
}

// ---------- what colour it is ----------

const NEAREST = 60;
const tint = new THREE.Color();
// The colour a bone has near a place, as most of the corners there have it. A printed side does not count, unless there is nothing else
function colourNear(bone, bones, place) {
  const [plain, printed] = [[], []];
  const walk = (node, seen) => {
    if (node.isMesh) {
      const { position, color } = node.geometry.attributes;
      const into = node.material.map ? printed : plain;
      for (let at = 0; at < position.count; at++) {
        if (color) tint.fromBufferAttribute(color, at).multiply(node.material.color);
        else tint.copy(node.material.color);
        into.push({ far: spot.fromBufferAttribute(position, at).applyMatrix4(seen).distanceTo(place), colour: tint.getHex() });
      }
    }
    for (const child of node.children) {
      // not the next joint, nor what is loose on this one
      if (Object.values(bones).includes(child) || child.name.startsWith(`${bone.name}-`)) continue;
      child.updateMatrix();
      walk(child, seen.clone().multiply(child.matrix));
    }
  };
  walk(bone, new THREE.Matrix4());
  const corners = (plain.length ? plain : printed).sort((a, b) => a.far - b.far).slice(0, NEAREST);
  const many = new Map();
  for (const { colour } of corners) many.set(colour, (many.get(colour) ?? 0) + 1);
  return [...many].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0xffffff;
}
const plastic = color => new THREE.MeshStandardMaterial({ color, roughness: 0.35, side: THREE.DoubleSide });

// Makes a figure stretchy. Its arms are of its suit, or of its skin
//   attack   its moves, by their names in poses.js
//   arms     "suit" or "skin"
export function makeStretchy(figure, { attack, arms = "suit", thick = 1 } = {}) {
  const { bones } = figure;
  const { torso, hips, head } = bones;
  if (!torso) return;
  const armOf = (which, name) => {
    const [arm, hand] = [bones[`arm${which}`], bones[`hand${which}`]];
    // a hand without a shape is only a place
    if (!arm || !hand) return null;
    return tubeOn(torso, plastic(arms === "skin" ? colourNear(hand, bones, new THREE.Vector3()) : colourNear(arm, bones, new THREE.Vector3())), name);
  };
  const legOf = (which, name) => {
    const leg = bones[`leg${which}`];
    return hips && leg ? tubeOn(hips, plastic(colourNear(leg, bones, new THREE.Vector3(which === "R" ? -0.265 : 0.265, 0, 0))), name) : null;
  };
  figure.stretchy = {
    attack,
    thick,
    armR: armOf("R", "tube-armR"),
    armL: armOf("L", "tube-armL"),
    neck: head ? tubeOn(torso, plastic(colourNear(head, bones, new THREE.Vector3(0, -CHIN, 0))), "tube-neck") : null,
    legR: legOf("R", "tube-legR"),
    legL: legOf("L", "tube-legL")
  };
}

// The tubes are its own, so they go with it, and it has its own size again. It does not stretch any more
export function forgetStretch(figure) {
  if (!figure.stretchy) return;
  for (const tube of Object.values(figure.stretchy)) {
    if (!tube?.mesh) continue;
    tube.mesh.removeFromParent();
    tube.mesh.geometry.dispose();
    tube.mesh.material.dispose();
  }
  figure.stretchy = null;
  figure.body.scale.setScalar(1);
}

// It leaves the stage, but may come back: only what is on the graphics card goes, and that is sent there again
export const putAwayStretch = ({ stretchy }) => Object.values(stretchy ?? {}).forEach(tube => tube?.mesh?.geometry.dispose());

// ---------- in a pose ----------

const matrix = new THREE.Matrix4();
const upright = new THREE.Quaternion();
const turn = new THREE.Quaternion();
const heading = new THREE.Quaternion();
const [start, leaves, end, comes, away] = Array.from({ length: 5 }, vector);

const show = (tube, far) => {
  tube.mesh.visible = far > LEAST;
  if (!tube.mesh.visible) tube.fresh = true;
  return tube.mesh.visible;
};

// from the middle of a hand to where its stem goes into the arm
const STEM = 0.17;
function stretchArm({ bones, stretchy }, which, far, grown, delta) {
  const [arm, hand, tube] = [bones[`arm${which}`], bones[`hand${which}`], stretchy[`arm${which}`]];
  if (!tube) return;
  hand.scale.setScalar(Math.max(0.2, 1 + grown));
  if (!show(tube, Math.hypot(...far))) return;
  arm.updateMatrix();
  // the way a hand points is its own z, and it is fixed a little behind its middle
  leaves.set(0, 0, 1).applyQuaternion(hand.quaternion);
  start.copy(hand.position).addScaledVector(leaves, -STEM).applyMatrix4(arm.matrix);
  leaves.applyQuaternion(arm.quaternion);
  // the waist turns the shoulder, but not where the hand goes
  away.set(...far).applyQuaternion(upright.copy(bones.torso.quaternion).invert());
  end.copy(start).add(away);
  const reach = away.length();
  // it arrives half the way it left, and half the way it went
  comes.copy(away).normalize().multiplyScalar(1.6).add(leaves).normalize();
  const long = pullTube(tube, start, leaves, end, comes, delta);
  // the hand goes along with the end as it really is
  wayAt(tube.points, 1, comes);
  heading.setFromUnitVectors(leaves, comes);
  turn.identity().slerp(heading, Math.min(1, reach / 0.6));
  const size = hand.scale.x;
  const inverse = matrix.copy(arm.matrix).invert();
  hand.quaternion.premultiply(upright.copy(arm.quaternion)).premultiply(turn).premultiply(upright.copy(arm.quaternion).invert());
  hand.position.copy(end).addScaledVector(comes, STEM * size).applyMatrix4(inverse);
  const wrist = 0.125 * stretchy.thick;
  drawTube(tube, long, [wrist, wrist], [wrist * (1 + (size - 1) * 0.55), wrist * (1 + (size - 1) * 0.55)]);
}

function stretchNeck({ bones, stretchy }, far, delta) {
  const { head, torso } = bones;
  const tube = stretchy.neck;
  if (!tube || !show(tube, Math.hypot(...far))) return;
  away.set(...far).applyQuaternion(upright.copy(torso.quaternion).invert());
  head.position.add(away);
  start.set(0, -0.04, 0);
  leaves.set(0, 1, 0);
  comes.set(0, 1, 0).applyQuaternion(head.quaternion);
  end.copy(head.position).addScaledVector(comes, -CHIN + 0.06);
  drawTube(tube, pullTube(tube, start, leaves, end, comes, delta), [0.21, 0.21], [0.21, 0.21]);
}

// Returns how much higher the hips are for it
function stretchLeg({ bones, stretchy }, which, far, delta) {
  const [leg, tube] = [bones[`leg${which}`], stretchy[`leg${which}`]];
  if (!tube) return 0;
  const long = Math.max(0, far);
  if (!show(tube, long)) return 0;
  leaves.set(0, -1, 0).applyQuaternion(leg.quaternion);
  spot.set(which === "R" ? -0.265 : 0.265, 0, 0.02).applyQuaternion(leg.quaternion);
  start.copy(leg.position).add(spot);
  leg.position.addScaledVector(leaves, long);
  end.copy(leg.position).add(spot);
  drawTube(tube, pullTube(tube, start, leaves, end, leaves, delta), [0.19, 0.19], [0.19, 0.19]);
  return long * -leaves.y;
}

// At the end of applyPose. `delta` is the seconds since the last time; 0 for a picture that stands still
export function stretch(figure, pose, delta) {
  if (!figure.stretchy) return;
  const { body } = figure;
  for (const which of ["R", "L"]) stretchArm(figure, which, angles(pose[`stretch${which}`]), angles(pose[`grow${which}`])[0], delta);
  stretchNeck(figure, angles(pose.neck), delta);
  // it stands on the longer one
  body.position.y += Math.max(...["R", "L"].map(which => stretchLeg(figure, which, angles(pose[`long${which}`])[0], delta)));
  // as much of it as before, only elsewhere
  const tall = Math.max(0.14, 1 + angles(pose.squash)[0]);
  const wide = Math.min(1.9, tall ** -0.5);
  body.scale.set(wide, tall, wide);
}
