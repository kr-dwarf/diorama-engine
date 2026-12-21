// Camera steps (0.26): buttons and arrow keys turn the view around the point being looked at, tilt it within the same
// limits as dragging, and zoom; the home button goes back to the whole view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine } from '../headless.mjs';

const flat = () => ({ engine: '0.8', seed: 3, ground: { width: 20, depth: 20 }, parts: [], movers: [] });
const dist = v => Math.hypot(v.pos[0] - v.look[0], v.pos[1] - v.look[1], v.pos[2] - v.look[2]);
const flatAngle = v => Math.atan2(v.pos[0] - v.look[0], v.pos[2] - v.look[2]);
const height = v => Math.asin((v.pos[1] - v.look[1]) / dist(v));

test('turning keeps the same distance and the same point in the middle', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const a = e.view();
  assert.equal(e.nudgeCamera({ turn: 30 }, { now: true }), true);
  const b = e.view();
  assert.deepEqual(b.look, a.look);
  assert.ok(Math.abs(dist(b) - dist(a)) < 0.01);
  let turned = flatAngle(b) - flatAngle(a);
  turned = Math.atan2(Math.sin(turned), Math.cos(turned));
  assert.ok(Math.abs(turned - Math.PI / 6) < 0.01, `turned ${turned}`);
});

test('tilting stops at the same limits as dragging, and zoom goes nearer and farther', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  for (let i = 0; i < 20; i++) e.nudgeCamera({ tilt: 12 }, { now: true });
  assert.ok(height(e.view()) < Math.PI / 2 - 0.19, 'never straight down');
  for (let i = 0; i < 20; i++) e.nudgeCamera({ tilt: -12 }, { now: true });
  assert.ok(height(e.view()) > Math.PI / 2 - 1.31, 'never under the ground');
  const d0 = dist(e.view());
  e.nudgeCamera({ zoom: 1 }, { now: true });
  assert.ok(dist(e.view()) < d0);
  e.nudgeCamera({ zoom: -2 }, { now: true });
  assert.ok(dist(e.view()) > d0);
  e.fitCamera();
  const home = e.view();
  const f = makeEngine(); await f.loadScene(flat());
  assert.deepEqual(home, f.view(), 'home is the whole view again');
});
