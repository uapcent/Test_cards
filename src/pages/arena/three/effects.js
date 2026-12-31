// What flies, pours, strikes and bursts on the 3D board of the arena. It is told from where to where and draws that; which attack
// looks how is in data/tactics-looks.yaml, and when things happen in looks.js. Bricks as far as it goes: only lightning, explosions
// and what comes out of the ground shine, like the lightsabers do.
import * as THREE from "three";
import { forget, glow, paler, streak } from "../../../lib/three/glow.js";
import { loosen, looseOf, middleOf } from "../../../lib/three/throws.js";

const UP = new THREE.Vector3(0, 1, 0);
const ASIDE = new THREE.Vector3(1, 0, 0);
const between = (low, high) => low + Math.random() * (high - low);
const any = list => list[Math.floor(Math.random() * list.length)];
const ease = t => t * t * (3 - 2 * t);

// what is poured: loose clear pieces, as LEGO's flames and splashes are
const POURED = {
  flame: { shape: "cone", colours: ["#ff8a2b", "#ffc21a", "#f2cd37"], high: 3, rises: 0.9 },
  water: { shape: "round", colours: ["#4fb3e8", "#8fd3ff", "#d9f3f7"], high: 1, rises: 0.5 },
  acid: { shape: "round", colours: ["#9be03a", "#c6f06a", "#6fae1f"], high: 1, rises: 0.6 }
};
const DROPS = 18;
// the most that a first picture counts for, in seconds
const FIRST = 0.05;

export function createEffects(stage, box) {
  const running = new Set();

  // ---------- one after another ----------

  // Calls `update(t, delta)` with t from 0 to 1 for so many seconds, after `after`, and then `done`
  function run(seconds, update, done, after = 0) {
    const each = { age: -after, seconds, update, done, fresh: true };
    running.add(each);
    stage.wake();
    return each;
  }
  const later = (seconds, does) => run(0, null, does, seconds);

  function step(delta) {
    for (const each of running) {
      // the board may not have drawn for a while before this one: that is no part of it
      each.age += each.fresh ? Math.min(Math.max(delta, 0), FIRST) : delta;
      each.fresh = false;
      if (each.age < 0) continue;
      each.update?.(Math.min(1, each.seconds > 0 ? each.age / each.seconds : 1), delta);
      if (each.age < each.seconds) continue;
      running.delete(each);
      each.done?.();
    }
    return running.size > 0;
  }

  const show = node => (stage.scene.add(node), node);
  // the shapes and materials are the brick box's
  const hide = node => node.removeFromParent();

  // ---------- pieces ----------

  // Loose pieces that fly up and are gone, at a place
  //   pieces   [{ size, high, color, shape, look }], or their colours for small round plates
  function burst(at, pieces, { wide = 0.5, high = 0.4 } = {}) {
    stage.scatter(pieces.map(piece => {
      const mesh = box.single(typeof piece === "string" ? { size: [1, 1], high: 1, color: piece, shape: "round" } : piece);
      mesh.position.set(at.x + between(-wide, wide), at.y + between(0, high), at.z + between(-wide, wide));
      return mesh;
    }));
  }

  function flash(at, colour, { size = 3, seconds = 0.3, after = 0 } = {}) {
    const lights = [glow(new THREE.Color(colour)), glow(paler(new THREE.Color(colour), 0.75))];
    for (const light of lights) show(light).position.copy(at);
    run(seconds, t => lights.forEach((light, inner) => {
      light.material.opacity = (1 - t) ** 1.5;
      light.scale.setScalar(size * (inner ? 0.45 : 1) * (0.5 + 0.5 * t ** 0.5));
    }), () => lights.forEach(forget), after);
  }

  // Pieces that come down from above: [{ mesh, to, high, after }]
  function rain(drops, seconds, { spins = 0, landed } = {}) {
    for (const { mesh, to, high, after = 0 } of drops) {
      mesh.visible = false;
      show(mesh);
      run(seconds, t => {
        mesh.visible = true;
        mesh.position.set(to.x, to.y + high * (1 - t * t), to.z);
        mesh.rotation.y = spins * t;
      }, () => {
        hide(mesh);
        landed?.(to);
      }, after);
    }
  }

  // ---------- from a hand ----------

  // The thing somebody fights with, or null: { node, ... } as in throws.js
  function weaponOf({ figure }) {
    const side = figure.weapon?.hand === "both" ? "right" : figure.weapon?.hand;
    const held = figure.inHands?.find(each => each.side === side) ?? figure.inHands?.[0];
    return held ? (held.loose ??= looseOf(held)) : null;
  }
  const spot = new THREE.Vector3();
  // where that is just now, or their hand
  function handOf(actor, into = new THREE.Vector3()) {
    const thing = weaponOf(actor);
    actor.figure.root.updateWorldMatrix(true, true);
    if (thing) return middleOf(thing, into);
    const { handR, armR } = actor.figure.bones;
    return (handR ?? armR ?? actor.figure.root).getWorldPosition(into);
  }

  function arrow() {
    const group = new THREE.Group();
    const shaft = new THREE.Mesh(shapes.shaft, looks.brown);
    const tip = new THREE.Mesh(shapes.tip, looks.grey);
    const feathers = new THREE.Mesh(shapes.feathers, looks.white);
    tip.position.z = 0.75;
    feathers.position.z = -0.6;
    group.add(shaft, tip, feathers);
    group.traverse(node => (node.castShadow = node.isMesh));
    return group;
  }
  function rock() {
    const group = new THREE.Group();
    const [below, above] = [box.single({ size: [2, 2], high: 3, color: "#6c6e68" }), box.single({ size: [2, 1], high: 2, color: "#a0a5a9" })];
    below.position.y = -0.5;
    above.position.y = 0.1;
    group.add(below, above);
    return group;
  }

  // Something goes from a hand to a place. What was in the hand is gone from it until it is back, or there is another one
  //   how   { throws, flies }, `takes` seconds, after `leaves`
  function throwAt(actor, to, { throws, flies }, { leaves, takes }) {
    later(leaves, () => {
      const thing = throws === "weapon" ? weaponOf(actor) : null;
      const model = throws === "arrow" ? arrow() : throws === "rock" ? rock() : thing ? loosen(thing, flies !== "lobbed") : rock();
      const from = handOf(actor);
      const way = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(to.x - from.x, to.z - from.z));
      const spin = new THREE.Quaternion();
      const high = flies === "lobbed" ? 1.6 + from.distanceTo(to) * 0.22 : 0.15;
      const before = from.clone();
      const place = (t, start, end) => model.position.lerpVectors(start, end, t).addScaledVector(UP, 4 * high * t * (1 - t));
      show(model);
      if (thing) thing.node.visible = false;
      const back = () => {
        hide(model);
        if (thing) thing.node.visible = true;
      };
      const turns = (t, axis, times) => model.quaternion.copy(way).multiply(spin.setFromAxisAngle(axis, t * times * Math.PI * 2));
      run(takes, t => {
        before.copy(model.position);
        place(t, from, to);
        // an arrow points where it flies
        if (throws === "arrow") model.lookAt(spot.copy(model.position).multiplyScalar(2).sub(before));
        else if (flies === "lobbed") turns(t, ASIDE, 1.5);
        else turns(t, UP, 1 + takes * 4);
      }, () => {
        if (flies !== "returns") {
          hide(model);
          // the next one is taken out when the arm is down again
          if (thing) later(0.3, () => (thing.node.visible = true));
          return;
        }
        run(takes * 1.1, t => {
          model.position.lerpVectors(to, handOf(actor, spot), ease(t));
          turns(1 - t, UP, 1 + takes * 4);
        }, back);
      });
    });
  }

  // Pieces stream from a hand onto a place
  function pour(actor, to, what, { leaves, takes }) {
    const { shape, colours, high, rises } = POURED[what];
    for (let drop = 0; drop < DROPS; drop++) {
      const mesh = box.single({ size: [1, 1], high, color: any(colours), look: "clear", shape });
      const from = new THREE.Vector3();
      const end = new THREE.Vector3(to.x + between(-0.6, 0.6), between(0.1, 2.2), to.z + between(-0.6, 0.6));
      const size = between(0.7, 1.5);
      let began = false;
      mesh.visible = false;
      show(mesh);
      run(takes, t => {
        if (!began) handOf(actor, from);
        mesh.visible = began = true;
        mesh.position.lerpVectors(from, end, t).addScaledVector(UP, Math.sin(t * Math.PI) * rises);
        mesh.rotation.set(t * 5 + drop, 0, t * 3);
        mesh.scale.setScalar(Math.max(0.01, size * Math.min(1, t * 3) * Math.min(1, (1 - t) * 4 + 0.35)));
      }, () => hide(mesh), leaves + (drop / DROPS) * 0.22);
    }
  }

  // A line in short pieces that are never where they were. `points` gives where it goes along now
  function lightning(points, colour, { after = 0, seconds = 0.34 } = {}) {
    const PIECE = 0.9;
    const light = new THREE.Color(colour);
    let bolts = [];
    let drawn = -1;
    run(seconds, t => {
      const now = Math.floor(t * 7);
      if (now !== drawn) {
        drawn = now;
        bolts.forEach(forget);
        bolts = [];
        const [first, ...rest] = points();
        let from = first.clone();
        for (const to of rest) {
          const start = from.clone();
          const count = Math.max(2, Math.ceil(start.distanceTo(to) / PIECE));
          for (let at = 1; at <= count; at++) {
            const end = start.clone().lerp(to, at / count);
            if (at < count) end.add(spot.set(between(-0.35, 0.35), between(-0.35, 0.35), between(-0.35, 0.35)));
            const long = end.distanceTo(from);
            const bolt = show(streak({ colour: light, from: 0, to: long, reach: 0.4, white: 0.07 }));
            bolt.position.copy(from);
            bolt.quaternion.setFromUnitVectors(UP, end.clone().sub(from).normalize());
            bolts.push(bolt);
            from = end;
          }
        }
      }
      for (const bolt of bolts) bolt.material.uniforms.power.value = 1 - t * t;
    }, () => bolts.forEach(forget), after);
  }

  // One straight line of light from a hand, that grows for `takes` seconds and then fades
  function beam(actor, to, colour, { leaves, takes }) {
    let bolt = null;
    const seconds = takes + 0.3;
    run(seconds, t => {
      const from = handOf(actor);
      const long = from.distanceTo(to) * Math.min(1, (t * seconds) / takes);
      if (bolt) forget(bolt);
      bolt = show(streak({ colour: new THREE.Color(colour), from: 0, to: Math.max(0.1, long), reach: 0.7, white: 0.12 }));
      bolt.position.copy(from);
      bolt.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
      bolt.material.uniforms.power.value = 1 - t * t;
    }, () => forget(bolt), leaves);
    flash(to, colour, { size: 3.5, after: leaves + takes });
  }

  // A thread from a hand to something that may move, which `end` gives
  function web(actor, end, { leaves, takes, holds }) {
    const thread = new THREE.Mesh(shapes.thread, looks.white);
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    thread.visible = false;
    show(thread);
    run(takes + holds, t => {
      const reach = Math.min(1, (t * (takes + holds)) / takes);
      to.lerpVectors(handOf(actor, from), end(), reach);
      const long = from.distanceTo(to);
      thread.visible = long > 0.05;
      thread.position.copy(from);
      thread.scale.set(1, Math.max(0.01, long), 1);
      if (thread.visible) thread.quaternion.setFromUnitVectors(UP, to.sub(from).normalize());
    }, () => hide(thread), leaves);
  }

  // ---------- what strikes by itself ----------

  // Each gets the middles of the squares as vectors, and `takes` until they are hit
  const STRIKE = {
    lightning(spots, takes) {
      for (const at of spots) {
        const sky = at.clone().setY(24);
        lightning(() => [sky, at], "#ffe9a0", { after: takes * 0.5 });
        flash(at.clone().setY(0.6), "#ffe08a", { size: 6, after: takes });
        later(takes, () => burst(at, ["#f2cd37", "#ffffff", "#f2cd37"]));
      }
    },
    bombs(spots, takes) {
      rain(spots.map((to, i) => ({ to, high: 16, after: i * 0.03, mesh: box.single({ size: [2, 2], high: 5, color: "#1b2a34", shape: "round" }) })), takes, {
        landed(at) {
          flash(at.clone().setY(0.8), "#ff8a1f", { size: 5 });
          burst(at, ["#ff8a2b", "#f2cd37", "#1b2a34", "#ff8a2b"]);
        }
      });
    },
    // a wave comes in from the sea, and goes back out
    tide(spots, takes) {
      for (const at of spots) {
        for (let piece = 0; piece < 3; piece++) {
          const mesh = box.single({ size: [2, 2], high: 4 + piece % 2, color: any(["#4fb3e8", "#8fd3ff"]), look: "clear" });
          const x = at.x + piece - 1;
          mesh.visible = false;
          show(mesh);
          run(takes * 2, t => {
            mesh.visible = true;
            const out = Math.sin(t * Math.PI);
            mesh.position.set(x, -1.2 + out * between(1.1, 1.2), at.z + 6 * (1 - Math.min(1, t * 2)) - 0.8 * Math.sin(Math.min(1, t * 2) * Math.PI));
          }, () => hide(mesh), piece * 0.03);
        }
        later(takes, () => burst(at, [1, 2, 3].map(() => ({ size: [1, 1], high: 1, color: "#d9f3f7", look: "clear", shape: "round" }))));
      }
    },
    // the plates of the ground drop out, one after another
    collapse(spots, takes, { colours }) {
      for (const at of spots) {
        for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) {
          const mesh = box.single({ size: [3, 3], high: 1, color: any(colours) });
          const tips = between(-0.6, 0.6);
          mesh.position.set(at.x + x, -0.2, at.z + z);
          mesh.visible = false;
          show(mesh);
          run(0.55, t => {
            mesh.visible = true;
            mesh.position.y = -0.2 - 6 * t * t;
            mesh.rotation.set(tips * t, 0, -tips * t);
          }, () => hide(mesh), takes + Math.random() * 0.2);
        }
      }
    },
    snow(spots, takes) {
      const flakes = spots.flatMap(at => Array.from({ length: 6 }, () => ({
        to: at.clone().add(new THREE.Vector3(between(-1.4, 1.4), 0.05, between(-1.4, 1.4))),
        high: between(7, 11),
        after: Math.random() * takes * 0.45,
        mesh: box.single({ size: [1, 1], high: 1, color: any(["#ffffff", "#d9f3f7"]), shape: "round" })
      })));
      rain(flakes, takes * 0.6, { spins: 4 });
    }
  };

  // ---------- its own shapes ----------

  const shapes = {
    shaft: new THREE.CylinderGeometry(0.045, 0.045, 1.4, 6).rotateX(Math.PI / 2),
    tip: new THREE.ConeGeometry(0.12, 0.3, 6).rotateX(Math.PI / 2),
    feathers: new THREE.BoxGeometry(0.15, 0.15, 0.3),
    // one long, from its end, to be stretched
    thread: new THREE.CylinderGeometry(0.045, 0.045, 1, 6).translate(0, 0.5, 0)
  };
  const looks = Object.fromEntries(Object.entries({ brown: "#7a4a2b", grey: "#8d9396", white: "#ffffff" }).map(([name, color]) => [name, new THREE.MeshStandardMaterial({ color, roughness: 0.4 })]));

  return {
    step,
    later,
    burst,
    flash,
    throwAt,
    pour,
    lightning,
    beam,
    web,
    handOf,
    strike: (kind, spots, takes, about) => STRIKE[kind]?.(spots, takes, about),
    dispose() {
      running.clear();
      for (const shape of Object.values(shapes)) shape.dispose();
      for (const look of Object.values(looks)) look.dispose();
    }
  };
}
