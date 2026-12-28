import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load } from "js-yaml";
import { correctionOf, numberOf, wholeNotes } from "../scripts/lib/corrections.js";

const { parts, figures, colours } = load(fs.readFileSync(new URL("../scripts/figures3d.yaml", import.meta.url), "utf8"));
const drawn = new Set(fs.readdirSync(new URL("../scripts/figures3d-parts/", import.meta.url)).map(file => file.replace(/\.dat$/, "")));

test("a print is corrected like its mould", () => {
  assert.deepEqual(correctionOf(parts, "522pb006"), { fix: { file: "50231c01.dat" }, from: "522" });
  assert.equal(correctionOf({ 1: { file: "a.dat", on: "hips" } }, "1pb02").from, "1");
  // its own word goes before that of the mould
  assert.deepEqual(correctionOf({ 1: { file: "a.dat", on: "hips" }, "1pb02": { on: "head" } }, "1pb02").fix, { file: "a.dat", on: "head" });
});

test("one with a file of its own, or left out, has nothing of its mould", () => {
  const some = { 1: { file: "a.dat", on: "hips" }, "1pb02": { file: "b.dat" }, "1pb03": { skip: "why" } };
  assert.deepEqual(correctionOf(some, "1pb02"), { fix: { file: "b.dat" }, from: null });
  assert.deepEqual(correctionOf(some, "1pb03"), { fix: { skip: "why" }, from: null });
});

test("what is said of a photo stays with its own print, and a body has no mould", () => {
  assert.deepEqual(correctionOf({ 1: { file: "a.dat", photo: "1", fromPicture: {} } }, "1pb02").fix, { file: "a.dat" });
  for (const id of ["973pb0001c01", "3626pb0001", "970c00pb01"]) assert.deepEqual(correctionOf({ [numberOf(id)]: { file: "a.dat" } }, id), { fix: {}, from: null });
});

test("a part we drew is found by its number", () => {
  assert.deepEqual(correctionOf(parts, "34809", drawn).fix, { file: "34809.dat" });
  assert.deepEqual(correctionOf(parts, "29249", drawn).fix, { file: "29249.dat", on: "hips" });
});

test("no print repeats what its mould says", () => {
  const same = Object.keys(parts).filter(id => numberOf(id) !== id && parts[numberOf(id)] && JSON.stringify(parts[id]) === JSON.stringify(parts[numberOf(id)]));
  assert.deepEqual(same, []);
});

test("feet puts one under each foot", () => {
  const { notes } = wholeNotes({ feet: { part: "3062", file: "3062b.dat" }, parts: { 1: { on: "head" } } });
  assert.deepEqual(notes, { parts: { 1: { on: "head" }, 3062: { on: "legR", move: [-10, 28, 0], also: [{ file: "3062b.dat", on: "legL", move: [10, 28, 0] }] } } });
  assert.deepEqual(wholeNotes({ feet: { file: "6141.dat", colour: "Trans-Red" } }).notes.add.map(({ on, colour }) => [on, colour]), [["legR", "Trans-Red"], ["legL", "Trans-Red"]]);
  for (const [id, { feet }] of Object.entries(figures)) if (feet) assert.ok(feet.file && (feet.part || colours[feet.colour]), id);
});

test("what comes from a build is not put on the figure a second time", () => {
  const of = (notes, more) => wholeNotes(notes, { parts: ["3069", "2569", "973pb1c01", "4073"].map(id => ({ id })), bricks: [{ file: "3069b.dat" }, { file: "2569.dat" }, { file: "973.dat" }], held: ["4073"], ...more }).skipped;
  assert.deepEqual(of({ limbs: {} }), ["2569", "3069"]);
  // what its notes say goes first
  assert.deepEqual(of({ limbs: {}, parts: { 2569: { on: "head" } } }), ["3069"]);
  // what it holds only counts on a hose: a thruster under the foot can be the same part as the one in the hand
  assert.deepEqual(of({}), []);
  assert.deepEqual(of({ hoses: {} }), ["4073"]);
});
