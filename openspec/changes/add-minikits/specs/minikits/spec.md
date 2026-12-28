# Delta for Minikits

## Purpose

Small models built from bricks, collected in ten pieces, and how far a visitor is with each.

## ADDED Requirements

### Requirement: Ten groups of pieces
Every minikit SHALL be made of exactly ten groups of pieces, whatever its size. One canister SHALL give one group.

#### Scenario: Small model
- **WHEN** a model has 35 bricks
- **THEN** it has ten groups of a few bricks each, and every brick is in one of them

#### Scenario: Nine groups
- **WHEN** the owner adds a file with groups 1 to 9
- **THEN** it is refused, and the message says that group 10 is missing

#### Scenario: Forgotten brick
- **WHEN** the owner adds a file with ten groups and a brick outside them
- **THEN** it is refused, and the message names the brick

#### Scenario: No groups named
- **WHEN** the owner adds a file without any numbered group
- **THEN** it is split into ten from the floor up
- **AND** the owner is told how many bricks each group has

#### Scenario: Too small
- **WHEN** a file has fewer than ten bricks
- **THEN** it is refused, and the message says why

### Requirement: Always in the same order
The groups SHALL be put on in the order of their numbers.

#### Scenario: Four canisters
- **WHEN** a visitor has four canisters of a minikit
- **THEN** it shows groups 1 to 4

### Requirement: Choose which one to build
A visitor SHALL choose the minikit whose pieces they find. Changing it SHALL keep the pieces of the others.

#### Scenario: Change halfway
- **WHEN** a visitor with 4 of 10 for one minikit chooses another and later comes back to it
- **THEN** it still has 4 of 10

#### Scenario: First visit
- **WHEN** a visitor never chose one
- **THEN** the first minikit is the one being built

#### Scenario: Finished
- **WHEN** the minikit being built gets its tenth group
- **THEN** another unfinished one is chosen, of the same theme if there is one

### Requirement: Remember the pieces
The pieces SHALL be saved in the browser as soon as they are found.

#### Scenario: Close the tab
- **WHEN** the visitor closes the tab before the canister of a pack was shown
- **THEN** the piece is there on the next visit

#### Scenario: Minikit taken away
- **WHEN** a minikit the visitor has pieces of is no longer on the site
- **THEN** it is not shown, and the others are as they were
