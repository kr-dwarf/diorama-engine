// 0.50: every pack gets movers of its own time: a taxi and a helicopter for the town of today, an ox cart and a
// sailing boat for the Joseon village, a three-wheeled truck and a city bus for the 1980s city, a horse cart and
// a cog ship for the medieval village, a car ferry and a seaplane for the seaside town, an air taxi and a
// delivery pod for the near-future city, a container truck for the railway, and a biplane and a paddle steamer
// for the steam railway. The scenes put them to work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
// pack → [ref, travel]
const NEW = {
  today: [['taxi@2', 'road'], ['helicopter@2', 'air']],
  joseon: [['ox-cart@1', 'road'], ['sail-boat@2', 'water']],
  eighties: [['three-wheeler@2', 'road'], ['retro-bus@2', 'road']],
  medieval: [['horse-cart@1', 'road'], ['cog-ship@2', 'water']],
  seaside: [['car-ferry@2', 'water'], ['seaplane@2', 'air']],
  future: [['air-taxi@2', 'air'], ['cargo-pod@1', 'road']],
  railway: [['container-truck@2', 'road']],
  'steam-railway': [['biplane@2', 'air'], ['paddle-steamer@2', 'water']],
};
const ALL = Object.values(NEW).flat();
const SCENES = {
  'small-town': ['taxi@2', 'helicopter@2'],
  'joseon-village': ['sail-boat@2'],
  'city-1980s': ['three-wheeler@2', 'retro-bus@2'],
  'medieval-village': ['cog-ship@2'],
  'seaside-town': ['car-ferry@2', 'seaplane@2'],
  'future-city': ['air-taxi@2', 'cargo-pod@1'],
  'railway-town': ['container-truck@2'],
  'steam-valley': ['biplane@2', 'paddle-steamer@2'],
};
const json = p => JSON.parse(readFileSync(join(root, p), 'utf8'));
const load = async ref => import(pathToFileURL(join(root, 'parts', ref, 'part.js')).href);
function build(mod, params = {}) {
  const palette = createPalette(THREE);
  let n = 1;
  const p = {};
  for (const [k, d] of Object.entries(mod.meta.params || {})) p[k] = d.default;
  const ctx = { THREE, palette, mat: palette.mat, rng: () => ((n = (n * 9301 + 49297) % 233280) / 233280), cell: 1 };
  return mod.build(ctx, { ...p, ...params });
}
const box = obj => { obj.updateMatrixWorld(true); return new THREE.Box3().setFromObject(obj, true); };
const meshes = obj => { const out = []; obj.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
// a blinking beacon is lit by tick; react sets how bright it gets (userData.bright)
const glow = obj => (obj.userData.bright || 0) + meshes(obj).reduce((s, m) => s + (m.material.emissiveIntensity || 0) + (m.material.emissive ? m.material.emissive.r + m.material.emissive.g + m.material.emissive.b : 0), 0);
// every whole-number value of every number param, one param at a time
function variants(mod) {
  const out = [{}];
  for (const [k, d] of Object.entries(mod.meta.params || {})) for (let v = d.min; v <= d.max; v++) out.push({ [k]: v });
  return out;
}

test('every pack holds its new movers, named in both languages, counted in Korean and frozen', () => {
  const frozen = json('parts/frozen.json').parts;
  const i18n = readFileSync(join(root, 'app/i18n.js'), 'utf8');
  for (const [name, list] of Object.entries(NEW)) {
    const pack = normalizePack(json(`packs/${name}/pack.json`));
    for (const [ref] of list) {
      const e = pack.parts.find(p => p.ref === ref);
      assert.ok(e && e.names.en && e.names.ko, `${ref} is named in ${name}`);
      assert.ok(frozen[ref], `${ref} is frozen`);
      assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, `${ref} has an English and a Korean name in the app`);
      assert.ok(i18n.includes(`'${ref}': '`), `${ref} has a Korean counting word`);
    }
  }
});

test('each new mover travels the right way, keeps to a handful of meshes and stays in its cells at every setting', async () => {
  for (const [ref, travel] of ALL) {
    const mod = await load(ref);
    assert.equal(mod.meta.kind, 'mover', ref);
    assert.equal(mod.meta.travel || 'road', travel, ref);
    if (travel === 'water') assert.ok(mod.meta.draft > 0, `${ref} sits in the water`);
    const [fw, fd] = mod.meta.footprint;
    for (const params of variants(mod)) {
      const obj = build(mod, params);
      const n = meshes(obj).length;
      assert.ok(n <= 8, `${ref} ${JSON.stringify(params)}: ${n} meshes`);
      const b = box(obj);
      assert.ok(b.min.x >= -fw / 2 - 1e-3 && b.max.x <= fw / 2 + 1e-3 && b.min.z >= -fd / 2 - 1e-3 && b.max.z <= fd / 2 + 1e-3, `${ref} ${JSON.stringify(params)} stays in its cells`);
      assert.ok(b.min.y >= -1e-3 && b.max.y <= mod.meta.maxHeight + 1e-3, `${ref} ${JSON.stringify(params)} is under its height`);
    }
  }
});

test('the lights come on after dark and in fog, and the biplane carries none', async () => {
  for (const [ref] of ALL) {
    const mod = await load(ref);
    const obj = build(mod);
    mod.react(obj, { dayPhase: 'day', weather: 'clear', season: 'summer', time: 12 });
    const day = glow(obj);
    if (ref === 'biplane@2') {
      assert.deepEqual(mod.meta.listens, []);
      continue;
    }
    mod.react(obj, { dayPhase: 'night', time: 22 });
    assert.ok(glow(obj) > day, `${ref} lights up at night`);
    mod.react(obj, { dayPhase: 'day', weather: 'fog', time: 12 });
    assert.ok(glow(obj) > day, `${ref} lights up in fog`);
  }
});

test('rotors, propellers, paddles, sails and heads move as the clock runs', async () => {
  for (const [ref] of ALL) {
    const mod = await load(ref);
    if (!mod.tick) continue;
    const obj = build(mod);
    const pose = () => { const a = []; obj.traverse(o => a.push(o.rotation.x, o.rotation.y, o.rotation.z, o.position.y)); return a.map(v => v.toFixed(4)).join(); };
    const before = pose();
    for (let i = 0; i < 20; i++) mod.tick(obj, 1 / 30, i / 30);
    assert.notEqual(pose(), before, `${ref} moves`);
  }
  const ticking = (await Promise.all(ALL.map(([r]) => load(r)))).filter(m => m.tick).map(m => m.meta.name);
  for (const name of ['helicopter', 'seaplane', 'air-taxi', 'biplane', 'paddle-steamer', 'sail-boat', 'cog-ship']) assert.ok(ticking.includes(name), name);
});

test('the scenes put the new movers to work and load them all', async () => {
  for (const [name, refs] of Object.entries(SCENES)) {
    const s = readScene(name);
    for (const ref of refs) assert.ok(s.movers.some(m => m.part === ref), `${ref} is in ${name}`);
    const e = makeEngine();
    const r = await e.loadScene(s);
    assert.equal(r.skipped, 0, name);
    assert.equal(e.moverCount + e.peopleCount, s.movers.length, name);
    const saved = e.serialize().movers;
    for (const ref of refs) assert.ok(saved.some(m => m.part === ref), `${ref} is placed in ${name}`);
    e.clock.set(21);
    for (let i = 0; i < 10; i++) e.step(1);
  }
  assert.ok(!readScene('medieval-village').movers.some(m => m.part === 'boat-basic@2'), 'the medieval river has no modern boat');
});

test('a road cart cannot be put where there is no road, and a boat not on dry land', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('joseon-village'));
  const n = e.moverCount;
  const s = readScene('joseon-village');
  s.movers = [...s.movers, { id: 'x', part: 'ox-cart@1', at: [15, 15] }, { id: 'y', part: 'sail-boat@2', at: [15, 15] }];
  const f = makeEngine();
  const r = await f.loadScene(s);
  assert.equal(r.skipped, 2);
  assert.equal(f.moverCount, n);
});
