# Moving the battle to Godot: plan

The battle becomes a game of its own, in its own repository, made with Godot. This site stays as it is and goes on making the
figures; the game takes copies of them. Nothing here is built yet, but the risky parts were [tried](#what-was-tried) on 31 December 2026.

What moves is **the battle that exists**, at `#/battle` ([battle-design.md](battle-design.md)): Sensei Wu's ninja against the Skulkin, two
fights and a reward. [Tabletop](game-proposals.md) is not in this plan, because it is a new game and not a migration. Phases 1, 3 and
most of 6 serve it just as well; see [the first decision](#to-decide).

## In short

| | |
| --- | --- |
| **Engine** | Godot 4.7.2, the version tried. Fix the version for the whole project |
| **Language** | GDScript. The rules are 515 lines, and I found no stable release where C# can be exported to the web |
| **Renderer** | Compatibility, the only one that runs in a browser. It also runs on a computer and a phone |
| **Models** | Used as they are, with a small import plugin |
| **Rules** | Rewritten by hand, and proved the same by replaying fights recorded here |
| **Poses and moves** | Exported as data. Only the code that puts them on a figure is rewritten |
| **Interface** | Made anew with Godot's own controls. No HTML or CSS moves |

## What moves and what stays

| Moves | From | How |
| --- | --- | --- |
| Rules | `src/lib/battleEngine.js` (515 lines), `src/lib/battleCards.js` | Rewritten |
| Cards, decks, fights | `data/battle.yaml` | Exported as JSON |
| 37 looks and the 21 items they hold | `assets/figures_3d/` | Copied, 12 MB |
| Which item, personality and face each has | `held-items.yaml`, `personalities.yaml`, `faces.yaml` | Exported, only for those figures |
| 134 poses and 48 moves | `POSES` and `MOVES` in `poses.js` | Exported as JSON |
| How a pose is put on a figure, stances, grips, second faces, thrown things, falling apart | `motion`, `joints`, `poses`, `personalities`, `weapons`, `grips`, `faces`, `throws`, `stage` in `src/lib/three/` (2,156 lines, less the poses) | Rewritten, only what these figures use |
| The run: starter pack, fights, reward | `BattlePage.jsx` | Rewritten |
| The balance simulator | `scripts/battleSim.js` | Rewritten |
| The names of the LDraw authors | `index.json` | Exported. The game has to show them, as the site does |

**Stays here:** the collection, sets, packs, album, rarity, minikits, Versus, the creator, every page under `npm run dev`, and all that builds the
models.

**Left out until a figure needs it** (1,454 lines): lightsabers, guns, thrusters, stretching, hoses, propellers and visors. No figure of the
two decks has any.

**Dropped:** the flat board, which is there for browsers without 3D, and `pace.js`, which saves drawing on a web page.

## What was tried

![Six figures of the battle in Godot, with their colours, prints and items](prototypes/godot/first-import.webp)

| Question | Answer |
| --- | --- |
| Does Godot open our models? | **Not by itself. It refused all 1,109** (890 figures and 219 items), since they need `KHR_mesh_quantization` |
| Can that be solved without building them again? | **Yes**, with the plugin below: all 1,109 open. Against the same files converted to plain numbers, the number of corners and the sums of their positions, directions, print places and colours agree for every one of the 13,633 surfaces |
| Do they look right? | Only once the plugin turns the vertex colours on. **Otherwise everything but the prints is white, and there is no error** |
| Are the joints there? | Yes, under the same names |
| Can the rules be compared exactly? | Yes. With the dice fixed, 100 of 100 fights repeat to the letter |
| Does it run in a browser? | Yes, in Chromium: the 58 models of the battle, without threads, so GitHub Pages needs no special setup |
| How large is that? | **31 MB** compressed: 10 MB of engine and 21 MB of models. That is without interface or sound |

Not tried: a real graphics card, a phone, Safari, how fast a whole board is, or any movement.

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
battle/
  addons/figures/     the import plugin
  imported/           written by the export from this repository, never by hand
    figures/ items/   the models
    figures.json      what each holds, its stance, faces, height; the authors
    poses.json        poses and moves
  data/battle.json    cards, decks and fights
  rules/              battle.gd, cards.gd: no nodes, no scenes
  figures/            figure.gd, pose.gd, stances.gd, grips.gd
  board/              the 3D board, the labels over it, playing back a turn
  ui/                 hand, card, inspector, run screens, theme
  tests/              the recorded fights and poses, and what replays them
```

Three rules hold it together:

1. **The rules know nothing of the screen.** As now, a move returns a list of `frames` and the board plays them. That is what makes the
   simulator, the tests and a second game possible.
2. **Figures go one way.** A new `npm run godot-export -- <folder>` here writes `imported/`. A wrong model is corrected here and exported again, never
   in the game.
3. **The cards have one owner.** `battle.yaml` is exported until phase 5 is done. From then on `data/battle.json` in the game is the
   only one, and the copy here is frozen or goes with the page.

## The phases

Each ends with something that can be checked. 2 and 3 do not depend on each other.

### 1. The export and an empty project

- A repository with Godot fixed at one version, the plugin, and Git LFS or not ([to decide](#to-decide)).
- `scripts/exportGodot.js` here: figures, items, their data, poses, cards, authors. It unpacks the models that are `.glb.gz`.
- Run the tests and a web export on every push.

**Done when** a scene shows all 37 looks in colour in the browser, from a clean checkout. A test fails if a model has no colours, because
nothing else would say so.

### 2. The rules

- **Record first.** The engine here takes its dice from outside instead of `Math.random`, used in two places. A script plays some 500 fights with both
  automatic players and saves the dice, the moves and every frame.
- Rewrite `battleEngine.js` with the same functions: `create_battle`, `valid_targets`, `play_card`, `wait_turn`.
- Rewrite the simulator.

**Done when** every recorded fight replays the same, frame by frame, and the simulator agrees with today's: the random player wins about 85%
against the patrol and 19% against Garmadon, the lookahead player 100% of both.

Every effect that a card uses has to occur in the recordings, so count them. Rewards are only in the deck in the second fight, so the recorded decks need them.

### 3. The figures move

- `pose.gd`: the springs and lags of `motion.js`, the limits of `joints.js`, and `applyPose`.
- What they hold and where, with the clips of the skeletons and the four arms of Samukai.
- The stances these figures use: with a blade, a heavy weapon, a polearm or something to throw, and calm, brave, wise, sinister and rickety.
- The second face, thrown shuriken, falling apart.

**Done when** the joints are where they are here. Record the place of each joint for every look, in every stance and move it has, at some ten moments, and
compare. Then look at them side by side, since the numbers do not show light or colour.

Poses are worked out for each figure while it moves, because necks and feet differ. So they do not become Godot animations: that
would be a set for each figure, and none would react to what it holds.

### 4. The board

- The twelve places, camera, light and shadow. three.js has another tone mapping, so the colours are matched by eye.
- Names, health, counters, statuses and numbers over the figures.
- Playing the frames back: who moves, where the blow lands, who falls.
- The hand, the cards with their cutouts, choosing a place, the inspector and the log.

**Done when** the first fight can be played to its end with a mouse, and with a finger.

### 5. The run

- Opening the starter pack, the reward, the second fight, winning and losing.
- Sound. The site makes its sounds in code, so there are no files to copy. Render the few that the battle uses to files once, or choose CC0 ones. The
  recordings of the LEGO games stay out, as here.
- The page with the authors, and settings: volume, less motion.

**Done when** a whole run works and nothing of `#/battle` is missed. **This is the end of the migration.** `#/battle` then becomes a link to the
game, or stays as it is.

### 6. What Godot is for

What was planned anyway and is easier there, each on its own: saving a run, the icons in place of emoji, blows with particles and a camera that
reacts, more decks (the droid army needs guns and lightsabers), or Tabletop.

## What can go wrong

| Risk | What to do |
| --- | --- |
| **White figures without an error** | The test in phase 1 |
| **`on:` in `battle.yaml`.** Many YAML readers take it for *true*, and every effect loses its trigger | Export with the `yaml` package of this project, not with Python |
| **JSON has only decimals in Godot,** and `1` can become `1.0` in a text or a key | Turn them into whole numbers when the cards are read |
| **Copies.** `structuredClone` is deep, a Godot dictionary is shared | `duplicate(true)`. The recorded fights find what was forgotten |
| **The web version grows** with each figure: 21 MB for 58 models | Smaller pictures first, then a download for each deck. No concern for a version that is installed |
| **Slow on a phone** | Try it at the end of phase 3 with twelve figures, not after phase 5 |
| **A new Godot reads the models itself, or differently** | One version for the project. Before changing it, run the tests |
| **The prints are from BrickLink's photos and the names are LEGO's.** A game attracts more attention than a personal checklist | A private repository to begin with, and decide before publishing |

## To decide

1. **This battle, or Tabletop at once?** [game-proposals.md](game-proposals.md) says that Tabletop is the one to build. I would move this battle first: it has a known right
   answer, so what goes wrong is Godot and not the design. The price is phases 2 and 5, which Tabletop would mostly not use. If you are sure of Tabletop, do 1
   and 3, then its flat test board in place of 2.
2. **Browser, computer or phone?** The plan keeps all three open. If it never has to be in a browser, the better renderer is possible and the size stops
   mattering. Decide before phase 4, since the light is set up for one renderer.
3. **Copies of the models in git?** 12 MB is fine as it is, but all of them are over 185 MB, and large pushes [fail here](deployment.md#pushing-is-the-awkward-part). I would start with only
   those of the decks, without LFS.
4. **What it is called,** and whether the repository is private.
