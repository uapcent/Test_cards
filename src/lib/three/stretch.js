// Limbs like rubber. A pose says how much longer each gets, in `stretch` (see poses.js), and any figure with ordinary joints can do
// it: only a band in the middle of an arm, a leg or the waist gives, so shoulders, cuffs, feet and belts keep their shape.
// The head stays on its neck, as always: there is no stretching that.
//
// The shape is prepared the first time somebody stretches, and the graphics card does the rest: two morph targets, one that
// makes it a unit longer and one that bows it. What hangs from the far end (hands, hips, feet on the floor) is
// moved along by `carryHands` here, and by joints.js.
import * as THREE from "three";

// how much longer each gets at most, where an arm is about 0.55 and a leg 0.7; and shorter, when it springs back
const MOST = { armR: 2.4, armL: 2.4, legR: 1.6, legL: 1.6, torso: 0.8 };
const LEAST = -0.06;
// which part of its length gives, from the joint to the far end. Of a leg it is right above the foot, below most prints
const BANDS = { arm: [0.28, 0.76], leg: [0.54, 0.7], torso: [0.6, 0.92] };
// a band is cut into so many slices: an arm has to be round when it bows, and all others stay straight
const SLICES = { arm: 12, leg: 1, torso: 1 };

const ASIDE = new THREE.Vector3(1, 0, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

// Where a bone gives: { along, from, to, across, slices }, seen from itself. Null for what cannot stretch
function bandOf({ bones, rest, joints }, name) {
  const kind = name.startsWith("arm") ? "arm" : name.startsWith("leg") ? "leg" : "torso";
  const far = { arm: () => rest[name.replace("arm", "hand")]?.position, leg: () => soleOf(joints, name), torso: () => bones.torso && joints?.soles && rest.hips?.position }[kind]();
  if (!bones[name] || !far) return null;
  const long = kind === "arm" ? far.length() : Math.abs(far.y);
  if (long < 0.1) return null;
  const along = kind === "arm" ? far.clone().normalize() : DOWN.clone();
  const [from, to] = BANDS[kind].map(share => share * long);
  // up, for an arm that is held out in front
  return { along, from, to, across: ASIDE.clone().cross(along).negate().normalize(), slices: SLICES[kind] };
}
const soleOf = (joints, leg) => joints?.soles?.find(({ bone }) => bone === leg)?.corners[0];

// The shapes that belong to a bone, with what is loose on it: [{ mesh, matrix }], seen from the bone
function shapesOf(bones, name) {
  const others = new Set(Object.values(bones).filter(bone => bone !== bones[name]));
  const shapes = [];
  const walk = (node, matrix) => {
    if (node.isMesh) shapes.push({ mesh: node, matrix });
    for (const child of node.children) {
      if (others.has(child)) continue;
      child.updateMatrix();
      walk(child, matrix.clone().multiply(child.matrix));
    }
  };
  walk(bones[name], new THREE.Matrix4());
  return shapes;
}

// A copy of a shape that can stretch: cut into slices where it gives, with how each corner moves
export function elastic(shape, matrix, { along, from, to, across, slices }) {
  const names = Object.keys(shape.attributes);
  const corners = Object.fromEntries(names.map(name => {
    const { count, itemSize } = shape.attributes[name];
    return [name, Array.from({ length: count * itemSize }, (_, at) => shape.attributes[name].getComponent(Math.floor(at / itemSize), at % itemSize))];
  }));
  const point = new THREE.Vector3();
  const depths = [];
  const { position } = corners;
  // how far along the band each corner is: 0 where it begins, 1 where it ends
  for (let at = 0; at < position.length / 3; at++) depths.push((point.fromArray(position, at * 3).applyMatrix4(matrix).dot(along) - from) / (to - from));

  // an edge is cut in the same place for both of its sides, so nothing ever opens
  const cutAt = (plane, cuts, a, b) => {
    const [p, q] = a < b ? [a, b] : [b, a];
    const key = `${p} ${q}`;
    if (!cuts.has(key)) {
      const share = (plane - depths[p]) / (depths[q] - depths[p]);
      cuts.set(key, depths.length);
      for (const name of names) {
        const size = shape.attributes[name].itemSize;
        for (let i = 0; i < size; i++) corners[name].push(THREE.MathUtils.lerp(corners[name][p * size + i], corners[name][q * size + i], share));
      }
      depths.push(plane);
    }
    return cuts.get(key);
  };
  let done = shape.index ? Array.from(shape.index.array) : depths.map((_, at) => at);
  for (let slice = 0; slice <= slices; slice++) {
    const plane = slice / slices;
    // which side of it a corner is on; one that is as good as on it is not cut from it
    const sideOf = at => (Math.abs(depths[at] - plane) < 1e-4 ? 0 : Math.sign(depths[at] - plane));
    const cuts = new Map();
    const next = [];
    for (let at = 0; at < done.length; at += 3) {
      const triangle = done.slice(at, at + 3);
      const sides = triangle.map(sideOf);
      if (!sides.includes(1) || !sides.includes(-1)) {
        next.push(...triangle);
        continue;
      }
      // begins with the corner that is alone on its side, or with the one on the plane
      const first = sides.includes(0) ? sides.indexOf(0) : sides.findIndex(side => sides.filter(each => each === side).length === 1);
      const [a, b, c] = [0, 1, 2].map(turn => triangle[(first + turn) % 3]);
      if (sides[first] === 0) {
        const middle = cutAt(plane, cuts, b, c);
        next.push(a, b, middle, a, middle, c);
      } else {
        const [ab, ca] = [cutAt(plane, cuts, a, b), cutAt(plane, cuts, c, a)];
        next.push(a, ab, ca, ab, b, c, ab, c, ca);
      }
    }
    done = next;
  }

  const stretchy = new THREE.BufferGeometry();
  for (const name of names) stretchy.setAttribute(name, new THREE.Float32BufferAttribute(corners[name], shape.attributes[name].itemSize));
  stretchy.setIndex(done);
  const inBand = depth => THREE.MathUtils.clamp(depth, 0, 1);
  // from the bone to the shape
  const back = new THREE.Matrix3().setFromMatrix4(matrix.clone().invert());
  const [longer, bowed] = [along, across].map(way => way.clone().applyMatrix3(back));
  const moves = (way, share) => new THREE.Float32BufferAttribute(depths.flatMap(depth => way.clone().multiplyScalar(share(inBand(depth))).toArray()), 3);
  stretchy.morphAttributes.position = [moves(longer, depth => depth), moves(bowed, depth => (1 - Math.cos(depth * Math.PI * 2)) / 2)];
  stretchy.morphTargetsRelative = true;
  // as at rest: three would take it as long as it gets, and a camera go too far away
  shape.computeBoundingBox();
  shape.computeBoundingSphere();
  stretchy.boundingBox = shape.boundingBox.clone();
  stretchy.boundingSphere = shape.boundingSphere.clone();
  return stretchy;
}

// All copies of a model share its shapes, so they share these too, and both leave the graphics card together
const known = new WeakMap();
function elasticOf(shape, name, matrix, band) {
  const all = known.get(shape) ?? new Map();
  known.set(shape, all);
  if (!all.has(name)) {
    const stretchy = elastic(shape, matrix, band);
    shape.addEventListener("dispose", () => stretchy.dispose());
    all.set(name, stretchy);
  }
  return all.get(name);
}

function prepare(figure) {
  const limbs = {};
  for (const name of Object.keys(MOST)) {
    const band = bandOf(figure, name);
    if (!band) continue;
    const meshes = shapesOf(figure.bones, name).map(({ mesh, matrix }) => {
      mesh.geometry = elasticOf(mesh.geometry, name, matrix, band);
      mesh.updateMorphTargets();
      // it may reach far out of where it was
      mesh.frustumCulled = false;
      return mesh;
    });
    limbs[name] = { ...band, meshes };
  }
  return limbs;
}

// Makes the limbs as long as a pose says, before its joints are turned. How long they are stays in figure.stretched
export function stretchLimbs(figure, stretch = {}) {
  if (!figure.limbs) {
    if (!Object.values(stretch).some(Boolean)) return;
    figure.limbs = prepare(figure);
  }
  figure.stretched = {};
  for (const [name, { meshes }] of Object.entries(figure.limbs)) {
    const longer = THREE.MathUtils.clamp(stretch[name] ?? 0, LEAST, MOST[name]);
    figure.stretched[name] = longer;
    // a short one has nothing to bow with
    const bow = (stretch[name.replace("arm", "bow")] ?? 0) * THREE.MathUtils.clamp(longer, 0, 1);
    for (const { morphTargetInfluences } of meshes) {
      morphTargetInfluences[0] = longer;
      morphTargetInfluences[1] = name.startsWith("arm") ? bow : 0;
    }
  }
}

// The hands go where their arms end, after the joints were turned
export function carryHands({ bones, limbs, stretched }) {
  if (!limbs) return;
  for (const side of ["R", "L"]) {
    const arm = limbs[`arm${side}`];
    if (arm) bones[`hand${side}`].position.addScaledVector(arm.along, stretched[`arm${side}`]);
  }
}
