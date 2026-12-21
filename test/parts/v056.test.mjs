// 0.56: city hall. Eight parts (city hall, clerk, library, clock tower, fountain, notice board, flower planter,
// sculpture), a new job for the clerk, a "City hall square" pack and example, and cars that turn round in a smooth
// loop at the dead end of a road instead of a tight U-turn on the spot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';
import * as THREE from '../../vendor/three.module.min.js';
// 0.79: the packs hold the resized parts (name@2, docs/size-chart.md) where there is one
const now = ref => { for (let v = 9; v > 1; v--) { try { readFileSync(new URL(`../../parts/${ref}@${v}/part.js`, import.meta.url)); return `${ref}@${v}`; } catch { /* no such version */ } } return `${ref}@1`; };

const { metaCheck, JOBS } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const { buildNetwork } = await import(pathToFileURL(resolve(root, 'engine/roads/roads.js')).href);
const { buildRoadMarks } = await import(pathToFileURL(resolve(root, 'engine/roads/marks.js')).href);
const { turnLoop } = await import(pathToFileURL(resolve(root, 'engine/systems/movers.js')).href);
const net = roads => buildNetwork(roads.map(r => ({ ...r, axis: r.from[1] === r.to[1] ? 'x' : 'z' })));
const mod = async ref => import(pathToFileURL(resolve(root, `parts/${ref}/part.js`)).href);

const NEW = ['city-hall', 'clerk', 'library', 'clock-tower', 'fountain', 'notice-board', 'planter', 'sculpture'];
const pack = n => JSON.parse(readFileSync(resolve(root, `packs/${n}/pack.json`), 'utf8')).parts.map(p => typeof p === 'string' ? p : p.ref);
const flat = () => ({ engine: '0.53', seed: 6, ground: { width: 22, depth: 22 }, parts: [], movers: [] });
function until(e, ok, max = 60 * 240) {
  for (let s = 0; s < max; s += 6) { e.step(6); if (ok(e)) return true; }
  return false;
}
const who = (e, part) => e.peopleState().find(p => p.part === part);
const idOf = (e, part) => e.serialize().parts.find(p => p.part === part).id;

test('the eight new parts pass the contract and are frozen; clerk is a job that city hall and the library take', async () => {
  const frozen = JSON.stringify(JSON.parse(readFileSync(resolve(root, 'parts/frozen.json'), 'utf8')));
  for (const ref of NEW) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.ok(metaCheck(m).ok, ref);
    assert.ok(frozen.includes(`"${ref}@1"`), `${ref} is frozen`);
  }
  assert.ok(JOBS.includes('clerk'));
  assert.equal((await mod('clerk@1')).meta.job, 'clerk');
  for (const ref of ['city-hall', 'library']) {
    const m = (await mod(`${ref}@1`)).meta;
    assert.ok(m.jobs.includes('clerk') && m.does.includes('work'), `${ref} takes clerks`);
  }
});

test('a clerk goes to work at city hall in the morning', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.ok((await e.place('city-hall@2', { gx: 14, gz: 4 })).ok);
  assert.ok((await e.place('clerk@1', { gx: 6.5, gz: 12.5 })).ok);
  assert.deepEqual(e.brokenList(), []);
  const hall = idOf(e, 'city-hall@2');
  e.clock.set(9.6);
  assert.ok(until(e, e => { const p = who(e, 'clerk@1'); return p.goal && p.goal.act === 'work' && p.goal.place === hall && ['inside', 'do'].includes(p.state); }), 'the clerk gets to city hall');
});

test('packs: a City hall square pack, and today, eighties and future gain city hall parts; old eras do not', () => {
  const index = JSON.parse(readFileSync(resolve(root, 'packs/index.json'), 'utf8'));
  assert.ok(JSON.stringify(index).includes('"civic"'));
  for (const ref of NEW) assert.ok(pack('civic').includes(now(ref)), `civic has ${ref}`);
  for (const n of ['today', 'eighties', 'future']) for (const ref of [now('city-hall'), 'clerk@1']) assert.ok(pack(n).includes(ref), `${n} has ${ref}`);
  for (const n of ['joseon', 'medieval']) for (const ref of NEW) assert.ok(!pack(n).includes(now(ref)), `${n} has no ${ref}`);
});

test('the City hall square example loads whole and has clerks at work', async () => {
  const s = readScene('city-hall-square');
  const e = makeEngine(); await e.loadScene(s);
  assert.deepEqual(e.brokenList(), []);
  const out = e.serialize();
  assert.equal(out.parts.length, s.parts.length);
  assert.equal(out.movers.length, s.movers.length);
  assert.ok(e.peopleState().filter(p => p.job === 'clerk').length >= 3);
  const app = readFileSync(resolve(root, 'app/app.js'), 'utf8');
  assert.ok(app.includes("'city-hall-square'"), 'listed in the examples');
});

test('a dead end gets a turning loop that fits in the road; a narrow road keeps the old tight turn', () => {
  const n = net([{ from: [2, 6], to: [20, 6], width: 2 }, { from: [2, 12], to: [20, 12], width: 1 }]);
  const wide = n.edges.find(e => e.width === 2 && e.dx > 0), narrow = n.edges.find(e => e.width === 1 && e.dx > 0);
  const L = turnLoop(wide);
  assert.ok(L, 'width 2 has a loop');
  assert.ok(L.R + 1e-9 <= wide.width / 2 - 0.3 + 1e-9 && L.R > L.o, 'the loop is wider than the lane and stays off the edge');
  assert.equal(turnLoop(narrow), null, 'width 1 turns on the spot as before');
  const short = net([{ from: [2, 6], to: [4, 6], width: 2 }]).edges[0];
  assert.equal(turnLoop(short), null, 'a road too short for a loop keeps the old turn');
});

test('cars drive round the loop smoothly, never jump, and stay on the road', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.8', seed: 2, ground: { width: 22, depth: 12, roads: [{ from: [2, 6], to: [20, 6], width: 2 }] }, parts: [],
    movers: [{ id: 'c1', part: 'car-basic@2', at: [6, 6.5] }, { id: 'c2', part: 'car-basic@2', at: [14, 5.5] }] });
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const prev = new Map();
  let maxStep = 0, maxTurn = 0, far = 0, minZ = 99, maxZ = -99;
  for (let i = 0; i < 60 * 120; i++) {
    e.stepTraffic(1 / 60);
    for (const m of e.moversState().filter(m => m.travel === 'road')) {
      const p = prev.get(m.id);
      if (p) { maxStep = Math.max(maxStep, Math.hypot(m.pos.x - p.x, m.pos.z - p.z)); maxTurn = Math.max(maxTurn, Math.abs(wrap(m.pos.heading - p.heading))); }
      prev.set(m.id, { ...m.pos });
      far = Math.max(far, m.pos.x); minZ = Math.min(minZ, m.pos.z); maxZ = Math.max(maxZ, m.pos.z);
    }
  }
  assert.ok(maxStep < 0.08, `no jumps (${maxStep.toFixed(3)})`);
  assert.ok(maxTurn < 0.06, `turns smoothly (${maxTurn.toFixed(3)} rad a frame)`);
  assert.ok(far > 19.5 && far <= 20, `uses the end of the road (${far.toFixed(2)})`);
  assert.ok(minZ >= 5 && maxZ <= 7, `stays on the road (${minZ.toFixed(2)}..${maxZ.toFixed(2)})`);
});

test('road marks: the yellow line stops before the loop (0.59: no white mark there, the road end is round instead)', () => {
  const n = net([{ from: [2, 6], to: [20, 6], width: 2 }]);
  const ground = { width: 22, depth: 12, heightAt: () => 0 };
  const yellowMat = new THREE.MeshBasicMaterial(), whiteMat = new THREE.MeshBasicMaterial();
  const g = buildRoadMarks(THREE, n, ground, yellowMat, whiteMat);
  const pts = mat => { const out = []; for (const m of g.children) if (m.material === mat) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) out.push([a.getX(i) + 11, a.getZ(i) + 6]); } return out; };
  const L = turnLoop(n.edges[0]);
  const yellow = pts(yellowMat), white = pts(whiteMat);
  assert.ok(yellow.length > 0);
  for (const [x] of yellow) assert.ok(x <= 20 - L.r && x >= 2 + L.r, `yellow clear of both loops (x ${x.toFixed(2)})`);
  assert.equal(white.length, 0, 'no white mark at the dead ends');
});
