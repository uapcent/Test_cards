// Plays the battle prototype's fights many times to see how hard they are. Two players:
// "random" plays any legal card anywhere, "lookahead" tries every move, plays the turn out
// and keeps the best board. A real player should land somewhere in between.
//
//   npm run battle-sim             500 fights per encounter and player
//   npm run battle-sim -- 2000     more fights, steadier numbers
import { readFileSync } from "node:fs";
import yaml from "yaml";
import { buildDefs } from "../src/lib/battleCards.js";
import { createBattle, playCard, validTargets, wait } from "../src/lib/battleEngine.js";

const config = yaml.parse(readFileSync(new URL("../data/battle.yaml", import.meta.url), "utf8"));
const defs = buildDefs(config);
const starter = config.starters.ninja;
const fights = Number(process.argv[2]) || 500;

// every card a deck or reward names has to exist
const named = [starter.leader, ...starter.cards, ...config.rewards, ...config.run.flatMap(f => [f.leader, ...f.opening, ...f.deck])];
const unknown = named.filter(id => !defs[id]);
if (unknown.length) {
  console.error(`Unknown cards in data/battle.yaml: ${[...new Set(unknown)].join(", ")}`);
  process.exit(1);
}

const moves = s => s.player.hand.flatMap((_, index) => validTargets(s, defs, index).map(slot => ({ index, slot })));

// how good a board looks for the player: health, shield and attack, leaders counting triple
function value(s) {
  if (s.over === "won") return Infinity;
  if (s.over === "lost") return -Infinity;
  let total = 0;
  for (const unit of Object.values(s.units)) {
    const worth = (unit.leader ? 3 : 1) * (unit.health + unit.status.shield / 2 + unit.attack * 2);
    total += unit.side === "player" ? worth : -worth - unit.status.burn;
  }
  return total;
}

const players = {
  random(s) {
    const options = moves(s);
    return options.length ? options[Math.floor(Math.random() * options.length)] : null;
  },
  lookahead(s) {
    let best = null;
    let bestValue = value(wait(s, defs).state);
    for (const move of moves(s)) {
      const result = value(playCard(s, defs, move.index, move.slot).state) + Math.random() * 0.1;
      if (result > bestValue) [best, bestValue] = [move, result];
    }
    return best;
  }
};

for (const [name, choose] of Object.entries(players)) {
  // the lookahead player is slow, so it plays a fifth as many
  const count = name === "lookahead" ? Math.max(20, Math.round(fights / 5)) : fights;
  for (const encounter of config.run) {
    let won = 0;
    let turns = 0;
    for (let n = 0; n < count; n++) {
      let s = createBattle({ defs, leader: starter.leader, deck: starter.cards, encounter });
      while (!s.over && s.turn < 200) {
        const move = choose(s);
        s = (move ? playCard(s, defs, move.index, move.slot) : wait(s, defs)).state;
      }
      if (s.over === "won") won++;
      turns += s.turn;
    }
    console.log(
      `${name.padEnd(10)} ${encounter.name.padEnd(18)} won ${String(Math.round((won / count) * 100)).padStart(3)}%  ` +
        `~${Math.round(turns / count)} turns  (${count} fights)`
    );
  }
}
