import { createStore } from "./store.js";
import { setMuted, setVolume } from "./sound.js";

// Whether the site makes sound, and how loud. Remembered in the browser.
export const soundSettings = createStore({ muted: false, volume: 0.7, music: true }, { key: "sound" });

const apply = () => {
  const { muted, volume } = soundSettings.get();
  setMuted(muted);
  setVolume(volume);
};
apply();

export function updateSound(patch) {
  soundSettings.set(patch);
  apply();
}
