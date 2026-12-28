# The data

Everything the site shows comes from `data/`. As of this writing: **12 themes,
384 characters, 453 variants, 270 of them owned.**

```
data/
  themes.yaml              the themes, in display order
  marvel.yaml              one file per theme, named by its key
  dc.yaml
  ...
```

## themes.yaml

```yaml
- key: ninjago             # the data file, data/ninjago.yaml
  name: Ninjago            # shown on tabs and headings
  icon: mask               # a drawing in src/components/icons.jsx
  accent: "#9a7b12"        # colour washed behind the large figure
  art: ninjago-dojo.webp   # optional picture for that wash
```

`art` names a file in `assets/theme_backgrounds/`. It is dimmed, blurred and faded
out towards the left, so wide calm pictures work better than busy ones. Without
`art`, the `accent` colour is used on its own.

## A theme file

```yaml
- name: Batman
  variants:
    - label: New 52
      image: sh0151
      owned: true
      year: 2015
      set: https://www.bricklink.com/v2/catalog/catalogitem.page?S=76034-1
    - label: The Batman Movie
      image: sh0786
      owned: false
      wishlist: true
```

### Character fields

| Field | Meaning |
| --- | --- |
| `name` | Shown everywhere. Duplicates across the file are expected — see below. |
| `section` | Optional. Divides a theme under headings on the Collection and Roster pages: `Years 1-4`. The sections come in the order of the file, and whoever has none goes last, under *Others*. |
| `appears` | Optional, Star Wars only. Where the character appears, as the *LEGO Star Wars Character Encyclopedia* marks it: `[IV, V, VI]`, out of `I` to `VI`, `CW` (The Clone Wars) and `EU` (Expanded Universe). `VII`, `VIII` and `IX` are ours, for the sequels the book is too old for. It is for the character and not for each variant, as in the book, and Anakin from Episode I and from Episode III are two characters here, each with its own. Leave it out when you are not sure. The list is in `src/data/appearances.js`. |
| `variants` | At least one. A figure with a single version still has a one-entry list. |

### Variant fields

| Field | Meaning |
| --- | --- |
| `image` | A BrickLink ID such as `sw0812`. Every image path is built from it. May be missing for a figure you know about but have no picture of. |
| `label` | The name of this version: `Hoth`, `New 52`, `Legacy`. Optional for single-variant characters. |
| `owned` | Whether you have it. Always written out. |
| `wishlist` | Optional; marks it with a star. |
| `replica` | Optional. The figure is not official LEGO: either a lesser copy of a real figure (the Dungeons & Dragons and Tudor Corner ones) or a design of its own (the Fantastic Four). Both kinds are one flag, since what matters is that it isn't LEGO. Drawn with a dashed lilac ring and a lilac warning mark. It was called `defective` until the sets work; the 14 figures that had it were renamed. |
| `digital` | Optional. The figure is only in the video games and was never made, like Stan Lee. It has a code of ours in `image` (`stanlee01`), so there is no link to BrickLink, and it counts neither as owned nor as missing. Its picture is drawn from its 3D model. |
| `year` | Optional release year. |
| `set` | Optional link to the set or figure on BrickLink. |
| `description` | Optional. The part of a long name that does not fit in the label: `Hammerhead - Space Suit` next to the label `Mark 45`. Shown with the figure's details. |
| `source` | Optional. The film, comic or game the look comes from (`Iron Man 3`), shown as "Inspired by". |
| `favourite` | Optional. Marks the variant that stands for the character: the picture on its token and tile, and the variant a page opens on. One per character. See below. |
| `scale` | Optional multiplier for how tall this variant is drawn when it is shown large. Every cutout is otherwise shown at the same height regardless of the figure's real size, since that's right for the overwhelming majority — a standing minifig next to another standing minifig. `scale` is the deliberate exception, for the handful that are a genuinely different kind of piece: an oversized "big figure" villain, a small droid, a child-proportioned figure. It's per-*variant*, not per-character, because a character's variants aren't always the same kind of piece — Harry Potter's `Gryffindor Robe` is a shorter child mold, his `Lego Dimensions` variant isn't. Leave it out and it's `1`, meaning "a standard minifig." |

Both `description` and `source` are free text. Write them in quotes when they contain a colon
(`source: "Avengers: Age of Ultron"`), or the file stops being valid YAML; the Register page
does this by itself.

### Which variant stands for a character

The token and the Showcase tile show one variant, and the pages open on it. It is chosen
among the variants with a picture:

1. If you own any of them, only the owned ones are considered. A character you partly own
   never shows a locked variant just because it is first in the list.
2. Of those, the one marked `favourite: true`, otherwise the first.

So a favourite you do not own yet gives way to one you do, and takes over once you own it.
`displayVariant` and `displayIndex` in `src/data/collection.js` hold the result.

Only 62 variants carry a `year` and 27 a `set`, so details panels are mostly
sparse until those are filled in. Every variant with a local `image` still gets a
BrickLink catalogue link, because that URL can be built from the ID.

### Working out a `scale`

`scale` can be a plain number, or one of the named constants in
[src/data/figureScale.js](../src/data/figureScale.js) — `big_figure`, `child`,
`toddler`, `astromech` so far — which exists so that every astromech droid, or
every child-proportioned figure, reads as the same size instead of each
carrying its own slightly-different guess. Prefer a constant over a raw number
when a figure is clearly the same kind of piece as one already in there.

The values come from BrickLink's own "Pack. Dim." for the figure — the second
of its three measurements, which is the packaging's height — divided by Lex
Luthor's (`sh0012`): 4 cm, and about as plain a standard minifig as BrickLink
has measurements for, being bald and carrying no cape or accessories to throw
the packaging size off. `Thanos` (`sh0504`) at 7 cm gives `7 / 4 = 1.75`, the
`big_figure` constant; `R2-D2` (`sw0217`) at 3.35 cm gives `0.8375`, the
`astromech` constant; and so on. A figure within a few percent of standard
isn't worth the field at all — this is for the ones that would visibly look
wrong sitting next to a plain minifig, not for evening out every last
millimetre BrickLink happens to report.

## Characters versus variants

**A visibly different version of a figure is its own character, not a variant.**
Anakin Skywalker from Episode I, Anakin from Episode III and Darth Vader are the
same person in the story and three separate entries here. Only close versions of
the same look — Batman's New 52, Wing Suit and Armored Suit — sit together as
variants of one character.

Repeated names are therefore expected and are **not** a defect to clean up:
Obi-Wan Kenobi appears four times, Luke Skywalker three, Princess Leia twice. The
model is the LEGO Star Wars character-select screen, which lists characters in
episode order and shows the same character many times.

**Star Wars is in sections too,** `Prequel Trilogy` and `Original Trilogy`, but only to divide the page: a character is still one
look. *The Clone Wars* counts as prequel. Whoever is in both trilogies goes where they are most, or where the look is from: Yoda, R2-D2 and
C-3PO are prequel, Chewbacca, Darth Vader and the Emperor original. Everything else has no `section` and so comes under *Others*: the
sequels, the Expanded Universe, the series set after the films, *Rebuild the Galaxy* and the holiday figures.

**Harry Potter is the exception.** Its figures are mostly the same few people in other clothes, so there everybody is one
character in each `section`, with their outfits as variants. The sections are `Years 1-4` and `Years 5-7`, after the two LEGO games:

- The students who have a child version are in both, split by their legs and not by the film: short legs in `Years 1-4`, any
  longer ones in `Years 5-7`, so the Yule Ball outfits are there too.
- Everybody else is there once, with all their outfits, where they first appear. Fred, George and Katie Bell are in
  `Years 5-7`, since the only figures we have of them are from the sixth film.

**Ninjago is in a section for each season** of the show, from `The Golden Weapons` (the pilot) to `Dragons Rising Season 4`, and in it
every suit of a ninja is a character of its own, unlike in Harry Potter. So the seats show at once who has a DX suit and who still lacks one:

- The name is the ninja's alone (`Kai`), and the suit goes first in the `label`: `DX`, `ZX`, `Jungle Robe`.
- Variants are only the same suit again: its remake in a Legacy set, or with hair in place of the wrap.
- A Legacy figure goes in the season its suit is from, not in one of its own. The `ZX, Legacy` of 2026 is in `Rise of the Snakes`.
- Everybody else is in the season their figure is from, which is how BrickLink files them. Someone who only has a Legacy figure is where
  they appear in the show, and has no `section` while that is not known.
- *Day of the Departed* brought old characters back, so they are in the season they come from, as a variant of the original if we have
  it (Krazi). Only the suits the ninja first wore there, Zane's Honor Robe and Cole's RX, are under its name.

Consequence: 339 of the 384 characters have exactly one variant, so variant lists
are usually short and the Showcase hides the list when there is only one unnamed
variant.

## Derived state

`src/data/collection.js` computes, per character:

| State | When |
| --- | --- |
| `owned` | every variant owned |
| `partial` | some owned, some not — 15 characters today |
| `missing` | none owned |
| `unknown` | no variant has a picture — 16 variants across the collection |

Each layout draws those four states in its own shape, but the rules live in one
place.

## Adding a figure

`npm run register` asks for a BrickLink minifigure URL or ID (`sw0812`), fetches
that catalog page, and guesses the name, year and theme from it. It checks that
ID against every theme file first, since it can only ever be one specific casting
of one figure, and warns before letting you register it a second time. It
downloads the full-size picture into `source_images/`, then appends the entry to
the right file in `data/` — either as a new character or, if you confirm, as
another variant of one that's already there (it lists every same-named match,
since names repeat on purpose). The BrickLink link defaults to that same catalog
page, since one can always be built from the ID; type over it only when the
figure came from a specific set instead. Everything it guesses can be overridden
before it writes anything, and it refuses to write if the result wouldn't be
valid YAML. It only touches your local files; there's nothing to run against the
deployed site.

Afterwards run `npm run thumbnails` and `npm run cutouts` to generate the other
two image sizes.

### By hand

1. Put the full-size picture in `source_images/` named after its BrickLink ID,
   for example `sw1234.png`. `.original` in the name is stripped, so
   `sw1234.original.png` works too.
2. Run `npm run thumbnails` and `npm run cutouts`.
3. Add the entry to the right theme file.

Nothing else references the picture; the ID is enough.

## The card layer

The trading cards (the Packs page) read two more files in `data/`, and neither is part
of a theme file:

- **`cards.yaml`** is hand-edited: the `iconic` names, the `subthemes` of each theme (a
  faction, a family, an episode: each with an icon, a colour and an optional backdrop,
  matched by character name or variant label), the `shared_booster` of the themes too small
  for a pack of their own, the title and characters printed on each pack and the canister it throws out (`boosters`), and `overrides` by BrickLink ID. Every
  field is described in the file's own comments.
- **`card-stats.yaml`** is generated by `npm run card-stats`: how many sets, how many lots
  for sale and which year, per figure, from BrickLink. The run is slow and stops itself
  at the first sign of blocking, and running it again continues where it left off; add
  `--refresh` to redo every figure. Nothing edits it by hand.

**`rarity.yaml`** is how rare each card is, and later each character of the battle game: the characters of each theme by rarity, a line for each with
the IDs of its looks. `overrides` in `cards.yaml` win over it, and a figure in no line gets a guess from its score. [`#/rarity`](ui-design.md#rarity-local-only) sorts it, and it can be edited by hand; its comments say how.

The theme files know nothing about cards. It is a second layer joined to the collection
by name or ID, in `src/data/cardPool.js`; see [architecture.md](architecture.md) and the
Packs section of [ui-design.md](ui-design.md).

## Minikits

`data/minikits.yaml` lists the minikits, in the order they come within their theme:

```yaml
- id: delorean         # the name of its file, see figures-3d.md
  name: DeLorean Time Machine
  theme: miscellaneous # one of the keys in themes.yaml
  figures: [idea001, btf001] # whose it is, by BrickLink ID
```

If the list is empty, the site has no Minikits page, and packs have no canister. What the canister of each pack looks like is
in `cards.yaml`.
How to make the model is in [figures-3d.md](figures-3d.md#minikits). `src/data/minikits.js` reads the file. The pieces found
are saved in the browser, by `id`: change one, and its pieces are gone.

## Sets

`data/sets.yaml` lists sets, shown on the Sets page (`#/sets`):

```yaml
- id: 76026-1          # the BrickLink set number, with its -1
  name: Gorilla Grodd Goes Bananas
  year: 2015
  theme: dc            # one of the keys in themes.yaml
  owned: true          # or owned: false with wishlist: true
  replica: true        # optional: not an official LEGO set
  figures: [sh0087, sh0147, sh0148, sh0149]
```

A set names its figures by BrickLink ID and nothing else. Whether you have a figure, its
picture and its name all come from the theme files, as everywhere else, so a figure can be in
any number of sets without being written twice. An ID that no theme file has is shown on the
Sets page as "not in the collection". `src/data/sets.js` does the join.

**Replicas.** A replica set is not official LEGO, and neither are the figures it brings. When
the Register page adds one, each figure it marks as owned (new, or known but not owned yet)
gets `replica: true` in its theme file. A figure you already own officially is left alone.

Sets are added from the Set tab of the Register page, under `npm run dev`; see
[ui-design.md](ui-design.md#register-and-check-local-only).

## History of the format

The collection used to be five JavaScript files exporting arrays, with fields
named `info`, `locked`, `wantedList` and `appears_in`. The move to YAML renamed
them to `label`, `owned` (inverted), `wishlist` and `set`. The conversion was
checked entry by entry against the old data: same 12 themes, 384 characters and
453 variants. Seven `appears_in` fields held the text "Bricklink" instead of a
link and were dropped.
