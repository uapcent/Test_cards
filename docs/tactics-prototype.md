# Test arena of the tactics game

31 December 2026. **Single battles are built, with all the rules of one** (section 4): `npm run dev`, then `#/arena` and
*Single battles*; it opens with [a run](tactics-design.md#the-run-as-it-is-built), where these are played one after another. It
recreates Into the Breach with our figures on a flat board, to find out which of our changes to it are fun. What the game should
become is in [tactics-design.md](tactics-design.md); its rules are proposals until tried here. Sections 1 to 3 are how it got here.

**How it works:** the arena follows Into the Breach, and each change of ours is a switch. Play
the battle, turn one switch on, play it again, then keep it or drop it.

## 1. The smallest version

**In it:** one page, one map, three figures, two kinds of enemy, four turns, win or lose, restart. A preview of each attack,
undo, a seed and a text log of what happened. Figures are their thumbnails.

**Not in it:** 3D, animation and sound (the [3D board](arena-3d-proposal.md), which came later, has them), menus, choosing a team, runs, unlocking, rarity, saving.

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

- **Board:** 8×8, with eight buildings of 2 health and a few water squares. No building is beside a square where enemies start or
  come up.
- **The start:** you see where the enemies are, then put each figure on any free square of a zone in the middle. When you
  press Start the enemies move and aim, and it is your turn. The figures begin on three squares of the zone, so you can also
  start at once.
- **A turn:** the enemies have moved and shown their attacks. Each figure moves, then attacks or repairs 1 health. You end
  the turn, the attacks happen in their numbered order, new enemies come up, and all of them move and aim again.
- **Moving:** up to the figure's number, not diagonally, through your own figures, never through enemies, buildings or water.
- **Attacks** hit whoever is on the square. Push an enemy and its attack moves with it.
- **Pushing:** one square. If something is in the way, both take 1 damage. Off the board, nothing happens.
- **Water:** drowns an enemy. A figure pushed into it survives but cannot attack until it gets out.
- **Arrivals:** four enemies to start. New ones are marked a turn ahead until there are five, at most two a turn. Standing
  on a marked square stops the arrival and costs 1 health.
- **City:** 5 health. Each point of damage to a building takes 1, but a hit has a 15% chance to do nothing.
- **Knocked out:** the figure stays on its square, in the way.
- **Win:** the city still has health after the fourth enemy attack.
- **Undo:** a move, until that figure attacks. The whole turn, once a battle.
- **Enemies:** one at a time, each tries every square it can reach and every direction, and takes the best: buildings and
  figures hit count for it, its own side and arrival squares against. If the best is also possible from where it stands, it stays. The seed settles
  the other ties. The board shows the way each one came, and the log what it is after and what it moved away from.

**Changed after the first games (31 December 2026).** With fixed starts at the bottom, buildings beside the arrivals and moves
that were not shown, half the battle was walking and the enemies seemed to move for no reason. Now you choose the starts, the map
is another, and the moves are shown. To keep it from being too easy there is one enemy more and the city has 5 health, not 7.
Staying put is ours (`stayPut` in `data/tactics.yaml`): in Into the Breach an enemy takes any of the equally good places.

Where the rules above say nothing, it does as Into the Breach does:

- An arrival that is stopped stays marked and tries again the next turn, hurting whoever is still there
  ([engine notes](https://raw.githubusercontent.com/ancientastronauttheorist/ItB/main/engine/README.md)).
- From the [developer's notes on the AI](https://docs.google.com/document/d/1OPRNzAVQNgPtP35HzhV2ZzEqE1eCdXbWA7lEZXDdMHQ/mobilebasic):
  a building or a figure hit is worth 5 and one of its own side -2. An enemy keeps off the edges of the board, where it could
  hardly be pushed. One that can hit nothing comes closer. Left out: sometimes taking the second best, and not doing the
  same thing twice. It also keeps off squares that one before it is going to hit, and out of its line.

Not confirmed anywhere, so these are guesses:

- An enemy destroyed by the damage of an attack is not pushed any more, so it hurts nobody behind it.
- A knocked-out figure cannot be pushed. With all three knocked out the battle goes on, and can still be won.
- A figure's move can be taken back after *another* figure has attacked, as the rule above says. So it can step out of a line,
  let the other shoot, and step back. In Into the Breach the first attack of anyone seems to lock all moves
  ([one guide](https://www.ludo.guide/guide/into-the-breach/game-mechanics) says so). Switch 1 makes the question go away.
- A preview takes it that a building will feel the hit, and says that it may not.

## 2. How it is built

| File | What is in it |
| --- | --- |
| `src/game/tactics/rules.js` | Attacks, what you can do, the turn. Plain functions, no React |
| `src/game/tactics/effects.js` | Damage, pushes, fire, smoke, acid, ice, and what the ground does to who is on it |
| `src/game/tactics/goals.js`, `hazards.js` | What a battle asks for, and what strikes by itself |
| `src/game/tactics/board.js` | Squares, how far a unit gets, where an attack lands, the seed. Used by the rules and the enemies |
| `src/game/tactics/enemies.js` | Where each enemy goes and what it aims at |
| `src/game/tactics/log.js` | What happened, in words |
| `data/tactics.yaml` | Pieces, the map as eight lines of eight characters, the switches. To be edited by hand |
| `src/game/tactics/replay.js` | What happened as beats, one after another, and what the board looks like after each. For the 3D board |
| `src/game/tactics/run.js` | A run: its map, what a battle costs, levels and rewards |
| `src/game/tactics/collection.js` | Which figures are yours, studs and prices |
| `src/pages/arena/ArenaPage.jsx` | A run, the collection or a single battle |
| `src/pages/arena/Battle.jsx`, `arena.css` | A battle, wherever it comes from: what is chosen, the controls, the log |
| `src/pages/arena/SingleBattle.jsx` | The switches, the map and the seed |
| `src/pages/arena/run/`, `collection/` | The pages of a run, and of the collection |
| `scripts/lib/tacticsPlayer.js` | Plays by itself, for the tests and for `npm run tactics-sim` |
| `src/pages/arena/FlatBoard.jsx`, `view.js`, `parts.jsx` | The flat board, and what both boards show of a state |
| `src/pages/arena/three/`, `playback.js`, `sounds.js` | The [3D board](arena-3d-proposal.md), chosen with the button *3D board* |
| `data/tactics-looks.yaml` | How each attack looks there. A new piece needs no entry: it then fights with the move of what it holds |
| `tests/tactics.test.js`, `tacticsRun.test.js` | The rules, and those of a run |

Also: the page `#/arena` in the `WORKSHOP` list of `src/App.jsx`, so it is never published, and `!**/tactics.yaml` in the
file list of `src/data/collection.js`, so the site does not load it. Pictures come from `resolveImage`.

Four things to do from the start, because the tests need them:

1. Every switch is in one `options` object that the rules read.
2. An ability is data: a shape (adjacent, line, lobbed) and a list of effects (damage, push).
3. A unit covers a list of squares, one for now, so a large figure later is not a rewrite.
4. All chance comes from one seed, shown on the page, so a battle can be played again: the same if your figures start on the
   same squares.

| Step | What | Done when |
| --- | --- | --- |
| 1 | Board, moving, the three attack shapes, pushing, water, buildings | A test passes for each way a push can end |
| 2 | Enemies and the turn: aiming, order, arrivals, win and lose | A test plays a whole battle |
| 3 | The page: move, attack, attack markers, preview, end turn, undo, restart, log | You can play a battle and win or lose |

All three are done. Over 150 seeds, someone who only ends the turn wins 2, and a simple player who looks one attack ahead
wins 148 from the squares the figures begin on and 112 from squares taken at random, so where you start counts. From the first
turn 99% of its figures can reach an enemy (it was 42%), 60% of the attacks are aimed at buildings (it was 90%), and its figures
lose 2.4 health a battle (it was 1). It wins more than it should: if you do too, take health from the city or raise `most`.

**Next: play it a few times with every switch off**, then start section 3. Saving `data/tactics.yaml` starts the battle again
with what it says now, so numbers can be tried without touching code.

## 3. Adding the rest

**Since then every battle starts with all of it** (section 4). Switches 3 and 4 are no longer boxes to tick: the box "Only the
core" turns both off. The numbers in this section are those of the day each was built.

One at a time, in this order. Play the same seed with the switch off and on; a switch that is kept stays on. What is Into the
Breach's stays unless it fails with our figures. What is ours has to earn its place.

A switch is an entry of `switches` in `data/tactics.yaml`: a name and the options it changes. The page has a box to tick for
each, which starts the same seed again. `on: true` there makes one that is kept start ticked.

**Built: 1.** *Undo* takes back the last step of anyone, then the one before, to the start of the turn; *Undo turn* takes back
all of them, as often as you like. A battle lost by your own blow can be taken back too. Nothing can once the turn has ended.
While buildings can still resist (switch 2 off), a hit can be taken back after seeing whether it was resisted; doing the same
again gives the same result.

**Built: 2.** Every hit on a building counts, so a preview is exactly what will happen. It hardly changes how hard the battle
is: over 150 seeds the simple player wins 147 instead of 148, and 104 instead of 112 from squares taken at random. Someone who
only ends the turn never wins, where luck used to give 2.

**Built: 3.** The rules are those of the design, each `rule` in `data/tactics.yaml`:

| Figure | Rule | In detail |
| --- | --- | --- |
| Hulk | Attacks do 1 less damage to him | Only attacks: being pushed into something or stopping an arrival still costs 1 |
| Captain America | Starts with a shield | It takes the first damage of any kind, whole, and breaks. He is still pushed |
| Legolas | Acts twice if he does not move | Attacking or repairing, in any order, and no moving in between |

The first detail is what the [wiki](https://intothebreach.gamepedia.com/Abilities_and_status_effects?oldid=4665) and players say (seen only in search results), and the last what the engine
notes say. That the shield also takes the damage of a push or an arrival is not confirmed.

As both enemies do 1 damage, **no enemy attack can hurt Hulk** for now, and they still aim at him, as nothing we found says they
should not. The figures lose half the health (1.3 a battle, not 2.4, and none in 55 of 150, not 19), so repairing is needed
less. The battles won hardly change: 149 of 150 instead of 148, and 117 instead of 112 from squares taken at random.

**Built: 4.** The board gets four mountains, the skeletons hold, and three more of the design's enemies join:

| Enemy | Health / move | Attack |
| --- | --- | --- |
| Skeleton (`gen047`) | 3 / 3 | As before, and holds |
| Chopov (`njo0005`) | 1 / 4 | Adjacent: 3 damage, and holds |
| Wyplash (`njo0028`) | 3 / 3 | Lobbed, two squares or more: 1 damage there and on the square behind |
| Frakjaw (`njo0244`) | 3 / 2 | Straight line: 1 damage to the first thing and to both sides of it |

- **Mountains** are in the way of walking and of lines. They stand two hits, however strong, and then the ground is free. Being
  pushed into one costs 1, and is a hit on it.
- **Holds:** when the enemy aims at a figure next to it, that figure cannot move, but can still act. It is free once either of
  them is pushed or the enemy is destroyed, and when the enemies move again.
- **Several squares:** the board marks every square that will be hit. Their attacks hurt each other too, so an enemy keeps off
  squares that one before it is going to hit.
- **Left out:** Frakjaw's acid, which is a status of its own, and Chopov's leaping over things in the original.

Mountains and holds are as the engine notes and guides say. The mountains stand on ground that is free without the switch, and
the same seed starts its enemies on the same squares, though they are others.

It makes the battle harder: over 150 seeds the simple player wins 130 instead of 146 (132 with the pilot rules), and 65 instead of
100 from squares taken at random. A figure is held about twice a battle. Fewer attacks are aimed at buildings (47%, not 61%), and
the figures lose 3.2 health instead of 2.6, or 1.7 with the pilot rules. Chopov is the first who can hurt Hulk, for 2.

The enemies are lists in `enemies` of `data/tactics.yaml`, and an option says which list is used.

**Built: 5.** Bonezai (`njo0008`, 2 health, moves 3; lobbed, two squares or more, 1 damage) takes the place of the last enemy of
the start, and is one more of those who can come up. It goes with any of the other switches.

- Until a figure hurts him he aims like the rest. Then his attack is for that figure at once, from any distance and whatever is
  in between, and leaves what it was aiming at.
- It goes where the figure goes, also the next turns, and pushing him changes nothing. It ends when he is destroyed or the figure
  is knocked out.
- Another figure that hurts him takes it over. The damage of a push counts for whoever pushed; that of other enemies does not.
- If he had nothing to attack, he now attacks after the others.

It hardly changes how hard the battle is: over 150 seeds the simple player wins 145 with it and without it, and 135 instead of 132
together with switches 3 and 4. He locks on only about 0.7 times a battle, as with 2 health the second hit destroys him, or the
first of Hulk. As the design feared, hurting him saves the building he was aiming at for 1 health of a figure, and for nothing if
Captain America still has his shield. If it is to weigh more, he needs more health or a harder hit.

| # | Switch | Whose | What it adds | Keep it if | Verdict |
| --- | --- | --- | --- | --- | --- |
| 1 | Undo everything | Ours | Any step of the turn can be taken back | The turn does not become a sum to solve | |
| 2 | No 15% chance | Ours | A hit on a building always counts | A lost building feels like your own mistake | |
| 3 | Pilot rules | Theirs | Each of the three figures gets its rule | The three feel more different | |
| 4 | No stepping aside | Theirs | Mountains, holds and area attacks, with the enemies that have them | You have to plan where you stand | |
| 5 | Lock-on | Ours | Bonezai follows whoever damaged him last | Who deals the damage becomes a choice | |
| 6 | Healers (built, section 4) | Theirs | Sensei Wu or the Dwarf Cleric in place of one of the three | A team with one plays differently, and one without still works | |
| 7 | Choose your team (built, section 4) | Ours | See the map and enemies, then pick three of the twelve | You change the team for the map | |
| 8 | Missions (built, section 4) | Ours | Golden weapon, rescue, destroy the camp, hold the gate | Different figures shine in each | |
| 9 | Several battles (built: [the run](tactics-design.md#the-run-as-it-is-built)) | Both | City health carries over, a wrecked figure loses its rule, recruit one of three | You guard figures and still dare to use them | |
| 10 | Samukai (built, section 4) | Theirs | The boss | Beating him takes the whole team | |
| 11 | Large figure | Ours | A unit of 2×2 squares | It is a puzzle of its own, not a wall | |

**What the arena cannot tell:** unlocking, rarity, studs and packs mean something only across many runs. They wait until
the battle is fun.

## 4. All the rules of a battle

**Built.** The battle now follows Into the Breach by default, and the boxes on the page are what departs from it: undo
everything, no 15% chance, lock-on, enemies that move only for a reason, and only the core. The names, numbers and maps are in
`data/tactics.yaml`.

**Where the rules come from.** The numbers and shapes of the weapons, enemies and bonus goals were read in what looks like a
copy of the game's own scripts on GitHub (`2147211690/LearnBreach`), Advanced Edition. The order of the enemies' turn, how they
choose and what happens to bodies come from the notes of somebody who rebuilt its engine (`ancientastronauttheorist/ItB`). Only
the rules were taken, no code.

### What there is

- **The twelve figures** of [the design](tactics-design.md), each with its weapon and its rule. Before the battle, choose one of
  your three and then another of them to go in its place. The team is kept for the next battle.
- **Twelve more** since [the collection](tactics-design.md#the-collection-as-it-is-built), all of them open in the single battles.
- **Fire** takes 1 before the enemies attack, whatever the armor. **Smoke** stops attacking and repairing, does away with an
  attack already shown, and puts out fire. **Acid** doubles attacks, undoes armor and is left behind by the dead. **Ice** stops
  everything, and the next hit only breaks it; a figure gets out by repairing. A **shield** takes one hit and keeps the rest off.
- **Ground:** forest burns when it is hit, sand turns to smoke, ice cracks and then breaks, lava is water that burns, and a hole
  takes anyone for good. Your figures can wade into water, but cannot act from it.
- **Enemies:** Frakjaw's acid, Chopov's leap, Nuckal (charges), Samukai (the boss), Lord Garmadon, who does not attack but gives
  the others one of four things while he lives (1 more health, 1 health back a turn, armor, or exploding when destroyed), and a
  stronger Skeleton and Krazi among those who come up in the two battles he leads. The others have a stronger kind too, which no
  battle uses yet.
- **They choose** as in the original: a building or a figure is worth 5 and one of their own −2, they would rather not aim at the
  same square twice, and one time in four they take the second best.
- **Taking back:** moves, one by one, until somebody acts; and the whole turn, once a battle.
- **Eight battles**, each with two goals. A failed goal does not lose the battle.

| Battle | Ground | Strikes by itself | Goals |
| --- | --- | --- | --- |
| The village | Water | – | City loses less than 3, 7 enemies |
| The golden weapon | Forest | – | Take it before it breaks, less than 4 health lost |
| The rescue | Sand | Lightning, 4 squares | The postman alive, the marked building whole |
| Hold the gate | Water | The sea, a row more each turn | City loses less than 3, stop 3 arrivals |
| The camp | Ice | Snowstorm, 3×3 | Destroy the camp, less than 4 health lost |
| The airfield | – | Bombs, a cross of five | The marked building whole, 7 enemies |
| The monastery | – | The ground gives way, a column more each turn | City loses less than 3, less than 4 health lost |
| Samukai | Lava and holes | – | Beat him, 7 enemies |

### How hard it is

Measured before the airfield and the monastery were there. 40 seeds each, with a simple player that looks one figure ahead and does not go after the goals. Doing nothing won 2 of the 40 in
the camp and none elsewhere.

| Battle | First team | Other teams |
| --- | --- | --- |
| The village | 34 | 26 |
| The golden weapon | 38 | 35 |
| The rescue | 35 | 28 |
| Hold the gate | 39 | 28 |
| The camp | 36 | 32 |
| Samukai | 30 | 27 |

Goals are the hard part: that player destroyed 7 enemies in 8 of 40 villages, and stopped 3 arrivals once in 40.

### Where it is not the original, or not known to be

- **Ours:** the maps, which goals go together, 4 turns, how many enemies there are, the camp and the postman.
- **Sources disagree or are weak:** whether pushing somebody into a mountain cracks it (here it does), pushes at the edge of the
  board (here nothing happens), pushing a wreck (here it moves), whether Sensei Wu gets up who was knocked out (here he does), whether
  a shield keeps a figure from being held (here it does not), and whether who flies crosses buildings and enemies (here, yes).
- **Not built:** weapon upgrades and second weapons, pilots' levels, the other enemies (those that lay eggs, burrow, dig, or
  come as blobs, and the robots), conveyor belts, wind, trains, dams and the other special missions. The design has none of them.
- **Also not built:** the large figure (switch 11).
