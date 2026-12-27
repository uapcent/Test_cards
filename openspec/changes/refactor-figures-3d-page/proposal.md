# Proposal: Refactor the 3D figures page

## Why

`#/figures-3d` began as a viewer and is now where 518 figures are reviewed, equipped and corrected.
Finding a figure, choosing an item and seeing what is left to do are all slow, because the page grew
one row of buttons at a time.

![The page as proposed](mockup.jpg)

The mockup uses real thumbnails, items and counts. Its 3D figure was drawn offline from the real model.

### What is missing today

**Finding a figure**

- There is no search. The list is 518 rows, 20,718 px long, in a box 60% of the window high.
- 175 rows share their name with another (nine say "Batman"), and a row shows only the name and ID.
- A link such as `?id=sw1486` opens the figure but leaves its row 19,360 px out of sight.
- A second link followed while the page is open is ignored. An unknown ID opens the first figure without saying so.
- The arrow keys do nothing, there is no previous or next, and Back leaves the page.

**Choosing what it holds**

- The picker lists 200 items as text. 42 of them share a name with another: four "Katana", four "Bow".
- It opens 847 px down, so on a 900 px window almost all of it is below the fold.
- Each click saves at once, with no undo. There is no way to swap hands or reuse a recent item.
- The 20 most used items fill 207 of the 512 occupied hands, but the list is alphabetical.
- 88 figures with a model have nothing in their hands, and nothing lists them.
- Two pairs of items are the same model twice: `crossbow` and `crossbow-shooter-black-with-reddish-brown-trigger`,
  and `studded-blaster` and `shoulder-cannon-black-with-red-tip`.

**Looking at it**

- There is no zoom, so a print cannot be inspected closely.
- "Front" looks from an angle while the picture is straight on, so the two never line up.
- 71 of the 91 buttons are idles, poses and moves. 24 of the poses are only steps inside a move, such as `swungBack`.

**Correcting it**

- The marks start 1,187 px down, so marking a fault means scrolling the figure away.
- Nothing records that a figure was checked and is fine, so there is no way to stop and carry on later.
- 25 faulty parts are in more than one figure (`41879pb014` is in six), and the page does not say so.
- The index has a match score for 967 prints taken from photos. 35 figures have one below 0.9, and the page never shows it.
- Rebuilding one figure means going to the terminal and reloading, though the dev server can already build one.

## What Changes

- **Find**: search by name, label, ID, theme, held item or part. Filters with counts, a theme choice, sorting,
  thumbnails, keyboard control, and an address that keeps the view.
- **Equip**: an icon for every item, kinds of weapon as icon tabs, recent and most used items first, swap hands, undo.
- **Look**: figure, picture and tools on one screen, zoom, and a view that matches the picture.
- **Animate**: the moves that fit what it holds come first. The rest are one click away.
- **Fix**: marks beside the figure, faulty parts that lead to the other figures with them, and a rebuild button.
- **Progress**: "Looks right" per figure, which lapses when its model is built again.
- **Icons**: `npm run held-items` also draws a small picture of each item.
- **Code**: the 334-line page file becomes a folder of parts with one job each.

## Capabilities

### New Capabilities

- `figure-review-list`: finding, filtering and moving between the figures under review
- `figure-review-viewer`: seeing a figure from any side, beside its picture, and trying its moves
- `held-item-picker`: choosing what a figure holds, by picture
- `figure-review-progress`: what was checked, what is wrong, and building a figure again

### Modified Capabilities

None. The project has no specs yet.

## Impact

- **Code**: `src/pages/editor/Figures3dPage.jsx`, `HeldItems.jsx`, `figures3d.css`, `FigureMarks.jsx`,
  `src/lib/three/stage.js` (an optional zoom), `vite.config.js` (two endpoints).
- **Scripts**: a new `scripts/itemIcons.py`, run by `scripts/fetchFigures3d.js --items`.
- **Files**: 200 icons in `assets/figures_3d/items/`, about 186 KB in all, and `scripts/figure-checks.json`.
- **Visitors**: nothing changes. The page exists only in `npm run dev`, and the site does not request the icons.
- **Dependencies**: none added.

## Out of scope

- Editing `scripts/figures3d.yaml` from the page.
- Laying the picture over the model. The matching view comes first; see the open questions in `design.md`.
- A layout made for phones. The page must not break on one, and that is all.
- Building new items from the page.
