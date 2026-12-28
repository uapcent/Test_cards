import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createModel } from "../../../../src/lib/three/figures.js";
import { GROUPS, splitInTen } from "./groups.js";
import { AWARD, BURST, GIVES, QUICK, REACH, ease, lengthOf, showAt, turnAt } from "../../../../src/lib/minikitShow.js";

// ?kit=dim014b&show=6,1&at=1.8 stops the show of one new group on six at 1.8 s; ?kit=...&row&at=0 the row.
const asked = new URLSearchParams(location.search);
const frozen = asked.has("at") ? Number(asked.get("at")) : null;
const $ = id => document.getElementById(id);

const KITS = [
  { id: "sw1340", name: "Droideka", theme: "Star Wars", have: 10 },
  { id: "sw1380", name: "Gonk Droid", theme: "Star Wars", have: 4 },
  { id: "sw0591", name: "PK Droid", theme: "Star Wars", have: 0 },
  { id: "dim014b", name: "Dalek", theme: "Miscellaneous", have: 10 },
  { id: "tlm093", name: "Unikitty", theme: "Lego City", have: 7 },
  { id: "tlm091", name: "Angry Unikitty", theme: "Lego City", have: 10 },
  { id: "tlm077", name: "Another Unikitty", theme: "Lego City", have: 2 }
];

const canvas = document.querySelector("canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const sun = new THREE.DirectionalLight("#fff4e0", 2);
sun.position.set(-3, 6, 5);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

// A model as ten groups round its own middle, one unit from there to its farthest corner
async function load(kit) {
  const { root } = await createModel(kit.id);
  root.updateMatrixWorld(true);
  const bricks = [];
  root.traverse(node => /^torso(-\d+)?$/.test(node.name) && (node.isMesh || node.children.some(child => child.isMesh && !/^torso/.test(child.name))) && bricks.push(node));
  const boxes = bricks.map(node => new THREE.Box3().setFromObject(node));
  const box = boxes.reduce((sum, each) => sum.union(each), new THREE.Box3());
  const holder = new THREE.Group();
  const scale = 1 / box.getBoundingSphere(new THREE.Sphere()).radius;
  const middle = box.getCenter(new THREE.Vector3());
  kit.floor = (box.min.y - middle.y) * scale;
  kit.groups = splitInTen(boxes.map(({ min, max }) => ({ low: min.toArray(), high: max.toArray() }))).map(({ bricks: list, from }) => {
    const group = new THREE.Group();
    for (const index of list) {
      const brick = bricks[index].clone(true);
      // the first brick is the bone all the others hang from
      brick.children.filter(child => /^torso/.test(child.name) && bricks.some(each => each.name === child.name)).forEach(child => child.removeFromParent());
      brick.applyMatrix4(bricks[index].parent.matrixWorld);
      group.add(brick);
    }
    const inner = new THREE.Group();
    inner.scale.setScalar(scale);
    group.children.slice().forEach(brick => (brick.position.sub(middle), inner.add(brick)));
    group.add(inner);
    holder.add(group);
    return { group, from: new THREE.Vector3(...from), size: list.length };
  });
  kit.model = holder;
  kit.shown = kit.have;
}
await Promise.all(KITS.map(load));
console.log(JSON.stringify(KITS.map(kit => [kit.name, kit.groups.map(each => each.size).join(" ")])));

let chosen = Math.max(0, KITS.findIndex(kit => kit.id === asked.get("kit")));
let slid = { from: 0, at: -9 };
let show = null; // { had, added, began }
let burst = null;
let apart = false;
const now = () => performance.now() / 1000;

const rad = THREE.MathUtils.degToRad;
const place = (kit, on, state) => kit.groups.forEach(({ group, from }, index) => {
  group.visible = index < on || Boolean(state && index === on && state.size > 0);
  group.position.set(0, 0, 0);
  group.scale.setScalar(1);
  if (!state) return;
  const coming = kit.groups[on]?.from;
  if (index === on) {
    group.scale.setScalar(Math.max(0.001, state.size));
    group.position.copy(from).multiplyScalar(REACH * state.out);
  }
  if (coming) group.position.addScaledVector(coming, -REACH * GIVES * state.knock);
});

function drawShow(t) {
  const kit = KITS[chosen];
  const state = showAt(t, show.had, show.added);
  if (kit.model.parent !== scene) (scene.clear(), scene.add(sun, kit.model));
  const turn = turnAt(t);
  kit.model.position.set(0, state.drop * 3.4, 0);
  kit.model.scale.setScalar(1);
  kit.model.quaternion.setFromEuler(new THREE.Euler(rad(turn.x), 0, rad(turn.z), "XZY")).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rad(turn.y)));
  place(kit, state.on, state);
  const complete = show.had + show.added >= GROUPS;
  const after = t - lengthOf(show.had, show.added) + (complete ? BURST + AWARD : 0);
  if (complete && after > 0) {
    burst ??= makeBurst(kit);
    burst(after);
  }
  camera.position.set(0, 0, 6);
  camera.lookAt(0, 0, 0);
  $("title").style.opacity = Math.min(1, t);
  $("count").textContent = `${state.count}/${GROUPS}`;
  $("count").style.transform = `scale(${1 + 0.25 * state.knock})`;
  $("name").textContent = "";
  if (frozen === null && after > (complete ? 3 : 0.4)) {
    if (!show.replay) kit.have = show.had + show.added;
    kit.shown = kit.have;
    show = burst = null;
    draw();
  }
}

// The finished model flies apart, each group its own way, with five studs from each
function makeBurst(kit) {
  const coins = Array.from({ length: 50 }, (_, index) => {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 18), new THREE.MeshStandardMaterial({ color: ["#ffc21a", "#dfe5ee", "#2f7dff"][index % 3], metalness: 0.55, roughness: 0.25 }));
    const angle = index * 2.4;
    return { coin, speed: new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0.3).multiplyScalar(1.1 + (index % 5) * 0.35), turn: index };
  });
  coins.forEach(({ coin }) => scene.add(coin));
  return after => {
    kit.groups.forEach(({ group }, index) => {
      group.position.set(Math.cos(index * 2.4), Math.sin(index * 2.4), 0).multiplyScalar(after * (1.4 + (index % 3) * 0.4));
      group.rotation.set(after * 2, after * 3, 0);
      group.visible = after < 2.6;
    });
    coins.forEach(({ coin, speed, turn }) => {
      coin.position.copy(speed).multiplyScalar(after);
      coin.rotation.set(turn + after * 5, 0, turn);
      coin.scale.setScalar(Math.max(0.001, 1 - after / 2.6));
    });
    if (after > 2.6) {
      coins.forEach(({ coin }) => coin.removeFromParent());
      kit.groups.forEach(({ group }) => group.rotation.set(0, 0, 0));
    }
  };
}

let stepped = 0;
function drawRow(t) {
  const left = 1 - ease((t - slid.at) / 1);
  if (frozen === null && t - stepped > QUICK) {
    stepped = t;
    const kit = KITS[chosen];
    const wanted = apart && kit.have === GROUPS ? 1 : kit.have;
    kit.shown += Math.sign(wanted - kit.shown);
  }
  scene.clear();
  scene.add(sun);
  const narrow = canvas.clientWidth < 700;
  for (const step of narrow ? [-1, 0, 1] : [-2, -1, 0, 1, 2]) {
    const index = (chosen + step + KITS.length) % KITS.length;
    const kit = KITS[index];
    const wave = (every, of) => of * Math.sin((t / every) * Math.PI * 2 + index);
    kit.model.position.set((step + left * slid.from) * 2.3, 0.12 + wave(4.5, 0.04), 0);
    kit.model.rotation.set(rad(wave(8, 5)), rad(-28 + wave(9, 5)), rad(wave(10, 5)));
    kit.model.scale.setScalar(step ? 0.72 : 1);
    place(kit, kit.shown, null);
    scene.add(kit.model);
    const pad = new THREE.Mesh(padShape, padLook);
    pad.position.set((step + left * slid.from) * 2.3, -1.12, 0);
    scene.add(pad);
  }
  camera.position.set(0, 0.7, narrow ? 7.5 : 8.6);
  camera.lookAt(0, -0.25, 0);
}
const padShape = new THREE.CylinderGeometry(0.85, 0.95, 0.12, 40);
const padLook = new THREE.MeshStandardMaterial({ color: "#39435a", roughness: 0.5, metalness: 0.3 });

function draw() {
  const kit = KITS[chosen];
  const done = kit.have === GROUPS;
  $("title").style.opacity = show ? 1 : 0;
  $("count").textContent = "";
  if (!show) $("name").innerHTML = done ? `${kit.name}<small>${kit.theme}</small>` : `<span style="color:#ff007f">${kit.have}/${GROUPS}</span><small>${kit.name} · ${kit.theme}</small>`;
  $("add").disabled = Boolean(show) || done;
  $("watch").disabled = Boolean(show) || !kit.have;
  $("hold").disabled = Boolean(show) || !done;
  $("left").hidden = $("right").hidden = Boolean(show);
  $("themes").innerHTML = ["All", ...new Set(KITS.map(each => each.theme))].map((theme, index) => `<span class="${index ? "" : "on"}">${theme} ${KITS.filter(each => (!index || each.theme === theme) && each.have === GROUPS).length}/${KITS.filter(each => !index || each.theme === theme).length}</span>`).join("");
  $("tiles").innerHTML = [...new Set(KITS.map(each => each.theme))].map(theme => `<h2>${theme}</h2>${KITS.map((each, index) => (each.theme === theme ? `<button data-kit="${index}" class="${index === chosen ? "on" : ""} ${each.have === GROUPS ? "done" : ""}"><b>${each.have === GROUPS ? "✓" : each.have ? `${each.have}/${GROUPS}` : "?"}</b>${each.name}</button>` : "")).join("")}`).join("");
}

const go = to => {
  slid = { from: Math.sign(to - chosen), at: now() };
  chosen = (to + KITS.length) % KITS.length;
  draw();
};
const start = (had, added, replay) => {
  show = { had, added, replay, began: now() };
  draw();
};
$("left").onclick = () => go(chosen - 1);
$("right").onclick = () => go(chosen + 1);
$("tiles").onclick = event => event.target.closest("button") && !show && go(Number(event.target.closest("button").dataset.kit));
$("add").onclick = () => start(KITS[chosen].have, 1, false);
$("watch").onclick = () => start(0, KITS[chosen].have, true);
$("hold").onpointerdown = () => (apart = true);
addEventListener("pointerup", () => (apart = false));

if (asked.has("show")) {
  const [had, added] = asked.get("show").split(",").map(Number);
  show = { had, added, began: now() };
}
if (asked.has("shown")) KITS[chosen].shown = Number(asked.get("shown"));
draw();

function frame() {
  const { clientWidth: width, clientHeight: height } = canvas;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  if (show) drawShow(frozen ?? now() - show.began);
  else drawRow(frozen ?? now());
  renderer.render(scene, camera);
  document.body.dataset.ready = "yes";
  requestAnimationFrame(frame);
}
frame();
