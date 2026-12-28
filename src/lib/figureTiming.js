import { createStore } from "./store.js";

// How often the 3D figures take another pose. In a film made with real bricks they are moved by hand between two pictures,
// so a pose stays for two or three of the 24 there are in a second, while the camera and the light go on as always.
//   [while nothing happens, during a move], in poses a second; 0 is every time the screen is drawn
export const TIMINGS = { smooth: [0, 0], twos: [12, 12], threes: [8, 8], mixed: [8, 12] };

// What the site does. The review page tries the others, and the browser remembers which
export const TIMING = "smooth";
export const figureTiming = createStore({ timing: TIMING }, { key: "figure-timing" });

// The last moment somebody took another pose
export const heldAt = (seconds, rate) => (rate ? Math.floor(seconds * rate + 1e-6) / rate : seconds);

// Somebody whose legs go this fast has to take as many poses, or they would seem to run backwards
export const atLeast = (rate, fast = 0) => (rate ? Math.max(rate, fast) : rate);
