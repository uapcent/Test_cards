// How scripts/figures3d.yaml is read: what is said there once, for a mould or a kind of piece, reaches every print and
// every figure with it. Only functions, for tests/.

export const isTorso = id => /^973(pb|c|p)/.test(id);
export const isHead = id => /^3626/.test(id);
export const isLegs = id => /^970/.test(id);
const isBody = id => isTorso(id) || isHead(id) || isLegs(id);

// The mould of a printed part: 522pb006 is 522
export const numberOf = id => id.replace(/(pb|px|c|p)\d+.*$/, "");

// what is about the print of a part, and not about its shape
const OF_THE_PRINT = ["photo", "photoCorners", "photoAngles", "photoBottom", "fromPicture", "mirrored", "straight", "print", "inside"];
const shapeOf = fix => Object.fromEntries(Object.entries(fix).filter(([field]) => !OF_THE_PRINT.includes(field)));

// What is said of a part: { fix, from }. A print has what is said of the shape of its mould too, and then `from` is that. One that names a
// file of its own, or is left out, stands by itself, since the rest is about another shape.
//   drawn   the numbers of the parts we drew ourselves: their file needs no saying
export function correctionOf(corrections, id, drawn = new Set()) {
  const own = corrections[id] ?? {};
  if (own.file || own.skip) return { fix: own, from: null };
  if (drawn.has(id)) return { fix: { file: `${id}.dat`, ...own }, from: null };
  const number = numberOf(id);
  const mould = isBody(id) || number === id ? null : corrections[number];
  return mould ? { fix: { ...shapeOf(mould), ...own }, from: number } : { fix: own, from: null };
}

// ---------- what a figure's notes leave to a rule ----------

// under the soles, seen from the joint of a leg
const SOLES = { legR: [-10, 28, 0], legL: [10, 28, 0] };

// `feet` is a piece under each foot, like a thruster: { part, file } for one on BrickLink's list, and { file, colour } for
// one that is not
function withFeet({ feet, ...notes }) {
  if (!feet) return notes;
  const { part, file, colour } = feet;
  const [right, left] = Object.entries(SOLES).map(([on, move]) => ({ file, on, move }));
  if (!part) return { ...notes, add: [...(notes.add ?? []), ...[right, left].map(each => ({ ...each, colour }))] };
  return { ...notes, parts: { ...notes.parts, [part]: { on: right.on, move: right.move, also: [left] } } };
}

// BrickLink's 3062 can be 3062b in a build
const isSame = (id, file) => file === id || (/\d$/.test(id) && file.length === id.length + 1 && file.startsWith(id) && /[a-z]$/.test(file));

// The notes of a figure, whole. Its list of parts also has the small ones of what was built onto it, and of what it holds on
// a hose. Those come from there, so they are left out here, unless its notes say something of them.
//   parts    BrickLink's list: [{ id }]
//   bricks   the parts of its build that are used, [{ file }]
//   held     the numbers of the parts of what is in its hands
export function wholeNotes(notes = {}, { parts = [], bricks = [], held = [] } = {}) {
  const whole = withFeet(notes);
  const built = whole.limbs ? bricks.map(({ file }) => file.replace(/\.dat$/, "")) : [];
  const inHand = whole.hoses ? held.map(String) : [];
  const skips = {};
  for (const { id } of parts) {
    if (whole.parts?.[id] || isBody(id)) continue;
    if (built.some(file => isSame(id.toLowerCase(), file))) skips[id] = { skip: "it comes from its build", unseen: true };
    else if (inHand.includes(id)) skips[id] = { skip: "it is of what it holds", unseen: true };
  }
  return { notes: Object.keys(skips).length ? { ...whole, parts: { ...skips, ...whole.parts } } : whole, skipped: Object.keys(skips) };
}
