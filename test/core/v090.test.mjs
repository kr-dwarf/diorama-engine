// 0.90: bigger examples. Five theme examples and the small town grow to 64 x 48 with the old scene in one corner,
// the theme city to 128 x 96, and a new big city is 192 x 128; all on one road network with bus lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readExample, OLD_SCENES } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const read = p => readFileSync(resolve(root, p), 'utf8');
const Z = await imp('engine/core/zones.js');
const { createI18n } = await imp('app/i18n.js');
const GROWN = { airport: [64, 48], 'army-base': [64, 48], 'fantasy-glade': [64, 48], 'world-square': [64, 48], 'city-hall-square': [64, 48], 'small-town': [64, 48], 'theme-city': [128, 96] };

// One road network: every road cell (crosswalks and crossing boxes count) reaches every other
function roadParts(e, W, D) {
  const isRoad = (x, z) => { const k = e.walkAt(x + 0.5, z + 0.5); return !!k && ['road', 'crosswalk', 'box'].includes(k.kind); };
  const seen = new Uint8Array(W * D), parts = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (seen[z * W + x] || !isRoad(x, z)) continue;
    let n = 0; const q = [[x, z]]; seen[z * W + x] = 1;
    while (q.length) {
      const [a, b] = q.pop(); n++;
      for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (c >= 0 && d >= 0 && c < W && d < D && !seen[d * W + c] && isRoad(c, d)) { seen[d * W + c] = 1; q.push([c, d]); }
    }
    parts.push(n);
  }
  return parts;
}

for (const [name, [W, D]] of Object.entries(GROWN)) {
  test(`${name}: grown to ${W} x ${D} round the old scene, one road network, homes, people and bus lines`, async () => {
    const s = readExample(name), old = JSON.parse(readFileSync(resolve(OLD_SCENES, `${name}.scene.json`), 'utf8'));
    assert.equal(s.ground.width, W);
    assert.equal(s.ground.depth, D);
    // The old scene is all there, moved by the same offset
    const shift = [s.parts.find(p => p.id === old.parts[0].id).at[0] - old.parts[0].at[0], s.parts.find(p => p.id === old.parts[0].id).at[1] - old.parts[0].at[1]];
    for (const p of [...old.parts, ...old.movers]) {
      const q = [...s.parts, ...s.movers].find(x => x.id === p.id);
      assert.ok(q, `${name}: ${p.id}`);
      assert.equal(q.part, p.part);
      if (old.parts.includes(p)) assert.deepEqual(q.at, [p.at[0] + shift[0], p.at[1] + shift[1]], `${name}: ${p.id}`);
    }
    assert.ok(s.parts.length > old.parts.length * 2, `${name}: ${s.parts.length} parts`);
    const e = makeEngine();
    const r = await e.loadScene(s);
    assert.equal(r.skipped || 0, 0);
    assert.equal(e.brokenList().length, 0);
    assert.equal(roadParts(e, W, D).length, 1, `${name}: one road network`);
    const homes = e.placesState().filter(pl => pl.does.includes('home'));
    assert.ok(homes.length >= 6, `${name}: ${homes.length} homes`);
    const stops = e.placesState().filter(pl => pl.does.includes('wait'));
    assert.ok(stops.length >= 3, `${name}: ${stops.length} stops`);
    assert.ok(e.busLines().length >= 1, `${name}: bus lines`);
    const lim = Z.moverLimits(W, D);
    assert.ok(e.peopleCount >= 15 && e.peopleCount <= lim.people, `${name}: ${e.peopleCount} people`);
    // Buses run: in two minutes each bus has moved
    const at = new Map(e.moversState().filter(m => /^bus-basic/.test(m.part)).map(m => [m.id, [m.pos.x, m.pos.z]]));
    assert.ok(at.size >= 1);
    for (let i = 0; i < 4; i++) e.step(60 * 30);
    let moved = 0;
    for (const m of e.moversState()) { const a = at.get(m.id); if (a && Math.hypot(m.pos.x - a[0], m.pos.z - a[1]) > 1) moved++; }
    assert.ok(moved >= 1, `${name}: buses move`);
  });
}

test('the small town has the police car, the tow truck and the moving truck', () => {
  const s = readExample('small-town');
  for (const ref of ['police-car@1', 'tow-truck@1', 'moving-truck@1']) assert.ok(s.movers.some(m => m.part === ref), ref);
  assert.ok(s.parts.filter(p => p.part === 'bus-stop@2').length >= 5);
});

test('the big city: 192 x 128, every theme, one road network and several bus lines', async () => {
  const s = readExample('big-city');
  assert.equal(s.ground.width, 192);
  assert.equal(s.ground.depth, 128);
  const refs = new Set(s.parts.map(p => p.part));
  for (const ref of ['airport-terminal@2', 'barracks@2', 'wizard-tower@1', 'yurt@1', 'city-hall@3', 'timber-house@1', 'stone-pagoda@1', 'glass-tower@2', 'beach-hut@1', 'villa@1']) assert.ok(refs.has(ref), ref);
  const theme = readExample('theme-city');
  for (const p of theme.parts) assert.ok(s.parts.some(q => q.id === p.id && q.part === p.part && q.at[0] === p.at[0] && q.at[1] === p.at[1]), p.id);
  const e = makeEngine();
  const r = await e.loadScene(s);
  assert.equal(r.skipped || 0, 0);
  assert.equal(e.brokenList().length, 0);
  assert.equal(roadParts(e, 192, 128).length, 1);
  assert.ok(e.busLines().length >= 3);
  assert.ok(e.placesState().filter(pl => pl.does.includes('wait')).length >= 12);
});

test('a mid-sized ground takes more movers and people; the old example size keeps 40 and 60', () => {
  assert.deepEqual(Z.moverLimits(28, 24), { movers: 40, people: 60 });
  assert.deepEqual(Z.moverLimits(64, 48), { movers: 40, people: 60 });
  assert.deepEqual(Z.moverLimits(128, 96), { movers: 49, people: 123 });
  assert.deepEqual(Z.moverLimits(192, 128), { movers: 98, people: 160 });
  assert.equal(Z.MID_MOVERS, 100);
  assert.equal(Z.MID_PEOPLE, 160);
});

test('the big city is in the example list with its name in both languages, and has its bundle', () => {
  assert.match(read('app/app.js'), /'theme-city', 'big-city', 'big-land'/);
  assert.match(read('index.html'), /<option value="big-city" data-i18n="example.big-city">/);
  for (const lang of ['en', 'ko']) assert.notEqual(createI18n(lang).t('example.big-city'), 'example.big-city');
  assert.ok(existsSync(resolve(root, 'bundles/big-city.parts.json')));
  assert.ok(existsSync(resolve(root, 'bundles/theme-city.parts.json')));
});
