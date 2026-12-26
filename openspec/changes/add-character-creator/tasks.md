# Tasks

`refactor-figures-3d-page` has to be merged first.

## 1. Say which items need both hands

- [x] 1.1 Add `hands: 2` to the 13 items in `scripts/held-items.yaml`, and explain it in its comments
- [x] 1.2 Check the value in `scripts/fetchFigures3d.js`, and write it to `items/index.json` in `build_item`
- [x] 1.3 Build those 13 items again
- [x] 1.4 Check: the index has `hands` for 13 items, and their models and icons did not change

## 2. Put a figure together

- [x] 2.1 Take the second half of `createModel` out into a function of its own
- [x] 2.2 Write `createMixed(recipe)`, with the floor decided by the feet
- [x] 2.3 Check on a page with fixed recipes: Yoda's head, the Chess Queen's skirt, a short figure with a long cape, Dr. Octopus's arms. Each stands, attacks, falls and is built
- [x] 2.4 Check that the figures in the details, Versus, the battle and the packs are as before

## 3. List the parts

- [x] 3.1 Write `scripts/figureParts.py` from the two prototypes: split, compare, clashes, `index.json`. Leave out Lord Business's cape
- [x] 3.2 Keep the ID a part already has, and draw only the icons that changed
- [x] 3.3 Run it at the end of `npm run figures-3d`, and add `-- --parts` to run only this
- [x] 3.4 Commit the icons, one commit for each slot
- [x] 3.5 Check: a second run changes no file, and `index.json` has about 1,630 parts of 460 figures (1,649 of 462: two figures were added since)

## 4. The rules

- [x] 4.1 Write `src/pages/creator/recipe.js`: choose, block, random, undo, and to and from a link
- [x] 4.2 Test it: a bow empties the other hand, Yoda's head blocks headgear, Undo brings back what was taken off
- [x] 4.3 Test 1,000 random characters: none breaks a rule, none has a clash, and the locked slots stay
- [x] 4.4 Test a link: there and back is the same, and an unknown part is reported

## 5. The page

- [x] 5.1 Move `ItemIcon.jsx` and `itemShelf.js` to where the site can use them
- [x] 5.2 Add the `creator` route under Play, loaded only when opened
- [x] 5.3 Build the slots, with their locks and the reason when one is blocked
- [x] 5.4 Build the figure, its moves, *Build it* and the credits
- [x] 5.5 Build the parts: search, "Nothing" where it is allowed, and the kinds for items
- [x] 5.6 Add Random and Undo
- [x] 5.7 Check at 1440, 1100 and 390 px, with the keyboard alone, with less motion, and without 3D

## 6. Keep and share

- [x] 6.1 Save, open, rename and delete characters in the browser
- [x] 6.2 Copy a link, and open one without touching what is saved
- [x] 6.3 Check: reload, another browser, a link with a wrong part, and storage blocked
- [x] 6.4 Update `docs/ui-design.md`, `docs/figures-3d.md`, `CLAUDE.md` and the `minifigures` skill
- [x] 6.5 Run `npm run build`, and check that the other pages do not load three.js or the parts list
