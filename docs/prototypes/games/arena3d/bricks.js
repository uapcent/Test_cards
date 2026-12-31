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

// a stud with a slanted rim, from its outline. There are more than two thousand, so it has as few corners as still look round
const studShape = (() => {
  const [radius, height, rim] = [0.15, 0.1, 0.02];
  const outline = [[radius, 0], [radius, height - rim], [radius - rim, height], [0, height]];
  return new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), 8);
})();
const roundShape = new THREE.CylinderGeometry(0.235, 0.235, PLATE, 20).translate(0, PLATE / 2, 0);

const plastic = () => new THREE.MeshStandardMaterial({ roughness: 0.32 });
const clear = () => new THREE.MeshStandardMaterial({ roughness: 0.08, transparent: true, opacity: 0.62, depthWrite: false });

// Collects bricks, and draws them with build(). A brick is { at, size, high, color, studs, clear, round, turn }:
//   at      the middle of its underside
//   size    [studs along x, studs along z]
//   high    in plates: 1 is a plate or a tile, 3 a brick
//   studs   false for a tile
export function createBricks() {
  const bodies = new Map();
  const studs = { plastic: [], clear: [] };
  const matrix = new THREE.Matrix4();
  const none = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);

  return {
    add({ at, size = [1, 1], high = 1, color, studs: hasStuds = true, clear: seen = false, round = false, turn = none }) {
      const key = `${round ? "round" : size.join("x")}-${high}-${seen}`;
      if (!bodies.has(key)) bodies.set(key, { size, high, seen, round, all: [] });
      const place = matrix.compose(new THREE.Vector3(...at), turn, one).clone();
      bodies.get(key).all.push({ place, color });
      if (!hasStuds) return;
      for (let x = 0; x < size[0]; x++)
        for (let z = 0; z < size[1]; z++) {
          const spot = new THREE.Matrix4().makeTranslation((x - (size[0] - 1) / 2) * STUD, high * PLATE, (z - (size[1] - 1) / 2) * STUD);
          studs[seen ? "clear" : "plastic"].push({ place: spot.premultiply(place), color });
        }
    },
    build() {
      const group = new THREE.Group();
      const looks = { true: clear(), false: plastic() };
      const draw = (shape, seen, all) => {
        if (!all.length) return;
        const mesh = new THREE.InstancedMesh(shape, looks[seen], all.length);
        all.forEach(({ place, color }, index) => {
          mesh.setMatrixAt(index, place);
          mesh.setColorAt(index, new THREE.Color(color));
        });
        mesh.castShadow = !seen && shape !== studShape;
        mesh.receiveShadow = true;
        group.add(mesh);
      };
      for (const { size, high, seen, round, all } of bodies.values()) {
        const [width, tall, deep] = [size[0] * STUD - GAP, high * PLATE - GAP / 2, size[1] * STUD - GAP];
        draw(round ? roundShape : new RoundedBoxGeometry(width, tall, deep, 1, EDGE).translate(0, tall / 2, 0), seen, all);
      }
      draw(studShape, false, studs.plastic);
      draw(studShape, true, studs.clear);
      return group;
    }
  };
}
