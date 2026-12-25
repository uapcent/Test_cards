# Rebuilding the frontend — report

Written 25 December 2026, before any of it was built. It covers why the site felt disjointed,
what to rebuild it into, and how to make the LEGO game unlock animation. Steps 1 to 5 of the
[order of work](#order-of-work) have since been built, and "today" below means before that. How
the site works now is in [ui-design.md](ui-design.md) and [architecture.md](architecture.md).

**Built differently from the plan:** pages slide with a plain CSS animation instead of
`<ViewTransition>`, which held each new page back for up to 1.4 s; only the new page moves. The
fanfare plays for a finished roster but not for a finished set, since owning a set changes in
the YAML, not while someone is looking.

## Summary

- **The site feels disjointed because each page is its own small app.** The seven pages
  share data and a few components, but each has its own header, buttons, filters and
  motion. Only Packs has sound.
- **Rebuild the screens, keep what is under them.** The YAML, the collection model, the
  card pool, the battle engine and the card designs are sound. The work is in the shell,
  the shared pieces, and merging pages that do the same job.
- **Go from seven pages to three places:** Collection, Packs and Play.
- **The unlock animation fits the end of a pack very well.** The theme's roster rises, and
  every character in the pack is unlocked into it, one after another.
- **Pack progress has to be saved.** Today it is lost when the tab closes, and half the
  characters take about 54 packs to unlock.
- **No new libraries are needed.** The installed React (19.3) already includes page
  transitions, and `src/lib/sound.js` is a good base for the sounds.

What has been decided, and what is still open, is [at the end](#decisions).

## What is wrong today

### Three pages do the same job

Tokens, Showcase and Classic all show the whole collection and open a figure. They are
three attempts at one screen, each with something the others lack:

| Page | Its strength | What it lacks |
| --- | --- | --- |
| Tokens | Everything at a glance, filters, counter | The figure is a small head in a circle |
| Showcase | The most like the games: big figure, silhouettes, theme backdrop | No filters, no overview, one theme at a time |
| Classic | Dense, whole figures visible | Looks like a different site |

They also behave differently. Hovering previews a figure on Tokens and does nothing on
Showcase; clicking opens a dialog on Tokens, selects on Showcase and cycles variants on
Classic. Nothing you learn on one page carries over to the next.

### Every page has its own parts

- **Titles:** 38 px wide-spaced (Showcase, Rankings), 28 px (Packs), 26 px centred
  (Battle), 30 px centred in another style (Classic), a counter instead of a title
  (Tokens, Sets).
- **Buttons and filters:** nine separate styles in six stylesheets. Filters are outlined
  pills on Tokens, square buttons plus pills on Sets, checkboxes on Classic, chips in the
  album.
- **Sizes and colours:** 26 different font sizes and 68 different colours across the
  stylesheets. The shared list in `app.css` covers about 12 of the colours, and no sizes,
  spacing or timings.
- **Phone layout:** pages change at 520, 640, 720, 820, 860 or 1100 px, depending on the page.
- **Icons:** drawn icons on most pages, emoji on Packs and Battle.

### It does not move or sound like a game

- Changing page is an instant swap, with nothing linking one screen to the next.
- Six of the seven pages are silent. Only Packs has sound.
- The mute button is only on Packs, and it is forgotten on reload.
- Picking a figure on Showcase, the most game-like moment on the site, just swaps a picture.

### The navigation is a flat list

Seven links of equal weight, eleven when running locally, where the four editing tools sit
beside the site's own pages. On a phone the list scrolls sideways and Battle is off screen.
On Sets, the filters fill most of the first phone screen before any set appears.

## What to keep

| Keep | Why |
| --- | --- |
| `data/`, `collection.js`, `sets.js`, `cardPool.js` | Clean, and separate from how things are drawn |
| `battleEngine.js`, `packs.js` | Plain rules with no screen code in them |
| `TradingCard` and its finishes | The best-looking part of the site |
| `sound.js` | Works, and ships no audio files; needs to serve every page |
| Dark ground, gold accent, Chakra Petch | Already the right mood |
| The slanted panels of Showcase and Rankings | The most distinctive shape here; make it the signature |
| Keyboard and screen-reader support | Good today; must not get worse |
| The four local editing tools | They work and only you see them; restyle last, if ever |

## What to build

### Three places

```
┌──────────────────────────────────────────────────────────────┐
│ ▣ 318/538      COLLECTION     PACKS     PLAY          🔊  ⚙ │
├──────────────────────────────────────────────────────────────┤
│                      the current screen                      │
├──────────────────────────────────────────────────────────────┤
│ [↑↓←→] Move   [Enter] Details   [Q][E] Theme                 │
└──────────────────────────────────────────────────────────────┘
```

| Place | Contains | Comes from |
| --- | --- | --- |
| **Collection** | Figures, Sets | Tokens + Showcase + Classic, Sets |
| **Packs** | Open, Roster, Album | Packs, plus the new roster |
| **Play** | Versus, Battle | Rankings, Battle |

The top bar, the key hints and the sound button are the same everywhere. On a phone the
three places become a bar at the bottom, within reach of a thumb. The editing tools move
behind one "Workshop" link that only exists locally. Old addresses such as `#/tokens`
redirect, so no link breaks.

### One Collection screen

The Showcase layout, with what Tokens does well added to it:

```
┌ Q  [All] [Marvel] [DC] [Ninjago] ...  E ┬───────────────────────┐
│ All · Owned · Not owned · Wishlist      │  IRON MAN             │
│ ◉ ◉ ◌ ◌ ◉ ◉ ◉ ◌ ◌ ◌ ◌ ◉ ◉ ◌ ◌           │  Marvel · 1 of 6      │
│ ◌ ◌ ◉ ◉ ◉ ◉ ◌ ◉ ◉ ◉ ◉ ◉ ◌ ◌ ◌           │                       │
│ ◉ ◉ ◌ ◌ ◌ ◉ ◌ ◌ ◌ ◉ ◌ ◌ ◌ ◌ ◌           │    [ large figure ]   │
│                                         │                       │
│ [Tokens | Showcase]                     │  variants · facts     │
└─────────────────────────────────────────┴───────────────────────┘
```

- **"All" is the first tab**, giving the full overview that only Tokens has.
- **Tokens and Showcase stay as viewing modes**, behind one switch: Tokens is the dense grid of
  heads, Showcase the slanted full-body tiles. The theme, filters, chosen figure and keys stay
  the same when you switch. Classic goes, since Showcase covers what it was kept for.
- **One rule for selecting:** moving over a figure highlights it, with a quiet tick; a click
  or Enter puts it on the stage. Nothing opens in a dialog on a wide screen.
- **On a phone** the stage is a sheet that slides up from the bottom.

### One set of parts

One `Button`, one `FilterBar`, one `Tabs`, one `PageHeader`, one `Dialog`, one `Token` and
one `Tile`, used by every page. Under them, one list of six font sizes, one spacing scale,
two phone breakpoints, and three speeds for motion: quick (120 ms), normal (240 ms) and
show (600 ms and up).

New parts should use CSS Modules, which Vite supports with no setup. They stop one page's
styles leaking into another, which already happened once when Classic's `.card` cut the
heads off the trading cards.

## Making it feel alive

### Motion

| Moment | What happens |
| --- | --- |
| Changing place | The old screen slides out and the new one in, in the direction of the tab |
| Changing theme | The backdrop cross-fades and tiles pop in, a few milliseconds apart |
| Picking a figure | The figure drops onto the stage, lands with a small bounce, and its name slides in |
| Opening a set | The set's picture grows from its tile into the panel |
| Pressing anything | It dips and springs back, like pushing a stud |
| Winning a Versus vote | The winner lunges, the loser is knocked aside, the rating counts up |
| Completing a theme or set | A gold sweep across it and a short fanfare, once |

**How:** React's `<ViewTransition>` for moves between screens. It is stable since
[React 19.3](https://react.dev/blog/2026/09/09/react-19-3), and the browser feature under it
has worked in [Chrome, Safari and Firefox since October 2025](https://web.dev/blog/same-document-view-transitions-are-now-baseline-newly-available);
older browsers simply skip the animation. CSS and the browser's own animation API cover the
rest. [Motion](https://motion.dev/docs/react-lazy-motion) is the usual library for this, but
it adds up to about 43 KB to a 112 KB bundle for things the browser now does.

### Sound

One sound per meaning, the same on every page:

| Sound | When | Character |
| --- | --- | --- |
| tick | Moving over or focusing a figure | Very quiet, short |
| click | Pressing or selecting | A brick snapping on |
| back | Closing, going back | The click, lower |
| slide | Changing theme or place | Soft air, panned left or right |
| locked | Picking a figure you do not have | A dull knock |
| unlock (three parts) | The roster animation | See below |
| fanfare | Completing a theme or set | Four or five rising bells |

- **Keep generating sounds in code.** The brick snap is the hardest to get right that way.
  If it disappoints, [Kenney's Interface Sounds](https://kenney.nl/assets/interface-sounds)
  are free to use without credit (CC0), and a few small files would do.
- **The game's own sounds stay on your computer.** The prototype uses them, from a folder git
  ignores. They and the music are copyrighted, and both the repository and the site are
  public, so the site itself needs other sounds or a decision from you (see
  [Decisions](#decisions)).
- **The sound button and volume move to the top bar** and are remembered.
- **Browsers block sound until the first click**, so the first movements are always silent.
- **Limit ticks** to about one every 50 ms, or sweeping across the grid becomes a buzz.
- **No music outside the unlock.** Constant music is what makes people mute a site.

## The unlock animation

### What the game does

Measured from your video (*LEGO Star Wars: The Complete Saga*, 10:57 to 11:03), stepping
through the picture and analysing the audio:

| Time | Picture | Sound |
| --- | --- | --- |
| 0.0 s | The previous message has faded; only stars | |
| 0.2 – 1.0 s | The whole roster rises from the bottom, slowing as it arrives. Locked characters are grey "?" discs | |
| 1.0 – 1.5 s | The new character's portrait fades in large above it, name underneath | At 1.2 s, a bright metallic shimmer that rings for about a second |
| 1.5 – 3.1 s | Hold. Nothing moves | |
| 3.1 – 4.0 s | The portrait shrinks and flies in a straight line to its place; the name fades | A burst of airy noise at launch, gone in under half a second |
| 4.0 s | It lands and replaces the "?" | **Two sharp clicks 0.1 s apart** |
| 4.3 – 5.0 s | Everything fades out | |

The files behind each sound, found by comparing the game's effects with the video:

| Moment | File |
| --- | --- |
| Portrait appears | `_STATUS/CHAR_ICON_APP.WAV` |
| Flight | `_STATUS/CHAR_ICON_SLIDE.WAV` |
| Landing | `LEGO/LEGOCLICKS1.WAV`, itself a double click |
| Music | *Panaka and the Queen's Protectors*, which the game calls `Ep1_5_Action`; the roster starts to rise 55.8 s in |

The roster rises without a sound of its own. The game's `MUSIC.CFG` lists four times for this
track, 0, 20.06, 45.68 and 68.92 s, which look like the places it may be entered. It has no
ending: it stops dead at 85.1 s and goes round.

Why it is satisfying, and what our version must keep:

1. **The whole roster is visible**, so one new character is a step in something big.
2. **The hold.** A second and a half of stillness makes the flight matter.
3. **The landing sound is short, dry and exactly on time.** It is a part clicking into
   place, not a reward jingle. If one thing gets polished, it should be this.

### Our version

It plays **after the last card of a pack**, replacing today's "Pack opened" summary.

1. The pack's cards sit in a row at the top.
2. The roster rises, everyone not yet unlocked as a "?".
3. **Every character in the pack is unlocked in turn**: out of their card, held up large with
   their name, then down into their slot. The best one comes last and is held the longest.
4. The new ones stay lit, and the buttons for the next pack appear.

A click or a key skips to the end.

**Rules**

- **One slot per character,** as on Tokens. Of the 447 characters, 435 have a picture and
  can be pulled.
- **Another look** of a character you have flies too, and fills more of the gold ring
  around the slot.
- **A repeat does not fly.** Its slot gives a small hop and a soft tap, so nothing in the
  pack is ignored.
- **The landing click is the same every time**, as in the game. Better cards throw sparks in
  their tier's colour.
- **A finished theme** gets a gold wave across the roster and a fanfare.
- **Large packs** (more than 10 cards, up to 100): the best five fly, and the rest fill in as a
  fast wave.

### Characters from different themes

Each theme has its own roster, so there are two kinds of pack:

| | How it plays | Length, 6 characters |
| --- | --- | --- |
| **Themed pack**, the main kind | You choose the theme. One roster rises and all six land in it | about 30 s |
| **Mixed pack**, the lucky dip | Up to three themes at random. Each one's roster comes up in turn, the best card's theme last | about 32 s with two themes |

Lengths are at the *Relaxed* pace, the slowest of the three and the one the prototype starts
with. The first version, at 11 s, felt rushed: the next portrait came up almost as soon as the
last one landed. A click still skips to the end.

**Why three themes.** Six fully random characters come from 4.3 themes on average, so most
rosters would slide in for a single landing and the succession never builds up. With the limit
it is 2.5. The odds of each rarity stay the same.

One roster of all 435 characters, as in the game, was tried and dropped: its slots were 25 px
on a laptop and 11 px on a phone, too small to recognise anyone.

**Two things themed packs brought up**, both built as recommended:

- **Rarity is ranked across the whole collection, so themes are uneven.** Seven of the twelve
  have no Legendary: Harry Potter, One Piece, Monster Fighters, Medieval, Dungeons & Dragons,
  Lego City and Miscellaneous. All 21 Dungeons & Dragons figures are Common, so its pack can
  never hold anything better, and Lego City has a single Epic that keeps coming up.
  *Recommended:* rank rarity within each theme, so that every booster has its own best cards.
  This changes the rarity of some figures.
- **Some themes are tiny:** Medieval 13, Miscellaneous 13, One Piece 10, Monster Fighters 6,
  Harry Potter 4. One pack nearly finishes the smallest. *Recommended:* these five share one
  booster, whose rosters come up in turn like a mixed pack's.

### The prototype

Run `npm run dev` and open
<http://localhost:5173/Test_cards/docs/prototypes/unlock/index.html>. It uses the real
figures, cards and odds, and is never part of a build. The bar at the top changes the kind of
pack, the theme, the number of characters, the pace and how full the roster is beforehand.
*Everyone but this pack* shows a theme being completed; *Play it again* repeats the same pack,
for comparing paces.

Everything it plays is the site's own code, so what is tuned here changes the site:

| File | What it does |
| --- | --- |
| `src/pages/packs/unlock/UnlockShow.jsx` | The show itself. The pace of each step is in `PACE` at the top |
| `src/lib/unlockSound.js` | Its sounds and music. `RECORDINGS` says which file plays when, and how loud |
| `src/lib/unlock.js` | Plans which rosters to visit and in what order |
| `src/lib/sequence.js` | Runs the waits and animations so that they can be skipped as one |
| `docs/prototypes/unlock/game-audio/` | The game's recordings. Ignored by git; without it, made-up sounds play instead |

The dealing, theme change, repeat, theme completed and button sounds are other effects from
the same game, chosen by name and shape for moments its unlock does not have. The music has
its own button. It starts at 45.68 s, just before the passage in the video, with the other
three entries in a menu to compare. It goes round for as long as the show is open, and fades
over three and a half seconds when the pack is closed.

The bench keeps nothing after a reload. On the Packs page the cards are saved when the pack is
opened, before the show, so closing the tab halfway loses nothing.

### Why progress has to be saved

I simulated 200 collections with the current odds and pack size:

| Roster filled | Packs needed (typical) |
| --- | --- |
| 25% | 22 |
| 50% | 54 |
| 75% | 111 |
| 90% | 190 |
| 100% | 556 |

Slowly filling the roster is the whole point, and nobody opens 54 packs in one sitting. It
should be kept in the browser, as the Rankings votes are. A new pack brings about six new
characters at first and about three by the 50th, which is a good curve. The last tenth is a
long grind, so later it could use some help, such as trading repeats for a character you
are missing.

**Unlocked is not owned.** The roster would show what you pulled from packs, not what is on
your shelf. The two must never look alike: the Collection keeps its counter and padlocks,
and the roster gets its own name, its own counter and "?" discs. A small gold star marks
the figures you own for real.

### The same animation for real figures

When you add a LEGO figure to the YAML, the site could notice on your next visit and play
the unlock for it in the Collection. That is closest to what the games do, and it would be
a small addition once the animation exists. The first visit only records what you have, so
it would not unlock 318 at once.

## Order of work

Each step leaves the site working and can be published by itself. All are code only, so the
push problem in [deployment.md](deployment.md) should not come up.

| Step | What | Size |
| --- | --- | --- |
| 0 | A stand-alone prototype of the unlock, to tune timing and sound by ear. **Built** | Small |
| 1 | The base: sizes, colours and speeds, shared parts, new top bar, remembered sound. **Built** | Medium |
| 2 | The unlock in Packs, with the roster and saved progress. **Built** | Medium |
| 3 | The single Collection screen, with Tokens and Showcase as its two modes; Classic goes. **Built** | Large |
| 4 | Motion and sound across Collection and Sets. **Built** | Medium |
| 5 | Versus and Battle moved to the shared parts, with sound. **Built** | Medium |
| 6 | Update these documents (**done**); delete the old pages and styles, once the new Collection is approved | Small |

Step 0 comes first because the animation depends on feel, which cannot be judged on paper,
and because the current sounds were never tuned by ear either.

## Risks

- **Too much of a good thing.** Effects that delight once can annoy by the tenth time.
  Everyday actions stay under a quarter of a second, and only rare events get a show.
- **Phones.** Blurred backdrops, foil cards and hundreds of slots at once are heavy. Test
  steps 2 and 3 on a real phone.
- **Losing something you liked.** Merging three pages drops some habits. The old pages stay
  until step 3 is approved.
- **Cleared browser data erases the roster**, and it does not follow you between devices,
  the same as the Rankings votes.

## Decisions

Decided on 25 December 2026:

1. **Pack progress is saved in the browser.**
2. **Tokens, Showcase and Classic merge into one Collection screen**, with Tokens and Showcase
   kept as two ways of viewing it.
3. **Sound is on from the start**, at a modest volume, with the button always visible.
4. **Themed packs are the main kind, with a mixed pack limited to three themes.**

Built as recommended, and easy to change back:

5. **Rarity is ranked within each booster**, no longer across the collection.
6. **The five smallest themes share one booster**, "Odds & Ends".
7. **The published site makes its own sounds and has no music.** The game's recordings play only
   on this computer: publishing them would be sharing copyrighted files.

Still open:

8. **The pace of the unlock and where its music starts**, to settle by watching it.
9. **Whether the new Collection replaces the old pages**, which can then be deleted.

## How this was checked

This is about the report and the prototype, before the site was rebuilt. I ran the site locally at desktop size and looked at all seven pages, opened a pack, and
looked at Tokens, Showcase and Sets at phone size. I did not play through Battle or test on
a real phone. The bundle size is from a fresh build, the roster counts are from the live
data, and work sizes are judgement.

The prototype was played with themed and mixed packs, on a desktop and a phone-sized screen,
including skipping, repeats and completing a theme. Its sounds were matched and timed by
measurement, never by ear, and it has not been on a real phone. The pack odds were checked
over thousands of simulated packs.
