// 0.66: grounds up to 2000 x 2000. People find their way within a box around where they are going (A*), so a walk
// never reads the whole ground; a big ground steps its cars and people zone by zone (256 x 256 cells) and draws only
// the movers in squares on show; it may hold more of them; and the big land example opens with four towns.
// Grounds up to 400 x 400, and every other example scene, work exactly as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const imp = f => import(pathToFileURL(join(root, f)).href);
const S = await imp('engine/core/scene.js');
const Z = await imp('engine/core/zones.js');
const P = await imp('engine/systems/people.js');
const T = await imp('engine/ground/terrain.js');
const { createI18n } = await imp('app/i18n.js');

const flat = (w, d, movers = []) => ({ engine: '0.8', seed: 5, ground: { width: w, depth: d }, parts: [], movers });

test('grounds open up to 2000 x 2000, and a big ground may hold more movers and people', () => {
  assert.equal(S.LIMITS.maxSize, 2000);
  assert.deepEqual(Z.moverLimits(64, 48), { movers: 40, people: 60 });
  assert.deepEqual(Z.moverLimits(400, 400), { movers: 100, people: 160 }); // 0.90: more on a mid-sized ground
  assert.deepEqual(Z.moverLimits(512, 512), { movers: 160, people: 240 });
  assert.deepEqual(Z.moverLimits(2000, 2000), { movers: 320, people: 480 });
  const many = Array.from({ length: 900 }, (_, i) => ({ id: `car-${i}`, part: 'car-basic@1', at: [i % 50, 5] }));
  assert.equal(S.normalizeScene(flat(2000, 2000, many)).movers.length, 800);
  assert.equal(S.normalizeScene(flat(400, 400, many)).movers.length, 260); // 0.90: 100 vehicles and 160 people
  assert.equal(S.normalizeScene(flat(2400, 2000)).ground.width, 2000);
});

// The cheapest cost from a to b over the whole grid, the slow way, to check the walk against
function cheapest(walk, a, b) {
  const { w, d } = walk, dist = new Float64Array(w * d).fill(Infinity), done = new Uint8Array(w * d);
  dist[a[1] * w + a[0]] = 0;
  const open = [a[1] * w + a[0]];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
    const k = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (done[k]) continue;
    done[k] = 1;
    if (k === b[1] * w + b[0]) return dist[k];
    const x = k % w, z = (k - x) / w;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const c = walk.at(x + dx, z + dz);
      if (!c || (dx && dz && (!walk.at(x + dx, z) || !walk.at(x, z + dz)))) continue;
      const nk = (z + dz) * w + x + dx, nd = dist[k] + c * (dx && dz ? Math.SQRT2 : 1);
      if (nd < dist[nk]) { dist[nk] = nd; open.push(nk); }
    }
  }
  return Infinity;
}
const costOf = (walk, path) => {
  let c = 0;
  for (let i = 1; i < path.length; i++) {
    const [x0, z0] = path[i - 1], [x1, z1] = path[i];
    assert.ok(Math.abs(x1 - x0) <= 1 && Math.abs(z1 - z0) <= 1 && (x1 !== x0 || z1 !== z0), 'steps are to a neighbour');
    assert.ok(walk.ok(x1, z1), 'every step is walkable');
    c += walk.at(x1, z1) * (x1 !== x0 && z1 !== z0 ? Math.SQRT2 : 1);
  }
  return c;
};

test('on a big ground a walk finds the cheapest way within its box, and none to a goal too far away', () => {
  const W = 700;
  // A wall with one gap, roads that cost more to cross, and a pond
  const walk = P.makeWalk(W, W, (x, z) => (x === 300 && z !== 260 ? 0 : (z >= 280 && z <= 282) ? 6 : (Math.hypot(x - 330, z - 300) < 8 ? 0 : 1)));
  assert.ok(W * W > P.FULL_SEARCH);
  for (const [a, b] of [[[250, 300], [360, 310]], [[280, 200], [340, 330]], [[310, 250], [290, 320]]]) {
    const path = P.findPath(walk, a, [b]);
    assert.ok(path, 'a way is found');
    assert.deepEqual(path[0], a);
    assert.deepEqual(path[path.length - 1], b);
    assert.ok(Math.abs(costOf(walk, path) - cheapest(walk, a, b)) < 1e-6, 'and it is the cheapest');
  }
  assert.equal(P.findPath(walk, [5, 5], [[5 + P.FAR_BOX + 10, 5]]), null);
  // A small ground still searches all of it: a goal 390 cells away is found
  const small = P.makeWalk(400, 400, () => 1);
  assert.equal(P.findPath(small, [2, 2], [[392, 395]]).length, 394);
});

test('the shore of painted water is worked out as before, only faster', () => {
  const w = 60, d = 40, water = [];
  for (let z = 10; z < 20; z++) for (let x = 20; x < 32; x++) if ((x * 7 + z * 3) % 5) water.push([x, z]);
  const f = T.waterField({ water }, w, d);
  // The same distance, worked out for every half cell the slow way
  const wet = new Set(water.map(([x, z]) => z * w + x));
  const isWet = (x, z) => x >= 0 && z >= 0 && x < w && z < d && wet.has(z * w + x);
  for (let j = 0; j <= d * 2; j++) for (let i = 0; i <= w * 2; i++) {
    const px = i / 2, pz = j / 2, cx = Math.min(w - 1, Math.floor(px)), cz = Math.min(d - 1, Math.floor(pz));
    const inside = isWet(cx, cz);
    let best = 3;
    for (let z = cz - 3; z <= cz + 3; z++) for (let x = cx - 3; x <= cx + 3; x++) if (inside !== isWet(x, z)) best = Math.min(best, Math.hypot(Math.max(x - px, 0, px - (x + 1)), Math.max(z - pz, 0, pz - (z + 1))));
    const want = Math.fround(inside ? -best : best);
    if (i < w * 2 && j < d * 2) assert.ok(Math.abs(f(px, pz) - want) < 1e-12, `${px},${pz}`);
  }
});

test('a big ground lets more cars on, and a small one stops at 40, saying how many', async () => {
  const roads = [{ from: [2, 10], to: [500, 10], width: 2 }];
  const big = makeEngine();
  await big.loadScene({ ...flat(520, 520), ground: { width: 520, depth: 520, roads } });
  let last;
  for (let i = 0; i < 45; i++) last = await big.place('car-basic@1', { gx: 4 + i * 10, gz: 10 });
  assert.equal(last.ok, true);
  assert.equal(big.moversState().length, 45);
  const small = makeEngine();
  // 0.90: a ground of 400 x 400 takes 100 now; one the size of the old examples stops at 40
  await small.loadScene({ ...flat(200, 40), ground: { width: 200, depth: 40, roads: [{ from: [2, 10], to: [198, 10], width: 2 }] } });
  for (let i = 0; i < 41; i++) last = await small.place('car-basic@1', { gx: 4 + i * 4.5, gz: 10 });
  assert.equal(last.ok, false);
  assert.equal(last.code, 'maxMovers');
  assert.equal(last.limit, 40);
  const ko = createI18n('ko');
  assert.equal(ko.reason({ code: 'maxMovers', limit: 320, reason: '' }), '다니는 것은 320대까지예요');
  assert.equal(ko.reason({ code: 'maxPeople', limit: 60, reason: '' }), '사람은 60명까지예요');
});

test('the big land opens with four towns, its cars and people move, and only those near the camera are drawn', async () => {
  const e = makeEngine();
  const t0 = performance.now();
  const r = await e.loadScene(readScene('big-land'));
  const ms = performance.now() - t0;
  assert.equal(r.skipped, 0);
  assert.equal(e.ground.width, 2000);
  assert.equal(e.ground.depth, 2000);
  assert.ok(ms < 60000, `opens in ${Math.round(ms)} ms`);
  const st = e.drawStats();
  assert.ok(st.parts > 9000);
  assert.ok(st.alone < 100, 'nearly every part is drawn together');
  assert.equal(e.brokenList().length, 0);
  const cars = e.moversState();
  assert.ok(cars.length > Z.SMALL_MOVERS, `${cars.length} vehicles`);
  assert.ok(e.peopleCount > Z.SMALL_PEOPLE, `${e.peopleCount} people`);
  // Look at the west town only
  e.setView({ pos: [610, 120, 1150], look: [500, 0, 1000] });
  e.trimView();
  e.clock.play(true);
  const before = new Map(cars.map(m => [m.id, m.pos]));
  e.step(60 * 15);
  e.trimView();
  e.step(2);
  const after = e.moversState();
  const moved = after.filter(m => Math.hypot(m.pos.x - before.get(m.id).x, m.pos.z - before.get(m.id).z) > 2).length;
  assert.ok(moved >= after.length * 0.8, `${moved} of ${after.length} moved`);
  const road = after.filter(m => m.travel === 'road');
  const near = road.filter(m => Math.abs(m.pos.x - 500) < 90 && Math.abs(m.pos.z - 1000) < 90);
  const far = road.filter(m => Math.hypot(m.pos.x - 500, m.pos.z - 1000) > 700);
  assert.ok(near.length > 0 && far.length > 0);
  assert.ok(near.every(m => !m.hidden), 'cars in the town on show are drawn');
  assert.ok(far.every(m => m.hidden), 'cars far away are not');
});

test('a small ground steps its traffic as one, with no zones', async () => {
  assert.equal(Z.isBig(400, 400), false);
  assert.equal(Z.isBig(401, 400), true);
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  e.clock.play(true);
  e.step(600);
  assert.ok(e.moversState().every(m => !m.hidden));
});
