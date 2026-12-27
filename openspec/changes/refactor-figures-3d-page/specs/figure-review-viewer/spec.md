# Delta for Figure Review Viewer

## Purpose

Seeing one 3D figure from any side, beside its picture, and trying how it stands and moves.

## ADDED Requirements

### Requirement: Figure and tools on one screen
On a window of at least 1280 × 720 the page SHALL keep the figure, its picture and the tools in use visible together, without scrolling the page.

#### Scenario: Mark a fault while looking at it
- **WHEN** the owner opens Fix on a 1440 × 900 window
- **THEN** the figure stays fully visible while marking it

#### Scenario: Narrow window
- **WHEN** the window is 390 px wide
- **THEN** the parts are stacked and nothing scrolls sideways

### Requirement: Look closely
The page SHALL let the owner turn and zoom the figure, choose fixed views, and open the real picture large.

#### Scenario: Zoom in on a print
- **WHEN** the owner zooms by wheel, button or key
- **THEN** the camera moves closer without scrolling the page

#### Scenario: Compare with the picture
- **WHEN** the owner chooses "Like picture"
- **THEN** the figure stands still and is seen straight on, as in its picture

#### Scenario: Other pages keep their wheel
- **WHEN** a visitor uses the wheel over a 3D figure in the collection
- **THEN** the page scrolls and the figure does not zoom

### Requirement: Fitting moves first
The page SHALL show the attacks, guard and cheer that fit what the figure holds beside it, and SHALL keep every other move, pose and idle available in Animate.

#### Scenario: The weapon changes
- **WHEN** the owner replaces a katana with a blaster
- **THEN** the moves beside the figure become those for a gun

#### Scenario: Steps of a move
- **WHEN** the owner opens Animate
- **THEN** the general poses are shown
- **AND** the poses that are only steps inside a move appear after choosing "Every pose"

### Requirement: Figures without a model
The page SHALL say why a figure keeps its picture or could not be loaded, and SHALL NOT offer moves or hands for it.

#### Scenario: Figure that keeps its picture
- **WHEN** the owner opens a figure marked `flat`
- **THEN** the page shows its picture and the reason
