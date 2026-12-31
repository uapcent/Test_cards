# If the tactics game moved to an engine

31 December 2026. **Godot 4, with GDScript. But not now:** nothing the game needs is missing in the browser.

## What there is to move

| Part | Lines | In an engine |
| --- | --- | --- |
| The rules, `src/game/tactics/` | 1,800 | Translated nearly line by line: plain data and functions, with nothing drawn |
| How figures stand, walk and fight, `src/lib/three/` | 5,200 | **The expensive part.** The models have no animations: every move is worked out in code |
| The 3D board, `src/pages/arena/three/` | 1,400 | Written again, with the engine's own particles and light |
| Menus and pages, React and CSS | | Written again |
| Data, YAML | | Kept, turned into JSON |
| The models, `.glb`, 227 MB | | Kept, if the engine reads what they are packed with: `KHR_mesh_quantization` and `EXT_texture_webp` |

## Why Godot

| | For | Against |
| --- | --- | --- |
| **Godot 4** | Free, without an account or terms that change. Scenes and code are text, so they can be reviewed and tested as here. Reads glTF. Made for games of this size | JavaScript becomes GDScript. C# is no way out: [it cannot be exported to the web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) |
| Unity | The most examples, and good on consoles and phones | A licence, heavy projects, scenes that are hard to compare in git, slow to load on a web page |
| Unreal | The best picture | Far too large for bricks on an 8 by 8 board, and it no longer exports to the web |
| Babylon.js, PlayCanvas | The rules stay as they are | Hardly a move: what Three.js does now, done again |

## When it would be worth it

- It is to be a program for Windows, a phone or a console, and not a page. If a window of its own is enough, wrapping
  the page (Tauri, Electron) costs days and an engine costs months.
- The browser is too slow with everything on the board, once the pines and the studs in the houses are gone
  ([arena-3d-proposal.md](arena-3d-proposal.md)).
- It needs what an engine brings: a level editor, physics, animations made by hand.

## What keeps the door open

These are rules here already: `src/game/tactics/` knows nothing of React or Three.js, all chance comes from one seed, and what
happens is a list of events that the board plays. So the same seed and the same steps can be played in both, and have to give the same state.

**First to try:** ten figures and one board in Godot, in a day. It answers the two things not known: whether the models load as they
are, and how it runs in the browser.
