import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import * as THREE from "three";
import { withFaces } from "../scripts/lib/faces.js";
import { faceDuring, faceFront, freeSkull, maskOf, noteMove, turnSkull } from "../src/lib/three/faces.js";
import { STYLES } from "../src/lib/three/weapons.js";

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const text = read("data/faces.yaml");
const { figures } = JSON.parse(read("assets/figures_3d/index.json"));

test("only figures whose head has two faces have any chosen, and nothing that goes without saying", () => {
  for (const [id, { front, fight, ...rest }] of Object.entries(load(text))) {
    assert.equal(figures[id]?.faces, 2, id);
    assert.ok(front === 2 || fight === 1, id);
    assert.ok([undefined, 2].includes(front) && [undefined, 1].includes(fight), id);
    assert.deepEqual(rest, {}, id);
  }
});

test("saving the faces of a figure changes its line and no other", () => {
  const plain = text.replace(/\r\n/g, "\n");
  const without = plain.split("\n").filter(line => !line.startsWith("sh0145:")).join("\n");
  assert.equal(withFaces(plain, { id: "sh0145", front: 1, fight: 2 }), without);
  assert.equal(withFaces(without, { id: "sh0145", front: 2, fight: 2, name: "Green Lantern", theme: "DC Comics" }), plain);
  assert.equal(load(withFaces(plain, { id: "sh0145", front: 2, fight: 1 })).sh0145.fight, 1);
});

test("everybody fights with the fighting face and cheers with the other", () => {
  for (const faces of [{ front: 1, fight: 2 }, { front: 2, fight: 1 }, { front: 1, fight: 1 }]) {
    for (const { attack, guard, cheer } of Object.values(STYLES)) {
      for (const move of [...attack, "hit"]) assert.equal(faceDuring(faces, move), faces.fight, move);
      assert.equal(faceDuring(faces, guard), faces.fight, guard);
      assert.equal(faceDuring(faces, cheer), 3 - faces.fight, cheer);
    }
    for (const move of [null, "land"]) assert.equal(faceDuring(faces, move), faces.front);
  }
});

// a head as the models have it: of several materials, or a single mesh that its hair hangs from
function heads() {
  const make = head => {
    head.name = "head";
    head.position.set(0, 0.6, 0);
    const hair = new THREE.Mesh();
    hair.name = "head-1";
    head.add(hair);
    const torso = new THREE.Group();
    torso.add(head);
    return torso;
  };
  const several = new THREE.Group();
  several.add(Object.assign(new THREE.Mesh(), { name: "mesh_1" }), Object.assign(new THREE.Mesh(), { name: "mesh_1_1" }));
  return [make(several), make(new THREE.Mesh())];
}

test("the face turns and the hair stays", () => {
  for (const torso of heads()) {
    const skull = freeSkull(torso.getObjectByName("head"));
    const head = torso.getObjectByName("head");
    const hair = torso.getObjectByName("head-1");
    assert.equal(torso.children.length, 1);
    assert.equal(head.position.y, 0.6);
    assert.equal(hair.parent, head);
    assert.ok(skull.children.length > 0 && skull.children.every(node => node.isMesh && node !== hair && node.position.y === 0));

    const figure = { skull, faces: { front: 2, fight: 1 } };
    faceFront(figure);
    assert.equal(skull.rotation.y, Math.PI);
    const actor = { figure, move: "slash", shows: null, until: 0 };
    let seconds = 0;
    const pass = time => {
      for (let left = time; left > 0; left -= 0.016) {
        noteMove(actor, (seconds += 0.016));
        turnSkull(actor, 0.016, false);
      }
    };
    pass(0.05);
    assert.ok(skull.rotation.y > 0 && skull.rotation.y < Math.PI);
    pass(0.15);
    assert.equal(skull.rotation.y, 0);
    // a moment longer than the move, and then back
    actor.move = null;
    pass(0.5);
    assert.equal(skull.rotation.y, 0);
    pass(0.7);
    assert.equal(skull.rotation.y, Math.PI);
  }
});

test("one built from bricks changes the bricks of its face, and nothing else", () => {
  const scene = new THREE.Group();
  const [body, first, second] = ["torso-1", "face-1", "face-2"].map(name => Object.assign(new THREE.Mesh(), { name }));
  first.userData.face = 1;
  second.userData.face = 2;
  scene.add(body, first, second);
  const seen = () => [body, first, second].map(node => node.visible);

  const figure = { mask: maskOf(scene), faces: { front: 1, fight: 1 } };
  faceFront(figure);
  assert.deepEqual(seen(), [true, true, false]);
  for (const [shows, is] of [["cheer", [true, false, true]], ["hit", [true, true, false]], [null, [true, true, false]]]) {
    turnSkull({ figure, shows }, 0.016, false);
    assert.deepEqual(seen(), is, `${shows}`);
  }
});
