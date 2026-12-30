# Test arena: the smallest prototype of the tactics game

30 December 2026. **Nothing is built yet.** One battle on a flat board, to find out which of our changes to Into the Breach
are fun. What the game should become is in [tactics-design.md](tactics-design.md); its rules are proposals until tried here.

**How it works:** the arena starts as the core of Into the Breach, played with our figures. Each change of ours is a switch.
Play the battle, turn one switch on, play it again, then keep it or drop it.

## 1. The smallest version

**In it:** one page, one map, three figures, two kinds of enemy, four turns, win or lose, restart. A preview of each attack,
undo, a seed and a text log of what happened. Figures are their thumbnails.

**Not in it:** 3D, animation, sound, menus, choosing a team, runs, unlocking, rarity, saving.

### The pieces

Copied from Into the Breach's first squad and two of its enemies. They are test pieces, not the final kits.

| Piece | Health / move | Attack |
| --- | --- | --- |
| Hulk (`sh0013`) | 3 / 3 | Adjacent: 2 damage and a push |
| Captain America (`sh0177`) | 3 / 3 | Straight line, hits the first thing: 1 damage and a push along the line |
| Legolas (`dim008`) | 2 / 3 | Lobbed in a straight line, two squares or more: 1 damage there, and pushes the four around it outwards |
| Skeleton (`gen047`) | 3 / 3 | Adjacent: 1 damage |
| Krazi (`njo0017`) | 3 / 2 | Straight line: 1 damage |

### The rules

- **Board:** 8×8, with eight buildings of 2 health and a few water squares. Your figures start on fixed squares.
- **A turn:** the enemies have moved and shown their attacks. Each figure moves, then attacks or repairs 1 health. You end
  the turn, the attacks happen in their numbered order, new enemies come up, and all of them move and aim again.
- **Moving:** up to the figure's number, not diagonally, through your own figures, never through enemies, buildings or water.
- **Attacks** hit whoever is on the square. Push an enemy and its attack moves with it.
- **Pushing:** one square. If something is in the way, both take 1 damage. Off the board, nothing happens.
- **Water:** drowns an enemy. A figure pushed into it survives but cannot attack until it gets out.
- **Arrivals:** three enemies to start. New ones are marked a turn ahead until there are four, at most two a turn. Standing
  on a marked square stops the arrival and costs 1 health.
- **City:** 7 health. Each point of damage to a building takes 1, but a hit has a 15% chance to do nothing.
- **Knocked out:** the figure stays on its square, in the way.
- **Win:** the city still has health after the fourth enemy attack.
- **Undo:** a move, until that figure attacks. The whole turn, once a battle.
- **Enemies:** one at a time, each tries every square it can reach and every direction, and takes the best: buildings and
  figures hit count for it, its own side and arrival squares against. The seed settles ties.

## 2. How it is built

| File | What is in it |
| --- | --- |
| `src/game/tactics/rules.js` | Board, moving, attacks, pushing, the turn. Plain functions, no React |
| `src/game/tactics/enemies.js` | Where each enemy goes and what it aims at |
| `data/tactics.yaml` | Pieces, the map as eight lines of eight characters, the switches. To be edited by hand |
| `src/pages/arena/ArenaPage.jsx`, `arena.css` | The board and the controls |
| `tests/tactics.test.js` | The rules |

Also: the page `#/arena` in the `WORKSHOP` list of `src/App.jsx`, so it is never published, and `!**/tactics.yaml` in the
file list of `src/data/collection.js`, so the site does not load it. Pictures come from `resolveImage`.

Four things to do from the start, because the tests need them:

1. Every switch is in one `options` object that the rules read.
2. An ability is data: a shape (adjacent, line, lobbed) and a list of effects (damage, push).
3. A unit covers a list of squares, one for now, so a large figure later is not a rewrite.
4. All chance comes from one seed, shown on the page, so a battle can be played again.

| Step | What | Done when |
| --- | --- | --- |
| 1 | Board, moving, the three attack shapes, pushing, water, buildings | A test passes for each way a push can end |
| 2 | Enemies and the turn: aiming, order, arrivals, win and lose | A test plays a whole battle |
| 3 | The page: move, attack, attack markers, preview, end turn, undo, restart, log | You can play a battle and win or lose |

Then play it a few times with every switch off.

## 3. Testing our changes

One at a time, in this order: the first three are about feeling powerful and need only numbers. Play the same seed with the
switch off and on. A switch that is kept stays on for the tests after it.

| # | Switch | What changes | To build | Keep it if | Verdict |
| --- | --- | --- | --- | --- | --- |
| 1 | Our numbers | 4 to 8 health, 3 to 6 move, city 10, five turns | Numbers | You feel strong and can still lose | |
| 2 | Swarm | 8 to 10 skeletons with 1 or 2 health | Numbers | Clearing them is fun and turns stay quick | |
| 3 | Four figures | Obi-Wan joins, with the saber only | Numbers | More good plans, no more waiting | |
| 4 | Small rules, one by one | Undo everything; no 15% chance; a building loses 1 per hit; water drowns figures too | Little | The turn does not become a sum to solve | |
| 5 | Our kits | A signature that recharges and a passive; Legolas trades the lob for a straight arrow | Recharging, a few effects | Most turns have more than one good plan | |
| 6 | Healers | Sensei Wu and the Dwarf Cleric heal others | Healing | A team with one plays differently, and one without still works | |
| 7 | Combos | Wet, frozen, on fire; Nya, Zane, Thor, Kai. Also: does frozen protect, or make hits double? | Statuses | You set them up on purpose, and each figure is still useful alone | |
| 8 | Choose your team | See the map and enemies, then pick from the twelve | A picker, the other kits | You change the team for the map | |
| 9 | Missions | Golden weapon, rescue, destroy the camp, hold the gate | Goals | Different figures shine in each | |
| 10 | Large figure | A unit of 2×2 squares | Moving and pushing several squares | It is a puzzle of its own, not a wall | |
| 11 | More enemies | Frakjaw, Nuckal, Bonezai, then Samukai | New shapes | Each asks for a different answer | |
| 12 | Several battles | Health carries over, a knocked-out figure misses one, recruit one of three | A second screen | It changes how you play the battle before | |

Things we leave out compared with Into the Breach (more terrain, hazards, pilots who level up) are added only if the arena
feels thin without them.

**What the arena cannot tell:** unlocking, rarity, studs and packs mean something only across many runs. They wait until
the battle is fun.
