# Changelog

## 0.6.0 — terrain

- Mountains from a few numbers (peaks, height, spread). Each tap adds one more, up to 16, and each keeps its own seed,
  so adding or removing one never reshapes the others.
- A sea on one edge, or all around for an island, with a wavy shoreline, a sand beach and a seabed under see-through water.
  Rock and snow on high peaks. The ground's sides follow the land down to the seabed.
- Water you put down yourself, a cell at a time (1×1, 2×2 or 3×3), for ponds and rivers. Parts and roads stay dry.
- New **Land** tool (add or remove mountains, remove all, sea) and **Water** tool (add or remove water) in the panel.
- Parts, roads and hills cannot go in water (`code: "onWater"`). A sea removes what it covers and says how many.
- New example scene `island`: snowy peaks, a beach all around, a village on a road loop, a pond and two buses.
- New `sand` ground tile. New calls for your own pages: `addMountain`, `removeMountainAt`, `clearMountains`,
  `setSea`, `paintWater` and `setTerrain`.
- Scene format 0.5 adds `ground.terrain`. Scenes from 0.2 to 0.4 open unchanged.
- `npm test` now also checks terrain: same seed, same land; the sea on every side; building in water refused;
  adding and removing mountains; painting and drying water; terrain saved and loaded back; old scenes still open.

## 0.5.0 — first public release

- English is now the main language: README, docs, prompts, code comments, check output and engine messages.
  Korean lives in separate files (`README.ko.md`, `docs/*.ko.md`, `prompts/*.ko.md`).
- The page switches between English and Korean (button, `?lang=`, or the browser's language).
- New example scene `small-town`: ring road, crossing with traffic lights, houses, trees, lamps, a hill, a pond and four buses.
  Pick it from the panel's example list or open `?scene=small-town`.
- Usage guide `docs/usage.md`: running the page, the panel, URL options, the scene format, adding parts, embedding.
- The built-in parts are frozen at `@1` (`parts/frozen.json`). Changes go into a new version.
- Engine calls that fail return `{ ok: false, code, reason }` with stable codes.
- `npm test` runs the part checks, the frozen-part check, both example scenes and road erasing in Node, without a browser.
- The scene format stays 0.4, so scenes from 0.4 open unchanged.

## 0.4.0

- Roads you draw along x or z, 1 to 3 cells wide, that join at crossings.
- Traffic lights at crossings with four arms, run by the engine.
- Buses that follow lanes, keep their distance and stop for red lights.
- Erasing removes only what you tap: one part, one bus, one road cell or one stretch of road.

## 0.3.0

- Seasons and weather (clear, cloudy, rain, snow, fog) with a strength slider.
- Hills you raise and lower by tapping, and ground tiles (grass, path, soil, water).
- Parts sit on the ground's height and react to season and weather.

## 0.2.0

- The part contract is settled: `meta`, `build`, optional `react` and `tick`, no imports.
- House and street lamp parts, and a part picker on the page.

## 0.1.0

- Grid ground from a size you type.
- The part validator, a first tree part, and a day/night slider.
