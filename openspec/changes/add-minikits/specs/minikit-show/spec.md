# Delta for Minikit Show

## Purpose

Putting the groups of a minikit together, as at the end of a level in *LEGO Star Wars: The Complete Saga*.

## ADDED Requirements

### Requirement: Put on a group
The model SHALL come down turning with the groups it has. The new group SHALL appear beside its place, slide in and knock the model, and the count SHALL go up at that moment.
The times SHALL be those of the game, 1 second for the model to arrive and 0.9 seconds for each group.

#### Scenario: Seventh canister
- **WHEN** the show plays for a minikit that had six groups
- **THEN** the model arrives with six groups and "6/10"
- **AND** the seventh slides in from its side, and the count says "7/10" as it lands

#### Scenario: First canister
- **WHEN** the minikit had no groups
- **THEN** the first group appears alone and goes to its place

### Requirement: Finish a minikit
After the tenth group the model SHALL be held for a second and burst into its ten groups and studs, and the visitor SHALL get a gold brick for it.

#### Scenario: Tenth canister
- **WHEN** the tenth group lands
- **THEN** the finished model is seen whole, bursts, and a gold brick appears with its name

#### Scenario: Afterwards
- **WHEN** the visitor opens the gallery after that
- **THEN** the minikit stands there whole

### Requirement: Skip
A press or a key SHALL take the show to its end.

#### Scenario: Skip the last group
- **WHEN** the visitor presses while the tenth group slides in
- **THEN** the count says "10/10" and the gold brick is there

### Requirement: Less motion and no 3D
With reduced motion nothing SHALL turn, slide or burst. Without 3D the count SHALL be shown alone.

#### Scenario: Less motion
- **WHEN** a visitor who asked for less motion finds a canister
- **THEN** the model is shown still, with the new group in its place and the new count

#### Scenario: No 3D
- **WHEN** the browser cannot draw 3D
- **THEN** the canister and the new count are shown
