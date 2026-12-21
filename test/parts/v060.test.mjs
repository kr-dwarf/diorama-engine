// 0.60: landmarks. Ten look-alikes of famous places (no logos, flags or lettering), a tour guide, a new job (guide),
// a new activity (visit: people walk to a landmark on dry days and stand in front looking at it), a "Landmarks" pack
// and example. Scenes without landmarks choose exactly as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const { metaCheck, JOBS, ACTIVITIES } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const mod = async ref => import(pathToFileURL(resolve(root, `parts/${ref}/part.js`)).href);

const LANDMARKS = ['lattice-tower', 'torch-statue', 'leaning-tower', 'pyramid', 'stone-pagoda', 'arena-ruin', 'sail-hall', 'palace-gate', 'broadcast-tower', 'stone-circle'];
const NEW = [...LANDMARKS, 'tour-guide'];
const packOf = n => JSON.parse(readFileSync(resolve(root, `packs/${n}/pack.json`), 'utf8'));
const pack = n => packOf(n).parts.map(p => typeof p === 'string' ? p : p.ref);
const flat = () => ({ engine: '0.53', seed: 9, ground: { width: 22, depth: 22 }, parts: [], movers: [] });
function until(e, ok, max = 60 * 240) {
  for (let s = 0; s < max; s += 6) { e.step(6); if (ok(e)) return true; }
  return false;
}
const idOf = (e, part) => e.serialize().parts.find(p => p.part === part).id;

test('the eleven new parts pass the contract and are frozen; guide is a job and visit an activity', async () => {
  const frozen = JSON.stringify(JSON.parse(readFileSync(resolve(root, 'parts/frozen.json'), 'utf8')));
  for (const ref of NEW) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.ok(metaCheck(m).ok, ref);
    assert.ok(frozen.includes(`"${ref}@1"`), `${ref} is frozen`);
  }
  assert.ok(JOBS.includes('guide'));
  assert.ok(ACTIVITIES.includes('visit'));
  assert.equal((await mod('tour-guide@1')).meta.job, 'guide');
  for (const ref of LANDMARKS) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.ok(m.does.includes('visit'), `${ref} is a landmark`);
    if (ref !== 'stone-pagoda') assert.ok(m.does.includes('work') && m.jobs.includes('guide'), `${ref} takes tour guides`);
  }
  assert.ok(!metaCheck({ name: 'x', version: 1, budget: 500, maxHeight: 0.5, footprint: [1, 1], does: ['gawk'] }).ok, 'unknown activities are still refused');
});

test('people walk to a landmark on a dry day and stand in front of it; a guide works at its corner', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('lattice-tower@1', { gx: 9, gz: 4 })).ok);
  for (const [x, z] of [[3.5, 15.5], [8.5, 17.5], [14.5, 16.5], [18.5, 15.5]]) assert.ok((await e.place('person-basic@2', { gx: x, gz: z })).ok);
  assert.ok((await e.place('tour-guide@1', { gx: 5.5, gz: 12.5 })).ok);
  assert.deepEqual(e.brokenList(), []);
  const id = idOf(e, 'lattice-tower@1');
  const place = e.placesState().find(p => p.id === id);
  assert.equal(place.spots.visit.length, 3, 'three viewing spots on a wide landmark');
  const tower = e.serialize().parts.find(p => p.id === id);
  const front = tower.at[1] + 3 + 0.5;
  for (const s of place.spots.visit) assert.ok(s.z === front && s.x > tower.at[0] && s.x < tower.at[0] + 3, `viewing spots are just in front (${s.x}, ${s.z})`);
  assert.equal(place.spots.work.length, 1, 'one guide spot');
  e.clock.set(10.2);
  let visited = null, guided = null;
  until(e, e => {
    for (const p of e.peopleState()) {
      if (p.goal && p.goal.place === id && p.state === 'do') {
        if (p.goal.act === 'visit' && !p.job) visited = p;
        if (p.goal.act === 'work' && p.job === 'guide') guided = p;
      }
    }
    return visited && guided;
  });
  assert.ok(visited, 'a visitor stands at the tower');
  assert.ok(Math.abs(visited.z - front) < 0.3, `in front of it (${visited.z.toFixed(2)})`);
  assert.ok(guided, 'the guide works at the tower');
  assert.equal(guided.action, 'work');
});

test('nobody goes sightseeing at night or in the rain', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('pyramid@1', { gx: 8, gz: 3 })).ok);
  for (const [x, z] of [[3.5, 15.5], [8.5, 17.5], [14.5, 16.5]]) assert.ok((await e.place('person-basic@2', { gx: x, gz: z })).ok);
  const visiting = () => e.peopleState().some(p => p.goal && p.goal.act === 'visit');
  e.clock.set(21);
  for (let i = 0; i < 60; i++) { e.step(6); assert.ok(!visiting(), 'not at night'); }
  e.clock.set(10);
  e.setWeather('rain');
  for (let i = 0; i < 60; i++) { e.step(6); assert.ok(!visiting(), 'not in the rain'); }
});

test('scenes without landmarks choose exactly as in 0.59', async () => {
  // Where the first people are after four minutes from 10:30, recorded with the 0.59 engine
  // 0.73: people keep to pavements and crosswalks, so one walker (or a vehicle waiting for one) is elsewhere at the end; the rest is as before
  const was = {
      "city-hall-square": "clerk-1:4.36,16.49:work clerk-2:6.48,14.92:work clerk-3:18.45,14.67:work clerk-4:20.05,12.52:work person-1:11.42,11.97:sit person-2:15.70,14.35:sit",
      "joseon-village": "farmer-1:2.00,21.00:- farmer-2:6.90,7.54:work",
      "harbor": "person-basic-1:1.58,11.33:fish person-basic-2:4.77,10.17:fish person-basic-3:11.04,10.53:wait person-basic-4:17.46,10.22:fish person-basic-5:25.83,9.34:fish person-basic-6:25.56,9.66:wait"
    };
  for (const [name, line] of Object.entries(was)) {
    const e = makeEngine(); await e.loadScene(readScene(name));
    e.clock.set(10.5);
    for (let i = 0; i < 40; i++) e.step(6);
    assert.equal(e.peopleState().slice(0, 6).map(p => `${p.id}:${p.x.toFixed(2)},${p.z.toFixed(2)}:${p.goal ? p.goal.act : '-'}`).join(' '), line, name);
  }
});

test('packs: a Landmarks pack, and Joseon village gains the palace gate and the stone pagoda', () => {
  const index = JSON.parse(readFileSync(resolve(root, 'packs/index.json'), 'utf8'));
  assert.ok(index.packs.includes('landmarks'));
  const lm = packOf('landmarks');
  assert.ok(lm.about.en.length <= 600 && lm.about.ko.length <= 600);
  for (const ref of NEW) assert.ok(pack('landmarks').includes(`${ref}@1`), `landmarks has ${ref}`);
  for (const ref of ['palace-gate@1', 'stone-pagoda@1']) assert.ok(pack('joseon').includes(ref), `joseon has ${ref}`);
  for (const n of ['medieval', 'future']) for (const ref of NEW) assert.ok(!pack(n).includes(`${ref}@1`), `${n} has no ${ref}`);
});

test('the Landmark park example loads whole, with guides and visitors at the landmarks', async () => {
  const s = readScene('landmark-park');
  const e = makeEngine(); await e.loadScene(s);
  assert.deepEqual(e.brokenList(), []);
  const out = e.serialize();
  assert.equal(out.parts.length, s.parts.length);
  assert.equal(out.movers.length, s.movers.length);
  for (const ref of LANDMARKS) assert.ok(s.parts.some(p => p.part === `${ref}@1`), `the park has ${ref}`);
  assert.ok(e.peopleState().filter(p => p.job === 'guide').length >= 3);
  const acts = new Set();
  until(e, e => {
    for (const p of e.peopleState()) if (p.goal && p.state === 'do' && (p.goal.act === 'visit' || (p.goal.act === 'work' && p.job === 'guide'))) acts.add(p.goal.act);
    return acts.size === 2;
  }, 60 * 60);
  assert.deepEqual([...acts].sort(), ['visit', 'work']);
  const app = readFileSync(resolve(root, 'app/app.js'), 'utf8');
  assert.ok(app.includes("'landmark-park'"), 'listed in the examples');
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  assert.ok(html.includes('value="landmark-park"'), 'in the examples menu');
});
