// 0.73: walking routes. The walk grid knows pavements, crosswalks, the road, the crossing box, the track, level
// crossings, a bridge's footway and station platforms. People keep to the pavements, cross at crosswalks, wait for
// the red light for the road they cross and for a closed level crossing, walk over bridges beside the traffic and
// across open platforms.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';

async function town(name) {
  const e = makeEngine(); await e.loadScene(readScene(name));
  e.clock.setDay(2); e.clock.set(9); e.clock.setSpeed(120); e.clock.play(true);
  return e;
}
const sum = (ps, k) => ps.reduce((s, p) => s + (p[k] || 0), 0);
function kindsOf(e, w, d) {
  const seen = new Map();
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) { const a = e.walkAt(x + 0.5, z + 0.5); if (a && !seen.has(a.kind)) seen.set(a.kind, a.cost); }
  return seen;
}
// Walk a scene, counting where walkers are, people stepping into a crosswalk with lights while the light for the
// road it crosses is not red, and people stepping onto the track by a closed level crossing
function walkAbout(e, steps) {
  const where = {}, last = new Map();
  let againstLight = 0, ontoClosed = 0;
  for (let i = 0; i < steps; i += 4) {
    e.step(4);
    const tr = e.traffic, closed = e.crossingsState().filter(c => c.closed);
    for (const p of e.peopleState()) {
      if (p.state !== 'walk' || !p.visible) continue;
      const a = e.walkAt(p.x, p.z); if (!a) continue;
      where[a.kind] = (where[a.kind] || 0) + 1;
      const was = last.get(p.id);
      if (a.kind === 'crosswalk' && was !== 'crosswalk' && was !== 'road' && was !== 'box' && a.cross & 4 && tr && tr[(a.cross & 3) === 1 ? 'x' : 'z'] === 'green') againstLight++;
      if ((a.kind === 'rail' || a.kind === 'trackCrossing') && was !== a.kind && closed.some(c => Math.abs(c.x - p.x) < 1.2 && Math.abs(c.z - p.z) < 1.2)) ontoClosed++;
      last.set(p.id, a.kind);
    }
  }
  return { where, againstLight, ontoClosed, ps: e.peopleState() };
}

test('the walk grid knows pavements, crosswalks, the road and the crossing box, and walking them costs in that order', async () => {
  const sc = readScene('city-1980s'), e = await town('city-1980s');
  const k = kindsOf(e, sc.ground.width, sc.ground.depth);
  for (const n of ['ground', 'pave', 'crosswalk', 'road', 'box']) assert.ok(k.has(n), `city-1980s has ${n}`);
  assert.ok(k.get('pave') < k.get('ground'), 'pavement is cheaper than open ground');
  assert.ok(k.get('crosswalk') < k.get('road') && k.get('road') < k.get('box'), 'a crosswalk is cheap, the road dear, the crossing box dearer');
  assert.equal(e.walkAt(-5, -5), null, 'nothing off the ground');
});

test('in a town people keep to the pavements, cross at crosswalks and wait for the red light for the road they cross', async () => {
  const { where, againstLight, ps } = walkAbout(await town('city-1980s'), 3000);
  const all = Object.values(where).reduce((a, b) => a + b, 0);
  assert.ok(all > 500, `people walk about (${all})`);
  assert.ok(where.pave / all > 0.4, `mostly on pavements (${(where.pave / all).toFixed(2)})`);
  assert.ok((where.road || 0) / all < 0.06, `seldom on the road away from a crosswalk (${((where.road || 0) / all).toFixed(2)})`);
  assert.ok(sum(ps, 'crosswalks') > 0, 'people cross at crosswalks');
  assert.ok(sum(ps, 'lightWaits') > 0, 'people wait at the lights');
  assert.equal(againstLight, 0, 'nobody steps into a crosswalk while its road has green');
});

test('by the railway people cross the line at level crossings and stations, never while a crossing is closed', async () => {
  const sc = readScene('railway-town'), e = await town('railway-town');
  const k = kindsOf(e, sc.ground.width, sc.ground.depth);
  for (const n of ['rail', 'trackCrossing', 'platform']) assert.ok(k.has(n), `railway-town has ${n}`);
  assert.ok(k.get('trackCrossing') < k.get('rail'), 'crossing at a level crossing or station is cheaper than over open track');
  const { ontoClosed, ps } = walkAbout(e, 4000);
  assert.ok(sum(ps, 'trackCrossings') > 0, 'people cross the line where they should');
  assert.ok(sum(ps, 'platforms') > 0, 'people walk across platforms');
  assert.equal(ontoClosed, 0, 'nobody steps onto the track by a closed crossing');
});

test('over a road bridge people walk on the footway along its side, and the bridges example has people now', async () => {
  const sc = readScene('bridges-and-tunnels'), e = await town('bridges-and-tunnels');
  assert.deepEqual(e.brokenList(), []);
  assert.ok(sc.movers.filter(m => m.part.startsWith('person-basic')).length >= 4, 'people live by the bridges');
  const k = kindsOf(e, sc.ground.width, sc.ground.depth);
  assert.ok(k.has('footway'), 'a bridge has a footway');
  assert.ok(k.get('footway') < k.get('road'), 'the footway is not the road');
  const { where, ps } = walkAbout(e, 4000);
  assert.ok(sum(ps, 'bridges') > 0 && where.footway > 0, `people cross the bridges (${sum(ps, 'bridges')})`);
});

test('walking routes run the same every time', async () => {
  const run = async () => { const e = await town('city-1980s'); e.step(1200); return JSON.stringify(e.peopleState().map(p => [p.id, p.x.toFixed(3), p.z.toFixed(3), p.crosswalks, p.lightWaits])); };
  assert.equal(await run(), await run());
});
