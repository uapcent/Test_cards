import { createStore } from "./store.js";

// Whether whoever is looking has stopped what moves by itself: the 3D figures and the foil of the cards. What they do
// themselves still moves, such as an attack or turning a figure. Remembered in the browser.
export const animations = createStore({ paused: false }, { key: "animations" });

// for the stylesheets
if (typeof document !== "undefined") {
  const tell = () => document.documentElement.classList.toggle("is-paused", animations.get().paused);
  animations.subscribe(tell);
  tell();
}
