# Design: Character creator

## What was checked

`prototype/parts.py` split the finished models into parts, found the equal ones and drew their icons, and `prototype/clashes.py` compared headgear with capes and armour. Characters put together from
its output are in `mixed-characters.jpg`, and a sample of the icons in `part-icons.jpg`. All of it was done offline, not in three.js.

| Question | Found |
| --- | --- |
| Do the joints match? | Yes. In the 472 models with a minifigure's joints, each joint has one place and one turn. |
| Which cannot take part? | 12 of those: ten lack a head, a torso or legs of their own (R2-D2, Hulk, Gollum...), and two are battle droids. 460 stay. |
| How many parts? | 1,633 different ones in five slots. |
| Heads that are not a plain head? | 17. The owners of 11 wear nothing on them, such as Yoda, Chewbacca and C-3PO. |
| Do headgear and capes clash? | In 17% of random pairs they cut into each other more than in 95% of the real figures that wear both. |
| How heavy are the icons? | 2.3 MB. Drawing all took 100 seconds on two cores. |

## Decisions

### A character is a recipe

```js
{ name: "Kai the Jester", headgear: "cas512", head: "dim017", torso: "njo0009", back: "sh0329", legs: "coltlbm03", right: "green-bow", left: null }
```

A part is named by the BrickLink ID of a figure that has it, as everything else in the project is. Building a model again does not break
a saved character. The link holds the same: `#/creator?head=dim017&torso=njo0009...`. A part that no longer exists is left out if the slot
may be empty, and otherwise replaced by the first in the list, and the page says so.

### Put together in the browser

`createMixed(recipe)` in `figures.js` loads the models of the owners, which the cache there already keeps, and moves nodes between them:

1. Take the torso's model. Remove its head, hips and everything named `torso-<n>`.
2. Hang the other head from it without its `head-<n>` pieces, then the hips with the legs.
3. Add the `head-<n>` pieces of the headgear and the `torso-<n>` pieces of what goes on the torso.
4. From there on it is a figure like any other: `standUp`, `putInHands`, `weaponOf`.

The second half of `createModel` becomes a function both use. Since the result has the same bones and names, the poses, the moves, the fall and the
build animation should work as they are.

*Not chosen:* a file for each part. It would add about as much as the models weigh now, 47 MB, and 1,600 files to save a visitor some of the 100 KB per part.

### Where the floor is

`standUp` puts the lowest point of a model on the floor. 43 of the 121 things on the torso reach lower than short legs do, so Yoda's
size with a long cape would float. In a mixed figure the feet decide instead. Two things reach below ordinary legs.
Dr. Octopus's arms carry whoever wears them. Lord Business's cape, made for his very tall legs, would lie far under the floor, so it is left out of the list.

### The rules

They live in `recipe.js`, plain functions without React or three.js, so `npm test` covers them.

- **Both hands.** An item with `hands: 2` empties the other hand, which stays blocked while it is held. Undo brings both back.
- **Heads with a shape of their own.** The 11 whose owners wear nothing block the headgear. What was worn comes back with an ordinary head.
- **Clashes are allowed by hand**, since cutting through a little is part of the toy. Random avoids them.

### Two-handed items

`hands: 2` goes in `scripts/held-items.yaml` and from there to `items/index.json`. It belongs to the item and not to its `use`: seven figures carry a
polearm with a shield, and the double axe is held with one as well. To start with, these 13:

| | |
| --- | --- |
| Bows | `bow`, `black-bow`, `bow-dark-grey`, `green-bow`, `reddish-brown-bow`, `slingshot` |
| Double blade | `double-lightsaber-red` |
| Large hammers | `large-hammer`, `dark-bluish-gray-large-hammer` |
| Scythes | `scythe`, `golden-scythe` |
| Long guns | `rifle`, `long-blaster-rifle` |

No figure in `data/held-items.yaml` holds one of them together with something else, so the rule contradicts nothing there. Still, only the creator applies it.

### The parts list

`scripts/figureParts.py` reads the finished models and writes `assets/figures_3d/parts/`:

- `index.json`: for each slot, the parts with the figures that have them. A head says if it blocks headgear, and each thing on the torso lists the headgear it clashes with.
- `<slot>-<id>.webp`: the icon, drawn by the renderer of `itemIcons.py`. What goes on the torso is seen from behind.

It draws again only what changed, so building one figure stays quick. The ID in a file name is the one already in use, if that figure still has the part.
Otherwise adding a figure would rename icons.

*Clashes:* the surfaces of both are laid on a grid of 0.05 units, and the share of cells in common is compared. Above 0.12 it is a clash: that is
where 95% of the real figures stay below.

### Random

It copies which slots are filled from a real figure chosen at random, so about four in ten wear something on the torso, as in the collection. Then it fills each
from all its parts. Locked slots stay, and the rest obeys the rules above.

### How it stands

By what it holds, as every figure. With empty hands it stands as the owner of its head does, from `data/personalities.yaml`: Joker's head brings Joker's manner.

### The page

- Three columns: slots, figure, parts. Under 1100 px the figure comes first, then the slots as a strip of icons, then the parts; the
  figure stays in sight while the parts scroll. *Undo* and *Saved* move to its corners, the lock beside the slot's name, and the name is asked for when saving.
- The parts are named after their owner and searched by character, label, ID and theme. Hands use the search and the kinds of the item picker.
- `ItemIcon.jsx` and `itemShelf.js` move out of `src/pages/editor/`, which is not part of the site.
- `FigureCredits` goes under the figure: the licence of the LDraw parts asks for it.
- On a browser that cannot draw 3D, the page says so and shows nothing else.

## Risks

- **Prints from photos.** `docs/figures-3d.md` says they are not free material and are published for personal use. This page makes it easy to share
  new figures with them. It only shares links, not pictures, which keeps that as it is now.
- **Large pushes fail.** The icons go in one commit for each slot, about half a megabyte each.
- **A phone's data.** Random loads up to five models, about half a megabyte. It waits for the last ones to arrive before asking for more.
- **Not run in three.js yet.** Group 2 comes early for that reason: it tells at once if something does not fit.

## Open questions

1. Are the 13 two-handed items right? The halberd, the shovel and the crossbow are the doubtful ones, and are left out.
2. Should the owner's own figures be marked in the list, or is every part the same here? The plan treats all the same.
