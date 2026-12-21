// 0.72: people and places. A line outside a full shop that people move up in and go in from, nobody walking in past
// it; customers served one at a time at a market stall's counter while the keeper is there; a bench where someone
// they know sits is chosen over one where a stranger sits, and two who know each other side by side chat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const { createPerson, buildPlaces, makeWalk, stepPerson, personPose, benchPull, knows, QUEUE_MOST } = await imp('engine/systems/people.js');
const { makeRng } = await imp('engine/core/rng.js');

const flat = (seed = 4) => ({ engine: '0.53', seed, ground: { width: 22, depth: 22 }, parts: [], movers: [] });
const sum = (ps, k) => ps.reduce((s, p) => s + (p[k] || 0), 0);
const person = (id, x, z, home, opts) => {
  const p = createPerson(id, [x, z], home, 1, makeRng(id.length * 7 + 3), opts);
  p.wake = 7; p.back = 21;
  return p;
};

test('a shop gets a line outside its door: on open ground, in a row going out, each looking toward the door', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.place('shop-basic@1', { gx: 12, gz: 12 });
  await e.place('market-stall@1', { gx: 5, gz: 5 });
  await e.place('bench@1', { gx: 16, gz: 4 });
  const pls = e.placesState();
  const shop = pls.find(p => p.id.startsWith('shop-basic')), stall = pls.find(p => p.id.startsWith('market-stall'));
  for (const pl of [shop, stall]) {
    const q = pl.spots.queue;
    assert.ok(q && q.length === QUEUE_MOST, `${pl.id} has a line of ${QUEUE_MOST}`);
    for (let k = 1; k < q.length; k++) assert.ok(Math.abs(Math.hypot(q[k].x - q[k - 1].x, q[k].z - q[k - 1].z) - 0.42) < 1e-6, 'a short step apart');
    // Going away from the door
    const d0 = Math.hypot(q[0].x - pl.spots.shop[0].x, q[0].z - pl.spots.shop[0].z), d2 = Math.hypot(q[2].x - pl.spots.shop[0].x, q[2].z - pl.spots.shop[0].z);
    assert.ok(d2 > d0 + 0.8, 'the row goes out from the door');
  }
  assert.equal(pls.find(p => p.id.startsWith('bench')).spots.queue, undefined, 'a bench has no line');
  // At the stall the customers stand in the open at the counter, the keeper behind it
  assert.equal(stall.spots.shop.length, 2);
  assert.ok(stall.spots.shop.every(s => s.z > stall.spots.work[0].z + 0.5), 'customers in front of the counter, the keeper behind');
});

test('when the shop is full people wait in line, move up, go in at the front; nobody walks in past the line', async () => {
  const e = makeEngine(); await e.loadScene(flat(5));
  await e.place('house-basic@2', { gx: 3, gz: 3 });
  await e.place('shop-basic@1', { gx: 12, gz: 12 });
  for (let i = 0; i < 10; i++) await e.place('person-basic@1', { gx: 4.5 + (i % 5), gz: 8.5 + Math.floor(i / 5) });
  assert.deepEqual(e.brokenList(), []);
  const shop = e.placesState().find(p => p.id.startsWith('shop-basic'));
  e.clock.setDay(2); e.clock.set(11.5); e.clock.setSpeed(120); e.clock.play(true);
  let most = 0, movedUp = 0, cut = 0, fromFront = 0;
  let before = new Map();
  for (let s = 0; s < 60 * 240; s += 6) {
    e.step(6);
    const ps = e.peopleState();
    const inLine = ps.filter(p => p.line !== null && p.goal.place === shop.id);
    most = Math.max(most, inLine.length);
    const lineNow = inLine.some(p => p.state === 'do');
    for (const p of ps) {
      const was = before.get(p.id);
      const now = p.goal ? `${p.goal.place}|${p.goal.act}|${p.goal.i}` : '-';
      if (was && was !== now && p.goal && p.goal.place === shop.id) {
        if (p.goal.act === 'queue' && was.startsWith(`${shop.id}|queue|`) && p.goal.i < +was.split('|')[2]) movedUp++;
        if (p.goal.act === 'shop') {
          if (was === `${shop.id}|queue|0`) fromFront++;
          else if (lineNow) cut++;
        }
      }
      before.set(p.id, now);
    }
  }
  const ps = e.peopleState();
  assert.ok(most >= 2, `a line of ${most}`);
  assert.ok(sum(ps, 'lines') >= 4 && sum(ps, 'inLine') >= 2, `lines ${sum(ps, 'lines')}, in after waiting ${sum(ps, 'inLine')}`);
  assert.ok(movedUp >= 1 && fromFront >= 2, `moved up ${movedUp}, in from the front ${fromFront}`);
  assert.equal(cut, 0, 'nobody walked in past a line');
});

test('at a market stall the keeper serves one customer at a time, first come first served, and they take turns talking', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.place('house-basic@2', { gx: 3, gz: 3 });
  await e.place('market-stall@1', { gx: 10, gz: 10 });
  await e.place('shopkeeper@1', { gx: 6.5, gz: 6.5 });
  for (let i = 0; i < 6; i++) await e.place('person-basic@1', { gx: 4.5 + i, gz: 8.5 });
  e.clock.setDay(2); e.clock.set(10); e.clock.setSpeed(120); e.clock.play(true);
  let keeperTalk = 0, custTalk = 0, twoAtOnce = 0, seenServed = 0, visible = true, both = 0, carried = 0;
  const had = new Map();
  for (let s = 0; s < 60 * 60; s += 6) {
    e.step(6);
    const ps = e.peopleState();
    const at = ps.filter(p => p.goal && p.goal.act === 'shop' && p.state === 'do');
    if (at.some(p => !p.visible)) visible = false;
    const k = ps.find(p => p.part === 'shopkeeper@1');
    if (k.talking) keeperTalk++;
    const talking = at.filter(p => p.talking);
    if (talking.length) custTalk++;
    if (talking.length > 1) twoAtOnce++;
    if (talking.length && k.talking) both++;
    if (at.length) seenServed++;
    for (const p of ps) { if (p.bought > (had.get(p.id) || 0) && (p.carry === 'bag' || p.carry === 'flowers')) carried++; had.set(p.id, p.bought); }
  }
  const ps = e.peopleState();
  assert.ok(visible, 'customers at a stall are seen');
  assert.ok(sum(ps, 'bought') >= 2, `bought ${sum(ps, 'bought')}`);
  assert.ok(keeperTalk > 0 && custTalk > 0, `keeper ${keeperTalk}, customer ${custTalk}`);
  assert.equal(twoAtOnce, 0, 'one at a time');
  assert.equal(both, 0, 'they take turns');
  assert.ok(carried >= 1, 'they walk off with what they bought');
});

test('with the keeper away people wait at the counter and leave with nothing; a stall nobody keeps is self-service', async () => {
  // Evening: the keeper's shift is over, the others are still out
  const e = makeEngine(); await e.loadScene(flat(7));
  await e.place('house-basic@2', { gx: 3, gz: 3 });
  await e.place('market-stall@1', { gx: 10, gz: 10 });
  await e.place('shopkeeper@1', { gx: 6.5, gz: 6.5 });
  for (let i = 0; i < 6; i++) await e.place('person-basic@1', { gx: 4.5 + i, gz: 8.5 });
  e.clock.setDay(2); e.clock.set(19); e.clock.setSpeed(60); e.clock.play(true);
  let reached = 0;
  for (let s = 0; s < 60 * 60; s += 6) {
    e.step(6);
    const ps = e.peopleState();
    const k = ps.find(p => p.part === 'shopkeeper@1');
    assert.ok(!(k.goal && k.goal.act === 'work' && k.state === 'do'), 'the keeper is off');
    reached = Math.max(reached, ps.filter(p => p.goal && p.goal.act === 'shop' && p.state === 'do').length);
  }
  let ps = e.peopleState();
  assert.equal(sum(ps, 'bought'), 0, 'nothing bought at the counter without the keeper');
  if (reached) assert.ok(sum(ps, 'gaveUp') >= 1);
  // No shopkeeper in the scene at all: people serve themselves, as in the example scenes
  const g = makeEngine(); await g.loadScene(flat(7));
  await g.place('house-basic@2', { gx: 3, gz: 3 });
  await g.place('market-stall@1', { gx: 10, gz: 10 });
  for (let i = 0; i < 6; i++) await g.place('person-basic@1', { gx: 4.5 + i, gz: 8.5 });
  g.clock.setDay(2); g.clock.set(10); g.clock.setSpeed(120); g.clock.play(true);
  for (let s = 0; s < 60 * 60; s += 6) g.step(6);
  ps = g.peopleState();
  assert.ok(sum(ps, 'bought') >= 2, `self-service bought ${sum(ps, 'bought')}`);
});

test('a bench where someone they know sits pulls them closer; one where a stranger sits pushes them away', () => {
  const pl = { users: { sit: [null, null] } };
  const a = person('fam-a', 0, 0, 'house-1'), b = person('fam-b', 0, 0, 'house-1');
  // A stranger: someone from another home who is not a friend
  let s = null;
  for (let i = 0; i < 50 && !s; i++) { const c = person(`st${i}`, 0, 0, `h${i}`); if (!knows(a, c)) s = c; }
  const ctx = { people: [a, b, s], byId: new Map([a, b, s].map(p => [p.id, p])) };
  assert.equal(benchPull(a, pl, ctx), 0, 'an empty bench');
  pl.users.sit[0] = b.id;
  assert.ok(benchPull(a, pl, ctx) < 0, 'family on it');
  pl.users.sit[0] = s.id;
  assert.ok(benchPull(a, pl, ctx) > 0, 'a stranger on it');
  pl.users.sit[1] = b.id;
  assert.ok(benchPull(a, pl, ctx) < 0, 'someone they know beats a stranger');
});

test('two who know each other side by side on a bench turn toward each other, chat in turns and get up together', () => {
  const walk = makeWalk(20, 20, (x, z) => (x === 5 && z === 5 ? 0 : 1));
  const places = buildPlaces([{ id: 'bench-1', name: 'bench', does: ['sit'], at: [5, 5], fw: 1, fd: 1, rotate: 0 }], walk);
  const pl = places.get('bench-1');
  const a = person('fam-a', 0, 0, 'house-1'), b = person('fam-b', 0, 0, 'house-1');
  const ctx = { hour: 12, now: 0, rate: 0, weather: 'clear', intensity: 0, places, walk, ver: 0, roadAt: () => false, vehicles: [], buses: 0, people: [a, b], byId: new Map([[a.id, a], [b.id, b]]) };
  const sitDown = (p, i) => {
    const sp = pl.spots.sit[i];
    Object.assign(p, { state: 'walk', visible: true, goal: { place: 'bench-1', act: 'sit', i }, path: [[sp.x, sp.z]], pi: 0, x: sp.x, z: sp.z, ver: 0 });
    pl.users.sit[i] = p.id;
    stepPerson(p, 0.05, ctx);
    assert.equal(p.state, 'do');
  };
  sitDown(a, 0);
  assert.equal(a.nb, null, 'alone on the bench');
  const ha = a.heading;
  sitDown(b, 1);
  assert.equal(a.nb, b.id); assert.equal(b.nb, a.id);
  assert.ok(a.heading !== ha && Math.abs(a.heading - ha) <= 0.5 + 1e-9, 'turned a little toward the other');
  assert.equal(a.timer, b.timer, 'they get up at about the same time');
  a.timer = b.timer = 100;
  let aTalks = 0, bTalks = 0, together = 0;
  for (let i = 0; i < 300; i++) {
    stepPerson(a, 0.05, ctx); stepPerson(b, 0.05, ctx);
    const ta = personPose(a).talking, tb = personPose(b).talking;
    if (ta) aTalks++; if (tb) bTalks++; if (ta && tb) together++;
  }
  assert.ok(aTalks > 30 && bTalks > 30, `a ${aTalks}, b ${bTalks}`);
  assert.equal(together, 0, 'one talks while the other listens');
  // A stranger beside them does not chat
  const s = person('zz-stranger', 0, 0, 'house-9');
  assert.equal(knows(a, s), null);
});

test('the same scene goes the same way twice', async () => {
  const run = async () => {
    const e = makeEngine(); await e.loadScene(readScene('world-square'));
    e.clock.setDay(2); e.clock.set(11.5); e.clock.play(true);
    for (let i = 0; i < 300; i++) e.step(6);
    return JSON.stringify(e.peopleState().map(p => [p.id, p.x.toFixed(3), p.z.toFixed(3), p.line, p.chat, p.bought, p.lines]));
  };
  assert.equal(await run(), await run());
});
