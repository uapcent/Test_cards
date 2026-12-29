// Figures that stretch. This knows a figure only by its joints, so it works on every model that has them and none is built
// again: the pieces themselves are drawn out along a curve (lengthen.js). Who stretches is in data/stretchy.yaml.
//
// What it adds to a pose. All are x, y, z lists or numbers, so motion.js mixes them, and swings past the end, as with any joint:
//   stretchR, stretchL   [x, y, z]  how far a hand is from where its arm would have it: to the figure's left, up, forward
//   growR, growL         how much larger a hand is; 1 is twice as large
//   neck                 [x, y, z]  the same for the head
//   longR, longL         how much longer a leg is
//   squash               below 0 flat and wide, above 0 tall and thin
// Whoever does not stretch takes no notice of them.
import { bendArm, bendLeg, bendNeck, forgetLimbs, limbsOf, putAwayLimbs } from "./lengthen.js";
import { angles } from "./motion.js";

// Makes a figure stretchy
//   attack   its moves, by their names in poses.js
export function makeStretchy(figure, { attack } = {}) {
  if (!figure.bones.torso) return;
  figure.limbs = limbsOf(figure);
  figure.stretchy = { attack };
}

// It has its own shapes and its own size again, and does not stretch any more
export function forgetStretch(figure) {
  if (!figure.stretchy) return;
  forgetLimbs(figure.limbs);
  figure.limbs = figure.stretched = figure.stretchy = null;
  figure.body.scale.setScalar(1);
}

// It leaves the stage, but may come back: only what is on the graphics card goes, and that is sent there again
export function putAwayStretch({ limbs }) {
  if (limbs) putAwayLimbs(limbs);
}

// Before the figure is put on its feet: how much longer its legs are, for joints.js
export function noteLegs(figure, pose) {
  if (figure.limbs) figure.stretched = Object.fromEntries(["R", "L"].filter(side => figure.limbs[`leg${side}`]).map(side => [`leg${side}`, Math.max(0, angles(pose[`long${side}`])[0])]));
}

// At the end of applyPose. `delta` is the seconds since the last time; 0 for a picture that stands still
export function stretch(figure, pose, delta) {
  if (!figure.stretchy) return;
  for (const side of ["R", "L"]) {
    bendArm(figure, side, angles(pose[`stretch${side}`]), angles(pose[`grow${side}`])[0], delta);
    bendLeg(figure, side, figure.stretched[`leg${side}`] ?? 0);
  }
  bendNeck(figure, angles(pose.neck), delta);
  // as much of it as before, only elsewhere
  const tall = Math.max(0.14, 1 + angles(pose.squash)[0]);
  const wide = Math.min(1.9, tall ** -0.5);
  figure.body.scale.set(wide, tall, wide);
}
