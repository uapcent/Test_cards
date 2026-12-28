# Delta for Pack Contents

## Purpose

What comes out of a booster pack.

## ADDED Requirements

### Requirement: Six cards
An ordinary pack SHALL have six cards and no sticker.

#### Scenario: Open a pack
- **WHEN** the visitor opens a pack without changing the settings
- **THEN** it has six cards, worst to best, and can unlock six characters

### Requirement: One canister
Every pack SHALL have one canister, for the next group of the minikit being built. It SHALL come out before the cards, and the group SHALL be put on after the characters were unlocked.

#### Scenario: Ten packs
- **WHEN** the visitor opens ten packs of any theme without changing the minikit
- **THEN** a minikit that had no pieces is finished

#### Scenario: Large pack
- **WHEN** the pack has 100 cards
- **THEN** it has one canister

#### Scenario: Reveal all
- **WHEN** the visitor presses *Reveal all*
- **THEN** the unlock follows, and then the minikit show

#### Scenario: Look before it is shown
- **WHEN** the visitor opens the gallery with a pack half open
- **THEN** it still says the count from before that pack

#### Scenario: Everything is finished
- **WHEN** all minikits are finished, or the site has none
- **THEN** the pack has six cards and no canister, and ends with the unlock

### Requirement: Keep the old stickers
Stickers pulled before SHALL stay in the album, and the characters they unlocked SHALL stay unlocked.

#### Scenario: Album with stickers
- **WHEN** a visitor who has stickers opens the album
- **THEN** they are there, with their filter

#### Scenario: Album without stickers
- **WHEN** a visitor has none
- **THEN** there is no filter for them

### Requirement: Start over
*Start over* SHALL clear the minikits together with the cards, and say so before it does.

#### Scenario: Start over
- **WHEN** the visitor confirms it
- **THEN** the roster, the album and all minikits are empty
