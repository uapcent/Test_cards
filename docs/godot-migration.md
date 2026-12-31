# Into the Brick: plan

*Into the Brick* is a tactics game on a small board, made with Godot, for a computer. It is a project of its own, in a **private repository**. This
site stays as it is and goes on making the figures; the game takes copies of them. **Phase 1 is built** (31 December 2026), all but the
repository and its automatic checks. Its folder is `D:\Documents\ProjectesProgramming\into-the-brick`.

It has two modes on the same rules:

| | [Mech Defence](#mode-1-mech-defence) | [Tabletop](#mode-2-tabletop) |
| --- | --- | --- |
| **What it is** | The way *Into the Breach* is played, with mechs and the Ninjago figures | Our own game, from [game-proposals.md](game-proposals.md) |
| **You have** | Three mechs, each with a pilot | A squad of points, out of the whole collection |
| **You protect** | The city, more than yourself | Your figures |
| **Built** | First | Second, on what the first one proved |

The card battle at `#/battle` is **not** moved. It stays on the site as it is, and none of its rules or cards are used.

**What "faithful" means here.** The systems of *Into the Breach* and the decisions they ask for, written in our own words and code. Everything on top of them is
ours: the mechs and their weapons, the enemies, the maps, the regions, the story, the texts, the look, the music. Nothing is copied from the
game's files, lists or screens. That makes it a game of its own and not a copy, and it is also the more interesting half to make.

## Decided

| | |
| --- | --- |
| **Order** | Straight to the board. No port of the card battle |
| **Where it runs** | On a computer, Windows first. Not in a browser |
| **Engine** | Godot 4.7.2, the version tried. Fix the version for the whole project |
| **Renderer** | Forward+, the better one, since no browser is needed |
| **Language** | GDScript: one tool to install, and rules this size do not need more |
| **Models** | Used as they are, with a small import plugin |
| **Name, repository** | *Into the Brick*, private |

## Mode 1: Mech Defence

Every turn is a puzzle with everything in sight: the enemies have said what they will do, and you have three mechs to make it go wrong.

### A turn

1. **Enemies move and announce.** Each shows which tiles it will hit, how hard, and in what order. It does not hit yet.
2. **You act,** in any order. Each mech moves, then does one thing: a weapon, or a repair. Whoever has acted cannot move any more.
3. **What was announced happens,** in the order shown: fire, the dangers of the map, the enemies, then the new ones come up.

A battle lasts a fixed number of turns, about five. You hold out; you do not have to beat everyone.

### The rules, and what each one makes you decide

This is the list to tick off. If a rule does not bring its decision, it is built wrong.

| Rule | The decision |
| --- | --- |
| **Attacks are aimed at tiles,** not at somebody. Whoever is there takes it, their own side too | Kill it, move it, move its target, or turn it on its friends? |
| **Everything is known:** damage, order, results before you confirm | Not *will it work?*, but *is there something better?* |
| **Pushing** moves one tile. Against something, both take 1 | A weapon of 1 damage in the right place, or one of 3 in the wrong one? |
| **The city has power,** shared by all buildings and by the whole run. A building that is hit costs some. At zero the run is over | Take the hit with a mech, or let the building go? |
| **A building may hold.** A small chance, always shown. The only dice in a battle | Rely on it only when nothing else is left |
| **Mechs are repaired after a battle, buildings are not** | A mech is a shield you can spend |
| **A mech at zero** is out for the battle, and its pilot is lost | Is this pilot worth a building? |
| **New enemies are marked a turn ahead.** Whoever stands on the mark keeps them down, and takes 1 | Block it, or use the mech elsewhere? |
| **Ground:** water and holes swallow what cannot fly; mountains stand in the way and break; woods burn; smoke stops whoever stands in it from attacking; ice, acid (double damage) | The map is the fourth weapon |
| **Repairing** takes the action, and puts out fire and acid | Heal now, or act now? |
| **Moves can be taken back** until somebody acts. **The whole turn, once a battle** | Try things out. When is the one retry worth it? |
| **Traits of enemies:** armour, flying, holding whoever is beside them, a leader that strengthens all others | Whom first? |
| **Extra goals** in each battle: keep a building, lose no more than so much power, beat a number | Safe, or everything? |
| **Something valuable falls on the board** now and then, and can be trampled | A detour for it? |

### A run

| Part | How it works | The decision |
| --- | --- | --- |
| **Regions** | Four, in any order. Each has its own dangers. The enemies get stronger with each one finished | Which first, and with which mechs? |
| **Battles in a region** | You see the place and its goals before you choose. A few of them, then the strong one | What do you need: power, parts or safety? |
| **The end** | Can be tried after two regions. With more it is harder, and you are stronger | Now, or one more? |
| **Goals pay** | At the end of a region they buy power for the city, a weapon or energy | Repair what was lost, or get better? |
| **Energy** | Each mech has some, to switch on more health, more movement or better weapons. It can be moved round between battles | What does the next battle ask for? |
| **Pilots** | One ability each. They learn from what they beat, and get a bonus | Who gets the last blow? |
| **Losing, or winning** | One pilot goes along into the next run, with what they learned | Whom do you save? |
| **Squads** | More are opened with tasks that teach how one is played. Later mixed squads too | Another way to play each time |
| **Difficulty** | Three | |

### What is ours

**The story, in one line.** The city is a shelf of builds in a playroom, and at night what was taken apart puts itself together again, wrongly.

**The first squad, the Toolbox.** Drafts to correct. They are chosen so that none is good alone:

| Mech | Weapon | Alone | Together |
| --- | --- | --- | --- |
| **Turntable** | Turns everything on the four tiles around it by a quarter, **and with it where each one aims** | Hits nobody | An enemy that aimed at a house now aims at its friend |
| **Mason** | Lays a wall of one brick that stops shots, and can be pushed: it hits for 2 | Slow | The wall is what others are turned into |
| **Tripwire** | Stretches a line between two tiles. Whoever crosses it stops there and takes 1 | Waits | Catches what is pushed past |

**The pilots** are a cast of our own, so that the game stands by itself:

| Pilot | Draft |
| --- | --- |
| Matchstick | The tile he leaves catches fire |
| Pogo | Moves one more tile after acting |
| Icebox | Freezes water that it crosses |
| Anvil | Cannot be pushed |
| Bucket | Puts out the tiles beside it when it arrives |
| Windup | Once a battle, acts twice |

Any of them can look like a figure of the collection, the ninja too: `data/pilots.json` in the game has a `figure` for each, a BrickLink ID, and
`npm run godot-export` brings the model. Without one, a plain pawn stands there.

**The enemies** come up from piles of loose bricks. They are groups of the collection that have models, one or two for each region:

| Group | Models | What it does |
| --- | --- | --- |
| Skulkin and Skeletons | 9 | Many and weak. What falls leaves bones, and may stand up again |
| Stone Army | 2 | Armour. Has to be pushed, not hit |
| Nindroids | 2 | Shoot along a line, one after another |
| Ghosts | 2 | Go through walls. Water harms them |
| Wolf Masks, Dragonians | 4 | Fast; hold on to whoever is beside them |

Two models are too few for a group, so another weapon or colour has to tell its members apart.

**Maps** are made by hand, 8 by 8, and the game chooses among them. Some 30 for the first release.

### The mechs have to be made

**There is no model of a mech yet.** The collection has the pilots of five Ninjago mech sets, but not the machines. They are designed by us and not after sets:

- Built in Stud.io, 60 to 110 bricks (the minikits have 45 to 103), with a submodel for each moving part: `body`, `armR`, `armL`, `legR`, `legL`, `tool`, and `seat`, which is
  where the pilot goes. The pilot has to be seen.
- A new `npm run mechs -- <file>.io` here builds them, from parts of ldraw.org like all others. It is made of what exists: the minikits already read named submodels, and
  Lord Business's stilts already hang bricks from joints. New is where each part turns: a marker brick in the submodel.
- They need moves of their own: walk, use the tool, be hit, fall apart. The ones of the figures are for shorter arms.

Until then grey blocks with a pilot on top will do. The rules do not wait for them.

## Mode 2: Tabletop

Described in [game-proposals.md](game-proposals.md), with the roles and abilities of 335 characters in [game-roster.yaml](game-roster.yaml) and their rarity in
`data/rarity.yaml`. It takes what works from the first mode and goes its own way in the rest:

| | Mech Defence | Tabletop |
| --- | --- | --- |
| **Board** | 8 by 8 | 7 by 7, with an edge to be pushed off |
| **Who plays** | 3 mechs from a squad made to fit | A star and whoever you add, 7 points in the first fight and 13 in the last |
| **Where the depth comes from** | Few weapons, known by heart | Hundreds of characters that nobody planned together |
| **What you can lose** | The city's power | Your figures, for that fight |
| **How you win** | Hold out | Hold out for 5 rounds, or beat everyone |
| **Attacks** | From the weapon of the mech | From what the figure holds: blade, polearm, gun, bow, hammer |
| **Abilities** | One for each pilot | By rarity: one to four for each character |
| **Squad powers** | None | Two of a faction have one, once a round |
| **Dice** | A building may hold | None hidden: a die is thrown before you decide |
| **Between fights** | A shop, energy, pilots that learn | One figure of three, or an upgrade |
| **After losing** | One pilot goes on | Nothing is lost |

**It starts with six characters,** as the proposal says: Vader, Zane, Qui-Gon, Rex, Gonk Droid and the Joker, against Uruk-hai and Skeletons. The other 329 come a theme at a time.

Where the two disagree, the mode decides and not the core: size, how one wins, what is announced, what a run is.

## What moves from this repository

| Moves | From | How |
| --- | --- | --- |
| Figures and what they hold | `assets/figures_3d/` | Copied, only those used. All 273 Ninjago looks with a model are 70 MB, and hold 56 items |
| Item, personality, face, shot of each | `held-items`, `personalities`, `faces`, `shots` in `data/` | Exported |
| 134 poses and 48 moves | `POSES` and `MOVES` in `poses.js` | Exported as JSON: they are only numbers |
| How a pose is put on a figure, stances, grips, second faces, thrown things, falling apart | `motion`, `joints`, `poses`, `personalities`, `weapons`, `grips`, `faces`, `throws`, `stage` in `src/lib/three/` (2,156 lines, less the poses) | Rewritten |
| Shots | `shots`, `glow` | Rewritten, some Ninjago figures have a gun or a crossbow |
| Roster, rarity | `docs/game-roster.yaml`, `data/rarity.yaml` | Exported, for mode 2 |
| The names of the LDraw authors | `index.json` | Exported. The game has to show them, as the site does |

Lightsabers, thrusters, stretching, hoses, propellers and visors wait for the characters of mode 2 that have them. The site itself stays here, whole.

## What was tried

![Six figures of the collection in Godot, with their colours, prints and items](prototypes/godot/first-import.webp)

| Question | Answer |
| --- | --- |
| Does Godot open our models? | **Not by itself. It refused all 1,109** (890 figures and 219 items), since they need `KHR_mesh_quantization` |
| Can that be solved without building them again? | **Yes**, with the plugin below: all 1,109 open. Against the same files converted to plain numbers, the number of corners and the sums of their positions, directions, print places and colours agree for every one of the 13,633 surfaces |
| Do they look right? | Only once the plugin turns the vertex colours on. **Otherwise everything but the prints is white, and there is no error** |
| Are the joints there? | Yes, under the same names |

Forward+ and a Windows build were tried since, without a graphics card and without starting the build on Windows. Not tried: a whole board of figures, or any
movement.

The plugin's importer. An `EditorPlugin` registers it in `_enter_tree` with `GLTFDocument.register_gltf_document_extension`:

```gdscript
@tool
extends GLTFDocumentExtension

# Godot reads these numbers correctly, but refuses the file unless somebody says so
func _get_supported_extensions() -> PackedStringArray:
	return ["KHR_mesh_quantization"]

# or everything without a print is white
func _import_post_parse(state: GLTFState) -> Error:
	for material in state.get_materials():
		if material is BaseMaterial3D:
			material.vertex_color_use_as_albedo = true
	return OK
```

## How the game is put together

```
into-the-brick/
  addons/figures/     the import plugin
  imported/           written by the export from this repository, never by hand
    figures/ items/ mechs/
    figures.json      what each holds, its stance, faces, height; the authors
    poses.json        poses and moves
  core/               the rules both modes share: board, effects, turn order. No nodes, no scenes
  modes/defence/      its rules, enemies, run, data
  modes/tabletop/     the same for the second
  figures/            poses, stances, grips, mechs
  board/              the board in 3D, what is announced, playing back what happened
  ui/
  tests/
```

1. **The core knows nothing of the screen.** It takes a command and returns the new state and a list of what happened. The board plays that list.
2. **A battle is its start and its commands.** Taking a move back, trying a turn again, saving and replaying are then all the same thing: play it again up to there. What a
   weapon would do is shown by doing it on a copy, so the preview can never be wrong.
3. **Weapons, abilities and enemies are data,** made of a small set of pieces both modes use: damage, push, pull, turn, swap, throw, lay, burn, freeze, smoke, hold,
   shield, heal, raise. A new piece is code with a test of its own.
4. **Dice come from one place,** from the number a run started with.
5. **Figures go one way.** `npm run godot-export -- <folder>` here writes `imported/`. A wrong model is corrected here and exported again, never in the game.

## The phases

Each ends with something that can be checked. **Phase 2 is the one that decides,** so it comes before anything beautiful. 4 can go on beside 3.

| Phase | What | Done when |
| --- | --- | --- |
| **1. Ground** | The plugin, `scripts/exportGodot.js` here, tests, a Windows build: **built**. Still to do: the private repository, and the tests on every push | Six pilots stand on a floor, with their figures in colour if they have one. A test fails if a model is white |
| **2. Flat board** | Turn, announcing, pushing, power, marks for new enemies, taking back. Three grey mechs of the Toolbox, four kinds of enemy, three maps, no 3D | You played ten battles and want an eleventh. **If not, change it here and go no further** |
| **3. All of the battle** | Every rule of [the list](#the-rules-and-what-each-one-makes-you-decide), a test for each. Enemies that choose well. An automatic player, to see which maps are too hard | The list is ticked off, and a battle replays the same from its commands |
| **4. Figures and mechs** | The poses rewritten, walking (hops, like a toy that is moved), being pushed, falling apart. `npm run mechs`, and the first three | The joints are where they are on the site, compared by numbers in every stance and move. The three mechs walk and use their tools |
| **5. The board in 3D** | Camera, light, dangers of the map, and above all what is announced: arrows, order, damage, results before confirming | Somebody who does not know the game says what will happen next, from the picture alone |
| **6. A run** | Regions, goals, shop, energy, pilots, the end, saving, sound | A run can be won, lost, and closed and gone on with |
| **7. More of it** | Three more squads, the other enemies and regions, the tasks that open squads, difficulty | **Mech Defence is finished** |
| **8. Tabletop** | Its rules on the core, first with six characters on the flat board, then the run, then a theme at a time | As in phase 2: only go on if it is fun with six |

## What can go wrong

| Risk | What to do |
| --- | --- |
| **The turns are no good puzzles.** Too easy, or with no way out | Phase 2, and the automatic player: it looks for a way through each turn, and counts how many there are. A few is right |
| **The board cannot be read** with detailed figures on it. Prints and hair hide arrows | Plain ground, one colour for danger, a key that hides the figures. Clear before beautiful |
| **The mechs take long** | Grey blocks until phase 4. Three are enough for all but phase 7 |
| **Two games at once** | Nothing of Tabletop before phase 7 is done, but for keeping the core free of either |
| **White figures without an error** | The test in phase 1 |
| **`on:` in YAML.** Many readers take it for *true* | Export with the `yaml` package of this project, not with Python |
| **JSON has only decimals in Godot** | Turn them into whole numbers when they are read |
| **A new Godot reads the models itself, or differently** | One version for the project. Before changing it, run the tests |
| **Large pushes** [fail here](deployment.md#pushing-is-the-awkward-part) | Export only the figures in use, a few in a commit |
| **It is ever shown to others.** The ninja and their names are LEGO's, the prints are from BrickLink's photos, and the title is close to the other game's | Private, it is for you. Names and looks are data, so pilots and enemies can be replaced. Before publishing: figures and a title of our own |

## Still to decide

1. **Who builds the mechs in Stud.io?** You, or I write the first lists of parts and you correct them. Needed in phase 4.
2. **Is a pilot lost for good** when the mech falls, as the list has it? The proposal says *no losing a figure for good*. I would keep it here, within the run only: whoever is lost can be
   chosen again in the next.
3. **The dice of the buildings,** for the same reason. I would keep them, since the chance is shown. They are one line to switch off.
4. **Is the list of rules complete?** I wrote it from what I know of *Into the Breach*, not from playing it beside the list. Play a run or two with it at hand
   before phase 3, and add what is missing.
