// A minifigure being built, the way the LEGO games do it: its pieces drop and bounce on the
// floor, then hop up one after another and click into place, from the feet to the hair.
import * as THREE from "three";
import { SKULL } from "./faces.js";
import { applyPose } from "./poses.js";

// In seconds. A piece falls, waits its turn hopping on the spot, flies, and is pressed home.
const DROP = 0.42;
const DROP_GAP = 0.045;
const FIRST = 1.15;
const FLIGHT = 0.36;
const PRESS = 0.09;
// from one piece to the next: it picks up speed, but the last one is waited for
const GAP = [0.3, 0.17];
const BEFORE_LAST = 0.3;
// with more pieces than this, as in something built from bricks, they follow each other faster
const MANY = 40;
// out of a pack, all of them lie there for a moment before the first one goes
const LIE = 1.15;

const STUDS = 30;
const GRAVITY = 14;

const ORDER = ["legR", "legL", "hips", "torso", "armR", "armL", "armR2", "armL2", "handR", "handL", "handR2", "handL2", "head"];
// where a piece comes from on its last stretch: arms from their side, hands from the front
const APPROACH = { armR: [-1, 0, 0], armR2: [-1, 0, 0], armL: [1, 0, 0], armL2: [1, 0, 0], handR: [0, 0, 1], handL: [0, 0, 1], handR2: [0, 0, 1], handL2: [0, 0, 1] };

const isPiece = name => ORDER.includes(name.split("-")[0]);

// "torso-1" is armour on the torso: after the arms, before the head. What is under a leg, such as
// the bricks of a stilt, comes before that leg. However many there are, they stay in their bone's place
function rankOf(name) {
  const [bone, loose] = name.split("-");
  if (bone === "torso" && loose) return ORDER.indexOf("head") - 0.5 + 0.005 * loose;
  const among = loose ? loose / (Number(loose) + 10) : 0;
  return ORDER.indexOf(bone) + among - (loose && bone.startsWith("leg") ? 1 : 0);
}

const ease = t => t * t * (3 - 2 * t);
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

// Three bounces, each lower, ending on the floor. From 1 (where it starts) to 0.
function bounce(t) {
  if (t < 1) return 1 - t * t;
  if (t < 1.8) return 0.16 * (1 - ((t - 1.4) / 0.4) ** 2);
  if (t < 2.2) return 0.04 * (1 - ((t - 2) / 0.2) ** 2);
  return 0;
}

// Takes a figure that is not on the stage yet apart there: { group, pieces, together }. The pieces are
// { name, holder, size, home }, from the feet to the hair, each in a holder in the group that moves and turns about the
// piece's own middle, and `home` is where that goes. together() makes it one figure again, not on the stage yet.
function takeApart({ scene }, figure) {
  // whoever was stretched goes back to size first, or the pieces would be as long as they were
  if (figure.limbs) applyPose(figure, {});
  scene.add(figure.root);
  figure.root.updateMatrixWorld(true);

  const nodes = [];
  figure.root.traverse(node => {
    // A mesh of several materials is loaded as a group of meshes. A bone without any shape of
    // its own, as when all of it is bricks, is no piece. A brick with two faces has one below it for each
    if (isPiece(node.name) && (node.isMesh || node.children.some(child => (child.isMesh || child.name === SKULL || child.userData.face) && !isPiece(child.name)))) nodes.push(node);
  });
  const homes = nodes.map(node => ({ node, parent: node.parent, position: node.position.clone(), quaternion: node.quaternion.clone() }));

  const group = new THREE.Group();
  scene.add(group);
  // children first, or an arm would come along with the torso
  const pieces = [...nodes].reverse().map(node => {
    scene.attach(node);
    const box = new THREE.Box3().setFromObject(node);
    const size = box.getSize(new THREE.Vector3());
    // each turns about its own middle
    const holder = new THREE.Group();
    box.getCenter(holder.position);
    group.add(holder);
    holder.attach(node);
    return { name: node.name, holder, size, home: holder.position.clone() };
  });
  pieces.sort((a, b) => rankOf(a.name) - rankOf(b.name));

  function together() {
    // parents first
    for (const { node, parent, position, quaternion } of homes) {
      parent.add(node);
      node.position.copy(position);
      node.quaternion.copy(quaternion);
      node.scale.setScalar(1);
    }
    scene.remove(group);
  }
  return { group, pieces, together };
}

// Puts a figure that is not on the stage yet together there, from pieces that drop on the floor.
//   mouth()                   where they fall from, if it is not from above: the mouth of a pack. They scatter from there,
//                             and only then is it built
//   onEmpty()                 the last piece has left that
//   spread                    how much further they scatter than those of a minifigure
//   onDrop()                  a piece touches the floor
//   onPlace(number, isLast)   a piece is pressed home
//   onBuilt(actor)            the figure is whole, and an ordinary one on the stage from here on
// Returns a function that stops it.
export function buildUp(stage, figure, { mouth, spread = 1, onEmpty, onDrop, onPlace, onBuilt }) {
  const { scene } = stage;
  const { group, pieces, together } = takeApart(stage, figure);

  const pace = Math.min(1, MANY / pieces.length);
  let start = mouth ? (pieces.length - 1) * DROP_GAP * pace + LIE : FIRST;
  pieces.forEach((piece, index) => {
    const share = pieces.length > 1 ? index / (pieces.length - 1) : 1;
    const isLast = index === pieces.length - 1;
    piece.start = start + (isLast ? BEFORE_LAST : 0);
    start = piece.start + (GAP[0] + (GAP[1] - GAP[0]) * share) * pace;
    // spread round the middle, a little in front, by the golden angle so none lie on another
    const angle = index * 2.4 + 0.6;
    const reach = (1.5 + 1.5 * Math.sqrt((index + 0.5) / pieces.length)) * spread;
    // on its back if that is flatter
    const flat = piece.size.z < piece.size.y;
    piece.floor = new THREE.Vector3(Math.cos(angle) * reach, (flat ? piece.size.z : piece.size.y) / 2, Math.sin(angle) * reach * 0.8 + 0.4);
    piece.lying = new THREE.Quaternion().setFromEuler(new THREE.Euler(flat ? -Math.PI / 2 : 0, Math.random() * 6.3, 0, "YXZ"));
    piece.tumbling = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
    piece.dropAt = index * DROP_GAP * pace;
    piece.away = new THREE.Vector3(...(APPROACH[piece.name] ?? [0, 1, 0])).multiplyScalar(0.55);
    piece.pose = null;
  });

  const spin = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const upright = new THREE.Quaternion();
  let began = null;
  let knock = -1;
  let placed = 0;
  let studs = null;

  function placePiece(piece, seconds) {
    const { holder } = piece;
    const flight = (seconds - piece.start) / FLIGHT;
    if (flight < 0) {
      // falling, then restless until its turn
      const fallen = (seconds - piece.dropAt) / DROP;
      holder.visible = fallen > 0;
      if (mouth && fallen > 0 && !piece.from) {
        piece.from = mouth();
        if (piece === pieces[pieces.length - 1]) onEmpty?.();
      }
      if (fallen >= 1 && !piece.dropped) {
        piece.dropped = true;
        onDrop?.();
      }
      const waiting = Math.max(0, fallen - 2.2);
      const hop = Math.abs(Math.sin(waiting * 3.2 + piece.start * 7)) * Math.min(0.2, waiting * 0.1);
      holder.position.copy(piece.floor);
      holder.position.y += bounce(Math.max(0, fallen)) * (piece.from ? piece.from.y - piece.floor.y : 6) + hop;
      if (piece.from) {
        // away from the mouth, and on with every bounce
        const across = clamp(fallen / 1.8);
        holder.position.x = THREE.MathUtils.lerp(piece.from.x, piece.floor.x, across);
        holder.position.z = THREE.MathUtils.lerp(piece.from.z, piece.floor.z, across);
      }
      holder.quaternion.copy(piece.tumbling).slerp(piece.lying, ease(clamp(fallen / 1.8)));
      if (hop) holder.quaternion.multiply(spin.setFromAxisAngle(up, Math.sin(waiting * 3.2) * 0.25));
      return;
    }
    piece.pose ??= { position: holder.position.clone(), quaternion: holder.quaternion.clone() };
    if (flight < 1) {
      // in an arc to just off its place, turning once on the way
      const t = ease(flight);
      holder.position.copy(piece.pose.position).lerp(spot.copy(piece.home).add(piece.away), t);
      holder.position.y += Math.sin(flight * Math.PI) * 0.9;
      holder.quaternion.copy(piece.pose.quaternion).slerp(upright, t).multiply(spin.setFromAxisAngle(up, (1 - t) * Math.PI * 2));
      return;
    }
    const press = clamp((seconds - piece.start - FLIGHT) / PRESS);
    holder.quaternion.identity();
    holder.position.copy(piece.home).addScaledVector(piece.away, 1 - press * press);
    if (press === 1 && !piece.placed) {
      piece.placed = true;
      knock = seconds;
      placed += 1;
      onPlace?.(placed - 1, placed === pieces.length);
    }
  }
  const spot = new THREE.Vector3();

  function whole() {
    together();
    studs = burst(scene);
    onBuilt?.(stage.add(figure));
  }

  const stop = stage.onFrame((camera, seconds, delta) => {
    began ??= seconds;
    if (studs) return studs(Math.min(delta, 0.05));
    for (const piece of pieces) placePiece(piece, seconds - began);
    // everything standing takes the knock of each new piece
    const since = seconds - began - knock;
    group.position.y = knock < 0 ? 0 : -0.07 * Math.exp(-since * 16) * Math.cos(since * 40);
    if (placed === pieces.length) whole();
    return true;
  });
  return () => {
    stop();
    scene.remove(group);
    if (!studs) scene.remove(figure.root);
  };
}

// The coins of the LEGO games, flying out of a finished figure. Returns what moves them, which says whether there are any left
function burst(scene) {
  const group = new THREE.Group();
  const shape = new THREE.CylinderGeometry(0.15, 0.15, 0.07, 20);
  const knob = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16).translate(0, 0.055, 0);
  const materials = ["#ffc21a", "#ffc21a", "#dfe5ee", "#2f7dff"].map(color => new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.25 }));
  const coins = Array.from({ length: STUDS }, (_, index) => {
    const coin = new THREE.Group();
    const material = materials[index % materials.length];
    coin.add(new THREE.Mesh(shape, material), new THREE.Mesh(knob, material));
    coin.children.forEach(mesh => (mesh.castShadow = true));
    const angle = (index / STUDS) * Math.PI * 2 + Math.random() * 0.4;
    const push = 1.8 + Math.random() * 2.6;
    coin.position.set(Math.cos(angle) * 0.5, 1.6 + Math.random(), Math.sin(angle) * 0.5);
    group.add(coin);
    return {
      coin,
      speed: new THREE.Vector3(Math.cos(angle) * push, 4 + Math.random() * 3.5, Math.sin(angle) * push),
      turn: new THREE.Vector3(Math.random() * 12, 0, Math.random() * 12)
    };
  });
  scene.add(group);

  let age = 0;
  return delta => {
    age += delta;
    if (!group.parent) return false;
    if (age > 2) {
      scene.remove(group);
      shape.dispose();
      knob.dispose();
      materials.forEach(material => material.dispose());
      return false;
    }
    for (const { coin, speed, turn } of coins) {
      speed.y -= GRAVITY * delta;
      coin.position.addScaledVector(speed, delta);
      if (coin.position.y < 0.08 && speed.y < 0) {
        coin.position.y = 0.08;
        speed.multiplyScalar(0.5);
        speed.y *= -1;
        turn.multiplyScalar(0.4);
      }
      coin.rotation.x += turn.x * delta;
      coin.rotation.z += turn.z * delta;
      coin.scale.setScalar(clamp((2 - age) / 0.4, 0.001));
    }
    return true;
  };
}
