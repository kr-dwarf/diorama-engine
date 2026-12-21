// 0.71: people together. People know each other (family at home, workmates, about one pair in five friends); when
// two who know each other pass they wave, and often stop to talk; family members now and then go out together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const { createPerson, knows, familyOf, stepTogether, personPose, FRIEND_SHARE, FAMILY_MOST } = await imp('engine/systems/people.js');
const { poseHeld } = await imp('engine/systems/held.js');
const { makeRng } = await imp('engine/core/rng.js');

const person = (id, x, z, home, opts) => {
  const p = createPerson(id, [x, z], home, 1, makeRng(id.length * 7 + 1), opts);
  p.wake = 7; p.back = 21;
  return p;
};
const walking = (p, to) => { p.state = 'walk'; p.visible = true; p.goal = { place: 'bench-1', act: 'sit', i: 0 }; p.path = [to]; p.pi = 0; return p; };
const ctxFor = (people, extra = {}) => ({ hour: 12, now: 0, rate: 0, weather: 'clear', intensity: 0, roadAt: () => false, people, byId: new Map(people.map(p => [p.id, p])), ...extra });

test('who knows whom: family at home (up to four to a family), workmates, about one pair in five friends', () => {
  const a = person('a1', 0, 0, 'house-1'), b = person('b1', 0, 0, 'house-1');
  assert.equal(knows(a, b), 'family');
  assert.equal(knows(a, b), knows(b, a));
  assert.equal(knows(a, a), null);
  // A home that everyone nearby counts as theirs holds several families
  const many = Array.from({ length: 12 }, (_, i) => person(`p${i}`, 0, 0, 'house-2'));
  const sizes = new Map([['house-2', 12]]);
  const fams = new Map();
  for (const p of many) fams.set(familyOf(p, sizes), (fams.get(familyOf(p, sizes)) || 0) + 1);
  assert.equal(fams.size, 3, 'twelve people at one home are three families');
  assert.ok(FAMILY_MOST === 4);
  // Workmates: both have a job and have worked at the same place
  const c = person('c1', 0, 0, 'house-3', { job: 'clerk' }), d = person('d1', 0, 0, 'house-4', { job: 'clerk' });
  c.lastWork = d.lastWork = 'city-hall-1';
  assert.equal(knows(c, d), 'work');
  d.lastWork = 'shop-2';
  assert.notEqual(knows(c, d), 'work');
  // Friends from a hash of the two ids, about one pair in five
  let friends = 0, n = 0;
  for (let i = 0; i < 90; i++) for (let j = i + 1; j < 90; j++) {
    const k = knows(person(`x${i}`, 0, 0, `h${i}`), person(`x${j}`, 0, 0, `h${j}`));
    assert.ok(k === 'friend' || k === null);
    if (k) friends++;
    n++;
  }
  assert.ok(Math.abs(friends / n - FRIEND_SHARE) < 0.05, `friends ${friends}/${n}`);
});

test('two who know each other wave as they pass, and some stop to talk, facing each other', () => {
  let talked = 0, waved = 0;
  for (let i = 0; i < 30; i++) {
    const a = walking(person(`f${i}a`, 5, 5, `home-${i}`), [8, 5]);
    const b = walking(person(`f${i}b`, 5.6, 5, `home-${i}`), [2, 5]);
    const ctx = ctxFor([a, b]);
    stepTogether([a, b], ctx);
    assert.equal(a.meets, 1); assert.equal(b.meets, 1);
    assert.ok(a.waveT > 0 && b.waveT > 0, 'both wave');
    if (a.state === 'talk') {
      talked++;
      assert.equal(b.state, 'talk');
      assert.equal(a.talk.with, b.id); assert.equal(b.talk.with, a.id);
      assert.ok(Math.abs(a.heading - Math.PI / 2) < 1e-9 && Math.abs(b.heading + Math.PI / 2) < 1e-9, 'facing each other');
      assert.ok(a.timer >= 3 && a.timer === b.timer);
      assert.ok(personPose(a).talking && personPose(a).wave);
    } else { waved++; assert.equal(b.state, 'walk'); }
    // The same two do not meet again for a minute
    if (a.state === 'walk') {
      stepTogether([a, b], ctx);
      assert.equal(a.meets, 1);
      stepTogether([a, b], ctxFor([a, b], { now: 61 }));
      assert.equal(a.meets, 2);
    }
  }
  assert.ok(talked >= 4 && waved >= 4, `talked ${talked}, waved ${waved}`);
});

test('strangers pass as before; a hurry, rain or the road means a wave and no talk', () => {
  // Strangers: find a pair that is not friends
  let i = 0, a, b;
  do { a = walking(person(`s${i}a`, 5, 5, `ha${i}`), [8, 5]); b = walking(person(`s${i}b`, 5.5, 5, `hb${i}`), [2, 5]); i++; } while (knows(a, b));
  stepTogether([a, b], ctxFor([a, b]));
  assert.ok(!a.meets && !(a.waveT > 0) && a.state === 'walk');
  for (const how of ['work', 'rain', 'road']) {
    for (let j = 0; j < 20; j++) {
      const p = walking(person(`h${j}a`, 5, 5, `fam${j}`, how === 'work' ? { job: 'clerk' } : {}), [8, 5]);
      const q = walking(person(`h${j}b`, 5.5, 5, `fam${j}`), [2, 5]);
      if (how === 'work') p.goal = { place: 'office-1', act: 'work', i: 0 };
      const ctx = ctxFor([p, q], how === 'rain' ? { weather: 'rain', intensity: 0.6 } : how === 'road' ? { roadAt: () => true } : {});
      stepTogether([p, q], ctx);
      assert.notEqual(p.state, 'talk', how);
      if (how === 'road') assert.ok(!p.meets, 'nobody stops to greet on the road');
      else assert.ok(p.waveT > 0, `${how}: still a wave`);
    }
  }
});

test('a wave lifts the free arm and a speaker moves a hand; parts without arms are left alone', () => {
  const arm = () => ({ isObject3D: true, rotation: { x: 0 }, add() {} });
  const obj = { userData: { arms: [arm(), arm()] }, add() {} };
  const mv = { obj, mod: { meta: { maxHeight: 0.8 } }, m: { id: 'w1' } };
  poseHeld(mv, { action: 'walk', phase: 0, carry: null, umbrella: false, wave: true });
  assert.ok(obj.userData.arms[0].rotation.x < -2, 'raised');
  poseHeld(mv, { action: 'talk', phase: Math.PI / 2, carry: null, umbrella: false, talking: true });
  assert.ok(obj.userData.arms[0].rotation.x < -0.9, 'a hand moves while speaking');
  const bare = { obj: { userData: {}, add() {} }, mod: { meta: {} }, m: { id: 'w2' } };
  assert.doesNotThrow(() => poseHeld(bare, { action: 'talk', phase: 1, talking: true, wave: true }));
});

test('a talk ends after its time and both walk on to where they were going', async () => {
  const e = makeEngine(); await e.loadScene(readScene('world-square'));
  e.clock.setDay(2); e.clock.set(10); e.clock.play(true);
  const seen = new Map(), longest = new Map();
  let talks = 0;
  for (let s = 0; s < 9000; s += 6) {
    e.step(6);
    for (const p of e.peopleState()) {
      if (p.talk) {
        seen.set(p.id, (seen.get(p.id) || 0) + 6);
        longest.set(p.id, Math.max(longest.get(p.id) || 0, seen.get(p.id)));
      } else seen.delete(p.id);
    }
  }
  const ps = e.peopleState();
  for (const p of ps) talks += p.talks;
  assert.ok(talks >= 10, `talks ${talks}`);
  // Never longer than the longest talk (16 s on the screen) and the steps of a meeting
  assert.ok(Math.max(...longest.values()) <= 60 * 18, `longest ${Math.max(...longest.values())} steps`);
  for (const p of ps) if (p.talk) assert.ok(ps.some(q => q.id === p.talk && q.talk), 'talking to someone who is talking');
});

test('family members go out together, side by side, to the same place', async () => {
  const e = makeEngine(); await e.loadScene(readScene('railway-town'));
  e.clock.setDay(5); e.clock.set(9); e.clock.play(true);
  const gaps = [], pairs = new Set();
  let samePlace = 0;
  for (let s = 0; s < 9000; s += 6) {
    e.step(6);
    const ps = e.peopleState(), by = new Map(ps.map(p => [p.id, p]));
    for (const p of ps) {
      if (!p.with || p.id > p.with) continue;
      const q = by.get(p.with);
      if (!q) continue;
      pairs.add(`${p.id}|${q.id}`);
      assert.equal(p.home, q.home, 'they live together');
      if (p.state === 'walk' && q.state === 'walk' && q.with === p.id) {
        gaps.push(Math.hypot(p.x - q.x, p.z - q.z));
        if (p.goal && q.goal && p.goal.place === q.goal.place) samePlace++;
      }
    }
  }
  assert.ok(pairs.size >= 1, 'someone went out together');
  gaps.sort((a, b) => a - b);
  assert.ok(gaps[gaps.length >> 1] < 0.6, `median gap ${gaps[gaps.length >> 1]}`);
  assert.ok(samePlace > gaps.length * 0.9);
});

test('drawn side by side only while walking together', () => {
  const p = person('side1', 5, 5, 'h');
  p.state = 'walk'; p.heading = 0;
  assert.equal(personPose(p).x, 5);
  p.with = 'side2'; p.side = 0.17;
  assert.ok(Math.abs(personPose(p).x - 5.17) < 1e-9);
  p.state = 'inside';
  assert.equal(personPose(p).x, 5);
});

test('the same scene gives the same meetings, talks and walks together', async () => {
  const run = async () => {
    const e = makeEngine(); await e.loadScene(readScene('world-square'));
    e.clock.setDay(5); e.clock.set(10); e.clock.play(true);
    e.step(4200);
    return JSON.stringify(e.peopleState().map(p => [p.id, p.state, p.x.toFixed(4), p.z.toFixed(4), p.talk, p.with, p.meets, p.talks]));
  };
  assert.equal(await run(), await run());
});

test('someone alone has nobody to meet and walks on', () => {
  const p = walking(person('alone', 3, 3, 'h'), [6, 3]);
  stepTogether([p], ctxFor([p]));
  assert.equal(p.state, 'walk');
  assert.ok(!p.meets);
});
