// 0.76: small events. Delivery vehicles (trucks, three-wheelers, carts, cargo pods) go round the shops in the
// daytime and drop goods off beside each one. Now and then, between 8 and 21 on a running clock, a house catches fire
// or someone out walking falls ill. A fire engine drives out with its lights on, sprays until the fire is out and goes
// back; the people inside the house come out. An ambulance picks the sick person up and takes them to the clinic,
// where they stay a while and then walk home; with no clinic in reach the crew helps them up where they are. On a call
// both may go on red once the crossing is clear. A town with no fire engine or ambulance has no events.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { makeEngine, readScene, root } from '../headless.mjs';
import { stepMovers } from '../../engine/systems/movers.js';

const { metaCheck } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const mod = async ref => import(pathToFileURL(resolve(root, `parts/${ref}/part.js`)).href);

async function town(name, hour = 9, speed = 60, edit = null) {
  const s = readScene(name);
  if (edit) edit(s);
  const e = makeEngine(); await e.loadScene(s);
  e.clock.setDay(2); e.clock.set(hour); e.clock.setSpeed(speed); e.clock.play(true);
  e.step(60);
  return e;
}

test('meta: emergency is fire or medical on a road vehicle, nothing else; the two new vehicles carry it', async () => {
  const base = { name: 'x', version: 1, budget: 500, maxHeight: 0.5, footprint: [1, 2] };
  const car = { ...base, kind: 'mover', travel: 'road', speed: 2 };
  assert.ok(metaCheck({ ...car, emergency: 'fire' }).ok);
  assert.ok(metaCheck({ ...car, emergency: 'medical' }).ok);
  assert.ok(metaCheck({ ...base, kind: 'mover', speed: 2, emergency: 'fire' }).ok, 'road is the default travel');
  // 0.88: a police car ('police') and a tow truck ('tow') answer calls too; anything else is still refused
  assert.ok(metaCheck({ ...car, emergency: 'police' }).ok);
  assert.ok(metaCheck({ ...car, emergency: 'tow' }).ok);
  assert.ok(!metaCheck({ ...car, emergency: 'taxi' }).ok);
  assert.ok(!metaCheck({ ...car, travel: 'air', emergency: 'medical' }).ok, 'not a helicopter');
  assert.ok(!metaCheck({ ...base, emergency: 'fire' }).ok, 'not a static part');
  assert.equal((await mod('fire-engine@2')).meta.emergency, 'fire');
  assert.equal((await mod('ambulance@2')).meta.emergency, 'medical');
  const st = readScene('small-town').movers.map(m => m.part);
  assert.ok(st.includes('fire-engine@2') && st.includes('ambulance@2'), 'small town has both');
  assert.ok(readScene('future-city').movers.some(m => m.part === 'ambulance@2'), 'future city has an ambulance');
});

test('delivery vehicles go round the shops in the daytime and drop goods off', async () => {
  const e = await town('city-1980s', 7, 120);
  for (let k = 0; k < 20; k++) e.step(600);
  const vans = e.deliveriesState();
  assert.ok(vans.length >= 1, 'the town has a delivery vehicle');
  assert.ok(vans.reduce((s, v) => s + v.drops, 0) >= 2, JSON.stringify(vans));
  const shops = e.shopDeliveries();
  assert.ok(Object.values(shops).filter(n => n > 0).length >= 2, `more than one shop gets goods (${JSON.stringify(shops)})`);
});

test('a fire brings the fire engine with its lights on; it puts the fire out and the people inside come out', async () => {
  const e = await town('small-town');
  const id = e.startFire();
  assert.ok(id, 'a house caught fire');
  assert.equal(e.eventsState().fires[0].place, id);
  assert.ok(e.peopleState().every(p => !(p.state === 'inside' && p.goal && p.goal.place === id)), 'nobody stays inside');
  let lights = false;
  for (let k = 0; k < 40 && !e.eventsState().counts.putOut; k++) {
    e.step(120);
    if (e.crewsState().some(c => c.kind === 'fire' && c.lights)) lights = true;
  }
  assert.equal(e.eventsState().counts.putOut, 1, 'the fire is out');
  assert.equal(e.eventsState().counts.burntOut, 0);
  assert.ok(lights, 'lights on during the call');
  e.step(600);
  const fe = e.crewsState().find(c => c.kind === 'fire');
  assert.equal(fe.call, null); assert.equal(fe.lights, false); assert.equal(fe.calls, 1);
});

test('someone who falls ill is taken to the clinic by ambulance, stays a while and walks home', async () => {
  const e = await town('small-town');
  const id = e.takeIll();
  assert.ok(id, 'someone fell ill');
  assert.ok(e.peopleState().find(p => p.id === id).sick);
  let rode = false, cared = false, home = false;
  for (let k = 0; k < 150 && !home; k++) {
    e.step(120);
    const p = e.peopleState().find(q => q.id === id);
    if (p.riding === 'ambulance') rode = true;
    if (p.care) cared = true;
    if (cared && !p.care && p.goal && p.goal.act === 'home') home = true;
  }
  assert.ok(rode, 'rode in the ambulance');
  assert.ok(cared, 'stayed at the clinic');
  assert.ok(home, 'walked home afterwards');
  const c = e.eventsState().counts;
  assert.equal(c.toClinic, 1); assert.equal(c.helped, 0);
  const p = e.peopleState().find(q => q.id === id);
  assert.equal(p.ill, 1); assert.equal(p.cared, 1);
});

test('with no clinic the ambulance crew helps the person up where they are', async () => {
  const e = await town('small-town', 9, 60, s => { s.parts = s.parts.filter(p => !p.part.startsWith('clinic@')); });
  const id = e.takeIll();
  assert.ok(id);
  for (let k = 0; k < 60 && !e.eventsState().counts.helped; k++) e.step(120);
  const c = e.eventsState().counts;
  assert.equal(c.helped, 1); assert.equal(c.toClinic, 0);
  const p = e.peopleState().find(q => q.id === id);
  assert.ok(!p.sick && p.riding === null && p.visible, `${p.state}`);
});

test('on a running clock events come by themselves, and a town without crews has none', async () => {
  const e = await town('small-town', 7, 1200);
  for (let k = 0; k < 40; k++) e.step(600);
  const c = e.eventsState().counts;
  assert.ok(c.fires + c.ill >= 1, JSON.stringify(c));
  assert.equal(c.fires, c.putOut + c.burntOut + e.eventsState().fires.filter(f => f.burning).length);
  for (const mv of e.moversState()) assert.ok(Number.isFinite(mv.pos.x) && Number.isFinite(mv.pos.z), mv.id);
  const q = await town('world-square', 7, 1200);
  for (let k = 0; k < 20; k++) q.step(600);
  assert.deepEqual(q.eventsState().counts, { fires: 0, putOut: 0, burntOut: 0, ill: 0, toClinic: 0, helped: 0 });
  assert.equal(q.startFire(), null, 'no fire without a fire engine');
  assert.equal(q.takeIll(), null, 'nobody falls ill without an ambulance');
});

test('a vehicle on a call goes on red once the crossing is clear; others wait', () => {
  const run = urgent => {
    const A = { x: 0, z: 0, edges: [] }, B = { x: 10, z: 0, cross: true, signal: true, crossWidth: { x: 1, z: 1 }, edges: [] }, C = { x: 20, z: 0, edges: [] };
    const e1 = { id: 'e1', from: A, to: B, dx: 1, dz: 0, len: 10, width: 1, axis: 'x' };
    const e2 = { id: 'e2', from: B, to: C, dx: 1, dz: 0, len: 10, width: 1, axis: 'x' };
    A.edges.push(e1); B.edges.push(e2);
    const m = { id: 'a', edge: e1, t: 2, v: 1.5, a: 0, vmax: 2, len: 1.2, next: e2, next2: e2, prev: null, commit: null, urgent };
    for (let i = 0; i < 400; i++) stepMovers([m], 1 / 60, () => 'red', () => 0.5);
    return m.edge.id;
  };
  assert.equal(run(false), 'e1');
  assert.equal(run(true), 'e2');
});
