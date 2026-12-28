# Proposal: Add minikits

## Why

Some characters are known for what they drive: the DeLorean, the Ecto-1, the Samurai Mech. In the LEGO games those are the minikits: ten canisters in a
level, each a piece of a small model that is put together at the end and shown in a gallery. The site already builds figures out of bricks and has packs to
hide canisters in.

![The gallery, with models the site already has as stand-ins](mockup.jpg)

The pictures are of a working prototype, with droids and Unikitties in the place of vehicles. [On a phone](mockup-phone.jpg) the row shows one kit and the
edges of the next. To try it, run `npm run dev` and open
<http://localhost:5173/Test_cards/openspec/changes/add-minikits/prototype/index.html>.

## What Changes

- **Minikits**: small models built from bricks in Stud.io, each in **exactly ten groups of pieces**. One canister is one group.
- **Every pack without a figure to build holds a canister** of the minikit you are building, so about 13 packs finish one. You choose which one that is.
- **The sticker goes, and a pack has 6 cards instead of 5.** Stickers already pulled stay in the album, and who they unlocked stays unlocked.
- **The build is that of *LEGO Star Wars: The Complete Saga***, to its timings: the model comes down turning, the new group appears beside it, slides in and
  knocks it, and the count goes up. The tenth makes it burst into studs.
- **A new page**, *Minikits*, under Packs: all of them by theme, on a row of stands like the one outside the Cantina.
- **Watch it being built**, from the first group to the last, for any minikit you have pieces of. A finished one also comes apart while a button is held, as in the game.

![A new group on a kit with six, and a finished kit bursting](show.jpg)

## Capabilities

### New Capabilities

- `minikits`: what a minikit is, its ten groups, and how far you are with each
- `minikit-show`: how a group is put on, and the end of a finished one
- `minikit-gallery`: the page with all of them, and seeing one being built
- `pack-contents`: the canister and the six cards of a pack

### Modified Capabilities

None. The packs have no spec yet, so what changes in them is under `pack-contents`.

## Impact

- **Your part**: the models, in Stud.io. One is enough to start with, and the plan takes the DeLorean.
- **Code**: a new `src/pages/minikits/` and `src/lib/minikitStore.js`; `packs.js`, `packStore.js`, `PackOpening.jsx`, `Settings.jsx` and `AlbumPage.jsx` for the packs.
- **Scripts**: `npm run minikits -- <file.io>`, using what builds the figures made of bricks.
- **Files**: `data/minikits.yaml`, and a model and an icon each in `assets/figures_3d/minikits/`. The brick-built figures of today are 30 to 200 KB each.
- **Visitors**: three.js is loaded on this page, and in a pack only when its show starts.
- **Dependencies**: none added.

## Out of scope

- **Canisters from battles.** They are meant to move there later. Progress is kept apart from the packs for that reason, so that only who hands out a canister changes.
- Vehicles in a fight, driven, or standing behind their character in the figure's details.
- Companions, such as the Goatherd's goat.
- Studs as money. Those of a finished kit are only for show.
- Trading a repeated card for a canister.
