// The scene the 3D figures stand in: a renderer, lights, a floor and a camera the pointer
// can turn. Shared by the battle's board, the build in the packs, the figure details and
// the review page; neither React nor the rules of the game are known here.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { animations } from "../animations.js";
import { atLeast, figureTiming, heldAt, TIMINGS } from "../figureTiming.js";
import { noteMove, turnSkull } from "./faces.js";
import { forgetHoses } from "./hoses.js";
import { isScrolling, onScrolled } from "../scrolling.js";
import { burnJets, douseJets, lightJets } from "./jets.js";
import { isBusy, mayFreeze, nextStep } from "./pace.js";
import { applyPose, movePose, unturned } from "./poses.js";
import { spinPropellers } from "./propellers.js";
import { createRoomLight } from "./roomLight.js";
import { igniteSabers, swingSabers, switchOffSabers } from "./sabers.js";
import { fireGuns, loadGuns, unloadGuns } from "./shots.js";
import { forgetStretch, putAwayStretch } from "./stretch.js";
import { putDown, takeUp, throwThings } from "./throws.js";
import { liftVisors } from "./visors.js";
import { SETTLES, along, runPose, settle, turnTowards } from "./walk.js";
import { idleOf } from "./weapons.js";

const GRAVITY = 14;
const FALL_SECONDS = 1.3;

const VIEW_ANGLE = 32;

//   camera, target  where the camera is and what it looks at
//   shadow          how far from the middle shadows are drawn
//   wide            the shape (width / height) the view was set up for; a narrower canvas
//                   sees the same width, from further away as it were
//   within          the element the view is set up for, if the canvas is larger: what reaches out of it is
//                   seen around it. The canvas has to be placed from its corner
//   floor           whether there is a floor that only shows shadows; without it whoever asks brings their own
//   turns           whether the pointer turns the camera
//   limits          how far that goes: { up: [the least and the most degrees above the ground], near, far, aside }, near and far
//                   being how close it comes and aside how far what it looks at may be moved from the middle
//   zoom            whether the pointer brings it closer too: the wheel towards where it points, and the
//                   right button moves it. Only for a page that does not scroll
//   calm            nothing moves by itself, for who asked for less motion
//   rests           how long a figure stands still when it comes, in seconds
//   saves           whether it draws only as often as it has to (see pace.js), and the figures stand still while the
//                   animations are paused or something is scrolled. If not, it draws every time the screen does
export function createStage(canvas, { camera: from, target, shadow = 12, wide = 1, within = canvas, floor: hasFloor = true, turns = true, limits = null, zoom = false, calm = false, rests = 0, saves = true }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const room = createRoomLight(renderer);
  scene.environmentIntensity = 0.7;
  const sun = new THREE.DirectionalLight("#fff4e0", 2.8);
  sun.position.set(-6, 14, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, far: 40 });
  scene.add(sun);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.45 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  if (hasFloor) scene.add(floor);

  const camera = new THREE.PerspectiveCamera(VIEW_ANGLE, 1, 0.1, 120);
  camera.position.set(...from);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...target);
  controls.enabled = turns;
  controls.enablePan = zoom;
  controls.enableDamping = !calm;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.minDistance = zoom ? 1.5 : 4;
  controls.maxDistance = 60;
  // elsewhere the wheel is for scrolling the page
  controls.enableZoom = zoom;
  controls.zoomToCursor = zoom;
  if (limits) {
    const [low, high] = limits.up.map(up => THREE.MathUtils.degToRad(90 - up));
    Object.assign(controls, { minPolarAngle: high, maxPolarAngle: low, minDistance: limits.near, maxDistance: limits.far, maxTargetRadius: limits.aside, screenSpacePanning: false });
    controls.cursor.set(...target);
  }

  // actor: { figure, idle, since, seed, move, began, pose, last, hold, shows, until, lifted, power, turned, rested, going, facing, left }, and `apply` and `moves` where the
  // poses are put on it, or its moves are made, in another way, to compare. `going` is the way it is on, `facing` where it turns
  // to, and `left` how it stood when it got there
  const actors = new Set();
  // how fast somebody turns round, in radians a second
  const TURNS = 16;
  const falling = new Set();
  const listeners = new Set();
  let request = 0;
  // the time on this stage, in seconds: it stops while nothing is drawn
  let seconds = 0;
  // when it was last drawn, or null if it slept since
  let last = null;
  // something is not as it was drawn
  let changed = true;
  // one of the listeners is moving something
  let stirring = false;
  let gone = false;
  // for comparing: how often it was drawn, and the milliseconds that took
  const stats = { drawn: 0, spent: 0 };

  // Something changed, so it has to be drawn again
  const wake = () => {
    changed = true;
    if (!request && !gone) request = requestAnimationFrame(frame);
  };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = within;
    if (!width || !height || !canvas.clientWidth || !canvas.clientHeight) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = width / height;
    const half = Math.tan(THREE.MathUtils.degToRad(VIEW_ANGLE / 2)) * Math.max(1, wide / camera.aspect);
    camera.fov = THREE.MathUtils.radToDeg(Math.atan(half)) * 2;
    if (within !== canvas) camera.setViewOffset(width, height, canvas.offsetLeft, canvas.offsetTop, canvas.clientWidth, canvas.clientHeight);
    camera.updateProjectionMatrix();
    wake();
  };
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  if (within !== canvas) watcher.observe(within);
  resize();
  controls.addEventListener("change", wake);
  const stops = saves ? [animations.subscribe(wake), onScrolled(wake)] : [];

  // whether somebody stands as they are, for now
  const isFrozen = (actor, now) => saves && mayFreeze(actor, seconds) && !isTurning(actor) && (calm || animations.get().paused || isScrolling() || now < actor.rested);

  function frame(now) {
    // it does not ask for the next one before it knows whether that is needed
    request = -1;
    const turning = controls.update();
    const all = [...actors];
    const busy = !saves || turning || stirring || falling.size > 0 || all.some(actor => isBusy(actor) || isTurning(actor));
    const step = nextStep({ busy, alive: all.some(actor => !isFrozen(actor, now)), changed }, last === null ? Infinity : now - last);
    if (step === "sleep") last = null;
    try {
      if (step === "draw") draw(now);
    } finally {
      // a listener may have ended all of this
      request = step === "sleep" || gone ? 0 : requestAnimationFrame(frame);
    }
  }

  const isTurning = ({ facing, figure }) => facing !== null && facing !== figure.root.rotation.y;

  // Moves somebody on, and gives how it stands meanwhile, or null if it is where it should be
  function travel(actor, delta) {
    const { root, weapon } = actor.figure;
    const { going } = actor;
    if (going) {
      going.age += delta;
      const { place, far, facing } = along(going.points, Math.min(1, going.age / going.seconds), going.hop);
      root.position.set(...place);
      if (going.walks && facing !== null) actor.facing = facing;
      if (going.age >= going.seconds) {
        actor.going = null;
        if (going.facing !== null) actor.facing = going.facing;
        if (going.walks && actor.pose) actor.left = { pose: actor.pose, at: seconds };
      } else if (going.walks) {
        if (isTurning(actor)) root.rotation.y = turnTowards(root.rotation.y, actor.facing, TURNS * delta);
        return settle(going.from, runPose(far, { armed: !!weapon }), going.age);
      }
    }
    if (isTurning(actor)) root.rotation.y = turnTowards(root.rotation.y, actor.facing, TURNS * delta);
    return null;
  }

  // longer than this since the last time, and the page was hidden, in milliseconds
  const HIDDEN = 1500;

  function draw(now) {
    const started = performance.now();
    const passed = last === null ? 0 : now - last;
    const delta = passed > HIDDEN ? 0 : passed / 1000;
    last = now;
    seconds += delta;
    changed = false;
    const [idling, moving] = TIMINGS[figureTiming.get().timing] ?? TIMINGS.smooth;
    for (const actor of actors) {
      actor.since ??= seconds;
      const frozen = isFrozen(actor, now);
      if (frozen && actor.pose && !calm) {
        // it goes on from here afterwards
        actor.since += delta;
        continue;
      }
      // one that comes and stands still has its lights on already
      const still = calm || frozen;
      // only the figures are held: the camera, the light and what they shoot go on
      const posed = since => Math.max(0, heldAt(seconds, actor.move ? moving : atLeast(idling, actor.idle.fast)) - since);
      const goes = travel(actor, delta);
      const rest = goes ?? actor.hold ?? (calm ? {} : actor.idle(posed(actor.since), actor.seed));
      let pose = rest;
      if (actor.move) {
        actor.began ??= seconds;
        pose = movePose(actor.move, posed(actor.began), actor.last ?? {}, rest, actor.figure.weapon);
        if (!pose) actor.move = null;
        pose ??= rest;
      } else {
        actor.last = rest;
      }
      if (actor.left && !goes) {
        if (seconds - actor.left.at >= SETTLES || actor.move) actor.left = null;
        else pose = settle(actor.left.pose, pose, seconds - actor.left.at);
      }
      applyPose(actor.figure, pose, still ? 0 : delta);
      actor.pose = pose;
      noteMove(actor, seconds);
      turnSkull(actor, delta, still);
      liftVisors(actor, seconds, delta, still || actor.hold);
      spinPropellers(actor, pose, seconds, delta, still || actor.hold);
      burnJets(actor, seconds, delta, still);
      swingSabers(actor, seconds, delta, still);
      fireGuns(actor, seconds);
      throwThings(actor, seconds);
    }
    for (const fall of falling) stepFall(fall, Math.min(delta, 0.05));
    renderer.render(scene, camera);
    stirring = false;
    for (const listener of listeners) if (listener(camera, seconds, delta)) stirring = true;
    stats.drawn += 1;
    stats.spent += performance.now() - started;
  }
  wake();

  // A fallen minifigure comes apart, as in the games: each piece flies off on its own
  function stepFall(fall, delta) {
    fall.age += delta;
    for (const piece of fall.pieces) {
      piece.speed.y -= GRAVITY * delta;
      piece.node.position.addScaledVector(piece.speed, delta);
      if (piece.node.position.y < 0.2 && piece.speed.y < 0) {
        piece.node.position.y = 0.2;
        piece.speed.multiplyScalar(0.45);
        piece.speed.y *= -1;
        piece.spin.multiplyScalar(0.5);
      }
      piece.node.rotation.x += piece.spin.x * delta;
      piece.node.rotation.z += piece.spin.z * delta;
      const left = Math.min(1, (FALL_SECONDS - fall.age) / 0.35);
      piece.node.scale.setScalar(Math.max(0.001, left) * piece.size);
    }
    if (fall.age >= FALL_SECONDS) {
      for (const piece of fall.pieces) scene.remove(piece.node);
      if (fall.figure) forgetHoses(fall.figure);
      falling.delete(fall);
    }
  }

  function fling(nodes, figure = null) {
    const pieces = nodes.map(node => {
      scene.attach(node);
      return {
        node,
        // it may have been made smaller
        size: node.scale.x,
        speed: new THREE.Vector3((Math.random() - 0.5) * 5, 3 + Math.random() * 3, (Math.random() - 0.5) * 5),
        spin: new THREE.Vector3((Math.random() - 0.5) * 14, 0, (Math.random() - 0.5) * 14)
      };
    });
    falling.add({ age: 0, pieces, figure });
  }

  const stage = {
    scene,
    camera,
    canvas,
    stats,
    wake,
    // Has the graphics card get ready for a figure in the background, before it is added: without this the page stands still
    // until it is, for the first ones
    async prepare(figure) {
      await room.prepare(camera);
      if (gone) return;
      scene.environment = room.texture();
      await renderer.compileAsync(figure.root, camera, scene);
    },
    add(figure, { position = [0, 0, 0], facing = 0, seed = 0 } = {}) {
      scene.environment ??= room.texture();
      figure.root.position.set(...position);
      figure.root.rotation.y = facing;
      scene.add(figure.root);
      lightJets(figure);
      igniteSabers(figure);
      loadGuns(figure);
      takeUp(figure);
      const actor = { figure, idle: idleOf(figure), since: null, seed, move: null, began: null, last: null, hold: null, shows: null, until: -Infinity, lifted: 0, power: 0, turned: 0, rested: 0, going: null, facing: null, left: null };
      if (rests) {
        actor.rested = performance.now() + rests * 1000;
        setTimeout(wake, rests * 1000 + 20);
      }
      actors.add(actor);
      wake();
      return actor;
    },
    play(actor, move) {
      if (calm) return;
      // one that comes during another goes on from where that was
      Object.assign(actor, { move, began: null, last: actor.pose && unturned(actor.pose) });
      wake();
    },
    remove(actor) {
      actors.delete(actor);
      scene.remove(actor.figure.root);
      douseJets(actor.figure);
      switchOffSabers(actor.figure);
      unloadGuns(actor.figure);
      putDown(actor.figure);
      forgetHoses(actor.figure);
      // it may be taken apart next, and nothing of it should be far away then
      if (actor.figure.stretchy) applyPose(actor.figure, {});
      putAwayStretch(actor.figure);
      wake();
    },
    breakApart(actor) {
      if (calm) return stage.remove(actor);
      wake();
      actors.delete(actor);
      douseJets(actor.figure);
      switchOffSabers(actor.figure);
      unloadGuns(actor.figure);
      putDown(actor.figure);
      forgetStretch(actor.figure);
      const { root, bones, body } = actor.figure;
      root.updateMatrixWorld(true);
      // children first, or a leg would leave with the hips it hangs from
      // and one of bricks is a single bone, that comes apart in bricks
      const all = Object.values(bones).reverse();
      const nodes = all.length > 1 ? all : all.length ? [...all[0].children] : [body];
      fling(nodes, actor.figure);
      scene.remove(root);
    },
    // Loose things fly off and are gone, like the pieces of a figure
    scatter(nodes) {
      if (calm) return;
      for (const node of nodes) scene.add(node);
      fling(nodes);
      wake();
    },
    // Somebody goes along `points`, [x, y, z] each, the first being where they are. At the end they turn to `facing`, if it
    // is an angle. With `walks` their legs go, and without they are moved, as by a push
    go(actor, points, { seconds: takes, walks = false, hop = 0, facing = null }) {
      wake();
      if (calm || takes <= 0) return stage.put(actor, points.at(-1), facing);
      actor.going = { points, seconds: takes, walks, hop, facing, age: 0, from: actor.pose ?? {} };
      if (walks) actor.move = null;
    },
    // or is there at once
    put(actor, place, facing = null) {
      Object.assign(actor, { going: null, left: null });
      actor.figure.root.position.set(...place);
      if (facing !== null) actor.figure.root.rotation.y = actor.facing = facing;
      wake();
    },
    // or turns round where they are
    face(actor, facing) {
      actor.facing = facing;
      if (calm) actor.figure.root.rotation.y = facing;
      wake();
    },
    // After each time it is drawn, with the camera, the time and how much of it passed. One that moves something says so by
    // returning true, or it is not called again until something else changes
    onFrame(listener) {
      listeners.add(listener);
      wake();
      return () => listeners.delete(listener);
    },
    look(position, at) {
      if (at) controls.target.set(...at);
      camera.position.set(...position);
      controls.update();
      wake();
    },
    // the camera goes round what it looks at, by an angle in radians
    turn(angle) {
      camera.position.sub(controls.target).applyAxisAngle(camera.up, -angle).add(controls.target);
      controls.update();
      wake();
    },
    // as many times closer, or further away below 1
    zoom(times) {
      const from = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(from.length() / times, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(from.setLength(distance));
      controls.update();
      wake();
    },
    // Its canvas is now around another element
    moveTo(element) {
      watcher.unobserve(within);
      within = element;
      watcher.observe(within);
      watcher.observe(canvas);
      resize();
    },
    // Everything goes: a page leaves nothing on the graphics card but the shared models
    dispose() {
      gone = true;
      cancelAnimationFrame(request);
      stops.forEach(stop => stop());
      for (const { figure } of [...actors, ...falling]) {
        if (!figure) continue;
        forgetHoses(figure);
        forgetStretch(figure);
        douseJets(figure);
        switchOffSabers(figure);
        unloadGuns(figure);
        putDown(figure);
      }
      watcher.disconnect();
      controls.dispose();
      room.dispose();
      renderer.dispose();
    }
  };
  return stage;
}
