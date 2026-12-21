// 0.55: fixes from using the engine. The pack row can be moved with a mouse (wheel, ‹ › buttons, drag); a rail
// drawn one cell past a corner or one cell short of another rail joins it; corners and the ends of double track
// are round, and trains follow the bend; videos draw every part, keep their shadows steady and put each frame
// at its exact time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { makeEngine, readScene, root } from '../headless.mjs';
import { buildRailNetwork, trackPoint, isCorner, joinNearEnds } from '../../engine/rails/rails.js';
import { checkScript } from '../../engine/video/script.js';
import { runScript } from '../../engine/video/run.js';

const blank = (w = 24, d = 24, rails = []) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d, rails }, parts: [], movers: [] });
const deadEnds = rails => buildRailNetwork(rails).nodes.filter(n => n.edges.length === 1).map(n => `${n.x},${n.z}`).sort();

test('the pack row moves with a mouse: wheel, buttons and drag', () => {
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  assert.match(html, /id="pack-prev"/);
  assert.match(html, /id="pack-next"/);
  const ui = readFileSync(resolve(root, 'app/parts-ui.js'), 'utf8');
  assert.match(ui, /addEventListener\('wheel'/);
  assert.match(ui, /passive: false/);
  assert.match(ui, /pointerType === 'mouse'/);
  const i18n = readFileSync(resolve(root, 'app/i18n.js'), 'utf8');
  assert.ok((i18n.match(/'aria\.packNext'/g) || []).length === 2, 'English and Korean names for the buttons');
});

test('a rail one cell past a corner or one cell short joins the other rail', async () => {
  const cases = [
    // [first rail, second rail]: every one ends as the same L with two dead ends
    [[[2.5, 5.5], [12.5, 5.5]], [[12.5, 6.5], [12.5, 15.5]]], // one cell past the corner
    [[[2.5, 5.5], [11.5, 5.5]], [[12.5, 5.5], [12.5, 15.5]]], // the first one stops a cell short
    [[[2.5, 5.5], [11.5, 5.5]], [[12.5, 6.5], [12.5, 15.5]]], // diagonal
  ];
  for (const [a, b] of cases) {
    const e = makeEngine(); await e.loadScene(blank());
    assert.equal(e.addRail({ gx: a[0][0], gz: a[0][1] }, { gx: a[1][0], gz: a[1][1] }).ok, true);
    assert.equal(e.addRail({ gx: b[0][0], gz: b[0][1] }, { gx: b[1][0], gz: b[1][1] }).ok, true);
    assert.deepEqual(deadEnds(e.rails), ['12.5,15.5', '2.5,5.5'], JSON.stringify(e.rails));
  }
  // A gap of one cell to the side of a long rail becomes a T, and a gap in a straight line closes
  const e = makeEngine(); await e.loadScene(blank());
  e.addRail({ gx: 2.5, gz: 5.5 }, { gx: 15.5, gz: 5.5 });
  e.addRail({ gx: 8.5, gz: 6.5 }, { gx: 8.5, gz: 15.5 });
  assert.deepEqual(deadEnds(e.rails), ['15.5,5.5', '2.5,5.5', '8.5,15.5']);
  const f = makeEngine(); await f.loadScene(blank());
  f.addRail({ gx: 2.5, gz: 5.5 }, { gx: 8.5, gz: 5.5 });
  f.addRail({ gx: 9.5, gz: 5.5 }, { gx: 15.5, gz: 5.5 });
  assert.equal(f.rails.length, 1);
  // Two side-by-side rails of the same direction stay apart (that is how double track is drawn by hand)
  const g = makeEngine(); await g.loadScene(blank());
  g.addRail({ gx: 2.5, gz: 5.5 }, { gx: 8.5, gz: 5.5 });
  g.addRail({ gx: 2.5, gz: 6.5 }, { gx: 8.5, gz: 6.5 });
  assert.equal(g.rails.length, 2);
  assert.equal(deadEnds(g.rails).length, 4);
  // No join when the cell it would reach into is taken by a part
  const h = makeEngine(); await h.loadScene(blank());
  h.addRail({ gx: 2.5, gz: 5.5 }, { gx: 11.5, gz: 5.5 });
  assert.equal((await h.place('bench@1', { gx: 12.5, gz: 5.5 }, {})).ok, true);
  assert.equal(h.addRail({ gx: 12.5, gz: 6.5 }, { gx: 12.5, gz: 15.5 }).ok, true);
  assert.equal(deadEnds(h.rails).length, 4);
  // The plan itself changes nothing
  const rails = [{ from: [2.5, 5.5], to: [11.5, 5.5] }];
  const plan = joinNearEnds({ from: [12.5, 6.5], to: [12.5, 15.5] }, rails);
  assert.deepEqual(plan.rail.from, [12.5, 5.5]);
  assert.deepEqual(plan.changed[0].rail.to, [12.5, 5.5]);
  assert.deepEqual(rails[0].to, [11.5, 5.5]);
});

test('corners and double track ends are round, and trains follow the bend', async () => {
  const net = buildRailNetwork([{ from: [2.5, 5.5], to: [12.5, 5.5] }, { from: [12.5, 5.5], to: [12.5, 15.5] }]);
  const corner = net.nodes.find(n => n.x === 12.5 && n.z === 5.5);
  assert.equal(isCorner(corner), true);
  const e = corner.edges.find(x => x.axis === 'x').reverse; // coming east into the corner
  // Along the bend every point is half a cell from the inside corner of the cell, and the path has no break
  // The incoming edge's last half cell is the first half of the bend, the outgoing edge's first half cell the rest
  const out = corner.edges.find(x => x.axis === 'z');
  const path = [];
  for (let k = 0; k <= 10; k++) path.push(trackPoint(e, e.len - 0.5 + k * 0.05));
  for (let k = 0; k <= 10; k++) path.push(trackPoint(out, k * 0.05));
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    assert.ok(Math.abs(Math.hypot(p.x - 12, p.z - 6) - 0.5) < 1e-9, `${p.x},${p.z}`);
    if (i) assert.ok(Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) < 0.06, `no break at ${i}`);
  }
  const mid = trackPoint(e, e.len), start = trackPoint(out, 0), end = trackPoint(out, 0.5);
  assert.ok(Math.abs(mid.x - start.x) < 1e-9 && Math.abs(mid.z - start.z) < 1e-9, 'both sides of the corner node meet');
  assert.ok(Math.abs(mid.dx - Math.SQRT1_2) < 1e-9 && Math.abs(mid.dz - Math.SQRT1_2) < 1e-9, 'half way round at the node');
  assert.ok(Math.abs(end.x - 12.5) < 1e-9 && Math.abs(end.z - 6) < 1e-9 && Math.abs(end.dz - 1) < 1e-9, JSON.stringify(end));
  // A crossing stays square
  const x = buildRailNetwork([{ from: [2.5, 5.5], to: [12.5, 5.5] }, { from: [6.5, 1.5], to: [6.5, 10.5] }]);
  assert.equal(x.nodes.filter(isCorner).length, 0);
  // Double track: the two ends are round loops, with nothing left as a dead end
  const d = makeEngine(); await d.loadScene(blank());
  assert.equal(d.addDoubleRail({ gx: 9.5, gz: 2.5 }, { gx: 9.5, gz: 12.5 }).ok, true);
  const dn = buildRailNetwork(d.rails);
  assert.equal(dn.nodes.filter(isCorner).length, 4);
  assert.equal(deadEnds(d.rails).length, 0);
  // The rails draw: bends add curved pieces
  const drawn = eng => { let n = 0; eng.scene.traverse(o => { if (o.isMesh && o.parent && o.parent.name === 'rails') n += o.geometry.attributes.position.count; }); return n; };
  const sq = makeEngine(); await sq.loadScene(blank(24, 24, [{ from: [2.5, 5.5], to: [12.5, 5.5] }, { from: [12.5, 5.5], to: [12.5, 15.5] }]));
  const st = makeEngine(); await st.loadScene(blank(24, 24, [{ from: [2.5, 5.5], to: [12.5, 5.5] }, { from: [13.5, 5.5], to: [13.5, 15.5] }]));
  assert.ok(drawn(sq) > 0 && drawn(st) > 0);
  // A train runs round the corner with no jump
  const t = makeEngine();
  const s = blank(24, 24, [{ from: [1.5, 3.5], to: [12.5, 3.5] }, { from: [12.5, 3.5], to: [12.5, 20.5] }]);
  s.movers.push({ id: 'tr', part: 'train@1', at: [6, 3.5] });
  await t.loadScene(s);
  let last = null, bent = 0;
  for (let i = 0; i < 60 * 40; i++) {
    t.step(1);
    const tr = t.trainsState()[0], h = tr.head;
    if (last && last.reversed === tr.reversed) assert.ok(Math.hypot(h.x - last.x, h.z - last.z) < 0.2, `jump at step ${i}`);
    if (Math.hypot(h.x - 12, h.z - 4) > 0.45 && Math.hypot(h.x - 12, h.z - 4) < 0.55 && h.x > 12 && h.z < 4) bent++;
    last = { x: h.x, z: h.z, reversed: tr.reversed };
  }
  assert.ok(bent > 5, `the head went round the bend (${bent} steps on it)`);
});

test('videos draw every part, at each frame\'s exact time', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  // From very far away the screen's trim leaves small parts out (set straight, past the orbit's own limit)
  const far = () => { e.camera.position.set(800, 800, 800); e.camera.lookAt(0, 0, 0); return e.trimView().alone; };
  assert.ok(far() > 0, 'the screen view leaves some parts out');
  const { ok, script, problems } = checkScript({ duration: 1, fps: 24, shots: [{ camera: { type: 'orbit' } }] }, { w: e.ground.width, d: e.ground.depth, movers: [] });
  assert.equal(ok, true, JSON.stringify(problems));
  const start = e.stepCount, at = [];
  await runScript(e, script, { onFrame: (px, i) => { at.push(e.stepCount - start); assert.equal(e.trimView().alone, 0, `frame ${i} draws every part`); } });
  assert.ok(far() > 0, 'the screen trims again after the video');
  // At 24 fps a frame is 2.5 steps. Frames between steps run one step past and are drawn between the two
  assert.deepEqual(at.slice(0, 5), [0, 3, 5, 8, 10]);
  assert.equal(e.recording, false);
});
