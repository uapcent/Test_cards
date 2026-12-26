# Design: Refactor the 3D figures page

## Context

`Figures3dPage.jsx` holds the data, the list and a `Viewer` with 8 states and 8 refs. The viewer drives
the stage by hand: poses, moves, building, falling and saving what the figure holds all share those refs.
Every new tool so far has added another row of buttons and another ref.

What exists already and should be reused:

- `HeldItems.jsx` searches items by name and groups them by use.
- `POST /__dev/held-items` changes one line of `data/held-items.yaml` and keeps its comments.
- `useFigureMarks` shares the marks between this page and the figure details.
- `buildFigures(id)` in `vite.config.js` builds one figure. Only the texture tools call it.
- `attacksOf`, `guardOf` and `cheerOf` in `weapons.js` say which moves fit what is held.

## Goals / Non-Goals

**Goals**

- Any figure opens in a few keystrokes, and any item is recognised by sight.
- Figure, picture and the tool in use are visible together on a 1440 × 900 window.
- A review can be stopped and picked up another day.
- Search and filters can be tested without a browser.

**Non-Goals**

- Changing how figures look or move on the public site.
- A new way of storing what figures hold.

## Decisions

### Three columns, one screen

The list is on the left, the figure in the middle, and the tools on the right in three tabs: Equip, Animate, Fix.
The page has a fixed height, and only the list and the tools scroll. The picture sits in a corner of the stage and
opens large on a click.

*Instead of* one long page with a sticky figure: the tools would still be 91 buttons in a row, and the figure
would take the room they need.

Below 1100 px the columns stack, with the list in a short box that scrolls.

### The files

```
src/pages/editor/figures3d/
  Figures3dPage.jsx     the layout, and nothing else
  useReview.js          the figures, the filters, which one is open, the address
  reviewFigures.js      plain functions: search text, filters, sorting, shared parts
  FigureList.jsx        search, filters, rows
  FigureStage.jsx       canvas, views, zoom, picture, its moves
  useReviewStage.js     the only file that touches the stage and its actor
  EquipPanel.jsx        two hands, swap, idle
  ItemPicker.jsx        search, kinds, recent, grid
  AnimatePanel.jsx      personalities, poses, all the moves
  FixPanel.jsx          marks, faulty parts, textures, rebuild
  figures3d.css
```

`useReviewStage` returns actions (`look`, `zoom`, `play`, `pose`, `tryIdle`, `build`, `fall`) and what is on show.
No panel sees a ref. When `share-3d-stage` lands, only this file changes.

### Icons are drawn when the items are built

`scripts/itemIcons.py` reads each finished `.glb.gz` and writes `<item>.webp` beside it, 96 px, transparent.
It needs only numpy and Pillow, which the builder already uses, and not the LDraw cache.

`scripts/itemIcons.py` draws all 200 in about ten seconds, 186 KB in total, and gives the same files twice. `item-icons.jpg` shows them.

*Instead of*:

- Drawing them in the browser, which loads 200 models and a second graphics context each time the picker opens.
- Drawing symbols by hand, which cannot tell four katanas apart and needs a new one for each item.

Two rules come from trying it. Black items vanish on the page's dark background, so tiles are a lighter blue-grey.
Long items lie on the diagonal, or they shrink to a line.

The kinds of weapon use the icon of a typical item (a katana for `blade`, a blaster for `gun`), so no new symbols are needed.

### Items with the same name say what differs

The page adds the words of the item's own name that its title lacks: `pearl-gold-katana` becomes "Katana, pearl gold".
The full name of the item stays in the tooltip. Nothing in `scripts/held-items.yaml` has to change.

### Saving stays immediate, with undo

Choosing an item equips and saves it, as today, because seeing it on the figure is the point. A message then offers
Undo, which sends what was there before to the same endpoint.

Saves for a figure are sent one after another. If one fails, the hands go back to the last ones that were saved,
not to those before the click, which may never have been saved either.

The page loads again when somebody else changes `data/held-items.yaml`. When several items are chosen quickly the file is some
changes behind the page, so `heldItems.js` keeps what the file may say because of the page itself.

*Instead of* a Save button: it would add a step to every figure and could lose work.

### "Checked" is kept apart from the marks

`scripts/figure-checks.json` maps an ID to the date and the MD5 of its `.glb.gz`. The dev server compares it
with the file on disk and answers `checked`, `changed` or nothing. A rebuilt model therefore asks to be looked at again.

*Instead of* a field in `figure-marks.json`: the `minifigures` skill reads that file as a list of what is wrong.

*Instead of* a fingerprint in `index.json`: visitors download that file.

Marking a figure as wrong removes its check, and checking a marked figure asks whether to clear the marks.

### The address holds the view

`#/figures-3d?id=njo0007&q=katana&show=not-exact&theme=ninjago&sort=match`. A click on a row adds a step to the history.
Typing, filters and arrow keys replace the current one, or Back would take 50 presses.

The router ignores a change of what follows `?` on the same page, so the page listens to `hashchange` itself.

### Keys

| Key | Does |
| --- | --- |
| `/` | search figures |
| `↑` `↓` | previous, next in the list as filtered |
| `1` to `5` | front, back, side, above, like the picture |
| `+` `-` | zoom |
| `R` `L` | choose for the right hand, the left hand |
| `C` | looks right, next |
| `M` | mark what is wrong |
| `Esc` | leave the search or the picker |
| `?` | show this list |

None works while typing in a field, except `Esc` and the arrows in the figure search.
Held down, only the arrows and the zoom repeat, or `C` would check figures nobody has seen. On a figure that is
checked already `C` just goes on; only the button takes a check back.

### Zoom is an option of the stage

`createStage(canvas, { zoom: true })` lets the wheel zoom and adds `stage.zoom(times)`. It is off by default,
because everywhere else the wheel scrolls the page. This page does not scroll.

### Rebuilding is one more endpoint

`POST /__dev/figure?id=` calls `buildFigures(id)` in turn with the other jobs. It asks for `application/json`,
like the endpoints that `readBody` protects.

## Risks / Trade-offs

- **The refactor breaks a tool that works** → Step 1 of the tasks only moves code. Features start in step 2.
- **A low match score may not mean a bad print** → It is a filter and a sort, never a verdict. Check the ten lowest
  before settling on 0.9.
- **200 icons make one more thing to push** → 186 KB, committed once. Drawing them again gives the same bytes.
- **Icons go stale when an item changes** → They are drawn by the same command that builds it.
- **518 thumbnails in the list** → They load as they come into view. The collection already shows more this way.

## Migration Plan

Each task group is a commit that leaves the page working. No data changes shape: held items and marks keep their
files. To go back, revert the commits and delete `scripts/figure-checks.json` and the icons.

## Open Questions

- Should the two pairs of identical items be merged? It changes `data/held-items.yaml` for the figures that hold them.
- Is an overlay of picture and model worth building once "Like picture" exists?
- Should the public figure details show the icon of what a figure holds? The icons would already be there.
