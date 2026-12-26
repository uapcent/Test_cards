# Delta for Held Item Picker

## Purpose

Choosing what a 3D figure has in each hand, by picture, and saving it to the project's data.

## ADDED Requirements

### Requirement: Recognise items by sight
The picker SHALL show every item as an icon drawn from its own 3D model, with its name.

#### Scenario: Items that share a name
- **WHEN** the picker shows the four items titled "Katana"
- **THEN** each has its own icon and a label that says what differs

#### Scenario: Missing icon
- **WHEN** an item has no icon yet
- **THEN** it shows a placeholder with its name and can still be chosen

### Requirement: Make the icons with the items
`npm run held-items` SHALL draw the icon of each item it builds, and drawing one again from the same model SHALL give an identical file.

#### Scenario: Build one item
- **WHEN** the owner runs `npm run held-items -- katana`
- **THEN** the model and the icon of the katana are written

#### Scenario: Remove an item
- **WHEN** an item is no longer in `scripts/held-items.yaml` and the items are built
- **THEN** its icon is removed

### Requirement: Reach an item quickly
The picker SHALL offer a search, one tab for each way an item is used, the items used recently, and the most used first.

#### Scenario: Browse one kind
- **WHEN** the owner chooses the gun tab
- **THEN** only items used as guns are shown, the most used first

#### Scenario: Repeat a recent choice
- **WHEN** the owner has just given a blaster to one figure and opens the next
- **THEN** the blaster is among the recent items

#### Scenario: Item not in the list
- **WHEN** a search finds no item
- **THEN** the owner can write down what the figure should hold, and it is saved with its marks

### Requirement: Change hands safely
Choosing an item SHALL put it in the hand and save it. The page SHALL offer to undo the last change, to empty a hand and to swap both.

#### Scenario: Undo
- **WHEN** the owner chooses an item and then Undo
- **THEN** the hand and `data/held-items.yaml` are as before

#### Scenario: Swap hands
- **WHEN** a figure holds a katana on the left and nothing on the right, and the owner swaps them
- **THEN** the katana is on the right and the left hand is empty

#### Scenario: Save refused
- **WHEN** the server refuses a change
- **THEN** the figure shows the last hands that were saved
- **AND** the page says why

#### Scenario: Figure with one hand
- **WHEN** a figure can hold something in one hand only
- **THEN** the picker offers that hand and no swap
