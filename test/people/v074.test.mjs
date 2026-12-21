// 0.74: riding. Station platforms, piers and airport terminals have places to wait for a train, a boat or a plane.
// Someone going far takes a bus, train or boat when that saves most of the walk and walks the rest; people also
// take a trip on a train or a ferry and back, and at an airport some fly away and come back. A ferry calls at a
// pier where someone waits. Children do not ride, nobody rides forever, and the same start gives the same day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';

async function town(name) {
  const e = makeEngine(); await e.loadScene(readScene(name));
  e.clock.setDay(2); e.clock.set(7); e.clock.setSpeed(120); e.clock.play(true);
  return e;
}
// Run a scene for 10 minutes on the screen (20 hours on the clock), counting rides by kind, trips that went by a
// ride, the longest anyone stayed on (in samples of 10 s), people at bad places and children riding
async function ride(name) {
  const e = await town(name);
  const run = new Map();
  let longest = 0, bad = 0, childRides = 0;
  const seen = new Set();
  for (let k = 0; k < 60; k++) {
    e.step(600);
    for (const p of e.peopleState()) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) bad++;
      if (p.riding) { seen.add(p.riding); run.set(p.id, (run.get(p.id) || 0) + 1); longest = Math.max(longest, run.get(p.id)); } else run.set(p.id, 0);
      if (p.child && p.riding) childRides++;
    }
  }
  const ps = e.peopleState(), rides = { bus: 0, train: 0, boat: 0, plane: 0 };
  for (const p of ps) for (const [m, c] of Object.entries(p.rides)) rides[m] += c;
  return { e, ps, rides, there: ps.reduce((s, p) => s + p.rodeThere, 0), longest, bad, childRides, seen };
}

test('0.74: platforms, piers and terminals are places to wait for a ride, and each pier has a landing on the water', async () => {
  const kinds = async name => { const e = await town(name); return e.placesState().filter(pl => pl.board); };
  const rail = await kinds('railway-town');
  assert.deepEqual(rail.map(pl => pl.board).sort(), ['train', 'train', 'train']);
  for (const pl of rail) assert.ok(pl.spots.board.length >= 2, pl.id);
  const sea = await kinds('seaside-town');
  assert.equal(sea.length, 3);
  for (const pl of sea) { assert.equal(pl.board, 'boat'); assert.ok(pl.landing, `${pl.id} has a landing`); }
  const air = await kinds('airport');
  assert.deepEqual(air.map(pl => pl.board), ['plane']);
  // A scene with no station, pier or terminal has none
  assert.equal((await kinds('city-1980s')).length, 0);
});

test('0.74: people take the train, some to get somewhere far and on to it on foot; nobody rides forever', async () => {
  const r = await ride('railway-town');
  assert.ok(r.rides.train >= 3, `train rides ${r.rides.train}`);
  assert.ok(r.there >= 1, `trips that went by train ${r.there}`);
  assert.ok(r.longest <= 30, `longest ride ${r.longest * 10} s`);
  assert.equal(r.bad, 0);
  // A steam train that runs round a loop past one old station still lets its riders off
  const v = await ride('steam-valley');
  assert.ok(v.rides.train >= 2, `steam train rides ${v.rides.train}`);
  assert.ok(v.longest <= 30, `longest steam ride ${v.longest * 10} s`);
});

test('0.74: a ferry calls at the piers where people wait, and they ride it', async () => {
  const r = await ride('seaside-town');
  assert.ok(r.rides.boat >= 2, `boat rides ${r.rides.boat}`);
  const ferries = r.e.ridersState().filter(m => m.travel === 'water');
  assert.ok(ferries.some(f => f.calls >= 2), JSON.stringify(ferries));
  assert.ok(r.longest <= 30, `longest boat ride ${r.longest * 10} s`);
  assert.equal(r.bad, 0);
});

test('0.74: at the airport some fly away and come back; buses still carry people', async () => {
  const r = await ride('airport');
  assert.ok(r.rides.plane >= 1, `flights ${r.rides.plane}`);
  assert.ok(r.seen.has('plane'));
  // Everyone who flew is back on the ground by the end, or on a plane now
  const onPlanes = new Set(r.e.ridersState().filter(m => m.travel === 'air').flatMap(m => m.riders));
  for (const p of r.ps) if (p.rides.plane) assert.ok(p.visible || onPlanes.has(p.id) || p.state === 'inside', p.id);
  const h = await ride('harbor');
  assert.ok(h.rides.bus >= 3, `bus rides ${h.rides.bus}`);
  assert.equal(h.childRides + r.childRides, 0);
});

test('0.74: children do not ride, and the same start gives the same rides', async () => {
  const a = await ride('railway-town'), b = await ride('railway-town');
  const line = x => x.ps.map(p => `${p.id}:${p.x.toFixed(2)},${p.z.toFixed(2)}:${JSON.stringify(p.rides)}:${p.rodeThere}`).join(' ');
  assert.equal(line(a), line(b));
  for (const name of ['seaside-town', 'city-hall-square']) {
    const r = await ride(name);
    assert.equal(r.childRides, 0, name);
    for (const p of r.ps) if (p.child) assert.deepEqual(p.rides, {}, p.id);
  }
});
