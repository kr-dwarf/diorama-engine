// The big land example (0.66): node tools/big-land.mjs writes scenes/big-land.scene.json.
// A 2000 x 2000 ground with mountains to the north, the sea to the south and a lake, four towns joined by long
// roads, farms and forests between them, and cars, buses and people in every town. Every part in it is a plain,
// generic one from the engine's own packs. The file is written in the short form (format 0.9, engine/core/scene.js).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compactScene, sceneText } from '../engine/core/scene.js';
import { makeRng } from '../engine/core/rng.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifests = JSON.parse(readFileSync(join(root, 'parts/manifests.json'), 'utf8')).parts;
const foot = ref => { const m = manifests[ref]; if (!m) throw new Error('no part ' + ref); return m.footprint; };

const W = 2000, D = 2000;
const rng = makeRng(2026);
const pick = list => list[Math.floor(rng() * list.length)];
const used = new Uint8Array(W * D);
const mark = (x, z, w, d) => { for (let b = z; b < z + d; b++) for (let a = x; a < x + w; a++) if (a >= 0 && b >= 0 && a < W && b < D) used[b * W + a] = 1; };
const free = (x, z, w, d) => {
  if (x < 1 || z < 1 || x + w > W - 1 || z + d > D - 1) return false;
  for (let b = z; b < z + d; b++) for (let a = x; a < x + w; a++) if (used[b * W + a]) return false;
  return true;
};

const scene = {
  engine: '0.8', seed: 66,
  ground: {
    width: W, depth: D, cell: 1, tiles: [], roads: [],
    terrain: {
      seed: 66,
      mountains: [
        { at: [260, 180], peaks: 4, height: 11, spread: 40, seed: 1 },
        { at: [700, 150], peaks: 3, height: 9, spread: 36, seed: 2 },
        { at: [1150, 200], peaks: 5, height: 12, spread: 40, seed: 3 },
        { at: [1650, 160], peaks: 3, height: 10, spread: 38, seed: 4 },
      ],
      sea: { side: 'south', size: 40 },
      water: [],
    },
  },
  systems: { clock: { start: '07:40', speed: 120 }, season: { current: 'summer' }, weather: { type: 'clear', intensity: 0.6 }, traffic: { green: 8 } },
  parts: [], movers: [],
};

// Mountains and the sea stay clear of building: rows 0 to 420 and from 1900 down
mark(0, 0, W, 420);
mark(0, 1900, W, 100);
// The lake, 60 x 60 cells
for (let z = 640; z < 700; z++) for (let x = 1460; x < 1520; x++) {
  const dx = x - 1489.5, dz = z - 669.5;
  if (dx * dx + dz * dz < 29 * 29) scene.ground.terrain.water.push([x, z]);
}
mark(1450, 630, 80, 80);

// Roads: three long ones across the land, and four roads round and through each town
const road = (from, to, width) => {
  scene.ground.roads.push({ from, to, width });
  const [x0, z0] = from, [x1, z1] = to;
  mark(Math.min(x0, x1) - 2, Math.min(z0, z1) - 2, Math.abs(x1 - x0) + width + 4, Math.abs(z1 - z0) + width + 4);
};
road([60, 1000], [1940, 1000], 3);
road([1000, 460], [1000, 1860], 3);
road([200, 1600], [1800, 1600], 3);
const towns = [[500, 1000], [1500, 1000], [1000, 1600], [1000, 600]];
const S = 70; // half a town's side
for (const [cx, cz] of towns) {
  road([cx - S, cz - S], [cx + S, cz - S], 2);
  road([cx - S, cz + S], [cx + S, cz + S], 2);
  road([cx - S, cz - S], [cx - S, cz + S], 2);
  road([cx + S, cz - S], [cx + S, cz + S], 2);
}

const ids = new Map();
const place = (ref, x, z, params = {}) => {
  const [fw, fd] = foot(ref);
  if (!free(x, z, fw, fd)) return false;
  mark(x, z, fw, fd);
  const base = ref.split('@')[0], n = (ids.get(base) || 0) + 1;
  ids.set(base, n);
  scene.parts.push({ id: `${base}-${n}`, part: ref, at: [x, z], rotate: 0, params });
  return true;
};

// Towns: houses and shops in rows along the roads, a school, lamps and trees
for (const [ti, [cx, cz]] of towns.entries()) {
  const x0 = cx - S + 4, z0 = cz - S + 4, x1 = cx + S - 4, z1 = cz + S - 4;
  for (let z = z0; z < z1; z += 9) for (let x = x0; x < x1; x += 7) {
    if (Math.abs(z - cz) < 6 || Math.abs(x - cx) < 6) continue;
    const r = rng();
    if (r < 0.12) place('shop-basic@2', x, z, { color: Math.floor(rng() * 4), awning: Math.floor(rng() * 3) });
    else if (r < 0.16) place('convenience-store@1', x, z, {});
    else if (r < 0.2) place('apartment-block@1', x, z, {});
    else place('house-basic@3', x, z, { floors: rng() < 0.4 ? 2 : 1, roof: Math.floor(rng() * 3), chimney: rng() < 0.7 ? 1 : 0 });
    place(pick(['tree-basic@1', 'maple-tree@1', 'ginkgo@1']), x + 4, z + 5, {});
  }
  place('school@1', cx + 8, cz + 8, { color: ti % 4 });
  place('playground@1', cx - 16, cz + 8, {});
  for (let k = -S + 6; k < S - 6; k += 12) { place('streetlamp@1', cx + k, cz - S + 3, {}); place('streetlamp@1', cx + k, cz + S + 3, {}); }
  place('bus-stop@1', cx - S + 3, cz - 20, { color: ti % 3 });
  place('bus-stop@1', cx + S + 3, cz + 20, { color: (ti + 1) % 3 });
}

// Farms between the towns: a farmhouse, a garden, straw and a windmill or a wind turbine
const farms = [[250, 1250], [760, 1250], [1250, 1300], [1720, 1300], [260, 760], [1260, 800], [1700, 760], [600, 1780], [1400, 1780]];
for (const [fx, fz] of farms) {
  place('house-basic@3', fx, fz, { floors: 1, roof: 1, chimney: 1 });
  for (let i = 0; i < 6; i++) place('vegetable-garden@1', fx + 8 + (i % 3) * 5, fz + Math.floor(i / 3) * 5, {});
  place('straw-stack@1', fx - 4, fz + 6, {});
  place(rng() < 0.5 ? 'windmill@1' : 'wind-turbine@1', fx + 26, fz - 2, {});
}

// Forests: patches of pine, birch, oak and fir trees
const kinds = ['pine-tree@1', 'birch@1', 'oak-tree@1', 'fir-tree@1', 'tree-basic@1'];
const patches = [[200, 520, 160], [620, 520, 120], [1250, 520, 140], [1760, 560, 150], [300, 1420, 110], [760, 1440, 100], [1260, 1440, 110], [1720, 1440, 120], [130, 1800, 90], [1880, 1800, 80], [1880, 1150, 90], [120, 1150, 90]];
for (const [px, pz, r] of patches) {
  const kind = pick(kinds), other = pick(kinds);
  for (let k = 0; k < r * r * 0.05; k++) {
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * r;
    const x = Math.round(px + Math.cos(a) * d), z = Math.round(pz + Math.sin(a) * d);
    place(rng() < 0.8 ? kind : other, x, z, {});
  }
}

// Movers: cars, buses and a truck on each town's roads and the long roads, people in every town, boats on the lake
let mn = 0;
const mover = (part, at, params = {}, extra = {}) => scene.movers.push({ id: `${part.split('@')[0]}-${++mn}`, part, at, params, ...extra });
for (const [ti, [cx, cz]] of towns.entries()) {
  for (let i = 0; i < 6; i++) mover('car-basic@1', [cx - S + 10 + i * 20 + 0.5, cz - S + 0.5], { color: (i + ti) % 6, style: i % 2 });
  mover('bus-basic@1', [cx + S + 0.5, cz - 30 + 0.5], { color: ti % 4 });
  mover('bus-basic@1', [cx - 30 + 0.5, cz + S + 0.5], { color: (ti + 2) % 4 });
  mover('truck-basic@1', [cx - S + 0.5, cz + 10 + 0.5], { color: ti % 5, cab: 0 });
}
for (let i = 0; i < 8; i++) mover(i % 3 ? 'car-basic@1' : 'truck-basic@1', [200 + i * 220 + 0.5, 1000.5], { color: i % 5 });
for (let i = 0; i < 4; i++) mover('car-basic@1', [1000.5, 700 + i * 300 + 0.5], { color: (i + 2) % 6 });
const homes = scene.parts.filter(p => p.part === 'house-basic@3');
for (const [ti, [cx, cz]] of towns.entries()) {
  const near = homes.filter(h => Math.abs(h.at[0] - cx) < S && Math.abs(h.at[1] - cz) < S);
  for (let i = 0; i < 18; i++) {
    const h = near[(i * 7) % near.length];
    const child = i % 6 === 5;
    mover(child ? 'child@2' : 'person-basic@2', [h.at[0] + 1.5, h.at[1] + 4.5], {}, { home: h.id });
  }
}
mover('boat-basic@1', [1480.5, 660.5], { style: 1, color: 2 });
mover('boat-basic@1', [1500.5, 680.5], { style: 0, color: 1 });
mover('plane-basic@1', [1000.5, 1000.5], { color: 0 });

writeFileSync(join(root, 'scenes/big-land.scene.json'), sceneText(compactScene(scene)) + '\n');
console.log(`big-land: ${scene.parts.length} parts, ${scene.movers.length} movers, ${scene.ground.roads.length} roads`);
