import { SIZE, buildingOn, damageOf, enemiesOf, groundOn, holdersOf, landing, lockedOn, mountainOn, nameOf, unitOn } from "../../game/tactics/board.js";
import { feltBy } from "../../game/tactics/effects.js";

// What both boards of the arena show of a state, worked out once. No React and nothing drawn.

export const SQUARES = Array.from({ length: SIZE * SIZE }, (_, square) => square);

const GROUNDS = {
  water: "water: enemies drown, your figures cannot attack from it",
  lava: "lava: like water, and it burns",
  chasm: "a hole: whoever falls is gone",
  forest: "forest: burns when it is hit",
  sand: "sand: turns to smoke when it is hit",
  ice: "ice: a hit cracks it, and another breaks it",
  cracked: "cracked ice: the next hit breaks it"
};
export const STATUS = { fire: "on fire", acid: "in acid", frozen: "frozen", boosted: "stronger next time" };
export const statusesOf = unit => Object.keys(STATUS).filter(key => unit[key]);

// What each enemy is about to do, for every square it damages: { id, order, way, square, path, amount }, the path being what
// its line crosses. Nothing any more once the battle is over.
export const threatsOf = state =>
  enemiesOf(state).flatMap(enemy => {
    const hit = !state.result && enemy.plan && landing(state, enemy, enemy.plan);
    if (!hit) return [];
    return damageOf(state, enemy, enemy.plan).map(({ square, amount }) => {
      const there = unitOn(state, square);
      const path = square === hit.square ? hit.path : [];
      return { id: enemy.id, order: enemy.plan.order, way: enemy.plan.way, square, path, amount: there ? feltBy(state, there, amount) : amount };
    });
  });

// In words on the board: how it ends for a unit
export const END = { killed: "destroyed", drowned: "drowns", down: "knocked out", locked: "locks on", shielded: "shield breaks", armored: "no damage", fell: "falls", flipped: "turns around", thawed: "ice breaks", frozen: "frozen", burns: "on fire", acid: "acid", cancelled: "no attack" };

// What an attack would do, by unit and by square, to draw it on the board
export function changesOf(events) {
  const changes = { hurt: {}, to: {}, end: {} };
  const add = (key, amount) => (changes.hurt[key] = (changes.hurt[key] ?? 0) + amount);
  for (const event of events) {
    if (event.type === "hurt") add(event.unit.id, event.amount);
    if (event.type === "damaged") add(event.square, event.amount);
    if (["cracked", "crumbled"].includes(event.type)) add(event.square, 1);
    if (["pushed", "thrown", "pulled", "swapped", "rushed"].includes(event.type)) changes.to[event.unit.id] = event.to;
    if (event.type in END) changes.end[event.unit.id] = event.type;
  }
  return changes;
}

// A square in words, for the keyboard and for who cannot see the board. `view` is what a board gets (see Battle.jsx)
export function labelOf({ battle, threats, starts }, square) {
  const here = unitOn(battle, square);
  const building = buildingOn(battle, square);
  const mountain = mountainOn(battle, square);
  return [
    nameOf(square),
    here && [`${here.name}, ${here.health} health${here.shield ? " and a shield" : ""}`, ...statusesOf(here).map(key => STATUS[key])].join(", "),
    here && holdersOf(battle, here).length > 0 && "held",
    here && lockedOn(battle, here).length > 0 && "locked on to",
    building && `building, ${building.health} health${building.frozen ? ", frozen" : ""}${battle.asset === square ? ", the marked one" : ""}`,
    mountain && `mountain, stands ${mountain.health} more ${mountain.health === 1 ? "hit" : "hits"}`,
    GROUNDS[groundOn(battle, square)],
    battle.fire.includes(square) && "burning",
    battle.smoke.includes(square) && "smoke",
    battle.acid.includes(square) && "acid",
    !battle.result && battle.hazard?.squares.includes(square) && `${battle.hazard.kind} will strike here`,
    battle.pod === square && "the golden weapon",
    battle.marks.includes(square) && "an enemy comes up here",
    starts.includes(square) && "a figure can start here",
    ...threats.filter(threat => threat.square === square).map(hit => `attack ${hit.order}, ${hit.amount} damage`)
  ].filter(Boolean).join(", ");
}
