import { minikits } from "../data/minikits.js";
import { withPiece } from "./minikits.js";
import { createStore } from "./store.js";

// How far you are with each minikit, and which one you are building. Saved in the browser on its own, apart from the
// packs: whoever hands out a piece only calls addPiece(). The packs do now, and battles are meant to later.
const store = createStore({ counts: {}, building: null }, { key: "minikits", save: ({ counts, building }) => ({ counts, building }) });

export const useMinikitStore = store.use;

export const chooseMinikit = id => store.set({ building: id });

// A piece of the kit being built was found. Says which, { id, had }, or null if everything is finished
export function addPiece() {
  const found = withPiece(minikits, store.get());
  if (!found) return null;
  store.set(found.progress);
  return found.piece;
}

export const forgetMinikits = () => store.set({ counts: {}, building: null });
