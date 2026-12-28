// What an open pack throws out: the pieces of a figure, or a canister. They fall from its mouth into their place over a
// blaze of light. When everything happens is in ../throwShow.js, and the pack itself is no part of the scene (it is
// drawn by ../../pages/packs/ThrowShow.jsx).
import * as THREE from "three";
import { FALL, FIRST, lightAt, startsOf } from "../throwShow.js";
import { takeApart } from "./build.js";
import { glow } from "./glow.js";

const PRESS = 0.08;
// more loose pieces than this is something built from bricks, which come one by one
const FEW = 12;
const SPARKS = 34;
const GRAVITY = 9;
const EMBER = ["#ff9a2e", "#ffb648", "#ffd68a"];

// A figure comes as in the game: the legs, the torso with its arms, what it wears on it, the head, and what is on that
function shareOut(pieces) {
  const loose = name => name.includes("-");
  if (pieces.filter(({ name }) => loose(name)).length > FEW) return pieces.map(piece => [piece]);
  const lots = [[], [], [], [], []];
  for (const piece of pieces) {
    const bone = piece.name.split("-")[0];
    if (/^(leg|hips)/.test(bone)) lots[0].push(piece);
    else if (bone === "head") lots[loose(piece.name) ? 4 : 3].push(piece);
    else lots[bone === "torso" && loose(piece.name) ? 2 : 1].push(piece);
  }
  return lots.filter(lot => lot.length > 0);
}

// What there is to throw for a figure that is not on the stage yet: { lots, group, whole() }
export function figureToPour(stage, figure) {
  const { group, pieces, together } = takeApart(stage, figure);
  const lots = shareOut(pieces).map(lot => lot.map(({ holder, home }) => ({ node: holder, home })));
  return {
    group,
    lots,
    whole: () => {
      together();
      return stage.add(figure);
    },
    remove: () => stage.scene.remove(group, figure.root)
  };
}

// The same for something in one piece
export function thingToPour(stage, thing) {
  const group = new THREE.Group();
  group.add(thing);
  stage.scene.add(group);
  return { group, lots: [[{ node: thing, home: thing.position.clone() }]], whole: () => thing, remove: () => stage.scene.remove(group) };
}

// The throwing. The light is there from the start, and what to throw may come later, in throwOut().
//   mouth()                  where the pack's mouth is, in the scene
//   onDrop()                 something leaves the pack
//   onPlace(number, isLast)  it is in its place
//   onBuilt(whole)           all of it is there
// move(t, delta) is called for every frame, with `t` as in throwShow.js; it says when the last piece left the pack, or null.
export function createPour(stage, { mouth, onDrop, onPlace, onBuilt }) {
  const fire = makeFire(stage.scene);
  let load = null;
  let starts = null;
  let emptied = null;
  let built = null;
  let placed = 0;
  let knock = -9;
  const from = [];

  function fall(t) {
    const { lots, group } = load;
    // the model can take longer than the pack does to come back
    starts ??= startsOf(lots.length, Math.max(FIRST, t));
    // skipped: they all land at once, and one sound is enough
    const quietly = t > starts[lots.length - 1] + 1;
    lots.forEach((lot, index) => {
      const falling = (t - starts[index]) / FALL;
      if (falling < 0 || index < placed) return;
      if (!from[index]) {
        from[index] = mouth();
        lot.forEach(({ node }) => (node.visible = true));
        if (!quietly) onDrop?.();
        if (index === lots.length - 1) emptied = quietly ? t - FALL : t;
      }
      const press = Math.min(1, Math.max(0, (t - starts[index] - FALL) / PRESS));
      // faster and faster, all of a lot together, to a little above its place, and then home
      const fallen = Math.min(1, falling);
      const left = 1 - (0.35 * fallen + 0.65 * fallen ** 2);
      const middle = lot[0].home;
      for (const { node, home } of lot) {
        node.position.copy(home);
        node.position.x += (from[index].x - middle.x) * left;
        node.position.y += (from[index].y - middle.y) * left + 0.12 * (1 - press);
        node.position.z += (from[index].z - middle.z) * left;
      }
      if (press === 1 && index === placed) {
        placed += 1;
        knock = t;
        fire.flash(middle);
        if (!quietly || placed === lots.length) onPlace?.(index, placed === lots.length);
      }
    });
    // everything standing takes the knock of what falls on it
    const since = t - knock;
    group.position.y = placed === lots.length ? 0 : -0.07 * Math.exp(-since * 16) * Math.cos(since * 40);
    if (placed === lots.length) {
      built = t;
      onBuilt?.(load.whole());
    }
  }

  return {
    throwOut(what) {
      load = what;
      load.lots.flat().forEach(({ node }) => (node.visible = false));
    },
    move(t, delta) {
      if (load && built === null) fall(t);
      fire.move(Math.min(delta, 0.05), lightAt(t, built));
      return emptied;
    },
    stop() {
      fire.dispose();
      if (built === null) load?.remove();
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
