# Minifigure checklist

A personal site that tracks which LEGO minifigures the owner has, styled after the
character-select screens in the LEGO video games. One person owns and edits it:
there are no accounts, no server and no shared state.

Live at <https://uapcent.github.io/Test_cards/>.

For how the data and images are organized, see [CLAUDE.md](CLAUDE.md) and
[docs/](docs/). This file is the reference for every command available in the
project.

## Setup

```bash
npm install
```

The two image scripts are Python, not Node, and need Pillow, NumPy and PyYAML:

```bash
pip install pillow numpy pyyaml
```

## Site commands

| Command           | What it does                                                                                                                                  |
|-------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|
| `npm run dev`     | Starts the dev server at `http://localhost:5173/Test_cards/` — the `/Test_cards/` path matters, the app is built to be served from a subpath. |
| `npm run build`   | Builds the production site into `dist/`.                                                                                                      |
| `npm run preview` | Serves the `dist/` build locally, as GitHub Pages would.                                                                                      |
| `npm test`        | Runs the checks in `tests/`.                                                                                                                  |
| `npm run lint`    | Finds likely mistakes in the code. This and the tests have to pass before anything is published.                                              |

## Adding a figure

| Command            | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
|--------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `npm run register` | Interactive. Asks for a BrickLink minifigure URL or bare ID (`sw0812`), fetches that catalog page, and guesses the name, variant label, year and theme from it. Lets you confirm or override every field, then downloads the full-size picture into `source_images/` and appends the entry to the right file in `data/` — either as a new character, or as another variant of one that's already there if you say so (it lists every same-named match first, since repeated names are intentional). Refuses to write if the result wouldn't be valid YAML. Local-only: it doesn't touch the deployed site. |

Registering a figure (by this command or by hand) only adds the full-size
original and the YAML entry. Run the two commands below afterwards to generate
what the site actually serves.

## Image commands

Every picture is named after its BrickLink ID and exists in three forms — see
[docs/images.md](docs/images.md) for the full explanation. Run `cutouts` before
`thumbnails` for a new figure: thumbnails are built from the cutout, transparent
padding and all, falling back to the white-background original only if no
cutout exists yet.

| Command                     | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
|-----------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `npm run cutouts`           | `python scripts/makeCutouts.py`. Removes the white BrickLink background and trims the result to at most 600px tall, saved as `.webp` in `assets/minifigures_images/cutouts/`, used by the Showcase tiles, the large figure and the cards. Pass `-- --force` to redo every picture instead of only the missing ones, e.g. `npm run cutouts -- --force` — except any ID listed in `scripts/manual_cutouts.txt`, which is always left alone (for figures whose background the flood fill can't separate from a mostly-white figure, fixed by hand instead). |
| `npm run thumbnails`        | `python scripts/optimizeImages.py`. Turns each figure's cutout into a padded 200×200 `.webp` in `assets/minifigures_images/thumbnails/`, used by the tokens, the roster and the Versus leaderboard. Falls back to the raw original from `source_images/` if there's no cutout yet. Always regenerates every thumbnail — unlike the other two commands here, there's nothing hand-edited about a thumbnail to protect by skipping it.                                                                                               |
| `npm run theme-backgrounds` | `python scripts/optimizeThemeBackgrounds.py`. Shrinks anything over 1600px wide in `assets/theme_backgrounds/` and re-saves it as a `.webp`, so a picture dropped in straight from a screenshot doesn't make that theme's backdrop noticeably slower to load than the others. Run it after adding a new one; always redoes every file there, there are only a handful.                                                                                                                                                  |
| `npm run images:unused`     | `node scripts/cleanup_unused_images.js`. Lists pictures in `source_images/`, thumbnails and cutouts that no character in `data/` references, in any of the three folders. Nothing is deleted unless you add `-- --delete`, e.g. `npm run images:unused -- --delete`.                                                                                                                                                                                                                                                    |

## 3D commands

| Command | What it does |
| --- | --- |
| `npm run minikits` | Builds the minikits into `assets/figures_3d/minikits/`: `-- <file>.io` adds one from Stud.io, and without a file all are built again. How to divide one into its ten pieces is in [docs/figures-3d.md](docs/figures-3d.md#minikits). |

The other 3D commands are in [CLAUDE.md](CLAUDE.md#running-it).

## Where things are

| Path                     | What                                                                                                                                                                                                                       |
|--------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `data/`                  | The collection, as YAML. `themes.yaml` lists the themes; one file per theme.                                                                                                                                               |
| `src/pages/`             | The pages: `collection/`, `packs/`, `minikits/`, `battle/`, Sets, Versus.                                                                                                                                                                |
| `src/components/`        | Pieces shared between layouts: the token, the details dialog, the icons.                                                                                                                                                   |
| `src/data/collection.js` | Reads the YAML and builds the model every page uses.                                                                                                                                                                       |
| `assets/`                | What the site serves: `minifigures_images/thumbnails/`, `.../cutouts/`, `theme_backgrounds/`.                                                                                                                              |
| `source_images/`         | Full-size originals. Not served, only used to make the two sizes above.                                                                                                                                                    |
| `scripts/`               | The commands above: `registerFigure.js`, `optimizeImages.py`, `makeCutouts.py`, `optimizeThemeBackgrounds.py`, `cleanup_unused_images.js`, plus `manual_cutouts.txt`, the IDs `--force` should skip.                       |
| `docs/`                  | Longer explanations: [architecture](docs/architecture.md), [data model](docs/data-model.md), [images](docs/images.md), [UI design](docs/ui-design.md), [deployment](docs/deployment.md), [open items](docs/open-items.md). |

## Worth knowing

- **Pushes to this repo fail if they are large.** Keep commits small; see
  [docs/deployment.md](docs/deployment.md).
- **A character is not the same as a variant** — see [docs/data-model.md](docs/data-model.md) before changing the
  collection by hand.
