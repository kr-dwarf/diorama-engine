// 0.87: festivals, friends and birthdays, and the person card. A bandstand holds a festival on weekend evenings (or
// when opened by hand) and people gather round it while festival stalls and lights open; strangers who keep passing
// become friends; on a birthday evening friends come over and balloons go up; a tap on a person shows who they are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const read = p => readFileSync(resolve(root, p), 'utf8');
const json = p => JSON.parse(read(p));
const THREE = await imp('vendor/three.module.min.js');
const { SIGNALS, metaCheck, runtimeCheck, JOBS } = await imp('engine/validator/validate.js');
const { qualityCheck } = await imp('engine/validator/quality.js');
const { PROBE } = await imp('engine/core/merge.js');
const { DEFAULT_DOES, buildPlaces, makeWalk, birthdayOf, isBirthday, YEAR_DAYS, FRIEND_AT, knows } = await imp('engine/systems/people.js');
const { createPalette } = await imp('engine/palette/palette.js');
const { makeRng, hashString } = await imp('engine/core/rng.js');
const { createI18n } = await imp('app/i18n.js');
const palette = createPalette(THREE);
const makeCtx = k => ({ THREE, palette, mat: palette.mat, rng: makeRng(hashString('t87:' + k)), cell: 1 });
const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const shownMeshes = obj => { let n = 0; obj.traverse(o => { if (o.isMesh && shown(o)) n++; }); return n; };

test('the festival signal: known to the validator and tried by the merger', () => {
  assert.ok(SIGNALS.includes('festival'));
  assert.deepEqual(PROBE.festival, [false, true]);
  assert.ok(read('engine/validator/validate.js').includes("mod.react(obj, { festival: true });"));
});

test('festival stall and festival lights: pass every check, shut on ordinary days and open for a festival', async () => {
  for (const ref of ['festival-stall@1', 'festival-lights@1']) {
    const file = resolve(root, `parts/${ref}/part.js`);
    const mod = await import(pathToFileURL(file).href);
    assert.ok(mod.meta.listens.includes('festival'));
    assert.ok(metaCheck(mod.meta).ok);
    const r = runtimeCheck(THREE, mod, makeCtx);
    assert.ok(r.ok, JSON.stringify(r.checks.filter(c => !c.ok)));
    assert.deepEqual(qualityCheck(THREE, mod, makeCtx, { src: readFileSync(file, 'utf8') }).warnings, []);
    const obj = mod.build(makeCtx('a'), Object.fromEntries(Object.entries(mod.meta.params || {}).map(([k, p]) => [k, p.default])));
    mod.react(obj, { festival: false, dayPhase: 'night' });
    const shut = shownMeshes(obj);
    mod.react(obj, { festival: true });
    assert.ok(shownMeshes(obj) > shut + 3, `${ref} opens up`);
    mod.react(obj, { festival: false });
    assert.equal(shownMeshes(obj), shut, `${ref} shuts again`);
  }
  const civic = json('packs/civic/pack.json').parts.map(x => (typeof x === 'string' ? x : x.ref));
  assert.ok(civic.includes('festival-stall@1') && civic.includes('festival-lights@1'));
});

test('a bandstand holds festivals: a ring of spots round it, each looking at it', () => {
  assert.deepEqual(DEFAULT_DOES.bandstand, ['festival']);
  const walk = makeWalk(12, 12, () => 1);
  const places = buildPlaces([{ id: 'b', name: 'bandstand', version: 1, does: ['festival'], jobs: [], at: [5, 5], fw: 2, fd: 2, rotate: 0 }], walk);
  const spots = places.get('b').spots.festival;
  assert.ok(spots.length >= 8, `${spots.length} spots`);
  for (const s of spots) {
    assert.ok(!(s.x >= 5 && s.x < 7 && s.z >= 5 && s.z < 7), 'outside the bandstand');
    const want = Math.atan2(6 - s.x, 6 - s.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(s.heading - want), Math.cos(s.heading - want))) < 1e-6, 'faces the middle');
  }
});

async function cityAt(day, hour, weather) {
  const e = makeEngine();
  const s = readScene('theme-city');
  if (weather) s.systems.weather = { type: weather, intensity: 0.8 };
  await e.loadScene(s);
  e.clock.setDay(day); e.clock.set(hour); e.clock.play();
  return e;
}

test('festival: on weekend evenings people gather at the bandstand and the stalls open; not on weekdays or in rain', async () => {
  const sat = await cityAt(5, 17.2);
  for (let i = 0; i < 300; i++) sat.step(1);
  const f = sat.festivalState();
  assert.ok(f.on && f.places >= 1);
  assert.equal(sat.bus.state.festival, true, 'the festival signal is on');
  const going = sat.peopleState().filter(p => p.goal && p.goal.act === 'festival');
  assert.ok(going.length >= 5, `${going.length} on their way or there`);
  const mon = await cityAt(0, 17.2);
  for (let i = 0; i < 300; i++) mon.step(1);
  assert.equal(mon.festivalState().on, false);
  assert.equal(mon.bus.state.festival, false);
  assert.equal(mon.peopleState().filter(p => p.goal && p.goal.act === 'festival').length, 0);
  const wet = await cityAt(5, 17.2, 'rain');
  for (let i = 0; i < 60; i++) wet.step(1);
  assert.equal(wet.festivalState().on, false, 'no festival in the rain');
});

test('festival: opened by hand on a weekday until 22:00, and only where a bandstand stands', async () => {
  const e = await cityAt(1, 15);
  assert.equal(e.festivalState().on, false);
  assert.deepEqual(e.startFestival(), { day: 1, hour: 22 });
  for (let i = 0; i < 300; i++) e.step(1);
  assert.equal(e.festivalState().on, true);
  assert.ok(e.peopleState().some(p => p.goal && p.goal.act === 'festival'));
  e.stopFestival();
  e.step(1);
  assert.equal(e.festivalState().on, false);
  const plain = makeEngine();
  await plain.loadScene(readScene('small-town'));
  assert.equal(plain.festivalState().places, 0);
  assert.equal(plain.startFestival(), null);
  // Nothing of it is saved
  assert.ok(!JSON.stringify(e.serialize()).includes('festival"'));
});

test('strangers who keep passing each other become friends, and know each other from then on', async () => {
  assert.equal(FRIEND_AT, 3);
  const e = makeEngine();
  await e.loadScene(readScene('world-square'));
  e.clock.set(9); e.clock.play();
  for (let i = 0; i < 20000; i++) e.step(1);
  const s = e.socialState();
  assert.ok(s.made.length >= 1, `${s.made.length} friends made`);
  const first = s.log[0];
  const info = e.personInfo(first.a);
  assert.ok(info.friends.some(f => f.id === first.b && f.made), 'the new friend shows on the card');
  // Strangers by the old rule (from the ids) stay as they were without the new friendship
  const a = { id: first.a }, b = { id: first.b };
  assert.equal(knows(a, b, new Map()), null);
  assert.equal(knows(a, b, new Map(), new Set(s.made)), 'friend');
  // Friends made are never saved: a reopened scene starts from the ids again
  assert.ok(!JSON.stringify(e.serialize()).includes('made'));
});

test('birthdays: one day in each 28, and on that evening friends come over and balloons go up', async () => {
  assert.equal(YEAR_DAYS, 28);
  const p = { id: 'firefighter-1' };
  assert.ok(isBirthday(p, birthdayOf(p)) && isBirthday(p, birthdayOf(p) + YEAR_DAYS) && !isBirthday(p, birthdayOf(p) + 1));
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  e.clock.set(12); for (let i = 0; i < 5; i++) e.step(1);
  e.clock.setDay(birthdayOf(p)); e.clock.set(17.3); e.clock.setSpeed(40); e.clock.play();
  assert.equal(e.personInfo('firefighter-1').birthday.inDays, 0);
  let party = null;
  for (let i = 0; i < 15000 && !party; i++) { e.step(1); if (i % 500 === 0) party = e.socialState().parties.find(pt => pt.host === 'firefighter-1') || null; }
  assert.ok(party && party.guests.length >= 1, 'friends came over');
  for (const g of party.guests) assert.equal(e.personInfo(g).visiting.id, party.place);
  e.step(30);
  assert.ok(e.scene.getObjectByName('parties').children.length >= 1, 'balloons over the house');
});

test('the person card: who someone is, who they know and their day', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  e.clock.set(12); for (let i = 0; i < 5; i++) e.step(1);
  const id = e.peopleState().find(p => p.job).id;
  const c = e.personInfo(id);
  for (const k of ['id', 'part', 'job', 'home', 'family', 'workmates', 'friends', 'birthday', 'today', 'state']) assert.ok(k in c, k);
  assert.ok(c.home && c.home.part.startsWith('house-basic@'));
  assert.ok(c.today.works !== undefined && c.today.wake > 0);
  assert.ok(c.birthday.inDays >= 0 && c.birthday.inDays < 28);
  assert.equal(e.personInfo('house-1'), null, 'not a person');
  assert.equal(typeof e.personAt, 'function');
});

test('the app: Festival button, person card with Follow, names and jobs in both languages', () => {
  const html = read('index.html'), app = read('app/app.js');
  for (const id of ['festival', 'person-card', 'pc-name', 'pc-facts', 'pc-follow', 'pc-close']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(app.includes('engine.personAt(') && app.includes('engine.track(followId)') && app.includes('engine.startFestival()'));
  for (const lang of ['en', 'ko']) {
    const i = createI18n(lang);
    assert.equal(i.t('person.names').length, 40);
    for (const j of JOBS) assert.notEqual(i.t('job.' + j), 'job.' + j, `${lang} job.${j}`);
    for (const k of ['festival.open', 'festival.on', 'person.follow', 'person.unfollow', 'person.friends', 'person.birthday', 'person.today', 'person.now']) assert.notEqual(i.t(k), k, `${lang} ${k}`);
    assert.ok(typeof i.t('person.day', '7:00', '21:00') === 'string');
  }
  assert.equal(createI18n('ko').t('festival.open'), '축제');
});

test('the theme city has festival stalls and lights by its bandstand', () => {
  const s = readScene('theme-city');
  const refs = s.parts.map(p => p.part);
  assert.ok(refs.includes('bandstand@1') && refs.includes('festival-stall@1') && refs.includes('festival-lights@1'));
});
