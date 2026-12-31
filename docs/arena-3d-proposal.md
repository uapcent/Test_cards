# The arena in 3D: proposal

31 December 2026. **Not built.** A 3D board for the [test arena](tactics-prototype.md) of the [tactics game](tactics-design.md),
made of LEGO as far as it goes. What exists is a mock that stands still, and what is measured below was measured on it.

![Captain America is about to move in the village, and the Skulkin have shown their attacks](prototypes/games/arena3d-village.webp)

This is a real battle: the rules and `data/tactics.yaml` say where everybody is, only the drawing is new. To turn it and try other
maps, run `npm run dev` and open `/Test_cards/docs/prototypes/games/arena3d/index.html` (`?map=temple&seed=4`; the rest is at the top
of its `main.js`).

## What was decided

| Question | Answer (31 December 2026) |
| --- | --- |
| How figures move | They walk, as in the LEGO games |
| How strict LEGO is | All that has a shape is a real part. Light is added only as lightsabers and thrusters have it |
| Who builds the scenery | Claude drafts part lists, the owner corrects them in Stud.io. Ground and signs are drawn in code |
| When | The board, the figures and the signs now. Effects and scenery once it is decided which rules stay |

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

![Above, the frozen lake: one house has lost a storey. Below, the temple of Samukai](prototypes/games/arena3d-lake-temple.webp)

**The signs** lie flat on the ground, so they hide nobody:

| Sign | Built as |
| --- | --- |
| A square that will be hit | A frame of red tiles |
| The way of a shot | Clear red round plates |
| Where you can go | A frame of clear blue tiles |
| Where an enemy comes up | A ring of black and yellow round plates |
| A push in the preview | An arrow of yellow tiles, and the figure in clear plastic where it would end |
| Held | A chain from one to the other |
| Locked on | A red ring under the figure |

Health and the order of the attacks stay as small labels over the heads, plain HTML. As bricks they would be too small to read, and
turned away half of the time.

## 2. What the mock showed

- **From the corner is best.** The camera looks down at about 50 degrees from a corner, as in Into the Breach. Lower, a
  house hides the square behind it. It can be turned by hand, and Q and E turn it a quarter.
- **Red is for danger only.** Red roofs looked like threatened squares, so they are orange. Lava is yellow for the same reason, and
  the snow is greyish blue, because white skeletons vanished on white.
- **Hulk is too big.** He is 4.4 wide and a square is 3, so he hid whoever was behind him. On this board he is made as wide as
  a square, which is about 70% of his size, and still the largest.
- **All 22 have a model,** the postman too. Only the camp, the rock and the golden weapon need one.
- **It is light enough to try.** A whole picture is about 300,000 triangles in 166 to 264 drawing calls, shadows
  included. The studs were most of it: with fewer corners the empty board went from 500,000 to 202,000 and looks the same. How
  fast that is on a real graphics card is **not measured**: the mock was made on a machine without one.

## 3. How it is built

The rules do not change. They already give a new state and a list of what happened, and the 3D board plays that list.

```
ArenaPage (what is chosen, the buttons, the log)
   ├── FlatBoard      the board of today
   └── Board3D        the same props
         ├── bricks.js     plates, tiles and studs, all of one size drawn at once
         ├── stage.js      as it is: light, camera, figures, falling apart
         └── play.js       the events, one after another
```

- **The flat board stays,** with a button to change, as in the battle. It is the way out without 3D, and the quickest for trying rules.
- **The events are enough.** This was tried: 150 battles played at random, 1,925 steps, with the pieces moved only by the events and
  compared with the state. 1,886 were right. In 19 a body was pushed after it was destroyed, which only has to be drawn that way.
  In 20 a rock appeared: its event says where, but not which piece it is, and that has to be added.
- **After each step the board is set to the state,** so a mistake in an animation never lasts.
- **Nobody waits.** The end of a turn is 17 events in the middle and 33 at most. What happens together is shown together, aiming at
  6 seconds. A click ends what is playing and does what you clicked. With less motion, everything is simply there.
- **Clicking:** the pointer finds the square on the ground, not the figure, so a tall one is never in the way. The 64 buttons of
  the flat board stay for the keyboard and screen readers, unseen over the squares.

**What the stage lacks**

| Missing | Why |
| --- | --- |
| A walk | There is no such move. Hulk and the skeletons have legs with the same names, so one may do for all; to be seen |
| Going from one place to another | A figure is put down once and stays |
| Hitting a target | Bolts fly on out of sight, and what is thrown always goes 15 units. Here both have to end on a square |
| Light without figures | The room's light only comes with the first figure |

## 4. The weapons

They attack with the move of what they hold, which is not always what the weapon does.

| Today's move | Who | What is needed (part 2) |
| --- | --- | --- |
| Fits | Hulk, Obi-Wan, Skeleton, Chopov | Nothing |
| Fits, but nothing lands | Legolas, Zane, Krazi | An arrow; shuriken that end on the square |
| Hits, but should throw | Captain America, Dwarf Cleric, Wyplash, Bonezai | The shield, a rock and the axes fly. The shield comes back |
| Hits, but should pour | Thor, Kai, Nya, Frakjaw | Lightning, flames, water and acid, of clear parts |
| Stays, but should travel | The Flash, Nuckal, Sensei Wu, Spider-Man | A leap, a run, a throw over the shoulder, a web that pulls |
| One blow, but hits four | Samukai | A spin with all his blades |

Until part 2 each uses today's move, and the bricks of whatever it hits jump. Lord Garmadon does not attack.

**States,** all real parts: fire is flame pieces around the stand, smoke a heap of white round bricks, acid clear green round plates,
ice a block of clear bricks around the figure, a shield clear blue panels. Whoever is destroyed falls apart, as now. Whoever is
knocked out lies in pieces on the stand, and is built again when healed.

## 5. The order

**Part 1, now**

| Step | What | Done when |
| --- | --- | --- |
| 1 | Take the board out of `ArenaPage.jsx`, so that both boards get the same props | The flat arena is as before, tests pass |
| 2 | `bricks.js` in `src/lib/three/`: ground, houses and mountains as in the mock, signs | All six maps can be told apart and read |
| 3 | Figures, labels, clicking, the camera | You can choose, move and aim, without animation |
| 4 | Walking, pushes, blows, arrivals, falling apart | A whole battle can be played in 3D |
| 5 | Play the same battle on both boards | **You see what an enemy will do as quickly as on the flat one.** If not, the signs change first |

**Part 2, once the switches have a verdict:** the weapons, the states, what strikes by itself (lightning, sea, snow), and sounds, each only for what
stayed. Then the scenery: about eight models of 6 by 6 studs, made like the [minikits](figures-3d.md#minikits), with each storey a
submodel of its own so that it can come off. The mock's houses and mountains stand in until then.

**Tests:** the pieces moved by the events end where the state says; every piece has a model; nobody is wider than a square.

## 6. Still to decide

Each has an answer that will be used if you say nothing.

| Question | If you say nothing |
| --- | --- |
| Is a smaller Hulk all right? | Yes, 70%. The other way is a figure of 2 by 2 squares, which is switch 11 and changes the rules |
| Which board opens first? | The flat one until step 5 is passed, then 3D |
| Do the bricks of a broken house stay? | They fly off and are gone. If they stayed, they would look like something in the way |
| Is there a table or a room around the board? | No, the dark background of the site |
| Phones? | Not looked after: the arena is only on this computer. In the mock a phone shows it best straight from the front |
| Do enemies walk one by one? | Yes, but quickly, in the order they decide, since that order matters |

## 7. Risks

- **Pretty, but harder to read.** This is the main one, and why step 5 comes before any effect.
- **Slower to play.** The flat board answers at once. So a click always ends what is playing.
- **Work thrown away.** Effects for a weapon that is dropped later, which is why they wait.
- **The parts for the scenery come from ldraw.org,** and their authors have to be named under the board, as with the figures.
