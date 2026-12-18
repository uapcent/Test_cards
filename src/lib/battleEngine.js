// The rules of the battle prototype, with no React and no Vite in it, so a script can
// play thousands of fights to check the balance. Every public function takes a state,
// copies it and returns `frames`: one snapshot per thing that happened, which the page
// plays back one by one. The last frame's state is the new state.
//
// The board: each side has two rows (0 front, 1 back) of three lanes. A unit attacks
// the first enemy in its own lane, front then back; an empty lane lets it through to
// the enemy leader, who stands in the back of the middle lane.
//
// Card definitions (`defs`) come from data/battle.yaml through src/data/battle.js:
//   unit: { id, kind: "unit", character, name, label, image, accent, role, tags,
//           disguise, health, attack, counter, ability, phase2 }
//   gear: { id, kind: "gear", name, icon, text, equip: [effects], grants: ability }
// An ability is { text, strike, hits, bonus, effects: [{ on, do, to, amount, ... }] }.

export const ROWS = 2;
export const LANES = 3;
export const HAND_SIZE = 5;
export const HAND_MAX = 7;
const LEADER_SLOT = { row: 1, lane: 1 };
const STATUSES = ["shield", "burn", "freeze", "wet", "silence"];

const other = side => (side === "player" ? "enemy" : "player");
const shuffle = list => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};
const pick = list => list[Math.floor(Math.random() * list.length)];
const emptyGrid = fill => Array.from({ length: ROWS }, () => Array(LANES).fill(fill));

// ---------- setting up ----------

export function createBattle({ defs, leader, deck, encounter }) {
  const s = {
    turn: 1,
    over: null,
    encounter: encounter.key,
    nextUid: 1,
    units: {},
    sides: {
      player: { grid: emptyGrid(null), bones: emptyGrid(false), leader: null },
      enemy: { grid: emptyGrid(null), bones: emptyGrid(false), leader: null }
    },
    player: { draw: shuffle(deck), hand: [], discard: [] },
    enemy: { draw: shuffle(encounter.deck), discard: [] },
    fx: []
  };
  s.sides.player.leader = makeUnit(s, defs[leader], "player", LEADER_SLOT.row, LEADER_SLOT.lane, true).uid;
  s.sides.enemy.leader = makeUnit(s, defs[encounter.leader], "enemy", LEADER_SLOT.row, LEADER_SLOT.lane, true).uid;
  for (const id of encounter.opening ?? []) enemyPlace(s, defs, id);
  for (let i = 0; i < HAND_SIZE; i++) draw(s);
  s.fx = [];
  return s;
}

function makeUnit(s, def, side, row, lane, isLeader = false) {
  const uid = `u${s.nextUid++}`;
  const unit = {
    uid,
    side,
    row,
    lane,
    defId: def.id,
    character: def.character,
    name: def.name,
    label: def.label ?? null,
    image: def.image,
    accent: def.accent,
    tags: def.tags ?? [],
    disguise: !!def.disguise,
    leader: isLeader,
    health: def.health,
    maxHealth: def.health,
    attack: def.attack,
    counterMax: def.counter,
    counter: def.counter,
    status: Object.fromEntries(STATUSES.map(key => [key, 0])),
    ability: def.ability ?? null,
    phase2: isLeader ? def.phase2 ?? null : null,
    enraged: false,
    spent: false,
    gear: [],
    cards: isLeader ? [] : [def.id]
  };
  s.units[uid] = unit;
  s.sides[side].grid[row][lane] = uid;
  s.sides[side].bones[row][lane] = false;
  return unit;
}

function draw(s) {
  const pile = s.player;
  if (pile.hand.length >= HAND_MAX) return;
  if (pile.draw.length === 0) {
    pile.draw = shuffle(pile.discard);
    pile.discard = [];
  }
  if (pile.draw.length > 0) pile.hand.push(pile.draw.shift());
}

// ---------- looking at the board ----------

const alive = unit => unit && unit.health > 0;
const unitAt = (s, side, row, lane) => s.units[s.sides[side].grid[row]?.[lane]] ?? null;
const unitsOf = (s, side) => Object.values(s.units).filter(unit => unit.side === side && alive(unit));
const leaderOf = (s, side) => s.units[s.sides[side].leader];

// What a unit's attack meets in a lane: the front enemy, else the back one, else the leader
function firstInLane(s, side, lane) {
  const target = side === "player" ? "enemy" : "player";
  return unitAt(s, target, 0, lane) ?? unitAt(s, target, 1, lane) ?? leaderOf(s, target);
}

function activeAbilities(unit) {
  const own = unit.status.silence > 0 ? [] : [unit.ability];
  return [...own, ...unit.gear].filter(Boolean);
}

function strikeTargets(s, unit) {
  const ability = unit.status.silence > 0 ? null : unit.ability;
  const enemy = other(unit.side);
  const lanes = lane => [lane - 1, lane, lane + 1].filter(l => l >= 0 && l < LANES);
  switch (ability?.strike ?? "opposite") {
    case "frontRow":
      return unique([0, 1, 2].map(lane => firstInLane(s, unit.side, lane)));
    case "threeLanes":
      return unique(lanes(unit.lane).map(lane => firstInLane(s, unit.side, lane)));
    case "leader":
      return [leaderOf(s, enemy)];
    case "random":
      return [pick(unitsOf(s, enemy))];
    case "pierce": {
      const first = firstInLane(s, unit.side, unit.lane);
      const behind = first && first.row === 0 && !first.leader ? unitAt(s, enemy, 1, unit.lane) : null;
      return unique([first, behind]);
    }
    default:
      return [firstInLane(s, unit.side, unit.lane)];
  }
}

const unique = units => [...new Map(units.filter(alive).map(unit => [unit.uid, unit])).values()];

function targetsFor(s, unit, to, ctx) {
  const enemy = other(unit.side);
  const enemies = unitsOf(s, enemy);
  const allies = unitsOf(s, unit.side);
  switch (to) {
    case "self":
      return [unit];
    case "subject":
      return [s.units[ctx.subject]];
    case "attacker":
      return [s.units[ctx.attacker]];
    case "hit":
      return (ctx.hit ?? []).map(uid => s.units[uid]);
    case "opposite":
      return [firstInLane(s, unit.side, unit.lane)];
    case "enemyFront":
      return unique([0, 1, 2].map(lane => firstInLane(s, unit.side, lane)));
    case "allEnemies":
      return enemies;
    case "wetEnemies":
      return enemies.filter(target => target.status.wet > 0);
    case "randomEnemy":
      return enemies.length ? [pick(enemies)] : [];
    case "enemyLeader":
      return [leaderOf(s, enemy)];
    case "adjacentAllies":
      return allies.filter(ally => Math.abs(ally.lane - unit.lane) === 1);
    case "allAllies":
      return allies;
    case "otherAllies":
      return allies.filter(ally => ally !== unit);
    case "hitNeighbours":
      return unique(
        (ctx.hit ?? []).flatMap(uid => {
          const target = s.units[uid];
          if (!target) return [];
          return [target.lane - 1, target.lane + 1].map(lane => unitAt(s, target.side, target.row, lane));
        })
      );
    default:
      throw new Error(`Unknown target "${to}"`);
  }
}

// ---------- changing the board ----------

function fx(s, unit, kind, text) {
  s.fx.push({ uid: unit.uid, kind, text });
}

// Damage from an attack or an ability. Wet doubles it once; Shield soaks it first.
// Burn passes `burn: true`, which Wet does not double.
function damage(s, target, amount, { burn = false } = {}) {
  if (!alive(target) || amount <= 0) return 0;
  if (!burn && target.status.wet > 0) {
    amount *= 2;
    target.status.wet = 0;
  }
  const soaked = Math.min(target.status.shield, amount);
  target.status.shield -= soaked;
  target.health -= amount - soaked;
  fx(s, target, soaked === amount ? "block" : "hit", soaked === amount ? "blocked" : `-${amount - soaked}`);
  return amount - soaked;
}

function trigger(s, unit, on, ctx = {}) {
  if (!alive(unit) && on !== "death") return;
  for (const ability of activeAbilities(unit)) {
    for (const effect of ability.effects ?? []) {
      if (effect.on === on) run(s, unit, effect, ctx);
    }
  }
}

function triggerAllies(s, side, on, ctx) {
  for (const ally of unitsOf(s, side)) {
    if (ally.uid !== ctx.subject) trigger(s, ally, on, ctx);
  }
}

function run(s, unit, effect, ctx) {
  if (effect.ifTag) {
    const subject = ctx.dead ?? s.units[ctx.subject];
    if (!subject?.tags.includes(effect.ifTag)) return;
  }
  if (effect.once) {
    if (unit.spent) return;
    unit.spent = true;
  }
  const amount = effect.amount ?? 1;

  // the effects that act on the board rather than on targets
  if (effect.do === "leaveBones") {
    const dead = ctx.dead;
    if (dead && !s.sides[dead.side].grid[dead.row][dead.lane]) s.sides[dead.side].bones[dead.row][dead.lane] = true;
    return;
  }
  if (effect.do === "raise") {
    const bones = s.sides[unit.side].bones;
    const piles = [];
    bones.forEach((row, r) => row.forEach((pile, lane) => pile && piles.push({ row: r, lane })));
    const count = effect.amount === "all" ? piles.length : Math.min(amount, piles.length);
    for (const slot of shuffle(piles).slice(0, count)) {
      const raised = makeUnit(s, ctx.defs[effect.card], unit.side, slot.row, slot.lane);
      fx(s, raised, "place", "rises");
    }
    return;
  }
  if (effect.do === "revive") {
    const dead = ctx.dead;
    if (!dead || s.sides[dead.side].grid[dead.row][dead.lane]) return;
    const back = makeUnit(s, ctx.defs[dead.defId], dead.side, dead.row, dead.lane);
    back.health = 1;
    back.spent = true;
    fx(s, back, "place", "back up");
    return;
  }

  for (const target of targetsFor(s, unit, effect.to ?? "self", ctx).filter(alive)) {
    switch (effect.do) {
      case "damage":
        damage(s, target, amount);
        break;
      case "status":
        target.status[effect.status] += amount;
        fx(s, target, "status", `+${amount} ${effect.status}`);
        break;
      case "double":
        target.status[effect.status] *= 2;
        if (target.status[effect.status]) fx(s, target, "status", `${effect.status} ×2`);
        break;
      case "heal": {
        const healed = Math.min(amount, target.maxHealth - target.health);
        target.health += healed;
        if (healed) fx(s, target, "heal", `+${healed}`);
        break;
      }
      case "attackUp":
        target.attack += amount;
        fx(s, target, "status", `+${amount} attack`);
        break;
      case "counter":
        if (target.counterMax > 0) target.counter = Math.max(1, target.counter + amount);
        fx(s, target, "status", amount > 0 ? `waits +${amount}` : `hurries ${amount}`);
        break;
      case "setCounter":
        if (target.counterMax > 0) target.counter = amount;
        break;
      case "cleanse":
        target.status.burn = 0;
        target.status.freeze = 0;
        target.status.silence = 0;
        fx(s, target, "heal", "cleansed");
        break;
      default:
        throw new Error(`Unknown effect "${effect.do}"`);
    }
  }
}

function attack(s, unit, defs) {
  const ability = unit.status.silence > 0 ? null : unit.ability;
  const hits = ability?.hits ?? 1;
  const struck = [];
  fx(s, unit, "act");
  for (let round = 0; round < hits; round++) {
    for (const target of strikeTargets(s, unit)) {
      if (!alive(target)) continue;
      let amount = unit.attack;
      for (const bonus of ability?.bonus ?? []) {
        if (bonus.vs && target.status[bonus.vs] > 0) amount += bonus.amount;
        if (bonus.shield) amount += unit.status.shield;
      }
      damage(s, target, amount);
      struck.push(target.uid);
      trigger(s, target, "hit", { attacker: unit.uid, defs });
    }
  }
  trigger(s, unit, "attack", { hit: [...new Set(struck)], defs });
  triggerAllies(s, unit.side, "allyAttack", { subject: unit.uid, defs });
  cleanup(s, defs);
}

// Removes the fallen, lets their side react, wakes a leader at half health and ends the
// fight when a leader falls. Runs until nothing more falls, since a reaction can kill.
function cleanup(s, defs) {
  for (let pass = 0; pass < 10; pass++) {
    const fallen = Object.values(s.units).filter(unit => unit.health <= 0);
    if (fallen.length === 0) break;
    for (const unit of fallen) {
      delete s.units[unit.uid];
      s.sides[unit.side].grid[unit.row][unit.lane] = null;
      if (unit.leader) {
        s.over = unit.side === "player" ? "lost" : "won";
        continue;
      }
      if (unit.side === "player") s.player.discard.push(...unit.cards);
      trigger(s, unit, "death", { dead: unit, defs });
      triggerAllies(s, unit.side, "allyDeath", { subject: unit.uid, dead: unit, defs });
    }
  }
  for (const side of ["player", "enemy"]) {
    const leader = leaderOf(s, side);
    if (leader && leader.phase2 && !leader.enraged && leader.health <= leader.maxHealth / 2) {
      leader.enraged = true;
      leader.ability = leader.phase2;
      fx(s, leader, "status", "enraged");
    }
  }
}

// ---------- playing cards ----------

// Where the card in the hand at `index` can go, as { row, lane } on the player's side
export function validTargets(s, defs, index) {
  const def = defs[s.player.hand[index]];
  if (!def || s.over) return [];
  const slots = [];
  for (let row = 0; row < ROWS; row++) {
    for (let lane = 0; lane < LANES; lane++) {
      const unit = unitAt(s, "player", row, lane);
      if (def.kind === "gear") {
        if (unit) slots.push({ row, lane });
      } else if (!unit || (def.disguise && unit.disguise && unit.character === def.character)) {
        slots.push({ row, lane });
      }
    }
  }
  return slots;
}

// Plays a card from the hand onto a slot, then lets the turn run
export function playCard(state, defs, index, slot) {
  const s = structuredClone(state);
  const frames = [];
  const emit = text => {
    frames.push({ state: structuredClone({ ...s, fx: [] }), text, fx: s.fx });
    s.fx = [];
  };
  if (!validTargets(s, defs, index).some(t => t.row === slot.row && t.lane === slot.lane)) return { state, frames };

  const [cardId] = s.player.hand.splice(index, 1);
  const def = defs[cardId];
  const present = unitAt(s, "player", slot.row, slot.lane);

  if (def.kind === "gear") {
    present.gear.push({ ...def.grants, text: def.text, name: def.name, icon: def.icon });
    present.cards.push(cardId);
    fx(s, present, "status", def.name);
    for (const effect of def.equip ?? []) run(s, present, effect, { defs });
    cleanup(s, defs);
    emit(`${present.name} takes the ${def.name}.`);
  } else if (present) {
    // a new disguise: same body, same health and attack, a new ability
    s.player.discard.push(present.defId);
    present.cards = present.cards.filter(id => id !== present.defId);
    present.cards.push(cardId);
    present.defId = def.id;
    present.label = def.label ?? null;
    present.image = def.image;
    present.accent = def.accent;
    present.ability = def.ability ?? null;
    fx(s, present, "place", "disguise");
    trigger(s, present, "place", { defs });
    triggerAllies(s, "player", "allyDisguise", { subject: present.uid, defs });
    cleanup(s, defs);
    emit(`${present.name} changes into ${def.label ?? "a new disguise"}.`);
  } else {
    const unit = makeUnit(s, def, "player", slot.row, slot.lane);
    fx(s, unit, "place");
    trigger(s, unit, "place", { defs });
    triggerAllies(s, "player", "allyPlace", { subject: unit.uid, defs });
    cleanup(s, defs);
    emit(`You place ${def.name}${def.label ? ` (${def.label})` : ""}.`);
  }
  if (!s.over) resolveTurn(s, defs, emit);
  return { state: frames.at(-1)?.state ?? s, frames };
}

// Plays nothing this turn
export function wait(state, defs) {
  const s = structuredClone(state);
  const frames = [];
  const emit = text => {
    frames.push({ state: structuredClone({ ...s, fx: [] }), text, fx: s.fx });
    s.fx = [];
  };
  emit("You wait.");
  resolveTurn(s, defs, emit);
  return { state: frames.at(-1).state, frames };
}

// The enemy plays the top card of its deck on the slot it likes best: the front of a lane
// where one of yours stands unopposed, else any front slot, else the back
function enemyPlace(s, defs, id) {
  const free = [];
  for (let row = 0; row < ROWS; row++) {
    for (let lane = 0; lane < LANES; lane++) if (!s.sides.enemy.grid[row][lane]) free.push({ row, lane });
  }
  if (free.length === 0) return null;
  const front = free.filter(slot => slot.row === 0);
  const facing = front.filter(slot => unitAt(s, "player", 0, slot.lane) || unitAt(s, "player", 1, slot.lane));
  const slot = pick(facing.length ? facing : front.length ? front : free);
  const unit = makeUnit(s, defs[id], "enemy", slot.row, slot.lane);
  fx(s, unit, "place");
  trigger(s, unit, "place", { defs });
  return unit;
}

function resolveTurn(s, defs, emit) {
  // the enemy's card
  const next = s.enemy.draw[0];
  if (next) {
    const unit = enemyPlace(s, defs, next);
    if (unit) {
      s.enemy.draw.shift();
      cleanup(s, defs);
      emit(`${s.units[unit.uid] ? unit.name : "The enemy"} joins the fight.`);
      if (s.over) return;
    }
  }

  // the start of the turn: burns, wearing-off, and anything that happens each turn
  const order = [...unitsOf(s, "player"), ...unitsOf(s, "enemy")].sort(
    (a, b) => (a.side === b.side ? a.lane - b.lane || a.row - b.row : a.side === "player" ? -1 : 1)
  );
  let burned = false;
  for (const unit of order) {
    if (unit.status.burn > 0) {
      damage(s, unit, unit.status.burn, { burn: true });
      unit.status.burn -= 1;
      burned = true;
    }
    if (unit.status.silence > 0) unit.status.silence -= 1;
  }
  cleanup(s, defs);
  if (burned) emit("Fire burns.");
  if (s.over) return;
  for (const unit of order) if (alive(unit)) trigger(s, unit, "turn", { defs });
  cleanup(s, defs);

  // every counter goes down by one; a unit at zero acts and starts again
  for (const unit of order) {
    if (!alive(s.units[unit.uid]) || unit.counterMax <= 0) continue;
    if (unit.status.freeze > 0) {
      unit.status.freeze -= 1;
      fx(s, unit, "status", "frozen");
      continue;
    }
    unit.counter -= 1;
    if (unit.counter <= 0) {
      unit.counter = unit.counterMax;
      attack(s, unit, defs);
      emit(`${unit.name} attacks.`);
      if (s.over) return;
    }
  }
  s.fx = [];

  draw(s);
  s.turn += 1;
  emit(`Turn ${s.turn}.`);
}

// What is still in play, for the page's counters
export function pileSizes(s) {
  return { draw: s.player.draw.length, discard: s.player.discard.length, enemyDeck: s.enemy.draw.length };
}
