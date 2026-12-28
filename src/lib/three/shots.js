// What guns shoot: a flash at the muzzle, and a bolt that flies on until it is out of sight. Which gun shoots what is in
// data/shots.yaml. Where the muzzle is comes from the shape of the gun.
import * as THREE from "three";
import { SHOTS } from "../shiningItems.js";
import { forget, glow, paler, streak } from "./glow.js";

// how much of the front of a gun counts as its muzzle
const FRONT = 0.06;
const AXES = ["x", "y", "z"];

// the moves in which guns go off
const SHOOTS = new Set(["shoot", "shootLow"]);

// Where a gun ends at the front, seen from the thing in the hand: its front is to +z, or up for one shot from the hip
export function muzzleOf(node, along = "z") {
  const corners = [];
  const corner = new THREE.Vector3();
  const walk = (each, matrix) => {
    const { position } = (each.isMesh && each.geometry.attributes) || {};
    for (let at = 0; at < (position?.count ?? 0); at++) corners.push(corner.fromBufferAttribute(position, at).applyMatrix4(matrix).clone());
    for (const child of each.children) {
      child.updateMatrix();
      walk(child, matrix.clone().multiply(child.matrix));
    }
  };
  walk(node, new THREE.Matrix4());
  if (corners.length === 0) return null;
  const front = corners.reduce((most, corner) => Math.max(most, corner[along]), -Infinity);
  const middle = new THREE.Box3().setFromPoints(corners.filter(corner => corner[along] > front - FRONT)).getCenter(new THREE.Vector3());
  return middle.setComponent(AXES.indexOf(along), front);
}

// The guns in its hands that shoot something: [{ side, node, muzzle, along, bullet, colours }]
//   inHands   as in figures.js: [{ side, name, use, node }]
//   shotOf    what an item shoots, as in src/data/shots.js
export function gunsOf(inHands, shotOf) {
  return inHands.flatMap(({ side, name, use, node }) => {
    const along = use === "hip" ? "y" : "z";
    const shot = shotOf(name);
    const muzzle = shot && muzzleOf(node, along);
    return muzzle ? [{ side, node, muzzle, along, bullet: shot.bullet, colours: shot.colours.map(colour => new THREE.Color(colour)) }] : [];
  });
}

// ---------- in the air ----------

const POWDER = new THREE.Color("#ffb347");
//   long, reach, white   the bolt: its length, how far its light reaches, and how thick its white middle is
//   speed                in studs of the scene a second: a figure is about 4 high
//   flash                how large the flash is
const BOLT = { long: 0.85, reach: 0.42, white: 0.1, speed: 26, flash: 1.9 };
const BULLET = { long: 0.7, reach: 0.15, white: 0.035, speed: 46, flash: 1.5 };
// how far one flies, and over how much of the end it fades
const FLIES = 16;
const FADES = 5;
// how long a flash is seen, in seconds
const FLASHES = 0.11;

// How many of the shots of a move have gone off by then
export const shotsBy = elapsed => (elapsed === null ? 0 : SHOTS.filter(when => elapsed >= when).length);

const UP = new THREE.Vector3(0, 1, 0);

function shoot(gun, scene, seconds) {
  const { node, muzzle, along, bullet, colours } = gun;
  const kind = bullet ? BULLET : BOLT;
  const colour = bullet ? POWDER : colours[gun.shot % colours.length];
  gun.shot += 1;
  const from = muzzle.clone().applyMatrix4(node.matrixWorld);
  const way = new THREE.Vector3().setFromMatrixColumn(node.matrixWorld, AXES.indexOf(along)).normalize();
  const bolt = streak({ colour, from: 0, to: 0, reach: kind.reach, white: kind.white });
  bolt.quaternion.setFromUnitVectors(UP, way);
  bolt.position.copy(from);
  const flash = [glow(colour), glow(paler(colour, 0.8))];
  for (const each of flash) each.position.copy(from).addScaledVector(way, 0.08);
  // they stay behind when the arm goes up, and the bolt flies on by itself
  scene.add(bolt, ...flash);
  return { bolt, flash, from, way, kind, began: seconds };
}

// Moves one on. Returns whether anything of it can still be seen
function fly({ bolt, flash, from, way, kind, began }, seconds) {
  const age = seconds - began;
  const far = age * kind.speed;
  // it comes out of the muzzle, instead of being there at once
  const { uniforms } = bolt.material;
  uniforms.to.value = Math.min(far, kind.long);
  bolt.position.copy(from).addScaledVector(way, Math.max(0, far - kind.long));
  // nothing goes through the floor
  const above = bolt.position.y > 0.05;
  uniforms.power.value = above ? THREE.MathUtils.clamp((FLIES - far) / FADES, 0, 1) : 0;
  bolt.visible = uniforms.power.value > 0;
  const left = Math.max(0, 1 - age / FLASHES);
  flash.forEach((each, inner) => {
    each.visible = left > 0;
    each.material.opacity = left ** 1.5;
    each.scale.setScalar(kind.flash * (inner ? 0.45 : 1) * (1.25 - 0.5 * left));
  });
  return bolt.visible || left > 0;
}

// ---------- on a stage ----------

// Loads the guns of a figure that is in the scene. Nothing is seen until it shoots
export function loadGuns(figure) {
  if (!figure.guns?.length) return;
  figure.loaded = { guns: figure.guns.map(gun => ({ ...gun, shot: 0 })), flying: [], fired: 0, move: null };
}

const clear = ({ bolt, flash }) => [bolt, ...flash].forEach(forget);

// It leaves the stage, or falls to pieces, and what it shot goes with it
export function unloadGuns(figure) {
  figure.loaded?.flying.forEach(clear);
  figure.loaded = null;
}

// Lets the guns of somebody on a stage go off when they shoot, after they were moved
//   actor   as in stage.js
export function fireGuns(actor, seconds) {
  const { root, loaded, weapon } = actor.figure;
  if (!loaded) return;
  const elapsed = SHOOTS.has(actor.move) ? seconds - actor.began : null;
  // another move, or the same once more
  if (elapsed === null || loaded.move !== actor.began) Object.assign(loaded, { move: elapsed === null ? null : actor.began, fired: 0 });
  if (shotsBy(elapsed) > loaded.fired) {
    loaded.fired = shotsBy(elapsed);
    root.updateWorldMatrix(true, true);
    for (const gun of loaded.guns) if (weapon?.hand === "both" || weapon?.hand === gun.side) loaded.flying.push(shoot(gun, root.parent, seconds));
  }
  loaded.flying = loaded.flying.filter(each => fly(each, seconds) || clear(each));
}
