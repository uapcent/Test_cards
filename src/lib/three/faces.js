// Heads with two faces. The skull turns under the hair or the helmet, which stay as they are, so the other face
// needs no model of its own. Which face is in front and which is for fighting is in data/faces.yaml.
import * as THREE from "three";

// the piece of a head that turns; build.js knows it by this too
export const SKULL = "skull";

// Moves that are no fighting: glad ones show the face that is not for fighting, and landing changes nothing
const GLAD = new Set(["cheer", "twirl", "flourish", "raise", "hoist", "salute"]);
const PLAIN = new Set(["land"]);

export const isGlad = move => GLAD.has(move);

// Which face goes with a move, 1 or 2; without a move the one in front
export function faceDuring({ front, fight }, move) {
  if (!move || PLAIN.has(move)) return front;
  return isGlad(move) ? 3 - fight : fight;
}

const angleOf = face => (face === 2 ? Math.PI : 0);
// in radians a second: half a turn is over before a blow lands
const SPEED = 22;
// how long a face, or a visor, stays as in a move after it, in seconds, or a quick one could not be seen
const STAYS = 0.8;

// Puts everything of a head but what is worn on it in a group that can turn. A head of one material is a mesh itself, with
// its hair hanging from it, and gets a joint in its place. Returns the group
export function freeSkull(head) {
  const isWorn = node => node.name.startsWith("head-");
  const skull = new THREE.Group();
  skull.name = SKULL;
  if (!head.isMesh) {
    const own = head.children.filter(node => !isWorn(node));
    if (own.length > 0) skull.add(...own);
    head.add(skull);
    return skull;
  }
  const joint = new THREE.Group();
  joint.name = head.name;
  joint.position.copy(head.position);
  joint.quaternion.copy(head.quaternion);
  head.parent.add(joint);
  const worn = head.children.filter(isWorn);
  if (worn.length > 0) joint.add(...worn);
  head.name = "";
  head.position.set(0, 0, 0);
  head.quaternion.identity();
  skull.add(head);
  joint.add(skull);
  return skull;
}

// Has the face in front at once, before anybody sees it
export function faceFront({ skull, faces }) {
  if (skull) skull.rotation.y = angleOf(faces.front);
}

// Keeps which move somebody on a stage shows, on their face and with their visor
//   actor   as in stage.js; `shows` is the last move and `until` when it is over for them
export function noteMove(actor, seconds) {
  if (actor.move) Object.assign(actor, { shows: actor.move, until: seconds + STAYS });
  else if (seconds > actor.until) actor.shows = null;
}

// Turns the skull of somebody on a stage a little further to the face that goes with what they do
export function turnSkull(actor, delta, calm) {
  const { skull, faces } = actor.figure;
  if (!skull) return;
  const left = angleOf(faceDuring(faces, actor.shows)) - skull.rotation.y;
  skull.rotation.y += calm ? left : Math.sign(left) * Math.min(Math.abs(left), delta * SPEED);
}
