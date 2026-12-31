# Tactics game: design and prototype plan

Third draft, 30 December 2026. **Built: [single battles](tactics-prototype.md) with the twelve figures and all the rules of one,
the run around them (section 1) and the collection that stays, with studs, unlocking and rarity (section 8).**
It is a new game: the battle prototype and its documents are not its basis. For this computer only, never to be published or sold.

## The game in short

Into the Breach played with LEGO figures, as a turn-based roguelike. You build a team from any figures, defend a city of
bricks against enemies who show what they are about to do, and unlock figures for good. The first theme is Ninjago: the
heroes come from anywhere, the enemies are the Skulkin skeletons.

1. **Copy Into the Breach first.** Strong figures against strong enemies, with its weapons, pilot rules and numbers.
2. **Choosing the team is half the game.** You see the enemies first, then you pick.
3. **No guessing.** Every enemy attack is shown, and nothing is rolled.
4. **The city breaks.** Missions are rarely about killing everything.

Not for now: abilities of our own, combos, swarms of weak enemies. Not wanted: cover, chances to hit, cards that stand in
for abilities, fixed teams.

### Where we differ

These are the differences. Otherwise a battle is as in Into the Breach.

| Difference | Why |
| --- | --- |
| A figure is a mech and its pilot in one | It is one minifigure (section 3) |
| Pick three of your team before each battle, and recruit during the run | Choosing is the game |
| A short run of about four battles and a boss, with no shop | Quicker to play through |
| Some enemies lock on to a figure | So that moving is not always enough (section 4) |
| Everything can be undone until you end the turn, and no building resists a hit by luck | No guessing |
| More kinds of mission | Variety |
| A collection of figures that stays, with rarity | Something to keep |

## 1. The core loop

| Level | What you do | What you keep |
| --- | --- | --- |
| Turn | Read the enemy plans, use your figures, the enemies act | |
| Battle | See the mission and its enemies, pick three figures, play about four turns | Studs, experience |
| Run | A map of battles that ends in a boss | For the run only: recruits, upgrades, city health |
| Collection | Unlock figures to start later runs with | **For good** |

### A run

1. The run shows its map: about four battles and then the boss, each with its mission, enemies and reward.
2. Choose six figures from your collection to be the run's team.
3. Where the map forks, choose which battle to fight.
4. Before a battle, pick three of your team.
5. After it, recruit one of three figures (eight at most in the team) or take an upgrade: a better weapon, a second weapon or
   city health.
6. Figures are repaired between battles. The city is not: its health lasts the whole run, and at zero the run is lost.
7. Beat the boss.

Upgrades last for the run only, so that every run starts fair.

### The run as it is built

`npm run dev`, then `#/arena`. The rules are in `src/game/tactics/run.js`, the numbers under `run` in `data/tactics.yaml`, and the
pages in `src/pages/arena/run/`. The run is kept in the browser, and a battle goes on from where its turn began.

| Question | Decided (31 December 2026) |
| --- | --- |
| The map | A first battle, then three times one of two, then Samukai. Seven maps, none twice in a run |
| What a battle asks | A **mission**, its first goal, and a **bonus**, its second |
| A mission that fails | Costs the city 1, but never its last. Against Samukai it loses the run: he has to be beaten |
| The bonus | Gives the city 1 back, as in Into the Breach, and studs |
| After a battle | Take **one**: one of three figures, a better weapon for one of yours, or 2 health for the city |
| Levels | 1 more health after destroying 3 enemies, 1 more move after 7 |
| Left knocked out | The rule is lost for the rest of the run. Weapon and levels stay |
| Our changes to Into the Breach | Undo everything, no 15% chance and lock-on are on, as in *Where we differ*. `switches` turns them off |
| Difficulty | Four enemies at a time in the first two battles, then five and the group that Garmadon leads |

**How hard it is.** `npm run tactics-sim` plays whole runs with a player that thinks one turn ahead. Of 40 runs each it won 48% when
it repaired the city whenever that was needed and took weapons otherwise, 30% taking only weapons and 28% taking whoever joined.
The city never fell in the first battle, and in 32% of those with Samukai. Somebody good at it should win more; nobody has played it yet.

**Left out:** the second weapon, since the page and the rules know one attack for each figure, and it should wait until runs are fun
without it; and the figure that keeps its levels into the next run.

## 2. A battle

An 8×8 board, three figures, about four turns, and enemies that come up from marked tiles.

**A turn:** the enemies have moved and shown their attacks. Each of your figures moves and then either **attacks** or
**repairs** (1 health back, which also gets rid of fire, acid and ice). Then fire burns, the enemy attacks happen in their
numbered order, new enemies come up, and all of them move and aim again.

**Statuses,** Into the Breach's: fire does 1 damage a turn; smoke stops a unit attacking or repairing, and cancels a shown
attack; a frozen unit cannot move or attack, and the next hit only breaks the ice; a shield takes one hit; acid doubles the
damage of weapons.

- Anything can be undone until you end the turn.
- An attack belongs to the attacker: push an enemy and its attack moves with it.
- A push moves one tile. If something is in the way, both take 1 damage. A push off the board does nothing.
- Water drowns an enemy; a figure survives in it but cannot attack. A chasm kills whatever cannot fly.
- Attacks hit whoever is on the tile, friends too.
- Each point of damage to a building takes 1 from the city's health.
- Standing on a marked tile stops the arrival and costs 1 health.
- A figure with no health left is a wreck that stays in the way. Healing it before the battle ends gets it up.

**Numbers,** Into the Breach's: figures have 2 or 3 health and move 3 or 4; enemies have 1 to 4 health and mostly do 1
damage; the boss has 7; the city has 7 (not confirmed).

## 3. A figure: mech and pilot in one

A figure has one weapon, taken from a mech, and one rule, taken from a pilot. In a run it can gain a second weapon, and up to
two levels from experience. Joining the two changes four things:

| In Into the Breach | Joined, this happens | So |
| --- | --- | --- |
| A wrecked mech costs you its pilot; the mech returns plain | Nothing would be lost, so figures would be thrown in front of buildings for free | A figure left wrecked returns without its rule, for the rest of the run |
| You choose which pilot sits in which mech | A figure is always the same | Another look of a character is the same weapon with a different rule |
| A pilot gains levels, and one survivor goes on to the next run | Levels belong to the figure | One surviving figure keeps its levels into the next run |
| Weapons and pilots are many and apart | A weapon or rule is not a figure's own; the pair is | "Only this figure can do it" means a pair no other has. 39 mech weapons and about 20 pilots allow hundreds |

## 4. Why you cannot just step aside

Attacks are aimed at squares and you move first, so on their own you could always walk out of them. Four things prevent it:

- **Area attacks:** enemies that hit several squares.
- **Terrain:** mountains, water, chasms and buildings limit where you can go.
- **Holds** (Into the Breach's webs): a held figure cannot move.
- **Lock-on,** which is ours: an enemy with it aims at the figure that damaged it last, not at a square, and its attack
  follows that figure. Damage from another figure takes the lock over, so a sturdy one can draw it away. Killing or freezing
  the enemy, or smoke, cancels the attack; pushing it does not shake it off. Until a figure has damaged it, it aims like the
  rest.

**Healing:** anyone can repair. Sensei Wu repairs those beside him when he moves, and the Dwarf Cleric makes every kill heal
the team. Healers also save rules, by getting wrecks up before the battle ends.

## 5. The first twelve

| Figure | Health / move | Weapon | Rule |
| --- | --- | --- | --- |
| Hulk (`sh0013`) | 3 / 3 | Titan Fist: adjacent, 2 damage, push | Takes 1 less damage (Abe Isamu) |
| Captain America (`sh0177`) | 3 / 3 | Taurus Cannon, as his shield: first in a line, 1, push | Starts each battle shielded (Bethany Jones) |
| Legolas (`dim008`) | 2 / 3 | Artemis Artillery, as arrows: lobbed, 1, pushes the four around | Shoots twice if he stays put (Silica) |
| Thor (`sh0734`) | 3 / 3 | Electric Whip, as lightning: 2 to the target and all touching it | Flies (Prospero) |
| Obi-Wan (`sw1255`) | 3 / 4 | Spartan Shield, as his saber: adjacent, 2, turns the target's attack around | Repairing also pushes those around (Harold Schmidt) |
| Spider-Man (`sh0038`) | 3 / 3 | Grappling Hook, as web: pulls a unit to him, or him to something solid. Ours: 1 damage, the unit cannot attack that turn, and he gets a shield | Moves through enemies (Henry Kwan) |
| The Flash (`sh0087`) | 2 / 4 | Aerial Bombs, as a dash: leaps over units, 1 damage, leaves smoke. Ours: up to four squares, not two | Moves again after attacking (Archimedes) |
| Kai (`njo0009`) | 3 / 3 | Flamethrower: sets on fire and pushes | Steps one tile after attacking (Chen Rong) |
| Zane (`njo0018`) | 2 / 3 | Cryo-Launcher: freezes the target, and himself | Cannot be held, and can act in smoke (Camila Vera) |
| Nya (`njo0012`) | 3 / 3 | Janus Cannon, as water jets: both ways along a line, 1, push | Hits harder after a kill (Morgan Lejeune) |
| Sensei Wu (`njo0996`) | 3 / 4 | Vice Fist, as his staff: throws the target to his other side. Ours: 2 damage, not 1, and then pushes the four around him | Repairs those beside him after moving (Rosie Rivets) |
| Dwarf Cleric (`idea180`) | 2 / 4 | Rock Accelerator: lobbed, 2, pushes the sides; on an empty tile leaves a rock | Kills heal the team (Viscera Nanobots, a squad passive) |

- Health, move and weapon come from the same mech. The name in brackets is where the rule comes from.
- Two pilots are left out, Isaac Jones and Adam: their rules need turn resets to be limited.
- Seven of these figures are Legendary, three Epic (Thor, Kai, Nya) and two Rare (Legolas, Dwarf Cleric): they were picked to
  be recognised. In the finished game a new collection starts with Rares.

## 6. Enemies: the Skulkin

| Enemy | Copies | Health / move | What it shows |
| --- | --- | --- | --- |
| Skeleton (`gen047`) | Scorpion | 3 / 3 | Adjacent, 1, and holds |
| Chopov (`njo0005`) | Leaper | 1 / 4 | Adjacent, 3, and holds |
| Krazi (`njo0017`) | Firefly | 3 / 2 | First in a line, 1 |
| Nuckal (`njo0003`) | Beetle | 4 / 2 | Charges in a line, 1, pushes |
| Frakjaw (`njo0244`) | Centipede | 3 / 2 | In a line, 1 to the target and both sides, with acid |
| Wyplash (`njo0028`) | Crab | 3 / 3 | Lobbed, 1 on two squares |
| Bonezai (`njo0008`) | Scarab, with lock-on | 2 / 3 | Lobbed, 1 |
| Samukai (`njo0014`), boss | Scorpion Leader | 7 / 3 | Holds all around, then 2 and a push |

Four or five are on the board at a time. Stronger kinds come later, as in Into the Breach: about 2 more health and harder
hits. They choose as its enemies do: score every tile they can reach and every target from it, and take one of the best.

## 7. Missions

| Mission | Goal | Who shines |
| --- | --- | --- |
| Defend the village | Keep the buildings standing | Pushers |
| The golden weapon | Carry it off before the skeletons do | The fast |
| Rescue | Get the villagers off the board | The fast, shields |
| Hold the gate | Survive the waves | Armour, healers |
| Destroy the camp | Break the tiles the enemies come from | Heavy hitters |
| Boss | Beat Samukai | A balanced team |

Each battle also has one bonus goal that pays studs. A failed goal costs city health and does not end the run.

## 8. Rarity and unlocking

### Rarity

Rarity changes how unusual the weapon and rule are, not how big the numbers are.

| Rarity | What it has |
| --- | --- |
| Common (nameless kinds) | A weapon and no rule |
| Rare | A plain weapon and rule |
| Epic | Ones that change the board |
| Legendary | Ones that break a rule of the game |

**The test:** a team of Rares can finish a run. If it cannot, rarity has turned into power.

It is decided as now: `#/rarity` asks *Who would you rather pull?*, so it means how much you want the figure. Rank first and
choose the weapon and rule to fit. Today 338 characters are in a tier, and 273 of them are still on the `to_sort` list.

### Unlocking

- The collection is its own, apart from the pack album, whose odds can be changed. Figures you really own count for nothing.
- Only figures with a weapon and rule written can appear. New ones are added a few at a time.
- **Beating a run's boss:** keep one of the figures recruited in that run.
- **Studs,** from every run, won or lost: buy a figure you choose, dearer the rarer.
- **Packs,** once there are around 50 figures: bought with studs, at fixed odds, with the pack show that exists.

### The collection as it is built

*Collection*, in `#/arena`. The rules are in `src/game/tactics/collection.js`, the prices and who is open at first under `collection`
in `data/tactics.yaml`, and the page in `src/pages/arena/collection/`. It is kept in the browser: clearing its data clears it.

| Question | Decided (31 December 2026) |
| --- | --- |
| Who is open at first | The first twelve (section 5) |
| Who is to unlock | Twelve new ones, below |
| Who joins in a run | One of the three is always somebody you do not have, while there is anybody left |
| Winning a run | Keep one of those who joined on the way |
| Studs | Paid when a run ends, however it went, also when you give up |
| Prices | Common 400, Rare 800, Epic 1300, Legendary 2000 |
| How rare somebody is | Read from `data/rarity.yaml`, and written nowhere else: `#/rarity` changes the price here too |
| Knocked out without a rule | Costs a Common nothing: it has none to lose |

| Figure | Rarity | Weapon | Rule |
| --- | --- | --- | --- |
| Clone Trooper | Common | Pushes the four around the first thing in a line | – |
| Guard of Gondor | Common | 2 damage to the two in front, and pushes the second | – |
| Pawn | Common | 1 damage to the three in front, and pushes them apart | – |
| Combat Robot | Common | Pushes the four around it | – |
| Gimli | Rare | 2 damage, and pushes the four around it, himself too | Cannot be moved |
| Hawkeye | Rare | Fire from afar, and pushes the four around | Moves 3 further on the first turn |
| Storm | Rare | Smoke from afar, and pushes the two beside it | Enemies in smoke take 1 each turn |
| She-Hulk | Rare | Leaps, hits and pushes the four around where she lands | Only attacks and fire hurt her |
| Poison Ivy | Rare | Acid and a push along a line | 1 health back each turn |
| Scarlet Witch | Epic | Pulls from afar | Enemies take 1 more from being pushed into things |
| Doctor Strange | Epic | Changes places with whoever is one or two squares away | A new shield each turn |
| Iron Man | Legendary | 2 damage to everybody along a line, but none to buildings | Gets up once a battle |

The weapons are named after those of Into the Breach that they copy. Unlike those of the first twelve, their numbers are from
memory and not checked against the game.

**What `npm run tactics-sim` says of it,** with 25 runs each:

- **The test above is met.** A team of only Rares wins 64% of its runs. Rarity is not power: over 160 runs each, the first twelve
  win 32% and only Legendaries 33%.
- **It takes** about 1 run to unlock somebody, 4 for half of them and 8 for all, at that player's pace.

**Four Legendaries were made stronger** (31 December 2026), since teams of only them won 15%. `npm run tactics-sim -- figures`,
where everybody fights the same battles beside the same others, showed that it was not all of them: Iron Man, Sensei Wu, The Flash
and Spider-Man came last or nearly so, while Zane, Hulk, Captain America and Obi-Wan did as well as anybody. Each of the four got
something nobody else can do, and no damage above the 2 that others have. With 32 battles for each figure, what that command
says is rough: a number after it, as in `-- figures 3`, plays more.

**Left out:** packs, until there are around 50 figures.

## 9. Building it

The first thing to build is the [test arena](tactics-prototype.md): one battle that starts as the core of Into the Breach,
where the rest is added as switches and kept or dropped after playing it. The rules above are proposals until then.

- **Rules** in plain JavaScript in `src/game/tactics/`, with no React and no Three.js. The board is plain data; an action
  gives a new board and a list of what happened. A preview is the same code run on a copy.
- **Data** in `data/tactics.yaml`: figures, enemies, maps.
- **Tests** in `tests/tactics.test.js`, run by `npm test`.
- **Page** `#/arena`, from `src/pages/arena/`, added only under `npm run dev` like the editor pages.

| Step | What | Done when |
| --- | --- | --- |
| 1. The test arena ([its plan](tactics-prototype.md)) | Built: one battle on a flat board | Each switch is kept or dropped: **open** |
| 2. Choosing a team | Built: all twelve, the enemy preview, the mission types | Different teams do well at different missions: **open** |
| 3. The run | Built: map, recruits, city health, levels, Samukai | A whole run can be won and lost: done |
| 4. The 3D board | Built: figures, attacks, blocks, falling apart | As easy to read as the flat one: **open** |
| 5. The collection | Built: studs, unlocking, rarity, twelve more figures | Unlocking somebody makes you want another run: **open** |

What is open is for somebody to judge by playing. If it ever leaves the browser: [engine-choice.md](engine-choice.md).

**The 3D board** has [a document of its own](arena-3d-proposal.md). It is built in the test arena: the board, walking, the signs,
the weapons, the sounds and the scenery. How an attack looks is in a file of its own, `data/tactics-looks.yaml`, so rules and looks can change apart.

**Left for later:** abilities of our own and combos, a swarm that makes you feel more powerful, large figures (tried in the
arena), mechs (there are no 3D ones; they would be built in Stud.io), and smashed things dropping bricks to rebuild with.

## 10. Risks

- With six to eight in the team, a figure that lost its rule can stay at home, which makes losing one cheap.
- Lock-on can make saving the city easy: damage the enemy and its attack leaves the building. Only some enemies have it.
- One favourite team may win everything. Missions and enemies have to differ enough to prevent it.
- With free undo and no dice, a turn can become a sum to solve. More enemies than you can stop keeps it a choice.
- Weapons from different squads of Into the Breach were not made to work together. Mixing freely may leave weak teams.

## What is borrowed from where

- **Into the Breach:** the battle, its weapons, pilot rules, enemies and numbers.
- **Plants vs. Zombies:** [see the enemies, then choose](https://www.imore.com/plants-vs-zombies-top-ten-tips-and-tricks) from
  more than you can bring.
- **Overwatch:** since 2024 [every hero heals a little](https://www.pcgamer.com/blizzard-reveals-a-new-era-of-overwatch-2-bigger-health-bars-self-healing-and-a-reworked-competitive-mode),
  and supports do it better.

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
- **Pilots:** each mech has one, with a rule of their own. A mech with no health left is a wreck and its pilot dies; it comes
  back with a stand-in who has no rule. Pilots gain levels from kills, and one survivor goes back in time to a new run.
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
