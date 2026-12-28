import { recordings } from "./recordings.js";
import { isLightsaber, isRepulsor } from "./shiningItems.js";
import { playUi, startHum } from "./sound.js";

// What is heard of the figures: somebody being picked, a blow, and thrusters and lightsabers that hum. The
// site makes these sounds itself (sound.js). Under `npm run dev`, if the game's recordings are on this computer, the
// figures speak and strike with the sound of their weapon instead, and lightsabers hum with theirs (gameSounds.js), but
// the thrusters and the repulsors stay the site's own.

// who holds what, once that is there
let hands = null;
import("../data/heldItems.js").then(({ heldBy }) => (hands = heldBy), () => {});
// and what their guns shoot
let shotOf = null;
import("../data/shots.js").then(found => (shotOf = found.shotOf), () => {});

// `figure` is { id, name }, with its BrickLink ID
export function picked(figure, owned) {
  playUi(owned ? "drop" : "locked");
  recordings()?.speak(figure);
}

// A blow, as in gameSounds.js. With `shots`, a gun goes off at those moments, in seconds from now. `otherwise` makes the site's own sound for it.
export function strike(blow, otherwise) {
  const { side, lands } = blow;
  const game = recordings();
  // with two different weapons they fight with the right one, as in three/weapons.js
  const { right, left } = hands?.(blow.by?.id) ?? {};
  const weapon = right ?? left;
  if (isRepulsor(weapon)) playUi("repulsor", { side, lands });
  // the game has its own
  if (isLightsaber(weapon) && !game) playUi("saber", { side, lands });
  const shot = !game && shotOf?.(blow.by?.id, weapon);
  if (shot) for (const at of blow.shots ?? [Math.max(0, lands - 0.06)]) playUi(shot.bullet ? "gunshot" : "blaster", { side, at });
  if (game) game.strike(blow);
  else otherwise();
}

// The thrusters and lightsabers of a 3D figure that has come on a stage. Returns what puts them out.
// Thrusters that stand on the floor only idle
const IDLES = 0.45;
export function hum({ jets, sabers, personality, idle }, pan = 0) {
  const flies = personality === "flying" && idle === "personality";
  const humming = [
    jets?.length && startHum("jets", { level: flies ? 1 : IDLES, pan }),
    sabers?.length && (recordings()?.humSaber(pan) ?? startHum("saber", { pan }))
  ].filter(Boolean);
  return () => humming.forEach(stop => stop());
}
