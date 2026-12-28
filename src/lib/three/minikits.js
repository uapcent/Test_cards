// The minikits in 3D: one being put together, and the row of them in the gallery. When everything happens is in
// ../minikitShow.js, and neither React nor what a visitor has is known here. Only loaded when one of the two is shown.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { loadMinikitIndex } from "../figureIndex.js";
import { GIVES, GROUPS, QUICK, REACH, cuesOf, ease, finishes, rowOf, seatOf, showAt, turnAt } from "../minikitShow.js";
import { loadModel } from "./figures.js";

const rad = THREE.MathUtils.degToRad;
const UP = new THREE.Vector3(0, 1, 0);
const VIEW_ANGLE = 32;
const HALF_VIEW = Math.tan(rad(VIEW_ANGLE / 2));

const FROM = { below: [0, -1, 0], above: [0, 1, 0], left: [-1, 0, 0], right: [1, 0, 0], front: [0, 0, 1], back: [0, 0, -1] };

// A minikit around its own middle, with 1 from there to its farthest corner: { model, floor, groups }. Each group turns
// and grows around its own middle, which is `home`, and comes from the side that `from` points to
export async function loadMinikit(id) {
  const [scene, index] = await Promise.all([loadModel(`minikits/${id}`), loadMinikitIndex()]);
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const middle = box.getCenter(new THREE.Vector3());
  const scale = 2 / box.getSize(new THREE.Vector3()).length();
  const model = new THREE.Group();
  const groups = Array.from({ length: GROUPS }, (_, at) => {
    const node = scene.getObjectByName(`group-${at + 1}`);
    if (!node) throw new Error(`${id} has no group ${at + 1}`);
    const home = new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3()).sub(middle).multiplyScalar(scale);
    const inner = new THREE.Group();
    inner.scale.setScalar(scale);
    inner.position.copy(middle).multiplyScalar(-scale).sub(home);
    inner.add(node);
    const group = new THREE.Group();
    group.add(inner);
    model.add(group);
    return { group, home, from: new THREE.Vector3(...(FROM[index[id]?.sides?.[at]] ?? FROM.above)) };
  });
  return { model, groups, floor: (box.min.y - middle.y) * scale };
}

// The first `on` groups in their place, and with the state of a show the next one on its way
function put({ groups }, on, state = null) {
  const coming = state?.coming != null ? groups[state.coming] : null;
  groups.forEach(({ group, home, from }, index) => {
    const isComing = groups[index] === coming;
    group.visible = index < on || (isComing && state.size > 0);
    group.scale.setScalar(isComing ? Math.max(0.001, state.size) : 1);
    group.position.copy(home);
    group.rotation.set(0, 0, 0);
    if (isComing) group.position.addScaledVector(from, REACH * state.out);
    // pushed on in the direction the group came in
    if (coming) group.position.addScaledVector(coming.from, -REACH * GIVES * state.knock);
  });
}

// What both have: a canvas, light, and a picture for every frame until it is thrown away
//   draw(seconds, delta)      seconds since the start
//   onLost()                  the graphics were taken away: there is no more 3D on this canvas
//   render(renderer, camera)  if it takes more than one look at the scene
function createScene(canvas, draw, onLost, render = null) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const light = new THREE.PMREMGenerator(renderer);
  const room = light.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = room.texture;
  scene.environmentIntensity = 0.9;
  const sun = new THREE.DirectionalLight("#fff4e0", 2);
  sun.position.set(-3, 6, 5);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(VIEW_ANGLE, 1, 0.1, 80);

  canvas.addEventListener("webglcontextlost", onLost);

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  resize();

  let request = 0;
  let began = null;
  let last = 0;
  const frame = now => {
    request = requestAnimationFrame(frame);
    began ??= now;
    const seconds = (now - began) / 1000;
    draw(seconds, seconds - last);
    last = seconds;
    if (render) render(renderer, camera);
    else renderer.render(scene, camera);
  };
  request = requestAnimationFrame(frame);

  return {
    scene,
    camera,
    dispose() {
      cancelAnimationFrame(request);
      watcher.disconnect();
      room.dispose();
      light.dispose();
      renderer.dispose();
      // a browser has only so many of them. The canvas cannot be drawn on again
      canvas.removeEventListener("webglcontextlost", onLost);
      renderer.forceContextLoss();
    }
  };
}

// ---------- the show ----------

const DISTANCE = 6;
// from how far above it comes down
const HIGH = 3.4;
// how large it is in the corner, from its middle and in pixels: as the canister whose place it takes, above the count
const SMALL = 46;
const STUDS_EACH = 5;
const STUD_COLOURS = ["#ffc21a", "#dfe5ee", "#2f7dff"];
// so that whatever flies apart goes all round: a turn that never repeats, in radians
const ROUND = 2.4;

// The studs of a finished one, five from each group. Returns what moves them, by the seconds since it burst
function makeStuds(scene, groups) {
  const shape = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20);
  const looks = STUD_COLOURS.map(color => new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.25 }));
  const studs = groups.flatMap(({ home }, group) =>
    Array.from({ length: STUDS_EACH }, (_, each) => {
      const index = group * STUDS_EACH + each;
      const stud = new THREE.Mesh(shape, looks[index % looks.length]);
      const speed = new THREE.Vector3(Math.cos(index * ROUND), Math.sin(index * ROUND), 0.4).multiplyScalar(1.3 + (index % 5) * 0.45);
      scene.add(stud);
      return { stud, home, speed, turn: index };
    })
  );
  return {
    move(since, life) {
      for (const { stud, home, speed, turn } of studs) {
        stud.position.copy(home).addScaledVector(speed, since);
        stud.rotation.set(turn + since * 5, 0, turn);
        stud.scale.setScalar(Math.max(0.001, 1 - since / life));
      }
    },
    dispose() {
      shape.dispose();
      looks.forEach(look => look.dispose());
    }
  };
}

// how long the pieces are seen flying, in seconds
const FLIGHT = 1.8;
// a sound this late, after the page was hidden, is not worth hearing
const TOO_LATE = 0.3;

// Puts `added` groups on a kit that has `had`. Returns { finish, dispose }
//   calm            each group simply appears in its place
//   corner()        where an unfinished one goes at the end, in pixels from the canvas's top left
//   onFrame(state)  as in showAt, for the counter
//   onSound(cue)    as in cuesOf
//   onEnd()         there is nothing more to see. An unfinished one goes on turning in its corner
//   onLost()        there is no more 3D
export function playShow(canvas, kit, { had, added, calm = false, corner, onFrame, onSound, onEnd, onLost }) {
  const cues = cuesOf(had, added, calm);
  let studs = null;
  let ended = false;
  let skipped = 0;

  const draw = seconds => {
    const t = seconds + skipped;
    const state = showAt(t, had, added, calm);
    while (cues.length > 0 && cues[0].at <= t) {
      const cue = cues.shift();
      if (t - cue.at < TOO_LATE) onSound(cue);
    }

    const distance = DISTANCE * Math.max(1, 1.05 / camera.aspect);
    camera.position.set(0, 0, distance);
    const { model } = kit;
    // seen from a little above, and still, for who asked for less motion
    const turn = calm ? { x: 25, y: -30, z: 0 } : turnAt(t);
    model.quaternion.setFromEuler(new THREE.Euler(rad(turn.x), 0, rad(turn.z), "XZY")).multiply(new THREE.Quaternion().setFromAxisAngle(UP, rad(turn.y)));
    model.position.set(0, state.drop * HIGH, 0);
    model.scale.setScalar(1);
    // it does not burst then, so the gold brick comes below it
    if (calm && finishes(had, added)) {
      model.position.y = 0.5;
      model.scale.setScalar(0.75);
    }
    if (state.away > 0) {
      const { x, y } = corner();
      const high = distance * HALF_VIEW;
      const there = new THREE.Vector3(((x / canvas.clientWidth) * 2 - 1) * high * camera.aspect, (1 - (y / canvas.clientHeight) * 2) * high, 0);
      model.position.lerp(there, state.away);
      model.scale.setScalar(THREE.MathUtils.lerp(1, (SMALL / canvas.clientHeight) * 2 * high, state.away));
    }
    put(kit, state.on, state);

    if (state.burst !== null) {
      if (!studs) {
        studs = makeStuds(scene, kit.groups);
        // they fly over the screen, not over the turning model
        model.updateMatrixWorld(true);
        for (const { group } of kit.groups) {
          scene.attach(group);
          group.userData.turned = group.quaternion.clone();
        }
      }
      studs.move(state.burst, FLIGHT);
      kit.groups.forEach(({ group }, index) => {
        // as it was when it burst
        group.userData.start ??= { position: group.position.clone(), quaternion: group.userData.turned };
        const { position, quaternion } = group.userData.start;
        const speed = 1.5 + (index % 3) * 0.5;
        group.position.copy(position).add(new THREE.Vector3(Math.cos(index * ROUND), Math.sin(index * ROUND), 0.2).multiplyScalar(speed * state.burst));
        group.rotation.set(state.burst * 2, state.burst * 3, 0);
        group.quaternion.multiply(quaternion);
        group.scale.setScalar(Math.max(0.001, Math.min(1, (FLIGHT - state.burst) / 0.5)));
        group.visible = state.burst < FLIGHT;
      });
    }
    onFrame(state);
    if (state.over && !ended) {
      ended = true;
      onEnd();
    }
  };

  const { scene, camera, dispose } = createScene(canvas, draw, onLost);
  scene.add(kit.model);
  return {
    // to the end at once, and in silence
    finish() {
      cues.length = 0;
      skipped = 1000;
    },
    dispose() {
      studs?.dispose();
      dispose();
    }
  };
}

// ---------- the row ----------

const APART = 2.3;
// The chosen one is much larger than the others, which make room for it. On a narrow canvas it is as wide as that is, and
// a tall one is no higher than there is place
const CHOSEN = 2.8;
const CHOSEN_NARROW = 2.2;
const TALLEST = 3.2;
const OTHERS = 1.1;
const ROOM = 1.9;
// how far they float above their stands, and at least how much of its size a flat one is taken to go down
const FLOATS = 0.3;
const FLAT = 0.45;
const STAND = -1.18;
const FLOOR = STAND - 0.06;
// how much of what stands on it the floor swallows
const DULL = 0.8;
const LEAN = 25;
const sway = (t, every, seed) => Math.sin((t / every) * Math.PI * 2 + seed * 1.7);

// A floor that is dark around the row and fades out further away
function makeFloor() {
  const picture = document.createElement("canvas");
  picture.width = picture.height = 128;
  const pen = picture.getContext("2d");
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "#fff");
  fade.addColorStop(0.6, "#fff");
  fade.addColorStop(1, "#000");
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);
  const alphaMap = new THREE.CanvasTexture(picture);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), new THREE.MeshBasicMaterial({ color: "#10151f", alphaMap, transparent: true, opacity: DULL, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  return floor;
}

// The gallery's row: kits floating over their stands, the chosen one in the middle. Returns
// { show, hold, turn, dispose }
//   onStep(number)  a group went on or off while one is taken apart
//   onLost()        there is no more 3D
export function createRow(canvas, { calm = false, onStep, onLost }) {
  const all = new THREE.Group();
  const floor = makeFloor();
  const stands = new THREE.Group();
  const standShape = new THREE.CylinderGeometry(0.85, 0.95, 0.12, 48);
  const standLook = new THREE.MeshStandardMaterial({ color: "#39435a", roughness: 0.45, metalness: 0.3 });
  // by id: { have, shown, kit, holder }
  const known = new Map();
  let row = [];
  let count = 0;
  let chosenId = null;
  let places = 5;
  // how far the row still is from its place, in stands, and since when it moves there
  let slide = { from: 0, at: -9 };
  let held = false;
  let stepped = 0;
  // how the pointer turned the chosen one, in degrees
  const turned = { x: 0, y: 0 };
  let time = 0;
  const left = () => (calm ? 0 : slide.from * (1 - ease(time - slide.at)));

  const draw = (seconds, delta) => {
    time = seconds;
    if (seconds - stepped >= QUICK) {
      stepped = seconds;
      for (const [id, each] of known) {
        const wanted = held && id === chosenId && each.have === GROUPS ? 1 : each.have;
        if (each.shown === wanted) continue;
        each.shown += Math.sign(wanted - each.shown);
        if (id === chosenId) onStep(each.shown);
      }
    }
    const off = left();
    row.forEach(({ id, step }, at) => {
      const seat = seatOf(step, off, count, places);
      const x = seat.at * APART + THREE.MathUtils.clamp(seat.at, -1, 1) * ROOM;
      const nearness = 1 - Math.min(1, Math.abs(seat.at));
      const stand = stands.children[at];
      stand.position.set(x, STAND, 0);
      stand.scale.setScalar(Math.max(0.001, seat.size * (1 + 0.6 * nearness)));
      stand.visible = seat.size > 0;
      const { kit, holder, shown } = known.get(id);
      if (!kit) return;
      holder.visible = seat.size > 0;
      const seed = id.length + id.charCodeAt(0);
      const wave = (every, of) => (calm ? 0 : of * sway(seconds, every, seed));
      const size = THREE.MathUtils.lerp(OTHERS, Math.min(places > 3 ? CHOSEN : CHOSEN_NARROW, TALLEST / (-2 * kit.floor)), nearness) * Math.max(0.001, seat.size);
      holder.position.set(x, STAND + FLOATS + Math.max(-kit.floor, FLAT) * size + wave(4.5, 0.025), 0);
      holder.scale.setScalar(size);
      const own = id === chosenId ? turned : { x: 0, y: 0 };
      holder.rotation.set(rad(wave(8, 5) + own.x), rad(-28 + wave(9, 5) + own.y), rad(wave(11, 5)));
      put(kit, shown);
    });
    // the lean is let go of, the turn stays
    if (!turned.held) turned.x -= turned.x * Math.min(1, delta * 4);
    // a wide canvas has the chosen kit, the ones next to it, and what fits of the others; a narrow one only the chosen kit
    const wide = places > 3 ? 5.3 : 2.3;
    camera.position.set(0, 1.1, Math.max(8.9, wide / HALF_VIEW / camera.aspect));
    camera.lookAt(0, 0.15, 0);
  };
  // the floor reflects them: everything upside down, then the floor over that, then everything as it is
  const render = (renderer, view) => {
    renderer.autoClear = false;
    renderer.clear();
    floor.visible = false;
    all.visible = true;
    all.scale.y = -1;
    all.position.y = 2 * FLOOR;
    renderer.render(scene, view);
    all.visible = false;
    floor.visible = true;
    renderer.clearDepth();
    renderer.render(scene, view);
    floor.visible = false;
    all.visible = true;
    all.scale.y = 1;
    all.position.y = 0;
    renderer.render(scene, view);
  };
  const { scene, camera, dispose } = createScene(canvas, draw, onLost, render);
  scene.add(all, floor);
  all.add(stands);
  let gone = false;

  function fetchKit(id) {
    const each = known.get(id);
    // an empty stand needs no model
    if (each.asked || each.have === 0) return;
    each.asked = true;
    loadMinikit(id).then(
      kit => {
        if (gone) return;
        each.kit = kit;
        each.holder.add(kit.model);
      },
      error => console.warn(`The minikit ${id} did not load, so its stand is empty`, error)
    );
  }

  return {
    // `kits` are all that are on the row, [{ id, have }], and `chosen` is which is in the middle. `by` is how many
    // places it moved to get there, or 0 to be there at once
    show(kits, chosen, { places: wide, by = 0 }) {
      places = wide;
      if (kits[chosen].id !== chosenId) Object.assign(turned, { x: 0, y: 0 });
      slide = { from: by ? left() + Math.sign(by) : 0, at: time };
      chosenId = kits[chosen].id;
      count = kits.length;
      row = rowOf(count, chosen, places, by).map(([index, step]) => ({ ...kits[index], step }));
      for (const { id, have } of row) {
        if (!known.has(id)) known.set(id, { have, shown: have, kit: null, holder: new THREE.Group() });
        known.get(id).have = have;
        fetchKit(id);
      }
      for (const [id, { holder }] of known) {
        if (row.some(each => each.id === id)) all.add(holder);
        else holder.removeFromParent();
      }
      while (stands.children.length < row.length) stands.add(new THREE.Mesh(standShape, standLook));
      stands.children.forEach((stand, at) => (stand.visible = at < row.length));
    },
    // takes the chosen one apart as long as it is held, if it is finished
    hold(on) {
      held = on;
    },
    // the pointer turns the chosen one, by so many degrees; without any it was let go
    turn(by) {
      turned.held = Boolean(by);
      if (!by) return;
      turned.y += by.x;
      turned.x = THREE.MathUtils.clamp(turned.x + by.y, -LEAN, LEAN);
    },
    dispose() {
      gone = true;
      standShape.dispose();
      standLook.dispose();
      floor.geometry.dispose();
      floor.material.alphaMap.dispose();
      floor.material.dispose();
      dispose();
    }
  };
}
