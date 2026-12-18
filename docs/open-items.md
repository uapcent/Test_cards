# Open items

## Known issues

**Figures look different sizes on the Showcase.** The large figure is drawn at a
fixed height, but each cutout was trimmed to its own content, so a figure with a
raised weapon, a cape or wide wings fills its box differently and reads as smaller
or larger. Aspect ratios across the cutouts run from 0.41 to 2.13. A manual
per-variant `scale` now exists as a patch for the worst offenders (see
[images.md](images.md#known-issue-figures-look-different-sizes)), but the
underlying different-share-of-the-box effect is still there for everyone else,
just usually too subtle to notice.

**Accessories in the pictures.** BrickLink photographs spare heads and parts beside
the figure, so they appear in the large view. Six pictures have one clearly
detached. Cropping to the main shape would fix this and the sizing issue together.

**Details are mostly empty.** Only 62 of 453 variants have a year and 27 a set
link, because most were typed in by hand before `npm run register` existed (see
below). New entries added through it carry both.

**Rankings votes are per browser.** They live in `localStorage`, so they do not
follow you to another device and cannot be shared.

**Twenty-five "Add figure cutouts, part N" commits** clutter the history, from
working around the push problem. Squashing them would need a large push, so they
stay.

## Planned but not built

**Adding figures automatically.** Done, differently from the plan below:
`npm run register` (see [data-model.md](data-model.md#adding-a-figure)) takes a
BrickLink URL or ID, scrapes the catalog page directly instead of using the
BrickLink API, downloads the picture into `source_images/`, and appends the entry
to the right YAML file. It does not yet run `npm run thumbnails` / `npm run
cutouts` for you, and there is still no command that reads a BrickLink order and
adds or marks as owned everything in it. The original idea, kept here in case the
scraping approach ever breaks:

```
npm run add sw0812 -- --theme star-wars
```

fetching the name, the year and the sets the figure appears in from the BrickLink
API. This needs BrickLink API credentials, registered at their API page against an
IP address (or `0.0.0.0`). The limit is 5,000 requests a day, far more than
needed. It could not be confirmed whether a store is required or any account
will do. Rebrickable is not a substitute: it does not publish the mapping from
its minifigure IDs to BrickLink's, and this collection is keyed on BrickLink IDs.

Optionally the same script could run as a GitHub Action triggered from the GitHub
website, so figures can be added from a phone with no laptop involved.

**Theme icons.** The twelve in `src/components/icons.jsx` are simple shapes drawn
here — a shield, a bat, a ninja band, a laser sword — chosen over brand logos,
which are trademarked. They are easy to replace one at a time.

**Theme backdrops.** Five exist so far: Ninjago, Marvel, DC Comics, Star Wars and
Lego City. It's also now used behind the selected figure on the Tokens page, not
just Showcase. The rest fall back to their accent colour, which is a perfectly
good end state if no picture is added.

## Trading cards (Packs)

Built: the packs, the six card looks, sub-themes, synthesised sound, the settings panel
and the session album. Still open:

- **Sound has never been tuned by ear.** The riser, the impact and the pitch climb were
  written blind; expect to adjust them.
- **Finishes still to add:** a misprint for `replica: true` figures, an etched or
  textured finish, and theme-flavoured effects (hyperspace streaks for Star Wars, a
  halftone for Marvel). The foil may be too vivid, the Rare holographic is subtle and
  Gold reads more yellow than metallic.
- **Sub-theme backdrops** need pictures; until then a sub-theme differs by icon and
  colour only. Some figures match no sub-theme (Marvel and Lego City mostly) and keep
  their theme's look.
- **A card belongs to one sub-theme**, so a faction and an episode cannot both show.
- **The widest figures are smaller than standing ones** on a portrait card. A
  landscape card for the widest four (winged figures) is the alternative to cropping.
- **The card icons are placeholders**, generic drawings meant to be replaced by hand.
- **Rarity has no BrickLink price**, only lots, sets and year: the price guide answers
  a plain request with a bot challenge. The script (`npm run card-stats`) is meant to be
  rerun now and then, since lots for sale drift.
- **Album:** no filter by theme, no silhouettes for figures not yet pulled, and the
  pool is always the whole collection.
- **Touch:** tilt follows a finger drag; device-orientation tilt would suit a phone.

## Decisions already made, so they do not get relitigated

1. One token or tile per character; variants live inside it.
2. Characters that look clearly different stay separate, and repeated names are
   expected.
3. Tokens is the page that opens first.
4. On Tokens, hovering previews and clicking keeps. On Showcase, only a click
   changes the figure.
5. `glow` is optional; characters without one do not glow.
6. Theme icons are drawn here rather than taken from brand artwork.
7. Trading cards are session-only: nothing about the packs or the album is ever stored.
8. A trading card is one variant, and its rarity is fixed per figure; only the pull is random.

## Battle (prototype)

One starter deck (Sensei Wu's ninja) against the Skulkin, in a run of two fights. What is
planned next, and the icons that still need drawing, are in
[battle-design.md](battle-design.md#not-built-yet). The balance has only been checked by
the simulator, never by playing.
