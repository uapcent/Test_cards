# Minifigure checklist

A personal site that tracks which LEGO minifigures the owner has, styled after the
character-select screens in the LEGO video games. One person owns and edits it:
there are no accounts, no server and no shared state.

Live at <https://uapcent.github.io/Test_cards/>.

## Running it

```bash
npm install
npm run dev      # http://localhost:5173/Test_cards/  — the path matters
npm run build    # writes dist/
npm run preview  # serves dist/
```

With `npm run dev` running there is one extra page, `#/card-editor`, for setting up the
trading cards' look (see [docs/ui-design.md](docs/ui-design.md#card-editor-local-only)).
It does not exist in a build. These pages save straight into `data/`. Likewise `#/register` (add figures, or a whole set, from a BrickLink code) and `#/check` (what is missing: codes, cutouts, thumbnails); see
[docs/ui-design.md](docs/ui-design.md#register-and-check-local-only). `#/review-sets` lists where
the sets and the figures disagree and asks which is true; see
[docs/ui-design.md](docs/ui-design.md#review-sets-local-only). `#/rarity` sorts the characters by rarity, two at a time, into
`data/rarity.yaml`; see [docs/ui-design.md](docs/ui-design.md#rarity-local-only). `#/figures-3d` shows the
3D figures beside their pictures, to look them over and to correct their prints; see [docs/figures-3d.md](docs/figures-3d.md).
On `#/figures-3d` you choose what each one holds, which decides how it fights, and whether it also stands that way.
There and in the details of each figure you mark what is wrong with its picture or its model; the marks
are in `scripts/figure-marks.json`, and what was looked at and is right in `scripts/figure-checks.json`.
After a change to the models, `#/compare-3d` shows every one that differs from what is live, before and after.
`#/arena` is the tactics game, on a flat board or in 3D: a whole run ([docs/tactics-design.md](docs/tactics-design.md#the-run-as-it-is-built)), the collection of figures it unlocks, or single battles to try its rules ([docs/tactics-prototype.md](docs/tactics-prototype.md)).
`#/compare-speed` has what was made faster beside how it was; see [docs/ui-design.md](docs/ui-design.md#compare-speed-local-only).

Image helpers:

```bash
npm run cutouts             # source_images/ -> assets/minifigures_images/cutouts/, skips existing
npm run thumbnails          # cutouts/ (falls back to source_images/) -> .../thumbnails/, always redone
npm run theme-backgrounds   # shrinks assets/theme_backgrounds/*, always redone
npm run images:unused       # lists images no character uses; add -- --delete to remove
npm run register            # interactive: add a figure from a BrickLink URL
npm run full-arts           # assets/full_arts/*.png -> trimmed WebP; originals go to source_images/full_arts/
npm run set-images          # BrickLink set pictures -> assets/set_images/, skips existing; -- --limit 3
npm run card-stats          # fetches BrickLink lots/sets/year into data/card-stats.yaml (slow, resumable)
npm run battle-sim          # plays the battle prototype's fights many times, prints win rates
npm run tactics-sim         # plays whole runs of the tactics game by itself, prints win rates, where they are lost and how long the collection takes (about a minute); -- figures measures each figure instead
npm test                    # the checks in tests/
npm run lint                # finds likely mistakes in the code; this and the tests have to pass before anything is published
npm run held-items          # builds what the 3D figures hold into assets/figures_3d/items/; who holds what is data/held-items.yaml; also draws their icons, -- --icons only those
npm run minikits            # builds the minikits into assets/figures_3d/minikits/, from Stud.io files with ten named submodels: -- <file>.io; without a file, all again
npm run canisters           # builds the canisters the packs throw out into assets/figures_3d/canisters/, from the lists in scripts/canister-builds/; -- <file>.io for a new one
npm run scenery             # builds what stands on the 3D board of the arena into assets/figures_3d/scenery/, from the lists in scripts/scenery-builds/; -- <file>.io for a corrected one
npm run figures-3d          # builds the 3D figures of every card into assets/figures_3d/, from LDraw parts; -- --theme star-wars, or a Stud.io file of one built from bricks; then lists their parts for the creator, -- --parts only that
```

Run `cutouts` before `thumbnails` when adding a figure — thumbnails are built
from the cutout so the padding is transparent, and fall back to the
white-background original if no cutout exists yet. `cutouts` never replaces one
that's already there, since some are fixed by hand; `thumbnails` always
regenerates every one, since a thumbnail is only ever a mechanical resize of
its cutout, never edited by hand itself.

## Where things are

| Path | What |
| --- | --- |
| `data/` | The collection, as YAML. `themes.yaml` lists the themes; one file per theme. `cards.yaml` is the trading-card layer on top; `sets.yaml` the sets, listing their figures by ID; `battle.yaml` the battle prototype's cards and decks; `personalities.yaml` how the 3D figures stand; `held-items.yaml` what they have in their hands; `faces.yaml` which face is in front, for heads with two; `shots.yaml` what their guns shoot; `stretchy.yaml` who can stretch; `minikits.yaml` the models collected in ten pieces; `rarity.yaml` how rare each character is, for the cards, the battle game and the tactics game; `tactics.yaml` the pieces, maps and numbers of the test arena, and `tactics-looks.yaml` how their attacks look in 3D. |
| `src/pages/` | The pages, in three places: Collection (`collection/`, Sets), Packs (`packs/`, `minikits/`), Play (Versus, `battle/`, `creator/`). |
| `src/game/tactics/` | The rules of the tactics game, in plain JavaScript; its page is `src/pages/arena/`. |
| `src/components/` | Pieces shared between pages: `ui/` (button, header, filters, sheet), the top bar, the figure details, the token, the icons. |
| `src/data/collection.js` | Reads the YAML and builds the model every page uses. |
| `assets/` | What the site serves: `minifigures_images/thumbnails/`, `.../cutouts/`, `theme_backgrounds/`, `full_arts/`, `set_images/`, `figures_3d/`. |
| `source_images/` | Full-size originals. Not served, only used to make the two sizes above. |
| `scripts/` | Image tools and the BrickLink scripts; `scripts/lib/collection.js` is how the JS ones read the collection. |
| `figures-3d/` | What the 3D figures are built from: LDraw parts, photos. Ignored by git, filled by `npm run figures-3d`. |
| `.claude/skills/minifigures/` | The skill for adding figures and sets, and for fixing pictures and 3D models. Start there for either. |
| `docs/` | Longer explanations, listed below. |

## Rules worth knowing before changing things

- **A character is not the same as a variant.** Visibly different versions of a
  figure are separate characters, and repeated names are intentional; only in Harry Potter are
  someone's outfits variants, one character for each `section`. In Ninjago each suit is a character,
  in the `section` of its season. See
  [docs/data-model.md](docs/data-model.md).
- **The game's own sounds never leave this computer.** `docs/prototypes/unlock/game-audio/`
  is ignored by git and never part of a build; the site makes its sounds in code.
- **3D parts come only from ldraw.org,** never from Stud.io (the few it lacks we draw ourselves,
  in `scripts/figures3d-parts/`), and their authors have to be named
  where the figures are shown. See [docs/figures-3d.md](docs/figures-3d.md).
- **Images are never referenced by hand.** A variant carries a BrickLink ID like
  `sw0812`, and the code builds every path from it.
- **Pushes to this repo fail if they are large.** Keep commits small; see
  [docs/deployment.md](docs/deployment.md).

## The documents

- [docs/architecture.md](docs/architecture.md) — how the app is put together.
- [docs/data-model.md](docs/data-model.md) — the YAML, field by field, and how to add a figure.
- [docs/images.md](docs/images.md) — the three image sizes and the scripts that make them.
- [docs/ui-design.md](docs/ui-design.md) — the layouts, the card packs, and why each one behaves as it does.
- [docs/battle-design.md](docs/battle-design.md) — the battle prototype: what it is meant to be, its rules, the icons to draw.
- [docs/figures-3d.md](docs/figures-3d.md) — the 3D figures: how they are built from LDraw parts, how to correct one, what may be shown.
- [docs/figures-3d-gaps.md](docs/figures-3d-gaps.md) — which 3D figures lack a piece or a model, and which part would solve it; written by `npm run figures-3d`.
- [docs/frontend-rebuild.md](docs/frontend-rebuild.md) — why the pages were merged into three places, and the measurements behind the unlock show.
- [docs/deployment.md](docs/deployment.md) — GitHub Pages, the workflow, the push problem.
- [docs/prototypes/](docs/prototypes/) — the wireframes the design came from.
- [docs/open-items.md](docs/open-items.md) — known issues and what was planned next.
- [docs/battle-game.md](docs/battle-game.md) — design for a turn-based battle game on top of the collection; not built yet.
- [docs/game-proposals.md](docs/game-proposals.md) — the battle game now proposed: rarity set by hand per character, roles, factions, and the tactics game to build; not built yet.
- [docs/game-roster.yaml](docs/game-roster.yaml) — the role and abilities of its 335 characters; a draft to correct by hand, read by nothing yet. Their rarity and looks are in `data/rarity.yaml`.
- [docs/tactics-design.md](docs/tactics-design.md) — a new turn-based tactics roguelike, independent of the battle documents above: core loop, twelve figures, missions, rarity, unlocking, the build plan and how Into the Breach works; single battles, the run and the collection are built.
- [docs/tactics-prototype.md](docs/tactics-prototype.md) — the first thing built of that game: a test arena with six single battles that follow the rules of Into the Breach, where those come from, and as switches what departs from them; the run around them is in the design.
- [docs/engine-choice.md](docs/engine-choice.md) — which engine the tactics game would move to, what that costs and when it is worth it.
- [docs/arena-3d-proposal.md](docs/arena-3d-proposal.md) — that arena on a 3D board built from bricks: what was decided, how it is built, and what is left: judging it by playing.

## History in one paragraph

It began as a static page of HTML, CSS and vanilla JavaScript with the collection
hard-coded in five `.js` files. That version was cleaned up, then moved to Vite and
React with the data in YAML. Seven pages grew one at a time and were then rebuilt as three
places with one look, sounds and an unlock show
([docs/frontend-rebuild.md](docs/frontend-rebuild.md)). Work that
is still open is in [docs/open-items.md](docs/open-items.md).
