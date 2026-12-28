# What the 3D figures lack

<!-- Written by scripts/listFigureGaps.js. Do not edit it here: correct scripts/figures3d.yaml instead. -->

Of the 753 figures with a card, 516 have a complete 3D model, 198 have one with something missing or
replaced, and 39 have none and keep their picture. A figure can be in more than one list.

| | Figures | What would solve it |
| --- | --- | --- |
| [No model](#no-model) | 39 | A new LDraw part, or a part list |
| [A piece LDraw lacks](#a-piece-ldraw-lacks) | 27 | A new LDraw part |
| [A piece nobody has placed](#a-piece-nobody-has-placed) | 6 | Working out where it goes |
| [Another piece in its place](#another-piece-in-its-place) | 169 | A new LDraw part |
| [A piece without its print](#a-piece-without-its-print) | 13 | A usable photo, or a new LDraw part |
| [Marked by hand](#marked-by-hand) | 47 | Correcting it |

## When there is a solution

1. Look for the part at [library.ldraw.org](https://library.ldraw.org/parts/list), by its BrickLink number
   or by name. New parts appear every month. Do not take it from Stud.io; see
   [figures-3d.md](figures-3d.md#what-may-be-shown).
2. Name the LDraw file for it in `scripts/figures3d.yaml`, in place of the `skip`, `standIn` or `flat`
   that is there. The comments in that file explain every field.
3. Run `npm run figures-3d -- <figure ID>` with the figures from the list, and look at them on
   `#/figures-3d`. This page is written again by the same command.

## Marked by hand

Marked by hand in the details of a figure or on `#/figures-3d` (only under `npm run dev`), and kept in
`scripts/figure-marks.json`. Take the mark off there once it is right.

| Figure | BrickLink | Theme | Wrong | Should hold | Note |
| --- | --- | --- | --- | --- | --- |
| Falcon | sh0261 | Marvel | – |  | missing wings |
| Iron Man | sh0229 | Marvel | Part out of place |  | needs to repulsors attached to the back piece |
| Iron Man | sh0232 | Marvel | – |  | needs the custom pieces |
| Magneto | sh0031 | Marvel | Texture out of place |  | torso misaligned |
| Spider-Man 2099 - Miguel O'Hara | colspi05 | Marvel | – |  | needs custom cape |
| Star-Lord | sh0127 | Marvel | Wrong part |  | helmet |
| Vision | sh0303 | Marvel | Texture wrong |  | face texture misaligned |
| Winter Soldier | sh0257 | Marvel | Texture missing |  | missing custom left arm texture |
| Alfred Pennyworth | sh0313 | DC Comics | – |  | head should be lower |
| Aquaman | colsh03 | DC Comics | – |  | needs a custom left hand, better face texture, custo hair. |
| Batgirl | sh0305 | DC Comics | – |  | needs fix face and cusom cowl |
| Bruce Wayne | sh0308 | DC Comics | – |  | head should be lower |
| Captain Boomerang | sh0281 | DC Comics | – |  | grabbing boomerang wrong, can work like a batrang animations-wise |
| Catwoman | sh0330 | DC Comics | Texture out of place |  | face texture misaligned |
| Deathstroke | sh0194 | DC Comics | Texture out of place |  | torso misplaced and face is wrong color |
| Flash - Jay Garrick | colsh15 | DC Comics | – |  | needs custom hat |
| Green Arrow | sh0465 | DC Comics | – |  | feather is in wrong place |
| Hawkman | sh0154 | DC Comics | Wrong part |  | missed wings on back |
| Scarecrow | sh0391 | DC Comics | – |  | color of the hair |
| The Flash | sh0087 | DC Comics | Wrong part |  | helmet needs to be more accurate, with lightings to the side |
| Two Face | sh0007 | DC Comics | – |  | needs custom hair, and fix the color of the suit |
| Chen | njo0126 | Ninjago | – |  | generate custom helmet |
| Jay | njo0004 | Ninjago | – |  | Grab nunchaku with both hands? Would need better animations |
| Samukai (Skulkin) | njo0014 | Ninjago | – |  | needs custom torso |
| Zane | njo0922 | Ninjago | – |  | animate actually throwing knifes, batrangs or shurikens. Sharing animations? |
| Ahsoka Tano | sw1396 | Star Wars | – |  | fix hair color. |
| Captain Antilles | sw1328 | Star Wars | – |  | needs a custom helmet |
| Clone Trooper Pilot (Phase 1) | sw1425 | Star Wars | – |  | needs a custom helmet |
| Darth Maul | sw1333 | Star Wars | Texture out of place |  | crown has no texture, face needs to be fixed |
| Droideka | sw1340 | Star Wars | – |  | the "legs" are not attached to the body. It could use some custom animations, and the famous bubble shield. |
| Mandalorian Super Commando | sw1486 | Star Wars | – |  | face and torso colors |
| Obi-Wan Kenobi | sw1424 | Star Wars | – |  | arm printing |
| Princess Leia | sw1389 | Star Wars | – |  | fix neck clipping or remove back piece.
Add custom hair |
| Qui-Gon Jinn | sw1334b | Star Wars | – |  | generate a poncho |
| R5-D8 / R5-D4 | sw0373 | Star Wars | Texture wrong |  | body texture is really bad |
| Rebel Friend | sw1285 | Star Wars | – |  | needs custom helmet |
| Wicket | sw1435 | Star Wars | Texture out of place |  | texture is not on correct place |
| Mouth of Sauron | lor140 | Lord of the Rings | – |  | custom helmet |
| Wolfpack Beastmaster | col450 | Medieval | Wrong part |  | left arm has a 	
3846pb077.
Can cape feel like fabric instead of plastic? |
| Tasha the Witch | coldnd12 | Dungeons & Dragons | – |  | needs a custom hat |
| The Lady of Pain | coldnd10 | Dungeons & Dragons | – |  | needs a custom cape & helmet |
| Blacktron Mutant | col448 | Lego City | – |  | figure needs a special right arm that has two hands. Left hand should be black. Also, the breathing regulator |
| Jetpack Racer | col451 | Lego City | – |  | wrong helmet model |
| Monster Hunter | col476 | Lego City | – |  | needs custom hat+hair.
Custom "skirt" that finishes the trench coat |
| Robot T. rex | col473 | Lego City | – |  | missing tail. |
| Steampunk Inventor | col460 | Lego City | – |  | needs a custom brick built weapon. Ask for it.
Right arm and hand should be metal texture. |
| Vitruvius | tlm092 | Lego City | – |  | Cape needs a custom texture |

## No model

| Figure | BrickLink | Theme | Why |
| --- | --- | --- | --- |
| Ghost Rider | sh0861 | Marvel | LDraw lacks the burning skull |
| Human Torch | TP287 | Marvel | BrickLink has no part list of it |
| Invisible Woman | TP286 | Marvel | BrickLink has no part list of it |
| Mr. Fantastic | TP285 | Marvel | BrickLink has no part list of it |
| Ms. Marvel | sh0375 | Marvel | LDraw lacks the torso with the long arms |
| Peter Parker / Werewolf Spider-Man | colspi13 | Marvel | LDraw lacks the head |
| Rocket Raccoon | sh0384 | Marvel | LDraw lacks the head |
| Sandman | sh0685 | Marvel | LDraw lacks the swirling sand he stands on |
| Thanos | sh0504 | Marvel | LDraw lacks the body |
| Black Manta | sh0526 | DC Comics | LDraw lacks the head |
| Gorilla Grodd | sh0147 | DC Comics | LDraw lacks the body |
| Green Lantern | tp302 | DC Comics | BrickLink has no part list of it |
| Hawkgirl | tp301 | DC Comics | BrickLink has no part list of it |
| Bytar | njo0062 | Ninjago | LDraw lacks the head |
| Chen | njo0126 | Ninjago | LDraw lacks the head |
| Chop'rai | njo0113 | Ninjago | LDraw lacks the head |
| Snike | njo0063 | Ninjago | LDraw lacks the head |
| Commando Droid | sw0359 | Star Wars | LDraw lacks the head |
| Ki-Adi-Mundi | sw0911 | Star Wars | LDraw lacks the tall head |
| Plo Koon | sw1414 | Star Wars | LDraw lacks the head |
| Dobby | hp224 | Harry Potter | LDraw lacks the head |
| Dobby | hp534 | Harry Potter | LDraw lacks the head |
| Fleur Delacour | hp497 | Harry Potter | LDraw lacks the hat |
| Gabrielle Delacour | hp203 | Harry Potter | LDraw lacks the hat |
| Kreacher | hp341 | Harry Potter | LDraw lacks the head |
| Luna Lovegood | colhp27 | Harry Potter | LDraw lacks the lion hat |
| Pomona Sprout | hp270 | Harry Potter | LDraw lacks the hat |
| Quirinus Quirrell | hp146 | Harry Potter | LDraw lacks the turban |
| Aarakocra Ranger | coldnd06 | Dungeons & Dragons | LDraw lacks the head |
| Mind Flayer | coldnd07 | Dungeons & Dragons | LDraw lacks the head |
| Myconid | idea186 | Dungeons & Dragons | LDraw lacks the body |
| Alien | mm001 | Lego City | LDraw lacks the body |
| Alien Beetlezoid | col446 | Lego City | LDraw lacks the head |
| Alien Commander | mm010 | Lego City | LDraw lacks the body |
| Tractor Driver | 4j006 | Lego City | BrickLink has no part list of it |
| Buzz Lightyear | toy004 | Miscellaneous | LDraw lacks the head and the suit |
| Jessie | toy008 | Miscellaneous | LDraw lacks the head |
| Max | cre003 | Miscellaneous | BrickLink has no part list of it |
| Woody | toy003 | Miscellaneous | LDraw lacks the head |

## A piece LDraw lacks

These figures are shown without the piece.

| Figure | BrickLink | Theme | Missing | Parts |
| --- | --- | --- | --- | --- |
| Crossbones | sh0262 | Marvel | Light Bluish Gray Breathing Apparatus, Scuba Regulator | [24135](https://www.bricklink.com/v2/catalog/catalogitem.page?P=24135) |
| Falcon | sh0261 | Marvel | Light Bluish Gray Wings Mechanical Extended with Neck Bracket and 4 Back Studs with Dark… | [25266pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=25266pb01) |
| Patrick O'Hara / Web-Slinger | colspi12 | Marvel | Bright Light Blue Cape Cloth, Serape Pointed with Spider and Web on Sand Blue Background | [113920](https://www.bricklink.com/v2/catalog/catalogitem.page?P=113920) |
| Scarlet Witch | sh0897 | Marvel | Dark Red Skirt Cloth with 4 Holes, Tapered Pointed Bottom with Split | [104848](https://www.bricklink.com/v2/catalog/catalogitem.page?P=104848) |
| Ultron | sh1009 | Marvel | Flat Silver Armor Neck | [19305](https://www.bricklink.com/v2/catalog/catalogitem.page?P=19305) |
| Alfred Pennyworth | sh0313 | DC Comics | Dark Blue Tuxedo Tails Cloth | [26697](https://www.bricklink.com/v2/catalog/catalogitem.page?P=26697) |
| Blue Beetle | sh0278 | DC Comics | Blue Neck Collar Insect with Black Dot | [25886pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=25886pb01) |
| Catwoman | sh0330 | DC Comics | Dark Purple Headgear Mask Catwoman with Silver Goggles | [27326pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=27326pb01) |
| Catwoman | sh0595 | DC Comics | Black Headgear Mask Catwoman with Silver Goggles | [27326pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=27326pb01) |
| Poison Ivy | sh0327 | DC Comics | Green Skirt Cloth 9 Jagged Points | [33426](https://www.bricklink.com/v2/catalog/catalogitem.page?P=33426) |
| Cole | njo0816 | Ninjago | Black Armor Shoulder Pad and Wrap with Scabbard for 2 Katanas | [2188](https://www.bricklink.com/v2/catalog/catalogitem.page?P=2188) |
| Jay | njo0814 | Ninjago | Blue Armor Shoulder Pad and Wrap with Scabbard for 2 Katanas | [2188](https://www.bricklink.com/v2/catalog/catalogitem.page?P=2188) |
| Kai | njo0811 | Ninjago | Red Armor Shoulder Pad and Wrap with Scabbard for 2 Katanas | [2188](https://www.bricklink.com/v2/catalog/catalogitem.page?P=2188) |
| Lloyd | njo0813 | Ninjago | Bright Green Armor Shoulder Pad and Wrap with Scabbard for 2 Katanas | [2188](https://www.bricklink.com/v2/catalog/catalogitem.page?P=2188) |
| Nya | njo0321 | Ninjago | Dark Bluish Gray Skirt Cloth, Rounded Bottom with Armor Plates | [24721](https://www.bricklink.com/v2/catalog/catalogitem.page?P=24721) |
| Nya | njo0824 | Ninjago | Dark Azure Armor Shoulder Pad and Wrap with Scabbard for 2 Katanas | [2188](https://www.bricklink.com/v2/catalog/catalogitem.page?P=2188) |
| Samukai (Skulkin) | njo0014 | Ninjago | White Head, Modified Skull, Jaw Lower with Black Armor and Dark Red Cracks | [93539pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93539pb01) |
| Zane | njo0819 | Ninjago | White Armor Shoulder Pad and Wrap with Scabbard for 2 Katanas | [2188](https://www.bricklink.com/v2/catalog/catalogitem.page?P=2188) |
| Qui-Gon Jinn | sw1334b | Star Wars | Dark Tan Poncho Cloth with Rounded Edges, Symmetric | [106632](https://www.bricklink.com/v2/catalog/catalogitem.page?P=106632) |
| Swamp Creature | mof014 | Monster Fighters | Green Headgear Head Cover, Swamp Creature with Eye Holes, Fins and Spikes | [10227](https://www.bricklink.com/v2/catalog/catalogitem.page?P=10227) |
| Elf Bard | coldnd09 | Dungeons & Dragons | Magenta Scarf Short Wrapped | [34685](https://www.bricklink.com/v2/catalog/catalogitem.page?P=34685) |
| Gnome Fighter | idea182 | Dungeons & Dragons | Flat Silver Armor Large Round Shoulder Pad Right with Back Stud | [65435](https://www.bricklink.com/v2/catalog/catalogitem.page?P=65435) |
| Blacktron Mutant | col448 | Lego City | Black Breathing Apparatus, Scuba Regulator | [24135](https://www.bricklink.com/v2/catalog/catalogitem.page?P=24135) |
| Female Islander | pi066 | Lego City | White Plume Feathered Headdress | [6029b](https://www.bricklink.com/v2/catalog/catalogitem.page?P=6029b) |
| King Kahuka | pi068 | Lego City | White Plume Feathered Headdress | [6029b](https://www.bricklink.com/v2/catalog/catalogitem.page?P=6029b) |
| Monster Hunter | col476 | Lego City | Dark Orange Skirt Cloth with 4 Holes, Tapered with Split | [117772](https://www.bricklink.com/v2/catalog/catalogitem.page?P=117772) |
| Robot T. rex | col473 | Lego City | White Costume Tail Dinosaur with Black Armor Plate Scales | [79973pb03](https://www.bricklink.com/v2/catalog/catalogitem.page?P=79973pb03) |

## A piece nobody has placed

Mostly things on the back, made of small bricks. LDraw has most of these parts, but a part list
does not say where they go, so each one has to be placed by hand (`on`, `move` and `turn`).

| Figure | BrickLink | Theme | Missing | Parts |
| --- | --- | --- | --- | --- |
| Iron Man | sh0213 | Marvel | The small armour tiles have nothing to sit on | [4085d](https://www.bricklink.com/v2/catalog/catalogitem.page?P=4085d), [54200](https://www.bricklink.com/v2/catalog/catalogitem.page?P=54200), [98138pb035](https://www.bricklink.com/v2/catalog/catalogitem.page?P=98138pb035) |
| Iron Man | sh0232 | Marvel | The armour tile has nothing to sit on | [3070pb094](https://www.bricklink.com/v2/catalog/catalogitem.page?P=3070pb094), [3069pb0443](https://www.bricklink.com/v2/catalog/catalogitem.page?P=3069pb0443) |
| Batgirl | sh0305 | DC Comics | The ponytail has nothing to hang from | [28778](https://www.bricklink.com/v2/catalog/catalogitem.page?P=28778) |
| Flash - Jay Garrick | colsh15 | DC Comics | The lightning bolts behind the back | [27256](https://www.bricklink.com/v2/catalog/catalogitem.page?P=27256) |
| Clone ARC Trooper Hammer | sw0377 | Star Wars | The gear on his back | [4073](https://www.bricklink.com/v2/catalog/catalogitem.page?P=4073), [3070](https://www.bricklink.com/v2/catalog/catalogitem.page?P=3070), [2540](https://www.bricklink.com/v2/catalog/catalogitem.page?P=2540) |
| Ann Lee | mof002 | Monster Fighters | The harpoon on the back | [57467a](https://www.bricklink.com/v2/catalog/catalogitem.page?P=57467a) |

## Another piece in its place

LDraw lacks the shape, so a similar one stands in. Sorted by how many figures the real part would
put right.

| Part | What it should be | What is there now | Figures |
| --- | --- | --- | --- |
| [23983](https://www.bricklink.com/v2/catalog/catalogitem.page?P=23983) | Pearl Gold Armor Shoulder Pad with Grille / Fluted Profile and Scabbard for 2 Katanas | Other shoulder armour with two scabbards (`98132.dat`) | Cole njo0201, Cole njo0256, Jay njo0210, Jay njo0258, Kai njo0265, Kai njo0360, Lloyd njo0226, Nya njo0227, Nya njo0245, Zane njo0189 |
| [7554pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=7554pb01) | Black Headgear Ninjago Wrap Type 11 with Molded Large Pearl Gold 3 Point Emblem | Older ninja wrap (`98133p02.dat`) | Cole njo1004, Jay njo0998, Kai njo0997, Lloyd njo1005, Nya njo1056, Zane njo1003 |
| [41879pb014](https://www.bricklink.com/v2/catalog/catalogitem.page?P=41879pb014) | Dark Brown Legs Short with Molded Light Nougat Lower Legs / Boots  | Legs without the bare feet (`41879b.dat`) | Bilbo Saquet lor144, Frodo Saquet lor112, Merry Brandybuck lor124, Pippin Took lor123, Pippin Took lor159, Samwise Gamgee lor113 |
| [7875](https://www.bricklink.com/v2/catalog/catalogitem.page?P=7875) | Flat Silver Headgear Helmet Castle with Pointed Top, Cheek Protection and Wings | Other helmet with neck protection (`3844.dat`) | Soldier of Gondor lor155, Soldier of Gondor lor156, Soldier of Gondor lor161, Soldier of Gondor lor162 |
| [41162](https://www.bricklink.com/v2/catalog/catalogitem.page?P=41162) | Pearl Gold Armor Shoulder Pad with Debossed Shuriken Throwing Star and Scabbard for 1 Ka… | Other shoulder armour with two scabbards (`98132.dat`) | Lloyd njo0860, Zane njo0859, Mysterious Ronin col483 |
| [30410](https://www.bricklink.com/v2/catalog/catalogitem.page?P=30410) | Black Hair Pulled Back | Other hair pulled back (`92756.dat`) | Young Acronix njo1018, Qui-Gon Jinn sw1334b, Qui-Gon Jinn sw1404 |
| [100953pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=100953pb01) | Dark Brown Hair Long Wavy with Braid and Molded Hard Plastic Light Nougat Elf Ears | Other hair with elf ears (`13766.dat`) | Arwen lor121, Arwen lor164, Elrond lor128 |
| [68498pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=68498pb01) | White Hair Short, Swept Back with Molded Light Nougat Elf / Goblin / Orc Ears | Other hair with pointed ears (`93230.dat`) | Bogrod hp455, Griphook hp318, Griphook hp445 |
| [68520](https://www.bricklink.com/v2/catalog/catalogitem.page?P=68520) | Black Hair Female Long with Bangs and Front Pigtails - Flexible Rubber | Long hair with bangs instead of the pigtails (`17346.dat`) | Moaning Myrtle hp372, Moaning Myrtle hp618, Susan Bones hp406 |
| [23318](https://www.bricklink.com/v2/catalog/catalogitem.page?P=23318) | Chrome Blue Visor Large | Smaller visor (`2447b.dat`) | Doc lom016, Launch Command splc001, LOM Assistant lom014 |
| [80429](https://www.bricklink.com/v2/catalog/catalogitem.page?P=80429) | Pearl Dark Gray Headgear Helmet Space with Open Face and Large Top Hinge, with Straight… | Older Iron Man helmet (`10907.dat`) | Iron Man sh0823, War Machine sh0819 |
| [34316](https://www.bricklink.com/v2/catalog/catalogitem.page?P=34316) | Dark Tan Hair Long, Parted in Front | Other long hair (`36806.dat`) | Thor sh0734, Aquaman colsh03 |
| [18987](https://www.bricklink.com/v2/catalog/catalogitem.page?P=18987) | Flat Silver Headgear Mask Batman Cowl (Open Chin) | Other Batman cowl (`55704.dat`) | Batman sh0146, Batman sh0151 |
| [18936](https://www.bricklink.com/v2/catalog/catalogitem.page?P=18936) | Pearl Gold Headgear Helmet with Wings and Open Chin (Hawkman) | Other winged helmet (`24088.dat`) | Hawkgirl sh0461, Hawkman sh0154 |
| [93060pb03](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93060pb03) | White Torso Skeleton, Angular Rib Cage with Rivets, Cracks and White Loincloth | Older rib cage without the print (`60115.dat`) | Bonezai (Skulkin) njo0008, Wyplash njo0028 |
| [4910pb07](https://www.bricklink.com/v2/catalog/catalogitem.page?P=4910pb07) | Orange Headgear Ninjago Wrap Type 9 with Molded Black Wraps and Knot | Older ninja wrap (`19857.dat`) | Cole njo0863, Cole njo0900 |
| [5985](https://www.bricklink.com/v2/catalog/catalogitem.page?P=5985) | Pearl Dark Gray Armor Shoulder Pads Spiked with Dragon Lower Jaw and 2 Studs on Long Back | Other spiked shoulder armour (`12618.dat`) | Dragonian Scout njo0926, Spectral Dragonian Scout njo0983 |
| [93060pb05](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93060pb05) | White Torso Skeleton, Angular Rib Cage with Black Holes and Cracks and Red Loincloth wit… | Older rib cage without the print (`60115.dat`) | Frakjaw (Skulkin) njo0244, Krazi (Skulkin) njo0247 |
| [69560pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=69560pb01) | Dark Brown Hair Long and Spiky with Molded Red Bandana Headband | Other spiked hair (`98385.dat`) | Kai njo1008, Kai njo1015 |
| [93060pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93060pb01) | White Torso Skeleton, Angular Rib Cage with Rivets, Cracks and Blue Loincloth | Older rib cage without the print (`60115.dat`) | Krazi (Skulkin) njo0017, Nuckal njo0003 |
| [25379](https://www.bricklink.com/v2/catalog/catalogitem.page?P=25379) | White Hair Flat Top with Straight Even Sections | Older flat-top hair (`30608.dat`) | Zane njo0319, Zane njo0922 |
| [61182](https://www.bricklink.com/v2/catalog/catalogitem.page?P=61182) | White Headgear Helmet SW Rebel Scout Trooper | Skateboard helmet (`46303.dat`) | Captain Antilles sw1328, Rebel Friend sw1285 |
| [74664](https://www.bricklink.com/v2/catalog/catalogitem.page?P=74664) | Black Armor Kama Cloth | Hard kama instead of cloth (`61190c.dat`) | Captain Rex sw0450, Clone ARC Trooper Hammer sw0377 |
| [15491pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=15491pb02) | Light Nougat Hair Male Bald Top with Dark Bluish Gray Hair and Combed Back Hair Lines | Other bald top with shorter hair (`s/12893s02.dat`) | Argus Filch hp353, Argus Filch hp621 |
| [73213pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=73213pb02) | Black Hair Combo, Hair with Hat, Short with Molded Medium Nougat Floppy Witch Hat | Other witch hat with longer hair (`s/20606s02.dat`) | Aurora Sinistra hp310, Witch hp502 |
| [95226](https://www.bricklink.com/v2/catalog/catalogitem.page?P=95226) | Dark Orange Hair Swept Back with Short Ponytail | Other hair swept back (`21268.dat`) | Bill Weasley hp510, Yaxley hp357 |
| [37703](https://www.bricklink.com/v2/catalog/catalogitem.page?P=37703) | Light Bluish Gray Hair Female Long with Right Side Part (Extra Tolerance for Body Wear i… | Other long hair (`92083.dat`) | Grey Lady hp411, Luna Lovegood hp403 |
| [1706](https://www.bricklink.com/v2/catalog/catalogitem.page?P=1706) | Black Hair Combo, Hair and Witch Hat, Hole for Pin in Front | Other witch hat with longer hair (`20606p01.dat`) | Madam Malkin hp506, Madam Pince hp355 |
| [79786](https://www.bricklink.com/v2/catalog/catalogitem.page?P=79786) | Red Cape Flexible Rubber, Billowing with High Rounded Collar (Cloak of Levitation) | Cloth cape instead of the billowing one (`20551c01.dat`) | Dr Strange sh0802 |
| [18984pb04](https://www.bricklink.com/v2/catalog/catalogitem.page?P=18984pb04) | Dark Purple Headgear Hat, Elf Drooping with Molded Bright Green Pointed Ears | Other drooping hat with ears in one colour (`13787.dat`) | Green Goblin sh0695 |
| [15339](https://www.bricklink.com/v2/catalog/catalogitem.page?P=15339) | Sand Green Armor Breastplate with Shoulder Pads and Front Stud | Other shoulder pads (`8035.dat`) | Iron Man sh0213 |
| [11097pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=11097pb01) | Flat Silver Armor Shoulder Pads with Front Stud and 2 Back Studs with Dark Red | Other shoulder pads (`8035.dat`) | Iron Man sh0232 |
| [28631pb08](https://www.bricklink.com/v2/catalog/catalogitem.page?P=28631pb08) | Flat Silver Headgear Helmet Armor Plates and Ear Protectors with Silver Face, Dark Tan R… | Iron Man helmet without the plates (`10907.dat`) | Iron Man sh0565 |
| [80430pb03](https://www.bricklink.com/v2/catalog/catalogitem.page?P=80430pb03) | Pearl Dark Gray Visor Top Hinge Large with Dark Bluish Gray Face Shield, Bright Light Bl… | Older Iron Man visor (`10908.dat`) | Iron Man sh0823 |
| [10909](https://www.bricklink.com/v2/catalog/catalogitem.page?P=10909) | Pearl Gold Headgear Helmet with Large Curved Horns - Flexible Rubber | Other horned helmet (`24636.dat`) | Loki sh0860 |
| [3756pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=3756pb01) | White Headgear Wrap / Hood Thick Bandages, Pointed at Forehead with Light Bluish Gray Cr… | Other hood (`30381.dat`) | Moon Knight colmar14 |
| [11620pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=11620pb01) | Yellow Headgear Helmet with Eye Holes and Open Mouth with Red Star | Other mask (`49556.dat`) | Nova sh0051 |
| [7312](https://www.bricklink.com/v2/catalog/catalogitem.page?P=7312) | Black Hair Mid-Length Tousled, Wavy and Parted on Right | Other hair with a side part (`3884.dat`) | Pavitr Prabhakar / Spider-Man India colspi06 |
| [7317pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=7317pb01) | Tan Hair Female Mid-Length with Part over Left Shoulder with Molded Bright Pink Tips | Other wavy hair (`23187.dat`) | Spider-Gwen - Gwen Stacy colspi04 |
| [116330](https://www.bricklink.com/v2/catalog/catalogitem.page?P=116330) | Trans-Clear Cape Plastic, Stepped Edge with Yellow Lines on Red Pixelated Background | Plain cape (`50231c02.dat`) | Spider-Man 2099 - Miguel O'Hara colspi05 |
| [17012pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=17012pb01) | Pearl Dark Gray Headgear Helmet Space Wraparound with Medium Nougat Hair on Top, Breathi… | Other full helmet (`20950.dat`) | Star-Lord sh0127 |
| [104771](https://www.bricklink.com/v2/catalog/catalogitem.page?P=104771) | White Cape Cloth, Curved with Hand Holes, Round Around Neck Hole - Spongy Stretchable Fa… | Plain cape (`50231c01.dat`) | Storm colmar23 |
| [3758](https://www.bricklink.com/v2/catalog/catalogitem.page?P=3758) | White Hair Mohawk, Wide and Wavy | Other mohawk (`93563.dat`) | Storm colmar23 |
| [19303](https://www.bricklink.com/v2/catalog/catalogitem.page?P=19303) | Pearl Dark Gray Headgear Helmet Mask | Other mask (`49556.dat`) | Ultron Sentry sh0165 |
| [80430pb04](https://www.bricklink.com/v2/catalog/catalogitem.page?P=80430pb04) | Pearl Dark Gray Visor Top Hinge Large with Silver Face Shield, Red Eyes, Black Trim on C… | Older Iron Man visor (`10908.dat`) | War Machine sh0819 |
| [28777](https://www.bricklink.com/v2/catalog/catalogitem.page?P=28777) | Dark Purple Headgear Mask Batgirl with Attachment for Ponytail | Other cowl with ears (`10113.dat`) | Batgirl sh0305 |
| [11599](https://www.bricklink.com/v2/catalog/catalogitem.page?P=11599) | Trans-Medium Blue Wings Insect Lenticular with Neck Bracket | Other insect wings (`10183.dat`) | Blue Beetle sh0278 |
| [95678pb05](https://www.bricklink.com/v2/catalog/catalogitem.page?P=95678pb05) | White Headgear Hood Fur-lined, Short with Medium Blue Hood | Other fur-lined hood (`30287.dat`) | Captain Cold sh0148 |
| [27323pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=27323pb01) | Dark Bluish Gray Hair Short Combed Sideways Part Left Thick with Light Bluish Gray Temples | Other short hair (`99930.dat`) | Commissioner Gordon coltlbm07 |
| [65589pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=65589pb01) | Flat Silver Headgear Hat, Flat with Wide Brim and Pearl Gold Wings | Other wide-brimmed helmet (`30273.dat`) | Flash - Jay Garrick colsh15 |
| [28139pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=28139pb01) | Red Hair Female Long Wavy with Curled Bangs with White Rose and Green Leaves | Other long hair without the rose (`85974.dat`) | Poison Ivy sh0327 |
| [15554pb03](https://www.bricklink.com/v2/catalog/catalogitem.page?P=15554pb03) | Bright Light Orange Headgear Mask Reverse Flash with Red Wings | Other mask with wings drawn by us (`15554pb03.dat`) | Reverse Flash sh0471 |
| [5725](https://www.bricklink.com/v2/catalog/catalogitem.page?P=5725) | Red Cape Flexible Rubber, Billowing | Cloth cape instead of the billowing one (`50231c02.dat`) | Superman sh1055 |
| [27325](https://www.bricklink.com/v2/catalog/catalogitem.page?P=27325) | White Neck Collar Fur, Smooth | Other fur collar (`26066.dat`) | The Penguin sh0314 |
| [42988pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=42988pb01) | White Hair Half & Half with Black Printed Male Half | Other hair in one colour (`99930.dat`) | Two Face sh0007 |
| [93056pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93056pb01) | Black Armor Breastplate with Shoulder Spikes Dark Bluish Gray and Red Cracked Skull in C… | Other spiked shoulder armour (`12618.dat`) | Chopov (Skulkin) njo0005 |
| [93060pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93060pb02) | White Torso Skeleton, Angular Rib Cage with Rivets, Cracks and Dark Bluish Gray Loincloth | Older rib cage without the print (`60115.dat`) | Chopov (Skulkin) njo0005 |
| [25750pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=25750pb01) | Black Hair Mid-Length Tousled, Top Knot Bun with Molded Dark Brown Headband and Hair Tie | Other tousled hair without the top knot and the headband (`61183.dat`) | Cole njo0323 |
| [86124](https://www.bricklink.com/v2/catalog/catalogitem.page?P=86124) | Pearl Dark Gray Armor Shoulder with Crystal Shards, 2 Studs on Back | Other spiked shoulder armour (`12618.dat`) | Drix njo0924 |
| [41158pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=41158pb01) | Pearl Dark Gray Armor Breastplate with Shoulder Pads with Molded Trans-Light Blue Crystals | Other shoulder armour (`15437.dat`) | General Vex njo0523 |
| [41153pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=41153pb01) | Pearl Dark Gray Headgear Helmet Ninja (Ninjago Samurai) with Molded Trans-Light Blue Cry… | Samurai helmet without the crystals (`30175.dat`) | General Vex njo0523 |
| [75867](https://www.bricklink.com/v2/catalog/catalogitem.page?P=75867) | White Hair Female Long Straight with Bangs - Hard Plastic | Other long straight hair (`36806.dat`) | Harumi njo1023 |
| [4910pb06](https://www.bricklink.com/v2/catalog/catalogitem.page?P=4910pb06) | Dark Blue Headgear Ninjago Wrap Type 9 with Molded Blue Wraps and Knot | Older ninja wrap (`19857p03.dat`) | Jay njo0852 |
| [15705](https://www.bricklink.com/v2/catalog/catalogitem.page?P=15705) | Dark Brown Hair Spiked and Tousled | Other spiked hair (`98385.dat`) | Kai njo0117 |
| [25411](https://www.bricklink.com/v2/catalog/catalogitem.page?P=25411) | Dark Brown Hair Tousled and Spiked Up Very High | Other spiked hair (`98385.dat`) | Kai njo0360 |
| [40925pb05](https://www.bricklink.com/v2/catalog/catalogitem.page?P=40925pb05) | Red Headgear Ninjago Wrap Type 4 with Molded Dark Red Headband  | Older ninja wrap (`30177.dat`) | Kai njo0492 |
| [4910pb04](https://www.bricklink.com/v2/catalog/catalogitem.page?P=4910pb04) | Dark Red Headgear Ninjago Wrap Type 9 with Molded Red Wraps and Knot | Older ninja wrap in one colour (`19857.dat`) | Kai njo0858 |
| [69562pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=69562pb02) | Tan Hair Swept Back Tousled with Molded Bright Green Bandana Headband | The same hair without its headband (`61183.dat`) | Lloyd njo0853 |
| [4910pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=4910pb02) | Dark Green Headgear Ninjago Wrap Type 9 with Molded Bright Green Wraps and Knot | Older ninja wrap in one colour (`19857.dat`) | Lloyd njo0860 |
| [93056pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93056pb02) | Black Armor Breastplate with Shoulder Spikes Blue and Red Cracked Skull in Circle | Other spiked shoulder armour (`12618.dat`) | Nuckal njo0003 |
| [4910pb03](https://www.bricklink.com/v2/catalog/catalogitem.page?P=4910pb03) | Dark Azure Headgear Ninjago Wrap Type 9 with Molded Pearl Gold Wraps and Knot | Older ninja wrap in one colour (`19857.dat`) | Nya njo0865 |
| [5501](https://www.bricklink.com/v2/catalog/catalogitem.page?P=5501) | Pearl Gold Armor Shoulder Pad with Wing End and Scabbard for 2 Katanas | Other shoulder armour with two scabbards (`98132.dat`) | Nya njo1002 |
| [93068pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93068pb01) | White Head, Modified Skull, Jaw Upper with Red Eyes and Forehead Nails | Wyplash's skull (`93066.dat`) | Samukai (Skulkin) njo0014 |
| [93060pb04](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93060pb04) | White Torso Skeleton, Angular Rib Cage with Rivets, Cracks and Red Loincloth | Older rib cage without the print (`60115.dat`) | Samukai (Skulkin) njo0014 |
| [5983](https://www.bricklink.com/v2/catalog/catalogitem.page?P=5983) | Pearl Dark Gray Headgear Helmet Dragon Upper Jaw with Bar Holes | Samurai helmet instead of the dragon (`30175.dat`) | Spectral Dragonian Scout njo0983 |
| [4919pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=4919pb01) | Dark Blue Headgear Mask Wolf with Knot on Back with Molded Dark Azure Eyes, Teeth, and H… | Ninja wrap instead of the wolf mask (`24496.dat`) | Wolf Mask Claw Warrior njo0851 |
| [93057pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93057pb02) | Black Armor Breastplate with Shoulder Spikes White Up and Ninjago Cracked Red Skull | Other spiked shoulder armour (`12618.dat`) | Wyplash njo0028 |
| [4910pb05](https://www.bricklink.com/v2/catalog/catalogitem.page?P=4910pb05) | Medium Azure Headgear Ninjago Wrap Type 9 with Molded White Wraps and Knot | Older ninja wrap in one colour (`19857.dat`) | Zane njo0859 |
| [4364pb03](https://www.bricklink.com/v2/catalog/catalogitem.page?P=4364pb03) | White Headgear Headdress SW Togruta Montrals Medium with Dark Blue Stripes, Gold Crown a… | Older headdress without the crown (`92745.dat`) | Ahsoka Tano sw1396 |
| [92762pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=92762pb01) | Reddish Brown Headgear Hat, Neck Protector with Dark Red Top and Gold Bill | Cap instead of the captain's hat (`30171b.dat`) | Captain Panaka sw0321 |
| [48431pb03](https://www.bricklink.com/v2/catalog/catalogitem.page?P=48431pb03) | Blue Armor Pauldron Cloth with Black Neck, Convex Top, and 2 Thick Black Stripes | Hard shoulder piece instead of cloth (`61190b.dat`) | Captain Rex sw0450 |
| [15307pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=15307pb01) | Dark Brown Head, Modified SW Wookiee, Chewbacca with Medium Nougat Face Fur and Teeth | Older Wookiee head (`30483.dat`) | Chewbacca sw0532 |
| [74662](https://www.bricklink.com/v2/catalog/catalogitem.page?P=74662) | Dark Red Armor Pauldron Cloth, Double | Hard shoulder piece instead of cloth (`61190b.dat`) | Clone ARC Trooper Hammer sw0377 |
| [98099pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=98099pb01) | White Headgear Helmet SW ARC Clone Trooper with Dark Red and Dark Bluish Gray | Clone trooper helmet (`11217.dat`) | Clone ARC Trooper Hammer sw0377 |
| [92742pb03](https://www.bricklink.com/v2/catalog/catalogitem.page?P=92742pb03) | White Headgear Helmet SW ARF Trooper with Rancor Battalion | Scout trooper helmet (`30369.dat`) | Clone ARF Trooper sw0378 |
| [92742pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=92742pb01) | White Headgear Helmet SW ARF Trooper with Lightning Squadron | Scout trooper helmet (`30369.dat`) | Clone ARF Trooper Razor sw0297 |
| [15311pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=15311pb01) | Olive Green Headgear Helmet SW Elite Corps Trooper with Camouflage | Clone trooper helmet without its print (`11217.dat`) | Clone Scout Trooper sw0518 |
| [7501pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=7501pb01) | White Headgear Helmet SW Clone Pilot with Black Visor, Light Bluish Gray Stripes, Red Ga… | Older clone trooper helmet (`61189.dat`) | Clone Trooper Pilot (Phase 1) sw1425 |
| [2019pb06](https://www.bricklink.com/v2/catalog/catalogitem.page?P=2019pb06) | White Headgear Helmet SW Clone Trooper (Phase 2) with Holes with Black Visor and Orange… | The same helmet without holes (`11217.dat`) | Clone Trooper, 501st Legion, 332nd Company (Phase 2) sw1278 |
| [2019pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=2019pb01) | White Headgear Helmet SW Clone Trooper (Phase 2) with Holes with Black Visor and Dark Ta… | The same helmet without holes (`11217.dat`) | Commander Cody sw1233 |
| [95678pb04](https://www.bricklink.com/v2/catalog/catalogitem.page?P=95678pb04) | Tan Headgear Hood Fur-lined, Short with Dark Brown Hood, Light Bluish Gray Chin Strap  | Other fur-lined hood (`30287.dat`) | Han Solo sw0709 |
| [98118pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=98118pb01) | Medium Nougat Headgear Helmet SW Boushh | Plain helmet and visor (`2446.dat`) | Princess Leia sw0407 |
| [5753pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=5753pb01) | Dark Brown Hair Female Ponytail with Top Knot Bun and Long Thin Braid over Right Shoulde… | Other ponytail (`6093a.dat`) | Princess Leia sw1389 |
| [21777](https://www.bricklink.com/v2/catalog/catalogitem.page?P=21777) | Dark Brown Hair Female Ponytail with Tied Sections | Other ponytail (`6093a.dat`) | Rey sw0677 |
| [102719pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=102719pb02) | Reddish Brown Head, Modified SW Ewok with Molded Dark Orange Hood and Printed Dark Brown… | Older Ewok head (`64805.dat`) | Wicket sw1435 |
| [117243pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=117243pb01) | Dark Brown Hair Mid-Length, Wavy with Molded Flat Silver Crown | Other hair without the crown (`90396.dat`) | Aragorn lor163 |
| [13765pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=13765pb01) | Pearl Gold Hair Long Wavy and Braids with Silver Headband and Light Nougat Elf Ears | Other hair with elf ears (`13766.dat`) | Galadriel lor103 |
| [13768](https://www.bricklink.com/v2/catalog/catalogitem.page?P=13768) | White Hair Long Straight with Center Part and Beard | Other long hair and beard (`36806.dat`) | Gandalf lor063 |
| [117243](https://www.bricklink.com/v2/catalog/catalogitem.page?P=117243) | White Hair Mid-Length, Wavy with Crown | Other hair without the crown (`90396.dat`) | King of Gondor Statue lor157 |
| [5695pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=5695pb01) | Pearl Dark Gray Headgear Helmet Spiked, Long Spikes and Narrow Opening with Black Hood | Other helmet without spikes (`10051.dat`) | Mouth of Sauron lor140 |
| [13768pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=13768pb01) | White Hair Long Straight with Center Part and Beard with Light Bluish Gray and Dark Blui… | Other long hair and beard (`36806.dat`) | Saruman the White lor074 |
| [79687](https://www.bricklink.com/v2/catalog/catalogitem.page?P=79687) | Black Hair Male, Just on Top | Other flat hair (`30608.dat`) | Blaise Zabini hp410 |
| [7054](https://www.bricklink.com/v2/catalog/catalogitem.page?P=7054) | Dark Bluish Gray Hair Female Long Wavy with Parted Bangs Swept Back, Smooth Top with Pin… | Other long hair (`95225.dat`) | Grey Lady hp601 |
| [27323](https://www.bricklink.com/v2/catalog/catalogitem.page?P=27323) | Dark Bluish Gray Hair Combed Sideways with Short Sideburns | Other hair combed sideways (`99930.dat`) | Horace Slughorn hp230 |
| [73213pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=73213pb01) | Dark Tan Hair Combo, Hair with Hat, Short with Molded Black Floppy Witch Hat | Other witch hat with longer hair (`20606p01.dat`) | Minerva McGonagall hp274 |
| [36060](https://www.bricklink.com/v2/catalog/catalogitem.page?P=36060) | Dark Orange Hair Coiled and Short | Other coiled hair (`80911.dat`) | Percy Weasley hp375 |
| [38115pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=38115pb01) | Medium Nougat Hair Female, Bushy and Mid-Length with Molded Dark Orange Headband and Pri… | Other bushy hair without the headband (`20595.dat`) | Sybill Trelawney hp332 |
| [24076pb03](https://www.bricklink.com/v2/catalog/catalogitem.page?P=24076pb03) | Light Bluish Gray Headgear Head Cover, Costume Shark Head, Tail and Fin with Black Eyes… | Shark without its eyes and white teeth (`24076.dat`) | Viktor Krum hp414 |
| [112401pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=112401pb01) | Orange Hair Combo, Pirate Hat with Bandana with Molded Flexible Rubber Dark Azure Hair w… | Other pirate hat without the blue hair (`2528ap31.dat`) | Buggy the Clown op004 |
| [7369](https://www.bricklink.com/v2/catalog/catalogitem.page?P=7369) | Black Hair Short and Tousled with Bangs and Center Part | Other short curly hair (`80911.dat`) | Luffy op003 |
| [112400pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=112400pb02) | Bright Light Orange Hair Combo, Hat with Hair, Straw Hat with Molded Dark Red Band and B… | Other straw hat (`8107.dat`) | Luffy op016 |
| [7370](https://www.bricklink.com/v2/catalog/catalogitem.page?P=7370) | Orange Hair Female Mid-Length Wavy with Bangs | Other wavy hair with bangs (`1879.dat`) | Nami op005 |
| [7372](https://www.bricklink.com/v2/catalog/catalogitem.page?P=7372) | Bright Light Yellow Hair Mid-Length Tousled with Bangs and Parted on Right | Other tousled hair with a side part (`25409.dat`) | Sanji op014 |
| [112428pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=112428pb01) | Coral Hair Combo, Bandana with Molded Dark Brown Short Dreadlocks | Other bandana without the dreadlocks (`2543.dat`) | Usopp op015 |
| [95326](https://www.bricklink.com/v2/catalog/catalogitem.page?P=95326) | Dark Orange Hair Female Messy with Swept-up Ponytail, Side Bangs and Clip | Other hair with a ponytail (`25405.dat`) | Ann Lee mof002 |
| [5187](https://www.bricklink.com/v2/catalog/catalogitem.page?P=5187) | Black Headgear Helmet with Bat Wings, Rounded Top, Angled Wings | Other helmet with bat wings (`30105.dat`) | Vampire Knight col426 |
| [108310pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=108310pb01) | White Hair Short, Thick and Messy with Molded Medium Tan Elf Ears | The hair without the elf ears (`36762.dat`) | Elf Bard coldnd09 |
| [107096pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=107096pb01) | Dark Brown Hair Long Side Bangs, Bun with Molded Medium Brown Elf Ears | Other hair with pointed ears (`93230.dat`) | Elf Wizard idea181 |
| [107096pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=107096pb02) | Black Hair Long Side Bangs, Bun with Molded Yellow Elf Ears | Other hair with pointed ears (`93230.dat`) | Gith Warlock coldnd02 |
| [108311pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=108311pb01) | Dark Green Headgear Hood with Molded Tan Moose Antlers | Other hood without antlers (`30381.dat`) | Halfling Druid coldnd05 |
| [109641](https://www.bricklink.com/v2/catalog/catalogitem.page?P=109641) | Dark Red Cape Cloth, High Rounded Narrow Collar, Straight Sides - Traditional Starched F… | Other cape with a high collar (`20551c01.dat`) | Szass Tam coldnd11 |
| [104255pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=104255pb02) | Dark Orange Hair Combo, Hair with Hat, Long Hair with 2 Braids over Shoulders with Molde… | Other hair with braids and no hat (`13784.dat`) | Tasha the Witch coldnd12 |
| [109634](https://www.bricklink.com/v2/catalog/catalogitem.page?P=109634) | Reddish Orange Cape Cloth, 4 Scalloped Strips - Traditional Starched Fabric | Other cape with points (`56630c01.dat`) | The Lady of Pain coldnd10 |
| [5704pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=5704pb01) | Sand Green Headgear Mask with 2 Blades and 19 Spikes with Gold Face and Highlights, Dark… | Other helmet without spikes (`10051.dat`) | The Lady of Pain coldnd10 |
| [108309pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=108309pb01) | Black Hair with Side Bangs and Bun with Molded Dark Orange Horns | Other hair without horns (`62696.dat`) | Tiefling Sorcerer coldnd03 |
| [102509](https://www.bricklink.com/v2/catalog/catalogitem.page?P=102509) | Light Bluish Gray Cape Cloth, High Rounded Narrow Collar, Rounded Sides - Traditional St… | Other cape with a high collar (`20551c01.dat`) | Film Noir Detective col424 |
| [5468pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=5468pb01) | White Headgear Helmet Space with Closed Visor, Breathing Tubes and Antenna with Orange L… | Plain helmet and visor (`2446.dat`) | Ice Planet Explorer col444 |
| [89844pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=89844pb01) | White Headgear Helmet with Molded Trans-Red Visor and Printed Black Number 3 | Plain helmet and visor (`2446.dat`) | Jetpack Racer col451 |
| [79989pb05](https://www.bricklink.com/v2/catalog/catalogitem.page?P=79989pb05) | Dark Red Mini Doll, Hair Combo, Hair with Hat, Long Wavy Over Right Shoulder with Molded… | The hat without the hair (`3629.dat`) | Monster Hunter col476 |
| [116543pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=116543pb01) | Black Headgear Hood, Tied on Side, Molded Tan Hair Tuft | Other hood with hair and a knot drawn by us (`116543pb01.dat`) | Mysterious Ronin col483 |
| [5108](https://www.bricklink.com/v2/catalog/catalogitem.page?P=5108) | Trans-Purple Hair Curly, Bushy, Hole on Top | Other curly hair (`80911.dat`) | Orion col447 |
| [49663pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=49663pb01) | White Headgear Helmet Space, City Astronaut with Molded Black Neck Base | Older astronaut helmet (`87781.dat`) | Spacewalking Astronaut col436 |
| [15442](https://www.bricklink.com/v2/catalog/catalogitem.page?P=15442) | White Beard, Long with Knot | Other beard (`10052.dat`) | Vitruvius tlm021 |
| [16691pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=16691pb01) | White Hair Long with Nougat Headband | Other long hair without the headband (`36806.dat`) | Vitruvius tlm021 |
| [15494pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=15494pb01) | Medium Nougat Headgear Raccoon Skin Cap with Reddish Brown Tail Rings | Other fur hat (`36933.dat`) | Wiley Fusebot tlm014 |

## A piece without its print

| Part | What it should be | What is there now | Figures |
| --- | --- | --- | --- |
| [522pb006](https://www.bricklink.com/v2/catalog/catalogitem.page?P=522pb006) | White Cape Cloth, Standard - Starched Fabric - 4.0cm Height with Silver Iridescent Dots | LDraw has it without this print only | Galadriel lor103, Vitruvius tlm021, Vitruvius tlm092 |
| [64798pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=64798pb01) | Black Hair Swept Back with Widow's Peak with White Side Streaks | No usable photo of its print, so it is plain | Ra's Al Ghul sh0290 |
| [95674pb04](https://www.bricklink.com/v2/catalog/catalogitem.page?P=95674pb04) | Lime Headgear Hat, Bowler with Dark Purple Question Mark Large | No usable photo of its print, so it is plain | The Riddler sh0593 |
| [95674pb05](https://www.bricklink.com/v2/catalog/catalogitem.page?P=95674pb05) | Bright Green Headgear Hat, Bowler with Gold Question Mark | No usable photo of its print, so it is plain | The Riddler sh1081 |
| [970c00pb0710](https://www.bricklink.com/v2/catalog/catalogitem.page?P=970c00pb0710) | White Hips and Legs with Black Belt, Silver and Black Knee Pads and Toes | No usable photo of its print, so it is plain | Zane njo0319 |
| [92743pb02](https://www.bricklink.com/v2/catalog/catalogitem.page?P=92743pb02) | Tan Head, Modified SW Gungan Flat Eyes with Nougat Top and Dark Brown Mask | No usable photo of its print, so it is plain | Gungan Soldier sw0302 |
| [92743pb01](https://www.bricklink.com/v2/catalog/catalogitem.page?P=92743pb01) | Tan Head, Modified SW Gungan Flat Eyes with Nougat Top | No usable photo of its print, so it is plain | Jar Jar Binks sw0301 |
| [24076pb03](https://www.bricklink.com/v2/catalog/catalogitem.page?P=24076pb03) | Light Bluish Gray Headgear Head Cover, Costume Shark Head, Tail and Fin with Black Eyes… | LDraw has it without this print only | Viktor Krum hp414 |
| [522px1](https://www.bricklink.com/v2/catalog/catalogitem.page?P=522px1) | Black Cape Cloth, Standard - Starched Fabric - 4.0cm Height with Light Gray Stars and Co… | LDraw has it without this print only | Vincent Crabbe hp027 |
| [78643pb08](https://www.bricklink.com/v2/catalog/catalogitem.page?P=78643pb08) | Blue Armor Breastplate with Shoulder Pads and 2 Back Studs with Lines and Rivets, Orange… | No usable photo of its print, so it is plain | Ice Planet Explorer col444 |
| [93219pb06](https://www.bricklink.com/v2/catalog/catalogitem.page?P=93219pb06) | Black Headgear Cap - Short Curved Bill with Seams and Button on Top with Yellow Badge wi… | No usable photo of its print, so it is plain | Robo SWAT - Cap tlm100 |
