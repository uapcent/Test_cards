# 3D models against pictures: defects

Audit of 2026-12-29, Harry Potter excluded. A snapshot: it is not updated when a model is fixed.

**139 of 565 models differ from their picture** (140 defects): 8 Critical, 30 High, 70 Medium, 31 Low (each figure counted at its worst).

## Severity

| Level | Meaning |
| --- | --- |
| Critical | The figure is hard to recognise: a head piece or mask that defines it is missing or wrong, or the model is broken. |
| High | A prominent part or print is missing or wrong. |
| Medium | A noticeable difference in a print, shape or colour. |
| Low | A small detail. |

## How it was done

- All 565 figures outside Harry Potter that have a 3D model. Each model was rendered from the front, without the items it holds, beside its cutout picture, and the pairs were compared by eye.
- Every Critical and High finding was looked at again from a three-quarter view and from behind.
- Backs were otherwise not checked: the pictures show the front only. Small print differences can be missed at the size compared.
- Colour findings are the least certain: the renders use their own lighting, close to the site's but not the same.
- Left out on purpose, as they affect nearly every figure: black renders as dark slate, pearl and metallic colours look flat, yellows and whites look paler, cloth capes are smooth plastic, and a light reflection crosses some legs.

## By theme

| Theme | Models checked | Critical | High | Medium | Low |
| --- | --- | --- | --- | --- | --- |
| Marvel | 97 | 1 | 7 | 17 | 4 |
| DC Comics | 80 | 2 | 3 | 10 | 7 |
| Ninjago | 132 | 2 | 4 | 14 | 5 |
| Star Wars | 87 | 3 | 7 | 13 | 10 |
| Lord of the Rings | 34 | 0 | 1 | 5 | 0 |
| One Piece | 11 | 0 | 4 | 0 | 1 |
| Monster Fighters | 6 | 0 | 1 | 0 | 1 |
| Medieval | 13 | 0 | 0 | 3 | 1 |
| Dungeons & Dragons | 18 | 0 | 3 | 3 | 0 |
| Lego City | 76 | 0 | 0 | 4 | 2 |
| Miscellaneous | 11 | 0 | 0 | 1 | 0 |

In the tables, *On record* says what was known before: **part gap** means the build already notes a missing or stand-in part for that figure ([figures-3d-gaps.md](figures-3d-gaps.md)); **your mark** that it is in `scripts/figure-marks.json`. It is about the figure, not necessarily that defect.

## Critical (8)

| Figure | ID | Theme | Defects | On record |
| --- | --- | --- | --- | --- |
| Nova | sh0051 | Marvel | The red and yellow Nova helmet is missing: the model is a bare yellow head | part gap |
| Catwoman (Lego Batman Movie) | sh0330 | DC Comics | Cat-eared cowl with goggles is missing: the model shows a bare printed head | part gap, your mark |
| Catwoman | sh0595 | DC Comics | Cat-eared cowl with goggles is missing: the model shows a bare printed head | part gap |
| General Vex (Secrets of the Forbidden Spinjitzu) | njo0523 | Ninjago | Ice-crystal helmet and arm crystals are missing; a plain helmet and a huge grey armour plate cover the torso | part gap |
| Wolf Mask Claw Warrior (Dragons Rising Season 2) | njo0851 | Ninjago | The wolf mask is missing: a plain hood and face show | part gap |
| Clone ARF Trooper (Rancor Battalion (Phase 1)) | sw0378 | Star Wars | ARF trooper helmet is replaced by a white hood showing a human face | part gap |
| Clone ARF Trooper Razor (91st Mobile Reconnaissance Corps) | sw0297 | Star Wars | ARF trooper helmet is replaced by a white hood showing a human face | part gap |
| Princess Leia (Boushh) | sw0407 | Star Wars | Boushh mask is replaced by a plain dome with a black band | part gap |

## High (30)

| Figure | ID | Theme | Defects | On record |
| --- | --- | --- | --- | --- |
| Falcon (Captain America: Civil War) | sh0261 | Marvel | Wings are missing | part gap, your mark |
| Green Goblin | sh0695 | Marvel | Pointed purple cap instead of the rounded helmet; ears are purple, not green | part gap |
| Iron Man (Mk 37 Hammerhead) | sh0213 | Marvel | The raised round porthole chest armour is missing; only the printed torso shows | part gap |
| Iron Man (Mk 5 - Silver Centurion) | sh0232 | Marvel | Shoulder armour is rounded plain grey pads instead of the pointed red-and-silver piece | part gap, your mark |
| Loki (Infinity Saga) | sh0860 | Marvel | Helmet horns are short stubs instead of the long curved horns | part gap |
| Patrick O'Hara / Web-Slinger (Across the Spider-Verse) | colspi12 | Marvel | The web-patterned poncho / shoulder cloth is missing | part gap |
| Ultron | sh1009 | Marvel | The head armour (side guards and collar pieces) is missing | part gap |
| Blue Beetle | sh0278 | DC Comics | The blue head armour (helmet crest and jaw guards) is missing | part gap |
| Captain Cold | sh0148 | DC Comics | Parka hood is a smooth white blob with no fur texture, far bigger than the face opening in the picture | part gap |
| Hawkman | sh0154 | DC Comics | Wings are missing | part gap, your mark |
| Chopov (Skulkin) (The Golden Weapons) | njo0005 | Ninjago | Chest armour with the red skull emblem is missing; shoulder spikes are a plain collar | part gap |
| Nuckal | njo0003 | Ninjago | Chest armour with the red emblem and the blue shoulder spikes are missing | part gap |
| Spectral Dragonian Scout (Dragons Rising Season 3) | njo0983 | Ninjago | Dragon head mask is replaced by a plain helmet with red horns | part gap |
| Wyplash | njo0028 | Ninjago | Skull head print is washed out and distorted; chest and shoulder armour with emblem is missing | part gap |
| Captain Panaka (Episode I) | sw0321 | Star Wars | Brown aviator cap instead of the red and gold officer cap | part gap |
| Captain Rex | sw0450 | Star Wars | Shoulder cloth and kama are flat blocks of colour with no print or detail | part gap |
| Clone ARC Trooper Hammer (Rancor Battalion (Phase 2)) | sw0377 | Star Wars | Shoulder cape and kama are flat blocks with no print or detail | part gap |
| Clone Scout Trooper (41st Elite Corps Scout Battalion) | sw0518 | Star Wars | Scout helmet with green visor is replaced by a plain helmet | part gap |
| Darth Maul | sw1333 | Star Wars | Face print is shifted to one side of the head | your mark |
| Qui-Gon Jinn | sw1334b | Star Wars | The cloth poncho is missing<br>Tunic is tan and legs brown, where the picture has off-white and dark grey *(Medium)* | part gap, your mark |
| R5-D8 / R5-D4 | sw0373 | Star Wars | Body print is smeared, with a black streak and missing panels | your mark |
| Aragorn (King Elessar) | lor163 | Lord of the Rings | The crown is missing | part gap |
| Buggy the Clown | op004 | One Piece | The blue pigtails are missing | part gap |
| Luffy (Young) | op003 | One Piece | Hair is a much larger curly mop that hides the eyes | part gap |
| Luffy (Straw Hat) | op016 | One Piece | Straw hat is a boxy orange hat with no red band | part gap |
| Makino | op002 | One Piece | Skirt is light grey instead of black | — |
| Swamp Creature | mof014 | Monster Fighters | The finned creature mask is missing: a bare printed head shows | part gap |
| Elf Bard | coldnd09 | Dungeons & Dragons | Elf ears and pink scarf are missing | part gap |
| Halfling Druid | coldnd05 | Dungeons & Dragons | Antlers and brown cape are missing | part gap |
| Tiefling Sorcerer | coldnd03 | Dungeons & Dragons | The orange horns are missing | part gap |

## Medium (70)

| Figure | ID | Theme | Defects | On record |
| --- | --- | --- | --- | --- |
| Gamora | sh0506 | Marvel | Torso is rust orange and legs blue-grey, where the picture has a black and dark brown outfit | — |
| Iron Man (Mark 1) | sh0565 | Marvel | Helmet is a later Iron Man faceplate mould; Mark 1 mouth slot and dark eye slits are lost | part gap |
| Iron Man (Mk 25 Thumper) | sh0823 | Marvel | Shoulder armour is light orange instead of yellow | part gap |
| Luke Cage / Power Man | sh0104 | Marvel | Torso and arms are orange instead of yellow, with a red-orange streak down one side of the torso | — |
| Magneto (Classic) | sh0031 | Marvel | Collar print is brown and dull instead of purple with silver studs, and sits too high | your mark |
| Magneto (X-Men '97) | sh0940 | Marvel | Torso and legs are bright pink instead of dark maroon | — |
| Mary Jane | sh0103 | Marvel | White fringes at the shoulders and a cream strip at the waist around the tank top | — |
| May 'Mayday' Parker (Across the Spider-Verse) | colspi11 | Marvel | Body is light aqua instead of dark teal | — |
| Moon Knight | colmar14 | Marvel | Crescent moon emblem on the hood is missing | part gap |
| Spider-Man 2099 - Miguel O'Hara (Across the Spider-Verse) | colspi05 | Marvel | Cape is plain red; the pixel-pattern print is missing | part gap, your mark |
| The Shocker | sh0404 | Marvel | Quilted pattern on the yellow arms is missing | — |
| The Thing | sh1161 | Marvel | Blue shorts are light aqua; the big rocky hands are a squarer block shape | — |
| Ultron Sentry (Officer) | sh0165 | Marvel | Black metallic body renders olive grey with light grey legs | part gap |
| Ultron Sentry | sh0166 | Marvel | Black metallic body renders olive grey with light grey legs | — |
| Vision | sh0303 | Marvel | Face print sits off centre on the head | your mark |
| Winter Soldier | sh0257 | Marvel | Metal arm is plain grey; its printed plates are missing | your mark |
| Wolverine | sh0017 | Marvel | Yellow suit renders pale orange (torso, arms, legs) | — |
| Batman (Fairy Batman) | coltlbm03 | DC Comics | Wings are pale pink instead of purple | — |
| Brainiac | sh0159 | DC Comics | Large white patch in the lower torso print | — |
| Captain Boomerang (Batman II) | sh0281 | DC Comics | Beanie print is blotchy and the white emblem is lost | your mark |
| Captain Boomerang (Lego Batman Movie) | sh0491 | DC Comics | Boots are olive green instead of black | — |
| Green Arrow (New 52) | sh0153 | DC Comics | Upper arms are flesh instead of white | — |
| Green Arrow (Classic) | sh0465 | DC Comics | The green feather on the hat is missing | your mark |
| Mr Freeze (Ice gun pack) | sh0621 | DC Comics | Red goggles and face print are barely visible through the dome | — |
| Reverse Flash | sh0471 | DC Comics | Yellow suit renders light orange | — |
| The Riddler | sh0593 | DC Comics | Purple question mark on the hat is missing | — |
| The Riddler | sh1081 | DC Comics | Suit is light bright green instead of green; the question mark on the hat is missing | — |
| Administration Agent | njo1020 | Ninjago | Legs are light grey instead of dark grey | — |
| Dr. Sanders Saunders (Krux Disguise) | njo1026 | Ninjago | Legs are light grey instead of dark grey | — |
| Dragonian Scout (Dragons Rising Season 3) | njo0926 | Ninjago | Shoulder and collar armour is a plain flat piece | part gap |
| Jay (The Golden Weapons) | njo0004 | Ninjago | Torso print background is light blue, clashing with the darker blue arms | your mark |
| Kai (Blacksmith, Dark Orange Apron) | njo1008 | Ninjago | Hair is brown without the red headband | part gap |
| Kai (ZX, Legacy, Hair) | njo1015 | Ninjago | Hair is brown without the red headband | part gap |
| Lloyd (Master Lloyd) | njo0853 | Ninjago | Green headband is missing | part gap |
| Lloyd (Dragons Rising Season 2) | njo0860 | Ninjago | Two large gold shoulder pads where the picture has a single small shoulder piece | part gap |
| Master of Earth (Benton) | njo1011 | Ninjago | Torso and legs are light grey instead of dark grey | — |
| Nya (The Golden Weapons) | njo0012 | Ninjago | Eyes and brows are hidden under the hair fringe | — |
| Ray (Legacy) | njo1009 | Ninjago | Arms are dark red instead of light grey | — |
| Zane (Honor Robe, White Mask) | njo0266 | Ninjago | Torso print is washed out and pale | — |
| Zane (Honor Robe, Gold Shoulder Armor) | njo0306 | Ninjago | Torso print is washed out and pale | — |
| Zane (Dragons Rising Season 2) | njo0859 | Ninjago | Two large gold shoulder pads where the picture has a single small shoulder piece | part gap |
| Ackbar Trooper (Rebuild the Galaxy) | sw1378 | Star Wars | Head is orange instead of dark red-brown; suit is white instead of light grey | — |
| Anakin Skywalker (Clone Wars) | sw0939 | Star Wars | Legs are brown instead of black | — |
| Commander Cody | sw1233 | Star Wars | Leg print is smeared and misaligned | part gap |
| Darth Maul | sw1415 | Star Wars | Torso renders grey instead of black | — |
| Emperor Palpatine (Yellow Eyes) | sw1263 | Star Wars | Face and hands are plain flesh instead of the sickly yellow-olive | — |
| Gungan Soldier (Episode I) | sw0302 | Star Wars | Head has no eye or skin prints | — |
| Han Solo (Hoth) | sw0709 | Star Wars | Parka hood is a smooth blob with no fur texture | part gap |
| Jar Jar Binks (Episode I) | sw0301 | Star Wars | Head has no eye or skin prints | — |
| Obi-Wan Kenobi (Clone Wars) | sw1424 | Star Wars | Arm printing is missing | your mark |
| Princess Leia | sw0337 | Star Wars | Face print is blotchy with photo shading | — |
| Princess Leia (Slave) | sw1389 | Star Wars | The long braid is missing | part gap, your mark |
| Qui-Gon Jinn | sw1404 | Star Wars | Tunic is tan and legs brown, where the picture has off-white and dark grey | part gap |
| Rey (Episode VII) | sw0677 | Star Wars | Torso renders pale blue-white instead of tan | part gap |
| Galadriel | lor103 | Lord of the Rings | The silver tiara is missing | part gap |
| Gandalf (The Grey) | lor001 | Lord of the Rings | Hat, cape and clothes are neutral grey instead of sand blue | — |
| King of Gondor Statue | lor157 | Lord of the Rings | The statue's crown is missing | part gap |
| Saruman the White | lor074 | Lord of the Rings | Beard is plain white instead of white with a grey centre | part gap |
| Uruk-hai Warrior | lor022 | Lord of the Rings | Armour plate is olive grey instead of silver and covers more of the torso | — |
| Chess King (Kingdoms) | cas511 | Medieval | Curled feather plume is a thin straight spike | — |
| Dragon Knight Scale Mail (Kingdoms) | cas493 | Medieval | Curled feather plume is a thin straight spike | — |
| Lion Knight (Kingdoms) | cas514 | Medieval | Curled feather plume is a thin straight spike | — |
| Elf Wizard | idea181 | Dungeons & Dragons | The elf ears are missing | part gap |
| Gith Warlock | coldnd02 | Dungeons & Dragons | The pointed ears are missing | part gap |
| Gnome Fighter | idea182 | Dungeons & Dragons | The single shoulder pauldron is missing | part gap |
| Emmet (Piece of Resistance) | tlm018 | Lego City | The red Piece of Resistance on the back is missing | — |
| Female Islander (Pirates: Islander) | pi066 | Lego City | The white feather plume in the hair is missing | part gap |
| King Kahuka (Pirates: Islander) | pi068 | Lego City | The white feather on the mask is missing | part gap |
| Pirate Captain (Pirates: III) | pi148 | Lego City | Curled red plume is a thin straight spike; the hook hand is an ordinary hand | — |
| Dalek (Doctor Who) | dim014b | Miscellaneous | Dalek is light tan instead of dark tan | — |

## Low (31)

| Figure | ID | Theme | Defects | On record |
| --- | --- | --- | --- | --- |
| Beetle | sh0053 | Marvel | Wings are rounded and plain instead of angular with a mesh texture | part gap |
| Mysterio | sh0709 | Marvel | Dome is clear pale aqua instead of satin blue | — |
| Spider-Gwen - Gwen Stacy (Across the Spider-Verse) | colspi04 | Marvel | Pink hair tips are missing | part gap |
| Storm | colmar23 | Marvel | Fluffy cloud-like cape is a flat white cape | part gap |
| Batman (Space Suit) | sh0146 | DC Comics | Suit is white instead of light grey | part gap |
| Batman (Armored Suit) | sh0217 | DC Comics | Pearl dark grey armour renders a flat olive grey | — |
| Batman Batsuit (Black with Yellow Belt with Medium Nougat Details, Cowl with White Eyes, Flexible Rubber Cape, Trans-Light Blue Head) | sh1115 | DC Comics | Mouth opening in the cowl shows a pale blue patch instead of dark | — |
| Hawkgirl (Classic) | sh0461 | DC Comics | Yellow of the top renders pale lime | part gap |
| Mr Freeze | sh0049 | DC Comics | Face is barely visible through the dome | — |
| Robin - Tim Drake (Batman 2) | sh0011 | DC Comics | Torso looks washed-out pink-red next to the bright red legs | — |
| Talia Al Ghul | sh0291 | DC Comics | Greyish washed patch on the lower torso print | — |
| Cole (The Lego Ninjago Movie) | njo0323 | Ninjago | Hair lacks the top knot and headband | part gap |
| Drix (Dragons Rising Season 3) | njo0924 | Ninjago | Shoulder armour is flatter and lighter grey | part gap |
| Frakjaw (Skulkin) (Day of the Departed) | njo0244 | Ninjago | Shoulder armour is a plain collar instead of the winged piece | — |
| Jay (DX) | njo0016 | Ninjago | Gold dragon on the legs renders lime green | — |
| Lord Garmadon (The Golden Weapons) | njo0013 | Ninjago | Helmet is light grey instead of dark | — |
| Boba Fett (The Book of Boba Fett) | sw1245 | Star Wars | Yellow shoulder markings on the arms are missing | — |
| Count Dooku | sw0472 | Star Wars | Cape is brown instead of dark red | — |
| Droideka (Destroyer Droid) | sw1340 | Star Wars | Back shell is brown instead of dark red | your mark |
| Jedi Bob (Bobarian Afol) | sw1379 | Star Wars | Legs and cape are medium brown instead of dark brown | — |
| Jek Porkins | sw0372 | Star Wars | Helmet decoration differs from the picture | — |
| Luke Skywalker (Cloud City) | sw0971 | Star Wars | Torso and legs are lighter tan than the picture | — |
| Mandalorian Super Commando (Printed Legs, Male) | sw1486 | Star Wars | Legs are olive grey instead of dark grey | — |
| Mandalorian Super Commando (Printed Legs, Female) | sw1487 | Star Wars | Legs are olive grey instead of dark grey | — |
| PK Droid | sw0591 | Star Wars | Droid is bright white instead of light grey | — |
| R2-D2 | sw0217 | Star Wars | Dome is mostly grey with less blue | — |
| Usopp | op015 | One Piece | Black braids under the cap are missing | part gap |
| Ann Lee | mof002 | Monster Fighters | The harpoon stuck through the hair is missing | part gap |
| Goatherd (Series 25) | col428 | Medieval | The goat that comes with the figure is not there | — |
| Emmet (The Lego Movie) | tlm096 | Lego City | The tool belt is missing | — |
| Spacewalking Astronaut (Series 26) | col436 | Lego City | Visor is pale yellow instead of metallic gold | part gap |

## Figures with no 3D model (38)

These show their picture instead, so there is nothing to compare. Reasons are in [figures-3d-gaps.md](figures-3d-gaps.md#no-model).

Mighty Thor - Jane Foster (sh0815), Ant-Man (sh0201), Beast (colmar22), Peter Parker / Werewolf Spider-Man (colspi13), Spider-Woman - Jessica Drew (sh0140), Mr. Fantastic (TP285), Invisible Woman (TP286), Human Torch (TP287), Red Hulk (sh0370), Ms. Marvel (sh0375), Groot (sh0743), Rocket Raccoon (sh0384), Thanos (sh0504), Ronan the Accuser (sh0126), MODOK (sh0101), Ghost Rider (sh0861), Sandman (sh0685), Green Lantern (tp302), Hawkgirl (tp301), Gorilla Grodd (sh0147), Black Manta (sh0526), Snike (njo0063), Bytar (njo0062), Chop'rai (njo0113), Plo Koon (sw1414), Ki-Adi-Mundi (sw0911), Commando Droid (sw0359), Mind Flayer (coldnd07), Aarakocra Ranger (coldnd06), Myconid (idea186), Alien (mm001), Alien Commander (mm010), Alien Beetlezoid (col446), Tractor Driver (4j006), Woody (toy003), Buzz Lightyear (toy004), Jessie (toy008), Max (cre003).
