// How long what is seen of an attack takes, from data/tactics-looks.yaml. Plain numbers, which the tests run; what it looks like
// is in effects.js.
import { SECONDS } from "../../../game/tactics/replay.js";
import { xOf, yOf } from "../../../game/tactics/board.js";

// when a move lets go of something, or its weapon is where it was going, in seconds (MOVES in poses.js)
const LEAVES = { fetch: 0.3, throw: 0.3, volley: 0.23, loose: 0.33, smash: 0.32, cast: 0.3 };
export const leavesAt = look => LEAVES[look.move] ?? SECONDS.attack;

// how long something is in the air over so many squares
const FLIES = { flat: far => 0.08 + far * 0.055, returns: far => 0.08 + far * 0.06, lobbed: far => 0.3 + far * 0.045 };
export const flightOf = (look, far) => (FLIES[look.flies] ?? FLIES.flat)(far);

// how long somebody takes who goes there first: a run has to be long enough for the blow at its end
export const rushOf = (look, far) => (look.leaps ? 0.44 : far === 0 && !look.runs ? 0 : Math.max(look.runs ? 0.34 : 0, 0.12 + 0.1 * far));

export const POURS = 0.26;
export const WEB = 0.14;
export const BEAM = 0.08;
// from when it is told that it strikes until what it strikes is hit
export const STRIKES = { lightning: 0.18, bombs: 0.45, tide: 0.5, collapse: 0.12, snow: 0.55 };

export const farOf = (from, to) => Math.max(Math.abs(xOf(to) - xOf(from)), Math.abs(yOf(to) - yOf(from)));

// How long an event takes until the next may happen, where that depends on how it looks, for beatsOf in replay.js.
//   kindOf   the piece of a unit by its id
export const timing = (looks, kindOf) => event => {
  if (event.type === "struck") return STRIKES[event.kind];
  if (event.type !== "attack" && event.type !== "rushed") return undefined;
  const look = looks[kindOf(event.unit.id)] ?? {};
  // a leap goes over whoever it hits, halfway
  if (event.type === "rushed") return rushOf(look, farOf(event.unit.square, event.to)) * (look.leaps ? 0.5 : 0.9);
  if (look.runs || look.leaps) return 0.02;
  if (look.throws) return leavesAt(look) + flightOf(look, farOf(event.unit.square, event.square));
  if (look.pours) return leavesAt(look) + POURS * 0.7;
  if (look.beam) return leavesAt(look) + BEAM;
  if (look.web) return leavesAt(look) + WEB;
  return leavesAt(look);
};
