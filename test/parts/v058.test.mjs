// 0.58: army base. Eleven parts (barracks, guard post, watchtower, field tent, sandbags, supply crates, obstacle
// course, army truck, scout car, tank, soldier), a new job (soldier), an "Army base" pack and example, and convoys:
// a road vehicle marked convoy keeps with the convoy vehicle in front of it, takes the same turns and waits for one
// that drops back. Vehicles that are not convoy vehicles drive exactly as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';
// 0.79: the packs hold the resized parts (name@2, docs/size-chart.md) where there is one
const now = ref => { for (let v = 9; v > 1; v--) { try { readFileSync(new URL(`../../parts/${ref}@${v}/part.js`, import.meta.url)); return `${ref}@${v}`; } catch { /* no such version */ } } return `${ref}@1`; };

const { metaCheck, JOBS } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const mod = async ref => import(pathToFileURL(resolve(root, `parts/${ref}/part.js`)).href);

const NEW = ['barracks', 'guard-post', 'watchtower', 'field-tent', 'sandbags', 'supply-crates', 'obstacle-course', 'military-truck', 'scout-car', 'tank', 'soldier'];
const VEHICLES = ['military-truck', 'scout-car', 'tank'];
const pack = n => JSON.parse(readFileSync(resolve(root, `packs/${n}/pack.json`), 'utf8')).parts.map(p => typeof p === 'string' ? p : p.ref);
const flat = () => ({ engine: '0.53', seed: 8, ground: { width: 22, depth: 22 }, parts: [], movers: [] });
function until(e, ok, max = 60 * 240) {
  for (let s = 0; s < max; s += 6) { e.step(6); if (ok(e)) return true; }
  return false;
}
const who = (e, part) => e.peopleState().filter(p => p.part === part);
const idOf = (e, part) => e.serialize().parts.find(p => p.part === part).id;

// A 3x3 road grid with three vehicles in a row on its bottom road
const roads = [3, 14, 25].flatMap(k => [{ from: [3, k], to: [25, k], width: 2 }, { from: [k, 3], to: [k, 25], width: 2 }]);
const grid = (parts, seed) => ({ engine: '0.8', seed, ground: { width: 30, depth: 30, roads }, parts: [],
  movers: [[11, 3.5], [8.5, 3.5], [6, 3.5]].map((at, i) => ({ id: `v${i}`, part: parts[i], at })) });
async function drive(parts, seed, secs = 240) {
  const e = makeEngine();
  await e.loadScene(grid(parts, seed));
  assert.deepEqual(e.brokenList(), []);
  let near = 0, n = 0, following = 0, tail = 0, last = null, sameTurns = true;
  const seen = [[], [], []];
  for (let i = 0; i < 20 * secs; i++) {
    e.stepTraffic(0.05);
    const ms = e.moversState();
    for (let k = 0; k < 3; k++) if (seen[k][seen[k].length - 1] !== ms[k].edge) seen[k].push(ms[k].edge);
    for (let k = 1; k < 3; k++) {
      if (Math.hypot(ms[k].pos.x - ms[k - 1].pos.x, ms[k].pos.z - ms[k - 1].pos.z) < 4.5) near++;
      if (ms[k].following) following++;
      n++;
    }
    if (last) tail += Math.hypot(ms[2].pos.x - last.x, ms[2].pos.z - last.z);
    last = { ...ms[2].pos };
  }
  // Each follower drives the roads of the vehicle in front of it, in the same order
  for (let k = 1; k < 3; k++) {
    const ahead = seen[k - 1], mine = seen[k];
    const start = ahead.indexOf(mine[1]);
    if (start < 0 || mine.slice(1, -1).some((ed, j) => ahead[start + j] !== ed)) sameTurns = false;
  }
  return { together: near / n, following: following / n, tail, sameTurns, seen };
}

test('the eleven new parts pass the contract and are frozen; soldier is a job that the base takes', async () => {
  const frozen = JSON.stringify(JSON.parse(readFileSync(resolve(root, 'parts/frozen.json'), 'utf8')));
  for (const ref of NEW) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.ok(metaCheck(m).ok, ref);
    assert.ok(frozen.includes(`"${ref}@1"`), `${ref} is frozen`);
  }
  assert.ok(JOBS.includes('soldier'));
  assert.equal((await mod('soldier@1')).meta.job, 'soldier');
  for (const ref of ['barracks', 'guard-post', 'watchtower', 'obstacle-course']) assert.ok((await mod(`${ref}@1`)).meta.jobs.includes('soldier'), `${ref} takes soldiers`);
  for (const ref of VEHICLES) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.equal(m.convoy, true, `${ref} drives in convoy`);
    assert.ok(m.travel === undefined || m.travel === 'road', `${ref} drives on roads`);
  }
});

test('meta: convoy is true on a road vehicle, nothing else', () => {
  const base = { name: 'x', version: 1, budget: 500, maxHeight: 0.5, footprint: [1, 2] };
  const car = { ...base, kind: 'mover', travel: 'road', speed: 2 };
  assert.ok(metaCheck({ ...car, convoy: true }).ok);
  assert.ok(metaCheck({ ...base, kind: 'mover', speed: 2, convoy: true }).ok, 'road is the default travel');
  assert.ok(!metaCheck({ ...car, convoy: 'yes' }).ok);
  assert.ok(!metaCheck({ ...car, travel: 'air', convoy: true }).ok, 'not a plane');
  assert.ok(!metaCheck({ ...car, travel: 'water', convoy: true }).ok, 'not a boat');
  assert.ok(!metaCheck({ ...base, convoy: true }).ok, 'not a static part');
});

test('a convoy keeps together and takes the same turns; the same cars on their own drift apart', async () => {
  for (const seed of [1, 2]) {
    const c = await drive(['military-truck@2', 'scout-car@2', 'tank@2'], seed);
    assert.ok(c.following > 0.95, `followers keep sight of the one in front (${c.following.toFixed(2)})`);
    assert.ok(c.together > 0.55, `close together most of the time (${c.together.toFixed(2)})`);
    assert.ok(c.sameTurns, `followers take the same roads (${JSON.stringify(c.seen)})`);
    assert.ok(c.seen[0].length >= 6, 'the column gets around, through several crossings');
    assert.ok(c.tail > 80, `the column keeps moving (${c.tail.toFixed(0)} cells)`);
    const p = await drive(['car-basic@2', 'car-basic@2', 'car-basic@2'], seed);
    assert.ok(p.together < 0.3, `plain cars go their own ways (${p.together.toFixed(2)})`);
    assert.equal(p.following, 0);
  }
});

test('vehicles that are not convoy vehicles drive exactly as in 0.57', async () => {
  // Positions after 30 s in two examples, recorded with the 0.57 engine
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
    assert.ok(ms.every(m => !('following' in m)), 'no convoy state on other vehicles');
    assert.equal(ms.map(m => `${m.id}:${m.pos.x.toFixed(2)},${m.pos.z.toFixed(2)}`).join(' '), line, name);
  }
});

test('soldiers drill at the barracks, stand guard at the guard post and train on the course', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('barracks@2', { gx: 2, gz: 2 })).ok);
  assert.ok((await e.place('guard-post@1', { gx: 10, gz: 2 })).ok);
  assert.ok((await e.place('obstacle-course@1', { gx: 14, gz: 2 })).ok);
  for (const [x, z] of [[4.5, 12.5], [8.5, 14.5], [12.5, 12.5], [16.5, 14.5], [6.5, 17.5]]) assert.ok((await e.place('soldier@1', { gx: x, gz: z })).ok);
  assert.deepEqual(e.brokenList(), []);
  const places = new Set(['barracks@2', 'guard-post@1', 'obstacle-course@1'].map(p => idOf(e, p)));
  e.clock.set(9.6);
  const at = new Set();
  until(e, e => {
    for (const p of who(e, 'soldier@1')) if (p.goal && p.goal.act === 'work' && places.has(p.goal.place) && p.state === 'do') at.add(p.goal.place);
    return at.size === places.size;
  });
  assert.equal(at.size, 3, 'soldiers at work out in front of all three');
});

test('packs: an Army base pack, and today and eighties gain a few army parts; old eras do not', () => {
  const index = JSON.parse(readFileSync(resolve(root, 'packs/index.json'), 'utf8'));
  assert.ok(index.packs.includes('military'));
  for (const ref of NEW) assert.ok(pack('military').includes(now(ref)), `military has ${ref}`);
  for (const n of ['today', 'eighties']) for (const ref of ['military-truck@2', 'soldier@1', 'guard-post@1']) assert.ok(pack(n).includes(ref), `${n} has ${ref}`);
  for (const n of ['joseon', 'medieval', 'future']) for (const ref of NEW) assert.ok(!pack(n).includes(now(ref)), `${n} has no ${ref}`);
});

test('the Army base example loads whole, with soldiers at work and its convoys keeping together', async () => {
  const s = readScene('army-base');
  const e = makeEngine(); await e.loadScene(s);
  assert.deepEqual(e.brokenList(), []);
  const out = e.serialize();
  assert.equal(out.parts.length, s.parts.length);
  assert.equal(out.movers.length, s.movers.length);
  assert.ok(e.peopleState().filter(p => p.job === 'soldier').length >= 6);
  let following = 0, n = 0;
  for (let i = 0; i < 10 * 120; i++) {
    e.stepTraffic(0.1);
    for (const m of e.moversState()) if ('following' in m) { n++; if (m.following) following++; }
  }
  assert.ok(n > 0 && following / n > 0.5, `most convoy vehicles are following one in front (${(following / n).toFixed(2)})`);
  const app = readFileSync(resolve(root, 'app/app.js'), 'utf8');
  assert.ok(app.includes("'army-base'"), 'listed in the examples');
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  for (const name of ['city-hall-square', 'airport', 'army-base']) assert.ok(html.includes(`value="${name}"`), `${name} in the examples menu`);
});
