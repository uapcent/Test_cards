# Delta for Creator Parts

## Purpose

The list of parts the creator offers, made from the finished 3D figures.

## ADDED Requirements

### Requirement: Offer the parts of ordinary minifigures
The list SHALL have the parts of every figure with a model, the usual joints, and a head, a torso and legs of its own. It SHALL leave out skeletons, droids made of a single piece and
figures built from bricks.

#### Scenario: Skeleton
- **WHEN** the list is made
- **THEN** no part of a figure with a skeleton's arms is in it

#### Scenario: Protocol droid
- **WHEN** the list is made
- **THEN** C-3PO's parts are in it, because he is built like any minifigure

### Requirement: Show each part once
Parts that are identical SHALL be one entry, found by the name of any figure that has it.

#### Scenario: Shared head
- **WHEN** two characters have the same head and the visitor searches for the second
- **THEN** the head is found

### Requirement: Follow the models
`npm run figures-3d` SHALL bring the list and the icons up to date after building, and draw only what changed.

#### Scenario: Build one figure
- **WHEN** the owner builds one figure again and only its torso changed
- **THEN** only that torso's icon is written again

#### Scenario: Nothing changed
- **WHEN** the list is made twice from the same models
- **THEN** the files are identical

#### Scenario: Figure taken down
- **WHEN** a figure's model is removed
- **THEN** the parts only it had, and their icons, are gone
