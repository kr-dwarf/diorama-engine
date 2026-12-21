// People (0.11): walkers who go between homes, the shop, benches, the post box and bus stops, carry a letter
// or a bag, ride the bus, wait at the curb, and go home at night. Vehicles stop for them on the road.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const { metaCheck } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const personMeta = (await import(pathToFileURL(resolve(root, 'parts/person-basic@1/part.js')).href)).meta;

async function harbor(start = '08:30') {
  const e = makeEngine();
  const sc = readScene('harbor');
  sc.systems.clock = { ...sc.systems.clock, start };
  // These tests watch the day as it went before fishing piers (0.26); fishing has its own tests
  sc.parts = sc.parts.filter(p => p.part !== 'fishing-pier@1');
  await e.loadScene(sc);
  e.clock.play(true);
  return e;
}

// Runs the world, calling look(e) every `every` steps
function run(e, steps, look, every = 6) {
  for (let s = 0; s < steps; s += every) { e.step(every); look && look(e); }
}

test('the harbor example has people, and each has a home', async () => {
  const e = await harbor();
  assert.ok(e.peopleCount >= 10, `people: ${e.peopleCount}`);
  e.step(1);
  for (const p of e.peopleState()) assert.ok(p.home && p.home.startsWith('house-basic'), `${p.id} has a home`);
  const out = e.serialize();
  for (const m of out.movers.filter(m => m.part === 'person-basic@1')) assert.ok(m.home, `${m.id} keeps its home in the scene file`);
  const f = makeEngine(); await f.loadScene(out); f.step(1);
  assert.deepEqual(f.peopleState().map(p => p.home), e.peopleState().map(p => p.home));
});

test('people are the same in two runs', async () => {
  const a = await harbor(), b = await harbor();
  run(a, 60 * 90); run(b, 60 * 90);
  assert.deepEqual(b.peopleState(), a.peopleState());
  assert.deepEqual(b.busState(), a.busState());
  assert.deepEqual(b.moversState(), a.moversState());
});

test('a day out: walking stays on open ground, and people sit, shop, post letters and ride the bus', async () => {
  const e = await harbor('07:30');
  const seen = { sit: 0, bag: 0, posted: 0, board: 0, off: 0, wait: 0 };
  const prev = new Map();
  let offGround = [];
  const spots = e.placesState().flatMap(pl => Object.values(pl.spots).flat().map(sp => [sp.x, sp.z]));
  run(e, 60 * 300, e => {
    for (const p of e.peopleState()) {
      const q = prev.get(p.id);
      // Doors, seats and the post box slot are inside their part's cells: the first and last steps of a walk
      // may be there. Anywhere else a walker is on open ground.
      const nearSpot = spots.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 1.0);
      if (p.state === 'walk' && p.visible && e.walkable(p.x, p.z) === 0 && !nearSpot) offGround.push(`${p.id} at ${p.x.toFixed(2)},${p.z.toFixed(2)}`);
      if (q) {
        if (q.action !== 'sit' && p.state === 'do' && p.action === 'sit') seen.sit++;
        if (!q.carry && p.carry === 'bag') seen.bag++;
        if (q.carry === 'letter' && !p.carry && q.goal && q.goal.act === 'post') seen.posted++;
        if (q.state !== 'ride' && p.state === 'ride') seen.board++;
        if (q.state === 'ride' && p.state !== 'ride') seen.off++;
        if (q.state !== 'do' && p.state === 'do' && p.action === 'wait') seen.wait++;
      }
      prev.set(p.id, p);
    }
  });
  assert.deepEqual(offGround.slice(0, 5), [], 'nobody walks through water, parts or off the ground');
  for (const k of Object.keys(seen)) assert.ok(seen[k] > 0, `someone did "${k}" (${JSON.stringify(seen)})`);
});

test('at night everyone is home', async () => {
  const e = await harbor('20:00');
  e.clock.setSpeed(600); // 0.77: the example clock is now 120 times faster; run this one at 600
  run(e, 60 * 48); // 600 times faster: 8 hours
  const h = e.clock.time;
  assert.ok(h > 23 || h < 5, `it is night (${h.toFixed(2)})`);
  const out = e.peopleState().filter(p => p.visible || p.state === 'ride');
  assert.deepEqual(out.map(p => `${p.id} ${p.state}`), [], 'nobody is out');
  assert.deepEqual(e.busState().flatMap(b => b.riders), [], 'the bus is empty');
});

test('vehicles stop for people on the road', async () => {
  const e = await harbor('08:00');
  const hits = [];
  let crossings = 0;
  run(e, 60 * 240, e => {
    const ps = e.peopleState().filter(p => p.visible && p.state === 'walk' && e.walkable(p.x, p.z) > 1);
    crossings += ps.length;
    for (const m of e.moversState().filter(m => m.travel === 'road' && Math.abs(m.v) > 0.3))
      for (const p of ps) {
        // The person in the vehicle's own frame: along its heading and to its side
        const dx = p.x - m.pos.x, dz = p.z - m.pos.z, h = m.pos.heading;
        const along = dx * Math.sin(h) + dz * Math.cos(h), side = dx * Math.cos(h) - dz * Math.sin(h);
        // Half the body (a car is about 0.55 by 0.95 cells, a bus or truck about 0.6 by 1.9) plus a person's width
        const [hw, hl] = m.part.startsWith('car') ? [0.28, 0.48] : [0.31, 0.95];
        if (Math.abs(along) < hl + 0.12 && Math.abs(side) < hw + 0.12) hits.push(`${m.id} and ${p.id}`);
      }
  }, 2);
  assert.ok(crossings > 0, 'people cross the road');
  assert.deepEqual(hits.slice(0, 5), [], 'no moving vehicle drives into a person');
});

test('a replay brings back the same people', async () => {
  const e = await harbor();
  e.step(300);
  const r = await e.place('person-basic@1', { gx: 18.5, gz: 9.5 }, { skin: 2, hair: 3, style: 1, top: 5, bottom: 2, hat: 1 });
  assert.equal(r.ok, true);
  e.step(600);
  e.setWeather('rain'); e.setWeatherIntensity(0.7);
  e.step(900);
  const log = JSON.parse(JSON.stringify(e.replayLog()));
  const f = makeEngine();
  const res = await f.replay(log);
  assert.equal(res.ok, true);
  assert.deepEqual(f.peopleState(), e.peopleState());
  e.step(600); f.step(600);
  assert.deepEqual(f.peopleState(), e.peopleState());
});

test('removing a bench, a stop or the bus is safe for the people using it', async () => {
  const e = await harbor('09:00');
  let sat = null;
  for (let i = 0; i < 2000 && !sat; i++) { e.step(15); sat = e.peopleState().find(p => p.state === 'do' && p.goal && p.goal.place.startsWith('bench')); }
  assert.ok(sat, 'someone sat on the bench');
  assert.equal(e.remove({ kind: 'part', id: sat.goal.place }), true);
  e.step(30);
  const p = e.peopleState().find(x => x.id === sat.id);
  assert.ok(!(p.goal && p.goal.place === sat.goal.place), 'they stop using the removed bench');

  let riders = [];
  for (let i = 0; i < 4000 && !riders.length; i++) { e.step(15); riders = e.busState().flatMap(b => b.riders); }
  assert.ok(riders.length, 'someone rode the bus');
  const bus = e.busState().find(b => b.riders.length);
  assert.equal(e.remove({ kind: 'mover', id: bus.id }), true);
  e.step(10);
  for (const id of riders) {
    const q = e.peopleState().find(x => x.id === id);
    assert.ok(q && q.state !== 'ride' && e.walkable(q.x, q.z) > 0, `${id} got off on open ground`);
  }
  for (const st of e.placesState().filter(pl => pl.does.includes('wait'))) assert.equal(e.remove({ kind: 'part', id: st.id }), true);
  run(e, 60 * 30);
  assert.ok(e.peopleState().every(p => p.state !== 'ride' && !(p.goal && p.goal.act === 'wait')), 'nobody waits for a bus that is gone');
});

test('people need open ground, and there is a limit', async () => {
  const e = await harbor();
  const r = await e.place('person-basic@1', { gx: 15, gz: 26 }, {}); // out on the water
  assert.equal(r.ok, false);
  assert.equal(r.code, 'needGround');
  let last = null;
  for (let i = 0; i < 70; i++) last = await e.place('person-basic@1', { gx: 18.5, gz: 9.5 }, {});
  assert.equal(last.code, 'maxPeople');
  assert.equal(e.peopleCount, 60);
});

test('the validator knows walkers, pose() and places to go', () => {
  assert.equal(metaCheck(personMeta).ok, true);
  const bad = (m, why) => assert.equal(metaCheck({ ...personMeta, ...m }).ok, false, why);
  bad({ footprint: [2, 1] }, 'a walker fills one cell');
  bad({ does: ['sit'] }, 'only parts that stay put are places');
  const place = { name: 'kiosk', version: 1, kind: 'static', footprint: [1, 1], maxHeight: 2, budget: 300, params: {} };
  assert.equal(metaCheck({ ...place, does: ['shop'] }).ok, true);
  assert.equal(metaCheck({ ...place, does: ['fly'] }).ok, false, 'unknown activity');
  assert.equal(metaCheck({ ...place, does: [] }).ok, false, 'empty list');
  assert.equal(metaCheck({ ...place, does: ['shop', 'shop'] }).ok, false, 'listed twice');
});
