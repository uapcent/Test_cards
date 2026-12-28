# Delta for Minikit Gallery

## Purpose

A page to see all minikits by theme, and to see them being built.

## ADDED Requirements

### Requirement: See all minikits by theme
The page SHALL list every minikit under its theme, with a tab for each theme that has any. Each SHALL say if it is finished, how many pieces it has, or that none was found.

#### Scenario: One theme
- **WHEN** the visitor chooses Star Wars
- **THEN** only the Star Wars minikits are on the stands and in the list

#### Scenario: Theme without minikits
- **WHEN** a theme has no minikit
- **THEN** it has no tab

#### Scenario: Not found yet
- **WHEN** the visitor has no piece of a minikit
- **THEN** its stand is empty, and its tile has a "?" and does not show what it looks like

### Requirement: The row of stands
The chosen minikit SHALL float over the stand in the middle, with its neighbours at its sides, each with the groups found so far.

#### Scenario: Next one
- **WHEN** the visitor presses the right arrow key
- **THEN** the row moves by one and the next minikit is in the middle, with its name or its count

#### Scenario: Two minikits
- **WHEN** a theme has two minikits
- **THEN** each is on the row once

#### Scenario: Phone
- **WHEN** the page is 390 px wide
- **THEN** the chosen minikit is whole in the middle and the arrows can be pressed with a thumb

### Requirement: Watch it being built
A button SHALL play the build of the chosen minikit from its first group to the last one found.

#### Scenario: Finished minikit
- **WHEN** the visitor presses it on a finished minikit
- **THEN** all ten groups are put on one after another, and it bursts at the end
- **AND** it stands there whole again after

#### Scenario: Unfinished minikit
- **WHEN** the minikit has 4 of 10
- **THEN** four groups are put on, and it does not burst

#### Scenario: Nothing to watch
- **WHEN** the minikit has no pieces
- **THEN** the button cannot be pressed

#### Scenario: Pieces stay
- **WHEN** a build was watched
- **THEN** the number of pieces is the same as before

### Requirement: Take it apart
While a button is held, a finished minikit SHALL come apart group by group to the first, and go together again when it is let go.

#### Scenario: Let go halfway
- **WHEN** the visitor lets go when five groups are left
- **THEN** it goes together again from there

#### Scenario: Keyboard
- **WHEN** the visitor holds Space on that button
- **THEN** the same happens as with the pointer

### Requirement: Whose it is
The page SHALL name the characters a minikit belongs to, and lead to them.

#### Scenario: DeLorean
- **WHEN** the DeLorean is chosen
- **THEN** Marty McFly and Doc Brown are named, each with a link to their figure
