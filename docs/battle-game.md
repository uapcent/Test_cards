# Battle game — design

A turn-based fight between two teams of four figures from the collection. Nothing
here is built yet; this is the design to build from, and every number in it is a
starting point to tune by playing.

## Where it comes from

As a kid the owner drew battle cards for LEGO figures: a Stormtrooper troop, a laser
turret, a construction mech. Each had health, movement, damage and energy, a range and
a field of view, three or four abilities and five upgrades, and a deployment cost. The
game was never played; it was a proof of concept for a grid game like XCOM.

Turning that into a video game for 450+ figures meant cutting it down:

- **No grid.** A board with terrain and facing is a project of its own. Positioning
  comes instead from a line of four places, as in *Darkest Dungeon*.
- **No upgrades.** A fight lasts ten minutes at most, so nothing has time to grow. The
  old upgrade V ("bring back a fallen unit") survives as a once-per-battle action.
- **No hand-written abilities per figure.** Figures share kits by role, and only the
  special ones add their own skills.
- **Energy stays, per figure.** Each character keeps its own small energy bar, as on
  the paper cards, so skills can cost different amounts. See [Energy](#energy).

What survives from the paper cards: health and damage, the **troop** (one card, four
soldiers), range as "which places can I hit", playing defensively, factions, and
the ability names, which make good skill names.

Other formats were weighed and set aside: *Hearthstone* (characters played from a
hand; the shared keywords idea was kept), *Midnight Suns* (a shared random hand of
cards; kept as a possible variant, see the open questions), *Slay the Spire* (enemies
show their next move; kept) and *Super Auto Pets* (the fight plays by itself; too
passive).

## The fight

**Two lines of four.** Each team stands in places 1 to 4, place 1 at the front,
facing the other team's place 1. Where a character stands decides what it can do and
who can reach it: fighters need the front, shooters and casters work from the back,
and the back is safe from most melee skills.

```
   theirs                         yours
 [4] [3] [2] [1]   vs   [1] [2] [3] [4]
  back      front        front      back
```

**Turn order by speed.** Each round, every character acts once, fastest first, with a
small random nudge so equal speeds do not always go the same way. A stunned character
loses its turn.

**On its turn a character does one thing:** use one of its four skills, or **move**
(swap places with a neighbour, one step forward or back), or **pass**. Moving is how
you play defensively: pull a wounded character back, push a tank forward.

### Energy

Each character has its **own** energy: up to 5, starting empty and gaining 2 at the
start of each of its turns. Skills cost by how big they are:

| Cost | What |
| --- | --- |
| Free | The basic attack or move of each kit, so no turn is ever wasted |
| 1–2 | Other kit skills |
| 3 | Signature skills |
| 5 | The legendary action, once per battle |

A character saves for its big moves by taking free turns, and its energy is shown as
pips under it.

**Why per figure and not a team pool.** A shared pool (as in *Midnight Suns*) was
tried in the prototype and dropped: the team always spends it on its strongest
character, and the weak ones only ever use free skills. With energy per figure every
character gets its own big turns, and each can be balanced on its own. A skill that
gives energy to an ally ("Power up") is the one way to move it between them.

**Every skill says four things:**

| | Example: Volley |
| --- | --- |
| Cost | free |
| Usable from | places 2, 3, 4 |
| Hits | enemy places 1, 2 (one target, or all of them for area skills) |
| Effect | 4 damage |

A skill whose "usable from" does not match where the character stands is greyed out,
which is what makes the order of the team matter.

**When a character falls,** its place empties and everyone behind steps forward. A
team whose front falls suddenly has its shooters in melee range: that is the drama
the positions buy.

**Winning:** the other team has no one left standing. After 20 rounds the fight is a
draw, so two tanks cannot stall forever.

### Troops

A troop takes one place but is four soldiers. It has one health bar, split into
four: each quarter lost removes a soldier, and its damage drops with them (four
soldiers deal full damage, three deal three quarters, and so on). Healing can bring a
soldier back only by a skill that says so. Troops are strong early and fade, so a
team that leans on them wants to strike first.

### Statuses

Kept to a short list, shown as icons under the character:

| Status | Effect |
| --- | --- |
| **Guard** | Attacks on the guarded neighbour hit the guard instead |
| **Cover** | Ranged attacks deal half damage |
| **Stun** | Loses its next turn |
| **Marked** | Takes +50% damage from the next hit |
| **Burn** | Loses 2 health at the start of each of its turns, for 3 turns |
| **Shield** | Absorbs up to N damage until the character's next turn |

Every status lasts until the character's next turn unless it says otherwise.

## Characters: kits, skins and uniqueness

A character in battle is made of three parts.

**1. A kit**, by role. It gives the base numbers and four skills with generic names.
A Stormtrooper and a Rebel soldier are the same kit.

**2. A skin**: picture, name, theme and sub-theme. Everything already in the
collection. A skill can borrow the faction colour and icon, but its rules do not change.

**3. Unique skills, by rarity.** The tier `src/data/cardPool.js` already gives every
figure decides how much of the character is its own. More unique means **more
choice, not more power**: a Legendary is not simply better than a Common, or every
team would be the four most famous figures.

| Tier | Skills to choose from | Equips | Also |
| --- | --- | --- | --- |
| Common | the 4 kit skills | 4 | — |
| Rare | 4 kit skills | 4 | 1 trait |
| Epic | 4 kit skills + 1 signature | 4 of 5 | 1 trait |
| Legendary | 4 kit skills + 2 signature | 4 of 6 | 1 trait, 1 legendary action |

- A **trait** is a passive, always on: "+2 health when below half", "first in turn
  order on round 1".
- A **signature skill** is written for a character or a group (all Jedi can share
  "Deflect"), so there are fewer to write than there are figures.
- A **legendary action** can be used once per battle, on top of the normal four,
  in place of a normal turn. "Bring back a fallen soldier" is one.
- **Gold** is a finish on a pulled card, not a figure's tier, so it adds no rules.

Choosing which four skills a Legendary takes into the fight is where deck-building
lives in this game: trimming, on a small scale, per character.

### The kits

Eight to start with. Numbers are per character; a troop's damage is at full strength.

| Kit | Places | Health | Damage | Speed | Plays like |
| --- | --- | --- | --- | --- | --- |
| **Trooper** (troop) | 1–3 | 40 | 6 | 4 | Many weak hits, fades as it loses soldiers |
| **Fighter** | 1–2 | 30 | 7 | 6 | Strong melee, needs the front |
| **Tank** | 1 | 45 | 4 | 2 | Guards, stuns, holds the line |
| **Shooter** | 2–4 | 22 | 6 | 5 | Hits anywhere from safety |
| **Support** | 3–4 | 20 | 3 | 5 | Heals, shields, moves allies |
| **Caster** | 3–4 | 20 | 5 | 4 | Area damage, statuses |
| **Machine** | 2–4 | 30 | 5 | 2 | Slow, armoured, big single hits |
| **Agile** | 1–3 | 22 | 5 | 8 | Fast, dodges, strikes the back line |

Four skills per kit, as a first draft:

| Kit | Skills |
| --- | --- |
| Trooper | **Volley** (from 2–4, hit 1–2), **Charge** (from 1, hit 1, step forward), **Take cover** (gain Cover), **Fall back** (step back, gain Cover) |
| Fighter | **Strike** (hit 1), **Cleave** (hit 1–2 at half damage), **Lunge** (from 2, hit 1, step forward), **Rally** (allies next to it +2 damage next turn) |
| Tank | **Shield wall** (Guard a neighbour), **Bash** (hit 1, Stun), **Hold** (Shield 8 on itself), **Shove** (push enemy 1 back a place) |
| Shooter | **Shot** (hit any), **Aimed shot** (hit any, Marked first), **Suppress** (hit 1–2, enemy loses Cover), **Reposition** (swap with any ally) |
| Support | **Patch up** (heal an ally 6), **Barrier** (Shield 6 on an ally), **Inspire** (an ally acts sooner next round), **Pull back** (swap two allies) |
| Caster | **Blast** (hit 2–3 all, half damage), **Hex** (Marked + Burn), **Bind** (Stun place 3–4), **Ward** (all allies Shield 3) |
| Machine | **Cannon** (hit any, double damage, cannot act next turn), **Plating** (Shield 10), **Crush** (from 1, hit 1), **Overclock** (+3 speed this round) |
| Agile | **Dart in** (hit 3–4), **Evade** (dodge the next hit), **Backstab** (hit Marked target, double damage), **Smoke** (all allies Cover) |

The paper cards fit straight in: the Stormtrooper is a Trooper ("Retirada
estratégica" is Fall back, "Lluvia de láser" is Volley), the laser turret a Machine
whose "Te veo" becomes a trait, Emmet's mech a Machine with "Bolas de demolición" as
its legendary action.

### Assigning kits

Kits are given the way sub-themes already are: by rules in a data file, matched
against names and labels with the same `*` patterns `data/cards.yaml` uses. A new
`data/battle.yaml` would hold, in order:

```yaml
kits:
  - kit: trooper
    names: [Clone*, "*Trooper*", "*Soldier*", Battle Droid*]
  - kit: support
    names: [C-3PO, Alfred*]
  - kit: machine
    labels: ["*Mech*"]
  ...
  - kit: fighter        # the catch-all for anyone left
    names: ["*"]

characters:              # signature skills, traits and legendary actions
  Darth Vader:
    trait: ...
    skills: [...]
    legendary: ...
```

The first match wins, so narrow rules go first and the catch-all last. A figure
nobody wrote anything for still plays, as a Common of its kit.

## Tribes

A character's tribe is its sub-theme from `data/cards.yaml` (Galactic Empire,
Jedi, Gotham Rogues, Skulkin…), or its theme when it has none. With two or more of a
tribe in the team, they gain a bonus; with four, a stronger one.

| Tribe | 2 of them | 4 of them |
| --- | --- | --- |
| Galactic Empire | +5 health | Troopers lose soldiers at 1/3 instead of 1/4 |
| Rebel Alliance | +1 speed | Fall back also heals 4 |
| Jedi | Start with Shield 4 | Deflect returns half the damage |
| Gotham Rogues | Hits apply Marked | Marked takes +100% |

Each tribe needs one line of each; around thirty tribes exist today. Theme-wide
bonuses (any two Star Wars figures) are a lighter fallback for tribes with no bonus
written yet.

## Building a team

1. **Pick four** from the figures you own: the `owned` flag in the theme files, about
   300 figures today. Buying a real figure unlocks it in the game, and it needs no
   saved state. A switch while developing makes everyone playable.
2. **Equip four skills** each; only Epic and Legendary characters have a choice.
3. **Order them** in places 1 to 4.
4. **Choose an opponent:** a preset squad (Imperial patrol, Gotham's worst, Skulkin
   raid) or a random team.

Unlocking through the packs, one a day, waits for persistence; see below.

## The opponent

The computer team plays the same rules. Before each enemy acts, its next move is
shown above it (an icon and the target, as *Slay the Spire* does), so the player
can react: guard the target, pull it back, or stun the attacker first.

Its choices are simple rules in order: finish a target it can kill, otherwise use its
strongest usable skill on the weakest reachable target, and move if nothing is usable.
That is enough with shown moves, because the challenge comes from the player seeing
what is coming and still not being able to stop all of it.

## What it reuses

- **The collection:** names, themes, sub-themes, pictures and the owned flag.
- **The tiers** from `cardPool.js`, for how unique each character is.
- **The trading card** (`TradingCard.jsx`) for picking the team.
- **The cutouts** for the figures standing in the line.
- **The synthesised sound** from the packs, for hits and the legendary action.

It would be a new page, `#/battle`, beside Packs.

## How much has to be written

| Piece | Count |
| --- | --- |
| Kit skills | 8 kits × 4 = 32 |
| Statuses | 6 |
| Traits | about 20, shared by every Rare and above |
| Signature skills | about 40, many shared within a tribe |
| Legendary actions | about 25 |
| Tribe bonuses | about 30 × 2 |
| Preset enemy squads | about 10 |

About 200 short entries, not one set per figure.

## Out of scope

No grid, terrain or facing. No upgrades or experience. No mana or shared pool. No
campaign, map or run of fights. No persistence: closing the tab forgets everything,
as with the packs. No second human player.

## A first version

A playable mock-up of the fight is in [prototypes/battle/](prototypes/battle/index.html):
Rebels against the Empire, with made-up numbers. Open it through `npm run dev` at
`/Test_cards/docs/prototypes/battle/index.html` so the pictures load.

- Two tribes: Galactic Empire and Rebel Alliance.
- Three kits: Trooper, Fighter, Shooter.
- One fight against a preset squad, with shown enemy moves.
- No legendary actions, traits or tribe bonuses yet, until the basic fight is
  known to be fun.

## Open questions

- **A random hand instead of fixed skills.** As in *Midnight Suns*, every character's
  skills could go into one shared pile, with a few drawn each turn. It adds surprise
  and asks for more planning, but it breaks the "each character acts on its turn"
  shape. Worth trying as a variant once the fixed version plays well.
- **A team budget.** If Legendaries still win too often, each figure could cost
  points by tier, against a team limit, like the paper cards' deployment cost.
- **Unlocks through packs**, one per day, once something is saved between visits.
  That also reopens decision 7 in [open-items.md](open-items.md), that packs are
  session-only.
- **Very large figures** (mechs, dragons) might take two places, as some
  *Darkest Dungeon* enemies do.
