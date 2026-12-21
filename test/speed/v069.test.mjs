// 0.69: speed on an ordinary laptop. A far block of 4 x 4 ground squares is drawn as one mesh on a ground of more than
// 64 squares; a car or person too small to see on a big ground is not drawn; the thousands of copies drawn together
// keep their matrices from when they were placed instead of working them out before every picture; and a sharp
// screen draws fewer pixels when pictures come slowly, but only if that helps. Small grounds and the example scenes
// look as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const THREE = await import(pathToFileURL(resolve(root, 'vendor/three.module.min.js')).href);
const G = await import(pathToFileURL(resolve(root, 'engine/ground/ground.js')).href);
const pal = { colors: new Proxy({}, { get: () => '#88aa66' }), mat: () => new THREE.MeshStandardMaterial() };
const rng = () => { let i = 0; return () => ((i++ * 9301 + 49297) % 233280) / 233280; };
const hills = (n, size) => ({ hills: Array.from({ length: n }, (_, i) => ({ at: [30 + (i * 173) % (size - 60), 30 + (i * 311) % (size - 60)], radius: 24, height: 6 })) });
const shown = gr => gr.top.children.filter(m => m.visible);

test('the step of a far block goes by the pixels one cell covers', () => {
  assert.deepEqual([20, 3, 2.9, 1.5, 1.4, 0.75, 0.7, 0.1].map(G.blockStep), [0, 0, 4, 4, 8, 8, 16, 16]);
});

test('far blocks of squares are drawn as one mesh on a big ground, and close squares on their own', () => {
  const gr = G.createGround(THREE, { width: 1024, depth: 1024, heights: hills(30, 1024) }, rng(), pal);
  let info = gr.setView(() => 1);
  assert.deepEqual([info.total, info.blocks, info.joined, info.shown], [256, 16, 256, 0]);
  assert.equal(shown(gr).length, 16, 'sixteen meshes for the whole ground');
  assert.ok(shown(gr).every(m => m.geometry.userData.step === 8));
  info = gr.setView(() => 10);
  assert.deepEqual([info.blocks, info.shown], [0, 256], 'close up every square on its own');
  // Right at the edge (3 pixels a cell) nothing flips; a little past it, it does
  info = gr.setView(() => 2.9);
  assert.equal(info.blocks, 0, 'stays on its own at the edge');
  info = gr.setView(() => 2.5);
  assert.equal(info.blocks, 16);
  info = gr.setView(() => 2.9);
  assert.equal(info.blocks, 16, 'stays joined at the edge');
  // A block where the camera looks closely at one of its squares is drawn square by square
  info = gr.setView(box => (box.min.x < -500 && box.min.z < -500 && box.max.x <= -256 ? 10 : 1));
  assert.equal(info.blocks, 15);
  assert.equal(info.shown, 16);
  // Only seen squares count: a block with none of its squares in view is not drawn
  info = gr.setView(box => (box.min.x < 0 ? 1 : false));
  assert.equal(info.blocks, 8);
  gr.setView(null);
  assert.equal(gr.chunkInfo().blocks, 0);
  gr.dispose();
});

test('a far block keeps the true corner heights at its edges and takes new hills at once', () => {
  const gr = G.createGround(THREE, { width: 1024, depth: 1024, heights: hills(30, 1024) }, rng(), pal);
  gr.setView(() => 1);
  const W1 = 1025;
  for (const m of shown(gr)) {
    const p = m.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const gx = p[i] + 512, gz = p[i + 2] + 512;
      if (gx % 32 === 0 && gz % 32 === 0 && Math.abs(p[i + 1] - gr.cornerAt(gx, gz)) > 1e-5) {
        // a wall corner sits at the edge's highest or lowest height, so only the top-surface corners are compared
        const inner = gx % 256 !== 0 && gz % 256 !== 0;
        assert.ok(!inner, `corner ${gx},${gz}: ${p[i + 1]} / ${gr.cornerAt(gx, gz)}`);
      }
    }
  }
  assert.ok(W1);
  gr.setHills([{ at: [600, 600], radius: 40, height: 9 }]);
  const m = shown(gr).find(c => c.userData.block[0] === 2 && c.userData.block[1] === 2);
  const p = m.geometry.attributes.position.array;
  let peak = 0;
  for (let i = 1; i < p.length; i += 3) peak = Math.max(peak, p[i]);
  assert.ok(peak > 7, `peak ${peak}`);
  gr.dispose();
});

test('grounds of 64 squares or fewer are never joined', () => {
  for (const size of [400, 512]) {
    const gr = G.createGround(THREE, { width: size, depth: size, heights: hills(5, size) }, rng(), pal);
    const info = gr.setView(() => 0.5);
    assert.equal(info.blocks, 0, String(size));
    assert.equal(info.shown, info.total, String(size));
    gr.dispose();
  }
});

test('the big land seen whole asks for far fewer meshes, and cars and people too small to see are not drawn', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('big-land'));
  e.step(2);
  e.fitCamera();
  const t = e.trimView();
  assert.ok(t.chunks.blocks > 30, `blocks ${t.chunks.blocks}`);
  const ground = e.scene.getObjectByName('ground-top').children.filter(m => m.visible).length;
  assert.ok(ground < 120, `ground meshes ${ground}`);
  const cost = e.viewCost();
  assert.ok(cost.calls < 400, `calls ${cost.calls}`);
  e.step(1);
  const holders = e.scene.getObjectByName('movers').children;
  const seen = () => holders.filter(h => h.visible).length;
  const far = seen();
  assert.ok(far < 20, `movers drawn seen whole ${far}`);
  assert.ok(holders.filter(h => !h.visible).every(h => h.matrixWorldAutoUpdate === false), 'no matrix work for movers not drawn');
  // Close to a town they are drawn again
  e.setView({ pos: [990, 40, 1050], look: [990, 0, 1010] });
  e.trimView();
  e.step(1);
  assert.ok(seen() > far, `close ${seen()} / far ${far}`);
  // With trimming off every mover in a square on show is drawn, as before
  e.fitCamera();
  e.setTrim(false);
  e.step(1);
  assert.ok(seen() > 60, `trim off ${seen()}`);
});

test('copies drawn together keep their matrices from when they were placed, and new ones when moved', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('big-land'));
  e.step(1);
  const parts = e.scene.getObjectByName('parts').children;
  const still = parts.filter(h => h.matrixWorldAutoUpdate === false);
  assert.ok(still.length > 9000, `still ${still.length}`);
  assert.ok(still.filter(h => !h.children.length).every(h => !h.visible), 'empty holders are left out of the walk');
  const check = h => {
    const m = new THREE.Matrix4().compose(h.position, h.quaternion, h.scale);
    m.premultiply(h.parent.matrixWorld);
    return m.elements.every((v, i) => Math.abs(v - h.matrixWorld.elements[i]) < 1e-5);
  };
  assert.ok(still.slice(0, 200).every(check));
  // A hill under a copy lifts it, and its matrix follows
  const h = still[100], id = h.userData.partId;
  const g = e.ground.worldToGrid(h.position);
  const y0 = h.position.y;
  e.shapeHill({ gx: g.gx, gz: g.gz }, 6, 3);
  const h2 = e.scene.getObjectByName('parts').children.find(o => o.userData.partId === id);
  if (h2) {
    assert.ok(check(h2), 'matrix follows the new height');
    if (h2.position.y !== y0) assert.ok(Math.abs(h2.matrixWorld.elements[13] - h2.position.y) < 1e-5);
  }
});

test('a sharp screen draws fewer pixels when pictures come slowly, only if that helps', async () => {
  const keepRaf = globalThis.requestAnimationFrame, keepRatio = window.devicePixelRatio;
  let cbs = [];
  globalThis.requestAnimationFrame = f => { cbs.push(f); return 1; };
  window.devicePixelRatio = 2;
  try {
    const ratios = [];
    const renderer = { setPixelRatio(r) { ratios.push(r); this.r = r; }, getPixelRatio() { return this.r; }, shadowMap: {}, setSize() {}, render() {} };
    const e = makeEngine({ renderer });
    await e.loadScene(readScene('small-town'));
    let now = performance.now();
    // ms: how long a picture takes, by the sharpness the renderer has now
    const run = (n, ms) => { for (let i = 0; i < n; i++) { now += ms(renderer.r); const f = cbs; cbs = []; for (const c of f) c(now); } };
    run(200, () => 16.7);
    assert.equal(e.sharpness(), 2, 'quick pictures keep full sharpness');
    // Slow pictures that come faster a step down: the step stays
    run(400, r => r >= 2 ? 40 : 18);
    assert.equal(e.sharpness(), 1.75, 'kept, the pictures came faster');
    // Slow at every sharpness: one more step down is tried, it does not help, back up, and no more tries in this scene
    run(400, r => r >= 1.75 ? 40 : 38);
    assert.equal(e.sharpness(), 1.75, 'no faster for it: back');
    assert.ok(ratios.includes(1.5), 'the step was tried');
    run(600, () => 40);
    assert.equal(e.sharpness(), 1.75, 'no more tries');
    // A new scene tries again from full sharpness
    await e.loadScene(readScene('small-town'));
    assert.equal(e.sharpness(), 2);
    run(600, () => 40);
    assert.equal(e.sharpness(), 2, 'no faster at 1.75 either: back to full');
    // A new scene starts at full sharpness; light mode is one pixel a point, and leaving it goes back to full
    await e.loadScene(readScene('demo'));
    assert.equal(e.sharpness(), 2);
    e.setLight(true);
    assert.equal(e.sharpness(), 1);
    assert.equal(ratios[ratios.length - 1], 1);
    e.setLight(false);
    assert.equal(e.sharpness(), 2);
    assert.equal(ratios[ratios.length - 1], 2);
  } finally {
    globalThis.requestAnimationFrame = keepRaf;
    window.devicePixelRatio = keepRatio;
  }
});
