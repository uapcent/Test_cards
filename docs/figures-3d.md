# 3D figures

Figures as 3D models, rebuilt from their parts, so that they can take any pose, be seen from
any side and be taken apart. 482 of the 522 figures with a card have one; the other 40 keep their
picture ([why](#what-is-not-right-yet)). They are in five places: the details of a figure, where you can turn it; Versus; the battle, which
has a button for the flat board; the packs, where a Legendary or Gold card is built in front
of you; and the creator, which mixes [their parts](#the-parts-for-the-creator).

```bash
npm run figures-3d                        # every figure with a card
npm run figures-3d -- njo0009             # only these; any BrickLink ID in the collection works
npm run figures-3d -- --theme star-wars   # one theme, by its key in themes.yaml
npm run figures-3d -- --fetch             # collect the parts and photos, build nothing
npm run figures-3d -- --parts             # only list their parts for the creator
npm run figures-3d:gaps                   # only write the list of what is missing
npm run dev                               # Play > Battle, and #/figures-3d to look them over
```

Collecting everything from nothing takes hours, nearly all of it waiting between requests, so go
theme by theme. After that only what is new is fetched, and building all of them takes some
minutes. It needs Python with numpy, scipy and Pillow; the script tries
`python`, `py` and `python3` and takes the first that has them.

## What may be shown

- **Parts come from [ldraw.org](https://library.ldraw.org), or we draw them ourselves**
  ([when LDraw lacks one](#a-part-ldraw-lacks)). That library is
  free to use with credit (CC BY). *About the 3D figures*, under the board and in the pack
  settings, names every author, taken from the files themselves, so it has to stay
  (`src/components/FigureCredits.jsx`). Do not take parts from a Stud.io installation,
  not even files with an LDraw `!LICENSE` line: some of those are Stud.io's own and are not on
  ldraw.org. The two were compared on ten figures, and LDraw alone was chosen.
- **Prints from photos are not free material.** 423 of the 482 models have at least one print
  taken from a BrickLink photo. The owner publishes them knowingly: the site is for personal
  use, and whatever someone objects to comes down. To take one figure down, delete its `.glb` or `.glb.gz`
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
| Build | `scripts/buildFigures3d.py` | `assets/figures_3d/<id>.glb`, `index.json` |

`scripts/fetchFigures3d.js` does the first four and then runs the builder. It asks one thing
at a time (ldraw.org allows 60 requests a minute) and stops when a site refuses. What was
fetched stays, so running it again carries on; delete a file to fetch it anew. With
everything already there it only builds, and does not go online. The site's own code tells it
which figures have a card, so after registering a figure, run it with that figure's ID.

**Size.** A model is 30 to 200 kB. Prints are WebP, all but the positions of the corners are
stored in fewer bits (`KHR_mesh_quantization`), and the whole file is gzipped, because GitHub Pages
does not compress `.glb` files by itself. `npm run build` does that (`scripts/lib/models.js`), so the site
always asks for `<id>.glb.gz`. `src/lib/three/figures.js` looks at the first bytes to see whether
it still has to unpack one: some servers let the browser do it, and `npm run dev` sends a plain `.glb` as it is.
three.js is a separate 170 kB download, made only when a fight starts, a
pack holds someone to build, or Versus or a figure's details show one with a model.

**In git the models are plain `.glb` files,** larger in the folder but far smaller in the history. Git stores
only what changed between two versions, but a small change makes all of a compressed file different: building
402 models again added 41 MB as `.glb.gz`, and would have added 18 MB as `.glb`. The models from before
26 December 2026 are still `.glb.gz`. Each becomes a `.glb` the first time it is built differently, and one that comes out
the same keeps its file (`scripts/models.py`). Do not convert them all at once: that alone would add about 45 MB.

**Prints.** If LDraw has the printed part, its print is real geometry. If not, the print is
taken from BrickLink's photo of the part. That gives the front, and the back only when the photo shows it.

- **Legs** are mostly photographed from the side and above. The script looks for the camera, angles and distance
  and all, that makes the model's outline cover the one in the photo, and never stretches it to fit: a stretched
  outline fits a wrong angle almost as well as the right one, and that put the feet of most figures crooked. The front
  is then laid flat on a sheet seen straight on. What the camera could not see, such as the top of the legs under the hips, gets
  what is beside it. Cameras found are kept in `figures-3d/cameras/`; delete one to have it looked for again.
- **Skirts and dresses** are laid flat in the same way. Some photos have the back beside the front, even touching it: then
  each gets a camera of its own.
- **Heads, hats and the like** are matched by their outline too, with the camera level or above, because from below the
  outline looks nearly the same.
- **Torsos** get a camera too, one for the front and one for the back. The photos have the arms on, so these are part of
  the outline, and how far they swing is looked for as well. The outline alone does not say well whether a torso is seen from
  above or below, so the edges of its flat side also have to be on edges in the photo. The four corners then lay it flat. Some
  lie on a table and show their hollow underside; its far edge looks just like the lower edge of the front, so there the
  print ends at the line just above. If no camera fits, the torso is taken to be photographed straight on.
  `photoCorners` in `scripts/figures3d.yaml` gives the corners by hand, and `fromPicture` takes the front from
  a figure's own picture, which is always straight on: for photos that are bad, or have a hand in front of the print.
  Many older photos show the front only. Then the back stays plain, and the notes of the figure say "front only".
- **Colours**: a photo never has exactly LDraw's colour, so the print is shifted until its plain places have the
  part's own. Only shades of that colour move, the dark ones less, and the rest of the print stays as it is in the photo.
  Until 28 December 2026 everything moved, and that made black green, white eyes pink and yellow belts orange. When most of a
  print has nearly the part's colour without being it, like a black vest on a brown torso, the wrong one can be taken for
  plain. Then correct the print by hand.

ldraw.org's search for `973px11` also finds `973px113`, so of several printed parts the one with
BrickLink's whole number in its keywords is used.

**Bones.** A model is a tree of named parts that turn at the real joints: torso, head, arms,
hands, hips and legs. Skeletons have another set of arms, no separate hands, and Samukai has
four arms. General Grievous (`sw0515`) has joints of his own, `general` in the builder: every one is a clip on a round bar, his second arms hang from the upper
arms of the first, and each of his four hands is a bone without a shape, where the hole of its clip is. Hair, hats, masks, armour and capes are nodes of their own inside a bone
(`head-1`, `torso-1`), so that they can be put on last. The part list decides which of the two a figure gets. One unit is 40 LDraw units,
y is up and the face looks to +z.

## Correcting a figure

Open `#/figures-3d`, which exists only under `npm run dev`: each model beside its picture, with a list to search and
filter (*?* shows its keys). *Not exact* leaves the ones with a part missing or replaced, *Weak print* those whose print
matches its photo least. *Fix* says what the build noted, and which other figures have the same part.
Corrections go in `scripts/figures3d.yaml` (its comments explain every field), followed by
`npm run figures-3d`, or *Build this figure* for the open one alone. Say it once, for as much as it is true of: under a
mould (`"522"`) it goes for every print of that mould, and the build says which ones it corrected that way. It is not in `data/` because everything there ends up in the site.

*Looks right, next* remembers in `scripts/figure-checks.json` that you looked at a figure, and goes on to the next; *To check*
leaves the ones still to go. Pressing the button again takes the check back; the key *C* only ever goes on. It keeps the fingerprint of the model too, so a figure whose model changed later is to be checked again,
and marking one as wrong takes its check away.

What is wrong and not in those notes, you
[mark by hand](ui-design.md#marking-what-is-wrong-local-only), there or in the figure's details.

A figure that does not turn out well can be marked `flat: <why>`, and gets no model: the 3D battle then shows its
cutout standing on a base, and its card has no build and its details
show only the picture. The same happens by itself when a model does not load.

### A figure built from bricks

A droid or an animal made of small bricks has no place for its parts in a minifigure, and BrickLink's
list does not say where they go. Build it in Stud.io, save it named after its BrickLink ID, and:

```bash
npm run figures-3d -- "C:/Users/me/Downloads/sw1380.io"
```

- Only the list of parts in the file is read (`scripts/lib/studio.js`): number, colour and place. The
  shapes come from ldraw.org like all others, never from the Stud.io file. An LDraw export
  (`.ldr`) works as well.
- The list is kept in `scripts/figures3d-builds/`, and later builds use it. Remove the figure's `flat`
  from `scripts/figures3d.yaml`.
- Where it stands in Stud.io does not matter, but its front should be the front there. If it is not,
  `facing: 180` in the figure's notes turns it.
- Stud.io has BrickLink's numbers for prints (`3070bpb174`), which are looked up on ldraw.org. A print it
  does not have is left out and noted in [the gaps](figures-3d-gaps.md), unless it is [drawn by us](#a-part-ldraw-lacks) under that number.
- What the file has wrong, or cannot have, goes in the figure's notes under `bricks`, by the file it is in
  the build: another `file`, another `colour`, or a `print` that LDraw lacks. A print is a
  picture of each whole side of the brick, `<print>-1.png` to `-5.png` (front, back, right, left, and the top or the slanted side of a slope), in
  `source_images/figures_3d/`; *Textures* on `#/figures-3d` shows them like the others.

  ```yaml
  tlm093: { bricks: { "3622pb049.dat": { file: 3622.dat, print: 3622pb061 } } }
  ```
- It is one block without joints, so only movements of the whole body show; `waddle` is made for that.
  It is built and falls apart brick by brick.
- A file with a minifigure's torso or head in it is refused, unless the figure's notes say what hangs from
  that minifigure:

### A minifigure with something built on it

Lord Business (`tlm029`) stands on stilts of bricks. In his build each stilt is a submodel, and his notes
say which bone it moves with:

```yaml
tlm029: { limbs: { right leg: { on: legR, move: [0, 336, -21.25] }, right leg_mirrored: { on: legL, move: [0, 336, -21.25] } } }
```

- The minifigure itself is made from BrickLink's part list like all others, with its prints and its
  joints. The one in the file is only there to build on, and is not used.
- BrickLink lists the small parts of such a build with the figure. They are left out by themselves (`scripts/lib/corrections.js`),
  and the build says which. One it has under quite another number still needs a `skip`.
- `move` (and `turn`, if needed) takes the submodel from its place in Stud.io to its place on the figure, in LDraw's units:
  y points down, the front looks to -z, the torso is at 0, 0, 0 and the hips at 0, 32, 0.
- The cameras move back by themselves for a figure this tall (`timesFurther` in `src/lib/three/figures.js`).

### A part LDraw lacks

A simple one can be drawn by us, as an LDraw file in `scripts/figures3d-parts/`, named after its BrickLink number,
and it is used from then on, without a line in `scripts/figures3d.yaml` unless it has to be moved. The builder looks there first. It holds eight capes, a Batman's breastplate, another's space wings, the Joker's
coattails, Alfred's collar, a jet pack, the super station master's face, Hawkgirl's wings, both Flash masks, Sensei Wu's skirt, the Lizard's tail, a hood, a ghost's shroud, the breathing regulator, two of Ninjago's shoulder pads with a scabbard, the ribs of its skeletons with their prints, Samukai's armour and skull, two of its wraps, the helmet of Gondor, Loki's with its horns, those of the Rebel fleet troopers, a clone pilot, Star-Lord, the Jetpack Racer with its visor, the Mouth of Sauron, Chen and the Lady of Pain, the hats of the Monster Hunter, Tasha and Jay Garrick, Batgirl's cowl with its ponytail, the skirts of the Monster Hunter's and Scarlet Witch's coats, the skirts of Poison Ivy and of Nya, hers with its print, Poison Ivy's hair with its rose, the hair with a braid and ears of Arwen and Elrond, Two-Face's hair, Ahsoka's headdress with its stripes and crown, the patch on the Scarecrow's hat, the print of a shield, the lifting arm of M-Tron's Powerlifter with its hose, the wings and propeller of Agent Chase's jetpack with their stickers, and Sinestro's axe blade, all drawn from photos; some add to a part LDraw has. It must be our own drawing, never a shape from Stud.io.
One in two colours that differ from figure to figure is two files, as the wrap `4910.dat` and `4910wrap.dat`: an `also` gives the second its colour.
Delete it once ldraw.org has the part. One that lies around the neck, under the head, has a `raise` in `scripts/figures3d.yaml`: how far
the head goes up for it, on every figure that wears it. The builder notes it as `raised` in `index.json`, and the creator raises whatever head
and hat go with that piece, and no others.

### Two torsos, and metal

- `secondTorso: true` on a part puts a short torso on top of the ordinary one, as Jungle Garmadon has. Its arms hold
  things, and those of the torso below follow them (`armR2` and `armL2`). The figure also needs `raise: 24`, and a cape a `move` as far up.
  Jungle Garmadon has its ridges behind; with `turn: [0, 180, 0]` they are in front, as on his armour with four arms.
- `higherArms: true` on a part hangs a skeleton's second pair of arms from it, above the first: Samukai's are on the armour round his neck,
  which carries his lower jaw too. Without it they are held out behind the first pair.
- `metallic: [Flat Silver]` on a figure makes what has those colours look like metal paint, prints and all, as Zane's.

### A figure without a part list

BrickLink lists no parts for a few figures. `partList` on the figure gives them, each with its `id`, `colour` and `name` as
BrickLink would have them. A part it has no number for can have one of its own, with a `file` drawn by us, as `trn102a` has for his face.

Stan Lee (`stanlee01`) was never made, so there is not even a photo. His parts have numbers of ours, such as `3626pb0lee1`, and their prints are
only in `source_images/figures_3d/`, drawn by us after how he looks in the game. A number of ours needs a digit after the `pb`, or it is taken for a part without a print.
His hair is half white: `inside` can also colour what is `under` a line on both sides.

### Correcting a print

On `#/figures-3d`, *Fix*, *Textures: Show them* gives the front and the back of each part with a print
from a photo. Download one, correct it in any drawing program, and *Put back*: the model is built again
in some ten seconds, along with every other figure that has the same part. The picture may be larger
than it was, for a sharper print, but has to keep its shape. *Undo* deletes the corrected one.

- A side without a print, such as the back of most legs, comes as a sheet in the part's own
  colour, a little darker around the part. Draw on it to give that side a print.
- Corrected prints are kept in `source_images/figures_3d/`, named by part and side
  (`973pb2490c01-1.png` is the front, `-2` the back), and every build uses them before the photo.
- Prints that LDraw has are shapes and not pictures, so they are not there. Nor are arms, hands
  and hair.

**The print from the figure's picture.** Photos of loose helmets and heads are often taken from the side or from above, and
then the print lands beside its place. The figure's own picture is straight on, so `fromPicture` takes the front
from there. `box` is where the part's outer edges are in the original in `source_images/`: left, top, right and bottom, as if nothing
covered it. For a head under a hat, that is 26 units wide and 28 high, down to the top of the torso.

```yaml
"87610pb28": { file: 87610.dat, fromPicture: { figure: sw1486, box: [90, 4, 208, 124], asItIs: true } }
"3626pb1003": { fromPicture: { figure: sw0490, box: [86, 23, 160, 103], within: [86, 44, 160, 100], plain: true } }
```

`within` leaves out what hangs over it, such as hair, and with `plain` that gets the part's own colour. `turned` is for a head
that looks to one side, and `asItIs` keeps two colours apart that are almost the same. The picture shows only one face of a head
that has two: `back` says which of the two in the photo is the other (1 left, 2 right). `backTurned` and `backAbove` are for when that
one is seen from the side, or from above or below. If the picture is no good either, `mirrored: true` uses the half that the photo shows well for both.

**A photo too slanted to use.** Photos of loose legs and helmets are often taken from the side, and then the print
lands crooked. `straight: true` on the part leaves its photo alone: the front becomes a sheet seen straight on, like a
side without a print, and the print on it can come from the figure's own picture, which is taken from the front. Iron Man
Mk 25 (`sh0823`) has his helmet and legs that way. Three pairs of legs whose photo has a bad background have it too. The
two leg prints corrected before the legs were laid flat are in `source_images/figures_3d/slanted/`; they do not fit the
sheets of today, and nothing uses them. The picture is smaller than the photo, so it is less sharp.

`npm run figures-3d -- --textures njo0262` writes the same pictures to `figures-3d/textures/`.

## Checking a change

A correction to a part changes every figure that has it, so look at all that changed, not only the one that was meant.
`#/compare-3d`, under `npm run dev`, lists every figure whose model differs from what is live (`origin/main`; another
commit can be typed), with front, side and back before and after and what differs in magenta, the most changed first.
It says which old models were marked as right. Whether it got better is for the eye to say. To undo one, take back the
correction and build again.

It compares the model files only. A change to what a figure holds, its face in front or the code that draws it does not
show there.

## What a figure holds

`data/held-items.yaml` says which item is in each hand, by BrickLink ID: `njo0007: { left: katana }`. *Left* and
*right* are the figure's own. *Equip* on `#/figures-3d` changes it: choose an item for a hand by its icon, and the figure takes it, shows
what it does with it, and its line in the file is saved; *Undo* puts back what it had. Nothing has to be built. The items are models of their own, in
`assets/figures_3d/items/`, and the browser puts them in the hands (`src/lib/three/grips.js`), so they are wherever the
figures are: the details, Versus, the battle and the packs.

```bash
npm run held-items             # builds every item
npm run held-items -- katana   # only this one
npm run held-items -- --icons  # only draws the icons again
```

`scripts/itemIcons.py` draws an icon of each item after building it, straight from its model, to
`assets/figures_3d/items/<item>.webp`. They are drawn the same every time, so only what changed shows up in git.

What an item is made of is in `scripts/held-items.yaml`: parts by BrickLink's number and colour, and [how it is used](#with-a-weapon).
The same thing in another colour is a line under its `colours`. LDraw does not say where
a sword is held, but every LEGO handle is a bar of the same thickness, and every hand has a hole of that size.
`scripts/holding.py` looks for that bar in the part, turns what is heavier up and what sticks out to the front, and puts
things made of several parts together (`goes` in the file). A tile can have a `print`. If one is held by the wrong place, `grip`, or `turn` and
`move`, correct it. Shields have their handle across, so the hand that holds one turns at the wrist, and it stands upright.
What must not turn that way has `wrist: false`, and `wrist: 180` brings the palm down, as Iron Man's repulsors have it. A shield's `print` goes on its front, a tile's on its top. `hands: 2` says that it takes
both hands, like a bow; only the creator goes by it.

LDraw often has a part under a number of its own (BrickLink's 27393 is its 32643), so the keywords are looked through as
well. What it lacks is left out, unless `or` names a similar part. Shields are plain unless LDraw has the print.

Skeletons hold with the clip at the end of their arm, General Grievous holds the same in both hands of a side, and the droids say where their hands are in `grips.js`.

**A hose from the hand to the back**, like Condiment King's (`sh0488`), cannot be a stiff piece, since the arms move. The
item has a `hose` in `scripts/held-items.yaml`: LDraw's whip, where it leaves the item. `scripts/hoses.py` lays it out straight and puts it
in the item's model, beside the item. The figure has `hoses` in `scripts/figures3d.yaml`: where each goes into its back. The
site bends the hose between the two for every pose (`src/lib/three/hoses.js`), always as long as it is. Only whoever has both
gets to see it: in the creator, his guns without his bottles have no hoses. M-Tron's lifting arm (`col440`) has one too, drawn by us as a
straight piece; it is `stiff`, so it bows outwards instead of hanging down. So are the two of Agent Chase's jetpack (`agt004`), which come up
out of his back: LDraw's own ribbed hose has 20,000 triangles, too many to bend for every pose, so we drew a lighter one (`73590hose`).
Peter Venkman's (`dim016`) leaves the back of his wand, which he holds low, and would hang through the floor. It has `loops`: it goes round
behind him and to the side, never down. The one of Mr. Freeze with the ice gun pack (`sh0621`) is `springy`: a round loop between the
tube on his gun and the one on his pack. It has `back`, since its thin end is the one in the gun.

## Heads with two faces

Almost half of the figures have a face on the back of their head too, under the hair. The models have both, so the
browser only turns the head: `src/lib/three/faces.js` puts it in a group of its own, apart from what is worn on it. The build says
`"faces": 2` in `index.json` for heads that BrickLink calls *Dual Sided*, if both faces are on the model.

`data/faces.yaml` says for each which face is where, 1 being the front of the model and 2 the back:

```yaml
sh0024: { front: 2, fight: 1 } # Harley Quinn
```

- `front` is the one that is seen. It is 1 unless the file says 2, which is for those whose picture shows the other one.
- `fight` is the one it turns to when it attacks, blocks or is hit; it goes back a moment after. It is 2 unless the file says 1.
  When it cheers, it shows the one that is not for fighting.
- *Face in front* and *Face in fights*, under *Equip* on `#/figures-3d`, change it and save it. Nothing has to be built. The key
  F puts the other one in front.
- Under a closed helmet nothing can be seen of it, unless it has a visor that opens.
- The creator's icons of heads show the face in front. They are drawn again with the next build, or `npm run figures-3d -- --parts`.

One built from bricks has no hair to hide a second face under, so its head does not turn. `second` in its notes gives a brick the
print of the other face, or `plain`. The model has that brick twice in one place, and the site shows the one that goes with the move.
So Super Angry Kitty (`tlm091`) has the face of the Angry Kitty of another set when she cheers, who is otherwise the same bricks:

```yaml
tlm091: { bricks: { "3622pb059.dat": { file: 3622.dat, print: 3622pb059, second: 3622pb054 } } }
```

## Visors that open

A visor goes up for 5 seconds and stays shut for 20. It falls shut when its figure attacks, blocks or is hit, and opens when it cheers. This
belongs to the part, so it goes for whoever wears it, in the creator too, and no figure is named for it:

- `visors` in `scripts/figures3d.yaml` says which LDraw files are visors, where their pins are and how far they open:

  ```yaml
  "89159": { hinge: [9.5, -3], opens: 60 }
  ```
- The build puts the origin of that piece on its hinge and writes `opens` in the model, for every figure with the part.
- `src/lib/three/visors.js` turns whatever piece on a head has `opens`, and says when.

A visor opens if BrickLink counts it as a part of its own. One moulded on its helmet, like the Jetpack Racer's or a clone's, is the helmet, and
stays shut. One that is up on the real figure, as the Rebels' is, has `stays: true` in that figure's `parts`, with the `turn` and `move` that
put it there, so that it does not hide the face. For a new kind of visor, add its number to `visors` and build the figures that have it.

## Propellers that go round

The propeller of Agent Chase's jetpack (`agt004`) goes round for as long as he is on a stage. As with visors, this belongs to the part:

- `propellers` in `scripts/figures3d.yaml` lists the LDraw files that are propellers. Their axle has to go through the origin of the file, along z.
- The build puts the origin of that piece on its axle and writes `spins` in the model: which way the axle points.
- `src/lib/three/propellers.js` turns whatever piece has `spins`, and says how fast. It comes up to speed in half a second. For who
  asked for less motion, and in a pose held on the review page, it stands still.
- When the engine splutters, as in the `jetpack` stance, the propeller falters: it coughs, almost stops and catches again. The pose
  says how much, as `splutters` from 0 to 1.

For another propeller, add its number to `propellers` and build the figures that have it. It has to be a loose piece, as every brick of a build is.

## Thrusters that burn

Iron Man, War Machine, the Ultron Sentries, the masked Star-Lord and the Jetpack Racer hover and have a flame and a glow at their thrusters.
Nothing has to be built or listed for it: `src/lib/three/jets.js` finds them in the finished model. A see-through piece against
a sole is a thruster, with whatever see-through piece is under it, and so is a narrow upright one in the middle of the back. The colour
is that of the piece. `tests/jets.test.js` names everyone who has them, so a new figure with thrusters makes it fail until it is added there.

- A flame reaches the floor and no further. Whoever stands on their thrusters only glows, until they leave the floor. To make somebody
  hover, put them under `flying` in `data/personalities.yaml`.
- An item whose name ends in `repulsor` glows in the hand, and flashes when its owner attacks with it.
- They are lit when a figure comes on a stage and put out when it leaves or falls apart, so it is measured, and built out of its
  pieces, without them. With reduced motion they burn without flickering.
- Their hum is heard in the details of a figure and in Versus. It is made in `src/lib/sound.js`, and so is the blast of a repulsor.

## Lightsabers

Every item with `lightsaber` in its name in `scripts/held-items.yaml` glows, in `src/lib/three/sabers.js`: its see-through piece is
the blade, whose length and colour are read from the model. A new colour only needs its item.

- The light runs up the blade when the figure comes on a stage. As with thrusters, it is put out when the figure leaves or falls apart.
- A fast swing leaves a trail for a sixth of a second. It is drawn through where the blade really was, so every move has one without
  being told. `SLOW` and `FAST` say from what speed.
- With reduced motion the blade glows evenly.
- It hums in the details and in Versus. A blow has a sound of its own. If the game's recordings are there, both are theirs, and it is
  heard going out.

## Shots

A gun flashes at its muzzle and its bolt flies on until it is out of sight, twice in a `shoot`. What each gun shoots is in
`data/shots.yaml`: a coloured bolt, a bullet with a yellow flash, or nothing, for crossbows, fire hoses and the like. Under `figures` it says
who shoots something else than their gun does by itself, like the blue bolts of the clones. A change there needs no building.

- `src/lib/three/shots.js` finds the muzzle: it is the front end of the model, or the upper end with `use: hip`. Every item with `use: gun` or `hip` has to be in the file, or a test fails.
- When the shots go off is `SHOTS` in `src/lib/shiningItems.js`, for the picture and the sound. A test compares it with the move in `poses.js`.
- With reduced motion nobody attacks, so nothing is shot.
- The published site has a blaster and a gunshot made in code. With the game's recordings those are heard, at the same moments.

What thrusters, lightsabers and shots share is in `glow.js`, and which items give light in `src/lib/shiningItems.js`.

## The parts for the creator

`#/creator` puts a figure together from the parts of others. `scripts/figureParts.py` lists them, after every
`npm run figures-3d` or alone with `-- --parts`. It takes the finished models apart into headgear, head, torso, what is on the
torso, and legs, and counts parts that are the same in shape, colour and print as one. The result is in
`assets/figures_3d/parts/`: `index.json`, and an icon of each part. There are 1,640 parts of 462 figures. It takes some seconds, or
one or two minutes when all the icons have to be drawn.

In `index.json`, each slot has its parts by ID:

| Field | What |
| --- | --- |
| `figures` | Every figure that has the part. |
| `look` | The fingerprint of how it looks. If it changes, the icon is drawn again. |
| `front` | On a head: 2 if its second face is in front, as in `data/faces.yaml`. |
| `bare` | On a head in a shape of its own: it takes no headgear. |
| `clashes` | On something on the torso: the headgear it would go through. |

**The ID is the BrickLink ID of a figure that has the part**, and stays the same for as long as that figure has it, because
links and saved characters name it. Skeletons, battle droids, those with four arms and those built from bricks have other
joints, so they give no parts. Lord Business's cape is left out: it was made for his tall legs, and would lie under the floor on any other.

`createMixed` in `src/lib/three/figures.js` takes the parts from the models of those figures and hangs them on one set of
joints, so everything else, from the moves to the fall, works as for any figure. The feet decide where the floor
is, not a long cape. Only what reaches far below them, Dr. Octopus's arms, carries the figure instead.

## How a figure stands

While nothing happens, a figure stands in its own way. `data/personalities.yaml` says who has
which, by the character's name, or by BrickLink ID where one variant differs:

| Personality | What it does |
| --- | --- |
| `calm` | At ease: shifts its weight, looks round, scratches its head, shrugs. Everyone not in the file. |
| `rickety` | Falls to one side with its hips and to the other with its ribs, folds over, nearly goes over backwards, and its head spins all the way round. Skeletons, without being in the file. |
| `afraid` | Cowers and trembles with its hands at its mouth, looks over its shoulders, jumps back, and hides behind its hands. |
| `brave` | Fists on the hips and the chest out; a fist in the air, and points onwards. |
| `flying` | Hangs in the air with one knee up, banks to both sides, and darts off with a fist ahead. |
| `jetpack` | Hangs in the air with both hands up in front, steering, with legs that dangle; the engine splutters. For whoever holds the hoses of a jetpack. |
| `sinister` | Stands sideways and looks at you over a shoulder; reaches for you, rubs its hands and laughs. |
| `brute` | Low and wide; stamps, beats its chest and roars. |
| `hyper` | Never still: bounces, runs on the spot, taps a foot, darts to the sides. For speedsters. |
| `robot` | Moves one motor at a time, stops dead, and gets stuck now and then. |
| `waddle` | Rocks along from one short leg to the other, stops short, looks about and hops. For one built from bricks. |
| `wise` | Upright, hands folded: strokes a beard, raises a finger, bows. |
| `elastic` | An arm droops to the floor and is reeled in, the head goes up on a long neck to look round. For who stretches, without being in the file. |
| `still` | Does not move, like a statue. |

The movements are in `src/lib/three/personalities.js`: a function of the seconds that returns a
pose. *Try idle* on `#/figures-3d` tries any of them on any figure, without changing the file. With reduced
motion nobody moves.

- Those that act are a list of poses, `[takes, stays, pose]`, which `actOut` in `motion.js` goes through: the body goes first, the arms and the hands
  follow, and each swings a little too far. Only small movements go on meanwhile.
- `joints.js` decides how far each joint really goes, whatever a pose asks. **The neck never comes apart:** a head turns freely, but nods 8° at
  most, about the neck and pressed onto it. The rest may cheat: `chest` bends a figure at the waist, arms go sideways, legs spread. A test goes
  through every stance and move to see that the head stays on.
- Bigfigs such as the Hulk, and some droids, have arms that are part of the body, so theirs do not move; the waist and the legs have to tell it.
- *Timing* on `#/figures-3d` holds each pose for two or three pictures of a film, as in a brickfilm (`src/lib/figureTiming.js`). The browser remembers it
  for every page. The site itself is `smooth` until `TIMING` there says otherwise: fast blows and turns take only a few tenths of a second, and are easier to follow like that.

- A move is a list of poses in `poses.js` with the moment each is reached. The figure swings through them in the same way, and hops back. **A blow
  lands 0.3 seconds after it began**, because the sounds and whoever falls by it on Versus go by that. Guns go off by `SHOTS` in
  `shiningItems.js`, repulsors by `GOES_OFF` in `jets.js`; the tests see to both. Whoever is hit staggers, and whoever comes on the board lands with a fist on the floor.

### Figures that stretch

`data/stretchy.yaml` says who stretches, and with which attacks. It works on any model with hands, and nothing is built again: the pieces themselves are drawn
out (`src/lib/three/lengthen.js`), so an arm is still that arm, as thick as ever, and a leg still that leg.

- A pose says how far with `stretchR` and `stretchL` (a place, from where the arm would have the hand), `growR`, `neck`, `longR` and `squash`. Any other
  figure takes no notice of them. `src/lib/three/stretch.js` reads them.
- Only a band of each piece gives, so shoulders, cuffs, faces and feet keep their shape (`ARM`, `LEG`, `STEM`). On a leg it is right above the foot, below most
  prints: a print in the band is stretched with it.
- The neck is the stem below the head, which is in the torso until it stretches. Its ends stay in the torso and under the head, so the head never leaves
  its neck; the tests see to that in every move. A head without a stem does not go up.
- Attacks, for empty hands: `snap`, `whip`, `hammer`, `clap`, `stilts`. Those with one side are written for the right, and `SIDED` in `poses.js` makes
  the twin for the left (`snapLeft`). A weapon goes first.
- They also go flat to guard (`splat`), and have their own hit, cheer and arrival. While they stand, the head goes up to look round.
- Their pieces are cut finer when the figure is made, so they have about four times the triangles; all others keep theirs.
- To see it: `#/figures-3d` under `npm run dev` plays every move on any figure, and `docs/prototypes/stretch/index.html` on one of our own, at quarter speed
  if asked.

### With a weapon

Somebody who holds a weapon stands ready to use it instead, unless told otherwise, and fights, blocks and cheers with it. The item decides
how: each has a `use` in `scripts/held-items.yaml`, which `npm run held-items -- <item>` takes to the site. Without one, nothing is built:

| `use` | Stands | Attacks |
| --- | --- | --- |
| `blade` | En garde, light on its feet: steps closer, raises it high and cuts, looks behind. | Cuts from high to low, stabs in one long lunge, kicks from a leap. |
| `gun` | Aims to one side and the other, ducks, and waits with the barrel up. | Shoots twice, from its place, thrown back each time; then the barrel goes up. |
| `hip` | A gun that goes through the hand like a sword, so it is level with the arm back: low at the side. It kicks, and drags its owner from side to side. | Shoots twice from the hip, from its place, and can hardly hold it. |
| `bow` | Takes an arrow from the back, draws, lets go, and looks where it went. | Draws to the cheek and lets go, from its place. |
| `polearm` | A sentry with it upright: looks about, leans on it, and lowers the point. | Stabs, sweeps. |
| `double` | A blade at each end: low and wide behind it, whirls it, and turns right round. | Drives it into them like a wheel, turns round low with it. |
| `heavy` | With it over the shoulder: axes, hammers, scythes, whips. It weighs: nearly falls over backwards, and wipes the forehead. | Leaps and smashes, cuts. |
| `magic` | Conducts with both hands, gathers it low, and lets it loose. | Gathers it behind the head and lets it go, from its place. Two hands full of light push straight ahead. |
| `throw` | Spins it in the hand, pretends to throw it, and hides it behind the back. | From its place, and it leaves the hand: batarangs and shuriken one after another (`volley`), a boomerang comes back and is caught (`fetch`), anything else goes in a high arc and the next one comes from behind the back (`throw`). Dynamite goes off where it lands. |
| `shield` | Behind it, for who has nothing else: peeps out on both sides, knocks on it, shows itself. | Rams them with the shoulder and shoves, kicks. |
| `none` | No weapon, such as a cup: its owner stands in their own way. | As with empty hands: a jab and a punch, a kick, and for ninja spinjitzu. |

- They cheer by what they hold too: `raise` thrusts a blade, a bow, a hammer or an axe into the sky, `hoist` thumps the floor twice with a spear and lifts it
  over the head, `flourish` whirls a blade with two ends overhead, and `salute` goes to attention with a gun up. All others leap for joy (`cheer`). A ninja built
  from a pack does `twirl` instead, which ends on one leg. The show of a pack looks at whoever it built for 2.3 seconds (`ADMIRE` in `BuildShow.jsx`), so a cheer has to be shorter.
- With two different weapons they fight with the right one, unless that is only a shield.
- Each can stand in its own way instead: *Stands by its* on `#/figures-3d` chooses between `weapon` and `personality`, and saves it as `idle`
  in its line of `data/held-items.yaml`. The flying ones keep flying unless it says `idle: weapon`. That is only for while nothing
  happens: attacks, blocks and cheers always go by what they hold.
- Whoever has no arms to move, like the battle droids, ignores it.
- General Grievous has moves of his own, `four-blade`, as long as he has a blade on each side. He prowls, bowed, crouches and rears up with the outer
  blades going round, and then has to cough. He attacks with `buzzsaw` (step by step, lower each time, with the outer blades as saws: `whirls`),
  `crosscut` (all four open like claws, shut, and torn open again) and `pounce` (leaps, and lands like a spider); blocks with `cage`, and cheers with `gloat`, where he laughs
  until he coughs. These are marked `four` in `poses.js`, where `stalk` keeps his feet on the floor however far he bows, also between two poses. With anything else in his hands he does what others do with it, with his first arms.
- The stances and which moves belong to a `use` are in `src/lib/three/weapons.js`; the moves themselves are in `poses.js`, marked
  `weapon`. All are drawn for the right hand: `wield` in `poses.js` mirrors them for the left, does the same with both
  arms for a weapon in each, and keeps a shield in front.
- To try one on a figure, give it such an item on `#/figures-3d`. That is saved, so press *Undo* afterwards.

## In the battle

`BattlePage` keeps the rules, the hand and the log; only the board changes, and *Flat board*
/ *3D board* switches between the two at any time. What it shares with the packs is in
`src/lib/three/`:

- `figures.js` loads models and makes the standing cutouts.
- `poses.js` has the poses and the moves, as angles per bone; `motion.js` goes from one pose to another, and `joints.js` puts them on a figure.
- `hoses.js` bends the hoses from the hands to the back.
- `jets.js` has the flames of thrusters and the flash of repulsors, `sabers.js` the glow and the trail of lightsabers, `throws.js` what is thrown: which item is thrown in which way (`THROWN`) and how each flies (`FLIGHTS`), `shots.js` what guns
  shoot, and `glow.js` what they all need.
- `stage.js` is the scene: camera, light, moving, falling apart. The review page uses it too. `walk.js` is how somebody gets from one
  place to another on it, and `bricks.js` draws plates, tiles and studs in code; only the [arena](arena-3d-proposal.md) uses those two.
- `pace.js` says when `stage.js` draws (see below), and `roomLight.js` makes the light that the figures reflect.
- `build.js` builds a figure out of its pieces.

`src/pages/battle/three/Board3D.jsx` turns what happens in the fight into moves, and lays the
labels over it.

## How often it is drawn

Drawing a figure is what costs a slow computer most, so a stage does it only as often as it can be seen (`pace.js`):

- every time the screen is, during a move, while something flies, and while it is turned by hand;
- 30 times a second while the figures only stand there;
- not at all while nothing changes: the animations are paused, something is scrolled, a figure has just come (`rests`), or the
  system asks for less motion. A figure in the middle of something finishes that first.

So **whatever changes the scene from outside has to say so**, or it is not seen: `stage.wake()` has it drawn once more, and a
listener of `onFrame` that is moving something returns true until it is done. A stage with `saves: false` draws all the time, as
on the review page and when a pack throws something out.

The first figure needs shaders that take the graphics card up to half a second. `stage.prepare(figure)` asks for them in the
background; without it the page stands still meanwhile. The stage of the details is kept when it leaves the page, for the next time.

## In the details of a figure

`src/components/FigureModel.jsx` shows the model over the cutout once it has loaded, and
`src/lib/figureView.js` remembers whether the 3D view is on. See
[ui-design.md](ui-design.md#figure-details).

## In Versus

`src/components/FighterModel.jsx` is one of the two figures. Its canvas stays when the next pair
comes; only the figure on it changes. See [ui-design.md](ui-design.md#play-versus).

## In the packs

`src/pages/packs/BuildShow.jsx` plays before a Legendary card is turned over, and before a Gold
one that has a model: the open pack throws the pieces on the floor, further apart the larger the figure is, and
they fly up and click together from the feet to the hair; the order is by bone, in `build.js`. `CanisterShow.jsx` throws a canister.
Both are a `ThrowShow.jsx`, which moves the wrapper; `pour.js` has the light under it, and `src/lib/throwShow.js` says when.
See [ui-design.md](ui-design.md#packs) for how it sits in the reveal. The *build* move on
`#/figures-3d` plays it for any figure without the wrapper, and so does the creator.

## Minikits

A minikit is a small model of bricks that comes in ten pieces ([how it is shown](ui-design.md#packs-minikits)).
Build it in Stud.io, 30 to 70 bricks with its front to the front, and make ten submodels of it. The name of each is
its number and the side it comes from, as you look at the front:

```
1 below    2 above    3 left    4 right    5 front    6 back    …    10 above
```

Any side can be used as often as you like. Start with what the rest stands on. Then:

```bash
npm run minikits -- "C:/Users/me/Downloads/delorean.io"
```

- It makes `<name>.glb`, with a node for each group, its icon, and its line in `index.json`, all in `assets/figures_3d/minikits/`.
  The list of parts is kept in `scripts/minikit-builds/`. Without a file it builds all of those again.
- It prints how many bricks each group has. Similar sizes look best.
- A file is refused if a number is missing, there twice or above 10, if a side is not one of the six, if a brick is in none of the
  groups, if it has fewer than ten bricks, or if there is a minifigure in it. It says which.
- If no submodel has a number, the groups are made by height, from the floor up (`scripts/minikits.py`). That is for a first
  look: it knows nothing of a wheel or a door.
- Parts and prints come from ldraw.org as for a [figure built from bricks](#a-figure-built-from-bricks), and their authors are named under the gallery.

The 36 of *LEGO Star Wars: The Complete Saga* were not drawn in Stud.io. Their bricks were matched by shape to the models in the game, and their
groups, the order of these and the sides they come from are the game's own. Only the lists of parts are here: nothing of the game's own models is.
To correct one, open its list in `scripts/minikit-builds/` with Stud.io, and give the corrected file to `npm run minikits`.

Then add it to [`data/minikits.yaml`](data-model.md#minikits). `npm test` checks that everything it needs is there.

The row and the show are drawn by `src/lib/three/minikits.js`.

### Their canisters

What a pack throws out is a model too, in one piece: `npm run canisters -- <file>.io` makes it, with its picture, in
`assets/figures_3d/canisters/`, and keeps its list of parts in `scripts/canister-builds/`. Without a file it builds all of those again.
Then name it as the `canister` of a pack in `data/cards.yaml`. `src/lib/three/canister.js` hangs it in the air and turns it.

Two of their parts are ours, in `scripts/figures3d-parts/`: `3941bat.dat`, the round brick with the bat on it, and `3835mast.dat`, LDraw's
axe with a shorter handle, which is the mast of the ship in the bottle. The ship is at 58% of its size, or it would not fit in there.

## Scenery of the arena

What stands on the [3D board of the arena](arena-3d-proposal.md) is a model of real parts too: `npm run scenery -- <file>.io` makes it, in
`assets/figures_3d/scenery/`, and keeps its list of parts in `scripts/scenery-builds/`. Without a file it builds all of those again.
Those there now were drafted as lists, without Stud.io. To correct one, open its `.ldr` in Stud.io and give the file back.

- **It fits on 6 by 6 studs,** with its front to the front. Leave a stud free around a house: the signs lie there.
- **Each layer is a submodel,** which starts at its own floor. The board puts them on top of each other and takes them off as they break.
  Their names are in letters and hyphens, and a brick in none of them is refused.

| Model | Its submodels | Height of each |
| --- | --- | --- |
| `house`, `adobe`, `cabin`, `shrine`: the houses on grass, sand, snow and stone | `ground`, `storey` for every health above the first, `roof`, and `roof-gold` for the one to protect | 4 plates |
| `mountain`, and `mesa` on sand | `foot`, `peak` until the first hit | 3 plates |
| `camp` | `foot`, `middle`, `top`: one for each health | 3 plates |
| `trees`, `rock`, `golden-weapon` | `whole` | |

`src/pages/arena/three/models.js` draws them, and which stands where is `modelsOf` in `scenery.js`. Until a model has loaded, bricks drawn in
code stand in for it. A build leaves them out, like the arena.

Where the network needs a proxy, Node asks for the parts through it only with `NODE_USE_ENV_PROXY=1`.

## What is not right yet

[figures-3d-gaps.md](figures-3d-gaps.md) lists every figure that lacks a piece, has another one
in its place or has no model, with the BrickLink number of each part to look for and what to do
once there is a solution. `npm run figures-3d` writes it again at the end, from what the builder
noted; `npm run figures-3d:gaps` writes only the list. `#/figures-3d` shows the same notes beside
each model.

What the builder cannot know has to be [marked by hand](#correcting-a-figure).

LDraw keeps growing. To look for a part again, delete its entry in `ldraw-search.json` and
its line in the corrections file.

## Not built yet

**Arrows, spells and thrown things that fly.** Only guns shoot something that is seen. Any other weapon only moves with the hand that holds it.
