# Images

Every picture exists in three forms, all named after the same BrickLink ID.

| Form | Where | Size | Used by |
| --- | --- | --- | --- |
| Original | `source_images/sw0812.png` | whatever BrickLink had, 300–1000 px | nothing on the site; only the input for the cutout and, as a fallback, the thumbnail |
| Cutout | `assets/minifigures_images/cutouts/sw0812.webp` | up to 600 px tall, background removed | the Showcase tiles, the large figure, Versus, the cards; the input for the thumbnail |
| Thumbnail | `assets/minifigures_images/thumbnails/sw0812.webp` | 200 × 200, padded, transparent | the tokens, the roster, the Versus leaderboard |

Counts today: 443 originals, 442 cutouts, 443 thumbnails (442 built from a cutout,
one — `unknown_character`, not a real BrickLink figure — from its original).

Originals sit outside `assets/` on purpose. They are 119 MB, and while they lived
in the served folder every build copied them into the deployment.

## The scripts

```bash
npm run cutouts            # python scripts/makeCutouts.py               — only missing ones (--force for all)
npm run thumbnails         # python scripts/optimizeImages.py            — always regenerates every one
                            # (add --missing to the python command to make only absent ones)
npm run theme-backgrounds  # python scripts/optimizeThemeBackgrounds.py  — always redoes every one
npm run images:unused
```

`optimizeImages.py` builds each thumbnail from that figure's cutout, not the raw
original, so run `cutouts` first when adding a figure — a thumbnail made before
its cutout exists falls back to the (white-background) original. Unlike cutouts,
a thumbnail is never edited by hand, only ever a mechanical resize of its
cutout, so there's nothing to protect by skipping existing ones: `thumbnails`
always redoes every single one, which also means it picks up a hand-fixed
cutout automatically next time it runs. `npm run register` already leaves
cutouts to be generated afterwards, so the run-`cutouts`-first ordering only
matters if you're scripting around it. A cutout put back in the figure's details
([how](ui-design.md#marking-what-is-wrong-local-only)) gets its thumbnail at once.

Centering a thumbnail on the whole cutout would centre it on a raised weapon or
an accessory held out to one side just as much as on the figure itself, so
`optimizeImages.py` instead makes an approximate guess at where the head is —
walking down from the top for the first band of rows wide enough to plausibly be
a head or hat rather than something thin like a raised sword or an antenna — and
centres on that instead. It's a heuristic, not real detection, so it's wrong
for the handful of figures that are a head-shaped mask with no separate body to
tell apart (see `HEAD_WIDTH_FRACTION` and its neighbours in the script if it
needs retuning).

The figure is always scaled by height, never by width, even for the 16 cutouts
that end up wider than tall — every figure is a standing minifig, only ever
made wider than tall by something spread out like wings or a cape, so fitting
those by width instead would have shrunk the actual figure down small and
padded it top and bottom, pushing the head away from the top edge the CSS crop
zooms into. Scaling by height keeps the figure itself full-height and lets an
accessory that sticks out past 200px simply get cropped by the canvas, which
the head-centring above already copes with.

`makeCutouts.py` skips files that already exist, so it's cheap to re-run after
adding a figure. Both need Pillow, NumPy and PyYAML, and `thumbnails` SciPy too: it leaves out the
spare heads BrickLink puts beside a figure when it looks for the head.

The flood fill in `makeCutouts.py` can't always tell a mostly-white figure
apart from the BrickLink background, so some cutouts get fixed by hand instead.
`--force` normally redoes every cutout, which would overwrite that work — list
the affected IDs, one per line, in `scripts/manual_cutouts.txt` and it leaves
them alone even under `--force`.

`scripts/cleanup_unused_images.js` lists pictures that no character references, in
all three folders, and only deletes when passed `--delete`. It reads the YAML, so
it always matches the current collection.

### How the background is removed

BrickLink photographs figures on plain white. `makeCutouts.py` floods inwards from
each of the four corners with a tolerance, and whatever the flood reaches becomes
transparent. Filling from the edges rather than keying out white is what keeps
white parts *inside* the figure — a stormtrooper's armour, Zane's robes — opaque.
The alpha edge is blurred slightly, the picture is trimmed to what is left and
scaled down to at most 600 px tall. It is never scaled up.

All 435 figures came out with a real background; the script reports any where it
removed almost nothing, and none did.

Cutouts are what make the Showcase silhouettes possible: turning a transparent
picture fully black gives the "not owned" look for free.

### Why thumbnails still exist

The tokens crop a small circle out of the head and chest, and — since a
thumbnail's padding is transparent, same as a cutout's — the disc's own colour
shows through around the figure instead of a white square. Thumbnails are a
tenth of the size of a cutout, and there are hundreds on screen at once in the
Collection, which is the part a cutout is too large and too slow to generate
for.

## Images hosted elsewhere

Two figures, Merry Brandybuck and Pippin Took, used to point at URLs on
`img.bricklink.com`. Those pictures were downloaded into `source_images/` so that
every figure now has local files. The code still copes with a remote URL — it
falls back to the thumbnail and draws the tile with a plain frame instead of a
silhouette — which is worth keeping for figures that are not on BrickLink at all.

## Set pictures

`assets/set_images/<set id>.webp` (`9493-1.webp`) is the picture on the Sets page, at most
800 x 600. `npm run set-images` downloads BrickLink's picture of every set in
`data/sets.yaml` that has none, keeps it as it came in `source_images/sets/`, makes the
plain background transparent and saves the WebP. Collectible-series entries are left out, since they are
not shown as sets. Pass set numbers to do only those, `--limit 3` to try a few, `--force`
to redo one. A set without a picture shows its number on the theme's colour instead. The
dev server needs a restart to notice a new one, as with full arts.

The background is filled in from outside the picture, then the soft shadows under the model
and the pure white gaps seen through it are cleared too. A mostly white set can lose bits
of its own bricks that way; add it to `KEEP_SHADOWS` in the script and run
`npm run set-images -- --rebuild`, which remakes the WebPs from the kept originals.

Or fix it by hand, as with a figure's cutout: edit `assets/set_images/<set id>.webp`
(keeping the name and the transparency; the original is in `source_images/sets/`) and add
the set number to `scripts/manual_cutouts.txt`, so `--rebuild` and `--force` leave it alone. A few
old pictures are of a scene rather than a plain background, and are left whole.

## Theme backdrops

## Full arts

`assets/full_arts/<id>.webp` holds hand-made renders for the Epic and Legendary trading
cards, named after the same BrickLink ID. They are not generated from anything: they
are made by hand and replace the cutout on those cards, which use the cutout when
there is no full art.

Drop a PNG or JPEG in and run `npm run full-arts`. It trims the transparent border
(every card draws its figure at one height with its feet on one line, so padding under
the feet would make it float), shrinks it to at most 900 px tall, saves a WebP and moves
the original to `source_images/full_arts/`. A file that is already a WebP is never
touched, so a finished render is safe. The dev server needs a restart to notice a new
one, because the list of files is read once when it starts (`vite.config.js`).
`npm run images:unused` reports a full art that matches no figure, but never deletes one.

`assets/theme_backgrounds/` holds optional pictures behind the large figure, named per theme
in `data/themes.yaml`. They are dimmed, desaturated, blurred and masked so
they fade out towards the edges. The intent is atmosphere, not decoration you
notice — but dimmed and blurred is not the same as tiny: run
`npm run theme-backgrounds` after dropping a new one in, which shrinks
anything over 1600 px wide and re-saves it as a `.webp` at a size that still
looks right blurred, so a screenshot or a stock clip dropped in at full size
doesn't make that theme's first load noticeably slower than the others.

## Known issue: figures look different sizes

The large figure is drawn at a fixed height, but each cutout
was trimmed to its own content, so the *figure inside the box* is not always the
same share of it. A figure holding a staff above its head, or with a cape or wings
spread wide, fills its box differently from a plain one, and ends up looking
smaller or larger on screen. Cutout aspect ratios run from 0.41 to 2.13, which is
the measurement behind the effect.

`data/*.yaml` variants take an optional `scale` (see
[data-model.md](data-model.md#working-out-a-scale)) as a manual fix for the
ones that look visibly wrong, worked out from BrickLink's own measurements —
used so far for Gorilla Grodd, Thanos and Harry Potter's child variant (all a
genuinely different kind of piece from a standard minifig) and every
astromech droid. It's per-variant rather than per-character, since a
character's variants aren't always the same kind of piece — and it only
affects the large figure, not the tile grid. Nobody has to
guess what "1" (the default) means: it's simply unscaled, the same as every
other figure.

The Showcase **tile grid** had a related but different bug, now fixed: tiles
capped both the image's width and height, so a cutout wider than it was tall
— the same spread-cape-or-wings case, or a big-figure villain — hit the width
cap first and rendered visibly shorter than a plain figure, even though both
were meant to be the same height. Tiles now size by height only, same as the
large figure, and let extra width run past the tile's edge, cropped by its
own `overflow: hidden`.

Six pictures also have an accessory sitting clearly apart from the figure, such as
a spare head beside it, which is the same fixed-height-different-box-share
problem in its most visible form, and `scale` doesn't help with those.
