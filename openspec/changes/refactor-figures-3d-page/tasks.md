# Tasks

The two left open need three.js running: the rest was checked in Chrome with the 3D drawing replaced by a stand-in.

## 1. Split the page, with nothing new

- [x] 1.1 Create `src/pages/editor/figures3d/` and move the page there, with the route in `App.jsx`
- [x] 1.2 Move everything that touches the stage or its actor to `useReviewStage.js`
- [x] 1.3 Move the list, the hands, the animations and the corrections to their own components
- [ ] 1.4 Check by hand, with the real 3D: open a figure, turn it, play a move, fall, build, change an item, mark it, show its textures

## 2. Find a figure

- [x] 2.1 Write `reviewFigures.js`: search text, filters with counts, sorting, and the figures that share a part
- [x] 2.2 Test it with `node --test`: "kai" finds every Kai, `njo0492` finds one figure, `41879pb014` finds six, "katana" finds who holds one
- [x] 2.3 Add `useReview.js`: which figure is open and the view, read from the address and written to it
- [x] 2.4 Build `FigureList.jsx`: search, filters, theme, sorting, and rows with thumbnail, label, item and state
- [x] 2.5 Keep the open row in view, follow a new link while open, and say so when an ID is unknown
- [x] 2.6 Add previous, next and the keys, ignored while typing
- [x] 2.7 Check: `?id=sw1486` shows its row, and Back returns to the figure before

## 3. Draw the item icons

- [x] 3.1 Write `scripts/itemIcons.py`
- [x] 3.2 Run it at the end of `npm run held-items`, for the items just built, and add `-- --icons` to only draw
- [x] 3.3 Remove the icon of an item that no longer exists
- [x] 3.4 Check: two runs give identical files, and every item in `items/index.json` has an icon
- [x] 3.5 Commit the icons, and describe them in `docs/figures-3d.md`

## 4. Choose by picture

- [x] 4.1 Build `ItemPicker.jsx`: a grid of icons, tabs for each use, search, most used first
- [x] 4.2 Tell apart the items that share a name, and test that no two labels are equal
- [x] 4.3 Show the recent items, kept in the browser, and how many figures hold each
- [x] 4.4 Add swap hands and undo, and send the saves one after another
- [x] 4.5 Move "Holds" from the marks to the picker, as what to write when an item is not in the list
- [x] 4.6 Check with the keyboard alone, and with a save that the server refuses

## 5. See it all at once

- [x] 5.1 Lay the page out in three columns with a fixed height, and stack them below 1100 px
- [x] 5.2 Add the `zoom` option to `stage.js`, off by default, and the buttons
- [x] 5.3 Add "Like picture", straight on with the figure standing, and the picture opened large
- [x] 5.4 Put the moves that fit what it holds under the figure
- [x] 5.5 In Animate, put the poses that are only steps of a move behind "Every pose"
- [x] 5.6 Check at 1440 × 900 and 1280 × 720 that the figure stays in view in all three tabs, and at 390 px that nothing scrolls sideways
- [ ] 5.7 Check that the wheel still scrolls the page over the figure in the collection

## 6. Correct it and keep count

- [x] 6.1 Add `GET` and `POST /__dev/figure-checks`, with `scripts/figure-checks.json`
- [x] 6.2 Add "Looks right, next", the "To check" filter and the count
- [x] 6.3 List each faulty part with the other figures that have it, leading to that search
- [x] 6.4 Add the "Weak print" filter and sort, after looking at the ten lowest scores to settle the limit
- [x] 6.5 Add `POST /__dev/figure` and a rebuild button that shows progress and the error if it fails
- [x] 6.6 Check: rebuild a checked figure whose model changes, and it returns to "To check"
- [x] 6.7 Update `docs/figures-3d.md`, `CLAUDE.md` and the `minifigures` skill
