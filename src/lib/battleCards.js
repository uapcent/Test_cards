// Turns data/battle.yaml into the card definitions the engine plays with: one per look
// (a BrickLink ID) and one per piece of gear. `figure(id)` supplies what the collection
// knows about a picture (its label, cutout and colour); it is passed in so that a node
// script can build the same cards without Vite.

export function buildDefs(config, figure = () => ({})) {
  const defs = {};
  for (const [character, entry] of Object.entries(config.characters)) {
    for (const [id, look] of Object.entries(entry.looks)) {
      const known = figure(id) ?? {};
      defs[id] = {
        id,
        kind: "unit",
        character,
        name: entry.name,
        label: known.label ?? null,
        image: known.image ?? null,
        accent: known.accent ?? null,
        role: entry.role,
        tags: entry.tags ?? [],
        disguise: !!entry.disguise,
        health: entry.health,
        attack: entry.attack,
        counter: entry.counter,
        ability: look,
        phase2: entry.phase2 ?? null
      };
    }
  }
  for (const [id, gear] of Object.entries(config.gear ?? {})) {
    defs[id] = {
      id,
      kind: "gear",
      name: gear.name,
      icon: gear.icon,
      text: gear.text,
      equip: gear.equip ?? [],
      grants: gear.grants ?? {}
    };
  }
  return defs;
}

// Three cards to choose from after a win, never one the deck already holds twice
export function rewardChoices(config, deck, count = 3) {
  const held = id => deck.filter(card => card === id).length;
  const pool = config.rewards.filter(id => held(id) < 2);
  const choices = [];
  while (choices.length < count && pool.length > 0) {
    choices.push(...pool.splice(Math.floor(Math.random() * pool.length), 1));
  }
  return choices;
}
