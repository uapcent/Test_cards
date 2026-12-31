// The scenery of the arena, as models of real parts (scripts/scenery-builds/, built by `npm run scenery`). Every layer of a model, such as
// the storey of a house, is there as often as it is needed and drawn all at once.
import * as THREE from "three";
import { loadModel } from "../../../lib/three/figures.js";
import { PLATE } from "../../../lib/three/bricks.js";
import { middleOf } from "./scenery.js";

//   onLoad   is told when a model has come: until then, and without it, bricks drawn in code stand in for it
export function createModels(scene, onLoad) {
  const models = new Map();
  let shown = { key: "", group: null };
  let gone = false;

  // The meshes of each layer: { ground: [{ geometry, material, matrix }], ... }
  async function load(name) {
    models.set(name, null);
    try {
      const model = await loadModel(`scenery/${name}`);
      if (gone) return;
      model.updateMatrixWorld(true);
      const layers = {};
      model.children[0].children.forEach(layer => {
        layers[layer.name] = [];
        layer.traverse(({ isMesh, geometry, material, matrixWorld }) => isMesh && layers[layer.name].push({ geometry, material, matrix: matrixWorld.clone() }));
      });
      models.set(name, layers);
      onLoad();
    } catch (error) {
      console.warn(`There is no model of ${name}, so it is drawn in code`, error);
    }
  }

  function clear() {
    shown.group?.removeFromParent();
    shown.group?.children.forEach(mesh => mesh.dispose());
  }

  return {
    // whether a model can be shown. One asked for the first time is fetched
    has(name) {
      if (!models.has(name)) load(name);
      return !!models.get(name);
    },
    // Puts layers of models on the board: [{ model, layer, square, up }], `up` in plates
    show(pieces) {
      const key = JSON.stringify(pieces);
      if (key === shown.key) return false;
      clear();
      const group = new THREE.Group();
      const alike = Map.groupBy(pieces, ({ model, layer }) => `${model} ${layer}`);
      for (const all of alike.values()) {
        for (const { geometry, material, matrix } of models.get(all[0].model)[all[0].layer] ?? []) {
          const mesh = new THREE.InstancedMesh(geometry, material, all.length);
          all.forEach(({ square, up }, index) => {
            const [x, z] = middleOf(square);
            mesh.setMatrixAt(index, new THREE.Matrix4().makeTranslation(x, up * PLATE, z).multiply(matrix));
          });
          mesh.castShadow = !material.transparent;
          mesh.receiveShadow = true;
          group.add(mesh);
        }
      }
      scene.add(group);
      shown = { key, group };
      return true;
    },
    dispose() {
      gone = true;
      clear();
    }
  };
}
