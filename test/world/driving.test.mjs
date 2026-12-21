// Smooth driving (v0.8): cars and buses speed up and brake within set limits, never jump,
// slow down for turns and drive through crossings on a curve, and run the same way every time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';
import { idm, driverStyle } from '../../engine/systems/movers.js';

const DT = 1 / 60;
const road = e => e.moversState().filter(m => m.travel === 'road');
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// How far a heading is from the nearest road direction (0 on a straight road)
const offAxis = h => { const q = Math.PI / 2; const r = ((h % q) + q) % q; return Math.min(r, q - r); };

async function town() {
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  return e;
}

test('IDM: free road speeds up, a standing obstacle close ahead brakes', () => {
  assert.ok(idm(0, 2.8, Infinity, 0) > 1.3);
  assert.ok(Math.abs(idm(2.8, 2.8, Infinity, 0)) < 1e-9);
  assert.ok(idm(2.5, 2.8, 0.8, 0) < -2);
  // Calmer drivers pull away more gently and want a longer gap
  const calm = driverStyle(0), brisk = driverStyle(0.99);
  assert.ok(idm(0, 2.8, Infinity, 0, calm) < idm(0, 2.8, Infinity, 0, brisk));
  assert.ok(idm(2, 2.8, 3, 2, calm) < idm(2, 2.8, 3, 2, brisk));
});

test('cars and buses never brake or speed up harder than the limits, and never jump', async () => {
  const e = await town();
  const prev = new Map();
  let maxDecel = 0, maxAccel = 0, maxStep = 0, maxTurn = 0;
  for (let i = 0; i < 60 * 180; i++) {
    e.stepTraffic(DT);
    for (const m of road(e)) {
      const p = prev.get(m.id);
      if (p) {
        const a = (m.v - p.v) / DT;
        maxDecel = Math.max(maxDecel, -a);
        maxAccel = Math.max(maxAccel, a);
        maxStep = Math.max(maxStep, Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z));
        maxTurn = Math.max(maxTurn, Math.abs(wrap(m.pos.heading - p.pos.heading)));
      }
      prev.set(m.id, m);
    }
  }
  assert.ok(maxDecel <= 6.01, `hardest braking ${maxDecel.toFixed(2)}`);
  assert.ok(maxAccel <= 1.7, `hardest pull-away ${maxAccel.toFixed(2)}`);
  assert.ok(maxStep < 0.1, `largest move in one frame ${maxStep.toFixed(3)}`);
  assert.ok(maxTurn < 0.1, `largest heading change in one frame ${maxTurn.toFixed(3)}`);
});

test('cars slow down for turns and take them on a curve', async () => {
  const e = await town();
  let curved = 0, fastest = 0, straight = 0;
  for (let i = 0; i < 60 * 120; i++) {
    e.stepTraffic(DT);
    for (const m of road(e)) {
      if (offAxis(m.pos.heading) > 0.3) { curved++; fastest = Math.max(fastest, m.v); }
      else straight = Math.max(straight, m.v);
    }
  }
  assert.ok(curved > 100, `movers spend time on curves (${curved} frames)`);
  assert.ok(fastest <= 1.45, `fastest speed mid-turn ${fastest.toFixed(2)}`);
  assert.ok(straight > 2.5, `cars still reach cruising speed on straights (${straight.toFixed(2)})`);
});

test('the same scene drives the same way every time', async () => {
  const runOnce = async () => { const e = await town(); for (let i = 0; i < 60 * 60; i++) e.stepTraffic(DT); return road(e).map(m => [m.id, m.edge, m.t.toFixed(6), m.v.toFixed(6)]); };
  assert.deepEqual(await runOnce(), await runOnce());
});
