import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { bendHoses, connectHoses } from "../src/lib/three/hoses.js";

const LONG = 4.6;

// a torso with an arm, a thing in its hand with a straight hose beside it, and where that goes in
function figureWith({ goesIn = true, stiff = false, loops = false } = {}) {
  const torso = new THREE.Group();
  const arm = new THREE.Group();
  arm.position.set(-0.4, -0.2, 0);
  const thing = new THREE.Group();
  thing.position.set(0, -0.5, 0.5);
  arm.add(thing);
  torso.add(arm);
  if (goesIn) {
    const place = new THREE.Group();
    place.name = "torso-hoseR";
    place.position.set(-0.25, 0.25, -0.57);
    place.rotation.z = Math.PI / 2;
    torso.add(place);
  }
  const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, LONG, 8, 60).translate(0, LONG / 2, 0));
  Object.assign(hose, { name: "hose", userData: { long: LONG, handle: 0.6, end: 0.2, stiff, loops } });
  hose.position.set(0, 0.5, -0.4);
  const scene = new THREE.Group();
  scene.add(new THREE.Group(), hose);
  return { torso, arm, thing, hoses: connectHoses(torso, [{ side: "right", scene, node: thing }]) };
}

const middleOf = ({ mesh, straight }, height) => {
  const { position } = mesh.geometry.attributes;
  const ring = Array.from({ length: position.count }, (_, at) => at).filter(at => Math.abs(straight[at * 3 + 1] - height) < 1e-4);
  // without the middle of the lid, and the corner that is there twice
  const box = new THREE.Box3().setFromPoints(ring.map(at => new THREE.Vector3().fromBufferAttribute(position, at)));
  return box.getCenter(new THREE.Vector3());
};

for (const kind of ["hanging", "stiff", "loops"]) test(`a hose (${kind}) is fixed at both ends and stays as long as it is, however the arm moves`, () => {
  const figure = figureWith({ [kind]: true });
  const [hose] = figure.hoses;
  for (const angle of [0, -45, -90, -165, 45]) {
    figure.arm.rotation.x = THREE.MathUtils.degToRad(angle);
    bendHoses(figure);
    figure.torso.updateMatrixWorld(true);
    const leaves = figure.thing.localToWorld(new THREE.Vector3(0, 0.5, -0.4));
    assert.ok(middleOf(hose, 0).distanceTo(leaves) < 0.01, `at the hand, ${angle}`);
    assert.ok(middleOf(hose, LONG).distanceTo(hose.goesIn.position) < 0.01, `at the back, ${angle}`);
    const line = Array.from({ length: 61 }, (_, at) => middleOf(hose, (at * LONG) / 60));
    const length = line.slice(1).reduce((sum, point, at) => sum + point.distanceTo(line[at]), 0);
    assert.ok(Math.abs(length - LONG) < 0.1, `${length} long, ${angle}`);
  }
});

test("without a place for it on the back there is no hose", () => {
  assert.deepEqual(figureWith({ goesIn: false }).hoses, []);
});
