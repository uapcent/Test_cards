# The defects of the figures, by category

Reviewed on 28 December 2026: all 719 figures with a card. Every 3D model was compared with its picture from
the front, and every cutout was looked at on magenta. **270 figures had at least one defect**; a figure can be in more
than one category. Backs, moves and the thumbnails were not reviewed. 46 cutouts, 11 skirts, three capes,
one face, the breathing regulator, two of Ninjago's shoulder pads, the skeletons' ribs, two ninja wraps, the helmet of Gondor, Samukai's armour and skull and the nine helmets and four hats you marked, the coats of the Monster Hunter and Scarlet Witch, Poison Ivy's skirt and hair, the hair of Arwen and Elrond and his sash, and the seven colours you marked, were corrected afterwards, and the hobbits' feet turned out to be
right, which leaves 186.

Each category has up to three sources: **marked** by hand in `scripts/figure-marks.json`, **new** in this review, and
**known** from the build. The parts behind the known ones are in [figures-3d-gaps.md](figures-3d-gaps.md).

| Category | Marked | New | Known from the build | What solves it |
| --- | --- | --- | --- | --- |
| [1. A piece is missing](#1-a-piece-is-missing) | 6 | – | 19 | Place a part, or draw it |
| [2. A piece has the wrong shape](#2-a-piece-has-the-wrong-shape) | 5 | – | 112 | A new LDraw part, or draw it |
| [3. A print is wrong](#3-a-print-is-wrong) | 10 | – | 12 | Correct the texture |
| [4. A colour is wrong](#4-a-colour-is-wrong) | – | – | – | A line in `scripts/figures3d.yaml`, or the texture |
| [5. A piece is out of place](#5-a-piece-is-out-of-place) | 5 | 2 | – | Move it in `scripts/figures3d.yaml` |
| [6. What it holds and how it moves](#6-what-it-holds-and-how-it-moves) | 6 | – | – | Items and animations |
| [7. No 3D model](#7-no-3d-model) | – | – | 38 | A new LDraw part, or a part list |
| [8. The picture is badly cut out](#8-the-picture-is-badly-cut-out) | – | 1 | – | Another picture |

## Where to start

1. **The two skeletons' arms** (category 5).
2. **Places** you marked (category 5).
3. **Drawn parts** (category 2), the slowest. Start with what you marked.

## 1. A piece is missing

**Marked**

| Figure | What is wrong |
| --- | --- |
| Robot T. rex `col473` | The tail |
| Hawkman `sh0154` | The wings on the back |
| Iron Man `sh0229` | The two repulsors on the back piece |
| Iron Man `sh0232` | The small armour pieces |
| Falcon `sh0261` | The wings |
| Qui-Gon Jinn `sw1334b` | The poncho |

**Known**
- LDraw lacks the piece: Falcon `sh0261`, Patrick O'Hara / Web-Slinger `colspi12`, Ultron `sh1009`, Blue Beetle `sh0278`, Catwoman `sh0330`, Catwoman `sh0595`, Alfred Pennyworth `sh0313`, Qui-Gon Jinn `sw1334b`, Swamp Creature `mof014`, Elf Bard `coldnd09`, Gnome Fighter `idea182`, King Kahuka `pi068`, Female Islander `pi066`, Robot T. rex `col473`.
- Nobody has placed the piece yet: Iron Man `sh0232`, Iron Man `sh0213`, Flash - Jay Garrick `colsh15`, Clone ARC Trooper Hammer `sw0377`, Ann Lee `mof002`.

## 2. A piece has the wrong shape

**Marked**

| Figure | What is wrong |
| --- | --- |
| Blacktron Mutant `col448` | The right arm should be the special one with two hands |
| Wolfpack Beastmaster `col450` | The cape should look like cloth, not plastic |
| Aquaman `colsh03` | Left hand (the hook), and hair |
| Spider-Man 2099 - Miguel O'Hara `colspi05` | Cape |
| Princess Leia `sw1389` | Hair |

**Known**: 117 figures have a similar piece in place of the real one.

| Kind of piece | Figures | Which, besides the marked ones |
| --- | --- | --- |
| Helmets, hats, hoods and masks | 34 | Iron Man `sh0565`, Iron Man `sh0823`, Moon Knight `colmar14`, War Machine `sh0819`, Nova `sh0051`, Ultron Sentry `sh0165`, Loki `sh0860`, Green Goblin `sh0695`, Batman `sh0151`, Batman `sh0146`, Hawkgirl `sh0461`, Captain Cold `sh0148`, Kai `njo0492`, General Vex `njo0523`, Wolf Mask Claw Warrior `njo0851`, Spectral Dragonian Scout `njo0983`, Captain Panaka `sw0321`, Clone ARF Trooper Razor `sw0297`, Commander Cody `sw1233`, Han Solo `sw0709`, Princess Leia `sw0407`, Clone Scout Trooper `sw0518`, Clone ARC Trooper Hammer `sw0377`, Clone ARF Trooper `sw0378`, Clone Trooper, 501st Legion, 332nd Company (Phase 2) `sw1278`, Viktor Krum `hp414`, Vampire Knight `col426`, Halfling Druid `coldnd05`, Wiley Fusebot `tlm014`, Spacewalking Astronaut `col436`, Ice Planet Explorer `col444`, Doc `lom016`, Launch Command `splc001`, LOM Assistant `lom014` |
| Hair and beards | 60 | Thor `sh0734`, Storm `colmar23`, Spider-Gwen - Gwen Stacy `colspi04`, Pavitr Prabhakar / Spider-Man India `colspi06`, Commissioner Gordon `coltlbm07`, Kai `njo0360`, Kai `njo1008`, Lloyd `njo0853`, Kai ZX `njo1015`, Harumi `njo1023`, Young Acronix `njo1018`, Qui-Gon Jinn `sw1404`, Rey `sw0677`, Aragorn `lor163`, Gandalf `lor063`, Saruman the White `lor074`, Galadriel `lor103`, King of Gondor Statue `lor157`, Minerva McGonagall `hp274`, Madam Pince `hp355`, Sybill Trelawney `hp332`, Aurora Sinistra `hp310`, Horace Slughorn `hp230`, Argus Filch `hp621`, Argus Filch `hp353`, Percy Weasley `hp375`, Blaise Zabini `hp410`, Luna Lovegood `hp403`, Susan Bones `hp406`, Bill Weasley `hp510`, Yaxley `hp357`, Madam Malkin `hp506`, Witch `hp502`, Grey Lady `hp601`, Grey Lady `hp411`, Moaning Myrtle `hp618`, Moaning Myrtle `hp372`, Griphook `hp318`, Griphook `hp445`, Bogrod `hp455`, Luffy `op016`, Luffy `op003`, Nami `op005`, Sanji `op014`, Usopp `op015`, Buggy the Clown `op004`, Ann Lee `mof002`, Elf Bard `coldnd09`, Gith Warlock `coldnd02`, Tiefling Sorcerer `coldnd03`, Elf Wizard `idea181`, Vitruvius `tlm021`, Orion `col447`, Mysterious Ronin `col483` |
| Armour and shoulder pads | 13 | Iron Man `sh0213`, Chopov (Skulkin) `njo0005`, Nuckal `njo0003`, Wyplash `njo0028`, General Vex `njo0523`, Drix `njo0924`, Dragonian Scout `njo0926`, Spectral Dragonian Scout `njo0983`, Samurai X (Nya) `njo1002`, Captain Rex `sw0450`, Clone ARC Trooper Hammer `sw0377`, Mysterious Ronin `col483` |
| Bodies, legs and heads | 2 | Chewbacca `sw0532` |
| Capes | 6 | Dr Strange `sh0802`, Storm `colmar23`, Superman `sh1055`, Szass Tam `coldnd11`, Film Noir Detective `col424` |
| Other | 2 | Blue Beetle `sh0278`, The Penguin `sh0314` |

## 3. A print is wrong

**Marked**

| Figure | What is wrong |
| --- | --- |
| Winter Soldier `sh0257` | The left arm's print is missing |
| Obi-Wan Kenobi `sw1424` | The arms' print is missing |
| Darth Maul `sw1333` | The crown's print is missing, and the face is out of place |
| Vitruvius `tlm092` | The cape's print is missing |
| Magneto `sh0031` | Torso out of place |
| Vision `sh0303` | Face out of place |
| Catwoman `sh0330` | Face out of place |
| Wicket `sw1435` | Face and hood out of place |
| R5-D8 / R5-D4 `sw0373` | The body's print is bad: a dark strip of the photo is on it |
| Aquaman `colsh03` | The face's print is poor |

Skirts leaned to one side here, because their photo was slanted. They are laid flat since 28 December 2026.

**Known**, plain where there should be a print: The Riddler `sh1081`, The Riddler `sh0593`, Ra's Al Ghul `sh0290`, Jar Jar Binks `sw0301`, Gungan Soldier `sw0302`, Galadriel `lor103`, Vincent Crabbe `hp027`, Viktor Krum `hp414`, Vitruvius `tlm021`, Vitruvius `tlm092`, Robo SWAT - Cap `tlm100`, Ice Planet Explorer `col444`.

## 4. A colour is wrong

Nothing is left here. You marked seven, and they were corrected on 28 December 2026. The part's own colour had been
laid over the dark places of some photos, which made black green and purple maroon.

That rule was wrong for every print from a photo, so all 1459 parts with one were compared with their photos afterwards. The rule was
corrected, and 298 figures where it shows were built again. In the others the change is too small to see; they get
it the next time they are built.

## 5. A piece is out of place

**Marked**

| Figure | What is wrong |
| --- | --- |
| Bruce Wayne `sh0308` | The head should be lower |
| Alfred Pennyworth `sh0313` | The head should be lower |
| Green Arrow `sh0465` | The feather |
| Droideka `sw1340` | The legs are not attached to the body |
| Princess Leia `sw1389` | The back piece goes through the neck |

**New**: Dummy, Training `gen035` and Skeleton `gen174a` hold an arm straight out to the side. They are the only two with the
older arm, part `6265`.

## 6. What it holds and how it moves

**Marked**

| Figure | What is wrong |
| --- | --- |
| Wolfpack Beastmaster `col450` | The shield `3846pb077` in the left hand |
| Steampunk Inventor `col460` | Its brick-built weapon; you said to ask you for it |
| Jay `njo0004` | The nunchaku in both hands, with better animations |
| Zane `njo0922` | Really throw knives, batarangs and shurikens, with shared animations |
| Captain Boomerang `sh0281` | Holds the boomerang wrong; it can be thrown like a batarang |
| Droideka `sw1340` | Its own animations, and the bubble shield |

## 7. No 3D model

These show their picture instead.

- **LDraw lacks the piece** (31): Peter Parker / Werewolf Spider-Man `colspi13`, Ms. Marvel `sh0375`, Rocket Raccoon `sh0384`, Thanos `sh0504`, Ghost Rider `sh0861`, Sandman `sh0685`, Gorilla Grodd `sh0147`, Black Manta `sh0526`, Snike `njo0063`, Bytar `njo0062`, Chop'rai `njo0113`, Plo Koon `sw1414`, Ki-Adi-Mundi `sw0911`, Commando Droid `sw0359`, Quirinus Quirrell `hp146`, Pomona Sprout `hp270`, Luna Lovegood `colhp27`, Dobby `hp224`, Dobby `hp534`, Kreacher `hp341`, Fleur Delacour `hp497`, Gabrielle Delacour `hp203`, Mind Flayer `coldnd07`, Aarakocra Ranger `coldnd06`, Myconid `idea186`, Alien `mm001`, Alien Commander `mm010`, Alien Beetlezoid `col446`, Woody `toy003`, Buzz Lightyear `toy004`, Jessie `toy008`.
- **BrickLink has no part list** (7): Mr. Fantastic `TP285`, Invisible Woman `TP286`, Human Torch `TP287`, Green Lantern `tp302`, Hawkgirl `tp301`, Tractor Driver `4j006`, Max `cre003`.

## 8. The picture is badly cut out

48 figures were here; 46 were cut again on 28 December 2026. One is left:

- **Hawkgirl `tp301`**: the dark green shape behind her, with a watermark on it, is in the photo itself, which also cuts it
  off at both sides. She needs another picture.

Ultron Sentry `sh0165` has his two antennas cut short on purpose, so that he is not tiny. Leave his cutout as it is.
