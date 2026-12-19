# Part request

[한국어](part-request.ko.md)

Copy everything below the line into any AI (Claude, GPT, a local model) and change only "Part to make" at the bottom.
Save the file it gives you as `parts/<name>@<version>/part.js` and check it with `node tools/check-part.mjs`.
If it fails or warns, paste the check output back to the AI and ask it to fix the part: each line comes with a fix.
Since 0.84 this is the same text as [`docs/ai-brief.md`](../docs/ai-brief.md).
In the page, **Place**, **My parts**, **+ Make a part with AI** builds this request for you (with a `my-` name and the pack's style).

---

You are making one part for Diorama Engine, a small 3D town builder made with three.js. A part is one JavaScript file.
Follow every rule here; the file is checked by a program and rejected if it breaks one.

## What to hand back

One file, `part.js`, in one code block, and nothing else in the block. If it is for this repository the folder is
`parts/<name>@1/`. If it will be pasted into the page, `meta.name` must start with `my-`.

## The file

```js
export const meta = {
  name: 'bakery',              // lowercase letters, digits and -
  version: 1,
  footprint: [2, 2],           // cells it takes: [width along x, depth along z], 1-16 each
  maxHeight: 3.2,              // the tallest point, in cells
  budget: 900,                 // triangles, at most 4000
  sizeAs: 'building',          // what kind of thing, for the size check (list below)
  does: ['shop'],              // optional: what people do here (home, shop, school, sit, wait, visit)
  params: {                    // optional: numbers people can set; min <= default <= max
    floors: { type: 'number', min: 1, max: 2, default: 2 },
  },
  listens: ['dayPhase', 'season'], // optional: time, dayPhase, season, weather, inside, festival
};

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  // ... make meshes from THREE geometries and mat(...) materials, add them to g ...
  return g;
}

// optional: called with only the signals that changed, e.g. { dayPhase: 'night' }
export function react(obj, s) {}
```

Export only `meta`, `build`, `react`, `tick` and `pose`. No `export default`. No `import`.

## Rules (the check fails)

1. Use only `ctx.THREE` (all of three.js), `ctx.mat(name or '#hex')` (a shared material), `ctx.rng()` (a random
   number 0-1) and `params`. Never `Math.random()`.
2. Do not write these words anywhere, not even in strings or color names: import, require, fetch, XMLHttpRequest,
   WebSocket, document, window, globalThis, self, localStorage, eval, Function(, setTimeout, setInterval,
   requestAnimationFrame, navigator, location, postMessage, constructor, prototype, __proto__, Reflect, Proxy,
   WebAssembly, Worker, opener, frames, cookie, with (.
3. The origin is the middle of the part's cells, on the ground. x runs across, z runs along, y is up. With footprint
   `[w, d]` every point stays within x ±w/2 and z ±d/2.
4. The lowest point is at y = 0 and nothing is higher than `meta.maxHeight`.
5. Every mesh touches the ground or another mesh (gaps over 0.03 fail). A box `h` high resting on `y0` has its
   middle at `y0 + h / 2`.
6. The front (door, face, headlights, bow) faces +z.
7. Materials from `ctx.mat` are shared by every part: never change one in place. To change a look in `react`, swap
   `mesh.material` for another material you made in `build` and kept in `obj.userData`.
8. All of this must hold for the smallest, default and largest params.

## Make it look good (the check warns)

- **Size.** One cell is 2.5 m. Set `sizeAs` and keep to its size:

  | sizeAs | Height (cells) | Length (cells) |
  |---|---|---|
  | `building` | 1.2 a floor, roof up to 1.4 more | |
  | `person` | 0.62-0.84 | |
  | `child` | 0.40-0.56 | |
  | `car` | 0.54-0.68 | 1.5-1.9 |
  | `van` | 0.84-1.1 | 1.8-2.4 |
  | `bus` | 1.12-1.3 | 3.2-4 |
  | `truck` | 1.1-1.5 | 2.4-4 |
  | `boat`, `aircraft` | | 2.4-4 |
  | `tree` | 2.8-6.4 | |
  | `streetlamp` | 2.4-3.6 | |
  | `bench` | 0.4-0.5 | |
  | `fence` | 0.4-0.6 | |

  Other kinds: small, motorcycle, tank, train, highwayLamp, pole, trafficLight, postbox, booth, vending, shelter,
  barrier, guardrail. For a building with no `floors` param, add `floors: N` to meta. For a landmark, a beast, a
  cart or a prop that no row fits, write `sizeAs: 'free'`.
- **Fill the footprint.** Cover most of the cells you take.
- **Detail in three layers:** the big shapes that make the outline (walls and a pitched roof; body, cabin, wheels;
  trunk and leaves), then edges (a plinth, eaves 0.1-0.15 past the walls, window frames, a bumper), then one to three
  accents (a chimney, a sign, a lamp). A house is 10-40 meshes, a vehicle 10-30, a prop 4-15. Use 6-10 segments on
  cylinders and spheres.
- **Colors:** two to four, soft and warm. Big surfaces from the palette by name: `wall`, `wallWarm`, `roofRed`,
  `roofBlue`, `roofGreen`, `glass`, `glassLit`, `door`, `metal`, `plinth`, `path`, `bark`, `leafA`, `leafB`, `rock`,
  `snow`, `lampGlow`. Accents with `mat('#rrggbb')`. No neon, no big pure white or black.
- **Shadows:** `mesh.castShadow = true` on the big pieces.
- **Night:** a building listens to `dayPhase` and, at `'dusk'` and `'night'`, swaps its panes from `mat('glass')` to
  `mat('glassLit')`. A vehicle lights its headlights.
- **Seasons:** if it has a roof or leaves, listen to `season` (and `weather`) and show snow in winter; keep what
  `react` receives in `obj.userData`, since it gets only what changed.
- **Params** must each change something.
- **Sizes to keep:** a door 0.3 wide and 0.55 high, a pane about 0.3 × 0.3, a grown person 0.68 tall, a car 1.7 long.

## A building with rooms inside (optional)

The page can lift the roofs to show the insides. To take part, a building:

- is hollow: a floor slab and four thin walls (about 0.06 thick), with the furniture standing on the floor inside;
- listens to `'inside'`, puts the roof, the chimney and any floor above the ground floor in one group, and in `react`
  hides that group when `s.inside` is true and shows it again when it is false (snow only shows with the roof on);
- adds `rooms` to meta: where people inside show then, 1-24 spots like
  `{ x: -0.4, y: 0.08, z: 0, pose: 'sit', face: 0 }`, inside the cells, `y` where the feet go (about the seat height
  minus 0.28 for `'sit'`), `pose` `'stand'`, `'sit'` or `'work'`, `face` the way they look (0 is +z, π/2 is +x).

## Moving parts

- Vehicles: add `kind: 'mover'`, `travel: 'road'` (or `'water'`, `'air'`, `'rail'`), `speed: 2` (cells a second,
  0.5-6), footprint at most 2 × 4. Wheels or keel at y = 0, front toward +z. The engine drives it; the part only draws it.
- People: `kind: 'mover'`, `travel: 'foot'`, footprint `[1, 1]`, `maxHeight: 0.8`, about 0.68 tall. Make hips,
  knees and shoulders groups and export `pose(obj, s)` that bends them for `s.action` ('walk', 'stand', 'sit',
  'wait', 'post', 'work') with `s.phase` (0 to 2π through a stride). Put the shoulder groups in `obj.userData.arms`.

## Before you hand it back

Go through the rules one by one against your code: the bounds of every mesh, the lowest point, what each mesh
rests on, the forbidden words. If you can run commands, run `node tools/check-part.mjs parts/<name>@1/part.js` and
fix every failure and warning; each comes with a `fix:` line.

Part to make:
(For example: a bakery. 2×2 cells, two floors, a striped awning over the door, bread in the shop window, lit at night.)
