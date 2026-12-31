// Where the camera of the 3D arena is, and how far it may go: never so low, or so far, that the end of the plain is seen.
// From the corner, as in Into the Breach: rows of squares then hide each other least.
export const CAMERA = {
  camera: [-23.5, 38, 23.5],
  target: [0, 0, 0],
  wide: 1.32,
  limits: { up: [42, 68], near: 20, far: 54, aside: 9 }
};
// The window the board is seen through is never narrower for its height than this (board3d.css), or the camera, which then
// sees more above and below, would see where the plain ends
export const NARROWEST = 0.87;
