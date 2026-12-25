import { createStore } from "../../lib/store.js";
import { callDevServer } from "./registerShared.js";

// What was marked by hand as wrong with a figure's cutout or its 3D model, and what it should
// hold: { njo0262: { picture: ["cropped"], model: ["print"], holds: "", note: "" } }. The dev
// server keeps it in scripts/figure-marks.json, where whoever corrects them looks.
export const PICTURE = { cropped: "Badly cropped", blurry: "Blurry", figure: "Wrong picture", other: "Something else" };
export const MODEL = {
  missing: "Texture missing",
  print: "Texture wrong",
  offset: "Texture out of place",
  colour: "Colour",
  part: "Wrong part",
  place: "Part out of place",
  other: "Something else"
};

const NOTHING = { picture: [], model: [], holds: "", note: "" };
const store = createStore({ marks: {}, error: null });
let asked = false;

// `marks` has them all; `error` says why the last one was not saved
export function useFigureMarks() {
  if (!asked) {
    asked = true;
    callDevServer("figure-marks").then(
      marks => store.set({ marks }),
      problem => store.set({ error: problem.message })
    );
  }
  return store.use();
}

export const markOf = (marks, id) => ({ ...NOTHING, ...marks[id] });

// Changes what is marked for a figure; with nothing left it goes. Typing is saved once it
// pauses, each figure on its own
const waiting = {};
export function mark(id, change) {
  const entry = { ...markOf(store.get().marks, id), ...change };
  const empty = !entry.picture.length && !entry.model.length && !entry.holds.trim() && !entry.note.trim();
  store.set(({ marks: { [id]: _, ...rest } }) => ({ marks: empty ? rest : { ...rest, [id]: entry } }));
  clearTimeout(waiting[id]);
  waiting[id] = setTimeout(() => {
    callDevServer("figure-marks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, entry: empty ? null : entry }) }).then(
      () => store.set({ error: null }),
      problem => store.set({ error: `Not saved: ${problem.message}` })
    );
  }, 350);
}

// Everything marked, in words
export const inWords = ({ picture, model, holds, note }) =>
  [
    picture.length && `Picture: ${picture.map(each => PICTURE[each].toLowerCase()).join(", ")}`,
    model.length && `3D: ${model.map(each => MODEL[each].toLowerCase()).join(", ")}`,
    holds && `Holds: ${holds}`,
    note
  ]
    .filter(Boolean)
    .join(" · ");

// ---------- pictures corrected in a drawing program ----------

// Reads a chosen file as a picture of `type`, no taller than `tallest`
export async function readPicture(file, type, tallest = 4000) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That file is not a picture.");
  });
  const scale = Math.min(1, tallest / bitmap.height);
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(done => canvas.toBlob(done, type, 0.9));
  if (blob?.type !== type) throw new Error("This browser cannot write that kind of picture; use Chrome or Edge.");
  return { blob, width: canvas.width, height: canvas.height };
}

export const sendPicture = (path, blob) => callDevServer(path, { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
