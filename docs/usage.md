# Using the Diorama Engine

[한국어](usage.ko.md)

## 1. Run it

The engine is plain static files. From the project folder:

```
python3 -m http.server 8765      # or: npm start
```

Open http://localhost:8765/. Opening `index.html` straight from disk (`file://`) does not work,
because browsers block module imports there.

URL options, which can be combined (`?scene=small-town&season=winter&t=19`):

| Option | Effect |
|---|---|
| `?scene=demo`, `?scene=small-town` | open an example scene |
| `?fresh` | ignore the scene saved in this browser and open the demo |
| `?t=18` | set the clock to 18:00 and keep it stopped |
| `?season=winter` | spring, summer, autumn, winter |
| `?weather=snow` | clear, cloudy, rain, snow, fog |
| `?lang=ko` | Korean UI (`?lang=en` for English) |

Your scene is saved in the browser after every change.

## 2. The control panel

- **Clock:** play or pause, or drag the slider. The pill shows dawn, day, dusk or night.
- **Season and weather** chips; the weather strength slider is further down.
- **Look:** drag to orbit, pinch or scroll to zoom.
- **Place:** pick a part, rotate it with ↻, tap the ground. A bus goes onto the nearest road.
- **Erase:** removes one thing per tap: a part, a bus, or a road (one cell, or the stretch between two crossings).
  With a mouse, what would be erased shows in red.
- **Hill:** each tap raises (or lowers) the ground by 1. **Flatten** removes all hills.
- **Road:** tap a start point and an end point. Roads run along x or z, 1 to 3 cells wide.
- **Make ground:** a new empty ground of the size you type (4 to 120 cells per side).
- **Examples:** open the demo town or the small town.
- **Scene file (JSON):** copy the current scene, or paste one and open it.
- **Part check results:** what the validator found for every part in use.

On a phone the panel folds; tap the handle to open it.

## 3. Scene files

A scene is one JSON object. Everything is optional; missing fields get defaults.

```json
{
  "engine": "0.4",
  "seed": 7,
  "ground": {
    "width": 28, "depth": 24,
    "heights": { "hills": [{ "at": [8.5, 17], "radius": 3, "height": 1.4 }] },
    "tiles": [{ "area": [25, 0, 3, 3], "type": "water" }],
    "roads": [{ "from": [4, 12], "to": [24, 12], "width": 2 }]
  },
  "systems": {
    "clock": { "start": "07:30", "speed": 1200 },
    "season": { "current": "spring" },
    "weather": { "type": "clear", "intensity": 0.6 },
    "traffic": { "green": 8 }
  },
  "parts": [
    { "id": "house-1", "part": "house-basic@1", "at": [5, 9], "rotate": 0, "params": { "floors": 1, "roof": 0 } }
  ],
  "movers": [
    { "id": "bus-1", "part": "bus-basic@1", "at": [8, 4], "params": { "color": 0 } }
  ]
}
```

| Field | Meaning |
|---|---|
| `engine` | scene format version. 0.2, 0.3 and 0.4 all open |
| `seed` | fixes every random choice, so the same file always looks the same |
| `ground.width`, `ground.depth` | grid size in cells, 4-120 |
| `ground.heights` | `"flat"` or `{ "hills": [{ "at": [x, z], "radius", "height" }] }`, up to 64 hills, height up to 12. The 2 outer cells stay flat |
| `ground.tiles` | `{ "area": [x, z, width, depth], "type" }` with type grass, path, soil or water. Later entries paint over earlier ones |
| `ground.roads` | `{ "from": [x, z], "to": [x, z], "width" }`, width 1-3, along x or z only. Coordinates are the center line; up to 64 roads |
| `systems.clock` | `start` as "HH:MM"; `speed` is game seconds per real second (1200 means a day passes in 72 seconds) |
| `systems.season.current` | spring, summer, autumn, winter |
| `systems.weather` | `type` (clear, cloudy, rain, snow, fog) and `intensity` 0-1 |
| `systems.traffic.green` | seconds of green per direction, 3-60 (yellow 2 s and all red 2 s are fixed) |
| `parts[]` | `id`, `part` (name@version), `at` (the cell of the lower-left corner), `rotate` (0, 90, 180, 270), `params` |
| `movers[]` | `id`, `part`, `at` (any point near a road; the mover snaps to the nearest lane), `params`, optional `speed` |

Cell (x, z) is the cell in column x and row z, counted from 0. A 2×2 part at `[5, 9]` covers cells 5-6 and 9-10.

Roads cover whole cells. A width-2 road's center line sits on a cell edge (like 12), a width-3 road's
on a cell center (like 14.5). The engine snaps roads that do not line up and merges overlapping ones.

Parts cannot overlap each other or roads; a scene that has them leaves those parts out and says how many.

## 4. The small-town example

`scenes/small-town.scene.json` shows every feature in a 28×24 ground:

- a ring road with a main street and a cross street, all 2 cells wide;
- one signalized crossing in the middle, with four traffic lights on its corners;
- eight houses facing the main street, trees inside the blocks and around the ring, street lamps;
- a small hill under the trees in one block, and a pond in a corner;
- four buses of all four colors;
- a spring morning. Try `?scene=small-town&season=winter&t=19` for a snowy evening.

Open it from the panel's example list, or copy it as a starting point for your own scene.

## 5. Add a part

1. Make the part, by hand or with an AI using [`prompts/part-request.md`](../prompts/part-request.md).
2. Save it as `parts/<name>@<version>/part.js` (for example `parts/bench@1/part.js`).
3. Check it: `node tools/check-part.mjs parts/bench@1/part.js`.
4. Put it in a scene: `{ "id": "bench-1", "part": "bench@1", "at": [10, 6], "rotate": 90 }`,
   or under `movers` if it is a mover. The page loads the part, checks it again and places it.

The panel's Place list only shows the built-in parts for now. Parts you add appear through scene files;
choosing them from the page is planned.

The full rules are in [`part-contract.md`](part-contract.md).

## 6. Use the engine in your own page

```js
import { createEngine } from './engine/core/engine.js';

const engine = createEngine(document.querySelector('canvas'));
await engine.loadScene(await (await fetch('scenes/small-town.scene.json')).json());
engine.setSeason('winter');
engine.setWeather('snow');
engine.clock.set(19);            // 19:00
engine.clock.play(true);
```

The page needs the same import map as `index.html` (`three` and `three/addons/` pointing at `vendor/`).
Other calls: `place(ref, cell, params, rotate)` with `cell = { gx, gz }`, `addRoad(a, b, width)`, `removeAt(screenX, screenY, mode)`, `shapeHill(cell, dir)`,
`serialize()`, `onChange(fn)`, `bus.on(signal, fn)`. Failed calls return `{ ok: false, code, reason }`; `code` is stable
and `reason` is English text.

## 7. Tests

```
npm test
```

Needs Node 18 or newer and nothing else. It checks every part, the frozen parts, both example scenes
(loaded without a browser, buses driven for three minutes) and road erasing.
