// The scene the 3D figures stand in: a renderer, lights, a floor and a camera the pointer
// can turn. Shared by the battle's board, the build in the packs, the figure details and
// the review page; neither React nor the rules of the game are known here.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { atLeast, figureTiming, heldAt, TIMINGS } from "../figureTiming.js";
import { noteMove, turnSkull } from "./faces.js";
import { forgetHoses } from "./hoses.js";
import { burnJets, douseJets, lightJets } from "./jets.js";
import { applyPose, movePose, unturned } from "./poses.js";
import { spinPropellers } from "./propellers.js";
import { igniteSabers, swingSabers, switchOffSabers } from "./sabers.js";
import { fireGuns, loadGuns, unloadGuns } from "./shots.js";
import { forgetStretch, putAwayStretch } from "./stretch.js";
import { putDown, takeUp, throwThings } from "./throws.js";
import { liftVisors } from "./visors.js";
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
//   turns           whether the pointer turns the camera
//   zoom            whether the pointer brings it closer too: the wheel towards where it points, and the
//                   right button moves it. Only for a page that does not scroll
//   calm            nothing moves by itself, for who asked for less motion
export function createStage(canvas, { camera: from, target, shadow = 12, wide = 1, within = canvas, turns = true, zoom = false, calm = false }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const light = new THREE.PMREMGenerator(renderer);
  const room = light.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = room.texture;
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
  scene.add(floor);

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

  // actor: { figure, idle, since, seed, move, began, pose, last, hold, shows, until, lifted, power, turned }, and `apply` and `moves` where the
  // poses are put on it, or its moves are made, in another way, to compare
  const actors = new Set();
  const falling = new Set();
  const listeners = new Set();
  const timer = new THREE.Timer();
  timer.connect(document);
  let request = 0;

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
  };
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  if (within !== canvas) watcher.observe(within);
  resize();

  function frame(now) {
    request = requestAnimationFrame(frame);
    timer.update(now);
    const seconds = timer.getElapsed();
    const [idling, moving] = TIMINGS[figureTiming.get().timing] ?? TIMINGS.smooth;
    for (const actor of actors) {
      actor.since ??= seconds;
      // only the figures are held: the camera, the light and what they shoot go on
      const posed = since => Math.max(0, heldAt(seconds, actor.move ? moving : atLeast(idling, actor.idle.fast)) - since);
      const rest = actor.hold ?? (calm ? {} : actor.idle(posed(actor.since), actor.seed));
      let pose = rest;
      if (actor.move) {
        actor.began ??= seconds;
        pose = movePose(actor.move, posed(actor.began), actor.last ?? {}, rest, actor.figure.weapon);
        if (!pose) actor.move = null;
        pose ??= rest;
      } else {
        actor.last = rest;
      }
      applyPose(actor.figure, pose, calm ? 0 : timer.getDelta());
      actor.pose = pose;
      noteMove(actor, seconds);
      turnSkull(actor, timer.getDelta(), calm);
      liftVisors(actor, seconds, timer.getDelta(), calm || actor.hold);
      spinPropellers(actor, pose, seconds, timer.getDelta(), calm || actor.hold);
      burnJets(actor, seconds, timer.getDelta(), calm);
      swingSabers(actor, seconds, timer.getDelta(), calm);
      fireGuns(actor, seconds);
      throwThings(actor, seconds);
    }
    for (const fall of falling) stepFall(fall, Math.min(timer.getDelta(), 0.05));
    controls.update();
    renderer.render(scene, camera);
    for (const listener of listeners) listener(camera, seconds, timer.getDelta());
  }
  request = requestAnimationFrame(frame);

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
      piece.node.scale.setScalar(Math.max(0.001, left));
    }
    if (fall.age >= FALL_SECONDS) {
      for (const piece of fall.pieces) scene.remove(piece.node);
      forgetHoses(fall.figure);
      falling.delete(fall);
    }
  }

  const stage = {
    scene,
    camera,
    canvas,
    add(figure, { position = [0, 0, 0], facing = 0, seed = 0 } = {}) {
      figure.root.position.set(...position);
      figure.root.rotation.y = facing;
      scene.add(figure.root);
      lightJets(figure);
      igniteSabers(figure);
      loadGuns(figure);
      takeUp(figure);
      const actor = { figure, idle: idleOf(figure), since: null, seed, move: null, began: null, last: null, hold: null, shows: null, until: 0, lifted: 0, power: 0, turned: 0 };
      actors.add(actor);
      return actor;
    },
    play(actor, move) {
      if (calm) return;
      // one that comes during another goes on from where that was
      Object.assign(actor, { move, began: null, last: actor.pose && unturned(actor.pose) });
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
    },
    breakApart(actor) {
      if (calm) return stage.remove(actor);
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
      const pieces = nodes.map(node => {
        scene.attach(node);
        return {
          node,
          speed: new THREE.Vector3((Math.random() - 0.5) * 5, 3 + Math.random() * 3, (Math.random() - 0.5) * 5),
          spin: new THREE.Vector3((Math.random() - 0.5) * 14, 0, (Math.random() - 0.5) * 14)
        };
      });
      scene.remove(root);
      falling.add({ age: 0, pieces, figure: actor.figure });
    },
    onFrame(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    look(position, at) {
      if (at) controls.target.set(...at);
      camera.position.set(...position);
      controls.update();
    },
    // how fast time goes by here: 1, or less to see a move slowly
    pace(times) {
      timer.setTimescale(times);
    },
    // the camera goes round what it looks at, by an angle in radians
    turn(angle) {
      camera.position.sub(controls.target).applyAxisAngle(camera.up, -angle).add(controls.target);
      controls.update();
    },
    // as many times closer, or further away below 1
    zoom(times) {
      const from = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(from.length() / times, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(from.setLength(distance));
      controls.update();
    },
    // Everything goes: a page leaves nothing on the graphics card but the shared models
    dispose() {
      cancelAnimationFrame(request);
      for (const { figure } of [...actors, ...falling]) {
        forgetHoses(figure);
        forgetStretch(figure);
        douseJets(figure);
        switchOffSabers(figure);
        unloadGuns(figure);
        putDown(figure);
      }
      watcher.disconnect();
      timer.dispose();
      controls.dispose();
      room.dispose();
      light.dispose();
      renderer.dispose();
    }
  };
  return stage;
}
