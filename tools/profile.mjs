// Where the time goes (0.33), without a browser: node tools/profile.mjs [scene.json ...] [--steps N]
// Opens each example scene (or the files you name), runs the world for a while with timing on and prints
// the engine's own work per step, slowest part first. It measures the CPU only; drawing on the graphics
// card still has to be felt on the computer itself. Use it before and after a change to see what it saved.
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { makeEngine, root } from '../test/headless.mjs';

const args = process.argv.slice(2);
const si = args.indexOf('--steps');
const STEPS = si >= 0 ? Math.max(60, Number(args[si + 1]) || 600) : 600;
const files = args.filter((a, i) => !a.startsWith('--') && !(si >= 0 && i === si + 1));
const list = files.length ? files : readdirSync(join(root, 'scenes')).filter(f => f.endsWith('.scene.json')).sort().map(f => join(root, 'scenes', f));
const BIG = args.includes('--big') || !files.length;

// A big town for the stress rows: a road grid every 24 cells, houses and shops, many trees
export function bigTown(size, trees, houses) {
  const s = { engine: '0.8', seed: 11, ground: { width: size, depth: size, roads: [] }, systems: { clock: { start: '08:00', speed: 60 } }, parts: [], movers: [] };
  for (let k = 8; k < size - 4; k += 24) {
    s.ground.roads.push({ from: [2, k], to: [size - 2, k], width: 2 });
    s.ground.roads.push({ from: [k, 2], to: [k, size - 2], width: 2 });
  }
  const used = new Set();
  const lane = v => v >= 7 && (v - 7) % 24 < 4;
  const free = (x, z, fw, fd) => {
    for (let a = x; a < x + fw; a++) for (let b = z; b < z + fd; b++) if (used.has(a + ',' + b) || a >= size || b >= size || lane(a) || lane(b)) return false;
    for (let a = x; a < x + fw; a++) for (let b = z; b < z + fd; b++) used.add(a + ',' + b);
    return true;
  };
  let n = 0;
  for (let z = 1; z < size - 3 && n < houses; z += 4) for (let x = 1; x < size - 3 && n < houses; x += 5) {
    if (!free(x, z, 3, 3)) continue;
    const ref = n % 9 === 4 ? 'shop-basic@1' : 'house-basic@1';
    s.parts.push({ id: `${ref.split('@')[0]}-${++n}`, part: ref, at: [x, z], rotate: 0, params: {} });
  }
  let t = 0;
  for (let z = 1; z < size - 2 && t < trees; z += 2) for (let x = 1; x < size - 2 && t < trees; x += 2) if (free(x, z, 2, 2)) s.parts.push({ id: `tree-basic-${++t}`, part: 'tree-basic@1', at: [x, z], rotate: 0, params: {} });
  for (let i = 0; i < 24; i++) s.movers.push({ id: `car-${i}`, part: i % 6 ? 'car-basic@1' : 'bus-basic@1', at: [8 + 24 * (i % 6) + 1, 9 + 24 * Math.floor(i / 6)], params: {} });
  let p = 0;
  for (let z = 1; z < size - 1 && p < 40; z += 7) for (let x = 3; x < size - 1 && p < 40; x += 11) if (free(x, z, 1, 1)) s.movers.push({ id: `person-${++p}`, part: 'person-basic@1', at: [x, z], params: {} });
  return s;
}

export async function profileScene(scene, steps = STEPS) {
  const e = makeEngine();
  await e.loadScene(scene);
  if (e.clock && !e.clock.playing) e.clock.play(true);
  e.step(60); // settle: first steps build caches
  e.setProfile(true);
  const t0 = performance.now();
  for (let i = 0; i < steps; i += 6) { e.step(6); e.ground.update(6 / 60); e.drawStats(); }
  const wall = performance.now() - t0;
  const p = e.profile();
  e.setProfile(false);
  const st = e.drawStats();
  return { parts: st.parts, movers: e.moversState().length, people: e.peopleCount, msPerStep: +(wall / steps).toFixed(3), sections: p.sections, steps: p.steps };
}

if (process.argv[1] && process.argv[1].endsWith('profile.mjs')) {
  const runs = list.map(f => [basename(f).replace('.scene.json', ''), () => JSON.parse(readFileSync(f, 'utf8'))]);
  if (BIG) runs.push(['big town 120', () => bigTown(120, 1200, 200)], ['big town 200', () => bigTown(200, 3000, 400)]);
  for (const [name, make] of runs) {
    const r = await profileScene(make());
    const top = Object.entries(r.sections).sort((a, b) => b[1].ms - a[1].ms).slice(0, 6)
      .map(([k, v]) => `${k} ${(v.ms / r.steps).toFixed(3)}`).join(', ');
    console.log(`${name.padEnd(18)} parts ${String(r.parts).padStart(4)}  movers ${String(r.movers).padStart(3)}  ${r.msPerStep.toFixed(3)} ms/step  | ${top}`);
  }
  console.log('(ms of work per world step of 1/60 s; at 60 pictures a second the page has about 16 ms for everything)');
}
