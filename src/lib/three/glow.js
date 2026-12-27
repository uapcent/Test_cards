// What everything that shines on the figures has in common: thrusters and repulsors (jets.js), lightsabers
// (sabers.js) and what guns shoot (shots.js).
import * as THREE from "three";

// for a material of light: it is added to what is behind it, and hides nothing
export const shines = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };

// The colour of the light in a piece of plastic. As bright as it gets, since the plastic itself is dark in some colours,
// and never so pale that its light looks white: `deep` is how far apart its strongest and weakest part are at least
export function colourOf({ geometry, material }, deep = 0.72) {
  const { color } = geometry.attributes;
  const colour = color ? new THREE.Color(color.getX(0), color.getY(0), color.getZ(0)) : material.color.clone();
  const most = Math.max(colour.r, colour.g, colour.b, 0.01);
  const least = Math.min(colour.r, colour.g, colour.b);
  const spread = (most - least) / most;
  const deeper = spread > 0.02 && spread < deep ? deep / spread : 1;
  for (const part of ["r", "g", "b"]) colour[part] = 1 - (1 - colour[part] / most) * deeper;
  return colour;
}

export const paler = (colour, by) => colour.clone().lerp(new THREE.Color(1, 1, 1), by);

// bright in the middle and nothing at the edge
const SPOT = 64;
export const spot = new THREE.DataTexture(
  Uint8Array.from({ length: SPOT * SPOT * 4 }, (_, at) => {
    if (at % 4 < 3) return 255;
    const pixel = Math.floor(at / 4);
    const away = Math.hypot((pixel % SPOT) + 0.5 - SPOT / 2, Math.floor(pixel / SPOT) + 0.5 - SPOT / 2) / (SPOT / 2);
    return 255 * Math.max(0, 1 - away) ** 2;
  }),
  SPOT,
  SPOT
);
spot.magFilter = spot.minFilter = THREE.LinearFilter;
spot.needsUpdate = true;

export function glow(colour) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ ...shines, map: spot, color: colour, opacity: 0 }));
  sprite.renderOrder = 3;
  return sprite;
}

// ---------- a streak of light, like a blade or a bolt ----------

const square = new THREE.BufferGeometry();
square.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
square.setIndex([0, 1, 2, 0, 2, 3]);

// A square that is always turned to the eye and covers the streak from any side. For each point on it: how near the line
// of sight comes to it, so it has round ends and is right seen from the tip too
const streakVertex = `
  uniform float from;
  uniform float to;
  uniform float reach;
  varying vec3 seen;
  varying vec3 start;
  varying vec3 end;
  void main() {
    start = (modelViewMatrix * vec4(0.0, from, 0.0, 1.0)).xyz;
    end = (modelViewMatrix * vec4(0.0, to, 0.0, 1.0)).xyz;
    vec3 eye = normalize(-(start + end) * 0.5);
    vec3 side = cross(end - start, eye);
    side = length(side) > 0.001 ? normalize(side) : normalize(cross(vec3(0.0, 1.0, 0.0), eye));
    vec3 along = cross(eye, side);
    along *= dot(along, end - start) < 0.0 ? -1.0 : 1.0;
    seen = mix(start, end, position.y) + (side * position.x + along * (position.y * 2.0 - 1.0)) * reach;
    gl_Position = projectionMatrix * vec4(seen, 1.0);
  }
`;
const streakFragment = `
  uniform vec3 colour;
  uniform vec3 core;
  uniform float reach;
  uniform float white;
  uniform float power;
  varying vec3 seen;
  varying vec3 start;
  varying vec3 end;
  void main() {
    vec3 sight = normalize(seen);
    vec3 line = end - start;
    float across = dot(sight, line);
    float at = (dot(sight, start) * across - dot(line, start)) / max(dot(line, line) - across * across, 0.0001);
    float away = length(cross(sight, start + line * clamp(at, 0.0, 1.0)));
    float middle = 1.0 - smoothstep(white * 0.25, white, away);
    float halo = pow(max(0.0, 1.0 - away / reach), 2.6);
    gl_FragColor = vec4(mix(colour, core, middle), clamp((halo * 0.75 + middle * 0.7) * power, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`;

// It lies along y, seen from what it is put in. `from`, `to` and `power` are uniforms that change
//   reach   how far its light reaches from the middle
//   white   how thick its white middle is
export function streak({ colour, from, to, reach, white }) {
  const uniforms = {
    colour: { value: colour },
    core: { value: paler(colour, 0.85) },
    from: { value: from },
    to: { value: to },
    reach: { value: reach },
    white: { value: white },
    power: { value: 0 }
  };
  const mesh = new THREE.Mesh(square, new THREE.ShaderMaterial({ ...shines, uniforms, vertexShader: streakVertex, fragmentShader: streakFragment, side: THREE.DoubleSide }));
  // the square itself is somewhere else
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

// ---------- plastic that shines ----------

// Has pieces of plastic shine themselves, each in a material of its own, since the loaded ones are shared
export const lightUp = (meshes, colour) =>
  meshes.map(mesh => {
    const before = mesh.material;
    mesh.material = before.clone();
    mesh.material.emissive?.copy(colour);
    return { mesh, before };
  });

export function dim(plastic) {
  for (const { mesh, before } of plastic) {
    mesh.material.dispose();
    mesh.material = before;
  }
}

// Takes something made for one figure away for good. Shapes that are shared stay
export function forget(each) {
  each.removeFromParent();
  each.material.dispose();
}
