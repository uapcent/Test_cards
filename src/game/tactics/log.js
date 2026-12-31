import { nameOf } from "./board.js";

// What happened, in words. The events come from rules.js.

const at = unit => `${unit.name} (${nameOf(unit.square)})`;
const thing = other => (other.name ? at(other) : `the ${other.mountain ? "mountain" : "building"} at ${nameOf(other.square)}`);
const list = things => things.map(thing).join(" and ");

const LEAVES = {
  edge: " (away from the edge)",
  mark: " (away from an arrival)",
  attack: " (away from another's attack)",
  ground: " (away from fire, smoke or acid)",
  hazard: " (away from what is about to strike)"
};
const HAZARD = {
  lightning: ["Lightning will strike the marked squares", "Lightning strikes"],
  bombs: ["Bombs will fall on the marked squares", "The bombs fall"],
  tide: ["The sea will take the marked row", "The sea rises"],
  collapse: ["The marked column will collapse", "The ground collapses"],
  snow: ["A snowstorm will freeze the marked squares", "The snowstorm freezes all under it"]
};

const WORDS = {
  planned: ({ unit, to, order, targets, held, locked, leaves }) =>
    [
      order && `${order}:`,
      unit.name,
      to === unit.square ? `stays at ${nameOf(to)}` : `moves from ${nameOf(unit.square)} to ${nameOf(to)}${LEAVES[leaves] ?? ""}`,
      targets.length > 0 ? `to attack ${list(targets)}` : "with nothing in reach"
    ].filter(Boolean).join(" ") + (held.length > 0 ? `; ${held.map(({ name }) => name).join(" and ")} cannot move` : "") + (locked ? ", wherever that figure goes" : ""),
  moved: ({ unit, to }) => `${unit.name} moves from ${nameOf(unit.square)} to ${nameOf(to)}`,
  repaired: ({ unit }) => `${at(unit)} repairs`,
  attack: ({ unit, attack, square }) => `${at(unit)}: ${attack} on ${nameOf(square)}`,
  hurt: ({ unit, amount }) => `${at(unit)} takes ${amount}`,
  armored: ({ unit }) => `${at(unit)} takes nothing from it`,
  shielded: ({ unit }) => `${at(unit)} has a shield, which takes it and breaks`,
  locked: ({ unit, on }) => `${at(unit)} locks on to ${on.name}: its attack goes wherever ${on.name} goes`,
  killed: ({ unit }) => `${at(unit)} is destroyed`,
  down: ({ unit }) => `${at(unit)} is knocked out`,
  pushed: ({ unit, to }) => `${unit.name} is pushed from ${nameOf(unit.square)} to ${nameOf(to)}`,
  bumped: ({ unit, into }) => `${at(unit)} is pushed into ${list(into)}`,
  drowned: ({ unit }) => `${at(unit)} drowns`,
  soaked: ({ unit, lava }) => `${at(unit)} is in the ${lava ? "lava" : "water"} and cannot attack`,
  fell: ({ unit }) => `${at(unit)} falls into the hole`,
  stuck: ({ unit }) => `${at(unit)} is frozen and does nothing`,
  cancelled: ({ unit }) => `${at(unit)} cannot attack any more`,
  healed: ({ unit, amount }) => `${at(unit)} ${amount > 0 ? `gets ${amount} health back` : "is rid of fire, acid and ice"}`,
  risen: ({ unit }) => `${at(unit)} gets up again`,
  boosted: ({ unit }) => `${at(unit)} is stronger for the next action`,
  burns: ({ unit }) => `${at(unit)} is on fire`,
  fire: ({ square }) => `${nameOf(square)} burns`,
  smoke: ({ square }) => `${nameOf(square)} fills with smoke`,
  acid: ({ unit }) => `${at(unit)} is covered in acid: attacks do double`,
  pool: ({ square }) => `Acid is left on ${nameOf(square)}`,
  frozen: ({ unit }) => `${at(unit)} is frozen`,
  thawed: ({ unit }) => `The ice around ${at(unit)} breaks`,
  iced: ({ square }) => `The building at ${nameOf(square)} is frozen, which takes the next hit`,
  covered: ({ square, cover }) => `The ${cover === "shield" ? "shield" : "ice"} on the building at ${nameOf(square)} takes it and breaks`,
  iceForms: ({ square }) => `${nameOf(square)} freezes over`,
  iceCracks: ({ square }) => `The ice at ${nameOf(square)} cracks`,
  iceBreaks: ({ square }) => `The ice at ${nameOf(square)} is water now`,
  shieldUp: ({ unit, square }) => `${unit ? at(unit) : `The building at ${nameOf(square)}`} gets a shield`,
  flipped: ({ unit }) => `${at(unit)} turns around, and its attack with it`,
  thrown: ({ unit, to }) => `${unit.name} is thrown from ${nameOf(unit.square)} to ${nameOf(to)}`,
  pulled: ({ unit, to }) => `${unit.name} is pulled from ${nameOf(unit.square)} to ${nameOf(to)}`,
  swapped: ({ unit, to }) => `${unit.name} goes from ${nameOf(unit.square)} to ${nameOf(to)} at once`,
  rushed: ({ unit, to }) => `${unit.name} goes from ${nameOf(unit.square)} to ${nameOf(to)}`,
  rock: ({ square }) => `A rock is left at ${nameOf(square)}`,
  exploded: ({ unit }) => `${at(unit)} explodes`,
  sank: ({ square, kind }) => `${nameOf(square)} is ${kind === "water" ? "under water" : "gone"}`,
  hazard: ({ kind }) => HAZARD[kind][0],
  struck: ({ kind }) => HAZARD[kind][1],
  pod: ({ square }) => `The golden weapon comes down at ${nameOf(square)}`,
  podTaken: ({ unit }) => `${at(unit)} takes the golden weapon`,
  podLost: ({ square }) => `The golden weapon at ${nameOf(square)} is broken`,
  damaged: ({ square, amount }) => `The building at ${nameOf(square)} takes ${amount}, and so does the city`,
  resisted: ({ square }) => `The building at ${nameOf(square)} holds: no damage`,
  cracked: ({ square }) => `The mountain at ${nameOf(square)} cracks`,
  crumbled: ({ square }) => `The mountain at ${nameOf(square)} crumbles`,
  freed: ({ unit }) => `${at(unit)} is held no more`,
  collapsed: ({ square }) => `The building at ${nameOf(square)} collapses`,
  stopped: ({ unit }) => `${at(unit)} stops an enemy from coming up`,
  arrived: ({ unit }) => `${at(unit)} comes up`,
  turn: ({ turn }) => `Turn ${turn}`,
  undone: ({ unit, step }) => `The ${step} of ${unit.name} is taken back`,
  turnUndone: ({ turn }) => `Turn ${turn} is taken back`,
  won: () => "The city stands: you win",
  lost: () => "The city has fallen: you lose"
};

export const describe = event => WORDS[event.type](event);
