# Tasks

What is open needs the owner: the game's video and sounds.

Corrected when this was merged: the builder read bricks as they were before heads with two faces, *Build this one* seemed to do nothing while a pack was
open, the kit that left the row was gone at once, an unfinished one covered its count on a phone, and no canvas gave its graphics back.

## 1. Make it feel like the game

- [ ] 1.1 Find a level's end and the gallery in the video, and compare them with the prototype: how far a group starts from its place, how far the model gives way, sizes, light, what the canister looks like
- [ ] 1.2 Correct `src/lib/minikitShow.js`, and the table in `design.md` where the video says something else
- [ ] 1.3 Check by ear the game's files for the effects in that table. They are in `docs/prototypes/unlock/game-audio/`, which git ignores, matched by name
- [ ] 1.4 Check: the owner has watched both side by side and is happy with it

## 2. Build a minikit from a file

- [x] 2.1 Read the ten submodels and their sides in `scripts/lib/studio.js`, with the reasons to refuse a file
- [x] 2.2 Split a file without groups, from `prototype/groups.js`, and print the size of each group
- [x] 2.3 Add `npm run minikits`: the model with ten nodes, `index.json` with their sides, and the icon
- [x] 2.4 Add `minikits/` to the pattern in `vite.config.js`
- [x] 2.5 Test the rules: nine groups, a number twice, a wrong side, a forgotten brick, nine bricks, no groups
- [x] 2.6 Check with the Dalek's file, without committing the result: ten nodes, all its bricks, and the models of the figures did not change

## 3. The first kit

- [x] 3.1 *Owner:* build the DeLorean in Stud.io, 30 to 70 bricks, with submodels `1 below` to `10 above`
- [x] 3.2 Add `data/minikits.yaml`, with every field explained at the top, and leave it out of the themes in `collection.js`
- [ ] 3.3 Build the DeLorean and commit it
- [x] 3.4 Test that each kit in the file has a theme, a model, ten groups and figures that exist
- [x] 3.5 Check: the site is as before

## 4. The show and the progress

- [x] 4.1 Write `src/lib/minikitStore.js`: counts, the one being built, `addPiece()`, and the next one after a finished one
- [x] 4.2 Move the prototype's `timing.js` to `src/lib/minikitShow.js`, and test it: 6 and 1 more, 0 and 10, the moment the count goes up, the end
- [x] 4.3 Write the component that draws it, with the burst, the gold brick, skipping, less motion and no 3D
- [x] 4.4 Add the new sounds to `unlockSound.js`
- [x] 4.5 Check a first, a fifth and a tenth canister, a whole kit, and skipping. Done in the app itself with stand-ins, instead of on a bench page

## 5. The gallery

- [x] 5.1 Add the `minikits` route under Packs, loaded only when opened, and hidden while there are no kits
- [x] 5.2 Build the row: stands, floating, moving by one, only the models in sight, fewer kits than places
- [x] 5.3 Build the tabs, the tiles, whose it is, *Build this one* and the count of gold bricks
- [x] 5.4 Add *Watch it being built* and *Hold to take it apart*
- [x] 5.5 Add the authors of the kits to `FigureCredits`, and show it there
- [x] 5.6 Check at 1440, 1100 and 390 px, with the keyboard alone, with less motion, and without 3D

## 6. In the packs

- [x] 6.1 Six cards and no sticker: `packs.js`, the settings, the text on the pack, the bench in `docs/prototypes/unlock/`
- [x] 6.2 Show the sticker filter in the album only to who has some
- [x] 6.3 Save the canister in `openPack`, and keep it out of the gallery until its show has played
- [x] 6.4 Throw the canister out after the last card, in the look of the pack, unless there was a figure to build; and play the show after the unlock
- [x] 6.5 Clear the minikits with *Start over*
- [x] 6.6 Test 1,000 packs: six cards, no sticker, and a kit finished every ten
- [x] 6.7 Check: an album saved before with stickers in it, a tab closed halfway, *Reveal all*, a pack of 100, and every kit finished

## 7. Write it down

- [x] 7.1 Update `docs/ui-design.md`, `docs/figures-3d.md`, `docs/data-model.md`, `README.md`, `CLAUDE.md` and the `minifigures` skill
- [x] 7.2 In `docs/open-items.md`: the question about mechs and their pilots, the mega builds that become minikits, and canisters from battles as the next step
- [x] 7.3 Run `npm run build`, and check that the Packs page does not load three.js before a show, and that the prototype is not in it
