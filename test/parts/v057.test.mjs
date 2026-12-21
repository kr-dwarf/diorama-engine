// 0.57: airport. Ten parts (runway, airliner, terminal, control tower, hangar, windsock, boarding stairs, baggage
// tug, pilot, ground crew), two new jobs (pilot, ground), an "Airport" pack and example, and planes that land: an
// airliner flies over the board and now and then lines up with a runway, glides down, rolls to a stop, waits and
// takes off again. Planes made before 0.57 never land and fly exactly as before.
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

const NEW = ['runway', 'airliner', 'airport-terminal', 'control-tower', 'hangar', 'windsock', 'boarding-stairs', 'baggage-tug', 'pilot', 'ground-crew'];
const pack = n => JSON.parse(readFileSync(resolve(root, `packs/${n}/pack.json`), 'utf8')).parts.map(p => typeof p === 'string' ? p : p.ref);
const flat = () => ({ engine: '0.53', seed: 6, ground: { width: 22, depth: 22 }, parts: [], movers: [] });
function until(e, ok, max = 60 * 240) {
  for (let s = 0; s < max; s += 6) { e.step(6); if (ok(e)) return true; }
  return false;
}
const who = (e, part) => e.peopleState().find(p => p.part === part);
const idOf = (e, part) => e.serialize().parts.find(p => p.part === part).id;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const field = movers => ({ engine: '0.8', seed: 7, ground: { width: 40, depth: 30 },
  parts: [{ id: 'rw', part: 'runway@1', at: [13, 14], rotate: 90 }], movers });

test('the ten new parts pass the contract and are frozen; pilot and ground are jobs that the airport takes', async () => {
  const frozen = JSON.stringify(JSON.parse(readFileSync(resolve(root, 'parts/frozen.json'), 'utf8')));
  for (const ref of NEW) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.ok(metaCheck(m).ok, ref);
    assert.ok(frozen.includes(`"${ref}@1"`), `${ref} is frozen`);
  }
  assert.ok(JOBS.includes('pilot') && JOBS.includes('ground'));
  assert.equal((await mod('pilot@1')).meta.job, 'pilot');
  assert.equal((await mod('ground-crew@1')).meta.job, 'ground');
  assert.ok((await mod('airport-terminal@2')).meta.jobs.includes('pilot'));
  for (const ref of ['hangar', 'control-tower']) assert.ok((await mod(`${ref}@1`)).meta.jobs.includes('ground'), `${ref} takes ground crew`);
});

test('meta: runway is for a static strip 2-4 cells wide and 8-16 long; lands is for a plane', () => {
  const base = { name: 'x', version: 1, budget: 500, maxHeight: 0.2 };
  assert.ok(metaCheck({ ...base, footprint: [2, 14], runway: true }).ok);
  assert.ok(metaCheck({ ...base, footprint: [14, 3], runway: true }).ok);
  assert.ok(!metaCheck({ ...base, footprint: [2, 6], runway: true }).ok, 'too short');
  assert.ok(!metaCheck({ ...base, footprint: [5, 12], runway: true }).ok, 'too wide');
  assert.ok(!metaCheck({ ...base, footprint: [2, 14], runway: 'yes' }).ok);
  assert.ok(!metaCheck({ ...base, kind: 'mover', footprint: [2, 4], runway: true }).ok, 'not a mover');
  const plane = { ...base, kind: 'mover', travel: 'air', speed: 3, footprint: [2, 4], maxHeight: 1 };
  assert.ok(metaCheck({ ...plane, lands: true }).ok);
  assert.ok(!metaCheck({ ...plane, travel: 'road', lands: true }).ok, 'only a plane lands');
  assert.ok(!metaCheck({ ...plane, lands: 1 }).ok);
});

test('an airliner lands, rolls to a stop on the runway, waits and takes off again, smoothly and on the board', async () => {
  const e = makeEngine();
  await e.loadScene(field([{ id: 'a1', part: 'airliner@1', at: [6, 4] }]));
  assert.deepEqual(e.brokenList(), []);
  const order = [], prev = {};
  let maxStep = 0, maxTurn = 0, maxVy = 0, off = 0, stopAt = null;
  const dt = 1 / 30;
  for (let i = 0; i < 30 * 300; i++) {
    e.stepTraffic(dt);
    const m = e.moversState().find(m => m.id === 'a1');
    if (order[order.length - 1] !== m.phase) order.push(m.phase);
    if (m.phase === 'wait' && !stopAt) stopAt = { ...m.pos };
    if (prev.pos) {
      maxStep = Math.max(maxStep, Math.hypot(m.pos.x - prev.pos.x, m.pos.z - prev.pos.z));
      maxTurn = Math.max(maxTurn, Math.abs(wrap(m.pos.heading - prev.pos.heading)));
      maxVy = Math.max(maxVy, Math.abs(m.pos.y - prev.pos.y) / dt);
    }
    if (m.pos.x < 0 || m.pos.z < 0 || m.pos.x > 40 || m.pos.z > 30) off++;
    prev.pos = { ...m.pos };
  }
  const s = order.join(' ');
  assert.ok(s.includes('fly approach final roll wait takeoff fly'), `the whole cycle (${s})`);
  assert.ok(stopAt && stopAt.x > 13 && stopAt.x < 27 && Math.abs(stopAt.z - 15) < 0.2 && stopAt.y < 0.05, 'stops on the runway, on its center line, on the ground');
  assert.ok(maxStep < 0.15, `no jumps (${maxStep.toFixed(3)})`);
  assert.ok(maxTurn < 0.05, `turns smoothly (${maxTurn.toFixed(3)})`);
  assert.ok(maxVy < 3, `climbs and sinks smoothly (${maxVy.toFixed(2)})`);
  assert.equal(off, 0, 'stays over the board');
});

test('one plane on a runway at a time; planes from before 0.57 never land', async () => {
  const e = makeEngine();
  await e.loadScene(field([
    { id: 'a1', part: 'airliner@1', at: [6, 4] }, { id: 'a2', part: 'airliner@1', at: [34, 26] },
    { id: 'p1', part: 'plane-basic@2', at: [20, 4] },
  ]));
  let both = 0, landedOld = false;
  const rolled = new Set();
  const using = ph => ph && ph !== 'fly';
  for (let i = 0; i < 10 * 400; i++) {
    e.stepTraffic(0.1);
    const ms = e.moversState();
    const a = ms.filter(m => m.part === 'airliner@1');
    if (a.every(m => using(m.phase))) both++;
    for (const m of a) if (m.phase === 'roll') rolled.add(m.id);
    const p = ms.find(m => m.id === 'p1');
    if ('phase' in p || p.pos.y < 0.5) landedOld = true;
  }
  assert.equal(rolled.size, 2, 'both airliners land in turn');
  assert.equal(both, 0, 'never two planes on the runway');
  assert.ok(!landedOld, 'the old plane stays up and has no landing phase');
});

test('a pilot goes to work at the terminal, and ground crew at the hangar with the wands out in front', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('airport-terminal@2', { gx: 4, gz: 2 })).ok);
  assert.ok((await e.place('hangar@1', { gx: 14, gz: 2 })).ok);
  assert.ok((await e.place('pilot@1', { gx: 6.5, gz: 14.5 })).ok);
  assert.ok((await e.place('ground-crew@1', { gx: 12.5, gz: 16.5 })).ok);
  assert.deepEqual(e.brokenList(), []);
  const term = idOf(e, 'airport-terminal@2'), hangar = idOf(e, 'hangar@1');
  e.clock.set(9.6);
  assert.ok(until(e, e => { const p = who(e, 'pilot@1'); return p.goal && p.goal.act === 'work' && p.goal.place === term && ['inside', 'do'].includes(p.state); }), 'the pilot gets to the terminal');
  assert.ok(until(e, e => { const p = who(e, 'ground-crew@1'); return p.goal && p.goal.place === hangar && p.state === 'do' && p.action === 'work'; }), 'the first ground crew works out in front of the hangar');
});

test('packs: an Airport pack, and today, eighties and future gain airport parts; old eras do not', () => {
  const index = JSON.parse(readFileSync(resolve(root, 'packs/index.json'), 'utf8'));
  assert.ok(index.packs.includes('airport'));
  for (const ref of NEW) assert.ok(pack('airport').includes(now(ref)), `airport has ${ref}`);
  for (const n of ['today', 'eighties', 'future']) for (const ref of ['airliner@1', 'pilot@1']) assert.ok(pack(n).includes(ref), `${n} has ${ref}`);
  for (const n of ['joseon', 'medieval']) for (const ref of NEW) assert.ok(!pack(n).includes(now(ref)), `${n} has no ${ref}`);
});

test('the Airport example loads whole, with pilots and ground crew, and an airliner lands within a few minutes', async () => {
  const s = readScene('airport');
  const e = makeEngine(); await e.loadScene(s);
  assert.deepEqual(e.brokenList(), []);
  const out = e.serialize();
  assert.equal(out.parts.length, s.parts.length);
  assert.equal(out.movers.length, s.movers.length);
  assert.ok(e.peopleState().filter(p => p.job === 'pilot').length >= 2);
  assert.ok(e.peopleState().filter(p => p.job === 'ground').length >= 2);
  let landed = false;
  for (let i = 0; i < 10 * 240 && !landed; i++) { e.stepTraffic(0.1); landed = e.moversState().some(m => m.phase === 'roll'); }
  assert.ok(landed, 'an airliner touches down');
  const app = readFileSync(resolve(root, 'app/app.js'), 'utf8');
  assert.ok(app.includes("'airport'"), 'listed in the examples');
});
