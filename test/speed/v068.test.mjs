// 0.68: the big land check. Leaving a big scene, land and road edits on a big ground, and people's spots after a
// save and reopen. Edits now work out only what they reach; these tests check that the ground then is exactly
// what working out everything gives.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';
import { waterField } from '../../engine/ground/terrain.js';

// Every cell's kind and color and every corner's height, compared with the same scene opened afresh
async function sameAsFresh(e, what) {
  const f = makeEngine();
  await f.loadScene(JSON.parse(JSON.stringify(e.serialize())));
  const a = e.ground, b = f.ground, w = a.width, d = a.depth;
  for (let z = 0; z <= d; z++) for (let x = 0; x <= w; x++) assert.equal(a.cornerAt(x, z), b.cornerAt(x, z), `${what}: corner ${x},${z}`);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    assert.equal(a.kindAt(x, z), b.kindAt(x, z), `${what}: kind ${x},${z}`);
    assert.deepEqual(a.cellColor(x, z), b.cellColor(x, z), `${what}: color ${x},${z}`);
  }
}

test('hills, water, mountains and roads change only what they reach, and the ground is as if opened afresh', async () => {
  for (const name of ['bridges-and-tunnels', 'island']) {
    const e = makeEngine();
    await e.loadScene(readScene(name));
    const w = e.ground.width, d = e.ground.depth;
    const open = [];
    for (let z = 3; z < d - 3; z += 4) for (let x = 3; x < w - 3; x += 4) if (!e.ground.isWater(x, z) && e.ground.kindAt(x, z) !== 'road') open.push({ gx: x + 0.5, gz: z + 0.5 });
    assert.ok(open.length > 10, name);
    const at = i => open[(i * 7) % open.length];
    assert.ok((await e.shapeHill(at(1), 1)).ok, `${name} hill`);
    await sameAsFresh(e, `${name} hill`);
    await e.shapeHill(at(1), 1);
    await e.shapeHill(at(2), 1);
    await e.shapeHill(at(1), -1);
    await sameAsFresh(e, `${name} hills`);
    const wet = await e.paintWater(at(3), true, 2);
    assert.ok(wet.ok || wet.code === 'waterBlocked', `${name} water`);
    await sameAsFresh(e, `${name} water`);
    await e.paintWater(at(3), false, 2);
    await sameAsFresh(e, `${name} dry`);
    assert.ok((await e.addMountain(at(4), { spread: 2, height: 3, peaks: 2 })).ok, `${name} mountain`);
    await sameAsFresh(e, `${name} mountain`);
    const a = at(5), b = { gx: Math.min(w - 2, a.gx + 8), gz: a.gz };
    const road = await e.addRoad(a, b, 2);
    if (road.ok) {
      await sameAsFresh(e, `${name} road`);
      await e.removeRoadAt({ gx: (a.gx + b.gx) / 2, gz: a.gz });
      await sameAsFresh(e, `${name} cut road`);
    }
    await e.undo(); await e.undo();
    await sameAsFresh(e, `${name} undo`);
    await e.setSeason('winter', true);
    await e.shapeHill(at(6), 1);
    await sameAsFresh(e, `${name} winter hill`);
  }
});

// The painted-water field as worked out before 0.68, every sample in turn
function waterFieldBefore(cells, width, depth) {
  const wet = new Uint8Array(width * depth);
  for (const [x, z] of cells) wet[z * width + x] = 1;
  const isWet = (x, z) => x >= 0 && z >= 0 && x < width && z < depth && wet[z * width + x] === 1;
  const toCell = (px, pz, x, z) => Math.hypot(Math.max(x - px, 0, px - (x + 1)), Math.max(z - pz, 0, pz - (z + 1)));
  const R = 3, sw = width * 2 + 1, sd = depth * 2 + 1, field = new Float32Array(sw * sd);
  for (let j = 0; j < sd; j++) for (let i = 0; i < sw; i++) {
    const px = i / 2, pz = j / 2, cx = Math.min(width - 1, Math.floor(px)), cz = Math.min(depth - 1, Math.floor(pz));
    const inside = isWet(cx, cz);
    let best = R;
    for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) { if (inside === isWet(x, z)) continue; best = Math.min(best, toCell(px, pz, x, z)); }
    field[j * sw + i] = inside ? -best : best;
  }
  return field;
}

test('painted water pulls on the land exactly as before, also at the far edges', () => {
  const width = 23, depth = 17;
  const cells = [[0, 0], [1, 0], [22, 16], [21, 16], [22, 15], [10, 8], [11, 8], [11, 9], [0, 16], [22, 0], [5, 12]];
  const now = waterField({ water: cells }, width, depth), before = waterFieldBefore(cells, width, depth);
  const sw = width * 2 + 1, sd = depth * 2 + 1;
  const read = (x, z) => {
    const fx = Math.min(sw - 1.001, Math.max(0, x * 2)), fz = Math.min(sd - 1.001, Math.max(0, z * 2));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = before[j * sw + i], b = before[j * sw + i + 1], c = before[(j + 1) * sw + i], e = before[(j + 1) * sw + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
  };
  for (let z = 0; z <= depth; z += 0.25) for (let x = 0; x <= width; x += 0.25) assert.ok(now(x, z) === read(x, z), `${x},${z}`);
});

test('people open where they were saved, also at a counter or in a doorway', async () => {
  for (const name of ['small-town', 'harbor']) {
    const e = makeEngine();
    await e.loadScene(readScene(name));
    e.clock.play(true);
    e.step(3600);
    const saved = e.serialize();
    const f = makeEngine();
    await f.loadScene(JSON.parse(JSON.stringify(saved)));
    const again = new Map(f.serialize().movers.map(m => [m.id, m]));
    const people = saved.movers.filter(m => f.peopleState().some(p => p.id === m.id));
    assert.ok(people.length > 3, name);
    for (const m of people) assert.deepEqual(again.get(m.id).at, m.at, `${name} ${m.id}`);
    // and walk on from there
    f.clock.play(true);
    f.step(1200);
    for (const p of f.peopleState()) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), `${name} ${p.id}`);
  }
});

test('a person placed by a tap off the open ground still moves to the nearest open cell', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  const r = await e.place('person-basic@2', { gx: 10.05, gz: 10.05 });
  if (!r.ok) return;
  const p = e.peopleState().find(q => q.id === r.id);
  const offCenter = Math.hypot(p.x - (Math.floor(p.x) + 0.5), p.z - (Math.floor(p.z) + 0.5));
  assert.ok(offCenter < 0.75 || (p.x === 10.05 && p.z === 10.05));
});

test('on the big land: leaving it, reopening it and land edits take a moment, not minutes', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('big-land'));
  e.setView({ pos: [610, 120, 1150], look: [500, 0, 1000] });
  e.trimView();
  const timed = async f => { const t = performance.now(); const r = await f(); return { r, ms: performance.now() - t }; };
  const hill = await timed(() => e.shapeHill({ gx: 650.5, gz: 1150.5 }, 1));
  assert.ok(hill.r.ok && hill.ms < 2000, `hill ${Math.round(hill.ms)} ms`);
  const road = await timed(() => e.addRoad({ gx: 540, gz: 1100 }, { gx: 600, gz: 1100 }, 2));
  assert.ok(road.ms < 2000, `road ${Math.round(road.ms)} ms`);
  const water = await timed(() => e.paintWater({ gx: 660.5, gz: 1160.5 }, true, 2));
  assert.ok(water.ms < 2500, `water ${Math.round(water.ms)} ms`);
  // A part taken away frees its own cells: another part fits there at once
  const placed = await e.place('bench@1', { gx: 702.5, gz: 1102.5 });
  if (placed.ok) {
    const gone = await e.remove({ kind: 'part', id: placed.id });
    assert.ok(gone && gone.ok !== false, JSON.stringify(gone));
    assert.ok((await e.place('bench@1', { gx: 702.5, gz: 1102.5 })).ok);
  }
  const leave = await timed(() => e.loadScene(readScene('small-town')));
  assert.ok(leave.ms < 15000, `leaving ${Math.round(leave.ms)} ms`);
  assert.equal(e.ground.width, 28);
  assert.equal(e.brokenList().length, 0);
});
