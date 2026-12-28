# Design: Minikits

## What the game does

Nobody has measured this on your video yet, as was done for the unlock. The numbers come from
[opensagadev/saga](https://github.com/opensagadev/saga) (commit `7667f67`), a project that rebuilds the source of *The Complete Saga* from its mobile version. It is under the GPL, so
**only times and behaviour were taken from it, no code**. It is unfinished, and what it cannot tell is how things look: task 1.1 compares it with the video.

### At the end of a level

The screen has *MINIKIT* above, the count (`6/10`) at the lower left, and the model in the middle, which never stops turning.

| Seconds | Picture | Sound in the game |
| --- | --- | --- |
| 0 – 1 | The model comes down into the middle with the groups found before. Title and count fade in | |
| +0.25 | A new group grows from nothing, **beside its place** | |
| +0.25 | It waits there | |
| +0.05 | It still waits | `Jp_Ana_Jump` |
| +0.25 | It slides in, slowly at first and fastest at the end | |
| +0.1 | **The whole model gives way** in the direction it was hit, 14% as far as the group came, and springs back. Halfway, the count goes up and swells by a quarter | `MK-Panel` |
| | *The same 0.9 s for each new group* | |
| 1 | If it is not finished: it shrinks into the lower left corner | `TrueJedi_NOT` |
| 1 | If it is finished: it is held, then **bursts**: each of the ten groups flies off its own way, with five studs from each | `Explode1` |
| then | A gold brick for it | `TrueJedi_100pc` |

It turns once every 2 seconds, seen from 30° above, nodding 15° (every 1.87 s) and rocking 15° (every 2.24 s). Each group has one of six
directions to come from. The groups are always put on in the same order: with four canisters you have the first four, whichever you found.

### In the gallery outside the Cantina

- A row of kits floating over their stands, the chosen one in the middle and two on each side. They bob and rock by 5°, each at its own pace. The floor reflects them.
- Left and right move the row, in one second, and it goes round.
- A kit shows the groups found so far. One without any is an empty stand.
- Under it: the model's name with its level in brackets if it is finished, otherwise only the canister, the count and the level. The canister turns once in 4 seconds.
- **While a button is held, a finished kit comes apart** to its first group, one every 0.15 s with a click (`LegoForm`), and goes together again when it is let go.

## What was checked

The prototype plays all of this in three.js with models the site has.

| Question | Found |
| --- | --- |
| Can a build be split in ten by a script? | Yes, all seven tried: the groups have 3 or 4 bricks on the Dalek (35), and 1 on the PK Droid, which has exactly ten. |
| Does it look right? | Good enough to start with, from the floor up. It splits by height, so it knows nothing of a wheel or a door: a car deserves groups made by hand. |
| How long is it? | 2.9 s for a pack's canister, 11 s for a whole kit, and about 3 s more for the burst. |
| Does losing the sticker cost anything? | Yes: it was a sixth character in every pack. See below. |

200 collections were simulated for each, always opening the booster whose roster is the least complete:

| Pack | Half the roster | 90% | All 437 |
| --- | --- | --- | --- |
| Today: 5 cards and a sticker | 52 packs | 179 | 387 |
| 5 cards | 63 | 217 | 467 |
| **6 cards** | **52** | **178** | **382** |

## Decisions

### Ten groups, as submodels in Stud.io

Lord Business's stilts are submodels already, so the way is known. A minikit's file has ten, named by their number and the side they come from:

```
1 below    2 above    3 left    4 right    5 front    6 back   ...   10 above
```

*Left* and *right* are as you look at its front. What is inside a submodel may have submodels of its own. The script refuses a file, and says why, when:

- a number is missing or there twice, or a side is not one of the six;
- a brick is in none of the ten;
- it has fewer than ten bricks, or a minifigure's torso or head in it.

A file in which no submodel starts with a number is split by the script, as `prototype/groups.js` does, and it prints how many bricks each group got. That is for
trying a model; to correct it, name the groups and run it again.

*Not chosen:* the steps of the building instructions. They are made for reading, and a car has far more than ten.

### The file

```yaml
# data/minikits.yaml
- id: delorean
  name: DeLorean Time Machine
  theme: miscellaneous
  figures: [idea001, btf001, dim015, btf002] # whose it is
```

- A vehicle has no BrickLink minifigure number, so it has an ID of its own. It also answers the question in `docs/open-items.md` whether a mech
  replaces its pilot's model or gets a card: it is a minikit that names its pilot.
- `npm run minikits -- "C:/.../delorean.io"` keeps the list of parts in `scripts/minikit-builds/` and writes `<id>.glb`, `<id>.webp` and `index.json` to
  `assets/figures_3d/minikits/`, beside `items/`. A build compresses them there without changes, and `npm run dev` needs that folder in its pattern in `vite.config.js`.
- In the model each group is one node, `group-1` to `group-10`, with its bricks joined by material, and `index.json` has the side each comes from.
- As with all models, the shapes come from ldraw.org, never from Stud.io. Their authors go into *About the 3D figures*.
- `collection.js` takes every file in `data/` for a theme unless it is excluded by name, so `minikits.yaml` has to be.

### Progress

```js
// localStorage "minikits"
{ counts: { delorean: 4 }, building: "delorean" }
```

- Only a count, because the order of the groups is fixed. Changing a model does not lose anything.
- `addPiece()` in `minikitStore.js` is the only thing that adds one. The packs call it now, and the battles can later.
- It is saved when the pack is opened, before anything is shown, as the cards are. Until its show has played, the gallery still says the old count.
- When a kit is finished, the next unfinished one of its theme is chosen, then the next in the file. When all are, packs have no canister.
- *Start over* in the pack settings clears the minikits too, and says so.

### In a pack

The game has two moments, and a pack has room for both: you find the canister in the level, and the model is put together at the end.

1. The cards, worst to best. The wrapper waits under them.
2. **Then the wrapper throws out the canister**, in the look of the pack's theme: large, turning, with the count under it. At first it came
   before the cards. A pack with a Legendary or Gold card throws out the pieces of that figure instead, and has no canister.
3. The unlock show, as today, and **then the minikit show**: 2.9 s, or about 6 with the burst. The buttons for the next pack come after it, with *See the minikit*.

The best card keeps its place at the end of the cards. A press skips the show to its end, and *Reveal all* goes straight to the unlock.
A pack of any size has at most one canister. *Lucky* keeps its 10 cards; the presets that follow *Normal* get 6.

**The tenth pack does not build the whole model**, only its last group, and then it bursts. That is what the game does. The whole build is in the gallery, one press away.

### Stickers

`rollPack` no longer makes any, and the switch in the settings goes. The *sticker* tier itself stays in `tiers.js`, since saved albums have cards of it. Its filter in the album is shown only to
who has some, and the card editor goes on showing the layout. The bench in `docs/prototypes/unlock/` asks for a pack with a sticker and has to ask for one card more instead.

### The show

`timing.js` of the prototype moved to `src/lib/minikitShow.js`, which the prototype now uses too: plain functions from a time to where each group is, so `npm test` covers them. A component draws them, the same one in a pack and in the gallery.
`buildUp` in `build.js`, which drops the pieces of a Legendary on the floor, stays as it is: that is how the games build something found in a level, not a minikit.

### The page

- `#/minikits`, after Album. `ThemeTabs` shows only the themes that have a minikit, each with how many are finished.
- The row has the kits of the chosen theme. It is five wide, and three on a phone. With fewer kits than places it does not go round, so that none is there twice.
- Under it, *Watch it being built*, *Hold to take it apart* and *Build this one*, and whose it is.
- Below, a tile for each by theme: the icon of a finished one, the count of one begun, and "?" for the rest. A tile brings its kit to the middle.
- The header counts gold bricks, one for each finished kit.
- Only the models on the row are loaded. The arrow keys move it, and holding Space on the button takes a kit apart.
- *Watch* plays from the first group to the last you have. If it is finished it ends with the burst, and the kit is back on its stand after.
- **With less motion** nothing floats or turns, *Watch* puts one group after another in its place, and nothing bursts. **Without 3D** there are the tiles and the counts.
- The page and the canisters appear once `data/minikits.yaml` has a kit in it.

### Sounds

The site makes its own in `unlockSound.js`, and the game's stay on the owner's computer, as in the unlock.

| Moment | Ours |
| --- | --- |
| A group starts to slide | new: a short spring |
| It lands, and each click while a kit comes apart | `land`, which was made for this |
| Not finished yet | new: a low, dull note |
| The burst | new: a pop, with falling studs |
| Gold brick | `fanfare` |
| The row moves | `slide` |

Under `npm run dev` the game's own play instead. Their files have the names in the first table, except `Explode1`, which is not in the
packs: `EP3_1_EXPLOSIONM` and `COINSLAND` stand in for it. The canister shimmers when it comes out of a pack, and a finished kit in the
middle of the row runs its engine; the published site has no sound for either. They were matched by name and not yet by ear.

## Risks

- **It may not feel like the game.** The times are known, but not how far a group starts from its place on the screen, how bright it all is, or what the canister looks like. Group 1 comes first for that reason.
- **It adds up.** Every pack gets 3 s longer. If that is too much by the tenth, the canister's own show can go.
- **Few kits.** With only the DeLorean, ten packs finish everything there is. That is fine for finding out if it is fun, and the next ones are only models.
- **Large models.** A detailed car can have several hundred bricks. 30 to 70 is enough at this size, and the script warns above 150.
- **Large pushes fail.** One commit for each kit.

## Open questions

1. ~~What does the canister look like?~~ One for each theme, built in Stud.io: Marvel, Batman, Star Wars and a ship in a bottle.
2. Which kits come after the DeLorean? Suggested: Ecto-1 (you have 71228), Samurai Mech (9448) and X-wing (9493), so that three more themes have one.
