# Part contract (engine 0.84, scene format 0.9)

[한국어](part-contract.ko.md)

A part is a single-file module: `parts/<name>@<version>/part.js`. This document is the whole agreement
between the engine and a part. The first three sections are what to know to make one; the rest is the reference.

## Start here

1. Copy the template closest to what you make from [`templates/`](../templates/README.md) (a house, a car, a person,
   a tree, a joining wall, a boat) to `parts/<your-name>@1/`, and set `meta.name` to `<your-name>`.
2. Change the look. Keep sizes to [the size chart](size-chart.md) and the look to [the style guide](part-style.md).
3. Run `node tools/check-part.mjs parts/<your-name>@1/part.js`. Fix what it says until it prints PASS with no
   warnings. Every failed check and every warning comes with a `fix:` line.

Giving the job to another AI? Paste [the AI brief](ai-brief.md) in first.

## Must: the check fails without these

1. One file, exporting only `meta`, `build` and, if wanted, `react`, `tick` and `pose`. No `import`, no network, no
   page, no timers, no `Math.random()` (use `ctx.rng()`): see Checks below for the full list of forbidden words.
2. `meta` in the format below, its `name@version` the same as the folder's name.
3. `build(ctx, params)` returns one `THREE.Object3D` built only from `ctx.THREE` and `ctx.mat`.
4. It stays inside its cells: x within ±width/2 and z within ±depth/2, with the middle of its cells at the origin.
5. It stands on the ground: the lowest point is at y = 0 (a shore part may reach 0.8 lower), and it is no taller than
   `meta.maxHeight`.
6. Every piece touches the ground or another piece: nothing floats.
7. It stays within its triangle budget (at most 4000) and builds in under 500 ms.
8. All of this holds for the default, smallest and largest params, three random seeds, every signal, every pose and,
   for a joining part, every mix of joined sides.

## Should: the check warns

A part that passes can still look poor. The check measures it once more and warns when:

- **Size:** it is outside the size chart for its kind, or it has no `sizeAs` and the engine cannot tell its kind
  (`sizeAs: 'free'` says it has no row on purpose).
- **Fills its cells:** a static part covers less than 30% of a footprint of two cells or more, or a vehicle is less
  than half its footprint long.
- **Detail:** it has fewer than 3 pieces, or fewer than 40 triangles on two cells or more; or more than 300 pieces.
- **Colors:** everything is one color.
- **Shadows:** no piece casts a shadow.
- **At night:** a home, shop, school or building does not light up at dusk or at night.
- **Params:** a param changes nothing and its name is not used anywhere in the code.

A good part has no warnings. They never stop a part from loading.

## Exports

| Name | Required | What it does |
|---|---|---|
| `meta` | yes | name, version, cells taken, max height, triangle budget, params, signals it listens to |
| `build(ctx, params)` | yes | makes and returns one 3D object |
| `react(obj, state)` | no | changes how `obj` looks when a signal it listens to changes |
| `pose(obj, state)` | no | walkers only: sets the limbs for what the person is doing (see People below) |
| `tick(obj, dt, t)` | no | small motion only (sway, flicker). Runs once per fixed step: `dt` is 1/60 s and `t` the simulated seconds, so it looks the same on every screen and in replays |

Export nothing else, and no `export default`.

## meta

```js
export const meta = {
  name: 'house-basic',          // lowercase letters, digits and -. Must match the folder name
  version: 1,                   // integer of 1 or more. Must match the folder name
  footprint: [2, 2],            // [width, depth] in cells, 1-16
  maxHeight: 3,                 // 0-60
  budget: 600,                  // triangles. Default 4000, never more than 4000
  params: {                     // numbers only. min <= default <= max
    floors: { type: 'number', min: 1, max: 2, default: 1 },
  },
  listens: ['dayPhase'],        // any of: time, dayPhase, season, weather, traffic
  sizeAs: 'building',           // 0.84: the size chart row it is measured against (see below)
  floors: 2,                    // 0.84: with sizeAs 'building' and no floors param: how many floors
  does: ['home'],               // what people do here (see People)
};
```

**sizeAs (0.84).** Says which row of [the size chart](size-chart.md) the part is measured against, so the check can
say when it is too big or too small: `person`, `child`, `car`, `small`, `motorcycle`, `van`, `bus`, `truck`, `tank`,
`train`, `boat`, `aircraft`, `tree`, `streetlamp`, `highwayLamp`, `pole`, `trafficLight`, `bench`, `postbox`,
`booth`, `vending`, `shelter`, `fence`, `barrier`, `guardrail` or `building`. A building's floors come from a
`floors` param's default, else `meta.floors` (1-30), else 1. Without `sizeAs` only parts the engine knows by name are
measured, and the check warns that it could not tell. `free` (0.85) says the chart has no row for it (a landmark, a
beast, a cart, a prop), so its size is left unchecked on purpose and nothing is warned.

**Rooms and the inside view (0.85).** A building can show its inside. It listens to `inside` and, when `react` gets
`{ inside: true }`, hides its roof, the snow on it and any floor above the ground floor, so the rooms show from above;
`{ inside: false }` puts them back. Keep what lifts away in one group and hide the group, so the engine draws it as one
piece. Build it hollow (a floor and thin walls) with the furniture inside. `meta.rooms`
lists where people who are in it show then: 1 to 24 spots `{ x, y, z, pose, face }` in the part's own frame, inside its
cells, `y` above the ground (where the feet go; about the seat height minus 0.28 for `'sit'`), `pose` one of `'stand'`,
`'sit'` or `'work'`, and `face` the way they look (0 is +z, π/2 is +x). People take the spots in a fixed order; more
people than spots stay out of sight. Only the picture changes: where people are and what they do is the same with
the roofs on or off. See `template-house@1`, `house-basic@3`, `shop-basic@2`, `school@3`, `city-hall@3`,
`fire-station@2` and `clinic@3`.

## Coordinates

- The origin is the middle of the part's cells, on the ground.
- x runs across, z runs along, y is up. With footprint `[w, d]`, x stays within ±w/2 and z within ±d/2.
- The door or front faces +z. The engine does the rotation.

## ctx (tools from the engine)

- `ctx.THREE`: all of Three.js. Parts import nothing and use only this.
- `ctx.mat(name, options)`: a palette material. Materials are shared between parts, so never change one; `.clone()` it first.
  When a part is removed (0.41) the engine frees its geometries and the materials it made itself, clones included,
  and leaves the shared palette materials alone.
- `ctx.palette.colors`: the palette (`engine/palette/palette.js`).
- `ctx.rng()`: a random number from 0 to 1. It comes from the scene seed and the part id, so the same scene always looks the same. Use it instead of `Math.random()`.
- `ctx.cell`: size of one cell (currently 1). One cell stands for 2.5 m; see [the size chart](size-chart.md) (0.78) for how big people, vehicles and floors should be.

## Signals

| Signal | Values |
|---|---|
| `time` | 0-24 (each minute) |
| `dayPhase` | `dawn`, `day`, `dusk`, `night` |
| `season` | `spring`, `summer`, `autumn`, `winter` |
| `weather` | `clear`, `cloudy`, `rain`, `snow`, `fog` |
| `traffic` | `{ x, z }`, each `green`, `yellow` or `red`. z is the color for a head facing +z, x for a head facing +x |
| `inside` | `true` while the page shows the insides of buildings (0.85), `false` otherwise |
| `festival` | `true` while a festival is on at a bandstand (0.87), `false` otherwise; stalls and lights open for it |

`traffic` arrives in the part's own frame: when a part is rotated 90 or 270 degrees, the engine swaps x and z.
A crossing becomes signalized when a part listening to `traffic` is within 2 cells of its corner, and buses then obey it.

`react` receives only the signals that changed, for example `{ dayPhase: 'night' }`. When the part is first placed,
it is called once with every signal it listens to.
To combine signals (snow on the roof in winter or while it snows), store what you receive in `obj.userData` and look at both.
Weather strength, rain, snow, fog, sky darkness, ground color and hill height are the engine's job. A part only changes its own look.
On a hill the engine seats the part at the ground height under the middle of its cells. If a wide base (a house) floats on
the downhill side, the engine fills a soil footing under it. Parts do not need to know about hills.
Hidden meshes (like roof snow with `visible = false`) still count for size and height checks.

## Movers (kind: 'mover')

Parts that move by themselves, like the bus, the car, the boat and the plane, add these lines to meta:

```js
  kind: 'mover',                // default 'static' (stays in its cells)
  speed: 2.2,                   // cells per second, 0.5-6
  travel: 'road',               // 'road' (default), 'water', 'air', 'foot' or 'rail'
  draft: 0.12,                  // water only: how deep the hull sits below the water line, 0-0.5 (default 0.1)
```

- `travel: 'road'` drives along roads; `'water'` sails over the sea and painted water (it must be placed on water);
  `'air'` flies over the board at a height the engine picks, above the highest ground; `'rail'` (0.31) runs on rails.
- footprint is `[width, length]`, at most 2×4 cells (a train: 1 wide and 2 to 12 long). The front faces +z and the bottom (wheels, keel) is at y = 0.
- A mover may have `tick(obj, dt, t)` too, for small motion such as a spinning propeller.
- The engine decides position, heading, stopping and starting. The part only changes its look (lights etc.).
- On roads, `speed` is the cruising speed. The engine eases up to it, slows for turns and stops at lights by itself,
  and tilts the body a little when braking, pulling away and turning, so keep the wheels at y = 0 and the body centered.
- In a scene file movers go in `movers`, not `parts`: `{ "id", "part", "at": [x, z], "params", "speed" (optional) }`.
  People also keep `"home"`, the id of their house.

## People

A walker is a mover with `travel: 'foot'` and footprint `[1, 1]`. It stands about 0.7 cells tall, its feet at y = 0,
facing +z. The engine moves it: it picks where to go, finds the way over open ground, waits at the curb and rides the bus.
The part draws the figure and may export `pose(obj, state)`, called every step while the person is out:

- `state.action`: `'walk'`, `'stand'`, `'sit'`, `'wait'` or `'post'` (putting a letter in the box).
- `state.phase`: 0 to 2π, how far through a stride (for swinging legs and arms).
- `state.carry`: `null`, `'letter'`, `'bag'`, `'flowers'` or `'fish'` (the last two since 0.27).

**Held things (0.27).** A part draws the letter and the bag itself. The engine adds flowers, a fish and an open
umbrella (in rain and snow) on top of any person part, so a part should draw nothing in the hand for a carry it does not
know. If `build` sets `obj.userData.arms` to `[left, right]` shoulder groups, whose hand is about `0.185 × maxHeight / 0.8`
below the shoulder, flowers and fish hang from the right hand and the left arm is raised to the umbrella; otherwise
they sit beside the body. The umbrella's canopy may reach above `maxHeight`.

When sitting, the engine lifts the person to the seat; bend the hips and knees so the feet reach the ground.
The validator calls `pose` with every action and carry and checks the figure stays in its cell and under `maxHeight`.

A part that stays put says what people can do there with `meta.does`, a list of `'home'`, `'sit'`, `'wait'`, `'shop'`,
`'post'`, `'school'` (0.25), `'fish'` (0.26), `'work'` (0.53), `'visit'` (0.60) and `'portal'` (0.61). Houses are homes, benches are for sitting, bus stops for waiting and post boxes for posting even without
it; `shop-basic@1` declares `does: ['shop']`. Where people stand or sit at a part, and where they go in, is set by the
engine for each known part; a new part with `does` gets one spot, reached from the cell in front of it.

**Children (0.25).** A person can say `age: 'child'` (or `'adult'`, the same as leaving it out). A child walks to the
nearest part that does `'school'` in the morning, goes in, comes out between 14:00 and 16:00, and then goes about like
others; children post no letters and take no bus. See `child@1` and `school@1`.

**Work (0.53).** A grown-up person can say `job`, one of `'police'`, `'firefighter'`, `'doctor'`, `'nurse'`, `'cook'`,
`'shopkeeper'`, `'teacher'`, `'mail'`, `'cleaner'`, `'farmer'`, (0.56) `'clerk'`, (0.57) `'pilot'` and `'ground'`, (0.58) `'soldier'`, (0.60) `'guide'`, and (0.61) `'wizard'`. A part that stays put and does `'work'` says which jobs it
takes with `jobs`, a list of the same names; `does: ['work']` needs `jobs`, and `jobs` is only for such parts. In their
working hours (starting between 8:00 and 9:30, ending between 16:30 and 18:30) a worker goes to the nearest place that
takes its job; mail carriers, cleaners and farmers make rounds between places instead. Older parts take workers too
(a fire station takes firefighters, a school teachers, shops shopkeepers). At work the engine calls `pose` with the
action `'work'`, and the phase keeps moving, so a part can show a tool in the hand. See `police-officer@1` and `police-box@1`.

**Shore parts (0.26).** A static part at least two cells deep can say `shore: true`. Its front row of cells (the side
it faces) must be over water and the rest on land, and it may reach down to 0.8 below its base, so piles can stand in
the water. It sits at the land's height, never below the water, with no foundation. People stand on it where it is. A
part that does `'fish'` gets its fishing spots from the engine; people walk out from the land behind it on dry days
between 6:00 and 19:00 and go home when rain or snow starts. See `fishing-pier@1`.

**Sightseeing (0.60).** A part that does `'visit'` is a landmark. On dry days between 9:00 and 18:00 people walk to
it now and then and stand in front of it for a while, facing it: up to three at a time on the cells just in front,
fewer for a narrow part. They go home when rain or snow starts. A landmark that also does `'work'` and takes
`'guide'` gets one working spot at its front corner, where a tour guide stands in working hours. Spots on cells that
cannot be walked on are left out. Scenes without landmarks choose exactly as before. See `lattice-tower@1` and
`tour-guide@1`.

**Portals (0.61).** A part that does `'portal'` is a magic gate, with one spot on the cell just in front of it. Where
a scene has two portals or more, people now and then walk into one, are out of sight for a moment, and come out at
the spot of another portal chosen by chance, facing away from it, then choose what to do next from there. One person
uses a portal at a time. Scenes with fewer than two portals choose exactly as before. See `stone-portal@1`; wizards
(`wizard@1`, job `'wizard'`) work at `wizard-tower@1`.

## More kinds of part

**Joining parts (0.23).** A 1×1 static part can add `joins: 'stone-wall'` (a group name: lowercase letters, digits and
-). The engine then passes `ctx.joins = { px, nx, pz, nz }`: which of the four sides (toward +x, -x, +z, -z in the
part's own frame, after its turn) touch a part of the same group. Draw toward those sides, to the edge of the cell, so
neighbors meet. With no side, or one, draw the part as it would stand alone or as the end of a run. `ctx.joins` is
missing in the picker and some checks, so treat it as no sides. When a neighbor comes or goes, the engine builds the
part again; joining parts are always drawn one by one. See `stone-wall@2` and `fence@1`. With `joinsDiagonal: true`
(0.59) the part is also told of the same group on its four corners (`pxpz`, `pxnz`, `nxpz`, `nxnz`), where neither
cell between the two is of the group, so a row on a slant can join; see `guardrail@1`.

**Gates (0.24).** A 1×1 static part can add `walkThrough: true`: people may then walk through its cell. A gate also
says `joins` with the group of the walls it goes in, so the walls reach up to it; see `wall-gate@1` and `fence-gate@1`.

**Trains and stations (0.31).** A train is a mover with `travel: 'rail'`, footprint `[1, length]` with length 2 to 12.
To bend through corners car by car, give each car its own child group with `userData.car = true` and
`userData.length` (in cells), cars in order from the front, each centered on its own origin; the engine places them
along the track behind the head with a small gap. A train with no such children moves as one stiff piece. A static
part with `railStop: true` is a station: trains stop beside it. See `train@1`, `diesel-train@1` and `rail-station@1`.
From 0.32 the engine also stops a train at a red junction signal and runs it over bridges; a train part needs nothing
new for this. See `steam-train@1` and `old-station@1` (its platform is on its own -x side).

**Runways and landing (0.57).** A static part with `runway: true` is a runway: 2 to 4 cells wide and 8 to 16 long, its
length along its longer side. A plane (`travel: 'air'`) with `lands: true` flies as any plane, and now and then picks a
runway, flies out to a point well before one end, lines up with the center line, glides down, rolls to a stop, waits a
few seconds and takes off again. Only one plane uses a runway at a time. The board must have room for the straight line
in: about 9 cells beyond the runway's end along its length, or the plane keeps flying. A plane part needs nothing more;
the engine tilts and moves it. Planes without `lands` never land. See `runway@1` and `airliner@1`.

**Convoys (0.58).** A road vehicle with `convoy: true` drives in a column with other convoy vehicles. When one is
close behind another (within about 7 cells along the road) it takes the same turns, the column drives at the speed of
its slowest vehicle, and when one drops back the ones in front of it ease off until it catches up. A vehicle needs
nothing more; the engine steers it. Vehicles without `convoy` drive as before. See `military-truck@1` and `tank@1`.

**Emergency vehicles (0.76).** A road vehicle with `emergency: 'fire'` is a fire engine and one with
`emergency: 'medical'` an ambulance. Between 8 and 21 on a running clock a house now and then catches fire or someone
out walking falls ill, but only in a scene that has a crew of that kind. The engine drives the vehicle there by the
shortest roads, a little faster than usual and through red lights once the crossing is clear, and back to its base
afterwards. While it is on a call the engine sets `obj.userData.call` to true, so the part's `tick` can flash its
lights; the rest is up to the engine. See `fire-engine@1` and `ambulance@1`. Since 0.88 `emergency: 'police'` is a
police car, which brings a lost child home, and `emergency: 'tow'` a tow truck, which tows a broken-down bus to the
nearest gas station; see `police-car@1` and `tow-truck@1`.

**Bridges and tunnels (0.59).** Road vehicles need nothing new for these; the engine lifts them over bridges, tilts
them on the slopes and hides them inside tunnels. A road in a scene may carry `tunnel: true` (kept only when true):
where the road runs through ground higher than its two ends, it goes into a tunnel instead of over the top. A road
over water gets a bridge by itself, short on piers or, over 6 cells or more, long with two towers; it may cross up to
24 cells of water and must start and end on land. `addRoad(a, b, width, { tunnel })` sets the flag by itself where a
hill rises about 2 cells or more over the road, unless `tunnel: false` is given. New refusals: `onWater` (ends in
the water, or too much water) and `spanCrossing` (a road or rail would cross on a bridge or in a tunnel).

## How the engine draws a part (nothing to do)

The engine draws many parts at once in ways a part does not need to know about. These paragraphs say what it does,
and the few things a part can do to help or to opt out.

**Pieces drawn together (0.33).** After a part is built, the engine tries every signal value it listens to and lets
`tick` run a few seconds under each (for a person, every pose and everything it can carry). Pieces whose place, size,
visibility, color or shape never changed are joined into one mesh per material, so the part draws with far fewer
meshes and looks the same. Pieces that did change stay apart and keep working. A part that changes its pieces some
other way (from a timer of its own, or from something the engine does not tell it) can keep a piece apart with
`userData.keep = true` (also kept: the piece's children and anything inside a `userData.car` group), or stay out
of joining altogether with `merge: false` in meta. Parts that listen to `traffic` are left as they are.
Since 0.34 the engine also looks inside each group: pieces that keep the same place and look relative to a group
(the boards of a turning sail, the parts of a swinging leg) are joined inside that group and move with it. A part
needs nothing new for this. It helps to give pieces that move together their own group, and to give pieces of the
same material the same shadow settings, since pieces that cast shadows differently cannot be joined.

Several colors in one mesh (0.35): a part can draw pieces of different colors as one mesh by giving the mesh one
material made with `mat('#ffffff', { vertexColors: true })` and a `color` attribute with a color for each corner
(`new THREE.Color(hex)` gives the same color the material would). `person-basic@2` and `child@2` do this for each
piece that moves (the body with its head and hair, each thigh, each shin with its shoe, each arm with its hand), so a
person draws in 7 meshes and looks exactly as `@1` did.

Colors joined into corners (0.36): the engine now does the same by itself. Pieces whose materials come from `mat()`
and differ only in color are joined into one mesh with each piece's color in its corners, inside the group that moves
them. A part needs nothing new for this. Materials it leaves alone: one the part changes in place (its color, glow or
opacity), a see-through or glowing one, one with a picture or one not made by `mat()`. Painting a joined piece
changes the colors in its corners, so `paintSlots` and Paint work as before.

Copies drawn together (0.37): the engine builds each copy once, and copies that come out exactly the same (the same
pieces, places, colors, materials and `userData`) are drawn together from the build of one of them. A part that does
not use `ctx.rng` comes out the same for every copy with the same settings and is drawn together from two copies on,
with nothing new to do. A part that wants every copy to look different keeps that in what `build` makes (pick from
`ctx.rng` there); `react` and `tick` run on the shared build, so what they change shows on every copy drawn with it.
Since 0.38 a part that uses `ctx.rng` and comes 32 times or more is shown from look-alikes for the first pictures of a
big scene and then takes its exact shape; nothing changes for the part. Since 0.39 copies drawn together that are far
from the camera are drawn from a rough copy of their shape, and parts too small to see or off screen are left out of
the picture while `tick` and `react` keep running; nothing changes for the part either. Since 0.40 far copies throw no
shadow and middle-distance copies throw theirs from the rough copy; a part's `castShadow` choices are still kept up close.

**Many copies.** When a scene holds 32 or more copies of a part with the same settings, the engine builds six variants
of it (six calls to `build` with their own `ctx.rng`) and draws every copy from one of them. `react` and `tick` are
then called on the variants, not on each copy, so keep a part's state in its own object and do not count on each copy
being built separately. Changes to meshes (position, rotation, scale, visibility, materials) show on every copy of that
variant. Adding or removing meshes after `build` does not show. Movers, parts with `pose` and parts that listen to
`traffic` are always drawn one by one.

## Checks (all must pass before a part enters a scene)

1. **Static check:** the code is read, not run. Any of import, require, fetch, XMLHttpRequest, WebSocket, document, window,
   globalThis, self, storage, eval, `Function(`, timers, navigator, location or postMessage fails it. Comments are ignored,
   but words inside strings count, so avoid them in color names too.
2. **meta check:** the format above, and name@version matching the folder. Movers also get speed and footprint checks.
3. **Sandbox run:** the part is built 9 times (3 param sets: default, min, max × 3 random seeds). Each time it must stay inside
   its cells, above the ground and under maxHeight; every mesh must touch the ground or another mesh (no floating pieces);
   and it must stay within its triangle budget. Every day phase, 0-24 h, 4 seasons, 5 weathers and 9 light pairs
   (x and z each green, yellow, red) are sent to `react`, and `tick` runs for 10 frames. A joining part is also built for
  all 16 mixes of `ctx.joins`, with the same limits. Everything must finish within 500 ms. A released part whose file
  matches its manifest gets 3000 ms when a page opens it, so a slower computer does not turn it into a gray box (0.25). Since 0.51 such a part is built once with its defaults when a page opens it, since its file is the one that passed all nine builds when it was released; `npm test` still runs all nine on every part.

A part that fails, or throws while running, becomes a gray box and the scene keeps running.

A part that passes is also measured for the warnings in "Should" above (0.84). Since 0.84 a failed check names every
problem of the first build that fails (each side it goes past and by how much, each floating piece with where it is
and how far above what is under it) and gives a line on how to fix it; the page shows the same line under a failed
check.

## Running the check

```
node tools/check-part.mjs parts/house-basic@1/part.js
```

The result is printed and saved as `report.json` next to the part. Since 0.95 these files are not kept in the
repository: run the check to make one.

The printout ends with PASS, PASS with warnings, or FAIL. `report.json` also holds `warnings` and `facts` (pieces,
triangles, colors, measured size and kind) since 0.84.

## Versions and frozen parts

Released parts are listed in `parts/frozen.json` with a fingerprint, and `npm test` fails if one changes.
To change a released part, copy it to a new folder with the next version (`house-basic@2`), change `meta.version`,
and run `node tools/freeze-parts.mjs` once it is released. Scenes that use `@1` keep looking the same.

## Parts made in the page

A part pasted into the page goes through the same checks. Its `meta.name` must start with `my-` (letters, digits and
`-` after it), and its code may be up to 60,000 characters. It does not need a manifest or a frozen entry; scenes carry
its code under `custom` instead. The forbidden words above also cover `constructor`, `prototype`, `__proto__`,
`Reflect`, `Proxy`, `WebAssembly`, `Worker`, `opener`, `frames`, `cookie` and `with (`.

## Manifest

`node tools/freeze-parts.mjs` also writes `manifest.json` beside each released part: its `sha256`, `kind`, `footprint`,
`maxHeight`, `travel`, `speed`, `age`, `draft`, `joins`, `joinsDiagonal`, `walkThrough`, `shore`, `budget`, `listens`, `does` and `params`, read from `meta`. Tools and AIs can read it
without running the part. The validator checks it before loading: if the file's sha256 differs, the part fails before
any of its code runs; if `meta` no longer matches, the `manifest` check fails. `node tools/freeze-parts.mjs --check` finds
parts that are not frozen and manifests that are missing or stale. Since 0.62 it also writes `parts/manifests.json`,
every manifest in one file; the engine reads that file once and uses a part's own `manifest.json` only for a part not
in it, so a host that can serve only so many files can leave the per-part manifests out.

Since 0.89, `node tools/bundle-parts.mjs` (run after `freeze-parts.mjs`) writes `bundles/<name>.parts.json` for each
example with 15 parts or more: the code of its released parts in one file. The engine takes a part from a bundle only
when the code matches its manifest's `sha256`; a part you change is read from its own file until you freeze it and
write the bundles again.

Scenes save `pins` (each part's sha256). A part whose file differs from its pin fails the `pin` check and becomes a gray box.
