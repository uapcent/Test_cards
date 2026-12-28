// The recordings of the LEGO games (gameSounds.js), if they are on this computer: they are copyrighted, so they are only
// looked for under `npm run dev`, and a build has neither them nor their list. Everywhere else this stays null, and the
// site makes its sounds itself. Those of the unlock show are in unlockSound.js.
let game = null;
if (import.meta.env.DEV) {
  import("./gameSounds.js").then(async found => {
    if (await found.load()) game = found;
  });
}

export const recordings = () => game;
