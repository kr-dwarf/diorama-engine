// 0.70: daily life. The clock counts days (day 0 a Monday, days 5 and 6 the weekend). Workers step out once for
// lunch and usually stop at a shop on the way home; at the weekend there is no school, clerks, teachers and mail
// carriers have the day off, and people who are not working sleep in, stay out later and go farther.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const { createClock, weekdayOf, isWeekend, WEEKDAYS } = await imp('engine/systems/clock.js');
const { normalizeScene } = await imp('engine/core/scene.js');
const { createPerson, dayOf, WEEKDAY_JOBS } = await imp('engine/systems/people.js');
const { makeRng } = await imp('engine/core/rng.js');

const flat = (seed = 4) => ({ engine: '0.53', seed, ground: { width: 22, depth: 22 }, parts: [], movers: [] });
const who = (e, part) => e.peopleState().find(p => p.part === part);
const idOf = (e, part) => e.serialize().parts.find(p => p.part === part).id;
function until(e, ok, max = 60 * 240) {
  for (let s = 0; s < max; s += 6) { e.step(6); if (ok(e)) return true; }
  return false;
}

test('the clock counts days: past midnight is the next day, days 5 and 6 are the weekend', () => {
  const seen = [];
  const bus = { emit: (k, v) => { if (k === 'day') seen.push(v); } };
  const c = createClock(bus, { start: '23:00', speed: 3600 });
  c.publish(true);
  assert.equal(c.day, 0); assert.equal(c.weekday, 'mon'); assert.equal(c.weekend, false);
  c.play(true);
  c.tick(1.5);
  assert.equal(c.day, 1, 'midnight passed');
  assert.ok(Math.abs(c.time - 0.5) < 1e-9);
  assert.deepEqual(seen, [0, 1]);
  c.set(10);
  assert.equal(c.day, 1, 'setting the time keeps the day');
  c.setDay(5);
  assert.equal(c.weekday, 'sat'); assert.equal(c.weekend, true);
  c.setDay(13);
  assert.equal(c.weekday, 'sun'); assert.equal(c.weekend, true);
  c.setDay(14);
  assert.equal(c.weekday, 'mon'); assert.equal(c.weekend, false);
  c.setDay(-3);
  assert.equal(c.day, 0);
  assert.deepEqual(c.toJSON(), { start: '10:00', speed: 3600 }, 'day 0 is not written');
  c.setDay(9);
  assert.deepEqual(c.toJSON(), { start: '10:00', speed: 3600, day: 9 });
  assert.equal(WEEKDAYS.length, 7);
  assert.deepEqual([0, 4, 5, 6, 7].map(isWeekend), [false, false, true, true, false]);
  assert.equal(weekdayOf(-1), 'sun');
});

test('a scene keeps its day: saved only when not day 0, read back, and old scenes start on a Monday', async () => {
  assert.equal(normalizeScene(flat()).systems.clock.day, undefined);
  assert.equal(normalizeScene({ ...flat(), systems: { clock: { start: '9:00', day: 12 } } }).systems.clock.day, 12);
  assert.equal(normalizeScene({ ...flat(), systems: { clock: { day: -2 } } }).systems.clock.day, undefined);
  assert.equal(normalizeScene({ ...flat(), systems: { clock: { day: 'x' } } }).systems.clock.day, undefined);
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  assert.equal(e.clock.day, 0);
  assert.equal(e.serialize().systems.clock.day, undefined, 'examples are unchanged');
  e.clock.setDay(6);
  const saved = e.serialize();
  assert.equal(saved.systems.clock.day, 6);
  const e2 = makeEngine(); await e2.loadScene(saved);
  assert.equal(e2.clock.weekday, 'sun');
  assert.equal(e2.clock.weekend, true);
});

test('each person has a day: a lie-in and a later evening at the weekend, unless they work', () => {
  const mk = (id, opts) => createPerson(id, [1, 1], null, 1, makeRng(id.length * 7 + 3), opts);
  const adult = mk('adult-1'), clerk = mk('clerk-1', { job: 'clerk' }), cook = mk('cook-1', { job: 'cook' }), kid = mk('kid-1', { child: true }), mail = mk('mail-1', { job: 'mail' });
  const wd = { day: 2, weekend: false }, we = { day: 5, weekend: true };
  const a0 = dayOf(adult, wd), a1 = dayOf(adult, we);
  assert.equal(a0.wake, adult.wake); assert.equal(a0.back, adult.back);
  assert.ok(a1.wake >= adult.wake + 0.8 && a1.wake <= adult.wake + 2, 'sleeps in by one to two hours');
  assert.ok(a1.back > a0.back && a1.back <= 23, 'stays out later');
  assert.equal(a0.works, false); assert.equal(a0.lunch, null);
  assert.equal(dayOf(clerk, wd).works, true);
  assert.equal(dayOf(clerk, we).works, false, 'a clerk has the weekend off');
  assert.ok(dayOf(clerk, we).wake > clerk.wake, 'and sleeps in');
  assert.equal(dayOf(cook, we).works, true, 'a cook works at the weekend');
  assert.equal(dayOf(cook, we).wake, cook.wake, 'keeping weekday hours');
  const l = dayOf(cook, wd).lunch;
  assert.ok(l >= 11.75 && l <= 13, `lunch at ${l}`);
  assert.equal(dayOf(mail, wd).lunch, null, 'no lunch break on rounds');
  assert.equal(dayOf(kid, wd).school, true);
  assert.equal(dayOf(kid, we).school, false, 'no school at the weekend');
  assert.deepEqual(WEEKDAY_JOBS, ['clerk', 'teacher', 'mail']);
  assert.deepEqual(dayOf(adult, we), dayOf(adult, we), 'the same every time');
});

test('at the weekend the teacher and the children stay away from school; the shopkeeper still works', async () => {
  async function day(d) {
    const e = makeEngine(); await e.loadScene(flat());
    await e.place('house-basic@2', { gx: 3, gz: 3 });
    await e.place('school@1', { gx: 15, gz: 15 });
    await e.place('shop-basic@1', { gx: 15, gz: 4 });
    await e.place('teacher@1', { gx: 6.5, gz: 6.5 });
    await e.place('child@2', { gx: 7.5, gz: 6.5 });
    await e.place('shopkeeper@1', { gx: 8.5, gz: 6.5 });
    assert.deepEqual(e.brokenList(), []);
    e.clock.setDay(d); e.clock.set(10.2);
    const sc = idOf(e, 'school@1'), shop = idOf(e, 'shop-basic@1');
    const seen = { teacher: false, child: false, keeper: false };
    until(e, e => {
      const t = who(e, 'teacher@1'), c = who(e, 'child@2'), k = who(e, 'shopkeeper@1');
      if (t.goal && t.goal.place === sc && t.goal.act === 'work') seen.teacher = true;
      if (c.goal && c.goal.place === sc && c.goal.act === 'school') seen.child = true;
      if (k.goal && k.goal.place === shop && k.goal.act === 'work') seen.keeper = true;
      return false;
    }, 60 * 90);
    return seen;
  }
  assert.deepEqual(await day(3), { teacher: true, child: true, keeper: true }, 'Thursday');
  assert.deepEqual(await day(5), { teacher: false, child: false, keeper: true }, 'Saturday');
});

test('a worker steps out for lunch to a shop, carries nothing back, and goes back to work', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.place('house-basic@2', { gx: 3, gz: 3 });
  await e.place('police-box@1', { gx: 15, gz: 4 });
  await e.place('shop-basic@1', { gx: 15, gz: 15 });
  await e.place('police-officer@1', { gx: 6.5, gz: 6.5 });
  const box = idOf(e, 'police-box@1'), shop = idOf(e, 'shop-basic@1');
  const id = who(e, 'police-officer@1').id;
  const lunch = dayOf({ id, job: 'police' }, { day: 1, weekend: false }).lunch;
  e.clock.setDay(1); e.clock.set(lunch - 0.3);
  const at = (p, place, act) => p.goal && p.goal.place === place && p.goal.act === act && ['inside', 'do'].includes(p.state);
  assert.ok(until(e, e => at(who(e, 'police-officer@1'), box, 'work')), 'at work before lunch');
  e.clock.set(lunch + 0.2);
  let carried = false;
  assert.ok(until(e, e => { const p = who(e, 'police-officer@1'); if (p.carry) carried = true; return at(p, shop, 'shop') && p.lunch; }), 'out to the shop for lunch');
  assert.ok(until(e, e => { const p = who(e, 'police-officer@1'); if (p.carry) carried = true; return at(p, box, 'work'); }), 'back at work');
  assert.equal(carried, false, 'nothing carried from lunch');
  let again = false;
  until(e, e => { if (who(e, 'police-officer@1').lunch) again = true; return false; }, 60 * 60);
  assert.equal(again, false, 'lunch once a day (a short break outside is another thing)');
});

test('on the way home from work most stop at a shop first', async () => {
  let shopFirst = 0, tried = 0;
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  for (const seed of seeds) {
    tried++;
    const e = makeEngine(); await e.loadScene(flat(seed));
    await e.place('house-basic@2', { gx: 3, gz: 3 });
    await e.place('police-box@1', { gx: 15, gz: 4 });
    await e.place('shop-basic@1', { gx: 15, gz: 15 });
    await e.place('bench@1', { gx: 4, gz: 15 });
    await e.place('police-officer@1', { gx: 6.5, gz: 6.5 });
    // Just after their shift, when they are not yet due home
    const d = who(e, 'police-officer@1').day;
    if (d.back < d.workTo + 0.6) { tried--; continue; }
    e.clock.set(d.workTo + 0.2);
    let first = null;
    until(e, e => { const p = who(e, 'police-officer@1'); if (p.goal && !first) first = p.goal.act; return !!first; }, 60 * 10);
    if (first === 'shop') shopFirst++;
  }
  assert.ok(tried >= 5, `${tried} tried`);
  assert.ok(shopFirst >= Math.ceil(tried * 0.6), `${shopFirst} of ${tried} went to the shop first`);
});

test('daily life is the same in two runs, on a weekday and at the weekend', async () => {
  async function run(d) {
    const e = makeEngine(); await e.loadScene(readScene('small-town'));
    e.clock.setDay(d); e.clock.set(7); e.clock.play(true); e.step(60 * 20); return [e.clock.day, e.peopleState()];
  }
  for (const d of [2, 5]) assert.deepEqual(await run(d), await run(d));
});

test('the page shows the day of the week, in both languages', () => {
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  assert.match(html, /id="wday"/);
  const i18n = readFileSync(resolve(root, 'app/i18n.js'), 'utf8');
  for (const w of WEEKDAYS) assert.equal((i18n.match(new RegExp(`'wday\\.${w}'`, 'g')) || []).length, 2, w);
  assert.equal((i18n.match(/'aria\.wday'/g) || []).length, 2);
});

test('on a fast clock a stay lasts its time of day, so people go out more than once or twice a day', async () => {
  async function trips(play) {
    const e = makeEngine(); await e.loadScene(flat());
    await e.place('house-basic@2', { gx: 3, gz: 3 });
    await e.place('shop-basic@1', { gx: 9, gz: 3 });
    await e.place('bench@1', { gx: 3, gz: 9 });
    await e.place('person-basic@2', { gx: 6.5, gz: 6.5 });
    e.clock.setSpeed(1200); e.clock.set(9.5); e.clock.play(play);
    let n = 0, last = null;
    for (let s = 0; s < 9000; s += 3) {
      e.step(3);
      if (play && e.clock.time > 15) e.clock.set(9.5);
      const p = e.peopleState()[0];
      const k = p.goal && ['inside', 'do'].includes(p.state) ? p.goal.act + p.goal.place : null;
      if (k && k !== last) n++;
      last = k;
    }
    return n;
  }
  const stopped = await trips(false), running = await trips(true);
  assert.ok(running > stopped, `running clock: ${running} stops, stopped clock: ${stopped}`);
});
