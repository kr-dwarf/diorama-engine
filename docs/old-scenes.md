# What the engine keeps for old scenes

[한국어](old-scenes.ko.md)

People keep scenes in their browser, in files and in share links, made with every version since 0.2. These are the
things the engine keeps so that those scenes still open and still run the way they did (0.95). They look like old
code, but taking one out breaks someone's saved scene. `test/core/old-scenes.test.mjs` checks the ones a test can
check.

## Scene files

- **Every format from 0.2 to 0.9 opens.** `normalizeScene` in `engine/core/scene.js` gives a missing field its default:
  no hills, no terrain, no roads, summer, clear weather, no pins, no parts made in the page. The engine writes format
  0.8, and format 0.9 (`COMPACT_VERSION`, 0.65) for files and links, which writes runs of like parts once.
- **The saved scene in the browser keeps its old key,** `diorama-engine-v0.4-scene` (`SAVE_KEY` in `app/app.js`).
  Format 0.5 only added terrain, so the key never needed to change. A new key would make every saved scene look gone.
- **Road gaps from before 0.59 are joined on load** (`joinLoadedRoads` in `engine/core/engine.js`, 0.62). A road
  that stops one cell short of the next is joined the way drawing a road joins it now. Scenes whose roads already
  meet load exactly as saved.
- **Roads without the tunnel mark go over hills** as they always did (`engine/roads/spans.js`, 0.59).

## Parts

- **Every older version of a part stays,** for example `car-basic@1` next to `car-basic@2`. 0.79 resized 54 parts as
  new versions (`name@2`) so that saved scenes keep the size they had. The parts in `parts/frozen.json` must never
  change; a change is a new version.
- **Parts made before meta.does and meta.jobs** still get their uses and workers from two tables in
  `engine/systems/people.js`: `DEFAULT_DOES` (a house is a home, a bench is for sitting) and `WORK_AT` (who works at
  the fire station, the school, the shops, from before 0.53).
- **Parts made before meta.sizeAs (0.84)** get their kind from the names in `engine/core/sizes.js` (`PART_KIND`,
  `FLOORS`, `FREE`).

## How they run

- **Scenes that do not use a newer feature run exactly as before it.** Several systems keep the old rule where the
  new thing is missing: planes that are not airliners never land (`engine/systems/vessels.js`), people choose as
  before 0.26 where there is no pier to fish from, and ordinary traffic drives as before the turns for long vehicles
  (`engine/systems/movers.js`). Tests record what a scene did with the older engine and check it still does.
- **`createEngine(canvas, { idle: false })`** draws every frame, as before 0.41 (`engine/core/idle.js`).

## Old example scenes as test scenes

- **`test/fixtures/scenes-0.89`** holds seven example scenes as they were before 0.90 made them bigger. Tests that
  check how the engine moves, draws and runs use them, so those checks stay the same. They are test data, not
  examples: the page never opens them.
