# Delta for Figure Review List

## Purpose

Finding, filtering and moving between the 3D figures under review, on a page that exists only in local development.

## ADDED Requirements

### Requirement: Search figures
The page SHALL filter the list as the owner types, matching every word against name, label, BrickLink ID, theme, held items, and the numbers and names of the parts in the figure's notes.

#### Scenario: Search by ID
- **WHEN** the owner types `njo0492`
- **THEN** the list shows only that figure

#### Scenario: Search by what it holds
- **WHEN** the owner types "katana"
- **THEN** the list includes the figures that hold any katana

#### Scenario: Search by part
- **WHEN** the owner types `41879pb014`
- **THEN** the list shows every figure with a note about that part

#### Scenario: Nothing found
- **WHEN** no figure matches the search and filters
- **THEN** the page says so and offers to clear them
- **AND** the open figure stays open

### Requirement: Filter and sort figures
The page SHALL offer filters for all, to check, marked, not exact, weak print, empty hands and picture only, each with its count, and SHALL combine them with a theme and a sort order.

#### Scenario: Combine a filter with a theme
- **WHEN** the owner chooses "Not exact" and the theme Ninjago
- **THEN** the list shows only the Ninjago figures that lack or replace a part

#### Scenario: Worst prints first
- **WHEN** the owner sorts by print match
- **THEN** the figure with the lowest score comes first
- **AND** figures without a score come last

### Requirement: Tell figures apart
Each row SHALL show the figure's thumbnail, name, label and ID, the item it holds, and whether it is marked, not exact or checked.

#### Scenario: Several figures with one name
- **WHEN** the list shows the nine figures named Batman
- **THEN** each row has its own thumbnail and its own label or ID

### Requirement: Move through the list
The page SHALL open the previous or next figure of the list as filtered, by button and by arrow key, and SHALL keep the open row in view.

#### Scenario: Next figure by keyboard
- **WHEN** a filter is on and the owner presses the down arrow
- **THEN** the next figure that passes the filter opens
- **AND** its row is visible

#### Scenario: Typing is not navigation
- **WHEN** the owner is writing a note and presses a shortcut key
- **THEN** the key goes to the note and the open figure does not change

### Requirement: Keep the view in the address
The address SHALL hold the open figure, the search, the filter, the theme and the order, and the page SHALL follow it when it changes.

#### Scenario: Open a link
- **WHEN** the owner opens `#/figures-3d?id=sw1486`
- **THEN** that figure opens and its row is visible

#### Scenario: Follow a link while the page is open
- **WHEN** the address changes to another ID
- **THEN** that figure opens without a reload

#### Scenario: Unknown figure
- **WHEN** the address has an ID without an entry
- **THEN** the page names the ID and says it has no 3D entry

#### Scenario: Go back
- **WHEN** the owner clicks a second figure and then goes back
- **THEN** the first figure opens again
