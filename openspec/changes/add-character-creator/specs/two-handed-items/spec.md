# Delta for Two-handed Items

## Purpose

Which of the things a figure can hold need both hands.

## ADDED Requirements

### Requirement: Say which items need both hands
An item in `scripts/held-items.yaml` MAY say `hands: 2`. Without it, an item takes one hand.

#### Scenario: Bow
- **WHEN** the owner builds the items
- **THEN** `items/index.json` says that the bow needs both hands

#### Scenario: Wrong value
- **WHEN** an item says something other than `hands: 1` or `hands: 2`
- **THEN** nothing is built, and the message names the item

### Requirement: Leave the collection's figures alone
Only the creator SHALL apply the rule.

#### Scenario: 3D figures page
- **WHEN** the owner gives a figure a rifle and something in the other hand on `#/figures-3d`
- **THEN** it takes both, as today
