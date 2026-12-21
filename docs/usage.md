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
| `?scene=demo`, `?scene=small-town`, `?scene=island`, `?scene=harbor` | open an example scene |
| `?details=0` | start with auto details off |
| `?fresh` | ignore the scene saved in this browser and open the demo |
| `?t=18` | set the clock to 18:00 and keep it stopped |
| `?season=winter` | spring, summer, autumn, winter |
| `?weather=snow` | clear, cloudy, rain, snow, fog |
| `?lang=ko` | Korean UI (`?lang=en` for English) |

Your scene is saved in the browser after every change.

### As a desktop app (0.67)

To just use it, install the Windows app from the Releases page (0.95); the README says how. Its menu bar has
**Help**, with the version and the log folder (`main.log`, which holds what went wrong if the app stops). When the
engine view stops or stops answering, the app asks whether to open it again or wait.

`desktop/` is the engine in its own window (Electron). With Node.js 22.12 or newer: `cd desktop`, `npm install` once, then
`npm start` (on Windows, double-click `desktop/start-desktop-windows.bat`). `npm run dist` makes the Windows
installer and portable app in `desktop/dist/`, and publishes nothing. The app serves the engine's files at
`diorama://app/` (`desktop/lib.js` lists which: `index.html`, `app`, `engine`, `parts`, `packs`, `sets`, `scenes`, `vendor`,
`prompts`, `LICENSE`), so modules, fetch and the saved scene work as on a web server. The page runs sandboxed with no
Node.js, every request that is not one of those files is refused, and https links open in the computer's browser.
The page gets 4 GB of JavaScript memory. Share links made in the app start with `diorama://` and open only in the
app; to pass a scene on, copy its JSON. URL options are not used in the app.

## 2. The control panel

- **Clock:** play or pause, or drag the slider. The pill shows dawn, day, dusk or night.
- **Tools** sit under the clock, each with an icon. The chosen tool's settings show in the card right below them.
- **Season and weather** (a folding section): the chips and the weather strength slider.
- **Look:** drag to orbit, pinch or scroll to zoom. With a mouse the wheel zooms toward the pointer and right-drag
  slides the view along the ground; the view stays over the board. Keys **1** to **8** pick the tools in order while
  the scene has the focus.
- **Place:** pick a pack, then a part card (each has a small picture and its size in cells), rotate it with ↻, tap the ground.
  Type in **Find a part** to look through every pack at once by English or Korean name; Esc clears it. A bus or car goes onto the nearest road,
  a boat onto the water you tap, and a plane takes off over the spot you tap.
- **In a row:** in the Place tool, pick **In a row**, then tap where the row starts and where it ends. The part is
  placed again and again along the line (side by side, or with a **Gap** of 1 to 3 cells), with its settings and turn.
  A mouse shows the row in green and red before the second tap; taken spots, roads and the sea are skipped. Esc cancels
  a started row, and one undo takes the whole row away. Vehicles and people are placed one at a time.
- **Walls that join:** stone walls (Joseon village) and fences (today's town) join the ones next to them. Lay them in a
  row and they become one wall; lay a second row from one end and the wall turns the corner. Three or four meeting make
  a T or a cross. Taking one away, moving it or undoing changes its neighbors to match.
- **Gates:** put a **Wall gate** (Joseon village) in a run of stone walls, or a **Fence gate** (today's town) in a run of
  fences; the run meets it from both sides and it turns across the run by itself. Its doors open toward its front by
  day and shut at night; Edit can set them always open or always shut, and turning it opens them the other way.
  People walk through gates but not through walls.
- **Edit:** tap a part or a vehicle to select it (a yellow box shows around it). Its card shows each setting the part
  offers, such as floors, roof, color or height, as chips or a slider; a change shows at once. **Colors** (0.30) shows a
  round swatch for each color of the part, its biggest surfaces first (up to six). Tap one and pick a new color: that
  color changes everywhere on this part, on vehicles too. **Original colors** puts them all back. Lights, glass and snow
  are not offered, so night and winter look as before. **Turn 90°** turns a part
  around its middle (not a vehicle); if the turned part would not fit, nothing changes. **Move** lets you tap the ground
  where the part should go (with a mouse, the spot shows in green or red); it keeps its settings and turn, and a spot
  that is taken, on a road or in the sea is refused. Press it again to stop moving. **Copy** then lets each tap on the
  ground place one more of it, with the same settings and turn, until you press it again (**Stop pasting**), press Esc
  or press **Done**. Ctrl+C copies the picked thing and Ctrl+V starts pasting it (Cmd on a Mac). **Remove it** erases it and
  **Done** lets it go. Every change is saved with the scene and kept in the replay.
- **Undo and redo:** the two arrows in the header, or Ctrl+Z and Ctrl+Shift+Z (Ctrl+Y works too; Cmd on a Mac), step
  back and forward through placing, erasing, changing and moving parts and vehicles, and through changes to hills,
  roads, mountains, the sea and painted water, one at a time, up to 100 steps. When a land change took something away
  (a part under new water, a car whose road was cut), undoing it brings that back too. Opening another scene starts
  the history over. Season, weather and the clock are not part of it. Undo and redo are kept in the replay.
- **Erase:** removes one thing per tap: a part, a bus, car, boat, plane or person, or a road (one cell, or the stretch between two crossings).
  With a mouse, what would be erased shows in red.
- **Hill:** each tap raises (or lowers) the ground by 1. **Flatten** removes all hills.
- **Road:** tap a start point and an end point. Roads run along x or z, 1 to 3 cells wide.
- **Land:** set how many peaks (1-8), how high (0.5-12) and how far they spread (2-40), then every tap on the ground
  adds one more mountain with those numbers, up to 16. **Remove mountain** removes the one you tap;
  **Remove all mountains** clears them. The sea (none, one edge, or all around for an island) and its width apply at once.
- **Water:** each tap puts down water (1×1, 2×2 or 3×3 cells) for ponds and rivers; **Remove water** dries it up again.
  Cells under parts and roads stay dry.
  Parts, roads and buses that end up in the water are removed, and so are boats left with no water close by.
  The panel says how many.
- **Make ground:** a new empty ground of the size you type (4 to 2000 cells per side; over 200 can be slow on a phone, and over 400 is for a computer).
- **Person (Place):** pick skin, hair, hair style, top, bottom and hat, or **Random**. **Save this look** keeps up to
  12 looks in this browser; pick one from **Saved looks** to place it again. Tap open ground to place the person.
  People find their nearest house as home and go about their day by themselves.
- **School and children:** place a **School** and a **Child** (the child uses the same look choices). In the morning
  each child walks to the nearest school, stays in class, and comes out between 14:00 and 16:00.
- **Fishing:** place a **Fishing pier** at the water's edge so its front is over the water (if it faces the land, Place
  turns it toward the water for you). On dry days between 6:00 and 19:00 people walk out, sit on the crates and fish;
  when rain or snow starts they head home. Drying up the sea under a pier takes the pier away.
- **Things people carry:** a shopping bag or, now and then, flowers from the shop; a letter on the way to the post box;
  often a fish after a good spell at the pier. In rain and snow most people open an umbrella (not in fog). These only
  change what you see: people go about their day exactly as before.
- **Ground and examples** (a folding section): open the demo town, the small town, the island village, the harbor
  street, the seaside town (under **Today**), the Joseon village, the 1980s city, the medieval village or the near-future
  city (under **Other times**), make a new
  ground, and switch the grid and details.
- **Light mode** (in Ground and examples): for slow computers. It draws fewer pixels, uses smaller shadows that are
  redrawn every other picture, half the rain and snow, and draws every other frame. If the first seconds after a scene
  opens run slowly and you have never set it, the page turns it on once and says so; a computer with 4 GB of memory or
  less starts with it on. Untick it to turn it off, and the page keeps your choice.
- **Rails and trains** (0.31): in the Road tool pick **Rail**, then tap a start and an end point. Where rails cross a
  road, a level crossing with gates appears by itself. Place a train (Railway pack) on the rails; it runs by itself,
  stops beside a station and turns back at the end of the line. Cars wait at the crossing while the gates are down.
- **Double track, signals and bridges** (0.32): pick **Double rail** in the Road tool and drag along a straight rail
  (3 cells or more) to add a passing loop beside it. Signals at every junction turn red when a train is coming the
  other way, so two trains on one line wait for each other and pass on the loop. A rail can cross a river or pond of
  up to 8 cells on a bridge if both of its ends are on land.
- **Recent:** the first chip in the Place tool's packs shows the last eight parts you placed (kept in this browser).
- **Details:** switch the auto details (puddles, snow banks, piers, flower beds, washing lines) on or off. It only changes the look.
- **Scene file (JSON):** copy the current scene, or paste one and open it.
- **Part check results:** what the validator found for every part in use.

The lower sections fold, and the panel remembers which ones you left open. On a computer the arrow in the panel's
header folds all of them away; on a phone the panel starts folded and the handle opens it.

## 3. Scene files

A scene is one JSON object. Everything is optional; missing fields get defaults.

```json
{
  "engine": "0.8",
  "seed": 7,
  "ground": {
    "width": 28, "depth": 24,
    "terrain": {
      "seed": 3,
      "mountains": [{ "at": [9, 8], "peaks": 2, "height": 6, "spread": 5, "seed": 3 }],
      "sea": { "side": "east", "size": 4 },
      "water": [[3, 20], [4, 20]]
    },
    "heights": { "hills": [{ "at": [8.5, 17], "radius": 3, "height": 1.4 }] },
    "tiles": [{ "area": [25, 0, 3, 3], "type": "water" }],
    "roads": [{ "from": [4, 12], "to": [24, 12], "width": 2 }]
  },
  "systems": {
    "clock": { "start": "07:30", "speed": 120 },
    "season": { "current": "spring" },
    "weather": { "type": "clear", "intensity": 0.6 },
    "traffic": { "green": 8 }
  },
  "parts": [
    { "id": "house-1", "part": "house-basic@1", "at": [5, 9], "rotate": 0, "params": { "floors": 1, "roof": 0 } }
  ],
  "movers": [
    { "id": "bus-1", "part": "bus-basic@1", "at": [8, 4], "params": { "color": 0 } }
  ],
  "pins": { "house-basic@1": "<sha256 of part.js>", "bus-basic@1": "<sha256 of part.js>" }
}
```

| Field | Meaning |
|---|---|
| `engine` | scene format version. 0.2 to 0.9 all open. The page saves 0.9 (0.65): 0.8 with runs of like parts (below) |
| `seed` | fixes every random choice, so the same file always looks the same |
| `ground.width`, `ground.depth` | grid size in cells, 4-2000 (bigger is cut to 2000; 0.66, 400 before) |
| `ground.heights` | `"flat"` or `{ "hills": [{ "at": [x, z], "radius", "height" }] }`, up to 64 hills, height up to 12. The 2 outer cells stay flat |
| `ground.terrain` | mountains, sea and painted water (see below). Leave it out for flat land |
| `ground.tiles` | `{ "area": [x, z, width, depth], "type" }` with type grass, path, soil, water or sand. Later entries paint over earlier ones |
| `ground.roads` | `{ "from": [x, z], "to": [x, z], "width" }`, width 1-3, along x or z only. Coordinates are the center line; up to 64 roads |
| `ground.rails` | `{ "from": [x, z], "to": [x, z] }` (0.31), one cell wide, along x or z only, through cell centers; up to 48. Rails may cross a road at a right angle (a level crossing) but not run along one. From 0.32 a rail may cross up to 8 cells of water on a bridge if both ends are on land |
| `systems.clock` | `start` as "HH:MM"; `speed` is game seconds per real second (120, the default, means a day passes in 12 minutes; people, buses and calls keep up best at 60 to 120, and on a much faster clock they barely get going before night) |
| `systems.season.current` | spring, summer, autumn, winter |
| `systems.weather` | `type` (clear, cloudy, rain, snow, fog) and `intensity` 0-1 |
| `systems.traffic.green` | seconds of green per direction, 3-60 (yellow 2 s and all red 2 s are fixed) |
| `parts[]` | `id`, `part` (name@version), `at` (the cell of the lower-left corner), `rotate` (0, 90, 180, 270), `params`. `params.colors` (0.30) paints the part: `{ "#b5553c": "#2f6f8f" }` turns every shared palette color `#b5553c` on it into `#2f6f8f` (six-digit hex, at most 12 pairs) |
| `movers[]` | `id`, `part`, `at`, `params` (with optional `colors`, as for parts), optional `speed`. A bus or car snaps to the lane nearest `at`; a boat starts at `at` (or the water next to it); a plane starts over `at`; a person starts on the open ground nearest `at` and keeps `home` (a house id) |
| `custom` | `{ "my-name@1": "<part.js code>" }`, parts made in the page, up to 16 and 60,000 characters each, written on save. Code that came with a scene opened from a file or a link runs only after you choose **Run it** |
| `pins` | `{ "name@version": sha256 }`, written on save. A part whose file no longer matches its pin becomes a gray box (a mover is left out), so a changed part never silently changes your scene |

Cell (x, z) is the cell in column x and row z, counted from 0. A 2×2 part at `[5, 9]` covers cells 5-6 and 9-10.

Runs of like parts (format 0.9, 0.65). Parts placed one after another with the same `part`, `params` and `rotate` (a
row of trees, a street of houses) may be written once: `{ "part": "tree-basic@1", "params": { "height": 3 }, "run":
[x1, z1, x2, z2, ...], "ids": 3 }`. `ids` is a number when the ids count up from it as `<name>-3`, `<name>-4`, ... (the
way the editor names parts), or a list where a number n stands for `<name>-n` and text is the id itself. `params` and
`rotate` may be left out when empty or 0, here and on a single part. The page writes files, the autosave and share
links this way, each part or run on one line, so a big town's file is about a tenth of its 0.64 size;
`engine.serialize({ compact: true })` gives it, and `engine.serialize()` still gives one entry per part. A 0.9 file
needs engine 0.65 or later.

Roads cover whole cells. A width-2 road's center line sits on a cell edge (like 12), a width-3 road's
on a cell center (like 14.5). The engine snaps roads that do not line up and merges overlapping ones.

Parts cannot overlap each other or roads; a scene that has them leaves those parts out and says how many.

### Terrain

`ground.terrain` builds land from a few numbers. The same numbers always give the same land.

| Field | Meaning |
|---|---|
| `seed` | shapes the sea's shoreline |
| `mountains[]` | up to 16 mountains. Each has `at` (`[x, z]`, its center), `peaks`, `height`, `spread` and its own `seed` |
| `mountains[].peaks` | number of main peaks, 1-8. Each gets a few lower shoulders around it |
| `mountains[].height` | height of the tallest peak, 0.5-12 cells. Rock shows from 5.5, snow from 8.5 |
| `mountains[].spread` | how far the mountain spreads, 2-40 cells |
| `sea.side` | none, north (the z = 0 edge), south, east, west, or around (an island) |
| `sea.size` | how many cells of sea from the edge. The shore is wavy, with a sand beach and a seabed below the water |
| `water` | painted water cells `[x, z]`, up to 4000, for ponds and rivers. No beach around them |

The hills you raise by hand stay separate and sit on top. Parts, roads and hills cannot go in water
(`code: "onWater"`). A sea removes the parts and roads it covers, and buses that lose their road.

## 4. The example scenes

`scenes/small-town.scene.json` shows every feature in a 28×24 ground:

- a ring road with a main street and a cross street, all 2 cells wide;
- one signalized crossing in the middle, with four traffic lights on its corners;
- eight houses facing the main street, trees inside the blocks and around the ring, street lamps;
- a small hill under the trees in one block, and a pond in a corner;
- four buses of all four colors and six cars in assorted colors;
- a spring morning. Try `?scene=small-town&season=winter&t=19` for a snowy evening.

`scenes/island.scene.json` is a 40×32 island: three snowy peaks in the north-west, a sand beach all around,
a village of eleven houses on a road loop in the south-east, a pond, two buses, three boats on the sea and a plane. It uses only `ground.terrain` for the land.
Try `?scene=island&t=19` for the evening.

`scenes/harbor.scene.json` is a 36×28 harbor street: a main street along a southern sea, houses with chimneys on both sides,
two bus stops, a bench, a post box, a shop, twelve people, a bus, two trucks, two cars, two boats and a plane. With auto details on it gets piers,
flower beds and washing lines between the houses. Try `?scene=harbor&season=winter&t=18` for smoking chimneys and snow banks, or `?scene=harbor&t=9` to watch people head out.

`scenes/joseon-village.scene.json` is a 32×24 Joseon-era village on an autumn evening: two tiled-roof houses inside stone walls
with crock terraces, four thatched houses, pines on the hills and a stream with a water mill. Since 0.42 it also has a
pavilion, a treadle mill, straw stacks, and guardian posts and a bird pole at the way in. Try `?scene=joseon-village&season=winter&t=7`
for snow on the roofs and smoke from the chimneys.

`scenes/city-1980s.scene.json` is a 32×24 city street of the 1980s on a winter evening: red-brick row houses along a
main street and a cross street, two corner stores, a phone booth, utility poles with street lights, coal briquettes
behind the houses, old sedans, a bus, a truck and people. Try `?scene=city-1980s&t=6` to see the stores' shutters
down, or `?scene=city-1980s&season=summer&t=14` for a summer afternoon.

`scenes/medieval-village.scene.json` is a 36×28 medieval village on a spring morning: a stone wall with two castle
towers and a gap for the road, timber-framed houses around a well, four market stalls, benches, hay carts, a windmill by
the fields, a fenced garden with a gate, a pond with a cog ship under sail, and people going between their homes, the stalls and the
benches. Try `?scene=medieval-village&weather=rain` to see the windmill speed up, or `?scene=medieval-village&t=22` for
the lit windows and arrow slits at night.

`scenes/seaside-town.scene.json` is a 36×28 fishing town at 5:40 on a summer morning: a sea along the south edge, two
fish markets by the road, three piers, beach huts and houses, squid drying racks, pines, a lighthouse on the point, a
truck, squid boats and a sailboat out at sea, and people going between their homes, the markets and the piers. Try
`?scene=seaside-town&t=21` for the lighthouse beams and the boats' lamp strings, or `&weather=rain` to see the squid
taken in.

`scenes/future-city.scene.json` is a 36×28 near-future city on an autumn evening: two avenues crossing two streets,
glass towers of different heights, a school with a small park, drone pads, unstaffed shops, EV chargers, driverless
shuttles, cars, a bus and people. Try `?scene=future-city&t=21` for the lit towers and chargers, or
`?scene=future-city&t=12&weather=fog` to see the drones stay down.

Since 0.50 the scenes also have movers of their own time: a taxi and a helicopter in the small town, a sailing
boat on the Joseon stream, a three-wheeled truck and a city bus in the 1980s street, a cog ship on the medieval pond, a
car ferry and a seaplane at the seaside, an air taxi and a delivery pod in the near-future city, a container truck in
the railway town, and a biplane and a paddle steamer in the steam valley. Carts need a road, so the ox cart and the
horse cart wait for roads you draw in the Joseon and medieval villages.

Open any of them from the panel's example list, or copy one as a starting point for your own scene.

## 5. Add a part

1. Make the part, by hand or with an AI using [`prompts/part-request.md`](../prompts/part-request.md).
2. Save it as `parts/<name>@<version>/part.js` (for example `parts/bench@1/part.js`).
3. Check it: `node tools/check-part.mjs parts/bench@1/part.js`.
4. Put it in a scene: `{ "id": "bench-1", "part": "bench@1", "at": [10, 6], "rotate": 90 }`,
   or under `movers` if it is a mover. The page loads the part, checks it again and places it.

A part added this way shows in the Place tool once it is listed in a pack (below).

### Make a part in the page

Choose **Place**, then the **My parts** pack, then **+ Make a part with AI**.

1. Describe the part and pick a **Style** to match (the request then includes that pack's style notes).
2. **Copy AI request** copies the request; give it to any AI. If the page cannot reach the clipboard, the request
   goes into the code box to copy by hand.
3. Paste the answer into the code box. **Check** runs the same checks as `tools/check-part.mjs`; **Add to my parts** keeps it.

Such a part must be named `my-<name>` (`meta.name: 'my-pavilion'`, used as `my-pavilion@1`). It is kept in this
browser (up to 16) and saved inside every scene that uses it, under `custom`. To change one, add it as the next version.
**Delete this part** deletes it once no part of the scene uses it.

When a scene from a file or a link carries code you did not add, the page does not run it: those parts stay gray
boxes and a bar asks first. **Show the code** puts it in the code box, **Run it** runs it and keeps it in My parts, **Not now**
leaves the boxes. Run it only when you trust whoever gave you the scene. The checks catch mistakes and obvious misuse,
but they are not a sandbox.

The page runs such code from a `data:` address. A page served with a strict Content Security Policy may refuse it; the
Check result then says so.

### Packs

`packs/index.json` lists the packs in order, and each `packs/<name>/pack.json` looks like this:

```json
{
  "format": "diorama-pack", "version": 1, "name": "joseon",
  "title": { "en": "Joseon village", "ko": "조선 마을" },
  "about": { "en": "…", "ko": "…" },
  "style": "Joseon-era Korean village: …",
  "parts": [{ "ref": "hanok@1", "names": { "en": "Tiled house", "ko": "기와집" } }]
}
```

`style` is added to AI requests made for that pack. A part can be in more than one pack. Packs only list parts; the
parts themselves stay in `parts/`.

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
`addMountain(cell, { peaks, height, spread })`, `removeMountainAt(cell)`, `clearMountains()`, `setSea({ side, size })`,
`paintWater(cell, on, brush)`, `setTerrain(spec)` (null for flat land; each returns the counts it removed), `moversState()` (where every bus, car, boat and plane is), `serialize()`, `onChange(fn)`, `bus.on(signal, fn)`, `step(n)`, `replayLog()`, `replay(log, { toStep })`, `setLand({ hills, terrain, roads })` (the whole land at once), `copyOf(target)` and `paste(copy, cell)` (one more of a placed thing), `placeRow(ref, a, b, params, rotate, { gap })` and `rowPlan(ref, a, b, rotate, gap)` (rows), `describe(target).joins` (which sides of a wall or fence join), `undo()` and `redo()` (with `history.canUndo`, `history.canRedo`, `history.nextUndo`, `history.onChange(fn)`), `setDetails(on)`, `detailsState()` (how many of each detail and which show), `detailsPlan()` (where they go), `peopleCount`, `peopleState()` (where each person is, what they are doing and carrying, and `umbrella` when one is open; 0.27), `busState()` (each bus's riders and stop), `placesState()` (where people can go and how many use each place), `walkable(x, z)` (0 blocked, 1 open ground, 2 crosswalk, 6 road), `view()` and `setView({ pos, look, fov })` (the camera in cells), `nudgeCamera({ turn, tilt, zoom })` (turn and tilt in degrees, zoom in steps; 0.26) and `fitCamera()` (back to the whole view), `track(id)` (where a mover, person or part is), `beginCapture({ width, height })` and `replaySession(log)` (used by the video recorder), `setLight(on)` and `light` (light mode; also `createEngine(canvas, { light: true })`), `frameMs()` (median time of the last pictures in ms, 0 before there are 10) and `keepViewOnGround()` (pull the view back over the board; 0.29), `paintSlots(target)` (the colors of a placed thing that can be painted, biggest surfaces first), `describe(target).colors` and `edit(target, { params: { colors } })` (paint; `colors: null` takes it off; 0.30), `addRail(a, b)` and `removeRailAt(cell, mode)` (rails), `rails`, `railNetwork`, `crossingsState()` (each level crossing and whether its gates are down), `trainsState()` (each train's head, speed, cars and stops) and `stationStops` (0.31), `addDoubleRail(a, b)` (a passing loop beside a straight rail), `signalsState()` (each junction signal and whether it is green), `bridges` and `trackHeightAt(x, z)` (0.32), `placeSet(name, cell, rotate)`, `setPlan(name, cell, rotate)`, `loadSet(name)`, `showSetPreview(name, cell, rotate)` and `hideSetPreview()` (sets; `name` may also be a set object; codes `setNotEmpty`, `setOffGround`, `setHasMover`, `badSet`, `noSet`), `setProfile(on)` and `profile()` (time per section; `createEngine(canvas, { merge: false })` turns joining still pieces off; 0.33), `version` (the engine's version, such as `'0.41.0'`), `setIdle(on)`, `idle` and `redraw()` (resting when nothing moves; 0.41). Failed calls return `{ ok: false, code, reason }`; `code` is stable
and `reason` is English text.

## Replays

The engine runs on a fixed time step (60 steps per simulated second), whatever the screen's frame rate, and every
system draws from its own random stream made from the scene's `seed` (weather, each mover, the shared mover choices).
Every edit made through the engine is logged with the step it happened at. **Copy replay** in the panel copies the log;
paste it into the same box and press **Open pasted scene or replay** to rebuild the world edit by edit.

```js
const log = engine.replayLog();          // { format: 'diorama-replay', version: 1, base, steps, events }
await other.replay(log);                 // same world, same buses in the same places
await other.replay(log, { toStep: 600 }); // stop after 10 simulated seconds
engine.step(60);                         // run one simulated second right now (tests, video)
```

`replay` returns `{ ok, applied, failed, ignored, steps }`. Edits it does not know, or with a step that is not a whole number from 0 to 36000 (10 simulated minutes), are counted as `ignored`.
A log keeps at most 20000 edits; after that it says `full: true` and stops growing.

## Video and sharing

Open **Video and sharing** in the panel. Pick a ready-made script (tour around, follow a vehicle, day to night,
building timelapse) or write your own in the box, choose WebM or GIF and press **Record**. The page checks the
script first and says what it will make or what to fix. While it records, the engine runs the world itself, one frame
at a time at its fixed step, so a slow computer makes the same video as a fast one; afterwards the scene goes back
to how it was. **Add this view** puts the screen's camera into the script as a new shot. **Copy AI prompt** copies
`prompts/video-script.md` with this scene's size and the ids of its movers and people, for any AI to write a script.

```json
{ "format": "diorama-video", "version": 1, "size": "1280x720", "fps": 30, "duration": 12,
  "start": { "time": 17, "play": true, "speed": 1200 },
  "shots": [
    { "at": 0, "camera": { "type": "orbit", "radius": 35, "from": 20, "to": 90 } },
    { "at": 6, "blend": 1.5, "camera": { "type": "follow", "target": "bus-1", "distance": 6, "height": 2.5 } }
  ],
  "cues": [ { "at": 8, "weather": "rain" } ] }
```

Positions are in cells (x along the width, z along the depth, y height). Cameras: `orbit`, `top`, `fly`, `fixed` and
`follow` (a mover's or a person's id). `source: "replay"` makes a timelapse of the edits made since the scene was
opened. Sizes from 480x270 to 1920x1080, upright and square too; 12 to 60 frames a second; up to 120 seconds
(GIFs up to 30 seconds, at most 800 pixels wide and 15 frames a second). The full rules are in the prompt file.

WebM is made with the browser's own video encoder (VP9, or VP8). Browsers without it record in real time with
MediaRecorder instead. Video files and GIFs stay in the browser until you save them.

**Copy share link** packs the scene and where the camera stands into the part of the link after `#`, which never
reaches a server. Opening the link opens that scene from that view. Big scenes make long links, and some apps cut
them; the page says so when a link is over 8000 characters. A link only works where the page itself is hosted.

```js
import { checkScript } from './engine/video/script.js';
import { recordVideo } from './engine/video/recorder.js';
const { ok, script, problems } = checkScript(json, { w: 40, d: 30 });
const { blob, ext } = await recordVideo(engine, script, { format: 'webm', onProgress: (i, n) => {} });
```

## Big grounds

A ground can be up to 400 x 400 cells (200 x 200 before 0.28). Once a scene holds 32 copies of the same part with the same settings (a forest
of `tree-basic@1` at one height, say), the engine draws them together: it builds six look-alike variants and draws
every copy from them, so thousands of trees cost a few dozen draw calls. The scene file stays the same. Copies of one
variant sway and change with the seasons together. Since 0.37 copies that come out exactly the same (the same pieces,
places, colors and notes) are drawn together from two copies on, from the build of one of them, so the picture does
not change; walls and fences take part by the sides they join. A kind whose copies come out different (it uses its
random numbers) keeps the look-alikes from 32 copies. Since 0.38 such a kind with 32 copies or more opens from the
look-alikes and each copy takes its exact shape over the next pictures (at most 4 ms of each, or all at once at the
first `step()`), so big towns open as fast as in 0.36. `createEngine(canvas, { exact: false })` turns the exact
drawing off. `engine.drawStats()` shows what the next picture holds (`exact` counts the copies drawn together
exactly, `refining` the copies still waiting for their exact shape), and
`node tools/bench-size.mjs` times big test cities without a browser (CPU only: how smooth it runs on a phone depends on
the phone's graphics and has to be tried there). On a ground up to 120 cells across, the sun's shadows cover the whole
ground. On a bigger one they cover a square around what the camera looks at, which shrinks as the camera comes closer,
so shadows stay sharp up close; zoomed right out, the square covers the whole ground again (0.28).
Grounds over 200 cells across can be slow on a phone; a computer handles 400 x 400 with ten thousand trees.

Since 0.66 a ground can be up to 2000 x 2000 cells. On a ground bigger than 400 x 400 a person looks for a way only within a box around where they are and where they are going (48 cells of room), and a goal more than 640 cells away has no way, so people use what is near them. The ground is cut into zones of 256 x 256 cells (`engine/core/zones.js`): each zone's cars are stepped with the cars in it and the zones next to it, each person watches only the vehicles there, and cars, boats and people in squares the camera cannot see are not drawn (trains and planes always are). Such a ground holds 40 vehicles and 60 people per zone, up to 320 and 480 (`moverLimits(w, d)`); up to 400 x 400 it is 40 and 60. The camera's near plane follows how far it is from what it looks at. The big land example (`scenes/big-land.scene.json`, written by `node tools/big-land.mjs`) is 2000 x 2000 with four towns, and is for a computer. Grounds up to 400 x 400 work exactly as before.
Since 0.65, on a ground of more than 16 squares (more than 256 x 256 cells) a kind is drawn from look-alikes from 12
copies instead of 32, because a big land holds many kinds, a few dozen of each; smaller grounds, every example scene
among them, are drawn as before.

## Sets

A set (0.33) is a file, `sets/<name>/set.json`, listed in `sets/index.json`. It names parts that already exist and
lays them out in its own cells, so adding one never touches the engine:

```json
{ "format": "diorama-set", "version": 1, "name": "bus-corner",
  "title": { "en": "Bus corner", "ko": "버스 정류장 골목" }, "about": { "en": "...", "ko": "..." }, "era": "today",
  "size": [9, 6],
  "items": [ { "ref": "house-basic@2", "at": [0, 0] }, { "ref": "bus-stop@1", "at": [2, 3], "rotate": 0, "params": {} } ],
  "roads": [ { "from": [0, 5], "to": [9, 5], "width": 2 } ] }
```

`at` is the part's corner (after its own `rotate`), x to the right and z toward the front, from the set's corner. Up
to 24 x 24 cells, 64 parts and 8 straight roads; standing parts only, no vehicles or people. The whole set turns as
one. It goes down only on empty land (no parts, roads, rails or water under it), roads first, then the parts, and one
undo takes it all away. It is saved as ordinary parts and roads, so a scene needs no set file. Check a new set with
`node tools/check-set.mjs sets/<name>/set.json`: it tries all four turns, places it and undoes it.

The sets that come with the engine: `hanok-yard`, `bus-corner` (0.33), `market-square` (0.34), `alley-1980s`
(0.35: brick villas, a corner store, coal briquettes, utility poles, a phone booth, a bench and a postbox on a lane)
`future-block` (0.36: glass towers, an unstaffed kiosk, drone pads, EV chargers, lamps and benches on a wide road)
`farmstead` (0.37: two thatched houses, crock stands, a well, a pine, a tree and a hay cart behind a fence with a
gate), `fishing-quay` (0.38: a lighthouse, two fish markets, net racks, beach huts, benches and lamps) and
`station-square` (0.39: an old station, a bus stop, a market stall, a shop, a corner store, a phone booth, a postbox,
benches, a tree and lamps along a road) and `shop-street` (0.40: shops with awnings, corner stores, a villa, a market
stall and a bus stop on both sides of a road, with lamps, benches, a postbox and trees), and `village-entrance` (0.42: two pairs of guardian posts and two bird poles by the way in, a pavilion
between pines, a treadle mill under its shed and straw stacks), and `halt-corner` (0.43: a small halt platform beside a run of noise
barriers, a bike rack, a freight shed, containers, a bus stop, a bench, lamps and a tree by a road), and `steam-yard` (0.44: a signal box, two semaphores, a coal stage
with barrows, oil lamps, a goods shed, a water tower, a hay cart, a timber house, trees and a fence with a gate), and `apartment-corner` (0.45: two apartment blocks, a bathhouse, a
playground, a corner store with bottle crates and a motorbike, two tent bars, a briquette stack, a phone booth, trees,
utility poles and a postbox), and `green-corner` (0.46: a vertical farm, a glass tower, a pocket park, two wind
turbines, a parcel locker with a drone pad, e-scooter docks, two sweeping robots, an unstaffed shop, trees, a bench,
lamps, a bus stop and charging posts), and `town-corner` (0.47: a fire station, a convenience store with vending
machines and a recycling corner, a filling station, an outdoor gym, a shop, two houses, trees, benches, a postbox,
lamps, a bus stop and a fence with a gate), and `beach-front` (0.48: two raw fish restaurants, fishing gear piles, gulls
on their posts, two huts, lamps, benches, a pine, a lifeguard tower and five striped beach parasols), and `village-green` (0.49: a stone
chapel, a blacksmith's forge, a bread oven, beehives, a market stall, a well, benches, two vegetable gardens, a hay cart
and a tree).

## Where the time goes

`engine.setProfile(true)` starts timing the engine's own work and `engine.profile()` gives the time per section
(`clock`, `movers`, `movers.cars`, `partTicks`, `drawMovers`, `render` and so on). `node tools/profile.mjs` does the
same without a browser for every example scene and two big towns. In 0.33 that showed the CPU work is small and the
cost is the number of meshes drawn, so pieces that never move are now joined (see the part contract). Since 0.34
pieces that only move with their group (a sail, a wheel, a leg) are joined inside that group too, and since 0.36
pieces whose plain palette materials differ only in color are joined into one mesh with the colors in its corners.
Since 0.37 copies of a part that come out exactly the same are drawn together from two copies on, and since 0.38 big towns
open from look-alikes first and refine to exact shapes over the next pictures (the `refine` section of the profile).

Since 0.39 the engine leaves out of the picture what the camera cannot see: a part that would cover less than one and
a half pixels (three in light mode), and one outside the view whose shadow could not fall into it. Copies drawn
together that would cover less than 8 pixels (14 in light mode) are drawn from a rough copy of their shape. It is
worked out again when the camera moves and about every half second (the `trim` section of the profile). Parts keep
working while left out. `createEngine(canvas, { trim: false })` or `engine.setTrim(false)` turns it off,
`engine.trimView()` works it out at once, `engine.viewCost()` gives `{ calls, copies, triangles }` for the picture
from where the camera is, and `drawStats()` gives `hidden` and `far`. `node tools/view-cost.mjs [scene.json ...]
[--light]` prints those numbers with it off and on for every example scene and two big towns, from the whole ground,
half way in and close to a street.

Since 0.40 the sun's shadow pass is lighter too. Copies drawn rough throw no shadow, and neither do parts drawn alone
that small. Copies drawn together that would cover less than 32 pixels (48 in light mode) are drawn in full but throw
their shadow from the rough copy, which only the shadow camera sees (layer 1, so clicking finds the full copy). From the
whole ground a big town shows almost no shadows under its trees and houses; they come back as you zoom in.
`engine.viewCost()` also gives `shadow: { calls, copies, triangles }`, `drawStats()` gives `roughShadow`, and
`engine.trimView()` gives `midPx`.

Since 0.63 the top of the ground is drawn in squares of 64 x 64 cells, and squares outside the view are hidden each
time the view is trimmed. Road marks, round road ends, bridges and tunnels and the rail bed are cut into one mesh per
square too. A ground of more than 16 squares builds a square's shape only once the camera sees it and lets the oldest
unseen shapes go once more than 48 are built; a click on a square not built yet still lands, from the heights. A
ground up to 64 x 64 cells is one square, exactly as before. `engine.trimView()` gives `chunks: { size, across, down,
total, built, shown, lazy }`.

Since 0.64 far things are drawn simpler. A hilly square seen from far away is drawn from every 2nd, 4th or 8th corner
(where one cell covers 3 to 6, 1.5 to 3 or under 1.5 pixels; half as many counted in light mode), with thin walls along
its edges so no gap shows, unless its full shape has fewer triangles. Road lines and marks, sleepers and rails are
left out where one cell covers under two pixels. A part drawn on its own that would be under 8 pixels across is drawn
from a rough copy of each piece. `engine.trimView()` also gives `rough`, `fine` and `chunks.coarse`.

Since 0.41 the engine rests when nothing on the screen can change: no clock running, no movers, no rain or snow, no
camera move and no edit. It then draws no new picture; parts that move by themselves (trees in the wind, a windmill)
are drawn every second picture. Every call to the engine wakes it, so a page never sees an old picture after an edit.
`createEngine(canvas, { idle: false })` or `engine.setIdle(false)` draws every picture as before, `engine.redraw()`
asks for one more picture, and `engine.idle` gives `{ on, drawn, rested }`. The ground's top is also one light mesh
now: level cells at the same height are joined into larger pieces and the cell colors live in a small picture, so an
empty 400 x 400 ground draws about 4,800 triangles instead of 323,000. Laying or erasing a road repaints the ground
instead of building it again, and parts that are removed let go of the materials they made.

`node --expose-gc tools/soak.mjs [scene.json] [--minutes N] [--edit]` is the long-run check (0.34). It runs a scene
(railway town if none is named) for N minutes of running time (30 by default), turning the weather and seasons, and
with `--edit` also puts every set down, undoes, redoes and undoes it once a minute on a second, empty world. Every
five minutes it prints the memory in use and the meshes and geometries in the scene; at the end it says whether they
stayed level, measured from the fifth minute, after the first trains, weather and ground details have appeared. It
exits with 1 if memory grew by more than 15 percent, the scene meshes by more than 10 percent, or the set world did
not come back to the same meshes.

## What came in 0.70 to 0.81

A short tour of what changed for someone using the page. The full list is in `CHANGELOG.md`.

### Daily life (0.70 to 0.77)

- **Days and the Weekend:** the clock counts days from day 0, a Monday. Days 5 and 6 of each week are the weekend: no
  school, and clerks, teachers and mail carriers have the day off, while shopkeepers, cooks, police, doctors and the rest
  keep their hours. People off work sleep in and go out more.
- **A working day:** people go to work or school, step out for lunch on working days, often stop at a shop on the way home, and go home
  at night. In a scene with no houses they walk off the edge of the ground at night and come back in the morning.
- **People together:** family and friends wave when they pass, stop to talk when nobody is in a hurry, and sometimes go
  out together. People wait in a short line outside a full shop and sit on a bench near someone they know.
- **Walking routes:** people keep to the pavement, cross at crosswalks and wait for the light, walk over bridges on the
  footway and cross the railway at level crossings and stations.
- **Riding:** for a far trip people walk to a bus stop, station or pier, ride, and walk the rest of the way.
- **Weather and seasons:** in rain people without an umbrella hurry and plans change; snow and fog slow everyone; in
  winter people go home earlier.
- **Small events:** delivery trucks go round the shops, a house now and then catches fire and the fire engine comes,
  and someone taken ill is fetched by the ambulance. A scene with no fire engine has no fires, and one with no
  ambulance has nobody taken ill.
- **The clock:** the examples and new scenes pass a day in 12 minutes (clock speed 120).

### Sizes (0.78 and 0.79)

- **The size chart:** one cell is 2.5 m and a grown person about 1.7 m. `docs/size-chart.md` gives the range for each
  kind of thing, and `node tools/size-chart.mjs` measures every part against it.
- **`name@2`:** the 54 parts that were outside the chart have a second version, such as `bus-basic@2`, stretched to fit.
  Packs, sets and examples use `@2`. The `@1` versions stay as they were, so an old scene opens and drives exactly as
  before.

### Easier tools (0.80)

- **Your scene is kept:** opening an example, a file, a pasted scene or a new ground over your own changes asks first,
  and keeps your scene as the scene before. **Go back to the scene before** swaps them.
- **Files and names:** **Save to a file** and **Open a file** in the panel, and up to 8 scenes saved under names in the
  browser (**Save under this name**).
- **Roads in one go:** each road, rail or double rail starts where the last one ended. Tap the same point again, press
  Esc or **Stop joining** to end.
- **Painting by dragging:** water, hills and erasing paint while you drag; the whole drag is one undo step. In those
  tools the right button or two fingers turn the view.
- **Keys:** R turns, Delete or Backspace removes what the edit tool picked, Esc ends a line of roads or picking several.
- **Pick several:** in the edit tool, drag a box or tap parts (Shift adds). Move, copy and paste (Ctrl+C, Ctrl+V) or
  remove them together, each as one undo step. If one of them does not fit, none move.

### Mouse and touch (0.81)

- **Placing with two taps:** on a touch screen the first tap shows where the part, set, row, copy, move or road end
  would go, green if it fits and red if not. A second tap on the same spot does it; a tap somewhere else shows that
  spot instead. A mouse places at once.
- **On a phone** touching the scene folds the panel, so more of the scene shows.
- **Back to the whole view:** touch screens get a button for it on the scene, and a one-time hint of what one and two
  fingers do.
- **Bigger buttons:** on touch screens buttons and chips are at least 44 px.
- **On a computer** the clock, the tools and the tool's settings stay at the top of the panel, and the sections under
  them scroll.
- **Failure messages** stay longer and are drawn in red; the same message again shows "(×2)".
- **The mode strip:** while roads are joined, a row waits for its end, parts are picked, moved or pasted, or a touch
  waits for its second tap, a strip on the scene says so. Its **End** button stops it.

### On a phone, after a real try (0.83)

- **The handle** at the top of the panel says what a tap does: **Fold**, **Unfold** or **Open the controls**.
- **Lower** takes the panel all the way down to its handle row. While a part, road, hill, water, erasing, a move or a
  paste is being placed, touching the scene lowers it by itself, so the spot is not hidden.
- **The question** before an example replaces your scene shows above the panel, so its buttons can be reached.
- **The mode strip** is one short line on a phone; the full words are in its tooltip.

### Inside the buildings (0.85)

- **See inside**, beside the clock (or the I key), lifts the roofs of buildings that have rooms; press it again
  (**Roofs on**) to put them back. Only the picture changes; nothing is saved and replays are the same.
- The house, the shop, the school, the city hall, the fire station and the clinic have new versions with rooms
  (`house-basic@3`, `shop-basic@2`, `school@3`, `city-hall@3`, `fire-station@2`, `clinic@3`). The packs, sets and
  example scenes use them; scenes saved before keep the old versions, which have no rooms.
- People who went in show at their room spots: at home on the bed or at the table, children at desks with a teacher
  at the blackboard, clerks at the counter, the shopkeeper behind the till. More people than spots stay out of sight.
- A part made for the engine can have rooms too: see "Rooms and the inside view" in the part contract.

### Festivals, friends and the person card (0.87)

- A bandstand holds a festival on weekend evenings from 17:00 to 21:30 when it is dry: people gather round it and
  festival stalls and lights open. **Festival**, beside the clock, opens one now until 22:00 (it shows only where a
  bandstand stands).
- Strangers who pass each other three times become friends. On free evenings people now and then visit a friend at
  home, and on a person's birthday (one day in 28) friends come over and balloons go up over the house.
- In the **Look** tool, tap a person to see their card: name, home, work, friends, family, birthday, their day and
  what they are doing. **Follow** keeps them in view; turning the view yourself stops it.

### Happenings, bus lines and who goes where (0.88)

- With a **police car** in the scene a child now and then gets lost and is brought home; with a **tow truck**, a bus
  now and then breaks down and is towed to the gas station; a **moving truck** stops at house after house in the day.
- The **fuel truck** fills a plane waiting on the runway, soldiers **march** at 9:00 and 15:00 on weekdays, knights
  walk their **rounds**, a **gondola** takes riders, and the **mail carrier** starts at the post office.
- With three bus stops or more, buses run on **lines**; with several lines, people change at the hub.
- **Who goes where**, beside the clock, draws lines from homes to work (blue), school (green) and shops (orange), and
  the bus lines (purple). Open a person's card to see only their lines stand out.
- Things that happen show a short note at the top; tap it to go there.

### Lighter drawing (0.89)

- Parts that stand still are joined per area into fewer meshes, and small low parts and people cast no shadow, so the
  graphics card has less to draw. Nothing changes in how you place or edit parts.
- Turn on **Speed** beside **Light mode** to see pictures a second, draw calls, triangles and memory at the top right.
- On a screen that stays slow, shadows get smaller and then go, with a note when it happens.
- Examples open from one file with all their parts.

### Bigger examples (0.90)

- Five theme examples and the small town are now 64 x 48, with the old scene in one corner and new neighborhoods,
  bus stops and buses round it. The theme city is 128 x 96, and the new **Big city** example is 192 x 128.
- The theme city and the big city draw a lot. On a phone, turn on **Light mode** and **Speed** to see how it goes.

### Computer panel and camera (0.92)

- On a computer, Season and weather, Ground and examples, My scenes and Video show only with **Look**. With any other
  tool, the tool's box takes the whole panel, and Place's part cards fill it. Season and weather and Ground and
  examples start folded; open them and they stay open. On a screen 1200 px wide or more the panel is wider.
- The **wheel** zooms straight in and out toward the middle of the view. **Ctrl+wheel** (and a touchpad pinch) zooms
  toward the pointer. Near the nearest and farthest distance the zoom slows down and comes to rest.
- Turning stops soon after you let go, and a view slid past the edge of the board comes back gently.

To check these on your own phone and computer, see [`try-it.md`](try-it.md).

## 7. Tests

```
npm test
```

Needs Node 18 or newer and nothing else. It checks every part, the frozen parts, every example scene
(loaded without a browser, buses, cars and boats moved for three minutes), road erasing, terrain, smooth driving, boats and planes, the fixed time step, replays, manifests and pins, people, video (scripts, camera paths, cues, timelapses, the GIF and WebM writers and share links), big grounds with repeated parts drawn together, and packs and parts made in the page.
