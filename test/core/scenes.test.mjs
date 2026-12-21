// The example scenes load with every part in place, and buses drive for 3 minutes
// without bumping into each other or getting stuck. Boats keep to the water and keep sailing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';

for (const name of ['demo', 'small-town', 'island', 'harbor', 'joseon-village', 'city-1980s']) {
  test(`scene ${name}`, async () => {
    const e = makeEngine();
    const sc = readScene(name);
    const r = await e.loadScene(sc);
    assert.equal(r.skipped || 0, 0, 'no part skipped');
    const out = e.serialize();
    assert.equal(out.parts.length, sc.parts.length);
    assert.equal(e.moverCount + e.peopleCount, sc.movers.length);
    const broken = e.brokenList().map(b => b.id);
    const expectBroken = sc.parts.filter(p => p.part.startsWith('test-')).map(p => p.id);
    assert.deepEqual(broken.sort(), expectBroken.sort(), 'only test parts become gray boxes');
    if (sc.parts.some(p => p.part.startsWith('traffic-light')))
      assert.ok(e.network.nodes.some(n => n.signal), 'at least one signalized crossing');

    let minSame = Infinity; const still = new Map(); let longest = 0; const moved = new Map(); const last = new Map();
    for (let i = 0; i < 60 * 180; i++) {
      e.stepTraffic(1 / 60);
      const ms = e.moversState();
      for (const m of ms) {
        const p = last.get(m.id);
        if (p) moved.set(m.id, (moved.get(m.id) || 0) + Math.hypot(m.pos.x - p.x, m.pos.z - p.z));
        last.set(m.id, m.pos);
        still.set(m.id, Math.abs(m.v) < 0.01 ? (still.get(m.id) || 0) + 1 / 60 : 0);
        longest = Math.max(longest, still.get(m.id));
      }
      for (const m of ms) if (m.travel === 'water') assert.ok(e.ground.isWater(Math.floor(m.pos.x), Math.floor(m.pos.z)), `${m.id} stays on the water`);
      const road = ms.filter(m => m.travel === 'road');
      for (let a = 0; a < road.length; a++) for (let b = a + 1; b < road.length; b++) {
        const A = road[a].pos, B = road[b].pos;
        if (Math.cos(A.heading - B.heading) > 0.9) minSame = Math.min(minSame, Math.hypot(A.x - B.x, A.z - B.z));
      }
    }
    assert.ok(minSame >= 1.5, `buses in the same direction keep their gap (closest ${minSame.toFixed(2)})`);
    // 0.79: a true-size bus waits for room on the far side of a crossing before it goes in, so a queue in a busy small
    // town can hold a car a little longer than before (was 30 s); none is ever stuck
    assert.ok(longest < 40, `no bus or boat stops longer than 40 s (longest ${longest.toFixed(1)})`);
    // 0.79: at their true sizes buses and lorries are about twice as long, take longer through each crossing and queue
    // longer at the lights in these small towns, so a bus covers less road in 3 minutes than before (was 100)
    for (const [id, d] of moved) assert.ok(d > (id.startsWith('boat') ? 60 : 80), `${id} keeps moving (${d.toFixed(0)} cells)`);
  });
}
