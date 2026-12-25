# 3D figures

The battle's figures as 3D models, rebuilt from their parts, so that they can take any pose
and be seen from any side. The battle shows them, on the website too, with a button for the
flat board.

```bash
npm run figures-3d              # every figure in data/battle.yaml
npm run figures-3d -- njo0009   # only these; any BrickLink ID in the collection works
npm run dev                     # Play > Battle, and #/figures-3d to look them over
```

The first run takes some minutes, nearly all of it waiting between requests. After that only
what is new is fetched. It needs Python with numpy, scipy and Pillow; the script tries
`python`, `py` and `python3` and takes the first that has them.

## What may be shown

- **Parts come from [ldraw.org](https://library.ldraw.org) and nowhere else.** That library is
  free to use with credit (CC BY). The board's *About the 3D figures* names every author, taken
  from the files themselves, so it has to stay. Do not take parts from a Stud.io installation,
  not even files with an LDraw `!LICENSE` line: some of those are Stud.io's own and are not on
  ldraw.org. The two were compared on ten figures, and LDraw alone was chosen.
- **Prints from photos are not free material.** 33 of the 37 figures have at least one print
  taken from a BrickLink photo. The owner publishes them knowingly: the site is for personal
  use, and whatever someone objects to comes down. To take one figure down, delete its `.glb`
  and its entry in `index.json`; its picture then stands on the board. To take all down, delete
  `assets/figures_3d/`.

The finished models are in `assets/figures_3d/` (8 MB). What they are built from stays in
`figures-3d/`, which git ignores: the site does not need it, and the script can fetch it again.

## From a BrickLink ID to a model

| Step | Where | Result |
| --- | --- | --- |
| Part list of the figure | BrickLink | `figures-3d/part-lists/` |
| Which LDraw file is each part | ldraw.org's search, then `scripts/figures3d.yaml` | `figures-3d/ldraw-search.json`, `plan.json` |
| The shapes | ldraw.org | `figures-3d/ldraw/` |
| Photos, for prints LDraw does not have | BrickLink | `figures-3d/photos/` |
| Build | `scripts/buildFigures3d.py` | `assets/figures_3d/<id>.glb`, `index.json` |

`scripts/fetchFigures3d.js` does the first four and then runs the builder. It asks one thing
at a time (ldraw.org allows 60 requests a minute) and stops when a site refuses. What was
fetched stays, so running it again carries on; delete a file to fetch it anew. With
everything already there it only builds, in under half a minute, and does not go online.

**Size.** A model is 130 to 350 kB. Prints are WebP, and all but the positions of the corners
are stored in fewer bits (`KHR_mesh_quantization`), which took the 37 from 20 MB to 8 without a
visible difference. three.js is a separate 170 kB download, made only when a fight starts.

**Prints.** If LDraw has the printed part, its print is real geometry. If not, the print is
taken from BrickLink's photo of the part: the script finds the camera the photo was taken
from by matching outlines, and projects the photo onto the shape. That gives the front, and
the back only when the photo shows it. The camera is assumed to be level or above, because
from below the outline looks nearly the same.

**Bones.** A model is a tree of named parts that turn at the real joints: torso, head, arms,
hands, hips and legs. Skeletons have another set of arms, no separate hands, and Samukai has
four arms. The part list decides which of the two a figure gets. One unit is 40 LDraw units,
y is up and the face looks to +z.

## Correcting a figure

Open `#/figures-3d`, which exists only under `npm run dev`: each model beside its picture, with the poses, the moves, and a list of
what is missing or replaced. *Only those to look at* leaves the ones with such a note.
Corrections go in `scripts/figures3d.yaml` (its comments explain every field), followed by
`npm run figures-3d`. It is not in `data/` because everything there ends up in the site.

A figure that does not turn out well can be marked `flat: true`: the 3D battle then shows its
cutout standing on a base. The same happens by itself when a model does not load.

## In the battle

`BattlePage` keeps the rules, the hand and the log; only the board changes, and *Flat board*
/ *3D board* switches between the two at any time. In `src/pages/battle/three/`:

- `figures.js` loads models and makes the standing cutouts.
- `poses.js` has the poses and the moves, as angles per bone.
- `stage.js` is the scene: camera, light, moving, falling apart. The review page uses it too.
- `Board3D.jsx` turns what happens in the fight into moves, and lays the labels over it.

## What is not right yet

22 of the 37 figures have every part. The other 15:

- **Stand-ins**, where LDraw lacks the shape: the shoulder armour of njo0360, njo0210 and
  njo0245; the hair of njo0360, njo0922 and njo0853 (no headband); the wraps of njo0492,
  njo0852 and njo0900; the spiked armour of njo0003, njo0005 and njo0028; Samukai's skull;
  and the printed rib cage of the Skulkin (njo0003, 0005, 0008, 0014, 0017, 0028, 0244), which
  is plain here.
- **Missing:** the lower jaw of Samukai (njo0014).
- njo0262 has white strips between the legs and on the toes, where the photo shows no print.

LDraw keeps growing. To look for a part again, delete its entry in `ldraw-search.json` and
its line in the corrections file.
