# Fixing a 3D model

A model is built by a script from LDraw parts, so it is never edited itself: you correct what the script reads,
and build again. `docs/figures-3d.md` explains the whole of it.

**Shapes come only from ldraw.org,** or are drawn by us in `scripts/figures3d-parts/` when it lacks one. Never from a Stud.io installation or from the shapes inside a `.io` file:
those are not free to publish. The authors are credited by themselves.

## The loop

1. `docs/figures-3d-gaps.md` says what is known to be missing in a figure and why, and
   `figures-3d/part-lists/<id>.json` lists its BrickLink parts.
2. Correct `scripts/figures3d.yaml`. Its comments explain every field. Under `parts` a correction goes for
   every figure with that part, and one for a mould (`"522"`) for all its prints; under `figures` it is for one only.
   Put it as high as it is true.
3. `npm run figures-3d -- <id>` takes a few seconds. If you changed something under `parts`, build all that have
   it: `npm run figures-3d` alone, in the background, since it takes minutes.
4. Look at it. Start `npm run dev` with the preview tool and open
   `http://localhost:<port>/Test_cards/#/figures-3d?id=<id>`: the model beside its picture, with buttons for the
   sides and its moves; the poses and all other moves are under *Animate*. *kick*, *strike* and *cheer* show whether a part follows the right joint.
   Judge from pictures, not from the numbers.
   The build also lists the parts again for `#/creator`, in `assets/figures_3d/parts/`: commit what changed there with the model.
5. Open `#/compare-3d`: it lists every model that differs from what is live, before and after. Look at each, not only
   the one you meant. Show the owner the pictures, name any other figure that changed and why, and commit one fix at a
   time. It goes to `main` only once the owner has seen it.
6. No better after a few tries? Put it back as it was, and say so. A figure that cannot be made good gets
   `flat: <why>`, and keeps its picture.

## Placing parts

Units are LDraw's: a stud is 20 wide, a brick 24 high, a plate 8. **y points down**, the face looks to -z, and
the figure's right hand is at -x. `turn` is applied before `move`. Everything is measured from the joint it is `on`:

| `on` | Where the joint is | Follows |
| --- | --- | --- |
| `torso` | the top of the torso | the body |
| `head` | 24 above the neck | the head |
| `hips` | 32 below the torso's | the body |
| `legR`, `legL` | 12 below the hips' | each leg |
| `handR`, `handL` | in the wrist | each hand |

So something under the feet is at y 40 on the `hips` and y 28 on a leg. A thruster under each foot is only `feet: { part: "3062", file: 3062b.dat }`.

**The wrong face in front**, on a head with two, does not go here either: `data/faces.yaml` says `front: 2`, and needs no build.
See "Heads with two faces" in `docs/figures-3d.md`.

**A visor that should open** needs no figure named: add its LDraw number to `visors` in `scripts/figures3d.yaml`, and build those that have it. **A propeller that should go round**: the same with `propellers`.

**Something in a hand** does not go here. Who holds what is in `data/held-items.yaml`, which needs no build:
`njo0007: { left: katana }`. If there is no such item yet, add it to `scripts/held-items.yaml`, with its parts and its `use` (what it is used like, which decides the animation), `hands: 2` if it takes both hands, and run
`npm run held-items -- <item>`, which also draws its icon. Its handle is found by itself; if it is held by the wrong place, give the part a `grip`, or
a `turn` and `move` from the hole of the hand. The same thing in another colour is only a line under its `colours`. The comments in that file explain every field.

**A pair that should move with the legs**: `at` puts both on one joint, so use one for each leg:

```yaml
figures:
  sh0164:
    parts:
      "3062": { on: legR, move: [-10, 28, 0], also: [{ file: 3062b.dat, on: legL, move: [10, 28, 0] }] }
```

**Finding a part.** Search library.ldraw.org by BrickLink's number or by name. Often only the letters differ
(BrickLink's 4073 is LDraw's 6141). Colours are BrickLink's names, as listed at the top of the YAML. If LDraw has only a
similar one, use it with `standIn: <what differs>`, so that it is reported and not hidden.

## Textures

Prints LDraw lacks are taken from BrickLink's photos, front and back of each part.

1. `npm run figures-3d -- --textures <id>` writes them to `figures-3d/textures/`, as `<part>-1.png` (front) and
   `-2.png` (back). A side without a print is a blank sheet in the part's colour.
2. Correct a copy, in the same proportions; twice the size is fine. Simple faults, like a white strip that
   should have the part's colour, you can paint over with a few lines of Pillow. Do not redraw a print from
   imagination: the owner prefers to do that by hand, with *Textures* on the same page.
3. Save it as `source_images/figures_3d/<part>-1.png`. Every build uses it from then on.
4. Build this figure, and the others that have the part (search `figures-3d/part-lists/` for it).

**A torso's print that sits too high, low or crooked**: torsos are straightened by themselves, so this is a photo that did not
fit. Give the part `fromPicture`, the figure and the four corners of the torso's front in its picture (`source_images/`,
the `.original` if there is one), which is straight on. Hair, beard or armour in front of the print? Then `photoCorners`: the corners of its front in
the photo and then those of its back (enlarge `figures-3d/photos/<part>.png` with a grid over it to read them).

**Another print that sits crooked or shifted** comes from a slanted photo, so do not repaint it on the slant. Legs and
skirts are straightened by themselves. For a helmet or a head, use `fromPicture` with a `box` (see *Correcting a print* in `docs/figures-3d.md`). If that
is not enough, give the part `straight: true` in `scripts/figures3d.yaml`, write the textures again to get a sheet seen straight on, and warp the
print onto it from the figure's own picture, `source_images/<id>.png`: legs by straight rows (hips, thighs, knees, feet), a
helmet by matching points (corners of the eyes, mouth, edge of the face). Leave out what is not the part, and shift the
colours so that the plain areas match the sheet.

**A special arm**, like one with a saw for a hand: `armR` or `armL` on the torso, as Saw Fist's `973pb0487c01` has.

Arms, hands, hair and prints that LDraw has as shapes cannot be corrected this way.

## A Stud.io file

For a figure made only of bricks, named after its ID:

```bash
npm run figures-3d -- "C:/Users/me/Downloads/sw1380.io"
```

Then delete its `flat` line in `scripts/figures3d.yaml` and build it once more. If it looks away, add `facing: 180`.
Compare it with BrickLink's part list too: Stud.io lacks many prints, so a brick may be plain or have a similar print.
Correct that with `bricks` in the figure's notes, as `docs/figures-3d.md` explains.
A file with a minifigure's torso or head in it is refused until the figure's notes have `limbs`, which hang submodels of
the build, such as stilts, on the minifigure's bones: see *A minifigure with something built on it* there.
Count the bricks against the set's inventory on BrickLink too; a build can lack a few.
In `data/personalities.yaml`, `waddle` suits a droid on short legs: something without joints
can only move as a whole.
