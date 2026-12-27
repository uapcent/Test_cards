# Proposal: Add a character creator

## Why

The 3D figures are already made of separate parts, and 472 of the 493 models have every joint in exactly the same
place. So a head from one figure fits the torso of any other with nothing to adjust. What is missing is a page to do it on.

![The page as proposed, with real parts](mockup.jpg)

The mockups use real parts, names and counts. The figure was put together and drawn offline from five finished models and a bow.
More of them are in `mixed-characters.jpg`, and [on a phone](mockup-phone.jpg) the figure stays above the parts.

## What Changes

- **A new page**, *Creator*, under Play, for every visitor. It is a toy: nothing made there enters the collection, the packs or the battles.
- **Seven slots**: headgear, head, torso, on the torso, legs, right hand and left hand. Each is filled by picture, from parts that exist.
- **Two-handed items**: some weapons block the other hand.
- **Random**, with a lock on each slot, and undo.
- **Keep and share**: characters are saved in the browser, and a link carries the whole recipe.
- **A parts list** with an icon of each part, made by a script from the finished models.

| Slot | Different parts | What goes together |
| --- | --- | --- |
| Head | 409 | |
| Headgear | 342, or nothing | Everything one figure wears on its head, so hair and helmet never clash |
| Torso | 432 | With its arms and hands, whose colours belong to the print |
| On the torso | 120, or nothing | Cape, armour, backpack, wings: again all one figure wears |
| Legs | 329 | Hips and both legs, with skirts and tails |
| Each hand | 200, or nothing | The items of `scripts/held-items.yaml` |

These come from 460 figures. Two parts count as one only when they are identical, so a few look the same: the plain black legs, for one.

## Capabilities

### New Capabilities

- `character-creator`: putting a figure together, at random or by hand, and keeping and sharing it
- `creator-parts`: which parts there are to choose from, and their pictures
- `two-handed-items`: which items need both hands

### Modified Capabilities

None. The 3D figures page keeps letting any two items be held.

## Impact

- **Needs** `refactor-figures-3d-page` first: its icon renderer, item list and item icons are reused.
- **Code**: a new `src/pages/creator/`, `src/lib/three/figures.js` (put a figure together from several), `src/lib/router.js`, `src/App.jsx`.
- **Scripts**: a new `scripts/figureParts.py`, run at the end of `npm run figures-3d`; `hands` in `scripts/held-items.yaml`.
- **Files**: about 1,630 icons, 2.3 MB in all, and a list, in `assets/figures_3d/parts/`. The assets are 87 MB today.
- **Visitors**: three.js and the parts list are loaded only on this page. A character needs up to five models, about 100 KB each.
- **Dependencies**: none added.

## Out of scope

- Changing colours. Only parts as they are.
- Skeletons, droids, figures built from bricks, and a few without a head, torso or legs of their own: 33 models. Also the 25 figures without a model.
- Characters in the collection, the roster, the packs, Versus or Battle.
- Poses for holding something with both hands. A two-handed weapon is still gripped by one.
- Choosing arms, hands or single legs apart, and wearing headgear from two figures at once.
