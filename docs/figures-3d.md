# 3D figures

Figures as 3D models, rebuilt from their parts, so that they can take any pose, be seen from
any side and be taken apart. 482 of the 522 figures with a card have one; the other 40 keep their
picture ([why](#what-is-not-right-yet)). They are in three places: the details of a figure, where you can turn it; the battle, which
has a button for the flat board; and the packs, where a Legendary or Gold card is built in front
of you.

```bash
npm run figures-3d                        # every figure with a card
npm run figures-3d -- njo0009             # only these; any BrickLink ID in the collection works
npm run figures-3d -- --theme star-wars   # one theme, by its key in themes.yaml
npm run figures-3d -- --fetch             # collect the parts and photos, build nothing
npm run dev                               # Play > Battle, and #/figures-3d to look them over
```

Collecting everything from nothing takes hours, nearly all of it waiting between requests, so go
theme by theme. After that only what is new is fetched, and building all of them takes some
minutes. It needs Python with numpy, scipy and Pillow; the script tries
`python`, `py` and `python3` and takes the first that has them.

## What may be shown

- **Parts come from [ldraw.org](https://library.ldraw.org) and nowhere else.** That library is
  free to use with credit (CC BY). *About the 3D figures*, under the board and in the pack
  settings, names every author, taken from the files themselves, so it has to stay
  (`src/components/FigureCredits.jsx`). Do not take parts from a Stud.io installation,
  not even files with an LDraw `!LICENSE` line: some of those are Stud.io's own and are not on
  ldraw.org. The two were compared on ten figures, and LDraw alone was chosen.
- **Prints from photos are not free material.** 423 of the 482 models have at least one print
  taken from a BrickLink photo. The owner publishes them knowingly: the site is for personal
  use, and whatever someone objects to comes down. To take one figure down, delete its `.glb.gz`
  and its entry in `index.json`; its picture then stands on the board, and its card
  is turned over without a build. To take all down, delete
  `assets/figures_3d/`.

The finished models are in `assets/figures_3d/` (49 MB). What they are built from stays in
`figures-3d/`, which git ignores: the site does not need it, and the script can fetch it again.

## From a BrickLink ID to a model

| Step | Where | Result |
| --- | --- | --- |
| Part list of the figure | BrickLink | `figures-3d/part-lists/` |
| Which LDraw file is each part | ldraw.org's search, then `scripts/figures3d.yaml` | `figures-3d/ldraw-search.json`, `plan.json` |
| The shapes | ldraw.org | `figures-3d/ldraw/` |
| Photos, for prints LDraw does not have | BrickLink | `figures-3d/photos/` |
| Build | `scripts/buildFigures3d.py` | `assets/figures_3d/<id>.glb.gz`, `index.json` |

`scripts/fetchFigures3d.js` does the first four and then runs the builder. It asks one thing
at a time (ldraw.org allows 60 requests a minute) and stops when a site refuses. What was
fetched stays, so running it again carries on; delete a file to fetch it anew. With
everything already there it only builds, and does not go online. The site's own code tells it
which figures have a card, so after registering a figure, run it with that figure's ID.

**Size.** A model is 30 to 200 kB. Prints are WebP, all but the positions of the corners are
stored in fewer bits (`KHR_mesh_quantization`), and the whole file is gzipped, because GitHub Pages
does not compress `.glb` files by itself. `src/lib/three/figures.js` looks at the first bytes to see whether
it still has to unpack one: some servers, `npm run dev` among them, let the browser do it. three.js is a separate 170 kB download, made only when a fight starts, a
pack holds someone to build, or a figure's details are opened.

**Prints.** If LDraw has the printed part, its print is real geometry. If not, the print is
taken from BrickLink's photo of the part: the script finds the camera the photo was taken
from by matching outlines, and projects the photo onto the shape. That gives the front, and
the back only when the photo shows it. The camera is assumed to be level or above, because
from below the outline looks nearly the same.

**Bones.** A model is a tree of named parts that turn at the real joints: torso, head, arms,
hands, hips and legs. Skeletons have another set of arms, no separate hands, and Samukai has
four arms. Hair, hats, masks, armour and capes are nodes of their own inside a bone
(`head-1`, `torso-1`), so that they can be put on last. The part list decides which of the two a figure gets. One unit is 40 LDraw units,
y is up and the face looks to +z.

## Correcting a figure

Open `#/figures-3d`, which exists only under `npm run dev`: each model beside its picture, with the poses, the moves, and a list of
what is missing or replaced. *Only those to look at* leaves the ones with such a note.
Corrections go in `scripts/figures3d.yaml` (its comments explain every field), followed by
`npm run figures-3d`. It is not in `data/` because everything there ends up in the site.

A figure that does not turn out well can be marked `flat: <why>`, and gets no model: the 3D battle then shows its
cutout standing on a base, and its card has no build and its details
show only the picture. The same happens by itself when a model does not load.

## In the battle

`BattlePage` keeps the rules, the hand and the log; only the board changes, and *Flat board*
/ *3D board* switches between the two at any time. What it shares with the packs is in
`src/lib/three/`:

- `figures.js` loads models and makes the standing cutouts.
- `poses.js` has the poses and the moves, as angles per bone.
- `stage.js` is the scene: camera, light, moving, falling apart. The review page uses it too.
- `build.js` builds a figure out of its pieces.

`src/pages/battle/three/Board3D.jsx` turns what happens in the fight into moves, and lays the
labels over it.

## In the details of a figure

`src/components/FigureModel.jsx` shows the model over the cutout once it has loaded, and
`src/lib/figureView.js` remembers whether the 3D view is on. See
[ui-design.md](ui-design.md#figure-details).

## In the packs

`src/pages/packs/BuildShow.jsx` plays before a Legendary card is turned over, and before a Gold
one that has a model. The pieces drop and bounce, then fly up and click together from the feet
to the hair; the order is by bone, in `build.js`. See
[ui-design.md](ui-design.md#packs) for how it sits in the reveal. The *build* move on
`#/figures-3d` plays it for any figure.

## What is not right yet

`#/figures-3d` lists this part by part, with *Only those to look at*; the reasons are in
`scripts/figures3d.yaml`. This is the summary, as of December 2026.

**40 figures keep their picture.**

- 30 have no body or head in LDraw, or are built from small bricks instead of figure parts:
  njo0062, njo0063, njo0113, njo0126; sw0359, sw0591, sw0911, sw1340, sw1380, sw1414; sh0147,
  sh0375, sh0384, sh0504, sh0526, sh0685, sh0861, colspi13; tlm091, tlm092, tlm093, mm001,
  mm010, col446; coldnd06, coldnd07, idea186; toy003, toy004, toy008.
- 10 have no part list on BrickLink, so there is nothing to build from: TP285, TP286, TP287,
  tp301, tp302, 80564, trn102a, 4j006, dim014b, cre003.

**170 models are not exact.** The other 312 have every part.

- 144 have a **stand-in**, a similar part where LDraw lacks the shape. Mostly hair and helmets:
  elf hair without the ears, crowns, horns, hats joined to hair. Also capes with an unusual
  edge, shoulder armour, and bare or furry feet.
- 37 **miss a part**: usually what hangs on the back (a jet, a gun, extra mechanical arms), or
  small armour tiles.
- 9 have a part **without its print**, because no photo of it could be used.
- njo0262 has white strips between the legs and on the toes, where the photo shows no print.

LDraw keeps growing. To look for a part again, delete its entry in `ldraw-search.json` and
its line in the corrections file.
