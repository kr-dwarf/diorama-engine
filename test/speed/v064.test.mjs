// 0.64: far things drawn simpler. A hilly square of ground seen from far away is drawn from every 2nd, 4th or 8th
// corner, with thin walls at its edges so no gap shows; thin road lines, crosswalks, sleepers and rails are left out
// where a cell covers under two pixels; a part drawn on its own that is far away is drawn from a rough copy. Nothing
// changes up close, and the example scenes look as before from where the camera starts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const THREE = await import(pathToFileURL(resolve(root, 'vendor/three.module.min.js')).href);
const G = await import(pathToFileURL(resolve(root, 'engine/ground/ground.js')).href);
const { bigTown } = await import(pathToFileURL(resolve(root, 'tools/profile.mjs')).href);
const pal = { colors: new Proxy({}, { get: () => '#88aa66' }), mat: () => new THREE.MeshStandardMaterial() };
const rng = () => { let i = 0; return () => ((i++ * 9301 + 49297) % 233280) / 233280; };
const hills = n => ({ hills: Array.from({ length: n }, (_, i) => ({ at: [20 + (i * 53) % 360, 20 + (i * 97) % 360], radius: 18, height: 6 })) });
const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

test('the step goes by the pixels one cell covers', () => {
  assert.deepEqual([20, 6, 5.9, 3, 2.9, 1.5, 1.4, 0.2].map(G.lodStep), [1, 1, 2, 2, 4, 4, 8, 8]);
});

test('a coarse square keeps the true corner heights, covers its square and has walls on every edge', () => {
  const gr = G.createGround(THREE, { width: 128, depth: 64, heights: hills(6) }, rng(), { ...pal });
  const W1 = 129, H = new Float32Array(W1 * 65);
  for (let z = 0; z <= 64; z++) for (let x = 0; x <= 128; x++) H[z * W1 + x] = gr.heightAt(x, z);
  for (const step of [2, 4, 8]) {
    const g = G.coarseShape(THREE, 128, 64, H, 64, 0, 128, 64, step);
    const p = g.attributes.position.array, ix = g.index.array;
    const n = (64 / step + 1) ** 2;
    for (let v = 0; v < n; v++) {
      const gx = p[v * 3] + 64, gz = p[v * 3 + 2] + 32;
      assert.ok(Math.abs(p[v * 3 + 1] - gr.heightAt(gx, gz)) < 1e-5);
    }
    let area = 0;
    for (let t = 0; t < (64 / step) ** 2 * 6; t += 3) {
      const [i, j, k] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3];
      const cross = (p[j] - p[i]) * (p[k + 2] - p[i + 2]) - (p[k] - p[i]) * (p[j + 2] - p[i + 2]);
      assert.ok(cross < 0, 'faces up');
      area += -cross / 2;
    }
    assert.ok(Math.abs(area - 64 * 64) < 1e-3);
    assert.equal(tris(g), (64 / step) ** 2 * 2 + 4 * (64 / step) * 4, 'two triangles a coarse cell, four a wall piece');
  }
  gr.dispose();
});

test('far hilly squares are drawn coarse, flat ones and close ones as before, and nothing flips at the edge', () => {
  const gr = G.createGround(THREE, { width: 192, depth: 64, heights: { hills: [{ at: [32, 32], radius: 20, height: 5 }, { at: [160, 32], radius: 20, height: 5 }] } }, rng(), pal);
  const full = gr.top.children.map(m => tris(m.geometry));
  const px = [1, 1, 1];
  const see = box => px[Math.floor((box.min.x + 96) / 64)];
  gr.setView(see);
  assert.ok(gr.top.children[0].geometry !== null);
  px[0] = 1; px[2] = 10;
  const info = gr.setView(see);
  const steps = gr.top.children.map(m => tris(m.geometry));
  assert.ok(steps[0] < full[0], 'far hilly square coarse');
  assert.equal(steps[1], full[1], 'flat square as it was');
  assert.equal(steps[2], full[2], 'close square in full');
  assert.equal(info.coarse, 1);
  // Right at the edge between two steps nothing changes, a little past it does
  px[0] = 5.95; gr.setView(see);
  assert.equal(tris(gr.top.children[0].geometry), steps[0], 'stays on its step at the edge');
  px[0] = 12; gr.setView(see);
  assert.equal(tris(gr.top.children[0].geometry), full[0], 'back in full up close');
  gr.setView(null);
  assert.deepEqual(gr.top.children.map(m => tris(m.geometry)), full);
  gr.dispose();
  // A square that is mostly flat with one small hill is lighter in full than every 2nd corner, so it keeps its full shape
  const one = G.createGround(THREE, { width: 128, depth: 64, heights: { hills: [{ at: [32, 32], radius: 3, height: 1 }] } }, rng(), pal);
  const own = one.top.children.map(m => tris(m.geometry));
  const i2 = one.setView(() => 4);
  assert.deepEqual(one.top.children.map(m => tris(m.geometry)), own);
  assert.equal(i2.coarse, 0);
  one.dispose();
});

test('the example scenes look as before from where the camera starts', async () => {
  // The big land (0.66) is new and made to be big: test/speed/v066.test.mjs looks at it. The theme city (0.86) is big enough
  // that a few small parts are a few pixels across from the start: test/parts/v086.test.mjs looks at it
  for (const f of readdirSync(resolve(root, 'scenes')).filter(n => n.endsWith('.scene.json') && !['big-land.scene.json', 'theme-city.scene.json', 'big-city.scene.json'].includes(n))) {
    const e = makeEngine();
    await e.loadScene(readScene(f.replace('.scene.json', '')));
    e.fitCamera();
    const t = e.trimView();
    assert.equal(t.chunks.coarse, 0, f);
    assert.equal(t.fine, 0, f);
    // 0.79: one postbox there is its true size now (postbox@2, half as tall), a few pixels across from the start
    assert.equal(t.rough, f === 'bridges-and-tunnels.scene.json' ? 1 : 0, f);
  }
});

test('thin lines and rails go far away and come back close; with trimming off all are drawn', async () => {
  const s = bigTown(400, 0, 0);
  s.ground.rails = [{ from: [5, 100], to: [395, 100] }];
  const e = makeEngine();
  await e.loadScene(s);
  e.step(1);
  e.fitCamera();
  const far = { ...e.trimView() };
  assert.ok(far.fine > 10, `left out ${far.fine}`);
  const names = new Set();
  e.scene.traverse(o => { if (o.isMesh && o.userData.fine) names.add(o.name); });
  assert.deepEqual([...names].sort(), ['rail-sleepers', 'rail-steel', 'road-lines', 'road-marks']);
  e.nudgeCamera({ zoom: 12, tilt: -10 }, { now: true });
  const close = e.trimView();
  let shownNear = 0;
  e.scene.traverse(o => { if (o.isMesh && o.userData.fine && o.visible) shownNear++; });
  assert.ok(shownNear > 0 && close.fine < far.fine);
  e.setTrim(false);
  e.scene.traverse(o => { if (o.isMesh && o.userData.fine) assert.equal(o.visible, true); });
});

test('a part drawn on its own is drawn rough far away, in full close by, and both shapes go when it is removed', async () => {
  const e = makeEngine();
  // 0.79: the railway town's small parts are their true size now and stay over 8 pixels; the 1980s city has small ones
  await e.loadScene(readScene('city-1980s'));
  e.step(1);
  e.fitCamera(); e.nudgeCamera({ zoom: -10 }, { now: true });
  const t = e.trimView();
  assert.ok(t.rough > 0, `rough ${t.rough}`);
  const holders = [];
  e.scene.traverse(o => { if (o.userData && o.userData.farShape && o.userData.partId) holders.push(o); });
  assert.ok(holders.length > 0);
  const h = holders[0], swapped = [];
  h.traverse(o => { if (o.userData.fullGeo) swapped.push(o); });
  assert.ok(swapped.length > 0);
  for (const o of swapped) assert.ok(tris(o.geometry) < tris(o.userData.fullGeo));
  e.fitCamera(); e.nudgeCamera({ zoom: 10 }, { now: true }); e.trimView();
  e.setTrim(false);
  for (const o of swapped) { assert.equal(o.userData.fullGeo, undefined); assert.ok(o.userData.roughGeo); }
  // Far again, then removed: the full shape and the rough one are both let go
  e.setTrim(true); e.fitCamera(); e.nudgeCamera({ zoom: -10 }, { now: true }); e.trimView();
  const o = swapped[0], full = o.userData.fullGeo || o.geometry, rough = o.userData.roughGeo;
  let gone = 0;
  full.addEventListener('dispose', () => gone++); rough.addEventListener('dispose', () => gone++);
  const res = e.remove({ kind: 'part', id: h.userData.partId });
  assert.ok(res && res.ok !== false, JSON.stringify(res));
  assert.ok(gone >= 2, `disposed ${gone}`);
});
