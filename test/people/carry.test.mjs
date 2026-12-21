// Things people carry (0.27): a catch of fish home from the pier, flowers now and then instead of a shopping bag,
// and an umbrella in rain and snow. Which one, and who owns an umbrella, comes from a hash of the person's id, so
// people decide exactly as before and only what is drawn changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { makeEngine, readScene, root } from '../headless.mjs';

const seaScene = () => ({ engine: '0.8', seed: 12, ground: { width: 36, depth: 28, terrain: { seed: 5, sea: { side: 'south', size: 6 } } }, parts: [], movers: [] });
async function pierTown(people = 4) {
  const e = makeEngine(); await e.loadScene(seaScene());
  assert.ok((await e.place('fishing-pier@1', { gx: 13.5, gz: 22 }, {}, 0)).ok);
  assert.ok((await e.place('house-basic@2', { gx: 12, gz: 12 })).ok);
  for (let k = 0; k < people; k++) assert.ok((await e.place('person-basic@1', { gx: 12.5 + k, gz: 15.5 })).ok);
  return e;
}
function heldOf(e, id) {
  let holder = null;
  e.scene.traverse(o => { if (o.userData.moverId === id) holder = o; });
  return holder;
}
const seen = (e, steps, see) => { for (let s = 0; s < steps; s++) { e.step(6); see(e.peopleState()); } };

test('a fisher sometimes carries the catch home, in hand', async () => {
  const e = await pierTown();
  e.clock.set(8);
  let fish = null;
  seen(e, 60 * 40, ps => { fish ??= ps.find(p => p.carry === 'fish'); });
  assert.ok(fish, 'someone walks home with a fish');
  // drawn: a fish hangs from the right hand
  for (let k = 0; k < 400 && !e.peopleState().some(q => q.carry === 'fish' && q.visible); k++) e.step(1);
  const p = e.peopleState().find(q => q.carry === 'fish' && q.visible);
  assert.ok(p, 'someone is out with a fish');
  let tails = 0;
  heldOf(e, p.id).traverse(o => { if (o.isMesh && o.visible && o.geometry.type === 'ConeGeometry' && o.geometry.parameters.radialSegments === 3) tails++; });
  assert.equal(tails, 1);
});

test('shoppers sometimes come out with flowers instead of a bag, and still head home', async () => {
  const e = makeEngine(); await e.loadScene(readScene('city-1980s'));
  e.clock.set(8);
  const carries = new Set();
  let flowersHome = false;
  seen(e, 60 * 30, ps => {
    for (const p of ps) {
      if (p.carry) carries.add(p.carry);
      if (p.carry === 'flowers' && p.goal && p.goal.act === 'home') flowersHome = true;
    }
  });
  assert.ok(carries.has('bag'), 'bags as before');
  assert.ok(carries.has('flowers'), 'and some flowers');
  assert.ok(flowersHome, 'flowers go home like a bag');
});

test('umbrellas open in rain and snow, not in fog or on a clear day', async () => {
  const e = makeEngine(); await e.loadScene(readScene('harbor'));
  e.clock.set(10);
  const open = () => e.peopleState().filter(p => p.umbrella).length;
  e.step(30);
  assert.equal(open(), 0, 'clear');
  e.setWeather('fog'); e.setWeatherIntensity(0.8); e.step(6);
  assert.equal(open(), 0, 'fog');
  e.setWeather('rain'); e.setWeatherIntensity(0.1); e.step(6);
  assert.equal(open(), 0, 'a few drops');
  e.setWeather('rain'); e.setWeatherIntensity(0.7); e.step(6);
  const n = e.peopleState().length;
  assert.ok(open() > 0 && open() < n, 'most, not all, have one');
  e.setWeather('snow'); e.step(6);
  assert.ok(open() > 0, 'snow too');
  // an open umbrella is drawn over a person who is out
  const out = e.peopleState().find(p => p.umbrella && p.visible);
  if (out) {
    e.step(0.1);
    let canopies = 0;
    heldOf(e, out.id).traverse(o => { if (o.isMesh && o.geometry.type === 'ConeGeometry' && o.material.side === 2 && o.visible) canopies++; });
    assert.equal(canopies, 1);
  }
  e.setWeather('clear'); e.step(6);
  assert.equal(open(), 0, 'closed again');
});

test('carrying runs the same way twice', async () => {
  const a = await pierTown(), b = await pierTown();
  for (const e of [a, b]) { e.clock.set(8); e.setWeather('rain'); e.setWeatherIntensity(0.3); e.step(60 * 30); e.setWeather('clear'); e.step(60 * 60); }
  assert.deepEqual(b.peopleState(), a.peopleState());
});

test('the Windows launcher is there, with Windows line endings and a way past a missing Python', () => {
  const bat = readFileSync(resolve(root, 'start-windows.bat'), 'utf8');
  const lines = bat.split('\n').slice(0, -1);
  assert.ok(lines.length > 20);
  assert.ok(lines.every(l => l.endsWith('\r')), 'every line ends with \\r\\n');
  assert.match(bat, /python -c/);
  assert.match(bat, /py -3/);
  assert.match(bat, /npx serve/);
  assert.match(bat, /python\.org/);
  assert.match(bat, /tools\\serve\.py/);
  assert.match(readFileSync(resolve(root, '.gitattributes'), 'utf8'), /\*\.bat text eol=crlf/);
  const serve = readFileSync(resolve(root, 'tools/serve.py'), 'utf8');
  assert.match(serve, /'\.js': 'text\/javascript'/);
  assert.match(serve, /'127\.0\.0\.1'/, 'only this computer can open it');
});
