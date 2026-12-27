import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import * as THREE from "three";
import { burnJets, douseJets, flashAt, jetsOf, lightJets, palmsOf, roomFor } from "../src/lib/three/jets.js";
import { MOVES } from "../src/lib/three/poses.js";

const MODELS = new URL("../assets/figures_3d/", import.meta.url);
const BONES = ["torso", "head", "armR", "armL", "handR", "handL", "hips", "legR", "legL"];

// The bones of a finished model, with shapes that have only their size
function bonesOf(file) {
  let data = fs.readFileSync(new URL(file, MODELS));
  if (data[0] === 0x1f) data = gunzipSync(data);
  const { nodes, meshes, materials, accessors } = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
  const made = nodes.map(({ name, translation, mesh }) => {
    const node = Object.assign(new THREE.Group(), { name: name ?? "" });
    if (translation) node.position.set(...translation);
    for (const { attributes, material } of meshes[mesh]?.primitives ?? []) {
      const { min, max } = accessors[attributes.POSITION];
      const corners = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...min), new THREE.Vector3(...max)]);
      node.add(new THREE.Mesh(corners, new THREE.MeshStandardMaterial({ transparent: materials[material].alphaMode === "BLEND" })));
    }
    return node;
  });
  nodes.forEach(({ children = [] }, at) => children.forEach(child => made[at].add(made[child])));
  return Object.fromEntries(made.filter(({ name }) => BONES.includes(name)).map(node => [node.name, node]));
}

test("whoever has thrusters burns, and nobody else does", () => {
  const found = {};
  for (const file of fs.readdirSync(MODELS).filter(name => /\.glb(\.gz)?$/.test(name))) {
    const jets = jetsOf(bonesOf(file));
    if (jets.length > 0) found[file.split(".")[0]] = jets.map(({ bone }) => bone.name).join(" ");
  }
  const feet = "legR legL";
  assert.deepEqual(found, {
    col451: "torso", // Jetpack Racer
    sh0084: feet, // Iron Patriot
    sh0127: feet, // Star-Lord
    sh0164: feet,
    sh0165: feet, // Ultron Sentry
    sh0166: feet,
    sh0213: feet,
    sh0229: feet, // under two pieces
    sh0232: feet,
    sh0819: feet // War Machine
  });
  const [two] = jetsOf(bonesOf("sh0229.glb"));
  assert.equal(two.meshes.length, 2);
  assert.ok(Math.abs(two.at.y + 1.5) < 0.01);
});

// a leg with a thruster of half a stud, in a colour, and a repulsor
function figureWith() {
  const plastic = colour => new THREE.MeshStandardMaterial({ color: colour, transparent: true });
  const legR = new THREE.Group();
  legR.name = "legR";
  const thruster = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5).translate(-0.25, -0.75, 0), plastic("#200000"));
  legR.add(thruster);
  legR.position.y = 2;
  const root = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), plastic("#200000"));
  root.add(legR, palm);
  const bones = { legR };
  const figure = { root, bones, jets: jetsOf(bones), palms: palmsOf([{ side: "right", name: "red-repulsor", node: palm }, { side: "left", name: "revolver", node: palm }]), weapon: { style: "magic", hand: "right" } };
  return { figure, thruster, legR };
}

test("they are lit on a stage only, and leave nothing behind", () => {
  const { figure, thruster } = figureWith();
  const { material } = thruster;
  const count = () => {
    let nodes = 0;
    figure.root.traverse(() => nodes++);
    return nodes;
  };
  const before = count();
  assert.equal(figure.palms.length, 1);
  lightJets(figure);
  assert.ok(count() > before && thruster.material !== material);
  douseJets(figure);
  assert.equal(count(), before);
  assert.equal(thruster.material, material);
  // and again, as after it was built out of its pieces
  lightJets(figure);
  douseJets(figure);
  douseJets(figure);
  assert.equal(count(), before);
});

test("a flame reaches the floor and no further, and without room there is only a glow", () => {
  assert.equal(roomFor(5, -1), roomFor(50, -1));
  assert.ok(Math.abs(roomFor(0.4, -0.8) - 0.5) < 1e-9);
  assert.equal(roomFor(0, -1), 0);
  assert.equal(roomFor(0.1, 0.5), roomFor(5, -1));

  const { figure, legR } = figureWith();
  lightJets(figure);
  const [{ flames, halo }] = figure.lit.jets;
  const actor = { figure, seed: 0, move: null, began: null };
  burnJets(actor, 1, 1, false);
  assert.ok(flames.every(flame => flame.visible));
  legR.position.y = 0.9;
  burnJets(actor, 2, 1, false);
  assert.ok(flames.every(flame => !flame.visible) && halo.material.opacity > 0.3);
});

test("a repulsor goes off while the arm is out, and not at rest", () => {
  const { seconds, steps } = MOVES.cast;
  const [out] = steps.find(([, pose]) => pose === "cast");
  const most = Array.from({ length: 100 }, (_, at) => at / 100).reduce((best, at) => (flashAt(at) > flashAt(best) ? at : best));
  assert.ok(Math.abs(most - out * seconds) < 0.05, `${most}`);
  assert.equal(flashAt(null), 0);
  assert.equal(flashAt(seconds), 0);
});
