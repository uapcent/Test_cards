import { playUi } from "./sound.js";

// What is heard of the figures: somebody being picked, and a blow. The site makes both sounds
// itself (sound.js). Under `npm run dev`, if the game's recordings are on this computer, the
// figures speak and strike with the sound of their weapon instead (gameSounds.js).
let game = null;
if (import.meta.env.DEV) {
  import("./gameSounds.js").then(async found => {
    if (await found.load()) game = found;
  });
}

// `figure` is { id, name }, with its BrickLink ID
export function picked(figure, owned) {
  playUi(owned ? "drop" : "locked");
  game?.speak(figure);
}

// A blow, as in gameSounds.js. `otherwise` makes the site's own sound for it.
export function strike(blow, otherwise) {
  if (game) game.strike(blow);
  else otherwise();
}
