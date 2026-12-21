// 0.59: tunnels and bridges. A road drawn over water gets a bridge: a short one on piers over a stream, a long one
// with two towers and cables over a river, high enough for boats under its middle. A road drawn through a hill goes
// into a tunnel (scene roads carry tunnel: true; addRoad sets it by itself where the hill is high, or as asked).
// Eight new parts (tanker truck, car carrier, motorcycle, camper van, guardrail, traffic cones, road sign gantry,
// highway lamp), a "Tunnels and bridges" pack and example. Scenes without bridges or tunnels are unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';
// 0.79: the packs hold the resized parts (name@2, docs/size-chart.md) where there is one
const now = ref => { for (let v = 9; v > 1; v--) { try { readFileSync(new URL(`../../parts/${ref}@${v}/part.js`, import.meta.url)); return `${ref}@${v}`; } catch { /* no such version */ } } return `${ref}@1`; };

const { metaCheck } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const S = await import(pathToFileURL(resolve(root, 'engine/roads/spans.js')).href);
const mod = async ref => import(pathToFileURL(resolve(root, `parts/${ref}/part.js`)).href);
const pack = n => JSON.parse(readFileSync(resolve(root, `packs/${n}/pack.json`), 'utf8')).parts.map(p => typeof p === 'string' ? p : p.ref);

const NEW = ['tanker-truck', 'car-carrier', 'motorcycle', 'camper-van', 'guardrail', 'traffic-cones', 'highway-sign', 'highway-lamp'];
const VEHICLES = ['tanker-truck', 'car-carrier', 'motorcycle', 'camper-van'];

// A river (x 20..27) and a stream (x 34..35) running north to south, and a hill at the west end
function riverScene({ roads = [], movers = [], hill = true, river = [20, 28], stream = [34, 36] } = {}) {
  const water = [];
  for (let z = 0; z < 30; z++) {
    for (let x = river[0]; x < river[1]; x++) water.push([x, z]);
    for (let x = stream[0]; x < stream[1]; x++) water.push([x, z]);
  }
  return { engine: '0.53', seed: 3, ground: { width: 44, depth: 30, ...(hill ? { heights: { hills: [{ at: [9, 15], radius: 6, height: 5 }] } } : {}),
    terrain: { seed: 1, mountains: [], sea: { side: 'none', size: 4 }, water }, roads }, parts: [], movers };
}
const across = (extra = {}) => ({ from: [1, 15], to: [43, 15], width: 2, ...extra });

test('spans: a long bridge over the river, a short one over the stream, a tunnel through the hill', async () => {
  const e = makeEngine(); await e.loadScene(riverScene({ roads: [across({ tunnel: true })] }));
  assert.deepEqual(e.brokenList(), []);
  const sp = e.roadSpans;
  const bridges = sp.filter(s => s.kind === 'bridge'), tunnels = sp.filter(s => s.kind === 'tunnel');
  assert.equal(bridges.length, 2);
  assert.equal(tunnels.length, 1);
  const long = bridges.find(s => s.long), short = bridges.find(s => !s.long);
  assert.ok(long && long.i0 === 20 && long.i1 === 27, 'the river bridge spans the river');
  assert.ok(short && short.i0 === 34 && short.i1 === 35, 'the stream bridge spans the stream');
  assert.ok(S.bridgeSupports(long).some(p => p.kind === 'tower'), 'the long bridge has towers');
  assert.ok(!S.bridgeSupports(short).some(p => p.kind === 'tower'), 'the short one only piers');
  const t = tunnels[0];
  assert.ok(t.a0 > 1 && t.a1 < 18 && t.a1 - t.a0 >= 4, `the tunnel is inside the hill (${t.a0}..${t.a1})`);
  // The road is smooth all along: no step bigger than a gentle slope
  let prev = e.roadHeightAt(1, 15.5), steep = 0;
  for (let a = 1.1; a <= 43; a += 0.1) { const y = e.roadHeightAt(a, 15.5); steep = Math.max(steep, Math.abs(y - prev) / 0.1); prev = y; }
  assert.ok(steep < 1.2, `no steep step (${steep.toFixed(2)})`);
  assert.ok(e.roadHeightAt(24, 15.5) > long.water + 1, 'the deck stands well over the river in the middle');
  assert.ok(e.inTunnelAt(9, 15.5) && !e.inTunnelAt(1.5, 15.5) && !e.inTunnelAt(24, 15.5));
  assert.ok(e.roadHeightAt(9, 15.5) < 2.5, 'the road goes through the hill, not over it');
});

test('addRoad: bridges over water from land to land, a tunnel by itself through a high hill, or as asked', async () => {
  const e = makeEngine(); await e.loadScene(riverScene());
  const r = e.addRoad({ gx: 1, gz: 15 }, { gx: 43, gz: 15 }, 2);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.bridges, 2);
  assert.equal(r.tunnels, 1, 'the hill is high enough for a tunnel by itself');
  assert.equal(e.serialize().ground.roads[0].tunnel, true);
  // Over the hill when asked not to tunnel
  const f = makeEngine(); await f.loadScene(riverScene());
  const q = f.addRoad({ gx: 1, gz: 15 }, { gx: 18, gz: 15 }, 2, { tunnel: false });
  assert.equal(q.ok, true);
  assert.ok(!q.tunnels && !('tunnel' in f.serialize().ground.roads[0]));
  assert.ok(f.roadHeightAt(9, 15.5) > 3, 'it climbs the hill');
  // A road that ends in the water, or a river too wide, is refused
  const g = makeEngine(); await g.loadScene(riverScene({ hill: false, river: [4, 30] }));
  assert.equal(g.addRoad({ gx: 1, gz: 15 }, { gx: 24, gz: 15 }, 2).code, 'onWater', 'ends in the water');
  assert.equal(g.addRoad({ gx: 1, gz: 15 }, { gx: 33, gz: 15 }, 2).code, 'onWater', '26 cells of water is too far');
  assert.equal(g.serialize().ground.roads.length, 0);
});

test('roads and rails cannot cross on a bridge or in a tunnel; they can cross either side', async () => {
  const e = makeEngine(); await e.loadScene(riverScene({ roads: [across({ tunnel: true })] }));
  assert.equal(e.addRoad({ gx: 24, gz: 3 }, { gx: 24, gz: 28 }, 2).code, 'onWater', 'along the river');
  assert.equal(e.addRoad({ gx: 9, gz: 3 }, { gx: 9, gz: 28 }, 2, { tunnel: false }).code, 'spanCrossing', 'across the tunnel');
  assert.equal(e.addRoad({ gx: 31, gz: 3 }, { gx: 31, gz: 28 }, 2).ok, true, 'between the bridges is fine');
});

test('a tunnel flag keeps through save, cut and replay; scenes without one are unchanged', async () => {
  const e = makeEngine(); await e.loadScene(riverScene());
  e.addRoad({ gx: 1, gz: 15 }, { gx: 43, gz: 15 }, 2, { tunnel: true });
  e.step(10);
  const saved = e.serialize();
  assert.equal(saved.ground.roads[0].tunnel, true);
  const log = JSON.parse(JSON.stringify(e.replayLog()));
  const f = makeEngine();
  const res = await f.replay(log);
  assert.equal(res.ok, true);
  assert.deepEqual(f.serialize(), saved);
  const g = makeEngine(); await g.loadScene(saved);
  assert.equal(g.roadSpans.filter(s => s.kind === 'tunnel').length, 1);
  // Every example made before 0.59 has no bridges or tunnels and no tunnel flags
  for (const file of readdirSync(resolve(root, 'scenes')).filter(f => f.endsWith('.scene.json') && !f.startsWith('bridges-and-tunnels'))) {
    const s = JSON.parse(readFileSync(resolve(root, 'scenes', file), 'utf8'));
    assert.ok(!(s.ground.roads || []).some(r => 'tunnel' in r), `${file} has no tunnel flags`);
    if (!(s.ground.roads || []).length) continue;
    const h = makeEngine(); await h.loadScene(s);
    assert.equal(h.roadSpans.length, 0, `${file} has no spans`);
  }
});

test('vehicles drive over the bridges and out of sight through the tunnel', async () => {
  const movers = [{ id: 'c1', part: 'car-basic@2', at: [3, 15.5] }, { id: 'c2', part: 'bus-basic@2', at: [40, 14.5] }];
  const e = makeEngine(); await e.loadScene(riverScene({ roads: [across({ tunnel: true }), { from: [1, 2], to: [1, 28], width: 2 }, { from: [43, 2], to: [43, 28], width: 2 }, { from: [1, 2], to: [43, 2], width: 2 }], movers }));
  let hidden = 0, high = 0, n = 0, wet = 0;
  for (let i = 0; i < 20 * 200; i++) {
    e.stepTraffic(0.05);
    for (const m of e.moversState()) {
      n++;
      if (m.hidden) { hidden++; assert.ok(e.inTunnelAt(m.pos.x, m.pos.z) || e.roadSpans.some(s => s.kind === 'tunnel'), 'hidden only in a tunnel'); }
      const sp = S.spanAt(e.roadSpans, m.pos.x, m.pos.z);
      if (sp && sp.kind === 'bridge' && m.pos.x > sp.i0 + 0.5 && m.pos.x < sp.i1 + 0.5) { high++; if (e.roadHeightAt(m.pos.x, m.pos.z) <= sp.water + 0.3) wet++; }
    }
  }
  assert.ok(hidden > 0, 'someone went through the tunnel');
  assert.ok(hidden / n < 0.5, 'and came out again');
  assert.ok(high > 0, 'someone crossed a bridge');
  assert.equal(wet, 0, 'always above the water on a bridge');
});

test('boats pass under the middle of a long bridge but not under a low one or through its towers', async () => {
  const e = makeEngine(); await e.loadScene(riverScene({ hill: false, roads: [across()] }));
  const wg = e.waterGrid, w = 44;
  const long = e.roadSpans.find(s => s.long);
  const tower = S.bridgeSupports(long).find(p => p.kind === 'tower');
  const mid = Math.floor((long.i0 + long.i1 + 1) / 2);
  assert.equal(wg.water[15 * w + mid], 1, 'open water under the middle of the long bridge');
  assert.equal(wg.water[15 * w + Math.floor(tower.a)], 0, 'no boats through a tower');
  assert.equal(wg.water[15 * w + 34], 0, 'no boats under the low stream bridge');
  assert.equal(wg.water[5 * w + 34], 1, 'the stream elsewhere is still water');
  // A boat sailing up the river gets past the bridge
  const f = makeEngine(); await f.loadScene(riverScene({ hill: false, roads: [across()], movers: [{ id: 'b1', part: 'sail-boat@2', at: [23.5, 3] }] }));
  let maxZ = 0;
  for (let i = 0; i < 20 * 240; i++) { f.stepTraffic(0.05); const b = f.moversState().find(m => m.id === 'b1'); if (b) maxZ = Math.max(maxZ, b.pos.z); }
  assert.ok(maxZ > 18, `the boat sails on past the bridge (${maxZ.toFixed(1)})`);
});

test('bridge and tunnel structures are built and their lamps light at night', async () => {
  const e = makeEngine(); await e.loadScene(riverScene({ roads: [across({ tunnel: true })] }));
  const g = e.roadStructures;
  assert.ok(g && g.children.length >= 2);
  const names = new Set(g.children.map(c => c.name));
  assert.ok(names.has('road-structure') && names.has('tunnel-openings'));
  const lamp = () => g.children.map(c => c.material).find(m => m.emissive && m.emissive.getHex() !== 0);
  assert.ok(lamp());
  e.clock.set(12); e.step(2);
  assert.equal(lamp().emissiveIntensity, 0, 'off by day');
  e.clock.set(22); e.step(2);
  assert.ok(lamp().emissiveIntensity > 1, 'on at night');
  // No structures on a plain map
  const f = makeEngine(); await f.loadScene({ engine: '0.53', seed: 1, ground: { width: 20, depth: 20, roads: [{ from: [2, 10], to: [18, 10], width: 2 }] }, parts: [], movers: [] });
  assert.ok(!f.roadStructures || f.roadStructures.children.length === 0);
});

test('the eight new parts pass the contract and are frozen; the vehicles fit their footprint', async () => {
  const frozen = JSON.stringify(JSON.parse(readFileSync(resolve(root, 'parts/frozen.json'), 'utf8')));
  for (const ref of NEW) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.ok(metaCheck(m).ok, ref);
    assert.ok(frozen.includes(`"${ref}@1"`), `${ref} is frozen`);
  }
  for (const ref of VEHICLES) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.equal(m.kind, 'mover', ref);
    assert.ok(m.travel === undefined || m.travel === 'road', `${ref} drives on roads`);
    assert.ok(m.footprint[0] <= 2 && m.footprint[1] <= 4);
  }
});

test('packs: a Tunnels and bridges pack, and today gains the motorcycle and the tanker', () => {
  const index = JSON.parse(readFileSync(resolve(root, 'packs/index.json'), 'utf8'));
  assert.ok(index.packs.includes('roads'));
  for (const ref of NEW) assert.ok(pack('roads').includes(now(ref)), `roads has ${ref}`);
  for (const ref of ['motorcycle@2', 'tanker-truck@2']) assert.ok(pack('today').includes(ref));
  for (const n of ['joseon', 'medieval']) for (const ref of NEW) assert.ok(!pack(n).includes(now(ref)), `${n} has no ${ref}`);
});

test('the Tunnels and bridges example loads whole and its traffic crosses both bridges and the tunnel', async () => {
  const s = readScene('bridges-and-tunnels');
  const e = makeEngine(); await e.loadScene(s);
  assert.deepEqual(e.brokenList(), []);
  const out = e.serialize();
  assert.equal(out.parts.length, s.parts.length);
  assert.equal(out.movers.length, s.movers.length);
  const sp = e.roadSpans;
  assert.ok(sp.some(x => x.kind === 'bridge' && x.long) && sp.some(x => x.kind === 'bridge' && !x.long) && sp.some(x => x.kind === 'tunnel'));
  const crossed = new Set(), tunnelled = new Set();
  for (let i = 0; i < 10 * 240; i++) {
    e.stepTraffic(0.1);
    for (const m of e.moversState()) {
      if (m.travel !== 'road') continue;
      if (m.hidden) tunnelled.add(m.id);
      const b = S.spanAt(sp, m.pos.x, m.pos.z);
      if (b && b.kind === 'bridge') crossed.add(m.id);
    }
  }
  assert.ok(crossed.size >= 6, `many vehicles cross a bridge (${crossed.size})`);
  assert.ok(tunnelled.size >= 3, `several go through the tunnel (${tunnelled.size})`);
  const app = readFileSync(resolve(root, 'app/app.js'), 'utf8');
  assert.ok(app.includes("'bridges-and-tunnels'"));
  assert.ok(readFileSync(resolve(root, 'index.html'), 'utf8').includes('value="bridges-and-tunnels"'));
});

test('vehicles in scenes without bridges or tunnels drive exactly as in 0.58', async () => {
  // 0.73: people keep to pavements and crosswalks, so one walker (or a vehicle waiting for one) is elsewhere at the end; the rest is as before
  // 0.77: a walker along the road keeps to the kerb and is passed, so the bus and a car are a hundredth of a cell on
  // 0.79: vehicles are their true size (name@2, docs/size-chart.md), start clear of crossings and wait for room past one, so the road vehicles end elsewhere; aircraft are as before
  const was = {
    'city-hall-square': 'bus-1:23.44,17.12 car-1:23.50,10.87 car-2:26.41,17.53',
    airport: 'airliner-1:24.04,12.79 airliner-2:16.75,22.62 helicopter-1:10.20,16.33 tug-1:11.99,12.50 tug-2:11.88,21.50 bus-1:15.18,20.50 taxi-1:3.75,21.50 car-1:1.00,21.69',
  };
  for (const [name, line] of Object.entries(was)) {
    const e = makeEngine(); await e.loadScene(readScene(name));
    for (let i = 0; i < 600; i++) e.stepTraffic(1 / 20);
    const ms = e.moversState().filter(m => m.pos);
    assert.ok(ms.every(m => !m.hidden));
    assert.equal(ms.map(m => `${m.id}:${m.pos.x.toFixed(2)},${m.pos.z.toFixed(2)}`).join(' '), line, name);
  }
});

// Fixes from the first try on a phone (still 0.59)
test('a road drawn a cell short of the next one on its line joins it, so cars drive off the bridge', async () => {
  const e = makeEngine(); await e.loadScene(riverScene({ hill: false }));
  for (const [a, b] of [[2, 18], [19, 30], [31, 42]]) assert.equal(e.addRoad({ gx: a, gz: 15 }, { gx: b, gz: 15 }, 2).ok, true);
  assert.deepEqual(e.serialize().ground.roads, [{ from: [2, 15], to: [42, 15], width: 2 }]);
  assert.equal((await e.place('car-basic@2', { gx: 24, gz: 15 }, {})).ok, true);
  let lo = 99, hi = -99;
  for (let i = 0; i < 2400; i++) { e.stepTraffic(0.05); const p = e.moversState()[0].pos; lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); }
  assert.ok(lo < 18 && hi > 30, `the car leaves the bridge (${lo.toFixed(1)}..${hi.toFixed(1)})`);
  // Two cells apart they stay apart; across the line, a road a cell short of another one reaches it as a T
  const f = makeEngine(); await f.loadScene(riverScene({ hill: false, river: [60, 60], stream: [60, 60] }));
  f.addRoad({ gx: 2, gz: 15 }, { gx: 10, gz: 15 }, 2); f.addRoad({ gx: 12.5, gz: 15 }, { gx: 18, gz: 15 }, 2);
  assert.equal(f.serialize().ground.roads.length, 2);
  f.addRoad({ gx: 30, gz: 4 }, { gx: 30, gz: 26 }, 2);
  assert.equal(f.addRoad({ gx: 20, gz: 15 }, { gx: 28, gz: 15 }, 2).ok, true);
  assert.ok(f.serialize().ground.roads.some(r => r.from[1] === 15 && r.to[0] === 30), 'reaches the middle of the road across');
});

test('dead ends are round: the last cells are not painted and a round cap lies there, colored like the road', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.53', seed: 3, ground: { width: 30, depth: 20, roads: [{ from: [3, 10], to: [25, 10], width: 2 }, { from: [12.5, 10], to: [12.5, 2], width: 3 }, { from: [20.5, 0], to: [20.5, 10], width: 1 }] }, parts: [], movers: [] });
  assert.deepEqual(e.roadEnds.map(c => [c.axis, c.end, c.dir]).sort(), [['x', 25, 1], ['x', 3, -1], ['z', 2, -1]].sort());
  assert.equal(e.groundKindAt(3, 9), 'grass'); assert.equal(e.groundKindAt(4, 9), 'road');
  assert.equal(e.groundKindAt(24, 10), 'grass'); assert.equal(e.groundKindAt(23, 10), 'road');
  assert.equal(e.groundKindAt(12, 2), 'grass'); assert.equal(e.groundKindAt(13, 3), 'grass'); assert.equal(e.groundKindAt(12, 4), 'road');
  assert.equal(e.groundKindAt(20, 0), 'road', 'a road to the edge of the ground keeps its square end');
  const mesh = e.roadEndMesh, uv = mesh.geometry.attributes.cellUv.array, n = mesh.geometry.attributes.normal.array;
  for (let i = 0; i < uv.length; i += 2) assert.equal(e.groundKindAt(Math.floor(uv[i] * 30), Math.floor(uv[i + 1] * 20)), 'road');
  for (let i = 1; i < n.length; i += 3) assert.ok(n[i] > 0.99, 'the caps face up');
  // Erasing the road gives the cells back
  e.removeRoadAt({ gx: 12.5, gz: 3 }, 'segment');
  assert.equal(e.groundKindAt(12, 4), 'grass');
  assert.equal(e.roadEnds.length, 2);
});

test('guardrails join into one rail: in a row, round a corner and on a slant', async () => {
  const e = makeEngine(); await e.loadScene(riverScene({ hill: false, river: [60, 60], stream: [60, 60] }));
  const sides = id => e.describe({ kind: 'part', id }).joins.sides.slice().sort();
  const at = (x, z) => e.serialize().parts.find(p => p.at[0] === x && p.at[1] === z).id;
  await e.placeRow('guardrail@2', { gx: 2.5, gz: 2.5 }, { gx: 6.5, gz: 2.5 });
  await e.placeRow('guardrail@2', { gx: 6.5, gz: 3.5 }, { gx: 6.5, gz: 5.5 }, {}, 90);
  assert.deepEqual(sides(at(2, 2)), ['+x']);
  assert.deepEqual(sides(at(4, 2)), ['+x', '-x']);
  assert.deepEqual(sides(at(6, 2)), ['+z', '-x']);
  await e.placeRow('guardrail@2', { gx: 10.5, gz: 10.5 }, { gx: 14.5, gz: 14.5 });
  assert.deepEqual(sides(at(10, 10)), ['+x+z']);
  assert.deepEqual(sides(at(12, 12)), ['+x+z', '-x-z']);
  // A corner neighbor that is already joined through a side cell is not joined twice
  assert.ok(!sides(at(6, 3)).includes('-x-z'));
  assert.deepEqual(e.brokenList(), []);
  // In the part's own frame: a turned guardrail is told of its corners turned too
  const g = await mod('guardrail@2');
  const THREE = await import(pathToFileURL(resolve(root, 'vendor/three.module.min.js')).href);
  const ctx = j => ({ THREE, mat: () => new THREE.MeshStandardMaterial(), joins: j });
  const arms = j => g.build(ctx(j), {}).children.filter(c => c.isGroup).length;
  assert.equal(arms({}), 2);
  assert.equal(arms({ px: true }), 2);
  assert.equal(arms({ px: true, nx: true, pz: true }), 3);
  assert.equal(arms({ pxpz: true, nxnz: true }), 2);
  assert.equal(metaCheck({ name: 'x', version: 1, footprint: [1, 1], maxHeight: 1, joinsDiagonal: true }).ok, false);
});
