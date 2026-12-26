# Three battle games

Three designs for a battle game with the 3D figures, to choose one from. None is built. Every number is a
first guess, to be tuned by playing. The pictures were staged with the real models; the games behind them do not exist.

| | [Tabletop](#1-tabletop) | [Toy Box](#2-toy-box) | [Stand or Call](#3-stand-or-call) |
| --- | --- | --- | --- |
| Kind | Turn-based tactics | Auto-battler | Card game |
| You decide | Where everyone goes | Who is on the team, and beside whom | When to play whom, and how |
| Factions combine through | The board | Counts and neighbours | The order of your cards |
| Your side | 4 figures | Up to 8 | A deck of 12 to 20, 6 on the board |
| A run | 5 fights, about 40 min | 8 fights, about 20 min | 7 fights, about 30 min |

**Recommendation: build Toy Box first.** The reasons are [at the end](#which-one-first).

## What all three share

What the owner asked for on 26 December 2026:

| Do | Don't |
| --- | --- |
| Plan moves, build teams, play cards | Timing and reflexes |
| Runs that start over | Losing a figure for good |
| Luck you see before you decide | Attacks that miss, hidden rolls |
| Anyone beside anyone: Batman, the Joker and Sauron | Taking characters apart to mix them |
| Figures unlocked by pulling them in packs | Lots of text |

- **Your roster is what you pulled**, owned or not. A run offers figures from it. With fewer than 20 pulled, a
  starter box lends the rest.
- **A lost run costs the run.** Whoever falls is rebuilt after the fight, and the roster never shrinks.
- **One line per ability, 50 characters at most.** `npm test` can check that. A gimmick is one icon, the same on
  every figure of its faction, so it is learned once.

### Factions do things, types receive them

**A faction** is a group within a theme, and has one gimmick. **A type** crosses themes, and does nothing by
itself: it is what buffs aim at. Two rules make mixing worth it:

1. **A gimmick works on the fight, not on its own faction.** Ice makes anyone slip.
2. **A buff names a type, never a faction.** Gonk Droid does not help "Droids", he helps *Robots*: Zane from
   Ninjago, Robo SWAT from The LEGO Movie, an Ultron Sentry from Marvel.

So a faction is why you start a team, and types are why you finish it with somebody from another theme.

| Faction | Figures | Gimmick | In one line |
| --- | --- | --- | --- |
| Marvel | 73 | **Team-up** | When a friend strikes, they join in |
| Ninja | 48 | **Elements** | Leave fire, ice, water or lightning behind |
| Gotham | 44 | **Mark** | The next hit on a marked enemy hurts more |
| Troopers (clones, Empire, rebels) | 35 | **Volley** | Shoot together |
| Middle-earth | 34 | **Fellowship** | Stronger with every other faction beside them |
| Jedi & Sith | 33 | **Force** | Move anyone, friend or enemy |
| The LEGO Movie | 25 | **Master Build** | Build from the bricks of the fallen |
| Dungeons & Dragons | 21 | **Dice** | Roll a d20 first, then decide |
| Skulkin | 14 | **Bones** | Fall, and get back up |
| Droids | 13 | **Charge** | Give their energy to somebody else |

The other 186 are **guest stars**: Superman, Luffy, the Chess Queen, the firemen. They have no gimmick, but they do
have types, and many of the best buffs. A group can grow into a faction later.

| Type | Figures | Found in | Who buffs it |
| --- | --- | --- | --- |
| **Robot** | 38 | Droids, Ninja (Zane, Pixal), LEGO Movie, Marvel (Ultron), Cyberman | Gonk Droid, Dr. Julien |
| **Undead** | 30 | Skulkin, Middle-earth, D&D, Lord Vampyre, the ghosts | King of the Dead, Szass Tam |
| **Wizard** | 29 | D&D, Middle-earth, Marvel, Harry Potter | Gandalf, Elf Wizard |
| **Flyer** | 38 | Marvel, Gotham, the Lanterns, Hawkgirl | Storm, Green Lantern |
| **Bystander** | 28 | Hobbits, C-3PO, Emmet, Marty McFly | Superman, Alfred |
| **Brute** | 69 | Marvel, Skulkin, D&D dwarves, Cole | Sauron, Bane |
| **Blade** | 129 | Ninja, Jedi & Sith, Middle-earth | Kai the blacksmith, Aragorn |
| **Shooter** | 101 | Troopers, Marvel, Gotham, space | Captain Rex, Hawkeye |

A figure has up to two types. Most are already in the data: Blade, Shooter and part of Brute come from
`held-items.yaml`; Flyer, Bystander and part of Robot from `personalities.yaml`. A first count gives at least one to
387 of 526 figures. The other 139, mostly empty-handed, need one by hand or go without.

## 1. Tabletop

*Four toys on a small board, against an enemy that tells you what it will do.*

![Qui-Gon pushes an Uruk-hai along Zane's ice, through Rex's line of fire](prototypes/games/tabletop.webp)

The closest to the paper cards of [battle-game.md](battle-game.md), and to *Into the Breach*.

**The board** is 7 by 7, with walls and an edge. Whoever is pushed off the table is out, and leaves no bricks.

**A round**

1. Enemies move, and show which way and how hard each will strike.
2. Each of your four moves up to 3 tiles and does one thing: its strike, or its gimmick.
3. The enemies strike as announced, **at whoever is there now**, their own side included.

Hold out for 5 rounds, or beat everyone. Health is 2 to 5 and damage 1 to 3, so you can count it in your head. What
a figure holds is its strike: a blade hits beside it, a polearm two tiles in a row, a gun the first in a line, a bow
over walls, a hammer hard but without moving, and bare hands hit for 1 and shove one tile.

| Faction | On the board |
| --- | --- |
| Ninja | Paints 4 tiles in a line. Ice: slide until something stops you. Fire: 1 damage. Water carries lightning |
| Jedi & Sith | Push or pull anyone 2 tiles, from up to 3 away |
| Troopers | Watch a line. The first enemy to cross it each round is shot for 2 |
| Droids | Skip their action: a neighbour gets a second one |
| Gotham | Beside a wall they cannot be targeted. Their strike Marks: the next hit does +2 |
| Marvel | A friend hits an enemy beside them: they add 1. Once a round |
| LEGO Movie | Turn a fallen figure's bricks into a wall or a turret |
| Skulkin | Get up again from their own bones next round, once a fight |
| D&D | A d20 each, shown as the round starts. 15 or more: double damage. 5 or less: they can only move. One roll may be given to a friend |
| Middle-earth | +1 damage for each other faction beside them, up to 2 |

**Combinations**

- **The slide, as in the picture.** An Uruk-hai (4 health) is about to swing at whatever is in front of him. Zane has frozen
  the row, Rex is watching the column. Qui-Gon pushes. The Uruk-hai slides through Rex's line (2), and crashes into the
  Nazgûl (1 each). Now the Nazgûl (3 health) is in front of him, takes his swing (2), and falls. That is 6 damage from one
  push, and the ice is still there.
- **A borrowed 20.** The Elf Wizard rolls 20 and gives it to Chewbacca, whose shot hits a target marked by Catwoman.
- **Recycling.** The Nazgûl's bricks lie where he fell. Emmet makes them a wall, and Batman has somewhere to hide.

**A run:** pick 4 of 8 offered, then 5 boards. After each, take one of three figures or one of three upgrades. Up to 8 travel
with you, and 4 play. The mega builds make good bosses: Dr. Octopus on 2 by 2 tiles, with arms that strike on their own.

**The hard parts:** a board, an enemy that sets up fair problems, and boards worth playing. Each figure needs little,
but each board is made by hand. The figures cannot walk yet; hopping from tile to tile like a moved toy would suit them.

**Try first:** one board, Zane, Qui-Gon, Rex and Emmet against five of Middle-earth. If pushing them into each other is not fun
with four figures, more will not help.

## 2. Toy Box

*Tip out the box, line up your favourites, and let them loose.*

![Two rows of toys fight on a wooden floor; Wyldstyle is being lifted to another place](prototypes/games/toy-box.webp)

An auto-battler such as *Teamfight Tactics* or *Super Auto Pets*. [battle-game.md](battle-game.md) once turned the kind down as too
passive. The hand, below, is the answer to that.

**Between fights** five figures fall out of the box. You have 10 studs: a figure costs 3, tipping out five more costs 1. Then
you place them on 4 by 2 places. You start with room for 3, and end with 8. The next enemy is already lined up opposite,
so you can answer it.

**The fight** plays itself in 30 to 40 seconds, without luck: the same line-ups give the same fight. But you are the kid
on the floor. **Three times a fight, time stops and your hand comes down**: pick up any figure of yours and put it
somewhere else. Save Emmet, bring Gonk Droid to Zane, drop Hulk in the middle.

**Two of a faction wake its gimmick for them. Four give it to the whole team.** So the best eight are not eight ninja, but
four and two and two, or four and a handful of guests.

| Faction | With 2 | With 4 |
| --- | --- | --- |
| Ninja | Their hits carry their element | Everyone's hits carry that of the nearest ninja |
| Troopers | Fire together every 3 seconds | All Shooters join the volley |
| Marvel | When one strikes, the nearest of them does too | The nearest friend does too, whoever it is |
| Jedi & Sith | The fight opens with their last figure pulled to the front | Every 8 seconds, all enemies are pulled into a heap |
| Gotham | Start behind the enemy, and Mark | A Mark jumps on when its bearer falls |
| Droids | Charge the friend in front: +25% speed | Charge everyone beside them |
| LEGO Movie | 3 fallen, of either side, become a turret | The turret becomes a mech |
| Skulkin | The first to fall gets up with a third of its health | The first three to fall do, whoever they are |
| D&D | Roll while you shop: the die is their bonus next fight | Everyone gets the best of the rolls |
| Middle-earth | +5% to all they do, for each faction in the team | The same for everyone |

Types need no counting. One buffer is enough, and it works on neighbours, so places matter: "Robots beside it are 25% faster".

**Combinations**

- **Burning volley.** Ninja 4 and Troopers 2: every shot of the volley carries Kai's fire.
- **One battery, three themes.** Gonk Droid between Zane and Robo SWAT speeds both up. If Zane is one of four ninja,
  the hits of whoever stands nearest to him freeze too.
- **Nothing is wasted.** Skulkin 4 and LEGO Movie 2: a figure that falls, gets up and falls again leaves bricks twice.
- **The heap.** Jedi & Sith 4 pull all enemies together, just as Sauron swings his mace.

One rule keeps it from running away: **what was set off by something else sets off nothing more.** A joined strike can burn,
but nobody joins it.

**A run:** 8 fights, 3 hearts, and a lost fight costs a heart. Each run opens **five of the ten factions**, shown at the start,
plus guests. With all ten, four of one would hardly ever turn up; with five, every run is also a new puzzle. A second copy of a figure
makes it stronger for that run. Once you have played some, **your own old teams come back as enemies**, saved in the browser as they
stood, so there is always somebody to beat, and no server.

**The hard parts:** balance, and keeping a fight of 16 readable. The first can be checked by machine, since a fight without luck
plays in an instant: `npm run battle-sim` already does this for the prototype.

**Try first:** the fight alone, on the flat board, with Ninja, Droids, Troopers and The LEGO Movie. Then the hand. Then 3D.

## 3. Stand or Call

*Every card can be played two ways.*

![Gonk Droid powers Zane and two LEGO Movie robots; Batman is called in to mark a skeleton](prototypes/games/stand-or-call.webp)

It grows out of the [prototype](battle-design.md) at `#/battle`: same board of three lanes, same counters (⏳), same statuses.

**A figure card has two halves.** **Stand** (▣): it goes on the board, with its own one-line ability, and stays. **Call** (➶): it drops in,
does its faction's gimmick once, and leaves for the discard pile. Each turn you may play **one of each**, in either order. Then the
enemy plays the card it had been showing, the counters drop, and you draw two.

So a hand of five is ten choices, and a card is never dead: a Droid too weak to stand is still a battery. And since the Call is
the same for a whole faction, there are ten to learn and not five hundred.

| Faction | Call |
| --- | --- |
| Ninja | Its element on one enemy: 2 Burn, 1 Freeze, Wet, or a shock to its neighbours |
| Droids | ⏳ −2 for a friend |
| Gotham | Mark an enemy: the next hit does +3 |
| Troopers | 1 damage to the first enemy in every lane |
| Marvel | The next friend to strike is joined by those beside it |
| Jedi & Sith | Two enemies change places |
| LEGO Movie | A wall in an empty place, with 2 health for each figure fallen so far, up to 8 |
| Skulkin | A skeleton (2 health, 1 attack) in an empty place |
| D&D | Damage: a third of its roll. The die is rolled when you draw the card |
| Middle-earth | +1 attack for a friend, for each faction on your side, up to 3 |

A guest star has no gimmick, so its Call is simply a hit for 2.

**Combinations**

- **The robot line, as in the picture.** Gonk Droid stands: "Robots' ⏳ drops by 2 a turn". Zane, who freezes what he hits, now strikes every
  second turn and not every third, and what he hits loses every second turn. Robo SWAT and Wiley Fusebot speed up too.
- **One, made four.** Zane hits for 1. Call Batman (+3). Next turn call R2-D2 (⏳ −2), and Zane strikes for 4, at once.
- **Wrong place.** Two enemies change places, so the one about to strike meets Cole's shield and not your leader.

**A run:** a starter deck of 12 around a leader (Sensei Wu exists already), then 7 fights. After each, one card of three from your
roster, or remove one. Enemies keep themed decks: Skulkin first, then Mordor, then the Separatists.

**The hard parts:** a good Stand line for many figures. Until one has its own, it can stand with one that fits its type. The rest exists:
engine, board in both looks, simulator and two fights.

**Try first:** add the Call to today's prototype, with the four golden-weapon ninja and six new cards: Gonk Droid, R2-D2, Batman,
Captain Rex, Robo SWAT and Emmet.

## Which one first

| | Tabletop | Toy Box | Stand or Call |
| --- | --- | --- | --- |
| Shows the 3D figures off | Best up close | Best in numbers | Well |
| Factions and types matter | Much | Most | Much |
| Writing per figure | Little | Least: numbers, types, sometimes a line | A line each |
| Exists already | The figures | The figures, the simulator idea | Nearly everything |
| Work | Most | Middle | Least |
| Main risk | Boards and enemies are hand work | Too passive | Feels like other card games |

**Toy Box**, because of the packs. There are over 500 figures to pull, and only there does nearly every one work on the day it
is pulled, without anybody writing for it first. It is also where a faction's gimmick and a type's buff matter most, and it is the
box of toys tipped out on the floor that [battle-design.md](battle-design.md) says this is about.

**Choose Stand or Call instead** to be playing soonest. **Choose Tabletop** if the paper cards are the dream: it is the best at making you
feel clever, and the most work.

Factions, types and their data are the same in all three, so that part is never wasted, whichever comes first.

## What the 3D side still needs

| Missing today | Tabletop | Toy Box | Stand or Call |
| --- | --- | --- | --- |
| Walking or hopping to another place | Yes | Yes | No |
| Shots and thrown things that fly | Yes | Yes | Yes |
| Bricks that stay on the floor (they vanish after 1.3 seconds) | Yes | Yes | No |
| Walls and turrets of bricks | Yes | Yes | Walls |
| A camera for a wide fight | No | Yes | No |

A usual figure has some 5,300 triangles in 18 separately drawn pieces. The 14 in the Toy Box picture were drawn together without trouble, but as
a still: whether 16 of them move smoothly on an ordinary computer has to be measured first.

## Still to decide

- **Packs are free and unlimited today**, so a roster fills as fast as you care to open them. If they should be earned, winning a run is the
  natural way.
- **Whether any of these replaces the prototype** at `#/battle`, or stands beside it under Play.
