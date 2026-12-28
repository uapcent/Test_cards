// Which things in a hand give light, by their name in scripts/held-items.yaml. For how they look (three/jets.js and
// three/sabers.js) and for how they sound (figureSound.js), which has to do without the 3D library.
export const isRepulsor = item => /(^|-)repulsor$/.test(item ?? "");
export const isLightsaber = item => /(^|-)lightsaber(-|$)/.test(item ?? "");

// When a gun goes off during its move, in seconds from its beginning: just before each recoil of `shoot` and `shootLow` in three/poses.js
export const SHOTS = [0.16, 0.36];
