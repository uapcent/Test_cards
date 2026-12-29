// The pieces of a figure that stretches, bent along a curve: the arm, the leg and the stem under the head are drawn out themselves, with their
// folds and prints, so it still looks like what it is made of. What a pose asks for is in stretch.js.
//
// Only a band of each piece gives. What is before the band stays where it is, and what is after it goes along whole with the far
// end: a shoulder, a cuff and a foot keep their shape. Each figure has shapes of its own for this, bent again for every pose.
import * as THREE from "three";

// which part of an arm (from the shoulder to the hand) and of a leg (from the hip to the sole) gives. Of a leg it is right above
// the foot, below most prints
const ARM = [0.28, 0.76];
const LEG = [0.54, 0.7];
// and of a head: its stem, this far above its lower end. It is in the torso until it stretches. Anything wider is no stem
const STEM = [0.006, 0.074];
const STEM_WIDE = 0.29;
// into how many slices the band is cut, to be round when it bends
const SLICES = { arm: 12, neck: 8, leg: 2 };
// how far from its ends a curve is pulled, as a share of how long it is
const PULLED = 0.36;
// how fast a hand can turn at the end of its arm, in radians a second. One that comes back past its shoulder would turn over in one frame
const TURNS = 34;
// how fast the middle comes after the ends: this is what makes it whip
const PULL = 190;
const DRAG = 15;

const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);
const vector = () => new THREE.Vector3();
const [point, spot, along, side, away, comes, axis] = Array.from({ length: 7 }, vector);
const turned = new THREE.Quaternion();
const aim = new THREE.Quaternion();

// ---------- shapes that can bend ----------

// Cuts a shape across at some places, so that it can bend there: { attributes, index }, as plain lists
//   depthOf(point)   how far along a corner is; it is cut where that is 0, 1 and in between
export function sliced(shape, depthOf, slices) {
  const names = Object.keys(shape.attributes);
  const sizes = Object.fromEntries(names.map(name => [name, shape.attributes[name].itemSize]));
  const attributes = Object.fromEntries(names.map(name => {
    const from = shape.attributes[name];
    return [name, Array.from({ length: from.count * from.itemSize }, (_, at) => from.getComponent(Math.floor(at / from.itemSize), at % from.itemSize))];
  }));
  const depths = [];
  for (let at = 0; at < attributes.position.length / 3; at++) depths.push(depthOf(point.fromArray(attributes.position, at * 3)));

  // an edge is cut in the same place for both of its sides, so nothing ever opens
  const cutAt = (plane, cuts, a, b) => {
    const [p, q] = a < b ? [a, b] : [b, a];
    const key = `${p} ${q}`;
    if (!cuts.has(key)) {
      const share = (plane - depths[p]) / (depths[q] - depths[p]);
      cuts.set(key, depths.length);
      for (const name of names) for (let i = 0; i < sizes[name]; i++) attributes[name].push(THREE.MathUtils.lerp(attributes[name][p * sizes[name] + i], attributes[name][q * sizes[name] + i], share));
      depths.push(plane);
    }
    return cuts.get(key);
  };
  let index = shape.index ? Array.from(shape.index.array) : depths.map((_, at) => at);
  for (let slice = 0; slice <= slices; slice++) {
    const plane = slice / slices;
    // which side of it a corner is on; one that is as good as on it is not cut from it
    const sideOf = at => (Math.abs(depths[at] - plane) < 1e-4 ? 0 : Math.sign(depths[at] - plane));
    const cuts = new Map();
    const next = [];
    for (let at = 0; at < index.length; at += 3) {
      const triangle = index.slice(at, at + 3);
      const sides = triangle.map(sideOf);
      if (!sides.includes(1) || !sides.includes(-1)) {
        next.push(...triangle);
        continue;
      }
      // begins with the corner that is alone on its side, or with the one on the plane
      const first = sides.includes(0) ? sides.indexOf(0) : sides.findIndex(each => sides.filter(other => other === each).length === 1);
      const [a, b, c] = [0, 1, 2].map(step => triangle[(first + step) % 3]);
      if (sides[first] === 0) {
        const middle = cutAt(plane, cuts, b, c);
        next.push(a, b, middle, a, middle, c);
      } else {
        const [ab, ca] = [cutAt(plane, cuts, a, b), cutAt(plane, cuts, c, a)];
        next.push(a, ab, ca, ab, b, c, ab, c, ca);
      }
    }
    index = next;
  }
  return { attributes, sizes, index, depths };
}

// The shapes that belong to a bone: [{ mesh, matrix }], seen from the bone
//   loose   whether what is loose on it goes along, like a cuff. Hair does not: it is on the head, not on its stem
function shapesOf(bones, name, loose) {
  const others = new Set(Object.values(bones).filter(bone => bone !== bones[name]));
  const shapes = [];
  const walk = (node, matrix) => {
    if (node.isMesh) shapes.push({ mesh: node, matrix });
    for (const child of node.children) {
      if (others.has(child) || (!loose && child.name.startsWith(`${name}-`))) continue;
      child.updateMatrix();
      walk(child, matrix.clone().multiply(child.matrix));
    }
  };
  walk(bones[name], new THREE.Matrix4());
  return shapes;
}

// ---------- a limb ----------

const curveAt = ([a, b, c, d], t, into) => {
  const u = 1 - t;
  return into.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
};

// Makes a piece ready to bend. Everything in it is seen from its bone at rest
//   from, way, long   where the band begins, which way it goes and how long it is
function limbOf(bones, name, { from, way, long, slices, loose = true }) {
  const matrixes = shapesOf(bones, name, loose);
  const cut = matrixes.map(({ mesh, matrix }) => {
    const back = matrix.clone().invert();
    const shape = sliced(mesh.geometry, corner => (corner.applyMatrix4(matrix).dot(way) - from) / long, slices);
    const count = shape.depths.length;
    const places = new Float32Array(count * 3);
    const facing = new Float32Array(count * 3);
    for (let at = 0; at < count; at++) {
      point.fromArray(shape.attributes.position, at * 3).applyMatrix4(matrix).toArray(places, at * 3);
      if (shape.attributes.normal) spot.fromArray(shape.attributes.normal, at * 3).transformDirection(matrix).toArray(facing, at * 3);
    }
    return { mesh, back, shape, places, facing };
  });

  // the middle of the piece at each slice: an arm is bent at the elbow, so that is no straight line
  const boxes = Array.from({ length: slices + 1 }, () => new THREE.Box3());
  for (const { shape: { depths }, places } of cut) {
    depths.forEach((depth, at) => {
      const slice = Math.round(depth * slices);
      if (slice >= 0 && slice <= slices && Math.abs(depth * slices - slice) < 2e-3) boxes[slice].expandByPoint(point.fromArray(places, at * 3));
    });
  }
  if (boxes.some(box => box.isEmpty())) return null;
  const middles = boxes.map(box => box.getCenter(vector()));
  const ways = middles.map((_, at) => vector().subVectors(middles[Math.min(slices, at + 1)], middles[Math.max(0, at - 1)]).normalize());

  const pieces = cut.map(({ mesh, back, shape: { attributes, sizes, index, depths }, places, facing }) => {
    const plain = mesh.geometry;
    const own = new THREE.BufferGeometry();
    for (const each of Object.keys(attributes)) own.setAttribute(each, new THREE.Float32BufferAttribute(attributes[each], sizes[each]));
    own.setIndex(index);
    for (const each of ["position", "normal"]) own.attributes[each]?.setUsage(THREE.DynamicDrawUsage);
    // as at rest, or whoever measures the figure would find it larger each time
    plain.computeBoundingBox();
    own.boundingBox = plain.boundingBox.clone();
    mesh.geometry = own;
    // it reaches far out of where it was
    mesh.frustumCulled = false;
    return { mesh, plain, own, back, places, facing, depths: Float32Array.from(depths) };
  });
  const limb = { name, slices, middles, ways, pieces };
  // the curve through it at rest: what a pose adds to that is added to the real middles
  limb.rest = [middles[0].clone(), vector(), vector(), middles[slices].clone()];
  const far = limb.rest[0].distanceTo(limb.rest[3]);
  limb.rest[1].copy(limb.rest[0]).addScaledVector(ways[0], far * PULLED);
  limb.rest[2].copy(limb.rest[3]).addScaledVector(ways[slices], -far * PULLED);
  limb.long = far;
  // the two in the middle of the curve, which come after its ends
  Object.assign(limb, { curve: Array.from({ length: 4 }, vector), wants: [vector(), vector()], speeds: [vector(), vector()], end: new THREE.Quaternion(), fresh: true, bent: false });
  // where each slice is, how it is turned, and how wide it is
  limb.now = Array.from({ length: slices + 1 }, () => ({ at: vector(), turn: new THREE.Quaternion(), way: vector(), wide: 1 }));
  // how each is turned from the first at rest
  limb.turns = [new THREE.Quaternion()];
  for (let at = 1; at <= slices; at++) limb.turns.push(new THREE.Quaternion().setFromUnitVectors(ways[at - 1], ways[at]).multiply(limb.turns[at - 1]));
  return limb;
}

// The limbs of a figure that can stretch, by their bones. A piece that has no such band is left out, and stays as it is
export function limbsOf({ bones, rest, joints }) {
  const limbs = {};
  for (const side of ["R", "L"]) {
    const [arm, hand] = [`arm${side}`, `hand${side}`];
    if (bones[arm] && bones[hand] && rest[hand].position) {
      const [way, long] = [rest[hand].position.clone().normalize(), rest[hand].position.length()];
      limbs[arm] = limbOf(bones, arm, { way, from: ARM[0] * long, long: (ARM[1] - ARM[0]) * long, slices: SLICES.arm });
    }
    const leg = `leg${side}`;
    const sole = joints?.soles?.find(({ bone }) => bone === leg)?.corners[0].y;
    if (sole < -0.2) limbs[leg] = limbOf(bones, leg, { way: DOWN, from: LEG[0] * -sole, long: (LEG[1] - LEG[0]) * -sole, slices: SLICES.leg });
  }
  if (bones.head && bones.torso && rest.head.position) {
    const low = shapesOf(bones, "head", false).reduce((lowest, { mesh, matrix }) => {
      mesh.geometry.computeBoundingBox();
      return Math.min(lowest, mesh.geometry.boundingBox.clone().applyMatrix4(matrix).min.y);
    }, Infinity);
    // checked before anything is cut: a head of another shape keeps its own
    if (Number.isFinite(low) && widthAt(bones, low, low + STEM[1]) < STEM_WIDE) {
      const [from, to] = STEM.map(up => low + up);
      limbs.head = limbOf(bones, "head", { way: UP, from, long: to - from, slices: SLICES.neck, loose: false });
      if (limbs.head) limbs.head.home = new THREE.Matrix4().compose(rest.head.position, rest.head.quaternion, new THREE.Vector3(1, 1, 1));
    }
  }
  return Object.fromEntries(Object.entries(limbs).filter(([, limb]) => limb));
}

// how far from its middle a head reaches between two heights
function widthAt(bones, low, high) {
  let widest = 0;
  for (const { mesh, matrix } of shapesOf(bones, "head", false)) {
    const { position } = mesh.geometry.attributes;
    for (let at = 0; at < position.count; at++) {
      point.fromBufferAttribute(position, at).applyMatrix4(matrix);
      if (point.y >= low - 1e-4 && point.y <= high) widest = Math.max(widest, Math.hypot(point.x, point.z));
    }
  }
  return widest;
}

// ---------- bending ----------

// The curve of a limb from where its band begins to `end`, which it reaches along `arrives`. All is seen from what the limb hangs on, so
// that its middle lags behind when that moves
function pull(limb, leaves, arrives, delta) {
  const { curve, wants, speeds } = limb;
  const far = curve[0].distanceTo(curve[3]);
  // with its ends close together it still leaves one and reaches the other the right way
  const pulled = PULLED * Math.max(far, limb.long);
  wants[0].copy(curve[0]).addScaledVector(leaves, pulled);
  wants[1].copy(curve[3]).addScaledVector(arrives, -pulled);
  const steps = Math.max(1, Math.ceil(delta / 0.008));
  for (const inner of [0, 1]) {
    const middle = curve[inner + 1];
    if (limb.fresh || !delta) {
      middle.copy(wants[inner]);
      speeds[inner].set(0, 0, 0);
      continue;
    }
    for (let step = 0; step < steps; step++) {
      const passed = delta / steps;
      speeds[inner].addScaledVector(spot.subVectors(wants[inner], middle), PULL * passed).multiplyScalar(Math.exp(-DRAG * passed));
      middle.addScaledVector(speeds[inner], passed);
    }
    // never as far behind as it is pulled, or the ends would turn over
    spot.subVectors(middle, wants[inner]).clampLength(0, pulled * 0.6);
    middle.copy(wants[inner]).add(spot);
  }
  limb.fresh = false;
}

const local = Array.from({ length: 4 }, vector);
// Puts the slices of a limb on its curve
//   seen      from what the curve is seen from to the limb at rest
//   grown     how much wider its far end is, 1 is as at rest
//   ends      how the far end is turned, if that is known already
function place(limb, seen, grown, ends = null) {
  const { slices, middles, now, turns, rest, curve } = limb;
  curve.forEach((each, at) => local[at].copy(each).applyMatrix4(seen));
  now.forEach((slice, at) => {
    const t = at / slices;
    curveAt(local, t, slice.at).add(middles[at]).sub(curveAt(rest, t, spot));
  });
  for (let at = 0; at <= slices; at++) {
    const [slice, t] = [now[at], at / slices];
    slice.way.subVectors(now[Math.min(slices, at + 1)].at, now[Math.max(0, at - 1)].at).normalize();
    if (at === 0) slice.turn.identity();
    else {
      // carried along the curve, less what it was turned already at rest
      const before = now[at - 1];
      before.carried ??= new THREE.Quaternion();
      slice.carried ??= new THREE.Quaternion();
      if (at === 1) before.carried.setFromUnitVectors(limb.ways[0], before.way);
      slice.carried.setFromUnitVectors(before.way, slice.way).multiply(before.carried);
      slice.turn.copy(slice.carried).multiply(turned.copy(turns[at]).invert());
    }
    // it is as thick as ever however long it gets, or it would look like a tube and no more like the piece
    slice.wide = 1 + (grown - 1) * t ** 3;
  }
  if (ends) {
    // what is left to turn is about the piece itself, and each slice takes its share
    const last = now[slices];
    turned.copy(last.turn).invert().premultiply(ends);
    const about = 2 * Math.atan2(axis.set(turned.x, turned.y, turned.z).dot(last.way), turned.w);
    const twist = Math.atan2(Math.sin(about), Math.cos(about));
    for (let at = 1; at <= slices; at++) now[at].turn.premultiply(turned.setFromAxisAngle(now[at].way, (twist * at) / slices));
  }
}

// The far end turns no faster than it can, and the slices before it make up for that, each its share
function steady({ now, slices, end }, delta) {
  const last = now[slices].turn;
  const angle = end.angleTo(last);
  if (!delta || angle <= TURNS * delta) return end.copy(last);
  end.slerp(last, (TURNS * delta) / angle);
  aim.copy(last).invert().premultiply(end);
  for (let at = 1; at <= slices; at++) now[at].turn.premultiply(turned.identity().slerp(aim, at / slices));
  return end;
}

const between = new THREE.Quaternion();
// Moves every corner of a limb to where its slice is
//   after    what turns it back to the bone, if that is not where it was at rest
//   whole    whether what is after the band moves too; what hangs on the far end itself is there already
function draw(limb, after = null, whole = true) {
  const { slices, middles, now } = limb;
  for (const { own, back, places, facing, depths } of limb.pieces) {
    const { position, normal } = own.attributes;
    for (let at = 0; at < depths.length; at++) {
      const depth = depths[at];
      point.fromArray(places, at * 3);
      if (normal) side.fromArray(facing, at * 3);
      const stays = whole ? depth <= 0 : depth >= 1;
      if (!stays) {
        const t = THREE.MathUtils.clamp(depth, 0, 1) * slices;
        const low = Math.min(slices - 1, Math.floor(t));
        const share = t - low;
        const [a, b] = [now[low], now[low + 1]];
        between.copy(a.turn).slerp(b.turn, share);
        point.sub(spot.lerpVectors(middles[low], middles[low + 1], share)).multiplyScalar(THREE.MathUtils.lerp(a.wide, b.wide, share)).applyQuaternion(between);
        point.add(spot.lerpVectors(a.at, b.at, share));
        if (normal) side.applyQuaternion(between);
        if (after) {
          point.applyMatrix4(after);
          if (normal) side.transformDirection(after);
        }
      }
      point.applyMatrix4(back);
      position.setXYZ(at, point.x, point.y, point.z);
      if (normal) {
        side.transformDirection(back);
        normal.setXYZ(at, side.x, side.y, side.z);
      }
    }
    position.needsUpdate = true;
    if (normal) normal.needsUpdate = true;
  }
  limb.bent = true;
}

// As it was made
function straighten(limb) {
  limb.fresh = true;
  limb.end.identity();
  if (!limb.bent) return;
  for (const { own, back, places, facing } of limb.pieces) {
    const { position, normal } = own.attributes;
    for (let at = 0; at < position.count; at++) {
      point.fromArray(places, at * 3).applyMatrix4(back);
      position.setXYZ(at, point.x, point.y, point.z);
      if (!normal) continue;
      side.fromArray(facing, at * 3).transformDirection(back);
      normal.setXYZ(at, side.x, side.y, side.z);
    }
    position.needsUpdate = true;
    if (normal) normal.needsUpdate = true;
  }
  limb.bent = false;
}

// ---------- each kind ----------

// shorter than this it does not stretch
const LEAST = 0.004;
const [inside, outside] = [new THREE.Matrix4(), new THREE.Matrix4()];
const upright = new THREE.Quaternion();
const heading = new THREE.Quaternion();
const leaves = vector();
const arrives = vector();
// from the middle of a hand to where its stem goes into the arm
const WRIST = 0.17;

// An arm to a hand that is `far` ([x, y, z], as seen from the figure) from where the arm would have it, and `grown` larger
export function bendArm({ bones, limbs }, side, far, grown, delta) {
  const [limb, arm, hand] = [limbs[`arm${side}`], bones[`arm${side}`], bones[`hand${side}`]];
  if (!limb) return;
  const size = Math.max(0.2, 1 + grown);
  hand.scale.setScalar(size);
  const reach = Math.hypot(...far);
  if (reach < LEAST && Math.abs(grown) < 0.01) return straighten(limb);
  arm.updateMatrix();
  const { curve, middles, ways, slices, now } = limb;
  curve[0].copy(middles[0]).applyMatrix4(arm.matrix);
  // the waist turns the shoulder, but not where the hand goes
  curve[3].copy(middles[slices]).applyMatrix4(arm.matrix).add(away.set(...far).applyQuaternion(upright.copy(bones.torso.quaternion).invert()));
  leaves.copy(ways[0]).applyQuaternion(arm.quaternion);
  // it arrives more the way it went than the way it left
  arrives.copy(ways[slices]).applyQuaternion(arm.quaternion).addScaledVector(away, reach > 0 ? (1.6 * Math.min(1, reach / 0.6)) / reach : 0);
  // a hand that goes back past its own shoulder goes round it by the outside: straight back it could turn either way
  along.subVectors(curve[3], curve[0]).normalize();
  const back = THREE.MathUtils.smoothstep(-along.dot(leaves), -0.5, 0.7);
  const out = side === "R" ? -1 : 1;
  leaves.x += out * back;
  arrives.x += out * back * 0.8;
  leaves.normalize();
  arrives.normalize();
  const cuff = 1 + (size - 1) * 0.55;
  pull(limb, leaves, arrives, delta);
  place(limb, inside.copy(arm.matrix).invert(), cuff);
  steady(limb, delta);
  draw(limb);
  // the hand stays in its cuff, wherever that is now
  const last = now[slices];
  spot.set(0, 0, 1).applyQuaternion(hand.quaternion);
  hand.position.addScaledVector(spot, -WRIST).sub(middles[slices]).multiplyScalar(cuff).addScaledVector(spot, WRIST * size).applyQuaternion(last.turn).add(last.at);
  hand.quaternion.premultiply(last.turn);
}

// The head goes up on its stem, or wherever `far` says. One without a stem stays where it is
export function bendNeck({ bones, limbs }, far, delta) {
  const [limb, { head, torso }] = [limbs.head, bones];
  if (!limb) return;
  if (Math.hypot(...far) < LEAST) return straighten(limb);
  head.position.add(away.set(...far).applyQuaternion(upright.copy(torso.quaternion).invert()));
  head.updateMatrix();
  const { curve, middles, slices, home } = limb;
  curve[0].copy(middles[0]).applyMatrix4(home);
  curve[3].copy(middles[slices]).applyMatrix4(head.matrix);
  leaves.copy(UP);
  arrives.copy(UP).applyQuaternion(head.quaternion);
  outside.copy(home).invert();
  // the head turns on it, so the stem is twisted by as much
  heading.setFromRotationMatrix(outside).multiply(head.quaternion);
  pull(limb, leaves, arrives, delta);
  place(limb, outside, 1, heading);
  draw(limb, inside.copy(head.matrix).invert().multiply(home), false);
}

// A leg that is `far` longer. It stays straight, or the foot would not be flat on the floor
export function bendLeg({ limbs }, side, far) {
  const limb = limbs[`leg${side}`];
  if (!limb) return;
  if (far < LEAST) return straighten(limb);
  limb.fresh = true;
  const { curve, middles, slices } = limb;
  curve[0].copy(middles[0]);
  curve[3].copy(middles[slices]).addScaledVector(DOWN, far);
  along.copy(limb.ways[0]);
  comes.copy(limb.ways[slices]);
  pull(limb, along, comes, 0);
  place(limb, inside.identity(), 1);
  draw(limb);
}

// The shapes it had, and its own go
export function forgetLimbs(limbs) {
  for (const { pieces } of Object.values(limbs)) {
    for (const { mesh, plain, own } of pieces) {
      mesh.geometry = plain;
      mesh.frustumCulled = true;
      own.dispose();
    }
  }
}
export const putAwayLimbs = limbs => Object.values(limbs).forEach(({ pieces }) => pieces.forEach(({ own }) => own.dispose()));
