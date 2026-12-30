# Tactics game: design and prototype plan

Second draft, 30 December 2026. **Nothing is built yet.** It is a new game: the battle prototype and its documents are not
its basis. For this computer only, never to be published or sold.

## The game in short

A turn-based roguelike. You build a team from any figures, do missions in a city of bricks against enemies who show what
they are about to do, and unlock figures for good. The first theme is Ninjago: the heroes come from anywhere, the enemies
are the Skulkin skeletons.

1. **Choosing the team is half the game.** Each figure has a clear job. You see the enemies first, then you pick.
2. **You feel powerful.** Many weak enemies, strong abilities, combos.
3. **No guessing.** Every enemy attack is shown, and nothing is rolled.
4. **The city breaks.** Missions are rarely about killing everything.

Not wanted: cover, chances to hit, cards that stand in for abilities, fixed teams.

## 1. The core loop

| Level | What you do | What you keep |
| --- | --- | --- |
| Turn | Read the enemy plans, use your figures, the enemies act | |
| Battle | See the mission and its enemies, pick four figures, play about five turns | Studs |
| Run | A map of battles that ends in a boss | For the run only: recruits, upgrades, health |
| Collection | Unlock figures to start later runs with | **For good** |

### A run

1. The run shows its map: about four battles and then the boss, each with its mission, enemies and reward.
2. Choose six figures from your collection to be the run's team.
3. Where the map forks, choose which battle to fight.
4. Before a battle, pick four of your team.
5. After it, recruit one of three figures (eight at most in the team), or take an upgrade.
6. Health carries over to the next battle. A figure that sits one out recovers.
7. Beat the boss. The run ends early if the city's health reaches zero.

Upgrades last for the run only, so that every run starts fair.

## 2. A battle

An 8×8 board, four figures, and enemies that come up from marked tiles.

**A turn:** the enemies have moved and shown their attacks. Each of your figures moves and then does one thing: its
**attack**, its **signature**, or **catch breath**. Then fire burns, the enemy attacks happen in their numbered order, new
enemies come up, and all of them move and aim again.

- Anything can be undone until you end the turn.
- An attack belongs to the attacker: push an enemy and its attack moves with it.
- A push moves one tile. If something is in the way, both take 1 damage. A push off the board does nothing.
- Water drowns whatever cannot fly or swim.
- Attacks hit whoever is on the tile, friends too.
- Each hit on a building takes 1 from the city's health, which the whole run shares.
- A knocked-out figure falls into bricks. It misses the next battle and returns with half its health.

**First guesses for the numbers, to be tuned:** figures have 4 to 8 health and move 3 to 6; enemies have 2 to 4 health;
attacks do 1 or 2 damage; the city has 10.

## 3. What a figure can do

| Part | What it is |
| --- | --- |
| Attack | Usable every turn |
| Signature | The thing only this one does. Takes two turns to be ready again |
| Passive | Always on |

Each fits one line. If it needs a paragraph, it is cut.

**Healing:** anyone can catch breath, giving up the action to get 1 health back. Healers give back more, to others, from
further away. So a team can do without a healer, and is better with one.

## 4. Combos

Three marks can be left on an enemy, wet, frozen and on fire, and other figures use them. A frozen enemy cannot move, and its
attack is cancelled.

| First | Then | Result |
| --- | --- | --- |
| Wet | Lightning | It jumps to every wet enemy touching |
| Wet | Ice | The freeze spreads to every wet enemy touching |
| Frozen | A push into something, or a hammer blow | Shatters: double damage |
| On fire | A spin or a dash past | The fire spreads to the tiles around |

Fire does 1 damage a turn to whoever stands in it, and water puts it out. Pushing an enemy into another enemy's attack is
the combo every team can do. **Every figure has to be useful on its own**; a combo is a bonus, never a requirement.

## 5. The first twelve

| Figure | Job | Health / move | Attack | Signature | Passive |
| --- | --- | --- | --- | --- | --- |
| Hulk (`sh0013`) | Tank | 8 / 3 | Smash: adjacent, 2, push | Thunderclap: pushes all four adjacent units | Bumps never hurt him |
| Captain America (`sh0177`) | Protector | 7 / 3 | Shield throw: line, 1, push | Hold the line: he and adjacent allies ignore the next hit | Cannot be pushed |
| Dwarf Cleric (`idea180`) | Healer and tank | 7 / 3 | Hammer: adjacent, 2 | Prayer: adjacent allies get 2 health back | Buildings alongside take no bump damage |
| Sensei Wu (`njo0996`) | Healer | 5 / 3 | Staff: adjacent, 1, push | Tea: an ally within 3 gets 4 health back | Allies alongside get signatures back a turn sooner |
| Nya (`njo0012`) | Sets up | 5 / 4 | Water jet: line, 1, push, wet | Wave: a row three wide is pushed and left wet | Swims |
| Zane (`njo0018`) | Control | 5 / 3 | Shuriken: line, 1 | Ice blast: freezes an enemy within 4, and wet ones touching it | Freezes water to walk on |
| Thor (`sh0734`) | Cashes in | 6 / 3 | Hammer throw: line, 2 | Lightning: 2 damage on a tile within 4 | Flies |
| Kai (`njo0009`) | Damage | 5 / 3 | Fire sword: adjacent, 2, sets on fire | Spinjitzu: spins 3 tiles in a line, hitting everything beside | Stands in fire unharmed |
| Legolas (`dim008`) | Ranged damage | 4 / 3 | Arrow: line, 2 | Volley: 1 damage to any three enemies | Arrows pass over allies and buildings |
| The Flash (`sh0087`) | Speed | 4 / 6 | Punch: adjacent, 1, push | Blur: runs 6 tiles, hitting every enemy passed | Can move again after acting |
| Obi-Wan (`sw1255`) | Control | 5 / 3 | Saber: adjacent, 2 | Force push: any unit within 3 moves 2, any way | Line shots at him bounce back |
| Spider-Man (`sh0038`) | Control | 4 / 5 | Web line: pulls the first in a line to him, 1 | Slingshot: yanks two enemies into each other, 2 each | The first hit of a battle misses him |

- The Flash is the example of a job: reach the far goal and clip many weak enemies, and fall fast if caught.
- Nya and Thor, or Nya, Zane and Hulk, are combos that cross themes.
- Seven of these are Legendary, three Epic (Thor, Kai, Nya) and two Rare (Legolas, Dwarf Cleric): they were picked to be
  recognised. In the finished game a new collection starts with Rares.

## 6. Enemies: the Skulkin

| Enemy | Health / move | What it shows | What it asks of you |
| --- | --- | --- | --- |
| Skeleton (`gen047`) | 2 / 3 | Hits an adjacent tile, 1 | Clear several at once |
| Krazi (`njo0017`) | 2 / 3 | Throws along a line, 1 | Block the line or step out |
| Frakjaw (`njo0244`) | 3 / 2 | Swings the flail: every tile around, 1 | Push it among its own side |
| Nuckal (`njo0003`) | 4 / 4 | Charges in a line, 2, pushes | Put something in the way |
| Bonezai (`njo0008`) | 3 / 3 | Chops a building, 2 | Look after the city |
| Samukai (`njo0014`), boss | 14 / 3 | Two attacks a turn | Combine figures; freezing cancels only one attack |

About five or six are on the board at a time. They choose as in Into the Breach: score every tile they can reach and every
target from it, and take one of the best.

## 7. Missions

| Mission | Goal | Who shines |
| --- | --- | --- |
| Defend the village | Keep the buildings standing | Tanks, control |
| The golden weapon | Carry it off before the skeletons do | Speed |
| Rescue | Get the villagers off the board | Speed, protector |
| Hold the gate | Survive the waves | Tanks, healers |
| Destroy the camp | Break the tiles the enemies come from | Damage |
| Boss | Beat Samukai | A balanced team |

Each battle also has one bonus goal that pays studs. A failed goal costs city health and does not end the run.

## 8. Rarity and unlocking

### Rarity

Rarity changes how unusual the abilities are, not how big the numbers are.

| Rarity | What it has |
| --- | --- |
| Common (nameless kinds) | An attack only |
| Rare | Simple signature and passive |
| Epic | Ones that change the board |
| Legendary | Ones that break a rule of the game |

**The test:** a team of Rares can finish a run. If it cannot, rarity has turned into power.

It is decided as now: `#/rarity` asks *Who would you rather pull?*, so it means how much you want the figure. Rank first and
design the abilities to fit. Today 338 characters are in a tier, and 273 of them are still on the `to_sort` list.

A character has one kit; another look of the same character can swap the passive.

### Unlocking

- The collection is its own, apart from the pack album, whose odds can be changed. Figures you really own count for nothing.
- Only figures with a written kit can appear. New ones are added a few at a time. While there are only twelve, all are open.
- **Beating a run's boss:** keep one of the figures recruited in that run.
- **Studs,** from every run, won or lost: buy a figure you choose, dearer the rarer.
- **Packs,** once there are around 50 kits: bought with studs, at fixed odds, with the pack show that exists.

## 9. Building it

The first thing to build is the [test arena](tactics-prototype.md): one battle where each rule that differs from Into the
Breach is a switch, kept or dropped after playing it. The rules above are proposals until then.

- **Rules** in plain JavaScript in `src/game/tactics/`, with no React and no Three.js. The board is plain data; an action
  gives a new board and a list of what happened. A preview is the same code run on a copy.
- **Data** in `data/tactics.yaml`: kits, enemies, maps.
- **Tests** in `tests/tactics.test.js`, run by `npm test`.
- **Page** `#/arena`, from `src/pages/arena/`, added only under `npm run dev` like the editor pages.

| Step | What | Done when |
| --- | --- | --- |
| 1. The test arena ([its plan](tactics-prototype.md)) | One battle on a flat board, with our changes as switches | Each change is kept or dropped |
| 2. Choosing a team | The kept rules, all twelve, the enemy preview, the mission types | Different teams do well at different missions |
| 3. The run | Map, recruits, health that carries over, Samukai | A whole run can be won and lost |
| 4. The 3D board | Figures, attacks, blocks, falling apart | As easy to read as the flat one |
| 5. The collection | Studs, unlocking, rarity | |

**For the 3D board,** what exists: `createFigure` (`figures.js`), `add`, `play` and `breakApart` (`stage.js`), `attacksOf`,
`guardOf`, `hitOf` and `landingOf` (`weapons.js`), and a `spinjitzu` move. New: tiles, clicking them, moving between them,
attack markers, and effects for water, ice, lightning and fire. A figure attacks with the move of what it holds, so Nya's
water jet looks like a dagger stroke until it has an effect of its own.

**Left for later:** mechs (there are no 3D mechs; they would be built in Stud.io), and smashed things dropping bricks to
rebuild with.

## 10. Risks

- Four figures with three choices each may make turns slow. If so, play with three.
- One favourite team may win everything. Missions and enemies have to differ enough to prevent it.
- With free undo and no dice, a turn can become a sum to solve. More enemies than you can stop keeps it a choice.
- Combos may make lone abilities feel dull.

## What is borrowed from where

- **Into the Breach:** shown attacks, pushing, a city to protect. Not its scarcity.
- **Plants vs. Zombies:** [see the enemies, then choose](https://www.imore.com/plants-vs-zombies-top-ten-tips-and-tricks) from
  more than you can bring.
- **Overwatch:** since 2024 [every hero heals a little](https://www.pcgamer.com/blizzard-reveals-a-new-era-of-overwatch-2-bigger-health-bars-self-healing-and-a-reworked-competitive-mode),
  and supports do it better.
- **Genshin Impact:** few abilities per character, and [marks that react](https://icy-veins.com/genshin-impact/elements-and-elemental-reactions)
  with each other: wet and lightning, wet and ice, shattering the frozen.

## Reference: how Into the Breach works

Three mechs defend buildings on an 8×8 grid against insect-like Vek for a fixed number of turns (usually four). Nobody has
to kill everything: survive and the Vek leave.

- **A turn:** each mech moves and then attacks or repairs, in any order. Then fire burns, hazards strike, the Vek attacks
  happen in a numbered order, new Vek come up from marked tiles, and all move and aim again. A move can be undone until the
  mech acts, and the whole turn can be taken back once a battle.
- **What is shown:** every attack's tiles, damage and order, where Vek will arrive, and hazards. An attack is cancelled if
  its attacker dies or is in smoke, frozen or in water.
- **Pushing:** one tile; if blocked, both take 1 damage. Water and chasms kill what cannot fly. Standing on an arrival tile
  stops the arrival and costs 1 health.
- **Buildings:** each point of damage takes 1 from the Power Grid, shared by the whole run; an empty grid loses it. A building
  has a 15% chance to shrug off a hit. Mechs are repaired between battles, the grid is not.
- **The starting squad:** a puncher (3 health, 3 move, 2 damage and a push), a cannon (3, 3, 1 damage in a straight line and a
  push) and artillery (2, 3, lobs 1 damage and pushes the four tiles around).
- **Enemies:** 1 to 4 health, mostly 1 damage, stronger kinds about 2 more health, island bosses 6 or 7. The
  [AI is simple](https://docs.google.com/document/d/1OPRNzAVQNgPtP35HzhV2ZzEqE1eCdXbWA7lEZXDdMHQ/mobilebasic): no teamwork and no
  looking ahead. How many arrive is the main difficulty setting.
- **Variety:** terrain (water, chasms, mountains, ice, forest, sand), bonus goals, 13 squads with their own verbs, and
  [pilots with one rule each](https://www.thegamer.com/into-the-breach-all-pilot-skills-how-to-unlock-advanced-edition/).
- **A run:** 2 to 4 islands of battles and a boss, with a shop and weapon upgrades between them.

### Why it works

What the developers, Justin Ma and Matthew Davis, have said:

- No chance in attacks, so that every loss is the player's own
  ([Road to the IGF](https://gamedeveloper.com/game-platforms/road-to-the-igf-subset-games-i-into-the-breach-i-)).
- About 60% of the plan was [cut](https://pcgamer.com/into-the-breach-originally-had-city-building-and-tech-trees-creators-reveal)
  before the core worked.
- [Clarity before clever ideas](https://www.gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-):
  weapons testers did not understand were cut, and short animations explained better than text.
- Every enemy must be something the player can affect, and the worst turn is one with no options
  ([Reimagining failure](https://gamedeveloper.com/design/reimagining-failure-in-strategy-game-design-in-i-into-the-breach-i-)).

### Sources and how sure this is

The Into the Breach wiki could not be read automatically, so the numbers come from community pages and unofficial
reimplementations: an [engine](https://raw.githubusercontent.com/ancientastronauttheorist/ItB/main/engine/README.md), a
[solver](https://gist.github.com/CyberShadow/156f1582b2fc8108e74b5e12965fccc0), and namu.moe on
[squads](https://namu.moe/w/Into%20the%20Breach/%EC%8A%A4%EC%BF%BC%EB%93%9C),
[weapons](https://namu.moe/w/Into%20the%20Breach/%EC%9E%A5%EB%B9%84) and [Vek](https://namu.moe/w/Into%20the%20Breach/VEK). The
usual number of turns is not confirmed.
