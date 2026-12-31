# The arena in 3D: proposal

31 December 2026. **Built;** whether it reads as quickly as the flat board is to be judged by playing. A 3D board for the
[test arena](tactics-prototype.md) of the [tactics game](tactics-design.md), made of LEGO as far as it goes. To see it, run
`npm run dev`, open `#/arena` and choose *3D board* under the battle.

![The village: the Skulkin have shown their attacks](prototypes/games/arena3d-village.webp)

It began as a mock that stands still, `/Test_cards/docs/prototypes/games/arena3d/index.html`; what section 2 measures was measured on it.

## What was decided

| Question | Answer (31 December 2026) |
| --- | --- |
| How figures move | They walk, as in the LEGO games |
| How strict LEGO is | All that has a shape is a real part. Light is added only as lightsabers and thrusters have it |
| Who builds the scenery | Claude drafts part lists, the owner corrects them in Stud.io. Ground and signs are drawn in code |
| Around the board | It looks like part of a place that goes on: a plain without studs, where nobody can go, and a camera that never sees its end |
| The rest of this document | Agreed |
| When | The board, the figures and the signs first, then effects and sounds, while the rules go on changing. The scenery last |

## 1. The board is one you could build

A square is 6 by 6 studs, so 8 squares are the 48 studs of the largest baseplate. A figure with its stand of 4 by 4 leaves
one stud free all around, and that is where the signs go.

| On the board | Built as | What it says without words |
| --- | --- | --- |
| Ground | Plates in two shades, one colour for each map | |
| Water, lava | Clear tiles, two plates lower | You sink in |
| Hole | The plates are missing | You fall through |
| Ice | Clear tiles, no studs. Cracked: some are gone | Nothing to hold on to |
| Sand, forest | Tan plates; small trees | The trees burn |
| Building | **One storey for each point of health** | A hit takes a storey off |
| Mountain | A top that comes off with the first hit | One hit left |
| Your side, theirs | Blue and red stands | |

**Around it is a plain** in a darker shade of the same colour, without studs: what has no studs cannot be stood on. On the shore the side the
tide comes from is sea. It goes on for 120 units each way, and the camera looks down at 42 to 68 degrees, goes no further than 54 away and
moves aside by 9 at most, so its end is never in the picture. `tests/arena3d.test.js` checks that for every shape of window.

![The shore: the plain goes on, and the sea on the side of the tide](prototypes/games/arena3d-shore.webp)

![Above, the frozen lake with the camp of the skeletons. Below, the temple of Samukai](prototypes/games/arena3d-lake-temple.webp)

**The signs** lie flat on the ground, so they hide nobody:

| Sign | Built as |
| --- | --- |
| A square that will be hit | A frame of red tiles |
| The way of a shot | Clear red round plates |
| Where you can go | A clear blue plate, as a frame would be lost among the red ones |
| Where an enemy comes up | A ring of black and yellow round plates |
| A push in the preview | An arrow of yellow tiles to where it would end |
| Held | A chain from one to the other |
| Locked on | A red frame under the figure |

Health and the order of the attacks stay as small labels over the heads, plain HTML. As bricks they would be too small to read, and
turned away half of the time.

## 2. What the mock showed

- **From the corner is best.** The camera looks down at about 50 degrees from a corner, as in Into the Breach. Lower, a
  house hides the square behind it. It can be turned by hand within its limits, and Q and E turn it a quarter.
- **Red is for danger only.** Red roofs looked like threatened squares, so they are orange. Lava is yellow for the same reason, and
  the snow is greyish blue, because white skeletons vanished on white.
- **Hulk is too big.** He is 4.4 wide and a square is 3, so he hid whoever was behind him. On this board he is made as wide as
  a square, which is about 70% of his size, and still the largest.
- **All 22 have a model,** the postman too. Only the camp, the rock and the golden weapon need one.
- **It is light enough to try.** A whole picture is about 300,000 triangles in 166 to 264 drawing calls, shadows
  included. The studs were most of it: with fewer corners the empty board went from 500,000 to 202,000 and looks the same. How
  fast that is on a real graphics card is **not measured**: the mock was made on a machine without one. With the models of real
  parts the woods, the fullest map, are 598,000 triangles in 167 calls. If that is slow, the pines and the studs in the houses go first.

## 3. How it is built

The rules do not change. They already give a new state and a list of what happened, and the 3D board plays that list.

```
Battle.jsx (what is chosen, the buttons, the log)
   ├── playback.js          the events, one beat after another; replay.js in the rules says what is one beat
   ├── FlatBoard            the board as it was
   └── three/Board3D        the same props, and the labels
         └── table.js       the scene: who is where, what an event looks like, the pointer
               ├── scenery.js    a state as a list of bricks: ground, plain, houses, signs, stands
               ├── bricks.js     (lib/three) plates, tiles and studs, all of one size drawn at once
               └── stage.js      (lib/three) light, camera, figures, walking, falling apart
```

- **The flat board stays,** with a button to change, as in the battle. It is the way out without 3D, and the quickest for trying rules.
- **The events are enough.** This was tried: 150 battles played at random, 1,925 steps, with the pieces moved only by the events and
  compared with the state. 1,886 were right. In 19 a body was pushed after it was destroyed, which only has to be drawn that way.
  In 20 a rock appeared: its event said where, but not which piece it is. Both are put right, and a test plays the battles again.
- **After each step the board is set to the state,** so a mistake in an animation never lasts.
- **Nobody waits.** What happens together is shown together: the end of a turn takes 4.4 seconds in the middle and 7.9 at most. A click or
  *Skip* ends it, and does nothing else, so that you do not act by mistake. Your own actions can be clicked through. With less motion,
  everything is simply there.
- **Clicking:** a figure or a house stands for its own square, and otherwise it is the one on the ground. The other way round, a click on
  somebody's head chose the square behind. The 64 buttons of the flat board stay for the keyboard and screen readers, unseen.

**What the stage lacked**

| Missing | What became of it |
| --- | --- |
| A walk | Built, in `walk.js`. One does for all, Hulk and the skeletons too |
| Going from one place to another | Built: `go`, `put` and `face` of the stage |
| Hitting a target | Bolts fly on out of sight, and what is thrown always goes 15 units. So the arena has its own, in `three/effects.js`, which end on a square |
| Light without figures | Only for a moment while they load, so it stayed |

## 4. The weapons

**Built.** `data/tactics-looks.yaml` says for each piece which move it makes and what it sends. It is only about looks: the rules are in
`data/tactics.yaml`, and either can change without the other. A piece that is not in it fights with the move of what it holds.

![The shield flies, Frakjaw pours acid, Thor's lightning, and lightning strikes in the desert](prototypes/games/arena3d-weapons.webp)

| What is seen | Who |
| --- | --- |
| The blow itself | Hulk, Obi-Wan, Sensei Wu, Skeleton, Chopov |
| Something flies to the square | Legolas an arrow, Dwarf Cleric a rock, Zane and Krazi a shuriken, Wyplash and Bonezai their axe |
| It flies there and back | Captain America's shield |
| Clear pieces pour out | Kai flames, Nya water both ways, Frakjaw acid |
| Lightning | Thor: out of the sky into the hammer, and on through everybody who touches |
| A line | Spider-Man's web, for as long as somebody is pulled |
| They go there first | The Flash leaps over, Nuckal runs and hits at the end |
| A spin | Samukai, with all four blades |

Whoever is hit reacts when it arrives, not before: an attack takes longer the further it goes (`three/looks.js`).

**What strikes by itself:** lightning comes from the sky, bombs fall, the sea comes in as a wave, the plates of the ground drop out one by one,
and snow falls before it freezes.

**States,** all real parts: fire is flame pieces around the stand, smoke a heap of white round bricks, acid clear green round plates,
ice a block of clear bricks around the figure, a shield clear blue panels. Flames flicker, and ice, shields and water splash apart in pieces.
An enemy that is destroyed drops studs. Whoever is destroyed falls apart, as now. Whoever is
knocked out lies in pieces on the stand, and is built again when healed.

## 5. The order

**Part 1.** Steps 1 to 4 are done. Known already for step 5: with many side by side, the label of one hides the number of a square behind it.

| Step | What | Done when |
| --- | --- | --- |
| 1 | Take the board out of `ArenaPage.jsx`, so that both boards get the same props | The flat arena is as before, tests pass |
| 2 | `bricks.js` in `src/lib/three/`: ground, houses and mountains as in the mock, signs | All six maps can be told apart and read |
| 3 | Figures, labels, clicking, the camera | You can choose, move and aim, without animation |
| 4 | Walking, pushes, blows, arrivals, falling apart | A whole battle can be played in 3D |
| 5 | **Open:** play the same battle on both boards | **You see what an enemy will do as quickly as on the flat one.** If not, the signs change first |

**Part 2** did not wait for a verdict on the switches, because the looks hang on what the rules report and not on the rules.

| Step | What | |
| --- | --- | --- |
| 6 | The weapons, the states, what strikes by itself | Done |
| 7 | Sounds, made in code like all others of the site (`src/pages/arena/sounds.js`). Only on the 3D board | Done |
| 8 | In the preview, whoever would be moved is shown there in clear plastic | Done |
| 9 | The scenery: ten models of 6 by 6 studs, [made like the minikits](figures-3d.md#scenery-of-the-arena), with each storey a submodel of its own, so that it comes off when the house is hit | Drafted. **Open:** the owner corrects them in Stud.io |

**Tests** (`tests/arena3d.test.js`): the pieces moved by the events end where the state says; how long that takes; every piece has a model;
every map can be built; the end of the plain is never seen; every look, sound and layer of a model is one that there is.

## 6. Decided by saying nothing

| Question | Answer |
| --- | --- |
| Is a smaller Hulk all right? | Yes, 70%. The other way is a figure of 2 by 2 squares, which is switch 11 and changes the rules |
| Which board opens first? | The flat one until step 5 is passed, then 3D |
| Do the bricks of a broken house stay? | They fly off and are gone. If they stayed, they would look like something in the way |
| Phones? | Not looked after: the arena is only on this computer. In the mock a phone shows it best straight from the front |
| Do enemies walk one by one? | Yes, but quickly, in the order they decide, since that order matters |

## 7. Risks

- **Pretty, but harder to read.** This is the main one, and why step 5 comes before any effect.
- **Slower to play.** The flat board answers at once. So a click always ends what is playing.
- **Work thrown away.** Effects for a weapon that is dropped later, which is why they wait.
- **The parts for the scenery come from ldraw.org,** and their authors have to be named under the board, as with the figures.
