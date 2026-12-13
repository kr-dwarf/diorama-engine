# Changelog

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
