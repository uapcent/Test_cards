// What the joints of a minifigure can do, so that no pose has to know. A real one only turns: its head about its neck, its
// arms at the shoulders, its legs at the hips. Here it may cheat, as long as nobody sees it come apart: it bends at the
// waist, its arms go sideways and slide out of the shoulders, and its legs spread.
//
// The neck never cheats. A head turns as far as it likes, but it hardly nods, and it does so about the neck, pressed onto
// it: the models have their joint at the crown, and a head that tips there leaves its neck behind.
import * as THREE from "three";
import { angles } from "./motion.js";

const radians = THREE.MathUtils.degToRad;

// as far as each goes, in degrees. They slow down towards it, instead of hitting it
export const MOST = { nod: 8, tip: 6, waistTurn: 18, waistLean: 14, waistTilt: 9, out: 48, inwards: 34, spread: 14 };
export const within = (angle, most) => most * Math.tanh(angle / most);

// from the middle of what is pressed down to its edge: the lower end of a head, and of a torso to the front and the sides
const RIM = 0.2;
const BELLY = 0.24;
const FLANK = 0.4;
// how far the waist may give, for breathing
const GIVES = 0.05;
// how far an arm leaves its shoulder when it reaches, and when it goes all the way inwards or outwards
const REACH = 0.1;
const SLIDES = { side: 0.07, front: 0.06 };

const isOwn = (bones, name) => node => node !== bones[name] && (Object.values(bones).includes(node) || node.name.startsWith(`${name}-`));

// The box around what belongs to a bone itself: not the next bones, nor what is loose on it
function ownBox(bones, name) {
  const box = new THREE.Box3();
  const others = isOwn(bones, name);
  const walk = (node, matrix) => {
    if (node.isMesh) {
      node.geometry.computeBoundingBox();
      box.union(node.geometry.boundingBox.clone().applyMatrix4(matrix));
    }
    for (const child of node.children) {
      if (others(child)) continue;
      child.updateMatrix();
      walk(child, matrix.clone().multiply(child.matrix));
    }
  };
  walk(bones[name], new THREE.Matrix4());
  return box;
}

const cornersUnder = ({ min, max }) => [min.x, max.x].flatMap(x => [min.z, max.z].map(z => new THREE.Vector3(x, min.y, z)));

// What has to be known of a figure at rest: { neck, hips, soles, lowest }
//   neck    how far its neck is from the joint of its head, upwards
//   hips    where they are, seen from the floor under it
//   soles   what it stands on: [{ bone, corners }], or null if it is not known, or its poses see to it themselves
//   lowest  how high those are at rest
export function measureJoints(figure) {
  const { bones, rest, body } = figure;
  const joints = { neck: 0, hips: null, soles: null, lowest: 0 };
  if (bones.head && bones.torso) {
    const { min } = ownBox(bones, "head");
    // a head that covers the chest has its neck inside, where the torso ends
    if (Number.isFinite(min.y)) joints.neck = Math.min(0, Math.max(min.y, -rest.head.position.y));
  }
  // General Grievous bows over legs that stay under him: see `stalk` in poses.js
  if (bones.hips && bones.torso && !bones.handR2) {
    const stands = names => names.filter(name => bones[name]).map(bone => ({ bone, box: ownBox(bones, bone) })).filter(({ box }) => !box.isEmpty());
    const legs = stands(["legR", "legL"]);
    // a skirt has no legs in it
    const on = legs.length === 2 ? legs : stands(["hips"]);
    if (on.length > 0) {
      joints.hips = rest.hips.position.clone().add(rest.torso.position);
      for (let node = bones.torso.parent; node && node !== body; node = node.parent) joints.hips.add(node.position);
      joints.soles = on.map(({ bone, box }) => ({ bone, corners: cornersUnder(box) }));
      joints.lowest = lowestSole({ ...figure, joints }, new THREE.Quaternion());
    }
  }
  return joints;
}

const corner = new THREE.Vector3();
const spot = new THREE.Vector3();
// How low the feet are, if the whole figure is turned like this. The waist does not matter: the hips stay where they are
function lowestSole({ bones, rest, joints, stretched }, turned) {
  let lowest = Infinity;
  for (const { bone, corners } of joints.soles) {
    for (const each of corners) {
      corner.copy(each);
      // a leg that got longer (see lengthen.js)
      corner.y -= stretched?.[bone] ?? 0;
      if (bone !== "hips") corner.applyQuaternion(bones[bone].quaternion).add(rest[bone].position);
      corner.add(joints.hips).applyQuaternion(turned);
      lowest = Math.min(lowest, corner.y);
    }
  }
  return lowest;
}

// How much the figure has to go up to stand on its feet and not in the floor, or to come down to it
export const liftOf = (figure, turned) => (figure.joints?.soles ? figure.joints.lowest - lowestSole(figure, turned) : null);

const euler = new THREE.Euler();
const turn = new THREE.Quaternion();
const back = new THREE.Quaternion();

// Turns a joint away from rest by x, y, z, about a point `under` it. Whatever is not told of moves back to where it belongs
function turnJoint({ bones, rest }, name, [x, y, z], under = 0) {
  const [bone, { position, quaternion }] = [bones[name], rest[name]];
  turn.setFromEuler(euler.set(radians(x), radians(y), radians(z)));
  bone.quaternion.copy(quaternion).multiply(turn);
  if (!position) return;
  bone.position.copy(position);
  if (under) bone.position.add(spot.set(0, under, 0)).sub(spot.applyQuaternion(bone.quaternion));
}

export function turnHead(figure, value) {
  const [x, y, z] = angles(value);
  const [nod, tip] = [within(x, MOST.nod), within(z, MOST.tip)];
  turnJoint(figure, "head", [nod, y, tip], figure.joints?.neck ?? 0);
  if (!figure.joints) return;
  // pressed down as far as its edge has come up, so that there is never a gap
  const { head } = figure.bones;
  const upright = Math.min(1, spot.set(0, 1, 0).applyQuaternion(head.quaternion).y);
  head.position.y -= RIM * Math.sqrt(1 - upright * upright);
}

// An arm swings as far as it likes. Sideways it slides out of the shoulder, or it would go through the chest; and inwards
// only while it is in front, clear of the body and of the head
export function turnArm(figure, name, value, reach = 0) {
  const [x, y, z] = angles(value);
  const side = name.startsWith("armR") ? -1 : 1;
  const out = z * side;
  // from -180 to 180: how far up in front it is
  const raised = ((((180 - x) % 360) + 360) % 360) - 180;
  const clear = THREE.MathUtils.smoothstep(raised, 15, 60) * (1 - THREE.MathUtils.smoothstep(raised, 140, 178));
  const sideways = out > 0 ? within(out, MOST.out) : within(out, MOST.inwards) * clear;
  turnJoint(figure, name, [x, y, sideways * side]);
  const { bones, rest } = figure;
  if (!rest[name].position) return;
  const far = Math.abs(sideways) / MOST.inwards;
  bones[name].position.x += side * SLIDES.side * far;
  if (sideways < 0) bones[name].position.z += SLIDES.front * far;
  if (reach) bones[name].position.addScaledVector(spot.set(0, -1, 0).applyQuaternion(bones[name].quaternion), Math.min(1, reach) * REACH);
}

export function turnLeg(figure, name, value) {
  const [x, y, z] = angles(value);
  turnJoint(figure, name, [x, y, within(z, MOST.spread)]);
}

export const turnOther = (figure, name, value) => turnJoint(figure, name, angles(value));

// Bends the figure at the waist: everything above its hips turns, and they stay where they are. A longer waist (see lengthen.js)
// lifts it off them. Returns whether it has one
export function bendWaist({ bones, rest, stretched }, { turn: twist = 0, lean = 0, tilt = 0, y = 0 }) {
  const { torso, hips } = bones;
  if (!torso || !hips || !rest.hips.position) return false;
  const [leans, tilts] = [within(lean, MOST.waistLean), within(tilt, MOST.waistTilt)];
  turn.setFromEuler(euler.set(radians(leans), radians(within(twist, MOST.waistTurn)), radians(tilts), "YXZ"));
  euler.order = "XYZ";
  torso.quaternion.copy(rest.torso.quaternion).multiply(turn);
  // it turns about the hips, pressed into them as far as its edge would come up
  const sinks = BELLY * Math.abs(Math.sin(radians(leans))) + FLANK * Math.abs(Math.sin(radians(tilts)));
  torso.position.copy(rest.torso.position).add(rest.hips.position).sub(spot.copy(rest.hips.position).setY(rest.hips.position.y - (stretched?.torso ?? 0)).applyQuaternion(turn));
  torso.position.y += THREE.MathUtils.clamp(y, -GIVES, GIVES / 2) - sinks;
  back.copy(torso.quaternion).invert();
  hips.position.copy(rest.torso.position).add(rest.hips.position).sub(torso.position).applyQuaternion(back);
  hips.quaternion.copy(back).multiply(rest.torso.quaternion).multiply(rest.hips.quaternion);
  return true;
}
