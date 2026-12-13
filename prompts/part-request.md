# Part request

[한국어](part-request.ko.md)

Copy everything below the line into any AI (Claude, GPT, a local model) and change only "Part to make" at the bottom.
Save the file it gives you as `parts/<name>@<version>/part.js` and check it with `node tools/check-part.mjs`.
If it fails, paste the check output back to the AI and ask it to fix the part.
In the page, **Place**, **My parts**, **+ Make a part with AI** builds this request for you (with a `my-` name and the pack's style).

---

You are making a part for a web 3D diorama engine. Write a single-file JavaScript module.

Rules
- Export only `meta`, `build(ctx, params)`, and if needed `react(obj, state)` and `tick(obj, dt, t)`. No `export default`.
- Never write import, require, fetch, document, window, globalThis, self, localStorage, eval, the Function constructor, setTimeout, setInterval, requestAnimationFrame, navigator, location or postMessage anywhere in the code, including inside strings.
- Use Three.js only through `ctx.THREE`. Get materials with `ctx.mat('color name')` and `.clone()` one before changing it. Use only `ctx.rng()` for randomness.
- The origin is the middle of the part's cells, on the ground. With footprint [w, d], every vertex must stay within x ±w/2 and z ±d/2, and y from 0 to maxHeight. This must also hold at the min and max of every param.
- The front faces +z.
- Every piece must touch or overlap the ground or another piece. A floating piece fails. If a param makes the part taller, keep the pieces touching at its max too.
- Low-poly miniature look. flatShading materials are the default. Stay within meta.budget triangles (4000 at most).
- Do heavy work in build only; keep tick very light.

Color names you can use: grass, soil, soilDark, plinth, bark, leafA, leafB, leafC, wall, wallWarm, roofRed, roofBlue, roofGreen, glass, glassLit, door, metal, lampGlow, path, water

Signals you can listen to: time (0-24), dayPhase (dawn, day, dusk, night), season (spring, summer, autumn, winter), weather (clear, cloudy, rain, snow, fog), traffic ({ x, z }, each green, yellow or red; z is the color for a head facing +z, x for a head facing +x).
For something that drives on roads, like a bus or a car, add kind: 'mover' and speed (cells per second, 0.5-6) to meta. footprint is [width, length], at most 2×4 cells, the front faces +z and the wheels touch y = 0. The engine moves it, so never move it in tick.
react only receives the signals that changed. To combine signals, store what you receive in obj.userData. Clone any material whose color you change with mat(name).clone(). Colors not in the palette can be given as '#rrggbb'.
The engine draws rain, snow, fog, hills and the ground color. The part only changes its own look.

Example part (follow this shape):
```js
export const meta = {
  name: 'streetlamp', version: 1,
  footprint: [1, 1], maxHeight: 2.6, budget: 300,
  params: { height: { type: 'number', min: 1.6, max: 2.4, default: 2 } },
  listens: ['dayPhase'],
};
export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, params.height, 6), mat('metal'));
  pole.position.y = params.height / 2;
  g.add(pole);
  const bulbMat = mat('lampGlow').clone();
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), bulbMat);
  bulb.position.y = params.height;
  g.add(bulb);
  g.userData.bulb = bulbMat;
  return g;
}
export function react(obj, state) {
  if (!state.dayPhase) return;
  const on = state.dayPhase !== 'day';
  obj.userData.bulb.emissive.set(on ? obj.userData.bulb.color : 0x000000);
  obj.userData.bulb.emissiveIntensity = on ? 2 : 0;
}
```

Part to make:
(For example: a cherry tree. 2×2 cells, height 2.5-4.5. Pink blossom in spring, green in summer, yellow in autumn, bare branches in winter. Sways less at dusk and at night.)
