# Battle (prototype)

A short card battler built on the trading cards, at `#/battle`. It is a prototype: one
starter deck, one enemy theme and a run of two fights, to find out whether the game is fun
before it grows. The rules are in `src/lib/battleEngine.js`, the cards in
`data/battle.yaml` (its header explains every field), the page in `src/pages/battle/`.

## What it is meant to be

A roguelike deckbuilder in the spirit of Slay the Spire and Wildfrost: cards in the hand,
figures on the board, a run of fights with a reward after each win. Fights take 2 to 5
minutes. The decisions behind it:

- **The player's fun is "putting all your toys together".** Enemies get themed decks that
  work together; the player gets a random mix of LEGO and finds combinations nobody
  planned. So the abilities that combine across themes should key on things any figure can
  have (Burn, Wet, Shield; later traits such as *cape*, *robot*, *blade*), not on a
  franchise.
- **Cards should feel unique.** A henchman is basic: stats and at most one keyword. A
  named character does one small thing. An icon (Darth Vader) does something nobody else
  does, and is written by hand. Complexity follows how important the character is, not
  the card's rarity.
- **Stats are written by hand**, in `data/battle.yaml`, not derived from rarity.
- **A run starts from a themed starter pack** with one known leader and cards of its
  theme, so the first fight is controlled. Rewards between fights add variety: a pick of
  one card from three today; a whole booster is the planned alternative.
- **Leaders** stand on the board, have one always-on ability and lose the run if they
  fall. Heroes lead the player (Sensei Wu, later Leia), villains lead the enemy
  (Garmadon, later Palpatine). An enemy leader changes at half health.
- **Not every card is a figure.** Gear stays on the figure it is given to. Builds (a set
  from `sets.yaml` placed as a structure) are an idea for later.
- **Battle-only figures** (henchmen you do not own) will be allowed, kept apart from the
  checklist so it stays honest. Not built yet.

## The first two decks

Ninjago first, because it is the largest part of the collection and its two sides play
differently:

- **Sensei Wu's ninja** (the starter): few strong figures with elements. Kai burns, Jay
  shocks, Zane freezes or silences, Cole shields, Nya makes enemies Wet (the next hit is
  doubled), Lloyd hits every lane. Gear: the four golden weapons.
- **Garmadon's Skulkin** (the enemy): a swarm of weak skeletons. Fallen Skulkin leave
  bones, and Garmadon raises skeletons from them. The first fight is a patrol led by
  Samukai, the second Garmadon himself.

The next enemy planned is the Separatist droid army (Count Dooku or General Grievous):
another swarm, but one that shields and multiplies.

## Disguises

A figure has one body and several looks, one per BrickLink ID. For the ninja the looks are
**disguises**: playing a Kai on the Kai already on the board keeps his health, attack,
statuses and gear and swaps his ability. That makes a second or third copy of a character
worth having without making a deck of five Kais the best deck. Sensei Wu rewards it: a
ninja that changes disguise heals 2 and attacks at the end of the turn.

Skeletons are the opposite: every copy is a unit of its own, which is how a swarm works.

## The rules as built

- Each side has a front and a back row of three lanes. The leader starts in the back of
  the middle lane.
- **A turn:** play one card (or wait), the enemy plays one, Burn ticks, then every
  figure's counter (⏳) drops by one and those at zero attack, left to right, yours first.
  Then you draw a card. The hand starts at 5 and holds at most 7; the discard pile is
  shuffled back when the draw pile runs out.
- **An attack** hits the first enemy in the figure's lane, front then back. An empty
  lane lets it through to the enemy leader, so leaving lanes open is dangerous.
- **Statuses:** Shield blocks damage first; Burn deals its amount each turn and goes down
  by one; Freeze stops the counter; Wet doubles the next hit (not Burn); Silence turns
  off a figure's own ability, not its gear.
- A fight is won when the enemy leader falls and lost when yours does.

## Balance

`npm run battle-sim` plays each fight hundreds of times with two automatic players, one
playing at random and one that tries every move and keeps the best board:

| | Random player | Lookahead player |
| --- | --- | --- |
| Skeleton patrol | about 85% won | 100% |
| Lord Garmadon | about 20% won | 100% |

A thoughtful person should land in between: the patrol forgiving, Garmadon needing a
plan. These are first numbers, to be tuned by playing.

## Icons to draw

The cards use emoji as placeholders, set in the `icons` list of `data/battle.yaml`. Each
needs a drawing:

| Icon | Means | Placeholder |
| --- | --- | --- |
| Heart | Health | ❤ |
| Fist or sword | Attack | ⚔ |
| Hourglass | Turns until it attacks | ⏳ |
| Crown | Leader | ♛ |
| Shield | Shield | 🛡 |
| Flame | Burn | 🔥 |
| Snowflake | Freeze | ❄ |
| Droplet | Wet | 💧 |
| Crossed-out mouth | Silence | 🔇 |
| Bone | Bones on the board | 🦴 |
| Gear | Gear cards | 🔧 |

The four golden weapons also show as placeholders (🗡 ⚡ ❄ ⛏) until they get pictures.

## The 3D board

A fight is shown with 3D figures, and a button switches to the flat board and back. The
rules, the hand and the log are the same for both. Drag to turn the camera. A browser that
cannot draw 3D gets the flat board. See [figures-3d.md](figures-3d.md).

## Not built yet

- Traits on characters, and abilities that use them across themes.
- Booster packs as a reward, and more than one starter deck to choose from.
- Battle-only figures kept off the checklist.
- Phase two for player leaders; more leaders.
- Sound, and the pack-opening reveal reused for the starter pack.
- The Separatist deck.
