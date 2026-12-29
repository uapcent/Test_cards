# The layouts and why they work this way

The site has three places, each with a few pages:

| Place | Pages |
| --- | --- |
| **Collection** | Figures, Sets |
| **Packs** | Open, Roster, Album |
| **Play** | Versus, Battle, Creator |

It used to be seven separate pages that had grown one at a time, three of them showing the
same figures. Why and how they were merged is in [frontend-rebuild.md](frontend-rebuild.md).

The look comes from the LEGO game character-select screens: a dark ground, a gold
accent, wide-tracked display type, slanted shapes, key prompts along the bottom. Nothing
copies artwork from those games: the icons and shapes are drawn here.

## What every page shares

**The bar.** How far the collection is, the three places, and the sound. On a phone the
places move to the bottom, within reach of a thumb. Under `npm run dev` there is also a
spanner, the Workshop, with the local tools. Old addresses (`#/tokens`,
`#/showcase`, `#/classic`, `#/rankings`) open the page that replaced them.

**One set of parts**, in `src/components/ui/`: the button, the page header (its pages are the
tabs and the open one is the title), the filter bar, the theme tabs, the sheet, the key
hints. A page should not need a button of its own.

**Motion has three speeds**, set in `app.css`: 0.12 s for everyday things, 0.24 s for a
change of screen, 0.6 s and up for a show. Pages slide in from the side their tab is on,
tiles pop in one after another, and anything pressed dips like a stud. With reduced motion
turned on in the system, all of it is off.

**Pause stops what moves by itself**: the 3D figures and the foil of the cards, on every page. The button is beside *3D* in the
details and in Versus, and on the Creator, the Album and the battle's 3D board. What you do yourself still moves, such as an
attack or turning a figure. The browser remembers it (`src/lib/animations.js`).

**Sound means the same everywhere**: a tick for moving over a figure, a click for pressing,
a lower one for closing, air for changing theme or place, a dull knock for someone you do not
have, and a drop for someone you do. They are played in one place (`src/lib/uiSound.js`), so a
new button has its click without asking. Sound is on from the start; browsers keep it silent
until the first press.

On the owner's computer a picked figure also speaks, right after the drop or the knock, and those with
no voice of their own draw their lightsaber or blaster. In Versus and Battle a blow sounds like the
weapon, even when the 3D figure happens to kick. Moving, pressing, closing and the knock are the game's menu sounds there.
In the Minikits gallery a finished kit runs its engine while it is in the middle, if the game has one for it, and stops for the
details, or while it is watched being built. An unfinished one is silent. A 3D figure with
[thrusters](figures-3d.md#thrusters-that-burn) or a [lightsaber](figures-3d.md#lightsabers) hums softly for as long as it is shown in the details or in Versus. The published site keeps its made-up sounds; see
[architecture.md](architecture.md).

## Collection: Figures

Themes and filters over a grid on the left, the chosen figure standing large on the right with
everything there is to know about it.

**Tokens and Showcase are two ways of drawing the same grid.** Tokens is the dense one: round
heads, about ten to a row. Showcase has the whole figure on a slanted tile. The theme, the
filter, the chosen figure and the keys stay the same when you switch, and the browser
remembers which one you use.

**"All" is the first theme**, with every theme under its own heading; a heading opens that
theme. A theme can be divided further: Harry Potter is in *Years 1-4* and *Years 5-7*, and Star Wars in the *Prequel Trilogy*, the
*Original Trilogy* and *Others*, and Ninjago in the seasons of the show, each with its own count, here and
on the packs' Roster (`section` in the theme file). Q and E step through the themes, as the shoulder buttons do in the games. Choosing a theme
puts someone from it on the stage, the first one you own.

**Moving names, choosing shows.** Moving over a figure, or to it with the arrow keys, ticks
and names it at the bottom. Only a click or Enter puts it on the stage: the large figure is a
big thing to swap, and having it flick about while the pointer crosses the grid was not
wanted. The bottom line has a fixed height, so a name can never move the grid under the
pointer.

**One token or tile per character, not per variant.** The variants are on the stage, the way
the games let you pick a character and then a costume.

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

**On a tile, a figure you do not own is a silhouette.** A black shape reads as "not collected
yet" immediately, and it works because the cutouts have no background.

**The figure drops onto the stage**, bends its knees and straightens up. The reflection is the
same picture at the same size, flipped and clipped to a strip, so it mirrors the figure exactly
and greys out with it.

**Below 1100 px there is no room for the stage**, so a press brings the same thing up in a
sheet.

## Play: Versus

Two pictures, pick the better one, Elo ratings with K = 32 stored in the browser.
Pairs are drawn from figures within 150 rating points of each other so the
comparisons stay interesting.

**Two slanted panels, one per figure.** They are the Showcase tiles made large:
the same slant, the same gold border on hover, the cutout standing on a
reflection, and the theme's colour washed behind it, with its picture when the
theme has one. The right panel mirrors the left. Each row inside is skewed back
around its own middle rather than the whole block at once, so the theme line
follows the slant at the top and the name follows it at the bottom; skewing the
block as one cut text off the corners.

**The winner strikes.** It lunges, the other is knocked over, and the points each won or lost
come up. That takes 0.6 s. The vote is saved before it starts, and pressing again meanwhile
does nothing, so a fast hand cannot vote on a pair it has not seen.

**The figures stand there in 3D** when both have a model, each half turned to the other and with
its own way of standing ([personalities](figures-3d.md#how-a-figure-stands)). If one has none, both
are pictures, since anything else would not be a fair fight. The winner strikes and the loser falls to pieces,
which takes 1 s instead of 0.6. They cannot be turned, because the panel is the button that
votes. **3D** under Skip goes back to the pictures; it is the same choice as in the figure's
details. The picture stands there until the model has arrived.

**The figure fits whatever height is left.** The stage is a size container and
the figure's height is worked out from it, leaving room for the reflection and
for the lift on hover, so the name plate is never pushed out and a raised weapon
never runs into the theme line.

**Standing on show.** Each panel carries its rank and rating, or "Unrated". The
leaderboard lists only figures that have had at least one vote, since everyone
else sitting at 1000 says nothing, and highlights the last winner. A line at the
bottom reports the last round, and is announced to screen readers.

**Keys**: Left and Right (or A and D) pick, S skips a pair without recording
anything. Held keys are ignored so one press is one vote, and nothing fires with
Alt, Ctrl or Cmd held, because Alt+Left is the browser's Back.

**Not-owned figures are shown in full colour**, unlike the silhouettes of the Collection,
because you cannot judge a black shape. A padlock and "Not owned" mark them.

On a phone the panels stay side by side, since comparing is the point; the theme
name shrinks to its icon and the leaderboard moves below.

Battle, another page here, has a document of its own: [battle-design.md](battle-design.md).

## Play: Creator

A figure put together from the parts of others: headgear, a head, a torso, something on the torso, legs, and an item in
each hand. All parts are treated the same, whether the figure they come from is owned or not. It needs 3D; without it
the page only says so.

**The slots, the figure, the parts.** The slots on the left say what it has on, the parts on the right are those of the
slot that is open. The figure is always in sight: on a phone it stays at the top with the slots under it, and only the
parts scroll. Choosing puts a part on at once.

**Some parts rule out others.** A head in a shape of its own, like Yoda's, leaves no room for headgear, and a bow
takes both hands. The slot that is then blocked says why. Choosing something for a hand empties the other if
either needs both. An ordinary head brings back the headgear that one like Yoda's took off. A cape or armour may cut through the headgear a
little: that is allowed by hand, as with the real toy, and only Random keeps away from it.
The rules are in `recipe.js`, apart from the page, so that `tests/creator.test.js` can try a thousand random figures.

**Random** changes every slot without a lock, and fills those that may be empty about as often as real figures do.
**Build it** builds the figure from its pieces, as in the packs. The buttons under it are the moves of what it holds.

**Other face** is there for a head that has two, and turns it round under the headgear. It goes into the link and is saved with the
character; another head starts with its own usual face. A helmet whose visor opens does so here too, over any head.

**Keeping one.** The figure being made is there again after a reload. *Save* keeps it under a name in this browser, and
*Saved* opens, renames and deletes them; a deleted one can be brought back. *Share* copies a link with the whole recipe in it, so it works in any
browser. Opening a link saves nothing. A part it names that is not there any more is left out, and the page says which.

**A part goes by a figure that has it**, not by a number of its own, so links and saved characters still work when the
list of parts is made again ([how](figures-3d.md#the-parts-for-the-creator)).

## Packs

Booster packs of trading cards, one card per variant with a picture. Choose a booster, tear
it, turn the cards over one at a time, watch the characters join their roster, and keep the
cards in an album.

**One booster per theme**, so that every character lands in the same roster and the roster
visibly fills. Medieval, Miscellaneous, One Piece, Monster Fighters and Harry Potter are too
small to fill one (one pack nearly finished the smallest) and share "Odds & Ends"; the list is
`shared_booster` in `data/cards.yaml`. The Mixed pack holds at most three themes: six fully
random cards come from 4.3 themes on average, and most rosters would come up for a single
character.

**The pack is a printed foil bag**, after the ones in Pokémon TCG Pocket: a strip on top with the
theme's name, and under it a title and three characters who can come out, one in front and two
over the shoulders. The titles and characters are `boosters` in `data/cards.yaml`. The one in
front uses its full art when it has one, which is what makes Vader's pack the best looking; a
new full art for a star improves its pack too. The small packs on the shelf are the same drawing
(`Booster.jsx`), since all of it is sized from the pack's width.

**Tearing follows the finger.** Swiping along the pack, either way, runs a line of light along
the seam and lifts the strip; past 45% it comes off by itself, before that it springs back. A
press or Enter tears it too. Up and down still scroll the page.

**The cards come out of the bag** (`useEmerge.js`): the bag is drawn in two halves with the deck
between them, the deck slides up out of its mouth, then the bag drops away while the cards grow
into their place and fan out. About 1.3 s, and a press skips it. With reduced motion the cards
are simply there.

**The unlock.** After the last card, the roster rises with a "?" for everyone not yet
unlocked, and each character of the pack is held up and flown to their seat, the best one
last. It copies the character unlock of LEGO Star Wars: The Complete Saga; what the game does,
and what makes it satisfying, was measured and is in
[frontend-rebuild.md](frontend-rebuild.md#the-unlock-animation). Another look of someone
unlocked flies too, and fills more of the ring round the seat; a repeat only hops. Finishing a
roster gets a wave of light and a fanfare. In a pack of more than ten, the best five fly and
the rest fill in as a wave. A press skips to the end. How long each part takes is `PACE` in
`src/pages/packs/unlock/UnlockShow.jsx`, and there is a bench to tune it on in
[prototypes/unlock/](prototypes/unlock/).

**Unlocked is not owned.** The roster is what came out of packs, not what is on the shelf, so
it has its own name, its own counter and "?" discs in place of padlocks. A gold star marks the
unlocked characters that you also own.

**Progress is saved in the browser**, when the pack is opened and before any card is shown, so
closing the tab halfway loses nothing. Filling half the roster takes about 52 packs, and all of
it about 400. The album and the roster leave out the cards still face down, so
they do not give a pack away. "Start over" is at the end of the settings, asks twice, and clears the minikits too.

**Six cards and something to build.** That is either a figure, which is one of the cards (Legendary or Gold), or, in a pack
without one, a canister with a piece of a [minikit](#packs-minikits), as long as there is one to build. About one pack in five
has a figure, so a minikit takes about 13 packs. The canister comes last and says which piece it is; the piece is put on
after the unlock, so a pack ends with the model growing. *Reveal all* skips the canister and the cards, but not those
two shows, which a press skips. A pack of 100 cards still has at most one canister.

**Ten packs at once** is in the settings, as *Packs at once*. They are torn, turned over and unlocked as one pack of 60 cards,
worst to best, but each is rolled on its own: its own guarantee, its own themes if it is Mixed, and its own figure or piece of a
minikit. Their pieces of one minikit come in a single canister and are put on in one show. Pieces left over when
a minikit is finished go to the next one, which has its own canister and its own show after it.

**The canister is that of the pack**, not of the minikit in it: Marvel, Batman and Star Wars have their own, Odds & Ends has a
ship in a bottle, and the others get the one of Star Wars (`canister` in `cards.yaml`).

**The wrapper stays under the cards**, because what there is to build is still in it, and rattles after the last card if a canister
is. Then it throws it out, as the foil bags do in *The LEGO Ninjago Movie Video Game*: it flies up, comes back upside down
at the top, shakes over a blaze of light, and out it falls.

**Rarity ladder.** Each tier is a template, an effect and a border:

| Tier | Template | Effect | Border |
| --- | --- | --- | --- |
| Common | Classic frame | none | grey |
| Rare | Classic frame | holographic figure | grey |
| Epic | Full art | none | gold |
| Legendary | Full art | foil | gold |
| Gold | Classic frame | gold-tinted figure | gold |
| Die-cut (no longer in packs) | Sticker | none | white |

Gold is the top of the ladder and is drawn from the Epic and Legendary figures, so a
Gold Common cannot exist. Packs had one die-cut sticker each until the canisters came. Whoever has some
keeps them in the album, with their filter; nobody else sees it.

**A figure's tier is fixed, a pull is random.** The tier is chosen by hand for each character,
in `data/rarity.yaml`, and all its looks share it; [`#/rarity`](#rarity-local-only) sorts it. A pull
first rolls a tier from the odds, then draws a figure of that tier, so Darth Vader is always
Legendary and Jar Jar always is not.

**Few Commons in a booster.** Only nameless kinds are Common, so DC has a single one and Dungeons &
Dragons none. Once a pack holds all of its booster's, a Common that is rolled becomes a Rare. The odds of
anything better stay the same, and a pack is not the same Common four times.

**A figure that is not in `rarity.yaml` yet** gets a guess, from a score in `src/data/cardPool.js` cut
into shares within its booster (5% Legendary, 10% Epic, 25% Rare, the rest Common). Until the rarities
were chosen by hand every card had this, and a classic fireman was Legendary while Sauron was Epic. The score
is fame plus scarcity plus size:

- **Fame:** 5 points for being in the `iconic` list in `data/cards.yaml`, and half a
  point for each time LEGO remade the name in the collection (up to 2).
- **Scarcity, up to 5 points**, from BrickLink numbers in `data/card-stats.yaml`: how
  few lots are for sale (half the weight), how few sets the figure came in (0.3) and how
  old the release is (0.2). Each is a standing among all figures, not a raw number, so
  one very expensive or very common figure cannot distort the rest. This is what puts a
  convention-exclusive Batman above the everyday one, and lets a scarce figure that is
  not on the iconic list outrank a common one that is.
- **Size, up to 4 points**, for the few figures with more than ten pieces, counted by hand
  under `pieces` in `data/cards.yaml`: 26 pieces give 2 points, 65 give all 4. BrickLink's
  numbers miss this: it sells Lord Business as 9 pieces, without the 56 of his stilts.
- A tiny stable nudge, so exact ties always break the same way.

**A mega build comes half as often** as any other card of its rarity, gold included:
`mega_builds` in `data/cards.yaml` lists them.

A figure with no stats counts as middling, not rare or common. `overrides` in
`cards.yaml` pin single figures by BrickLink ID, over `rarity.yaml` too.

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
reduced motion switches the drift and the twinkle off. The bands are drawn once and slide: when their colours moved
instead, every card was drawn again each time, and a full album was slow even with nobody touching it.

**In the album only the card under the pointer is in 3D**, and those off the screen are not drawn at all. Whatever reaches out of
a card has to fit in the margin around it (`--around` in `packs.css`), or it is cut.

**Gold is always a dark card**, whatever the theme, so the gold has something to
stand out against.

**The pack is a stack.** The cards still to open fan out behind the current one, up
to five, with plain backs that give nothing away. Only the card on top glows in its
tier's colour.

**The reveal is built for anticipation.** The back of an unopened card glows in its
tier's colour before it is turned, Epic and above wait a moment while a riser builds,
then flash, shake and burst. Cards come worst to best, and a run of
good pulls raises the chime's pitch. Reveal all skips ahead and plays only the best
card's sound. Reduced motion turns off tilt, shake and the flash.

**A Legendary is built before its card is turned.** The wrapper throws its pieces over the
floor and leaves; then, as in the LEGO games, they jump together from the feet to the hair, the camera closes in, and studs burst out
under the name; then the card turns over. It takes about nine seconds, 17 for Lord Business with his 65 pieces, and a click, Enter or
Space skips it. Building it first keeps the surprise: the hair or helmet, which gives away who
it is, comes last. A Gold card gets it too if its figure has a 3D model, and then the
whole figure is cast in gold, with its prints still to be read (`src/lib/three/gold.js`); the others,
Reveal all, reduced motion and a browser without 3D go straight to the card. So does a model that
takes more than 2.5 seconds to arrive. See [figures-3d.md](figures-3d.md#in-the-packs).

**Settings are on the page** (pack size up to 100, one or ten packs at once, the odds of each tier, and a
guaranteed-Rare toggle) with presets for Normal, Lucky, All
Legendary and All Gold. A preset leaves the number of packs as it is. The settings last as long as the tab. Odds are weights, not percentages; the page shows the
resulting percentages.

## Packs: Minikits

Small models of what a character is known for, collected in ten pieces and shown together. They copy the
minikits of LEGO Star Wars: The Complete Saga: what the game does, and what was measured, is in
[the plan](../openspec/changes/add-minikits/design.md). The tab is only there once `data/minikits.yaml` has a kit.

**Ten pieces, always.** A minikit is split into ten groups of bricks, whatever its size, so ten
packs finish one. You build one at a time, and choose which; after the tenth piece the next unfinished one follows.

**The show** (`MinikitShow.jsx`) is the end of a level in the game. The model comes down turning, with what
it had; the new group appears beside its place, waits, and slides in; the whole model gives way and the pink count goes up.
An unfinished one shrinks into the corner. A finished one bursts into its pieces and studs, and leaves a gold
brick. A press, Space, Enter or Escape goes to the end. When everything happens is in `src/lib/minikitShow.js`,
which the tests also read.

**The gallery** (`MinikitsPage.jsx`) is the row outside the Cantina: stands on a floor that reflects, five in sight at most and one on
a phone, with the chosen one in the middle, much larger than the others. It takes what the window has left. The arrows, the arrow keys and the tiles below move it. It goes
round, unless the theme has fewer kits than places, since one would be there twice. The one that leaves shrinks away at the end of the row. A kit without pieces is an
empty stand and a "?", so it does not give away what it looks like. Dragging turns the chosen one.

- *Watch it being built* plays the show from nothing up to the pieces you have, and changes nothing.
- *Hold to take it apart*, for a finished one, takes a group off every 0.15 s, and puts them back when let go. Space works too.
- *Build this one* makes it the one whose pieces the packs have.
- Under it is whose it is, and each opens that figure.

**The gallery does not give a pack away either:** a piece counts there once its show has played, or once the tab was closed.

**Less motion:** the model stands still, the groups are simply there, and nothing bursts. **Without 3D** there are the canisters,
the counts and the tiles.

## Sets

The other page of the Collection: the sets in `data/sets.yaml`, as tiles grouped by theme,
newest first, with the same theme tabs and filter bar as Figures. Each filter says how many
sets it has: All, Owned, Wanted, Not owned, Missing figures, Replicas. A line beside the themes
says how many of their figures are in the collection.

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

**Choosing a set shows its figures** as tokens in the panel on the right, into which its
picture grows out of the tile. They are drawn the same way as in Figures; a token opens the
same details in a sheet, which in turn lists "In your sets" with links back here (`#/sets?set=76026-1`). A figure the collection does not have is
a black disc that links to BrickLink. Below 1000 px the panel comes up in a sheet.

## Card editor (local only)

`#/card-editor` is a tool for setting up the trading cards' look without editing YAML by
hand. **It only exists under `npm run dev`.** `App.jsx` adds the page only when
`import.meta.env.DEV` is true, which Vite turns into `false` in a build and drops the
branch, so the editor, its styles and the `yaml` package it needs never reach the
deployed site (a build was checked for them). The page refuses to render outside dev as
well, as a second lock.

It edits files in memory, and **Save** writes the changed ones to `data/`: `cards.yaml`,
`themes.yaml` and the theme file of any figure that was changed. Every other line of a file
stays as it was, comments included, and git has the version before.

**How saving works**, here and on the Register and Review sets pages (`SaveFiles.jsx`,
`POST /__dev/save`): the page sends each file as it should become, and as it was when the page
opened. If the file is no longer that, something else changed it meanwhile, and nothing is
saved; nor is anything that is not valid YAML. Several files are written together or not at all.
The page then loads again. It used to give the files as downloads to put in place by hand.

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
and saves its full-size picture into `source_images/` (it skips a picture already there).
*Save* writes the new figures into the theme files ([how](#card-editor-local-only)), and then
makes their pictures: `POST /__dev/make-images` runs `makeCutouts.py` and
`optimizeImages.py --missing` for the figures in `data/` that lack them. The *Make cutouts and
thumbnails* button does the same at any time. It
only fills gaps: `--missing` skips thumbnails that exist, because the full
`npm run thumbnails` redoes all of them and takes about six minutes.

**The Set tab** of `#/register` adds a set. Give a set number or URL; the dev server reads
the set's catalog page and its inventory tab (`/__dev/bricklink-set`; the older inventory
page turns scripts away) and lists the minifigures in the box. Each is matched by ID: one you
own needs nothing, one in a theme file that you do not own can be marked owned, and a new
one is filled in for registering the way the figure tab would, including the "variant or a
separate character" question. "I own it" ticks every figure, "I want it" unticks them; a
new figure can also be left out of the collection, and stays in the set's list. Tick
*Replica* for a set that is not official LEGO. Both tabs share one list and are
saved together; a set already in `sets.yaml` is replaced where it stands.

**`#/check`** goes through every figure straight from the YAML and lists what is missing, and
what was [marked by hand](#marking-what-is-wrong-local-only).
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

Like the card editor it edits in memory until you press *Save*. An answer that changes nothing (*came loose*, *that's right*) is remembered in
the browser's `localStorage`, not in the data, so the question stays away without the
files carrying a flag for it; *Show answered* brings them back.

## Rarity (local only)

**`#/rarity`** sorts the characters of a theme by rarity, two at a time, on the Versus screen: *Who would you rather pull?* It
writes `data/rarity.yaml`, which the [cards](#packs) use, and the [battle game](game-proposals.md#1-rarity-belongs-to-the-character) is meant to.

- **As few questions as the rarity needs.** Legendaries and Epics get an exact order, by a binary search that starts in the rarity
  they have now. A Rare is only asked whether it beats the lowest Epic. A Common is a nameless kind, which is a fact and not a contest. That
  is 400 to 600 questions for all 312 named characters, depending on how good the first draft was; a full order would take about 1,300.
- **A rarity has so many places,** so whoever climbs into it pushes the lowest one out. The line at the bottom says who, with a button
  to leave them there and have one place more. **+** and **−** in the list do that at any time. One more Epic asks all the Rares again,
  because nobody knows which of them is the best.
- **A new figure comes first,** as *Who is this?* Another look of somebody takes no comparing, a nameless kind neither, and
  somebody new takes a handful of questions. *Check* lists the figures that are still in no line.
- **Pictures only, and no blow.** With hundreds of answers in a row, the 0.6 s of Versus would be most of the time.
- It saves whenever somebody has their place, so there is no *Save* button. *Undo* takes back answer after answer, in the file too.

The code is in `src/pages/editor/rarity/`; `raritySort.js` decides who meets whom and is checked by `tests/raritySort.test.js`. The
page does not import the file, and the dev server tells no open page that it changed (`handleHotUpdate` in `vite.config.js`), or
each save would load the page again. So reload to see new rarities on the cards.

## 3D figures (local only)

**`#/figures-3d`** is for looking over the 3D models one by one. One screen in three columns, of which only the outer two scroll,
so the figure is always in sight; under 1100 px they are one above the other.

- **The list** searches names, labels, IDs, themes, items and part numbers, and filters by what is left to do. The
  view is kept in the address: a link opens it, and Back returns to the figure before. A row shows
  the thumbnail, what it holds, and a sign: ✕ [marked by hand](#marking-what-is-wrong-local-only), ✓ checked, ↻ built again
  since, ● not exact.
- **The figure**, with the real one in a corner. *Like picture* looks at it from the same side, standing the same way. Under it
  are the moves that go with what it holds.
- **The tools**: *Equip* chooses what is in each hand by its icon, grouped by how items are used, since that decides how
  it fights. *Animate* tries poses and moves, and saves nothing. *Fix* has the marks, the notes of the build, and the prints to
  [correct](figures-3d.md#correcting-a-print).

Items lie on a lighter ground than the panels, or the black ones could not be seen. The code is in
`src/pages/editor/figures3d/`; only `useReviewStage.js` touches the 3D. See [figures-3d.md](figures-3d.md).

## Compare speed (local only)

**`#/compare-speed`** has what was made faster beside how it was, to judge both the gain and the look: a 3D figure, with how often
each is drawn; the album's cards, with *Measure both*; and how long the page stands still when a figure is shown for the first
time. The old way of the cards lives on only in `src/pages/editor/speed/speed.css`. The page can go once nobody doubts the new one.

## Marking what is wrong (local only)

Under `npm run dev` the details of every figure end with *Mark what is wrong*, which is also on
`#/figures-3d`: what is wrong with its picture (badly cropped, blurry...) or its 3D model (texture
missing, out of place...), what it should hold in its hand (on `#/figures-3d` that is in *Equip*, for an item that does not exist yet), and a note. It is saved as you go in
`scripts/figure-marks.json`. `#/check` lists all of them, and `npm run figures-3d:gaps` adds them to
[figures-3d-gaps.md](figures-3d-gaps.md). Marking changes nothing on the site by itself; it is
the list to work from.

*Cutout* there is for a picture the background removal got wrong, mostly a figure with white
parts: download it (or the original), correct it, and *Put back*. That replaces the cutout, makes its
thumbnail, and lists the figure in `scripts/manual_cutouts.txt` so that making all cutouts again
leaves it alone.

## Figure details

One component, `FigureDetails`, on the Collection's stage and in the sheet used on phones and
from Sets: the figure large in front of its theme, a bar per variant showing what is owned, the
variants, and the facts. Only facts that exist are listed (few variants have a description, a
source or a year), and since they come last, nothing moves when they change. In a sheet, the
left and right arrow keys step through the variants.

**Star Wars characters show where they appear** as a row of marks under the name, I to VI, CW and EU, like
the character encyclopedia: the ones they are in are lit. The sequels only have a mark for whoever is in one.
Without `appears` in the data there is no row.

**The figure can be seen in 3D.** If it has a model, that takes the place of the picture, and
dragging it sideways, or the arrow keys while it is in focus, turns it. The **3D** button goes back to the
picture, and the choice is remembered. The picture stands there until the model has arrived, and
stays if there is none or it fails. On a phone a finger moving up or down still scrolls. A figure
you do not have stays dark in 3D too. Wings, long blades and the like are not cut where the figure's column ends:
they reach over the whole panel, behind the text, and whoever is too wide even for that stands
a little further away. See [figures-3d.md](figures-3d.md).

**It stands still for two seconds before it moves**, so that going through many figures does not start an animation for each,
and while anything is scrolled, since nobody looks at it then.

## Accessibility

Everything clickable is a real `button` or `a`. Icon-only controls carry
`aria-label`, tokens announce their state ("Batman, some variants owned, 6 of 7
variants"), a sheet is a labelled `<dialog>` that keeps the focus and closes on
Escape, and every page is reachable with the keyboard alone. Touch targets are at
least 44 px.

## The wireframes

[prototypes/](prototypes/) holds the seven boards this design came from, together
with the notes written beside them. They are the source files of a canvas artifact
and are kept here so the thinking survives without it.
