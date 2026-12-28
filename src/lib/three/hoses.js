// The hoses from what a figure holds to what it has on its back. The arms move, so a hose is bent again for every
// pose: both ends stay where they are fixed, and it stays as long as it is. The model of the thing has the hose beside it,
// straight up from where it leaves it ("hose", from scripts/hoses.py), and the model of the figure says where it
// goes in ("torso-hoseR" and "torso-hoseL"). Without either there is none.
import * as THREE from "three";

// it is bent between so many places, all as far apart
const PLACES = 96;
// the curve in the middle is drawn through so many
const DRAWN = 40;
// it hangs down from the back, after a turn this wide and this far round: a little outwards, clear of the head
const TURN = 0.2;
const ROUND = THREE.MathUtils.degToRad(68);
const TURN_STEPS = 6;
const DOWN = new THREE.Vector3(0, -1, 0);
// a stiff one does not hang: it bows outwards halfway, and goes on straight for about this far at both ends. So does one
// that loops, but it also bows the way it leaves the thing, though never down, or it would go through the floor. A
// springy one makes a round loop, the way it leaves both ends: it bulges this much of how far it goes out, on either side
const STRAIGHT_ON = 0.5;
const BULGE = 0.9;

const matrix = new THREE.Matrix4();
const spot = new THREE.Vector3();
const way = new THREE.Vector3();

// Where a node is, seen from a bone it hangs from, however far down
function seenFrom(bone, node, into) {
  into.identity();
  for (let each = node; each && each !== bone; each = each.parent) {
    each.updateMatrix();
    into.premultiply(each.matrix);
  }
  return into;
}

// The curve that leaves a along its way and comes to b against its way, as long as asked
const pulls = Array.from({ length: 5 }, () => new THREE.Vector3());
const middle = Array.from({ length: DRAWN + 1 }, () => new THREE.Vector3());
// how much each of the five pulls at every place: a Bézier curve
const SHARES = middle.map((_, at) => [1, 4, 6, 4, 1].map((many, k) => many * (1 - at / DRAWN) ** (4 - k) * (at / DRAWN) ** k));
const level = new THREE.Vector3();
const apart = new THREE.Vector3();
function drawCurve(a, awayA, b, awayB, long, { stiff, loops, springy }) {
  const [first, second, third, fourth, last] = pulls;
  first.copy(a);
  last.copy(b);
  level.copy(awayA).setY(0).multiplyScalar(loops ? 1 : 0);
  // across the loop, from one end to the other
  way.copy(awayA).add(awayB).normalize();
  apart.subVectors(a, b);
  apart.addScaledVector(way, -apart.dot(way)).normalize().multiplyScalar(springy ? BULGE : 0);
  // the steeper it goes down, the sooner it turns away from the floor
  const ahead = STRAIGHT_ON * (loops ? 1 + Math.min(0, awayA.y) * 0.7 : 1);
  const draw = pull => {
    if (stiff || loops) {
      second.copy(a).addScaledVector(awayA, ahead);
      third.lerpVectors(a, b, 0.5).addScaledVector(awayB, pull).addScaledVector(level, pull);
      fourth.copy(b).addScaledVector(awayB, STRAIGHT_ON);
    } else {
      // the same curve as one with four, of which the two in the middle are pulled out
      second.copy(a).addScaledVector(awayA, pull * 0.75).addScaledVector(apart, pull);
      third.lerpVectors(a, b, 0.5).addScaledVector(awayA, pull / 2).addScaledVector(awayB, pull / 2);
      fourth.copy(b).addScaledVector(awayB, pull * 0.75).addScaledVector(apart, -pull);
    }
    let length = 0;
    middle.forEach((point, at) => {
      point.set(0, 0, 0);
      pulls.forEach((each, k) => point.addScaledVector(each, SHARES[at][k]));
      if (at > 0) length += point.distanceTo(middle[at - 1]);
    });
    return length;
  };
  // the further it is pulled out, the longer it is
  let [low, high] = [0, long * 2];
  for (let round = 0; round < 14; round++) {
    const pull = (low + high) / 2;
    if (draw(pull) < long) low = pull;
    else high = pull;
  }
}

// The middle of the whole hose, from the thing in the hand to the back
function lineOf({ start, goesIn, handle, end, long, stiff, loops, springy }) {
  const round = stiff || loops || springy ? 0 : ROUND;
  const a = new THREE.Vector3().setFromMatrixPosition(start);
  const awayA = new THREE.Vector3().setFromMatrixColumn(start, 1).normalize();
  const b = new THREE.Vector3().setFromMatrixPosition(goesIn);
  const awayB = new THREE.Vector3().setFromMatrixColumn(goesIn, 1).normalize();
  // out of the back, and round until it hangs down
  const turn = Array.from({ length: TURN_STEPS + 1 }, (_, step) => {
    const angle = (step / TURN_STEPS) * round;
    return b.clone().addScaledVector(awayB, end + TURN * Math.sin(angle)).addScaledVector(DOWN, TURN * (1 - Math.cos(angle)));
  });
  const hanging = awayB.clone().multiplyScalar(Math.cos(round)).addScaledVector(DOWN, Math.sin(round));
  const from = a.clone().addScaledVector(awayA, handle);
  drawCurve(from, awayA, turn[TURN_STEPS], hanging, long - handle - end - TURN * round, { stiff, loops, springy });
  return [a, ...middle, ...turn.slice(0, -1).reverse(), b];
}

// The same line through PLACES + 1 places as far apart, each with the two ways across it
function placesOn(line) {
  const reached = [0];
  for (let at = 1; at < line.length; at++) reached.push(reached[at - 1] + line[at].distanceTo(line[at - 1]));
  const whole = reached.at(-1);
  const places = [];
  let at = 1;
  for (let step = 0; step <= PLACES; step++) {
    const far = (whole * step) / PLACES;
    while (at < line.length - 1 && reached[at] < far) at++;
    const share = (far - reached[at - 1]) / Math.max(reached[at] - reached[at - 1], 1e-9);
    places.push({ point: line[at - 1].clone().lerp(line[at], share), along: new THREE.Vector3(), side: new THREE.Vector3(), front: new THREE.Vector3() });
  }
  places.forEach((place, step) => {
    place.along.subVectors(places[Math.min(step + 1, PLACES)].point, places[Math.max(step - 1, 0)].point).normalize();
    // each is turned as little as possible from the one before, so that nothing is twisted
    if (step === 0) place.side.set(1, 0, 0);
    else place.side.copy(places[step - 1].side);
    place.side.addScaledVector(place.along, -place.side.dot(place.along)).normalize();
    place.front.crossVectors(place.side, place.along);
  });
  return places;
}

function bend(hose) {
  const { torso, thing, own, goesIn, mesh, straight, facing } = hose;
  hose.start.multiplyMatrices(seenFrom(torso, thing, matrix), own);
  goesIn.updateMatrix();
  const places = placesOn(lineOf({ ...hose, goesIn: goesIn.matrix }));
  const { position, normal } = mesh.geometry.attributes;
  for (let corner = 0; corner < position.count; corner++) {
    const [x, y, z] = [straight[corner * 3], straight[corner * 3 + 1], straight[corner * 3 + 2]];
    const far = THREE.MathUtils.clamp(y / hose.long, 0, 1) * PLACES;
    const at = Math.min(Math.floor(far), PLACES - 1);
    const [a, b] = [places[at], places[at + 1]];
    const share = far - at;
    spot.copy(a.point).lerp(b.point, share);
    const { side, along, front } = share < 0.5 ? a : b;
    position.setXYZ(corner, ...spot.addScaledVector(side, x).addScaledVector(front, z).toArray());
    way.set(0, 0, 0).addScaledVector(side, facing[corner * 3]).addScaledVector(along, facing[corner * 3 + 1]).addScaledVector(front, facing[corner * 3 + 2]);
    normal.setXYZ(corner, way.x, way.y, way.z);
  }
  position.needsUpdate = normal.needsUpdate = true;
  // it is somewhere else now, and three.js measures it again when it wants to know
  mesh.geometry.boundingBox = mesh.geometry.boundingSphere = null;
}

const numbersOf = attribute => Float32Array.from({ length: attribute.count * 3 }, (_, at) => attribute.getComponent(Math.floor(at / 3), at % 3));

// Connects what is in the hands to the back: things are [{ side, scene, node }], with the loaded model and the node in the hand
export function connectHoses(torso, things) {
  const hoses = [];
  for (const { side, scene, node: thing } of things) {
    const from = scene.children.find(({ name }) => name === "hose");
    const goesIn = torso?.children.find(({ name }) => name === `torso-hose${side === "right" ? "R" : "L"}`);
    if (!from || !goesIn || !thing) continue;
    // a shape of its own, since every figure bends it in its own way
    const geometry = from.geometry.clone();
    const [straight, facing] = [numbersOf(geometry.attributes.position), numbersOf(geometry.attributes.normal)];
    geometry.setAttribute("position", new THREE.BufferAttribute(straight.slice(), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("normal", new THREE.BufferAttribute(facing.slice(), 3).setUsage(THREE.DynamicDrawUsage));
    const mesh = new THREE.Mesh(geometry, from.material);
    // a loose piece of the torso, and the last of them: see build.js
    mesh.name = `torso-${side === "right" ? 90 : 91}`;
    mesh.castShadow = mesh.receiveShadow = true;
    torso.add(mesh);
    from.updateMatrix();
    const { long, handle, end, stiff, loops, springy } = from.userData;
    hoses.push({ torso, thing, own: from.matrix.clone(), goesIn, mesh, straight, facing, long, handle, end, stiff, loops, springy, start: new THREE.Matrix4() });
  }
  hoses.forEach(bend);
  return hoses;
}

// After the joints were moved
export const bendHoses = figure => figure.hoses?.forEach(bend);

// Their shapes are not shared with other figures, so they go with it
export const forgetHoses = figure => figure.hoses?.forEach(({ mesh }) => mesh.geometry.dispose());
