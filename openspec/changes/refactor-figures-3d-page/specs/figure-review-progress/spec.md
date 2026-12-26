# Delta for Figure Review Progress

## Purpose

Knowing which 3D figures were checked, what is wrong with the others, and building one again.

## ADDED Requirements

### Requirement: Record that a figure looks right
The owner SHALL be able to mark a figure as looking right, and the mark SHALL last until its model changes.

#### Scenario: Check and go on
- **WHEN** the owner chooses "Looks right, next"
- **THEN** the figure is saved as checked and the next one in the list opens

#### Scenario: The key on a checked figure
- **WHEN** the owner presses `C` on a figure that is checked already
- **THEN** the next one opens and the check stays

#### Scenario: The key held down
- **WHEN** the owner keeps `C` pressed
- **THEN** only the figure that was open is checked

#### Scenario: Carry on another day
- **WHEN** the owner returns and chooses "To check"
- **THEN** the list leaves out the figures checked before

#### Scenario: Model built again
- **WHEN** the model of a checked figure changes
- **THEN** the figure is to be checked again and its row says that it changed

#### Scenario: Wrong after all
- **WHEN** the owner marks a checked figure as wrong
- **THEN** it is no longer checked

### Requirement: Lead from a faulty part to its figures
For each part that is missing, replaced or without its print, the page SHALL say how many other figures have the same note and lead to them.

#### Scenario: Shared part
- **WHEN** the owner opens a figure with a note about `41879pb014`
- **THEN** the note says that five others have it
- **AND** choosing it lists all six

### Requirement: Build a figure again from the page
The page SHALL build the open figure again on request and show the new model without a reload.

#### Scenario: Successful build
- **WHEN** the owner has corrected `scripts/figures3d.yaml` and chooses to build the figure again
- **THEN** the page shows that it is working, and then the new model and its notes

#### Scenario: Failed build
- **WHEN** the build fails
- **THEN** the page shows the error and keeps the model it had

#### Scenario: Request from another site
- **WHEN** a page of another site sends the request
- **THEN** the dev server refuses it
