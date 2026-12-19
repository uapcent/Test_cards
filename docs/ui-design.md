# The layouts and why they work this way

The site keeps three ways of looking at the same collection, plus the voting page, the card packs and the sets.
They were drawn as wireframes before any of them was built; the boards are in
[prototypes/](prototypes/) and the decisions taken from them are recorded here.

The look comes from the LEGO game character-select screens: a dark ground, a gold
accent, wide-tracked display type, key prompts along the bottom. Nothing copies
artwork from those games — the icons and shapes are drawn here.

## Tokens — the home page

Round portraits, one per character, grouped by theme with the owned count beside
each heading. A counter at the top shows the whole collection, with a percentage
and a thin progress bar under it, and each filter button shows how many
characters it currently matches.

**The counter, filters and selected figure stay on screen.** That block is
sticky, so it never scrolls out of view while the grid below it does — on a
collection this size you'd otherwise lose sight of what's selected a few
themes down. Each theme heading is also a button that collapses its grid, for
jumping past a theme you're not looking at right now. Both only apply above the
720px breakpoint: stacked on a phone, the selected figure is too tall to pin
without hiding most of the grid, so there it scrolls away normally instead.

**The selected figure gets the theme's own backdrop**, the same picture-behind-
a-colour-wash treatment as the Showcase page below, dimmed and blurred so it
reads as atmosphere rather than another figure.

**One token per character, not per variant.** Variants live inside the details
menu, the way the games let you pick a character and then a costume.

**Hovering previews, clicking keeps.** Moving the pointer over a token shows that
figure in the header, like moving the cursor in the game. Clicking pins it and
opens the details; when the pointer is elsewhere, the pinned figure is the one on
show. Arrow keys move between tokens and preview as they go, Enter opens the
details, Tab jumps to the next theme, Escape closes.

**The header has a fixed height.** This matters more than it looks. It used to grow
when a name wrapped onto a second line, which pushed the grid down, moved the token
out from under the pointer, restored the short name, and flickered between two
figures forever. Both the name and the fact list now have reserved space, so
nothing below them can move. Any change to that block should keep its height
constant.

**Token states**, all readable at 52 px:

| State | Drawn as |
| --- | --- |
| Owned | full-colour portrait |
| Some variants owned | gold segment around the ring |
| Not owned | darkened portrait with a padlock |
| No picture | black disc |
| Replica (not official LEGO) | dashed lilac ring |
| Wishlist | gold star |
| Several variants | small count |

On a phone there is no hover, so a tap opens the details as a bottom sheet.

## Showcase — the big one

Theme tabs across the top, a grid of slanted tiles, the variant list, and the
chosen figure shown large with a reflection.

**Only a click changes the figure.** Hovering does nothing and arrow keys move
focus without changing the panel. The large figure is a big thing to swap, and
having it flick about while the pointer crosses the grid was not wanted.

**Not-owned figures are silhouettes.** A black shape reads as "not collected yet"
immediately, and it works because the cutouts have no background.

**Q and E switch themes**, matching the shoulder-button feel of the games; the
tabs are also ordinary buttons. Theme switching steps from the current index
rather than a captured one, so holding the key does not stall on one theme.

**The reflection is the same picture at the same size**, flipped and clipped to a
strip, so it mirrors the figure exactly and greys out with it. It was originally a
smaller copy squeezed into a fixed box, which looked wrong and stayed in colour
when the figure went grey.

**The backdrop** is per theme, spanning the right side of the page: strongest
behind the figure, invisible on the left, faded top and bottom, dimmed and blurred
so it never competes with the figure.

On a phone the figure moves to the top, the variants become chips and the tiles
drop to three columns.

## Classic — the original page

The page as it existed before any of this, ported unchanged: a dark grid of cards,
hover tilts them, clicking cycles through a character's variants, the "i" button
opens the details, two checkboxes filter. It was kept because it is dense and
familiar, and because the new layouts should be judged against it.

The only deliberate change is the layout switcher replacing the old "Super Secret"
link. Drag-to-reorder was dropped in the port; it never saved anything.

Cards glow on hover in the character's `glow` colour, and characters without one
do not glow. That is intentional, not an oversight.

## Rankings

Two pictures, pick the better one, Elo ratings with K = 32 stored in the browser.
Pairs are drawn from figures within 150 rating points of each other so the
comparisons stay interesting. Reached from the layout switcher.

It is drawn as the versus screen of a fighting game, built from the pieces the
other layouts already use, because the first version (white photo cards and a
plain list) looked like a different site.

**Two slanted panels, one per figure.** They are the Showcase tiles made large:
the same slant, the same gold border on hover, the cutout standing on a
reflection, and the theme's colour washed behind it, with its picture when the
theme has one. The right panel mirrors the left. Each row inside is skewed back
around its own middle rather than the whole block at once, so the theme line
follows the slant at the top and the name follows it at the bottom; skewing the
block as one cut text off the corners.

**The figure fits whatever height is left.** The stage is a size container and
the figure's height is worked out from it, leaving room for the reflection and
for the lift on hover, so the name plate is never pushed out and a raised weapon
never runs into the theme line. The page fits a 700 px tall laptop screen
without scrolling.

**Standing on show.** Each panel carries its rank and rating, or "Unrated". The
leaderboard lists only figures that have had at least one vote, since everyone
else sitting at 1000 says nothing, and highlights the last winner. A line at the
bottom reports the last round, and is announced to screen readers.

**Keys**: Left and Right (or A and D) pick, S skips a pair without recording
anything. Held keys are ignored so one press is one vote, and nothing fires with
Alt, Ctrl or Cmd held, because Alt+Left is the browser's Back.

**Not-owned figures are shown in full colour**, unlike the Showcase silhouettes,
because you cannot judge a black shape. A padlock and "Not owned" mark them.

On a phone the panels stay side by side, since comparing is the point; the theme
name shrinks to its icon and the leaderboard moves below.

## Packs

Booster packs of trading cards, one card per variant with a picture (443 today).
Tear the pack, turn the cards over one at a time, keep them in an album. Nothing is
saved: closing the tab empties the album, on purpose.

**Rarity ladder.** Each tier is a template, an effect and a border:

| Tier | Template | Effect | Border |
| --- | --- | --- | --- |
| Common | Classic frame | none | grey |
| Rare | Classic frame | holographic figure | grey |
| Epic | Full art | none | gold |
| Legendary | Full art | foil | gold |
| Gold | Classic frame | gold-tinted figure | gold |
| Die-cut | Sticker | none | white |

Gold is the top of the ladder and is drawn from the Epic and Legendary figures, so a
Gold Common cannot exist. Every pack also carries one die-cut sticker; stickers never
get an effect, and are not a tier that can be rolled.

**A figure's tier is fixed, a pull is random.** Each variant has a base tier, worked
out in `src/data/cardPool.js` from a score and cut into shares (5% Legendary, 10% Epic,
25% Rare, the rest Common). A pull first rolls a tier from the odds, then draws a figure
of that tier, so Darth Vader is always Legendary and Jar Jar always is not. The score
is fame plus scarcity:

- **Fame:** 5 points for being in the `iconic` list in `data/cards.yaml`, and half a
  point for each time LEGO remade the name in the collection (up to 2).
- **Scarcity, up to 5 points**, from BrickLink numbers in `data/card-stats.yaml`: how
  few lots are for sale (half the weight), how few sets the figure came in (0.3) and how
  old the release is (0.2). Each is a standing among all figures, not a raw number, so
  one very expensive or very common figure cannot distort the rest. This is what puts a
  convention-exclusive Batman above the everyday one, and lets a scarce figure that is
  not on the iconic list outrank a common one that is.
- A tiny stable nudge, so exact ties always break the same way.

A figure with no stats counts as middling, not rare or common. `overrides` in
`cards.yaml` pin single figures by BrickLink ID.

**Full art is the exception to "no hand-made images".** `assets/full_arts/<id>.webp`
replaces the cutout on Epic and Legendary cards; without one the cutout is used. Drop a
PNG there and run `npm run full-arts`.

**Sub-themes give a card its look.** Every card has a theme and often something narrower
inside it: a faction (Galactic Empire, Jedi), a hero family (Bat Family, X-Men), an
episode or a season (The Prequels), a series (Skulkin, Pirates). A sub-theme is defined
in `data/cards.yaml` and supplies an icon, a colour and, if you add a picture, a
backdrop; whatever it leaves out comes from the theme. A card belongs to one, chosen
by its character name or by its variant label (labels already say "Episode III" or
"Mars Mission"), and the first match in the theme's list wins, so narrow ones go
before broad ones. The card's footer names the sub-theme, or the theme without one.
The icon replaces the diamond; the drawings are generic placeholders in `icons.jsx`.

**Fitting the figure.** Every figure is drawn at the same height with its feet on the
same line, and its width simply follows the picture, the way the Showcase does it; the
per-variant `scale` shrinks small pieces (droids, children) but never enlarges a big
one, since it would only lose its head to the frame. On a frame card (Common, Rare, Gold)
the art window is a fixed size, so figures stand on its lower edge with a little room
above, and a wide one (wings, a cloak) is cut by the inner frame. On a full-art card
nothing clips it and a wide figure spills past the card, limited to about 130% of the
card's width, and on hover it also grows and slides with the pointer. A figure's shape
is read from its picture the first time it is shown. Head and foot bars have fixed
heights, because the window used to shrink whenever a name carried a variant label,
which is what made some figures seem to hover.

**Foil flows.** Bands of the whole spectrum stream across the card, faster and further
the more the pointer moves, and drift by themselves while nothing is hovering. A soft
bright band follows the pointer, and a few sparkles twinkle at irregular spots (evenly
spaced dots read as a grid). It uses `screen` blending so it shows on dark art, and
reduced motion switches the drift and the twinkle off.

**Gold is always a dark card**, whatever the theme, so the gold has something to
stand out against.

**The pack is a stack.** The cards still to open fan out behind the current one, up
to five, with plain backs that give nothing away. Only the card on top glows in its
tier's colour.

**The reveal is built for anticipation.** The back of an unopened card glows in its
tier's colour before it is turned, Epic and above wait a moment while a riser builds,
then flash, shake and burst. Cards come worst to best, the die-cut first, and a run of
good pulls raises the chime's pitch. Reveal all skips ahead and plays only the best
card's sound. Reduced motion turns off tilt, shake and the flash.

**Settings are on the page** (pack size up to 100, the odds of each tier, sticker and
guaranteed-Rare toggles, sound and volume) with presets for Normal, Lucky, All
Legendary and All Gold. Odds are weights, not percentages; the page shows the
resulting percentages.

## Sets

The sets in `data/sets.yaml`, as tiles grouped by theme, newest first. A counter at the top
says how many are owned, wanted (on the wishlist) and neither, and how many of their figures
are in the collection. Filters: All, Owned, Wanted, Not owned, Missing figures, Replicas; and, when sets span more than one
theme, a row of theme chips to show just one.

**Collectible series figures are not shown.** BrickLink gives each one a set number
(`col26-10`, `colmar2-2`), but the box holds only that figure, so it counts as a figure: no
tile, not counted, and not listed under "In your sets". They stay in `sets.yaml`. A complete
series (`71047-2`) is still a set.

**A tile is a box.** With a picture (`npm run set-images`, see [images.md](images.md#set-pictures))
the set stands on the theme's colour and backdrop picture, darkened further so the model
shows, with its number on a tag in the theme's colour; the panel shows the picture large
above the name, on the same backdrop. Without one, the tile is the backdrop with the set
number on it. Either way it has a row of small
tokens for its figures and a have/total count. Sets you do not own are desaturated. The
badge says Complete, Owned, Wanted, Not owned or Replica. *Wanted* is only a set with
`wishlist: true`; one that is neither owned nor wanted, usually the set one of your figures
came in, says *Not owned* in grey. Replicas use their own dashed lilac, the colour that
marks a replica everywhere.

**Choosing a set shows its figures** as tokens in the panel on the right, drawn the same way
as on the Tokens page; a token opens the usual details panel, which in turn lists "In your
sets" with links back here (`#/sets?set=76026-1`). A figure the collection does not have is
a black disc that links to BrickLink. On a phone the panel moves below the tiles.

## Card editor (local only)

`#/card-editor` is a tool for setting up the trading cards' look without editing YAML by
hand. **It only exists under `npm run dev`.** `App.jsx` adds the page only when
`import.meta.env.DEV` is true, which Vite turns into `false` in a build and drops the
branch, so the editor, its styles and the `yaml` package it needs never reach the
deployed site (a build was checked for them). The page refuses to render outside dev as
well, as a second lock.

It edits files in memory and gives them back as downloads, to be put over the ones in
`data/`; the dev server then reloads them. `cards.yaml` and `themes.yaml` are always
offered, and a theme file (`ninjago.yaml`) appears as a third download once a figure of
that theme has been changed. Nothing is written anywhere else.

- **Themes:** a theme's icon, colour and backdrop picture (`themes.yaml`).
- **Sub-themes:** add, delete, rename and reorder them, set an icon, colour and backdrop
  (each can be left to inherit the theme's), and which character names and variant
  labels they take. The order matters, since the first match wins.
- **Figures:** pin a rarity, choose a sub-theme or give an icon to one figure: the
  `overrides` of `cards.yaml`. The same panel sets the variant's **favourite**,
  **description** and **source**, which are collection data and so are written to the
  theme file. Making a variant the favourite clears the character's previous one.

Every change shows on a real card in three layouts (frame, full art, sticker), each with
a caption. A figure that has a full-art file gets a full-art card beside the others even
when its rarity is a frame one, so it can be judged before the rarity is raised; a
full-art tier without a file says "no full art, cutout". A backdrop
can also be tried from a picture on your computer before it is in the folder: it is
previewed only in that tab, and the editor reminds you to put it in
`assets/theme_backgrounds/`, run `npm run theme-backgrounds` and restart the dev server,
which reads the folder once at start-up.

The files are edited as YAML documents, so every comment survives, and an unedited file
comes back byte for byte (one blank line before the `overrides` comment in `cards.yaml`
is the only known difference).

## Register and Check (local only)

Two more pages that exist only under `npm run dev`, added and locked the same way as the
card editor.

**`#/register`** adds figures from BrickLink. Give a catalog URL or a code; the dev server
fetches the page (the browser cannot, BrickLink sends no CORS headers) and the form comes
filled with the name, label, year and a guessed theme, the same guesses `npm run register`
makes. It warns if the code is already in the collection or the list, and when the name is
already in the theme it asks whether this is a variant of one of them or a separate
character, since names repeat on purpose. *Add to the list* keeps the figure in the tab
and saves its full-size picture into `source_images/` (the one file this page writes; it
skips a picture already there). *Download* gives each touched theme file with the new
figures written in, comments intact, to put over the file in `data/`. Then the *Make
cutouts and thumbnails* button (`POST /__dev/make-images`) runs `makeCutouts.py` and
`optimizeImages.py --missing` for the figures in `data/` that lack them. It has to come
after the files are in `data/`, since the scripts read the collection from there, and it
only fills gaps: `--missing` skips thumbnails that exist, because the full
`npm run thumbnails` redoes all of them and takes about six minutes.

**The Set tab** of `#/register` adds a set. Give a set number or URL; the dev server reads
the set's catalog page and its inventory tab (`/__dev/bricklink-set`; the older inventory
page turns scripts away) and lists the minifigures in the box. Each is matched by ID: one you
own needs nothing, one in a theme file that you do not own can be marked owned, and a new
one is filled in for registering the way the figure tab would, including the "variant or a
separate character" question. "I own it" ticks every figure, "I want it" unticks them; a
new figure can also be left out of the collection, and stays in the set's list. Tick
*Replica* for a set that is not official LEGO. Both tabs share one list and one export, so
a theme file touched by both comes out once, and `sets.yaml` is offered next to the theme
files; a set already in it is replaced where it stands.

**`#/check`** goes through every figure straight from the YAML and lists what is missing.
Problems: no code, an odd or repeated code, no cutout, no thumbnail, no `owned`. Notes
(hidden until you tick them): no original in `source_images/`, a web link instead of a
code, no year, no set. It also lists image files no figure uses, and a full art that is
not named after a code or not yet optimised. The folders are read from the dev server
each time, so *Check again* sees a fix without a restart.

The endpoints behind both are `/__dev/files`, `/__dev/bricklink`, `/__dev/bricklink-set` and `/__dev/picture`, in
`vite.config.js`. They are a dev-server plugin (`apply: "serve"`), so a build has none.
The parsing of a catalog page is shared with the command-line script in
`scripts/lib/bricklink.js`.

## Review sets (local only)

**`#/review-sets`** is the third local page, added and locked like the others. The sets
came after the figures, so the two disagree in places; this page finds where and asks what
is true, in four tabs:

- **Do you own the set?** Sets not owned and not wanted that hold a figure you own. *I have
  this set* marks it owned; *I have a replica* marks it owned and `replica: true`, and its
  owned figures replicas too; *Came loose / not sure* changes nothing (many figures came
  from BrickLink on their own, and BrickLink no longer keeps the order history that would
  say which); *Remove set* deletes it.
- **Owned sets lacking figures:** an owned set with figures not owned or not in the
  collection. *I have all its figures* marks the ones in the collection owned; the others
  have to be registered from the Register page's Set tab first.
- **Replica mix-ups:** an owned replica set with official figures, or an owned official set
  with replica figures.
- **Figures in no set:** owned figures no set lists, each with *Add to a set…* or *Loose
  figure*.

Each figure in a set shows the other sets that list it, in gold when one of them is owned,
which is usually the sign that it is in a set it did not come from. *Other set…* moves it
to a set already in the file, or to a new one given a number and a name; *Remove* takes it
out. A set you do not own that loses its last figure this way is deleted with it.

Like the card editor it edits in memory and offers `sets.yaml` and any touched theme file
as downloads. An answer that changes nothing (*came loose*, *that's right*) is remembered in
the browser's `localStorage`, not in the data, so the question stays away without the
files carrying a flag for it; *Show answered* brings them back.

## Details panel

Shared by Tokens and Classic: portrait, name, a bar per variant showing what is
owned, the variant strip, and the facts — status, year, set link, BrickLink ID.
Rows with nothing to show print a dash rather than disappearing, so the panel does
not change shape as you move between variants. The two exceptions are About
(`description`) and Inspired by (`source`): few variants have them yet, so they appear
only when there is something to say. The same two show on Showcase (under the variant
list and in the facts) and on the Tokens page, in the left column of the selected panel,
whose height is fixed so that they cannot move the layout.

## Accessibility

Everything clickable is a real `button` or `a`. Icon-only controls carry
`aria-label`, tokens announce their state ("Batman, some variants owned, 6 of 7
variants"), the dialog is a labelled `role="dialog"` that takes focus and closes on
Escape, and every layout is reachable with the keyboard alone. Touch targets are at
least 44 px.

## The wireframes

[prototypes/](prototypes/) holds the seven boards this design came from, together
with the notes written beside them. They are the source files of a canvas artifact
and are kept here so the thinking survives without it.
