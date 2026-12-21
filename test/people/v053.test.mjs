// 0.53: people at work. Ten workers (police officer, firefighter, doctor, nurse, cook, shopkeeper, teacher, mail
// carrier, street cleaner, farmer) and two workplaces (police box, clinic). In working hours a worker goes to a place
// that takes its job; mail carriers, street cleaners and farmers make rounds between places. Everyone else chooses as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';
import * as THREE from '../../vendor/three.module.min.js';
// 0.79: the packs hold the resized parts (name@2, docs/size-chart.md) where there is one
const now = ref => { for (let v = 9; v > 1; v--) { try { readFileSync(new URL(`../../parts/${ref}@${v}/part.js`, import.meta.url)); return `${ref}@${v}`; } catch { /* no such version */ } } return `${ref}@1`; };

const { metaCheck, ACTIVITIES, JOBS } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const { createPalette } = await import(pathToFileURL(resolve(root, 'engine/palette/palette.js')).href);
const { makeRng } = await import(pathToFileURL(resolve(root, 'engine/core/rng.js')).href);
const mod = async ref => import(pathToFileURL(resolve(root, `parts/${ref}/part.js`)).href);

const WORKERS = { 'police-officer': 'police', firefighter: 'firefighter', doctor: 'doctor', nurse: 'nurse', cook: 'cook', shopkeeper: 'shopkeeper', teacher: 'teacher', 'mail-carrier': 'mail', 'street-cleaner': 'cleaner', farmer: 'farmer' };
const PLACES = { 'police-box': ['police'], clinic: ['doctor', 'nurse'] };
const flat = () => ({ engine: '0.53', seed: 4, ground: { width: 22, depth: 22 }, parts: [], movers: [] });
function until(e, ok, max = 60 * 240) {
  for (let s = 0; s < max; s += 6) { e.step(6); if (ok(e)) return true; }
  return false;
}
const who = (e, part) => e.peopleState().find(p => p.part === part);
const idOf = (e, part) => e.serialize().parts.find(p => p.part === part).id;

test('the contract knows work: ten jobs, work as an activity, job on a worker and jobs on a workplace', async () => {
  assert.ok(ACTIVITIES.includes('work'));
  for (const job of Object.values(WORKERS)) assert.ok(JOBS.includes(job), job); // 0.56 added clerk
  for (const [ref, job] of Object.entries(WORKERS)) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.equal(m.job, job, ref);
    assert.ok(metaCheck(m).ok, ref);
    assert.ok(!metaCheck({ ...m, job: 'astronaut' }).ok, `${ref}: an unknown job is refused`);
    assert.ok(!metaCheck({ ...m, age: 'child' }).ok, `${ref}: a child has no job`);
  }
  for (const [ref, jobs] of Object.entries(PLACES)) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.deepEqual(m.jobs, jobs);
    assert.ok(m.does.includes('work'));
    assert.ok(metaCheck(m).ok, ref);
    assert.ok(!metaCheck({ ...m, jobs: ['astronaut'] }).ok, `${ref}: unknown jobs are refused`);
    assert.ok(!metaCheck({ ...m, jobs: undefined }).ok, `${ref}: doing work needs jobs`);
    assert.ok(!metaCheck({ ...m, job: 'police' }).ok, `${ref}: a building is not a worker`);
  }
  const officer = (await mod('police-officer@1')).meta;
  assert.ok(!metaCheck({ ...officer, jobs: ['police'] }).ok, 'a worker has no jobs list');
});

test('each worker holds its tool at work and puts it away to walk', async () => {
  const palette = createPalette(THREE);
  for (const ref of Object.keys(WORKERS)) {
    const m = await mod(`${ref}@1`);
    const ctx = { THREE, palette, mat: palette.mat, rng: makeRng(3), cell: 1 };
    const obj = m.build(ctx, {});
    const tool = obj.userData.tool || obj.children.map(c => c.userData.tool).find(Boolean);
    const box = new THREE.Box3().setFromObject(obj);
    assert.ok(box.max.y <= m.meta.maxHeight + 1e-6 && box.max.x <= 0.5 && box.min.x >= -0.5, `${ref} stays in its cell and height`);
    if (ref === 'doctor' || ref === 'mail-carrier') { assert.ok(!tool, `${ref} holds no tool: a stethoscope is worn, letters are carried`); continue; }
    assert.ok(tool, `${ref} has a tool`);
    m.pose(obj, { action: 'work', phase: 1, carry: null });
    assert.equal(tool.visible, true, `${ref} holds the tool at work`);
    m.pose(obj, { action: 'walk', phase: 1, carry: null });
    assert.equal(tool.visible, false, `${ref} puts it away to walk`);
  }
});

test('a police officer and a doctor go to work in the morning and leave work in the evening', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('house-basic@2', { gx: 3, gz: 3 })).ok);
  assert.ok((await e.place('police-box@2', { gx: 15, gz: 4 })).ok);
  assert.ok((await e.place('clinic@2', { gx: 15, gz: 15 })).ok);
  assert.ok((await e.place('police-officer@1', { gx: 6.5, gz: 6.5 })).ok);
  assert.ok((await e.place('doctor@1', { gx: 7.5, gz: 6.5 })).ok);
  assert.ok((await e.place('person-basic@2', { gx: 8.5, gz: 6.5 })).ok);
  assert.deepEqual(e.brokenList(), []);
  const box = idOf(e, 'police-box@2'), clinic = idOf(e, 'clinic@2');
  assert.ok(e.placesState().some(pl => pl.id === box && pl.does.includes('work') && pl.jobs.includes('police')));
  assert.equal(who(e, 'police-officer@1').job, 'police');
  assert.equal(who(e, 'person-basic@2').job, null);
  e.clock.set(9.6);
  let plainAtWork = false;
  const at = (p, id) => p.goal && p.goal.act === 'work' && p.goal.place === id && (p.state === 'inside' || p.state === 'do');
  assert.ok(until(e, e => { const g = who(e, 'person-basic@2'); if (g.goal && g.goal.act === 'work') plainAtWork = true; return at(who(e, 'police-officer@1'), box); }), 'the officer gets to the police box');
  assert.ok(until(e, e => at(who(e, 'doctor@1'), clinic)), 'the doctor gets to the clinic');
  assert.equal(plainAtWork, false, 'someone with no job does not go to work');
  e.clock.set(22);
  assert.ok(until(e, e => { const p = who(e, 'police-officer@1'); return !(p.goal && p.goal.act === 'work'); }), 'the officer leaves work at night');
  assert.ok(until(e, e => { const p = who(e, 'doctor@1'); return !(p.goal && p.goal.act === 'work'); }), 'the doctor leaves work at night');
  let back = false;
  until(e, e => { const p = who(e, 'doctor@1'); if (p.goal && p.goal.act === 'work') back = true; return false; }, 60 * 60);
  assert.equal(back, false, 'no one goes to work in the night');
});

test('old buildings take workers too: a firefighter at the fire station, a teacher at school', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('fire-station@1', { gx: 4, gz: 14 })).ok);
  assert.ok((await e.place('school@2', { gx: 15, gz: 15 })).ok);
  assert.ok((await e.place('firefighter@1', { gx: 6.5, gz: 6.5 })).ok);
  assert.ok((await e.place('teacher@1', { gx: 7.5, gz: 6.5 })).ok);
  const fs = idOf(e, 'fire-station@1'), sc = idOf(e, 'school@2');
  e.clock.set(9.6);
  assert.ok(until(e, e => { const p = who(e, 'firefighter@1'); return p.goal && p.goal.place === fs && p.goal.act === 'work' && ['inside', 'do'].includes(p.state); }), 'firefighter at the fire station');
  assert.ok(until(e, e => { const p = who(e, 'teacher@1'); return p.goal && p.goal.place === sc && p.goal.act === 'work' && ['inside', 'do'].includes(p.state); }), 'teacher at school');
});

test('a mail carrier makes rounds between postboxes, carrying a letter at each', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  for (const [gx, gz] of [[4, 4], [16, 4], [10, 16]]) assert.ok((await e.place('postbox@2', { gx, gz })).ok);
  assert.ok((await e.place('mail-carrier@1', { gx: 9.5, gz: 9.5 })).ok);
  e.clock.set(9.6);
  const seen = new Set(); let letter = false;
  until(e, e => { const p = who(e, 'mail-carrier@1'); if (p.goal && p.goal.act === 'work' && p.state === 'do') { seen.add(p.goal.place); if (p.carry === 'letter') letter = true; } return seen.size >= 2; }, 60 * 360);
  assert.ok(seen.size >= 2, `visits more than one postbox (saw ${seen.size})`);
  assert.ok(letter, 'holds a letter at the box');
});

test('work is the same in two runs', async () => {
  async function run() {
    const e = makeEngine(); await e.loadScene(flat());
    await e.place('police-box@2', { gx: 15, gz: 4 }); await e.place('postbox@2', { gx: 4, gz: 15 }); await e.place('postbox@2', { gx: 15, gz: 15 });
    await e.place('police-officer@1', { gx: 6.5, gz: 6.5 }); await e.place('mail-carrier@1', { gx: 7.5, gz: 6.5 });
    e.clock.set(9); e.step(60 * 60); return e.peopleState();
  }
  assert.deepEqual(await run(), await run());
});

test('packs and scenes have the workers, and every new part is frozen', async () => {
  const frozen = JSON.parse(readFileSync(resolve(root, 'parts/frozen.json'), 'utf8'));
  const flatFrozen = JSON.stringify(frozen);
  for (const ref of [...Object.keys(WORKERS), ...Object.keys(PLACES)]) assert.ok(flatFrozen.includes(`"${ref}@1"`), `${ref} is frozen`);
  const pack = n => JSON.parse(readFileSync(resolve(root, `packs/${n}/pack.json`), 'utf8')).parts.map(p => typeof p === 'string' ? p : p.ref);
  for (const ref of ['police-officer', 'firefighter', 'doctor', 'nurse', 'cook', 'shopkeeper', 'teacher', 'mail-carrier', 'street-cleaner', 'police-box', 'clinic']) assert.ok(pack('today').includes(now(ref)), `today has ${ref}`);
  for (const n of ['joseon', 'medieval']) assert.ok(pack(n).includes('farmer@1'), `${n} has farmers`);
  assert.ok(pack('eighties').includes('police-box@2'));
  assert.ok(pack('future').includes(now('clinic')));
  for (const n of ['joseon', 'medieval']) for (const ref of ['police-box@2', now('clinic'), 'police-officer@1', 'doctor@1']) assert.ok(!pack(n).includes(ref), `${n} has no ${ref}`);
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  assert.deepEqual(e.brokenList(), []);
  const jobs = new Set(e.peopleState().map(p => p.job).filter(Boolean));
  assert.ok(jobs.size >= 8, `small town has many jobs (${[...jobs]})`);
});
