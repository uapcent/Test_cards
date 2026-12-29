import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { applyPose, movePose, MOVES, unturned } from "../../../src/lib/three/poses.js";
import { elastic, SIDED } from "./moves.js";
import { makeStretchy, stretch } from "./stretch.js";
import { COLOURS, createSack, createTestFigure } from "./testFigure.js";

const $ = id => document.getElementById(id);
const canvas = $("stage");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.7;
const sun = new THREE.DirectionalLight("#fff4e0", 2.6);
sun.position.set(-7, 13, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 40 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.28 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(sun, floor);

const figure = createTestFigure();
makeStretchy(figure, { arms: COLOURS.skin, neck: COLOURS.skin, legs: COLOURS.trousers });
figure.root.position.z = -2.4;
const sack = createSack();
sack.root.position.z = 2.9;
scene.add(figure.root, sack.root);

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableZoom: false, enablePan: false, maxPolarAngle: Math.PI / 2 - 0.04 });
const TARGET = new THREE.Vector3(0, 2.35, 0.1);
const FROM = new THREE.Vector3(-0.86, 0.2, 0.52).normalize();
function resize() {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  // all of the reach has to be in it, however narrow
  controls.target.copy(TARGET);
  camera.position.copy(TARGET).addScaledVector(FROM, Math.max(12.6, 17.5 / camera.aspect));
  controls.update();
}
const watcher = new ResizeObserver(resize);
watcher.observe(canvas);
resize();

// when it lands, in seconds, and how hard
const HITS = { snap: [0.31, 1], whip: [0.33, 0.8], hammer: [0.35, 1.3], clap: [0.33, 0.25], stilts: [0.92, 0.9] };
let [time, move, began, last, pose, speed] = [0, null, 0, elastic(0), null, 1];
let swing = { angle: 0, speed: 0, struck: true };
// how flat the sack is from side to side, after a clap
const squeeze = { much: 0, speed: 0 };
// whether the last one was with the left; `asked` is the move whose button was pressed
const lefts = {};
let asked = null;

function play(name) {
  if (!name) return;
  asked = name;
  if (SIDED.includes(name)) {
    lefts[name] = !(lefts[name] ?? true);
    if (lefts[name]) name += "Left";
  }
  [move, began, last] = [name, time, pose ? unturned(pose) : elastic(time)];
  swing.struck = false;
}

function step(delta) {
  time += delta;
  const rest = calm ? {} : elastic(time);
  pose = move ? movePose(move, time - began, last, rest, null) : rest;
  if (!pose) {
    move = null;
    pose = rest;
    mark();
  }
  applyPose(figure, pose);
  stretch(figure, pose, delta);
  const hit = move && HITS[asked];
  if (hit && !swing.struck && time - began >= hit[0]) Object.assign(swing, { struck: true, speed: swing.speed + 5.5 * hit[1] });
  if (hit && asked === "clap" && time - began >= hit[0] && time - began < 0.58) Object.assign(squeeze, { much: 0.5, speed: 0 });
  swing.speed += (-90 * swing.angle - 4 * swing.speed) * delta;
  swing.angle += swing.speed * delta;
  sack.swings.rotation.x = swing.angle;
  squeeze.speed += (-260 * squeeze.much - 9 * squeeze.speed) * delta;
  squeeze.much += squeeze.speed * delta;
  sack.swings.scale.set(1 - squeeze.much, 1 + squeeze.much * 0.25, 1 + squeeze.much * 0.45);
}

const GROUPS = [
  ["Attacks", [["snap", "Long punch"], ["whip", "Whip"], ["hammer", "Big hand"], ["clap", "Clap"], ["stilts", "Stilts"]]],
  ["Reactions", [["splat", "Guard: flat"], ["boggle", "Hit"], ["sway", "Cheer"], ["arrive", "Arrive"]]]
];
$("moves").innerHTML = GROUPS.map(([title, moves]) => `<div role="group" aria-label="${title}">${moves.map(([key, label]) => `<button type="button" id="move-${key}" data-move="${key}">${label}</button>`).join("")}</div>`).join("");
const mark = () => document.querySelectorAll("[data-move]").forEach(each => each.setAttribute("aria-pressed", String(!!move && each.dataset.move === asked)));
$("moves").addEventListener("click", ({ target }) => {
  play(target.closest("[data-move]")?.dataset.move);
  mark();
});
$("slow").addEventListener("change", ({ target }) => (speed = target.checked ? 0.25 : 1));
$("sleeves").addEventListener("change", ({ target }) => {
  for (const name of ["armR", "armL"]) figure.stretchy[name].mesh.material = target.checked ? COLOURS.jersey : COLOURS.skin;
});
mark();

// for looking at single moments
window.show = (name, seconds) => {
  window.held = true;
  if (name) {
    move = null;
    pose = null;
    play(name);
  } else [move, time] = [null, 0];
  for (let passed = 0; passed < seconds - 1e-6; passed += 1 / 120) step(1 / 120);
  renderer.render(scene, camera);
};
window.lengthOf = name => MOVES[name].seconds;

const timer = new THREE.Timer();
timer.connect(document);
renderer.setAnimationLoop(now => {
  timer.update(now);
  if (window.held) return;
  step(Math.min(timer.getDelta(), 0.05) * speed);
  controls.update();
  renderer.render(scene, camera);
});
// it opens with something happening
if (!calm) setTimeout(() => !move && (play("snap"), mark()), 900);
