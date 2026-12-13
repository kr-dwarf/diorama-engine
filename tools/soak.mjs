#!/usr/bin/env node
// Long run check (0.34), without a browser: node --expose-gc tools/soak.mjs [scene.json] [--minutes N] [--edit]
// Runs a scene (railway-town by default) for N minutes of running time (default 30), turning the weather and the
// seasons as it goes. With --edit it also puts every set down, undoes, redoes and undoes it again once a minute, on a
// second empty world. Every five minutes it prints the memory in use and the meshes and geometries in the scene; at
// the end it gives the time per step and says whether they stayed level. Memory that keeps climbing, or meshes that
// pile up, mean a leak. It exits with 1 when they did not stay level.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeEngine, root } from '../test/headless.mjs';

const args = process.argv.slice(2);
const mi = args.indexOf('--minutes');
const MINUTES = mi >= 0 ? Math.max(2, Number(args[mi + 1]) || 30) : 30;
const EDIT = args.includes('--edit');
const file = args.find((a, i) => !a.startsWith('--') && !(mi >= 0 && i === mi + 1)) || join(root, 'scenes/railway-town.scene.json');
const STEPS_PER_MINUTE = 60 * 60; // the world steps 60 times a running second

const e = makeEngine();
await e.loadScene(JSON.parse(readFileSync(file, 'utf8')));
const heap = () => { if (global.gc) global.gc(); return process.memoryUsage().heapUsed / 1e6; };
const scene = () => {
  e.drawStats();
  let meshes = 0;
  const geos = new Set();
  e.scene.traverse(o => { if (o.isMesh) { meshes++; geos.add(o.geometry); } });
  return { meshes, geometries: geos.size };
};
const WEATHER = ['clear', 'cloudy', 'rain', 'snow', 'fog'], SEASONS = ['spring', 'summer', 'autumn', 'winter'];
// --edit puts each set down, undoes, redoes and undoes it again, once a running minute, on a second empty world
let edit = null;
if (EDIT) {
  edit = makeEngine();
  await edit.loadScene({ engine: '0.8', seed: 1, ground: { width: 40, depth: 40 }, parts: [], movers: [] });
  edit.sets = JSON.parse(readFileSync(join(root, 'sets/index.json'), 'utf8')).sets;
}
const editCount = () => { if (!edit) return 0; let n = 0; edit.scene.traverse(o => { if (o.isMesh) n++; }); return n; };
const rows = [];
const take = m => { const h = heap(), s = scene(), x = editCount(); rows.push({ m, heap: h, ...s, x }); console.log(`minute ${String(m).padStart(3)}  heap ${h.toFixed(1)} MB  meshes ${s.meshes}  geometries ${s.geometries}${edit ? `  set world meshes ${x}` : ''}`); };
take(0);
const t0 = performance.now();
for (let m = 1; m <= MINUTES; m++) {
  e.setWeather(WEATHER[m % WEATHER.length]);
  if (m % 5 === 0 && e.setSeason) e.setSeason(SEASONS[(m / 5) % 4]);
  if (edit) for (const name of edit.sets) {
    const r = await edit.placeSet(name, { gx: 20, gz: 20 }, (m * 90) % 360);
    if (!r.ok) { console.log(`set ${name} did not go down: ${r.reason}`); process.exit(1); }
    await edit.undo(); await edit.redo(); await edit.undo();
    edit.step(60);
  }
  for (let k = 0; k < STEPS_PER_MINUTE; k += 600) e.step(600);
  if (m % 5 === 0 || m === MINUTES) take(m);
}
const ms = (performance.now() - t0) / (MINUTES * STEPS_PER_MINUTE);
// Level: measured from the reading after five minutes, when the first weather, movers and ground details have been made.
// The last reading keeps memory within 15%, scene meshes within 10%, and the set world exactly where it was.
const ref = rows.find(r => r.m >= 5) || rows[0], last = rows[rows.length - 1];
const heapLevel = last.heap <= ref.heap * 1.15 + 2, meshLevel = Math.abs(last.meshes - ref.meshes) <= ref.meshes * 0.1 && last.x === ref.x;
console.log(`${(ms).toFixed(3)} ms per step on average`);
console.log(heapLevel && meshLevel ? 'level: memory and meshes stayed steady' : `NOT LEVEL: heap ${ref.heap.toFixed(1)} -> ${last.heap.toFixed(1)} MB, meshes ${ref.meshes} -> ${last.meshes}, set world meshes ${ref.x} -> ${last.x}`);
process.exit(heapLevel && meshLevel ? 0 : 1);
