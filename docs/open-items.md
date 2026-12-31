# Open items

## Known issues

**Figures look different sizes on the stage.** The large figure is drawn at a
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

**Versus votes and pack progress are per browser.** They live in `localStorage`, so they do
not follow you to another device, cannot be shared, and go when the browser's data is cleared.

**`njo0031` (Zane ZX) has no picture** in any size, so his card, his seat in the roster and
his stage are empty. It needs an original in `source_images/`, then `npm run cutouts` and
`npm run thumbnails`.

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
Lego City. The rest fall back to their accent colour, which is a perfectly
good end state if no picture is added.

## The rebuilt frontend

Built on 25 December 2026 from [frontend-rebuild.md](frontend-rebuild.md). Still open:

- **The sounds the published site plays in the unlock** are made in code, unlike the recordings
  heard under `npm run dev`, and have not been tuned by ear. If they disappoint, a few CC0 files
  are the alternative.
- **Not tried on a real phone**, only at a phone's size.
- **Playing the unlock for a real figure**, when one is added to the YAML, is an idea for later.

## Trading cards (Packs)

Built: the packs, the six card looks, sub-themes, synthesised sound, the settings panel,
the unlock show, the roster and the album. Still open:

- **The end of the roster is a long grind:** half takes about 52 packs and all of it about 400.
  Trading repeats for someone missing would help.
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
- **Mega builds** (TODO): two per theme, listed [below](#mega-builds-two-per-theme).
- **Album:** no filter by theme.
- **Touch:** tilt follows a finger drag; device-orientation tilt would suit a phone.

### Minikits

Built: the canister in the packs, the show, the gallery and `npm run minikits`. The plan is in
[openspec/changes/add-minikits/](../openspec/changes/add-minikits/tasks.md). Still open:

- **There are 37 kits:** the DeLorean, and the 36 of *LEGO Star Wars: The Complete Saga*, so about 460 packs finish everything there is.
- **Canisters:** Ninjago, Harry Potter, The Lord of the Rings, D&D, LEGO City and the mixed pack still have the one of Star Wars.
- **What the Star Wars ones lack:** the Gungan Bongo's hook is the nearest LDraw has, a grappling hook, and nothing that is printed on a brick in the game is there.
- **Compare it with the game**, side by side with the video, and tune the sounds by ear. The times come from the game's files, but
  how far a group starts from its place and the sizes are guesses.
- **Canisters from battles won**, in place of the ones in the packs or next to them. A battle only has to call `addPiece()`.
- **Ideas for kits:** the Ecto-1, the TARDIS, the mechs from the list below, the shepherd's sheep, the wolf of the wolf warrior.

### Mega builds, two per theme

A mega build is a figure with something large built from bricks, like Lord Business on his
stilts. The aim is two in every theme. The names are ideas to choose from: only the ones
marked as done have a 3D model.

| Theme | First | Second |
| --- | --- | --- |
| Lego City | Lord Business (`tlm029`), done | TODO: MetalBeard |
| Marvel | Dr. Octopus (`sh0110`), done | TODO: Iron Man's Hulkbuster |
| DC Comics | TODO: Lex Luthor's mech (76097-1) | TODO: Clayface |
| Ninjago | TODO: Samurai Mech (9448-1) | TODO: Cole's Titan Dragon Mech (71821-1) |
| Star Wars | TODO: Darth Vader Mech (75368-1) | TODO: Darth Maul Mech (75411-1) |
| Lord of the Rings | TODO: Treebeard | TODO: the Balrog |
| Harry Potter | TODO: Hungarian Horntail | TODO: the Basilisk |
| Dungeons & Dragons | TODO: the red dragon | TODO: the Beholder |
| Miscellaneous | TODO: WALL-E | TODO: to choose |
| One Piece | TODO: to choose | TODO: to choose |
| Monster Fighters | TODO: to choose | TODO: to choose |
| Medieval | TODO: to choose | TODO: to choose |

- Each needs a Stud.io file of its build; see [figures-3d.md](figures-3d.md#a-minifigure-with-something-built-on-it).
- **Some may have no BrickLink minifigure number.** The figures listed for 70807-1 (MetalBeard's
  Duel) do not include MetalBeard. Every card is keyed on that number, so check first, and decide
  what to use for one without it.
- A mech or a vehicle is a set with a pilot in it, not a figure, so it becomes a [minikit](figures-3d.md#minikits) of its
  pilot rather than a card. Of this list that is Lex Luthor's mech, the Samurai Mech, the Titan Dragon Mech, the Hulkbuster and the
  mechs of Darth Vader and Darth Maul. Creatures and figures that are large themselves stay here.
- Count its pieces under `pieces` in `data/cards.yaml`, the build included: that is what makes its card rare.
  Then list it under `mega_builds` there, and it comes half as often as others of its rarity.

## Decisions already made, so they do not get relitigated

1. One token or tile per character; variants live inside it.
2. Characters that look clearly different stay separate, and repeated names are
   expected.
3. The Collection opens first. Tokens and Showcase are two ways of viewing it, not pages.
4. Hovering only names a figure; a click or Enter puts it on the stage.
5. The old Tokens, Showcase and Classic pages are gone, and so is `glow`, which only Classic used.
6. Theme icons are drawn here rather than taken from brand artwork.
7. The cards pulled are saved in the browser. (They were session-only until the roster.)
8. A trading card is one variant, and its rarity is fixed per figure; only the pull is random.
   Rarity is chosen by hand for each character, in `data/rarity.yaml`; only a figure not there yet is ranked, within its booster.
9. Boosters are by theme, and a mixed one holds at most three themes.
10. The game's own recordings never leave this computer.
11. The 3D figures are on the website, prints from photos included; if someone objects, that
    part comes down. Their parts come from ldraw.org only.

## Battle (prototype)

One starter deck (Sensei Wu's ninja) against the Skulkin, in a run of two fights. What is
planned next, and the icons that still need drawing, are in
[battle-design.md](battle-design.md#not-built-yet). The balance has only been checked by
the simulator, never by playing.

## The tactics game

Runs ([tactics-design.md](tactics-design.md#the-run-as-it-is-built)) and [the collection](tactics-design.md#the-collection-as-it-is-built)
are built. Still open:

- **Play it.** Nobody has yet: which switches stay, whether the 3D board reads as quickly as the flat one, and whether a run is fun.
- **Two bonuses are hardly ever met** by the player that plays by itself: stopping 3 arrivals (6%) and destroying 7 enemies (15 to 30%).
  If that is so for people too, ask for 2 and 5.
- **Rares may be too strong:** the player that plays by itself wins 64% of its runs with only them, and about 33% with only
  Legendaries or with the first twelve.
- **Next:** more figures, a few at a time, and a second weapon. Packs once there are around 50.

## Figures that stretch

Built ([figures-3d.md](figures-3d.md#figures-that-stretch)), and `data/stretchy.yaml` names Plastic Man. Mr. Fantastic (`TP285`) would
stretch too, but has no 3D model yet.
