// Rough timing for big grounds, without a browser (node tools/bench-size.mjs).
// It measures the engine's own work on the CPU: loading, stepping and getting a picture ready.
// It cannot measure the GPU, so how smooth a phone runs still has to be checked on a phone.
import { makeEngine } from '../test/headless.mjs';

function city(size, trees, houses) {
  const s = { format: 'diorama-scene', version: '0.7', seed: 11, ground: { width: size, depth: size, tiles: [], roads: [] }, parts: [], movers: [] };
  for (let k = 8; k < size - 4; k += 24) {
    s.ground.roads.push({ from: [2, k], to: [size - 2, k], width: 2 });
    s.ground.roads.push({ from: [k, 2], to: [k, size - 2], width: 2 });
  }
  const used = new Set();
  const free = (x, z, fw, fd) => {
    for (let a = x; a < x + fw; a++) for (let b = z; b < z + fd; b++) { if (used.has(a + ',' + b) || a >= size || b >= size) return false; if ((b - 8) % 24 < 3 && b >= 7) return false; if ((a - 8) % 24 < 3 && a >= 7) return false; }
    for (let a = x; a < x + fw; a++) for (let b = z; b < z + fd; b++) used.add(a + ',' + b);
    return true;
  };
  let n = 0;
  for (let z = 0; z < size - 3 && n < houses; z += 4) for (let x = 0; x < size - 3 && n < houses; x += 5) if (free(x, z, 3, 3)) s.parts.push({ id: `house-basic-${++n}`, part: 'house-basic@1', at: [x, z], rotate: 0, params: {} });
  let t = 0;
  for (let z = 1; z < size - 2 && t < trees; z += 2) for (let x = 1; x < size - 2 && t < trees; x += 2) if (free(x, z, 2, 2)) s.parts.push({ id: `tree-basic-${++t}`, part: 'tree-basic@1', at: [x, z], rotate: 0, params: {} });
  return s;
}

const ms = (t0) => Math.round(performance.now() - t0);
const rows = [[120, 600, 120, true], [200, 1500, 300, true], [200, 3000, 400, true], [200, 3000, 400, false], [300, 6000, 900, true], [400, 10000, 1600, true]];
for (const [size, trees, houses, batch] of rows) {
  const e = makeEngine({ batch });
  const s = city(size, trees, houses);
  let t0 = performance.now();
  await e.loadScene(s);
  const load = ms(t0);
  const cars = [];
  for (let i = 0; i < 30; i++) { const r = await e.place('car-basic@1', { gx: 8 + 24 * (i % 6) + 1, gz: 9 }, {}); if (r.ok) cars.push(r.id); }
  e.clock.play(true);
  t0 = performance.now();
  e.step(600);
  const step = (performance.now() - t0) / 600;
  t0 = performance.now();
  const st = e.drawStats();
  const sync = ms(t0);
  // Trees sway every step, so each picture copies the swaying pieces again
  t0 = performance.now();
  for (let i = 0; i < 30; i++) { e.step(1); e.drawStats(); }
  const frame = (performance.now() - t0) / 30;
  e.setSeason(e.season === 'winter' ? 'summer' : 'winter');
  t0 = performance.now();
  for (let i = 0; i < 10; i++) e.ground.update(1 / 60);
  const blend = (performance.now() - t0) / 10;
  console.log(JSON.stringify({ size, batch, parts: st.parts, batched: st.copies, alone: st.alone, cars: cars.length, sceneMeshes: st.sceneMeshes, loadMs: load, stepMs: +step.toFixed(3), firstSyncMs: sync, stepAndSyncMsPerFrame: +frame.toFixed(2), seasonBlendMsPerFrame: +blend.toFixed(2) }));
}
