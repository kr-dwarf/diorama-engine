// 0.88: more happenings and the world joined up. A child sits on a seat, not inside it; a police car brings a lost
// child home, a tow truck takes a broken-down bus to the garage, a moving truck goes from house to house; the fuel
// truck fills a waiting plane, soldiers march, knights walk their rounds, a gondola takes riders and the mail carrier
// starts at the post office; buses run on lines with a hub to change at; lines show who goes where; news shows up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const read = p => readFileSync(resolve(root, p), 'utf8');
const json = p => JSON.parse(read(p));
const { metaCheck } = await imp('engine/validator/validate.js');
const { sitLift, CHILD_SEAT, personPose, isFerry, PATROL_AT, MAIL_ROUND } = await imp('engine/systems/people.js');
const { HAPPENING_KIND } = await imp('engine/systems/happenings.js');
const { createI18n } = await imp('app/i18n.js');
const NEW = ['police-car', 'tow-truck', 'moving-truck'];
const flat = () => ({ engine: '0.53', seed: 11, ground: { width: 24, depth: 24 }, parts: [], movers: [] });
const roadCells = (e, w = 40, d = 40) => { const out = []; for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) { const k = e.walkAt(x + 0.5, z + 0.5); if (k && k.kind === 'road') out.push([x, z]); } return out; };
async function onRoad(e, ref, every = 7) {
  for (const [x, z] of roadCells(e).filter((_, i) => i % every === 3)) { const r = await e.place(ref, { gx: x + 0.5, gz: z + 0.5 }); if (r.ok) return true; }
  return false;
}
const run = (e, steps, until) => { for (let i = 0; i < steps; i += 60) { e.step(60); if (until && until()) return true; } return !until; };

test('a sitting child is raised onto the seat; standing, walking and grown-ups are as before', () => {
  assert.equal(CHILD_SEAT, 0.11);
  assert.equal(sitLift(true, 'sit', 0.04), 0.04 + 0.11);
  assert.equal(sitLift(false, 'sit', 0.04), 0.04);
  assert.equal(sitLift(true, 'stand', 0.04), 0.04);
  assert.ok(sitLift(true, 'sit', -0.13) > -0.13 && sitLift(true, 'sit', -0.13) < 0, 'on the ground, a child sits a little higher');
  const p = { x: 1, z: 1, heading: 0, lift: 0.04, visible: true, action: 'sit', child: true, state: 'do' };
  assert.ok(Math.abs(personPose(p).y - 0.15) < 1e-9);
  assert.equal(personPose({ ...p, child: false }).y, 0.04);
});

test('the three new vehicles pass the contract, are frozen, are in the today pack and have names', async () => {
  const frozen = json('parts/frozen.json'), pack = json('packs/today/pack.json').parts.map(r => (typeof r === 'string' ? r : r.ref));
  for (const name of NEW) {
    const ref = `${name}@1`, { meta } = await imp(`parts/${ref}/part.js`);
    assert.ok(metaCheck(meta).ok, ref);
    assert.ok(JSON.stringify(frozen).includes(ref), `${ref} frozen`);
    assert.ok(pack.includes(ref), `${ref} in the today pack`);
    assert.ok(/No (badge|company)/.test(read(`parts/${ref}/part.js`)), `${ref} says it carries no lettering`);
    for (const lang of ['en', 'ko']) assert.notEqual(createI18n(lang).t(`part.${ref}`), `part.${ref}`, `${ref} ${lang}`);
  }
  assert.equal(HAPPENING_KIND((await imp('parts/police-car@1/part.js')).meta), 'police');
  assert.equal(HAPPENING_KIND((await imp('parts/tow-truck@1/part.js')).meta), 'tow');
  assert.equal(HAPPENING_KIND((await imp('parts/moving-truck@1/part.js')).meta), 'moving');
  assert.equal(HAPPENING_KIND((await imp('parts/fuel-truck@1/part.js')).meta), 'fuel');
  assert.equal(HAPPENING_KIND((await imp('parts/car-basic@2/part.js')).meta), null);
});

test('a police car finds a lost child and brings them home; the news says so', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  assert.ok(await onRoad(e, 'police-car@1'));
  for (const [x, z] of [[5.5, 5.5], [12.5, 20.5], [20.5, 12.5]]) await e.place('child@2', { gx: x, gz: z });
  const news = []; e.bus.on('notice', n => news.push(n.kind));
  e.clock.set(10); e.clock.play();
  let lost = null;
  run(e, 60 * 600, () => (lost = e.loseChild()));
  assert.ok(lost, 'a child got lost');
  assert.equal(e.peopleState().find(p => p.id === lost).state, 'lost');
  assert.ok(run(e, 60 * 400, () => e.happeningsState().counts.broughtHome > 0), 'brought home');
  const p = e.peopleState().find(q => q.id === lost);
  assert.ok(p.goal && p.goal.act === 'home' && p.broughtHome === 1, 'walking in at their own door');
  assert.ok(news.includes('lost') && news.includes('home'));
});

test('a bus breaks down, pulls over and is towed to the gas station, where it is left mended', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  assert.ok(await onRoad(e, 'tow-truck@1'));
  e.clock.set(10); e.clock.play();
  run(e, 300);
  const id = e.breakDown();
  assert.ok(id);
  let towed = false;
  assert.ok(run(e, 60 * 600, () => { const b = e.happeningsState().broken.find(x => x.id === id); if (b && b.towedBy) towed = true; return towed && !e.happeningsState().broken.length; }), 'towed and mended');
  assert.ok(towed);
  assert.equal(e.happeningsState().counts.towed, 1);
  assert.ok(e.notices().some(n => n.kind === 'breakdown') && e.notices().some(n => n.kind === 'mended'));
});

test('the moving truck stops in front of houses in the day, with its back open', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  assert.ok(await onRoad(e, 'moving-truck@1'));
  e.clock.set(10); e.clock.play();
  let open = false;
  assert.ok(run(e, 60 * 400, () => { const c = e.happeningsState().crews[0]; if (c.unloading) open = true; return c.moves >= 1 && open; }));
  e.clock.set(20);
  run(e, 60 * 40);
  assert.ok(!e.happeningsState().crews[0].unloading, 'not at night');
});

test('a plane waiting on the runway waits for the fuel truck, which fills it', async () => {
  const e = makeEngine(); await e.loadScene(readScene('airport'));
  assert.ok(await onRoad(e, 'fuel-truck@1', 5));
  e.clock.set(10); e.clock.play();
  assert.ok(run(e, 60 * 1500, () => e.happeningsState().counts.refuels > 0), 'a plane was filled');
});

test('soldiers march in file at 15:00 on a weekday, knights walk their rounds, a gondola takes riders', async () => {
  const e = makeEngine(); await e.loadScene(readScene('theme-city'));
  e.clock.setDay(1); e.clock.set(14.7); e.clock.setSpeed(40); e.clock.play();
  let seen = null;
  run(e, 60 * 300, () => { const m = e.marchState(); if (m.on && m.files.length) seen = m; return !!seen; });
  assert.ok(seen && seen.marched.length >= 2, 'a march');
  const ps = e.peopleState();
  assert.ok(ps.filter(p => seen.marched.includes(p.id)).every(p => p.job === 'soldier'));
  assert.ok(ps.filter(p => p.part.startsWith('knight@')).some(p => p.patrols > 0), 'knights on their rounds');
  assert.ok(isFerry({ kind: 'mover', travel: 'water', name: 'gondola' }));
  assert.ok(PATROL_AT.has('castle-tower') && PATROL_AT.has('gatehouse'));
});

test('a mail carrier fetches the letters at the post office first, and again every few postboxes', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  for (const [ref, x, z] of [['post-office@1', 2, 2], ['postbox@2', 10, 3], ['postbox@2', 16, 8], ['postbox@2', 6, 16], ['postbox@2', 18, 18], ['postbox@2', 12, 12], ['house-basic@1', 2, 19]]) assert.ok((await e.place(ref, { gx: x, gz: z })).ok, ref);
  assert.ok((await e.place('mail-carrier@1', { gx: 8.5, gz: 10.5 })).ok);
  e.clock.setDay(2); e.clock.set(8.5); e.clock.play();
  assert.ok(run(e, 60 * 1200, () => e.peopleState().find(p => p.job === 'mail').office > 0), 'at the post office');
  assert.equal(MAIL_ROUND, 4);
});

test('buses in the theme city run on two lines that meet at a hub, and move along their stops', async () => {
  const e = makeEngine(); await e.loadScene(readScene('theme-city'));
  const lines = e.busLines();
  assert.ok(lines.length >= 2);
  assert.ok(lines.every(l => l.hub === lines[0].hub && l.stops[0] === l.hub && l.buses.length >= 1));
  e.clock.setDay(2); e.clock.set(9); e.clock.play();
  run(e, 60 * 300);
  const bs = e.busState();
  assert.ok(bs.every(b => b.line), 'each bus is on a line');
  assert.ok(bs.some(b => b.next > 0), 'and has gone past a stop');
  // Two stops or fewer: no lines
  const c = makeEngine(); await c.loadScene(readScene('city-hall-square'));
  assert.deepEqual(c.busLines(), []);
});

test('who goes where: lines from homes to work, school and shops, and the bus lines; one person stands out', async () => {
  const e = makeEngine(); await e.loadScene(readScene('theme-city'));
  assert.equal(e.routes, false);
  e.clock.setDay(2); e.clock.set(9); e.clock.play();
  run(e, 60 * 200);
  assert.equal(e.setRoutes(true), true);
  const r = e.routesState();
  assert.ok(r.arcs.length > 0 && r.loops >= 2 && r.drawn > 0);
  assert.ok(r.arcs.some(a => a.kind === 'work'));
  const who = r.arcs[0].who;
  e.focusRoutes(who);
  assert.ok(e.routesState().arcs.filter(a => a.own).every(a => a.who === who));
  assert.equal(e.setRoutes(false), false);
  assert.equal(e.routesState().drawn, 0);
});

test('news: a festival is news once; the page shows short notes that go to the place', async () => {
  const e = makeEngine(); await e.loadScene(readScene('theme-city'));
  e.clock.setDay(5); e.clock.set(16.9); e.clock.play();
  run(e, 60 * 30);
  const n = e.notices().filter(x => x.kind === 'festival');
  assert.equal(n.length, 1);
  assert.ok(Number.isFinite(n[0].x) && Number.isFinite(n[0].z));
  assert.ok(e.lookAtCell && typeof e.lookAtCell === 'function');
  const html = read('index.html'), app = read('app/app.js');
  assert.ok(html.includes('id="routes"') && html.includes('id="notices"'));
  assert.ok(app.includes("engine.bus.on('notice'") && app.includes('engine.lookAtCell(') && app.includes('engine.focusRoutes('));
  for (const lang of ['en', 'ko']) {
    const i18n = createI18n(lang);
    for (const k of ['routes.show', 'routes.hide', 'toast.routes', 'notice.fire', 'notice.ill', 'notice.lost', 'notice.home', 'notice.breakdown', 'notice.mended', 'notice.festival', 'notice.birthday', 'notice.moving', 'person.line']) assert.notEqual(i18n.t(k), k, `${lang} ${k}`);
    for (const k of ['patrol', 'lost', 'march']) assert.ok(i18n.t('person.doing')[k], `${lang} doing ${k}`);
  }
});
