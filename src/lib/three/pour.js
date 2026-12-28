// An open pack over a blaze of light, throwing out what is in it. When that is, is in ../throwShow.js; the pack itself is no
// part of the scene (it is drawn by ../../pages/packs/ThrowShow.jsx), and what it throws moves by itself: the pieces of a
// figure in build.js, a canister in canister.js.
import * as THREE from "three";
import { FIRST, lightAt } from "../throwShow.js";
import { buildUp } from "./build.js";
import { timesFurther } from "./figures.js";
import { glow } from "./glow.js";

const SPARKS = 34;
const GRAVITY = 9;
const EMBER = ["#ff9a2e", "#ffb648", "#ffd68a"];

// What there is to throw for a figure that is not on the stage yet: its pieces, which are then put together
export function figureToPour(stage, figure) {
  const larger = timesFurther(figure);
  return { larger, start: calls => ({ stop: buildUp(stage, figure, { ...calls, spread: larger }) }) };
}

// The throwing. The light is there from the start, and what to throw may come later, in throwOut(). That is
// { start(calls), larger }. The first makes it fall out and returns { stop, finish }; that one, if there is one, puts it there
// at once. The second is how many times larger than a minifigure it is, if it is.
// The calls are these, and two of its own, onEmpty() for when the last of it has left the pack and flash(at) for its landing:
//   mouth()                  where the pack's mouth is, in the scene
//   onDrop()                 something falls on the floor
//   onPlace(number, isLast)  it is in its place
//   onBuilt(whole)           all of it is there
// move(t, delta) is called for every frame, with `t` as in throwShow.js; it says when the last piece left the pack, or null.
export function createPour(stage, calls) {
  const fire = makeFire(stage.scene);
  let load = null;
  let running = null;
  let hurried = false;
  let now = 0;
  let emptied = null;

  return {
    throwOut(what) {
      load = what;
      fire.scale(what.larger ?? 1);
    },
    move(t, delta) {
      now = t;
      // the model can take longer than the pack does to come back
      if (load && !running && t >= FIRST) {
        // skipped: the pack is gone already
        running = load.start({ ...calls, onEmpty: () => (emptied = hurried ? now - 1 : now), flash: fire.flash });
        if (hurried) running.finish?.();
      }
      fire.move(Math.min(delta, 0.05), lightAt(t, emptied));
      return emptied;
    },
    hurry() {
      hurried = true;
      running?.finish?.();
    },
    stop() {
      fire.dispose();
      running?.stop();
    }
  };
}

// The light on the floor, with sparks flying out of it
function makeFire(scene) {
  const group = new THREE.Group();
  const spread = [
    { colour: "#ff8a1f", wide: 14, high: 2.6, strong: 0.75 },
    { colour: "#ffb84d", wide: 11, high: 1.3, strong: 1 },
    { colour: "#fff1c9", wide: 8.5, high: 0.7, strong: 1 }
  ].map(({ colour, wide, high, strong }) => {
    const light = glow(new THREE.Color(colour));
    light.scale.set(wide, high, 1);
    light.position.set(0, 0.06, 0);
    // it lies on the floor, half of it below
    light.material.depthTest = false;
    group.add(light);
    return { light, wide, high, strong };
  });
  const sparks = Array.from({ length: SPARKS }, (_, index) => {
    const light = glow(new THREE.Color(EMBER[index % EMBER.length]));
    light.material.depthTest = false;
    group.add(light);
    return { light, speed: new THREE.Vector3(), age: 0, life: 0, size: 0 };
  });
  scene.add(group);
  let time = 0;
  let flash = 0;

  function fly(spark, at, push) {
    const angle = Math.random() * Math.PI * 2;
    const far = at ? 0.2 : Math.random() * 2.6;
    spark.light.position.set((at?.x ?? 0) + Math.cos(angle) * far, at?.y ?? 0.1, (at?.z ?? 0) + Math.sin(angle) * 0.4);
    spark.speed.set(Math.cos(angle) * (0.6 + Math.random() * 2.2) * push, (1.6 + Math.random() * 3.4) * push, Math.sin(angle) * 0.8);
    spark.age = 0;
    spark.life = 0.6 + Math.random() * 0.9;
    spark.size = Math.random() < 0.2 ? 0.75 : 0.14 + Math.random() * 0.22;
  }

  return {
    // `bright` is from 0 to 1
    move(delta, bright) {
      time += delta;
      flash *= Math.exp(-delta * 9);
      const flicker = 0.9 + 0.1 * Math.sin(time * 31) * Math.sin(time * 17);
      for (const { light, wide, high, strong } of spread) {
        light.material.opacity = Math.min(1, strong * bright * (flicker + flash * 0.5));
        light.scale.set(wide * (0.5 + 0.5 * bright) * (1 + flash * 0.18), high * (1 + flash * 0.9), 1);
      }
      for (const spark of sparks) {
        spark.age += delta;
        if (spark.age >= spark.life) {
          spark.light.material.opacity = 0;
          // a few at a time, for as long as there is light
          if (Math.random() < bright * delta * 5) fly(spark, null, 1);
          continue;
        }
        spark.speed.y -= GRAVITY * 0.45 * delta;
        spark.light.position.addScaledVector(spark.speed, delta);
        if (spark.light.position.y < 0.05) spark.speed.y = Math.abs(spark.speed.y) * 0.4;
        spark.light.material.opacity = 0.9 * Math.min(1, (spark.life - spark.age) / 0.35);
        spark.light.scale.setScalar(spark.size);
      }
    },
    scale: larger => group.scale.setScalar(larger),
    // something landed there
    flash(at) {
      flash = 1;
      sparks.filter(spark => spark.age >= spark.life).slice(0, 9).forEach(spark => fly(spark, at, 1.1));
    },
    dispose() {
      scene.remove(group);
      [...spread, ...sparks].forEach(({ light }) => light.material.dispose());
    }
  };
}
