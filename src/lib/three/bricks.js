// Bricks drawn in code, in the measures of real ones. The figures are 40 LDraw units to one of ours, so a stud is 0.5
// from the next, a plate 0.2 high and a brick 0.6. All bricks of one size are drawn at once, and so are all studs.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const STUD = 0.5;
export const PLATE = 0.2;
export const BRICK = 3 * PLATE;
// between two bricks, so that a line is seen there
const GAP = 0.012;
const EDGE = 0.022;

// a stud with a slanted rim, from its outline. There are more than two thousand on a board, so it has as few corners as still
// look round
const STUD_OUTLINE = [[0.15, 0], [0.15, 0.08], [0.13, 0.1], [0, 0.1]];
const makeStud = () => new THREE.LatheGeometry(STUD_OUTLINE.map(([x, y]) => new THREE.Vector2(x, y)), 8);

const SHAPES = {
  // a plate, tile or brick
  box: ([x, z], high) => new RoundedBoxGeometry(x * STUD - GAP, high * PLATE - GAP / 2, z * STUD - GAP, 1, EDGE).translate(0, (high * PLATE - GAP / 2) / 2, 0),
  // too large, or too far away, for its edges to be seen
  slab: ([x, z], high) => new THREE.BoxGeometry(x * STUD - 0.03, high * PLATE, z * STUD - 0.03).translate(0, (high * PLATE) / 2, 0),
  round: ([x], high) => new THREE.CylinderGeometry(x * 0.235, x * 0.235, high * PLATE, 16).translate(0, (high * PLATE) / 2, 0),
  cone: ([x], high) => new THREE.CylinderGeometry(x * 0.07, x * 0.22, high * PLATE, 12).translate(0, (high * PLATE) / 2, 0)
};

const NO_TURN = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);
const colour = new THREE.Color();

// What bricks are made of, for one stage. The shapes and materials are kept, so building anew costs next to nothing.
export function createBrickBox() {
  const shapes = new Map();
  const looks = {
    plastic: new THREE.MeshStandardMaterial({ roughness: 0.32 }),
    // what is not meant to shine, or the plain would be a mirror
    matt: new THREE.MeshStandardMaterial({ roughness: 0.62 }),
    clear: new THREE.MeshStandardMaterial({ roughness: 0.08, transparent: true, opacity: 0.62, depthWrite: false })
  };
  const singles = new Map();
  const shapeOf = (kind, size, high) => {
    const key = `${kind} ${size} ${high}`;
    if (!shapes.has(key)) shapes.set(key, kind === "stud" ? makeStud() : SHAPES[kind](size, high));
    return shapes.get(key);
  };

  return {
    // Bricks as one thing to put in a scene. Each is { at, size, high, color, studs, look, shape, turn }:
    //   at      the middle of its underside
    //   size    [studs along x, studs along z]
    //   high    in plates: 1 is a plate or a tile, 3 a brick
    //   studs   false for a tile
    //   look    plastic, matt or clear
    //   shape   box, slab, round or cone
    build(bricks) {
      const drawn = new Map();
      const put = (kind, size, high, look, place, color) => {
        const key = `${kind} ${size} ${high} ${look}`;
        if (!drawn.has(key)) drawn.set(key, { kind, size, high, look, all: [] });
        drawn.get(key).all.push({ place, color });
      };
      for (const { at, size = [1, 1], high = 1, color, studs = true, look = "plastic", shape = "box", turn = NO_TURN } of bricks) {
        const place = new THREE.Matrix4().compose(new THREE.Vector3(...at), turn, ONE);
        put(shape, size, high, look, place, color);
        if (!studs || shape === "cone") continue;
        for (let x = 0; x < size[0]; x++) {
          for (let z = 0; z < size[1]; z++) {
            const spot = new THREE.Matrix4().makeTranslation((x - (size[0] - 1) / 2) * STUD, high * PLATE, (z - (size[1] - 1) / 2) * STUD);
            put("stud", [1, 1], 1, look, spot.premultiply(place), color);
          }
        }
      }
      const group = new THREE.Group();
      for (const { kind, size, high, look, all } of drawn.values()) {
        const mesh = new THREE.InstancedMesh(shapeOf(kind, size, high), looks[look], all.length);
        all.forEach(({ place, color }, index) => {
          mesh.setMatrixAt(index, place);
          mesh.setColorAt(index, colour.set(color));
        });
        // studs are too small for their shadows to be missed
        mesh.castShadow = look !== "clear" && kind !== "stud" && kind !== "slab";
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      return group;
    },
    // Takes one of those off the graphics card
    clear(group) {
      group?.removeFromParent();
      group?.traverse(node => node.isInstancedMesh && node.dispose());
    },
    // One brick by itself, to fly off
    single({ size = [1, 1], high = 3, color, look = "plastic", shape = "box" }) {
      const key = `${look} ${color}`;
      if (!singles.has(key)) singles.set(key, Object.assign(looks[look].clone(), { color: new THREE.Color(color) }));
      const mesh = new THREE.Mesh(shapeOf(shape, size, high), singles.get(key));
      mesh.castShadow = look !== "clear";
      return mesh;
    },
    dispose() {
      for (const shape of shapes.values()) shape.dispose();
      for (const look of [...Object.values(looks), ...singles.values()]) look.dispose();
    }
  };
}
