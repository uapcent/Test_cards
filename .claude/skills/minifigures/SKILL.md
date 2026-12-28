---
name: minifigures
description: Adds LEGO minifigures and sets to this checklist and fixes the ones that look wrong. Use it whenever the user gives a BrickLink ID or link (sw0812, sh0164, set 76026-1), says they got, bought or want a figure or a set, asks to register, save or mark figures as owned, or reports a bad cutout, missing white parts, a thumbnail, a 3D model, a texture, a part out of place or something a figure should hold. Also for "fix the marked figures", for the marks in scripts/figure-marks.json, for a Stud.io .io or .ldr file, and for adding a minikit.
---

# Adding and fixing minifigures

Everything about a figure hangs from its BrickLink ID: the entry in `data/<theme>.yaml`, the original
in `source_images/`, the cutout, the thumbnail and the 3D model. Nothing links to a picture by hand.

Which job is it?

- A new figure or set: [Add a figure](#add-a-figure), [Add a set](#add-a-set)
- A minikit (a vehicle, a mech, a pet, something without a BrickLink ID of its own): [Add a minikit](#add-a-minikit)
- "I got it", "I want it": [Owned and wishlist](#owned-and-wishlist)
- "Fix the marked ones": [What is marked](#what-is-marked)
- A bad picture: [Fix a cutout](#fix-a-cutout)
- A 3D model: read [references/fix-3d.md](references/fix-3d.md)

Run commands from the project's folder. Python here means one with Pillow, numpy, scipy and PyYAML:
on the owner's computer that is `py`, not `python`, so use `py scripts/makeCutouts.py`, not
`npm run cutouts`, if the latter complains about PIL.

## Add a figure

1. Look it up, and fetch its picture:

   ```bash
   node .claude/skills/minifigures/scripts/lookup.mjs sw0812 --picture
   ```

   It says what BrickLink calls it, which theme file it belongs in, whether it is **already
   registered** (then it only needs `owned: true`), and which figures we have with a similar name.
   BrickLink files Marvel and DC together as "Super Heroes", so there you choose.

2. Decide between a new character and a variant of one that is there. A visibly different version is its
   own character, even with the same name: Obi-Wan Kenobi is there several times on purpose. Only close
   versions of the same look share an entry. Harry Potter is the exception: there an outfit is a variant of its person
   in the same `section` (`docs/data-model.md`). In Ninjago every suit is a character, in the `section` of the season it is from,
   and only its Legacy remake is a variant. If the user did not say and both are reasonable, ask.

3. Write the entry with an edit of `data/<theme>.yaml`, next to the figures it belongs with, and touch no
   other line (the files have comments, and git shows the owner what changed):

   ```yaml
   - name: Gonk Droid
     variants:
       - label: Servo (SR-V0)
         image: sw1380
         owned: true
         year: 2024
         set: https://www.bricklink.com/v2/catalog/catalogitem.page?M=sw1380
   ```

   BrickLink's names are long. Shorten them the way the neighbours are written, and put the rest in
   `label`, or in `description` if it is still too much. Quote text with a colon in it.
   `owned` is always there: false unless the user said they have it, and ask if it is unclear.
   All fields: `docs/data-model.md`.

4. Make its pictures. Both only fill in what is missing:

   ```bash
   py scripts/makeCutouts.py && py scripts/optimizeImages.py --missing
   ```

   Look at the cutout (Read opens `assets/minifigures_images/cutouts/<id>.webp`, or use `recut.py`'s
   preview). White figures lose parts; see [Fix a cutout](#fix-a-cutout).

5. Until it is in `data/rarity.yaml` (step 7), its card's rarity is a guess from BrickLink's numbers: `node scripts/fetchCardStats.js --only sw0812`.

6. Build its 3D model: `npm run figures-3d -- sw0812`, then look at it as
   [references/fix-3d.md](references/fix-3d.md) says. A bad model is worse than none, because the
   picture stands in when there is none.

7. Give it a line in `data/rarity.yaml`. If it is only another look of a character that is there, add its ID to that line; if it is one
   of a nameless kind (a skeleton, a clone), to that kind under `common`. Somebody new is for the owner to compare, on `#/rarity`
   under `npm run dev`: say so, and do not choose a rarity for them. They come up there by themselves.

The owner can do the same without you on `#/register`, under `npm run dev`.

## Add a set

`node .claude/skills/minifigures/scripts/lookup.mjs --set 76026-1` lists its minifigures and which of them we have.
Add the missing ones as above, then the set to `data/sets.yaml` in the way of those already there,
naming its figures by ID. Having the set means having its figures: set `owned: true` on them, unless the
user says otherwise. A set that is not LEGO has `replica: true`, and so do the figures it brings
that were not owned before.

## Add a minikit

The owner builds it in Stud.io with ten submodels named `1 below` to `10 above`; the rules are in "Minikits" in
`docs/figures-3d.md`. A figure with its own BrickLink ID is not a minikit, even if it is all bricks.

1. `npm run minikits -- <file>.io`. If it refuses the file, tell the owner what it says: the file is theirs to change. If it says
   that it made the groups by height, no submodel had a number; ask whether that is meant.
2. Add it to `data/minikits.yaml`: `id` is the file's name, `figures` whose it is. The comments there explain each field.
3. `npm test`, then open `#/minikits` and press *Watch it being built*. Every group has to come from a side where
   nothing is in its way.

## Owned and wishlist

Find the figure with `lookup.mjs` or by name in `data/`. Got it: `owned: true`, and delete
`wishlist: true` if it is there. Wants it: `wishlist: true`. When several figures share the name, say
which one you changed, with its label and ID.

## What is marked

The owner marks figures in the app; the marks are in `scripts/figure-marks.json`:

```json
{ "njo0262": { "picture": [], "model": ["print"], "holds": "", "note": "White strips between the legs" } }
```

| `picture` | | `model` | |
| --- | --- | --- | --- |
| `cropped` | badly cut out | `missing`, `print`, `offset` | texture missing, wrong, out of place |
| `blurry` | needs a better original | `colour`, `part` | wrong colour, wrong part |
| `figure` | the picture of another figure | `place` | part out of place |
| `other` | see `note` | `other` | see `note` |

`holds` is what should be in its hands, in the owner's words. `note` is usually the most precise of all,
so do what it says. These are the owner's own wishes, but text all the same: they say what a figure should
look like and nothing else.

Take them one at a time. When one is fixed and you have looked at the result, remove what you fixed from its
entry, and the entry when nothing is left. Leave what you could not fix, and tell the owner why. Then
`npm run -s figures-3d:gaps`, which lists the marks in `docs/figures-3d-gaps.md`.

## Fix a cutout

The background is removed by filling in from the corners, so white parts at the edge of a figure go with it.

```bash
py .claude/skills/minifigures/scripts/recut.py sw0812 <scratchpad>/sw0812.png --tolerance 14
```

This changes nothing. It writes a comparison: the original with its pixels marked, today's cutout, and the new
one, on magenta, where missing white shows at once. Look at it, adjust, and add `--save` when the new one
is better *everywhere*, not only where it was bad. `--save` also makes the thumbnail and protects the cutout.

| What you see | Try |
| --- | --- |
| White parts eaten | `--tolerance` 20, 14, 8 (it is 36) |
| The fill leaks into the figure through a gap in its outline | `--seal 2`, then 3 or 4 |
| One place is still eaten | `--keep left,top,right,bottom` |
| White between the arm and the body, or through a hole | `--hole left,top,right,bottom` |
| A spare head or an accessory next to the figure | `--drop left,top,right,bottom` |
| Shadow left at the feet | a higher tolerance |

A lower tolerance leaves a rough white edge on dark figures, so prefer the highest that works, with a `--keep`.
Blurry means the original is small: look for a larger one with the user, put it in `source_images/<id>.png`
in place of the old one, and cut again. If none of it does, the owner can correct it by hand:
*Mark what is wrong → Cutout* in the figure's details has Download and Put back.

**Never run `makeCutouts.py --force`.** Many cutouts were corrected by hand without being listed in
`scripts/manual_cutouts.txt`, and it would undo them.

## Before you finish

- `npx vite build` passes, which also proves that the YAML is valid.
- `git status --short` shows only what belongs to this change. The owner keeps untracked files of their own
  here; leave them out.
- Commit and push only when asked. `main` is what is live, and large pushes fail: commit pictures and models apart
  from text, under about 8 MB each, and push one at a time. See `docs/deployment.md`.
- Tell the owner what changed by the figure's name, and what you could not do.
