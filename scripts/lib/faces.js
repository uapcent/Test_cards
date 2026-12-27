import { withLine } from "./heldItems.js";

// Changes which face of a figure is in front and which it fights with in the text of data/faces.yaml, and nothing else
// in it. As it is by itself, the first in front and the second for fighting, it has no line.
//   front, fight   1 or 2
//   name, theme    for a figure that had no line yet, as in withHands
export function withFaces(text, { id, front, fight, name, theme }) {
  return withLine(text, { id, says: [front === 2 && "front: 2", fight === 1 && "fight: 1"].filter(Boolean).join(", "), name, theme });
}
