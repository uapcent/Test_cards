# Plan: the characters of the LEGO Harry Potter games

Steps 1 to 7 are done: all 186 figures are in, with every outfit, and all as not owned. Step 8, the sets, is not started.
Still for the owner: the rarity of the new people, on `#/rarity`, and which of the figures they have. Eight keep their picture,
because LDraw lacks a piece of each: both Dobbys (`hp224`, `hp534`), Kreacher (`hp341`), Luna with the lion hat (`colhp27`), Quirrell
(`hp146`), Professor Sprout (`hp270`) and the two with the Beauxbatons hat (`hp203`, `hp497`). The lists are in [years-1-4.md](years-1-4.md) and [years-5-7.md](years-5-7.md).

## What there is to add

| | Years 1-4 | Years 5-7 | Both, without repeats |
| --- | --- | --- | --- |
| In-game characters, counting each outfit | 170 | 213 | 383 |
| Different people and creatures | 115 | 130 | 180 |
| ...with a figure in the right outfit | | | 112 |
| ...with only a similar figure | | | 9 |
| ...with no official figure | | | 59 |

The site had 4 Harry Potter characters before this. Three of their figures are the one chosen in the lists: `hp314`, `hp283`
and `hp254`. Voldemort (`dim037`) is there as the other option.

**Proposal: add 186 figures.** Those are the 177 new ones marked *same*, and the 9 that are the only figure of
somebody. The other 44 marked *close* are a second or third look of somebody who is already covered, so they can wait.

## To decide first

1. **How many looks.** All 186, or only one figure for each of the 121 people who have one? The games' own select screen has every
   outfit, and so do the other themes here, so the plan assumes 186.
2. **Which year.** The lists choose the figure closest to the game's outfit, and the newer one when several fit. The games
   themselves look like the figures of 2004 to 2011, which are mostly in *Other option*.
3. **The 59 without a figure.** The plan leaves them out. An entry without `image` is possible and shows as a "?", but 59 of
   them would never be filled in.
4. **The count of owned figures.** The collection has 549 figures and 320 are owned, 58%. With 186 more that are not, it
   drops to 44%. Say which ones you have before step 2, so they go in as `owned: true`.

## Steps

**1. Look over the lists.** Above all Years 5-7, whose outfits were matched by name only. Correct the figure in the
table; the next steps read the IDs from there.

**2. Try it with ten.** One of each kind: Hermione (`hp315`), Dobby (`hp224`), Hagrid (`hp144`), Nearly Headless Nick (`hp562`),
the shark Krum (`hp414`), Voldemort (`hp197`), Snape (`hp266`), Luna with the lion hat (`colhp27`), Moaning Myrtle (`hp618`) and Dumbledore (`hp643`).
Take them through steps 3 to 7 before doing the rest. Pale and white figures are the ones whose cutouts lose parts.

**3. Data,** in `data/harry-potter.yaml`. First the 99 new ones of Years 1-4, then the 78 that only Years 5-7 has, then the 9.

- In the order of the lists, which is close to the game's.
- Each outfit is a character of its own with the name repeated. (Changed later: they are now variants of one character for each
  `section`, Years 1-4 and Years 5-7; see [data-model.md](../data-model.md#characters-versus-variants).) The outfit goes in `label`
  and the film in `source`:

  ```yaml
  - name: Harry Potter
    variants:
      - label: Yule Ball
        image: hp184
        owned: false
        year: 2019        # from BrickLink, by lookup.mjs
        source: Goblet of Fire
        set: https://www.bricklink.com/v2/catalog/catalogitem.page?M=hp184
  ```

- `scale: child` for the ones with short legs; BrickLink's name says so.
- One entry per ID. In the lists 28 figures serve both games, and some serve two characters (`hp360` is both Runcorn and Harry disguised as him).
- `lookup.mjs` takes many IDs at once, with a pause between them, and gives the name and the year. A small script can write the entries from
  that and the tables. Do about 30 at a time, and stop if BrickLink asks for a verification.

**4. Pictures.** `lookup.mjs --picture`, then `makeCutouts.py` and `optimizeImages.py --missing`, and look at every cutout.
Expect to correct the ghosts, Voldemort, Dobby and the white beards with `recut.py`.

**5. Cards.** In `data/cards.yaml`:

- Take `harry-potter` out of `shared_booster`, which is for themes too small for a pack, and give it a title and three stars under `boosters`.
  Otherwise it would fill nearly the whole *Lost Treasures* pack.
- Add subthemes: the four houses, teachers, Order of the Phoenix, Death Eaters, Ministry, ghosts and creatures, Triwizard Tournament.
- Run `npm run card-stats`, which is slow but can be stopped and continued.

**6. Rarity.** Every look of a person goes in one line of `data/rarity.yaml`. The people who are new are for you to compare on `#/rarity`,
a handful of questions each. Until then their cards have a guessed rarity.

**7. 3D models,** last and in small groups: `npm run figures-3d -- hp315 hp224`. The site shows the picture of a figure without a
model, so this holds nothing up. Give them a wand in `data/held-items.yaml`; it is already there for the current ones.
Creatures, ghosts and unusual hair are where LDraw may lack a part.

**8. Sets,** if wanted: the ones these figures came in, in `data/sets.yaml`.

## Checks, after each group

- `npm test` and `npx vite build`, which also proves that the YAML is valid.
- `#/check` shows no missing code, cutout or thumbnail.
- The Harry Potter tab on a phone and on a wide screen: it goes from 4 characters to about 190.
- Open some Harry Potter packs.

## Size and pushing

An estimate from the averages of today's files, for 186 figures:

| | Each | All |
| --- | --- | --- |
| Originals, `source_images/` | 230 KB | 43 MB |
| Cutouts | 60 KB | 11 MB |
| Thumbnails | 9 KB | 2 MB |
| 3D models | 100 to 250 KB | 19 to 47 MB |

Large pushes fail here ([deployment.md](../deployment.md)), so commit the data apart from the pictures, keep each commit under about 8 MB
and push them one at a time. That is 10 to 15 pushes. **The pictures of a group go before its data,** or the live site has figures with
broken pictures in between.
