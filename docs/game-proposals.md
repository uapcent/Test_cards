# The battle game: proposal

Nothing here is built, and every number is a first guess. The first version had three games. The owner turned the auto-battler
down on 26 December 2026 and asked for characters that each feel unique. So this version starts from the characters, and then gives
the two games that are left. How rare each character is, is in [data/rarity.yaml](../data/rarity.yaml), and what
it can do in [game-roster.yaml](game-roster.yaml): both drafts, the first to be sorted on [`#/rarity`](ui-design.md#rarity-local-only).

| Do | Don't |
| --- | --- |
| A purpose and an ability of its own for each character | Auto-battlers |
| Rarity says how strong and how complex a character is | Rarity by what a figure costs on BrickLink |
| Looks with the same ability count as one character | Taking characters apart to mix them |
| Plan moves, play cards | Timing and reflexes |
| Runs that start over, luck you see before you decide | Losing a figure for good, hidden rolls |
| Anyone beside anyone, unlocked in packs | Lots of text |

## 1. Rarity belongs to the character

**What was wrong.** When this was written, `src/data/cardPool.js` worked rarity out per figure: fame, plus how scarce it is on BrickLink. The cards
have used `data/rarity.yaml` since 28 December 2026. The score gave:

| Figure | By the score | Because |
| --- | --- | --- |
| Darth Vader | Legendary | Only by hand, in `overrides`. The rules put him 24th of 88 in Star Wars: a Rare |
| Boba Fett as a boy | Epic | Scarce. He is 10th, and the grown one is a Rare |
| Anakin, Episode III | Common | Easy to buy |
| Thor, Voldemort | Common | Easy to buy |
| Fireman, Classic Town | Legendary | Old and scarce |

And 43 characters are in two or more rarities at once, depending on the look.

**The answer is to split one number into two.**

- **Rarity is the character's, and set by hand.** It says how strong and how complex they are. Nothing on BrickLink changes it.
- **Scarcity is the look's, worked out as now.** It says how seldom you pull that look and how special its card is. It never makes
  anyone stronger.

So the padawan from a convention is a Common on a splendid card, and the Vader from a cereal box is Darth Vader.

| Question | Answer |
| --- | --- |
| Is the Vader of an expensive set stronger than the one of a 10 € box? | No. Same character, same abilities. The expensive one is harder to pull and looks better doing it: its own card finish and entrance |
| Does Anakin have Vader's abilities? | No. Three characters: **the boy** (Rare, takes a friend along in his podracer), **Anakin** (Epic, stronger each round, until he hurts his friends too) and **Darth Vader** (Legendary) |
| When are two looks one character? | When they would do the same. All Vaders are one, gingerbread included; so are six Iron Men and ten Batmen. A child is somebody else |
| And Ninjago? | The exception. Kai is one character, but each suit you pulled is another ability, and he can change once a round. The [prototype](battle-design.md#disguises) already has those for the first ninja |
| What is a second pull of the same look good for? | For a Common, one more of it in your squad. For the others nothing yet, see [the end](#still-to-decide) |

This goes on top of the collection and changes nothing in it: there, visibly different figures stay separate entries, as
[data-model.md](data-model.md) says.

### The four rarities

| | Characters | What they can do | Costs | Health |
| --- | --- | --- | --- | --- |
| **Legendary** | 27 | A passive, two moves, and one move once a fight. Nobody else has any of it | 4 | 7 |
| **Epic** | 73 | Two abilities of their own | 3 | 5 |
| **Rare** | 212 | One ability of their own | 2 | 4 |
| **Common** | 23 kinds | One ability for the whole kind, best in numbers | 1 | 3 |

Those are 335 characters and kinds for the 526 figures that have a picture. A Common is a kind and not a person: all astromechs share an ability, and so
do skeletons, clone troopers and firemen. But R2-D2 is an Epic, Captain Rex too, and Bonezai a Rare, since they have a name.

**The Legendaries** are the `iconic` list the owner had already written in `data/cards.yaml`, plus Emmet and Strahd, because every
booster needs somebody to hope for:

- Star Wars: Darth Vader, Luke, Yoda, Obi-Wan, Han Solo, Chewbacca, Princess Leia, Boba Fett
- Marvel: Iron Man, Hulk, Captain America, Spider-Man, Thanos
- DC: Batman, Superman, Wonder Woman, the Joker
- Ninjago: Kai, Lloyd, Sensei Wu
- Lord of the Rings: Gandalf, Frodo, Sauron
- The others: Harry Potter, Luffy, Emmet, Strahd

### Strong, and still fair

Vader **should** beat a Rare. What keeps a squad of five Vaders away is the cost, the deployment cost of the paper cards: a squad has points to spend, a
named character can be in it once, and at most two may be Legendary. Commons are cheap and can be repeated, so a new player has a squad at once,
and three clones around Rex stay worth it for ever.

### In the packs

A pack rolls the rarity, then **the character**, then the look. Today it picks among all the cards of a rarity. With the new
list that would give Luke, who has 6 looks, a quarter of all Star Wars Legendaries, and Vader, with 2, one in twelve. Character first makes it one in eight for each.

DC and Dungeons & Dragons have no Commons in the draft: everybody there has a name. For now a Common that is rolled there becomes a Rare. Better would be some from elsewhere, such as Townsfolk
for DC and Skeletons for D&D, or a few Rares moved down.

## 2. Everyone has a purpose

Four roles say what somebody is for, like the three of *Marvel Rivals*:

| Role | For | Such as |
| --- | --- | --- |
| **Guard** | Takes hits, holds ground | Darth Vader, Captain America, Hulk, Droideka |
| **Striker** | Does damage | Iron Man, Darth Maul, Legolas, Hawkeye |
| **Helper** | Makes others better, heals, builds | Emmet, Princess Leia, R2-D2, Gonk Droid |
| **Trickster** | Moves and stops the enemy, sets traps | The Joker, Batman, Magneto, Jar Jar Binks |

*Marvel Rivals* can give everybody a full set because it has few heroes. With 335, the rarity decides how much there is to write and to learn:

| Character | | What they do |
| --- | --- | --- |
| **Darth Vader** | Legendary guard | Enemies beside him cannot move away |
| | | **Choke:** an enemy within 3 loses its strike |
| | | **Saber throw:** 2 to everyone in a line |
| | | **No escape,** once a fight: pulls every enemy 2 tiles closer, then 3 to all beside him |
| **The Joker** | Legendary trickster | Drops a trap beside him when he is hit |
| | | **Buzzer:** 1, and no strike |
| | | **Present:** whoever steps on it takes 3 |
| | | **Last laugh,** once a fight: every announced strike turns round |
| **Magneto** | Epic trickster | Moves Robots and whoever holds metal, 3 tiles |
| | | Shots stop in front of him |
| **Marty McFly** | Epic helper | Takes back a friend's whole turn |
| | | Hoverboard: over water, ice and fire |
| **Jar Jar Binks** | Rare trickster | Trips: whoever stands beside him falls, friend or not |
| **Gonk Droid** | Rare helper | A battery: a Robot beside it acts twice |
| **Astromech** | Common helper | Repairs a Robot or a wall 1 |

[game-roster.yaml](game-roster.yaml) has all 335, with 489 lines in total. They are ideas, one line each, not tested rules. Some will turn out too strong,
or to need a rule of their own.

### Factions and types stay, one level up

With abilities of their own, characters no longer carry their faction's gimmick. The **squad** does: two of a faction give it that faction's
**power, once a round**, for anyone to profit from. So a squad has one to three powers, and the reason to mix stays.

| Faction | With two of them, once a round |
| --- | --- |
| Marvel | A friend strikes: somebody beside the target joins in for 1 |
| Ninja | Leave fire, water, ice or lightning on 2 tiles |
| Gotham | Mark an enemy: the next hit does 2 more |
| Troopers (clones, Empire, rebels) | Watch a line: 1 to the first enemy to cross it |
| Middle-earth | +1 damage for one friend, for each other faction in the squad, up to 2 |
| Jedi & Sith | Push or pull anyone 1 tile, friend or enemy |
| The LEGO Movie | Make a wall of the bricks of somebody who fell |
| Dungeons & Dragons | A d20, shown as the round starts. 15 or more: one friend does double damage |
| Skulkin | The first of yours to fall stands up again with 1 health. Once a fight |
| Droids | A friend may move again |

**Types** cross themes and do nothing by themselves. They are what helpers aim at, and **a buff names a type, never a faction**: Gonk Droid powers *Robots*, so he
is as good for Zane, Robo SWAT and Ultron as for R2-D2. There are eight: Robot, Undead, Wizard, Flyer, Bystander, Brute, Blade and Shooter. Most of them can be read
from `held-items.yaml` and `personalities.yaml`.

Everyone else is a **guest star**: no faction, so no squad power, but a role, abilities and types like the rest.

## 3. The game: Tabletop

It becomes the second mode of *Into the Brick*, in Godot: see [godot-migration.md](godot-migration.md).

*A handful of toys on a small board, against an enemy that tells you what it will do.*

![Qui-Gon pushes an Uruk-hai along Zane's ice, through Rex's line of fire](prototypes/games/tabletop.webp)

**This is the one to build.** Tactics on a board is where abilities can differ most: there are 335 ways to matter when there are places, pushes, walls, traps and
turns to play with, and far fewer when all there is are health and attack. It is also the game of the paper cards in [battle-game.md](battle-game.md), and nearest to
*Into the Breach*.

**The board** is 7 by 7, with walls and an edge. Whoever is pushed off the table is out, and leaves no bricks.

**A round**

1. Enemies move, and show which way and how hard each will strike.
2. Each of yours moves up to 3 tiles and does one thing: strikes, or uses an ability. The squad may use its powers.
3. The enemies strike as announced, **at whoever is there now**, their own side included.

Hold out for 5 rounds, or beat everyone. A strike is what the figure holds: a blade hits beside it, a polearm two tiles in a row, a gun the first in a
line, a bow over walls, a hammer hard but without moving. Bare hands hit for 1 and shove one tile.

**Combinations nobody has to write**

- **The slide, as in the picture.** The squad is Qui-Gon, Zane, Rex and Emmet: 13 points. An Uruk-hai with 4 health left is about to swing at whatever is in front of him. Zane has frozen the
  row, Rex is watching the column. Qui-Gon pushes. The Uruk-hai slides through Rex's line (2) and crashes into the Nazgûl (1 each). Now the Nazgûl, with 3
  left, is in front of him, takes his swing (2), and falls. That is 6 damage from one push.
- **Nowhere to go.** Enemies beside Darth Vader cannot leave, and the Joker's present lies one push away.
- **One battery, two themes.** Gonk Droid lets Zane act twice: a second row of ice, or the same enemy hit twice.
- **Too clever.** Marty takes back the turn in which Jar Jar tripped Superman.

**A run**

1. **Choose your star**: anyone you have pulled. Pull Darth Vader today and you play him today.
2. Fill the squad from what is offered out of your own roster. The first fight has 7 points, the fifth and last has 13.
3. After each fight, take one figure of three, or an upgrade. Whoever fell is rebuilt.
4. Lose, and the run is over. The roster stays as it was. With fewer than 20 characters pulled, a starter box lends some.

**Enemies** use the same characters and lines, so each is written once. Darth Vader is a prize in a pack and a boss at the end of a run.

**The hard parts**

- **Boards and enemies are hand work.** An enemy that sets up a fair puzzle is the real task, more than the abilities.
- **489 lines are a lot of rules.** They have to be built from a small set of pieces (push, pull, hold, wall, mark, burn, heal, swap, strike again), as the
  prototype's `effects` in `data/battle.yaml` are. A line that needs code of its own should be a Legendary's.
- **The figures cannot walk yet.** Hopping from tile to tile like a moved toy would suit them. Things that fly through the air, and bricks that stay on the
  floor (now they vanish after 1.3 seconds), are missing too.

## 4. The other one: Stand or Call

*Every card can be played two ways.*

![Gonk Droid powers Zane and two LEGO Movie robots; Batman is called in to mark a skeleton](prototypes/games/stand-or-call.webp)

It grows out of the [prototype](battle-design.md) at `#/battle`, with its three lanes and counters. A card can **stand** on the board with its character's abilities and stay, or be
**called**: it drops in, does its once-a-fight move (Legendary) or its faction's power (everyone else), and leaves. One of each per turn.

It is the quicker one to build, since the engine, the board and two fights exist. But a board of three lanes leaves less room to be different: Magneto, Jar Jar and
the Joker's present are about *places*. Take it if playing soon matters more. The roster serves both.

## 5. In what order

1. **Sort the rarities** on [`#/rarity`](ui-design.md#rarity-local-only), two characters at a time. Then correct the abilities of whoever moved.
2. **Use it for the cards**: rarity from `data/rarity.yaml`, scarcity only for the look, character first in the packs. Useful before there is any game, but it changes the
   rarity of 365 of the 526 cards on the site.
3. **One board, flat, no 3D:** Vader, Zane, Qui-Gon, Rex, Gonk Droid and the Joker against Uruk-hai and Skeletons. If pushing them into each other is not fun with six, 335 will
   not help.
4. Then the 3D board, then a run, then more characters, a theme at a time.

## Still to decide

- **Which looks belong together.** In the draft all of Luke is one, from farm boy to Jedi, and so is all of Obi-Wan but old Ben Kenobi. Splitting them gives more characters and thinner ones.
- **What a repeat is good for**, above Common. More power would undo "same character, same strength"; a better finish or a new entrance would not.
- **Famous pairs**, like the team-ups of *Marvel Rivals*: Han and Chewbacca, Woody and Buzz, Batman and the Joker. Left out until the game stands without them.
- **Snike and Bytar** are Serpentine, but `data/cards.yaml` has them under Skulkin. The draft roster keeps them apart.
