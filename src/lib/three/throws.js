// What is thrown leaves the hand. While it is gone the hand is empty, until its owner takes another one, or catches it again.
// When it goes and when there is one again is told by the move, in `throws` in poses.js, and how it flies by its `flies`.
import * as THREE from "three";
import { forget, glow, paler } from "./glow.js";
import { MOVES } from "./poses.js";

// how each thing is thrown, by the names of the moves. All others go in a volley, one after another
const THROWN = { boomerang: "fetch", banana: "throw", dynamite: "throw" };
export const throwOf = item => THROWN[item] ?? "volley";
// what goes off where it comes down
const EXPLODES = new Set(["dynamite"]);

// The things in its hands that can be thrown: [{ side, name, node, size, middle, flat }]
//   inHands   as in figures.js: [{ side, name, use, node }]
export function throwablesOf(inHands) {
  return inHands.filter(({ use }) => use === "throw").map(looseOf);
}

// The same of anything in a hand
export function looseOf({ side, name, node }) {
  const box = boxOf(node);
  const size = box.getSize(new THREE.Vector3());
  const thinnest = Math.min(size.x, size.y, size.z);
  // it spins about the way it is thin, like a plate
  const flat = new THREE.Vector3(...[size.x, size.y, size.z].map(each => (each === thinnest ? 1 : 0)));
  const middle = box.getCenter(new THREE.Vector3());
  // the side away from the hand is its front, and goes up: the star of a shield, not its handle
  if (middle.dot(flat) < 0) flat.negate();
  return { side, name, node, size: node.scale.clone(), middle, flat };
}

// around it, as seen from itself
function boxOf(node) {
  const box = new THREE.Box3();
  const walk = (each, matrix) => {
    if (each.isMesh) {
      each.geometry.computeBoundingBox();
      box.union(each.geometry.boundingBox.clone().applyMatrix4(matrix));
    }
    for (const child of each.children) {
      child.updateMatrix();
      walk(child, matrix.clone().multiply(child.matrix));
    }
  };
  walk(node, new THREE.Matrix4());
  return box;
}

// ---------- in the air ----------
// Each says where it is after so many seconds: `place` in studs of the scene to the side, up and forward from where it left, and how
// far it turned. Null once it is over

const UP = new THREE.Vector3(0, 1, 0);
const ASIDE = new THREE.Vector3(1, 0, 0);
// a figure is about 4 high
const SPEED = 21;
const FAR = 15;
// the later ones of a volley go a little to the side: nobody hits with all of them
const STRAYS = [0, 0.1, -0.05];
const GRAVITY = 24;
const LOBBED = { up: 4.2, forward: 10 };
const LIES = 0.9;
const VANISHES = 0.2;
// how far a boomerang goes, forward and to the side
const ROUND = { forward: 6.5, aside: 2.4 };

const shrinks = (left, over) => THREE.MathUtils.clamp(left / over, 0, 1);

export const FLIGHTS = {
  straight(age, { count }) {
    const far = age * SPEED;
    if (far > FAR) return null;
    const stray = STRAYS[count % STRAYS.length];
    return { place: [far * stray, far * 0.02, far], turned: age * 26, size: shrinks(FAR - far, 3) };
  },
  // over their head, end over end, and it bounces once
  lobbed(age, { height, explodes }) {
    const { up, forward } = LOBBED;
    const lands = (up + Math.sqrt(up * up + 2 * GRAVITY * height)) / GRAVITY;
    if (age < lands) return { place: [0, up * age - (GRAVITY / 2) * age * age, forward * age], turned: age * 13, size: 1 };
    const after = age - lands;
    if (explodes) return after < BLASTS ? { place: [0, -height, forward * lands], turned: 0, size: 0, blast: after / BLASTS } : null;
    if (after > LIES) return null;
    const hop = Math.min(after, 0.25);
    return { place: [0, -height + 3 * hop - 12 * hop * hop, forward * lands + 3 * hop], turned: lands * 13 + hop * 6, size: shrinks(LIES - after, VANISHES) };
  },
  // out on one side and back on the other, to wherever the hand is by then
  returns(age, { gone, side }) {
    const t = age / gone;
    if (t >= 1) return null;
    return { place: [side * Math.sin(t * Math.PI * 2) * ROUND.aside, Math.sin(t * Math.PI) * 0.5, Math.sin(t * Math.PI) * ROUND.forward], turned: age * 24, size: 1, home: t };
  }
};
const BLASTS = 0.4;
const FIRE = new THREE.Color("#ff8a1f");

const place = new THREE.Vector3();
const heading = new THREE.Quaternion();
const spin = new THREE.Quaternion();
export const middleOf = ({ node, middle }, into) => into.copy(middle).applyMatrix4(node.matrixWorld);

// A copy of a thing in a hand that is in none: what turns about its middle, and as large. With `lies` it is flat, like a plate
export function loosen(thing, lies) {
  const model = thing.node.clone(true);
  model.visible = true;
  model.scale.copy(thing.size);
  model.quaternion.identity();
  model.position.copy(thing.middle).multiply(thing.size).negate();
  const holder = new THREE.Group();
  const level = new THREE.Group();
  if (lies) level.quaternion.setFromUnitVectors(thing.flat, UP);
  level.add(model);
  holder.add(level);
  thing.node.parent.getWorldScale(holder.scale);
  return holder;
}

function letGo(thing, { root }, { flies, leaves, again }, count, seconds) {
  // it lies flat unless it goes end over end
  const holder = loosen(thing, flies !== "lobbed");
  const from = middleOf(thing, new THREE.Vector3());
  const explodes = EXPLODES.has(thing.name);
  const flash = explodes ? [glow(FIRE), glow(paler(FIRE, 0.75))] : [];
  root.parent.add(holder, ...flash);
  return { thing, holder, flash, from, scale: holder.scale.x, way: root.getWorldQuaternion(new THREE.Quaternion()), began: seconds, flies, about: { count, explodes, height: Math.max(0.1, from.y - 0.12), gone: again - leaves, side: thing.side === "right" ? -1 : 1 } };
}

// Moves one on. Returns whether it is still there
function fly({ thing, holder, flash, from, scale, way, began, flies, about }, seconds) {
  const now = FLIGHTS[flies](seconds - began, about);
  if (!now) return false;
  holder.position.copy(from);
  if (now.home) holder.position.lerp(middleOf(thing, place), now.home);
  holder.position.add(place.set(...now.place).applyQuaternion(way));
  spin.setFromAxisAngle(flies === "lobbed" ? ASIDE : UP, now.turned);
  holder.quaternion.copy(heading.copy(way)).multiply(spin);
  holder.scale.setScalar(Math.max(1e-3, now.size * scale));
  flash.forEach((each, inner) => {
    each.visible = now.blast !== undefined;
    if (!each.visible) return;
    each.position.copy(holder.position).addScaledVector(UP, 0.4 + now.blast);
    each.material.opacity = (1 - now.blast) ** 1.5;
    each.scale.setScalar((inner ? 2 : 4.5) * (0.5 + now.blast ** 0.5));
  });
  return true;
}

const clear = ({ holder, flash }) => {
  // its shape is shared with the one in the hand
  holder.removeFromParent();
  flash.forEach(forget);
};

// ---------- on a stage ----------

// how long another one takes to be there, in seconds
const APPEARS = 0.1;

export function takeUp(figure) {
  if (!figure.throwables?.length) return;
  figure.throwing = { things: figure.throwables.map(each => ({ ...each, size: each.node.scale.clone() })), flying: [], move: null, count: 0 };
}

// It leaves the stage, or falls to pieces: what it threw goes, and it has it in its hand again
export function putDown(figure) {
  const { throwing } = figure;
  if (!throwing) return;
  throwing.flying.forEach(clear);
  for (const { node, size } of throwing.things) Object.assign(node, { visible: true }).scale.copy(size);
  figure.throwing = null;
}

// How much there is of what is thrown in the hand, from 0 to 1, so long after the move began
export function inHandAt(throws, elapsed) {
  const last = throws.findLast(([leaves]) => elapsed >= leaves);
  return last ? shrinks(elapsed - last[1], APPEARS) : 1;
}

// Lets go of what somebody on a stage throws, after they were moved
//   actor   as in stage.js
export function throwThings(actor, seconds) {
  const { root, throwing, weapon } = actor.figure;
  if (!throwing) return;
  const { throws, flies } = MOVES[actor.move] ?? {};
  if (!throws || throwing.move !== actor.began) Object.assign(throwing, { move: throws ? actor.began : null, count: 0 });
  const elapsed = throws ? seconds - actor.began : 0;
  const own = throwing.things.filter(({ side }) => weapon?.hand === "both" || weapon?.hand === side);
  root.updateWorldMatrix(true, true);
  while (throws && throwing.count < throws.length && elapsed >= throws[throwing.count][0]) {
    const [leaves, again] = throws[throwing.count];
    for (const thing of own) throwing.flying.push(letGo(thing, actor.figure, { flies, leaves, again }, throwing.count, seconds));
    throwing.count += 1;
  }
  const there = throws ? inHandAt(throws, elapsed) : 1;
  for (const { node, size } of own) {
    node.visible = there > 0;
    node.scale.copy(size).multiplyScalar(Math.max(1e-3, there));
  }
  throwing.flying = throwing.flying.filter(each => fly(each, seconds) || clear(each));
}
