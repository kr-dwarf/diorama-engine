// Harbor fishing (0.26): a fishing pier sits at the water's edge with its front over the water, and on dry days
// people walk out onto it and sit fishing. A part says it belongs at the shore with `shore: true`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const { metaCheck, ACTIVITIES } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const pierMeta = (await import(pathToFileURL(resolve(root, 'parts/fishing-pier@1/part.js')).href)).meta;
const PIER = 'fishing-pier@1';
// The sea runs along the south side; on this board a pier at x 13 fits with its back cell on land at z 21
const seaScene = () => ({ engine: '0.8', seed: 12, ground: { width: 36, depth: 28, terrain: { seed: 5, sea: { side: 'south', size: 6 } } }, parts: [], movers: [] });
const fishers = e => e.peopleState().filter(p => p.goal && p.goal.act === 'fish');
function until(e, ok, max = 60 * 240) {
  for (let s = 0; s < max; s += 6) { e.step(6); if (ok(e)) return true; }
  return false;
}
async function harbor() {
  const e = makeEngine(); await e.loadScene(seaScene());
  const pier = await e.place(PIER, { gx: 13.5, gz: 22 }, {}, 0);
  assert.ok(pier.ok, 'the pier fits at the shore');
  assert.ok((await e.place('house-basic@2', { gx: 12, gz: 12 })).ok);
  assert.ok((await e.place('person-basic@1', { gx: 13.5, gz: 15.5 })).ok);
  assert.ok((await e.place('person-basic@1', { gx: 15.5, gz: 15.5 })).ok);
  assert.deepEqual(e.brokenList(), []);
  return { e, pier: pier.id };
}

test('the contract knows fishing and shore parts', () => {
  assert.ok(ACTIVITIES.includes('fish'));
  assert.equal(metaCheck(pierMeta).ok, true);
  const says = m => JSON.stringify(metaCheck(m));
  assert.equal(metaCheck({ ...pierMeta, footprint: [1, 1] }).ok, false, 'a shore part needs at least two cells of depth');
  assert.match(says({ ...pierMeta, footprint: [1, 1] }), /shore/);
  assert.equal(metaCheck({ ...pierMeta, shore: 'yes' }).ok, false);
});

test('a pier goes only at the water\'s edge, its front over the water, turned or not', async () => {
  const e = makeEngine(); await e.loadScene(seaScene());
  const inland = await e.place(PIER, { gx: 13.5, gz: 10 }, {}, 0);
  assert.equal(inland.ok, false);
  assert.equal(inland.code, 'needShore');
  const backwards = await e.place(PIER, { gx: 13.5, gz: 22 }, {}, 180);
  assert.equal(backwards.ok, false, 'facing the land does not fit');
  assert.equal(backwards.code, 'needShore');
  assert.equal((await e.place(PIER, { gx: 13.5, gz: 22 }, {}, 0)).ok, true);
  // turned to face a sea on the west side
  const w = makeEngine(); await w.loadScene({ ...seaScene(), ground: { width: 36, depth: 28, terrain: { seed: 5, sea: { side: 'west', size: 6 } } } });
  let fits = 0;
  for (let x = 2; x < 14 && !fits; x++) if ((await w.place(PIER, { gx: x, gz: 14.5 }, {}, 90)).ok || (await w.place(PIER, { gx: x, gz: 14.5 }, {}, 270)).ok) fits++;
  assert.equal(fits, 1, 'a turned pier fits on a west shore');
});

test('on a dry day people walk out onto the pier and sit fishing over the water', async () => {
  const { e, pier } = await harbor();
  assert.ok(e.placesState().some(pl => pl.id === pier && pl.does.includes('fish')), 'the pier is a place to fish');
  e.clock.set(9);
  assert.ok(until(e, e => fishers(e).some(p => p.state === 'do' && p.goal.place === pier)), 'someone sits down to fish');
  const f = fishers(e).find(p => p.state === 'do');
  assert.ok(e.ground.isWater(Math.floor(f.x), Math.floor(f.z)) || f.z > 21.5, 'sitting at the front of the pier');
  let holder = null;
  e.scene.traverse(o => { if (o.userData.moverId === f.id) holder = o; });
  assert.ok(holder, 'the person is drawn');
  assert.ok(holder.position.y >= e.ground.waterLevelAt(f.x, f.z), 'drawn on the deck, not under the water');
});

test('nobody goes fishing in the rain, and fishers go home when it starts', async () => {
  const { e } = await harbor();
  e.setWeather('rain'); e.setWeatherIntensity(0.7);
  e.clock.set(9);
  let started = false;
  until(e, e => { if (fishers(e).length) started = true; return false; }, 60 * 120);
  assert.equal(started, false);
  const d = await harbor();
  d.e.clock.set(9);
  assert.ok(until(d.e, e => fishers(e).some(p => p.state === 'do')));
  d.e.setWeather('rain'); d.e.setWeatherIntensity(0.7);
  assert.ok(until(d.e, e => !fishers(e).some(p => p.state === 'do'), 60 * 10), 'they stop fishing');
});

test('fishing runs the same way twice', async () => {
  const a = await harbor(), b = await harbor();
  for (const { e } of [a, b]) { e.clock.set(9); e.step(60 * 90); }
  assert.deepEqual(b.e.peopleState(), a.e.peopleState());
});

test('drying the sea under a pier takes the pier away', async () => {
  const { e } = await harbor();
  const res = e.setSea({ side: 'none' });
  assert.ok(res.ok);
  assert.equal(e.serialize().parts.filter(p => p.part === PIER).length, 0);
  assert.ok(res.removedParts >= 1);
});
