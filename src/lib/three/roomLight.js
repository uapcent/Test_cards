// The light of a room that a stage's figures reflect. Making it needs shaders of its own, and the page stands still until
// the graphics card has those, unless they were asked for before.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const BLUR = 0.04;

export function createRoomLight(renderer) {
  let target = null;
  let warming = null;

  // What is drawn to make it, without drawing it: the renderer is one that only takes note
  function rehearse() {
    const drawn = new Map();
    const noting = Object.assign(Object.create(renderer), {
      setRenderTarget() {},
      render(scene) {
        // the same box is drawn with one material after another
        if (scene.isMesh) drawn.set(scene.material, new THREE.Mesh(scene.geometry, scene.material));
        else drawn.set(scene, scene);
      }
    });
    const generator = new THREE.PMREMGenerator(noting);
    generator.fromScene(new RoomEnvironment(), BLUR).dispose();
    return { generator, scenes: [...drawn.values()] };
  }

  async function warmUp(camera) {
    const { generator, scenes } = rehearse();
    // a shader also depends on what it draws into: these are for a texture of this kind
    const into = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    renderer.setRenderTarget(into);
    const ready = scenes.map(scene => renderer.compileAsync(scene, camera));
    renderer.setRenderTarget(null);
    await Promise.all(ready);
    into.dispose();
    return () => generator.dispose();
  }

  return {
    // Asks for the shaders in the background
    prepare: camera => (warming ??= target ? Promise.resolve(() => {}) : warmUp(camera)),
    // The light itself, at once
    texture() {
      if (!target) {
        const generator = new THREE.PMREMGenerator(renderer);
        target = generator.fromScene(new RoomEnvironment(), BLUR);
        generator.dispose();
        // not before now, or its shaders would go with it
        warming?.then(done => done());
      }
      return target.texture;
    },
    dispose: () => target?.dispose()
  };
}
