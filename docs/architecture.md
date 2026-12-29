# Architecture

## The shape of it

A React app built by Vite, deployed as static files to GitHub Pages. There is no
server and no database. The collection lives in YAML files that are read at build
time, so the whole site is HTML, CSS, one JavaScript bundle and a folder of images.

```
data/*.yaml ──(build)──> one bundle ──> src/data/collection.js ──> the pages
assets/**            copied as-is ──> images the pages request by URL
```

## Why these choices

**Vite and React.** The site grew from one page to four, all showing the same
collection in different shapes. Three layouts needed the same figure states, the
same details panel and the same keyboard handling, which was turning into
duplicated vanilla JavaScript. React makes those pieces shared; Vite gives a dev
server and a build step, which is what lets the data be YAML.

**YAML, not JSON.** The collection is edited by hand by one person. YAML allows
comments and drops most punctuation, so entries are short to write and easy to
read in a diff. A build-time plugin (`@rollup/plugin-yaml`) turns it into data, so
the browser never parses YAML.

**Hash routing.** Pages serves static files, so a path like `/packs` would 404
on reload. Routes are `#/collection`, `#/packs` and so on, which always resolve to
`index.html`. The router is `src/lib/router.js`: the list of places and pages, the old
addresses and where they went, and a hook of about twenty lines; a routing library would not
earn its weight here. React's `<ViewTransition>` was tried for moving between pages and taken
out: it held the new page back for up to 1.4 s on a full grid. A CSS animation does the same
at once.

**`base: "/Test_cards/"`.** The site is served from a repository sub-path, so Vite
is told about it and every asset URL is built from `import.meta.env.BASE_URL`.
This is why the dev server URL also includes `/Test_cards/`.

**`publicDir: "assets"`.** Images are requested by names that only exist in the
data, so they cannot be imported as modules. Everything under `assets/` is copied
verbatim into the build and served under its own name. The full-size originals
live in `source_images/`, outside that folder, which is what keeps a build at
about 15 MB instead of 134 MB.

## The data layer

`src/data/collection.js` is the only place that reads the YAML. It builds:

- `themes` — each with its characters, the counts of owned and total variants,
  the icon name, the accent colour and the optional backdrop URL.
- `characters` and `charactersById` — flat access for the pages.
- `collection` — `{ owned, total }` for the whole collection.

Each variant is expanded once, with everything a page might need: the thumbnail
URL, the cutout URL, whether it has a picture at all, the BrickLink catalogue
link, and the flags from the YAML. Each character gets a `state` of `owned`,
`partial`, `missing` or `unknown`, and a `displayVariant`, which is the first
variant that has a picture.

Pages never compute image paths or states themselves. Adding a new layout means
reading this model and deciding how to draw it.

## The pages

| Page | Route | Notes |
| --- | --- | --- |
| Collection: Figures | `#/collection` (default) | The grid, as tokens or tiles, and the chosen figure beside it. |
| Collection: Sets | `#/sets` | `#/sets?set=76026-1` opens on that set. |
| Packs: Open | `#/packs` | Choose a booster, open it, and the unlock show. See below. |
| Packs: Roster | `#/roster` | Who the packs have unlocked. |
| Packs: Album | `#/album` | The cards pulled. |
| Packs: Minikits | `#/minikits` | The minikits by theme. `#/minikits?kit=delorean` opens on that one. Only there once there is a kit. |
| Play: Versus | `#/versus` | Elo voting between two figures, in 3D if both have a model. |
| Play: Battle | `#/battle` | A card-battler prototype. Rules in `src/lib/battleEngine.js`, plain JS that `npm run battle-sim` also runs. See [battle-design.md](battle-design.md). |
| Play: Creator | `#/creator` | A figure put together from the parts of others. `#/creator?head=…&torso=…` opens a shared one. Rules in `src/pages/creator/recipe.js`, plain JS. |

The local tools are added in `src/App.jsx` only under `npm run dev`. The battle's 3D board
and three.js are a separate file, fetched when a fight starts, a pack holds a legendary
figure to build or a piece of a minikit, the minikits or the creator is opened, or Versus or the details show a figure that has a model. What both use is in `src/lib/three/`; see [figures-3d.md](figures-3d.md).

Behaviour and the reasoning behind each layout is in [ui-design.md](ui-design.md).

## Shared pieces

- `components/ui/` — the button, page header, filter bar, theme tabs, sheet, key hints and
  backdrop that every page is made of.
- `components/TopBar.jsx` — the bar with the counter, the places and the sound.
- `components/FigureDetails.jsx` — everything about a figure, on the Collection's stage;
  `FigureSheet.jsx` is the same in a sheet.
- `components/FigureToken.jsx` — one round token with its state, badges and count.
- `components/versus/` — one side of the versus screen, for Versus and the local rarity sorter.
- `components/icons.jsx` — every icon, drawn as inline SVG. Theme icons and the
  finer sub-theme symbols (skull, rocket, imperial...) share one registry and are drawn
  by the same `ThemeIcon`. They are deliberately generic shapes rather than brand
  logos, which are trademarked.
- `lib/store.js` — state that outlives a page, and optionally the tab.
- `lib/hooks.js` — `prefersReducedMotion()` and media-query hooks, for anything that
  animates or changes layout on a phone.
- `lib/gridNav.js` — arrow-key movement in a grid. Left and right step through the
  document order; up and down measure the boxes on screen and pick the nearest one
  in the row above or below, so uneven rows still behave.

## Styling

`src/styles/app.css` holds what everything uses: colours, fonts, six text sizes, three speeds
of motion, the page's margins. The shared components, the bar and the Collection use CSS
Modules (`*.module.css`), whose class names cannot leak into another page, and new parts
should too. The other pages have a plain CSS file each, whose class names follow a loose block/element style
(`.showcase__tabs`, `.tile--missing`). There is no CSS framework: the whole thing
is a few hundred lines and the look is specific.

Two fonts from Google Fonts: Chakra Petch for headings and anything that should
feel like a game interface, IBM Plex Sans for reading.

## State

Most state is in React and lives as long as the page is open. What has to survive switching
pages is in a small store outside React (`lib/store.js`), which can also save itself in the
browser. Nothing is written back to the YAML from the browser.

| `localStorage` key | What | Written by |
| --- | --- | --- |
| `collection` | tokens or tiles, and the theme | `pages/collection/collectionStore.js` |
| `sound` | muted, volume, music | `lib/soundSettings.js` |
| `packs` | the cards pulled, packs opened, the last booster | `lib/packStore.js` |
| `animations` | whether the animations are paused | `lib/animations.js` |
| `minikits` | the pieces found of each minikit, and which one is being built | `lib/minikitStore.js` |
| `ratings` | the Elo ratings of Versus, by image ID | `pages/VersusPage.jsx` |
| `creator-draft` | the character being made in the creator, and its locks | `pages/creator/creatorStore.js` |
| `creator-saved` | the characters saved there | `pages/creator/creatorStore.js` |

These are per browser: they do not sync between devices. The keys of `ratings` have been kept
stable across refactors on purpose, so older votes still count. The cards in `packs` are saved
by BrickLink ID and the roster is worked out from them, because a character's own ID changes
when another is added above it in its file.

## The card layer (Packs)

The Packs page turns the collection into trading cards. It follows the same rule as
the rest of the app — the model is built once and pages only draw it — with one
addition: card facts that are not about the figure itself live in their own file.

```
data/cards.yaml ─┐
data/rarity.yaml ┤
                 ├─> src/data/cardPool.js ──> src/lib/packs.js ──> src/lib/packStore.js ──> pages/packs/
                 │     (+ data/tiers.js: the rarity ladder)
collection.js ───┘        (one card per          (rolls a pack)       (saved progress)
                           variant, its rarity
                           and emblem)
```

`src/data/boosters.js` says which themes share a booster; `src/lib/unlock.js` works out the
rosters, who is unlocked, and what the unlock show has to play.

The minikits know nothing of the packs. `addPiece()` in `src/lib/minikitStore.js` is the only way to get a piece, and
`openPack` calls it; battles can do the same later. The rules are in `src/lib/minikits.js`, and when everything in the show happens is
in `src/lib/minikitShow.js`. Both are plain JS, which the tests run.

**The packs are a folder**, `src/pages/packs/`: a file for each of the three pages, and for the
sealed pack, the pack being opened, what it throws out (`ThrowShow.jsx`, for a figure to build and for a canister), the settings and the confetti, with `packs.css` beside
them. The unlock show is in `unlock/`: `UnlockShow.jsx` plays it, `lib/sequence.js` runs its
waits and animations so that they can all be skipped at once. `collection.js` exports a flat `variants` list, which
this page and Versus both use, since both work one picture at a time.

**Composition, not inheritance.** YAML cannot extend another file, and would not
help here: the figure data is spread over twelve theme files. `cards.yaml` is a
second layer keyed by name or by BrickLink ID, joined to the collection in
`cardPool.js`, the way image paths are already built from the ID. Nothing in a theme
file knows cards exist, and a figure that `cards.yaml` never mentions still becomes
a card.

**A pack is saved when it is opened**, before any card is shown. The cards still face down are
left out of the album and the roster by `shownCounts`.

**Card classes are `tcard`, not `card`.** A page since removed defined a global `.card`
(with `overflow: hidden`), which silently clipped the trading cards' figures until they were
renamed. Any new stylesheet should either
prefix its classes or nest them under its page.

**Sound is synthesised** with the Web Audio API, so there are no audio files in the
repository: `src/lib/sound.js` has the output and most voices, `unlockSound.js` those of the
unlock show, and `uiSound.js` decides which everyday sound goes with what (`data-sound` on an
element asks for another one, `data-tick` for a tick). Under `npm run dev`, and only then, the
unlock plays the real game's recordings and music if they are in
`docs/prototypes/unlock/game-audio/`. They are copyrighted: git ignores the folder and a build
does not look for it.

In the same way, `src/lib/figureSound.js` makes the sounds of thrusters and lightsabers, of a figure being picked and of a blow
in Versus and Battle, and under `npm run dev` hands them to `gameSounds.js`: figures then speak,
strike with the sound of the weapon in `data/held-items.yaml`, and their lightsabers hum. The same file has the game's menu
sounds, which take the place of some of those in `sound.js`, the canister of a minikit, and the engines of the minikits. Who has
which voice, and what sounds like what, are the tables in it. It reads `game-audio/figures/`, which needs
every file those tables name, as `NAME.WAV`; if one is missing, all of this keeps the made-up
sounds, or none, and the console says which. They come from the Character Voices, Weapons, Vehicles and Miscellaneous
Sound Effects packs of The Complete Saga. `src/lib/recordings.js` is the only way in: it is null in a build.

**Full arts** in `assets/full_arts/<id>.png|webp` are found by `vite.config.js`,
which lists the folder once and hands the names to the page as `__FULL_ARTS__`. A
new file needs the dev server restarted. A figure with no full art shows its normal
cutout on the theme backdrop instead.
