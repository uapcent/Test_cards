import { createStore } from "./store.js";

// Whether the details show the 3D figure instead of its picture, and whether whoever is
// looking has found out that it turns. Remembered in the browser.
export const figureView = createStore({ solid: true, turned: false }, { key: "figure-view" });
