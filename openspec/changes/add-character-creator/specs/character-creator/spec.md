# Delta for Character Creator

## Purpose

Putting a figure together from parts of others, as a toy, and keeping and sharing it.

## ADDED Requirements

### Requirement: Put a figure together
The page SHALL offer seven slots: headgear, head, torso, on the torso, legs, right hand and left hand. Choosing a part SHALL show it on the 3D figure at once.
Headgear, on the torso and both hands MAY be empty.

#### Scenario: Change one part
- **WHEN** the visitor chooses Darth Vader's helmet for a figure with Kai's torso
- **THEN** the figure wears the helmet
- **AND** its other parts and its pose stay as they were

#### Scenario: Take something off
- **WHEN** the visitor chooses "Nothing" as headgear
- **THEN** the head is bare

#### Scenario: Short legs under a long cape
- **WHEN** the figure has short legs and a cape longer than them
- **THEN** its feet stand on the floor

#### Scenario: A part does not load
- **WHEN** the model with a chosen part cannot be fetched
- **THEN** the figure stays as it was and the page says which part failed

### Requirement: Find a part
Each slot SHALL show its parts as pictures with the name of their owner, and a search by name, ID or theme.

#### Scenario: Search a character
- **WHEN** the visitor opens the torsos and types "kai"
- **THEN** only the torsos that a Kai wears are shown

#### Scenario: Same name
- **WHEN** two parts belong to figures with the same name
- **THEN** their labels say which figure each is from

### Requirement: Block what does not fit
A slot that cannot be used with what is chosen SHALL be shown as blocked, with the reason.

#### Scenario: Weapon for both hands
- **WHEN** the figure holds a shield on the left and the visitor puts a bow in its right hand
- **THEN** the left hand is emptied and blocked, and says that the bow needs both hands

#### Scenario: Free the hand again
- **WHEN** the visitor changes the bow for a katana
- **THEN** the left hand can be filled again

#### Scenario: Head that wears nothing
- **WHEN** the visitor chooses Yoda's head
- **THEN** the headgear is taken off and blocked

### Requirement: Random
A button SHALL fill every slot that is not locked with a random part that fits.

#### Scenario: Keep the head
- **WHEN** the head is locked and the visitor presses Random
- **THEN** the head stays and the other parts change

#### Scenario: Always a valid figure
- **WHEN** Random gives it a weapon for both hands
- **THEN** the other hand is empty

#### Scenario: Locked hand
- **WHEN** the left hand is locked with a shield and the visitor presses Random
- **THEN** the shield stays and the right hand gets no weapon for both hands

### Requirement: Undo
The page SHALL undo the last changes one by one, a Random as one change.

#### Scenario: Undo a two-handed weapon
- **WHEN** a bow took a shield out of the other hand and the visitor presses Undo
- **THEN** the shield is back and the bow is gone

### Requirement: Play with it
The figure SHALL stand and move by what it holds, and the page SHALL offer its moves and the build animation.

#### Scenario: Empty hands
- **WHEN** the figure holds nothing
- **THEN** it stands in the manner of the owner of its head

#### Scenario: Less motion
- **WHEN** the visitor asked their system for less motion
- **THEN** the figure stands still

### Requirement: Keep and share
The visitor SHALL be able to name, save, open and delete characters, kept in their browser, and to copy a link that opens one.

#### Scenario: Come back
- **WHEN** the visitor saves a character and returns another day
- **THEN** it is among the saved ones

#### Scenario: Open a link
- **WHEN** somebody opens a copied link
- **THEN** they see the same character, and nothing they saved is changed

#### Scenario: Link with a wrong part
- **WHEN** a link names a part that does not exist
- **THEN** the rest of the character is shown and the page says that a part was not found

#### Scenario: Storage is blocked
- **WHEN** the browser does not keep anything
- **THEN** the page works, and says that the character was not saved

### Requirement: Stay a toy
Characters SHALL NOT appear in the collection, its counts, the sets, the packs, Versus or Battle.

#### Scenario: Look at the collection
- **WHEN** the visitor has saved characters
- **THEN** the collection and its progress are the same as without them
