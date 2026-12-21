// Part packs and parts made in the page (0.14): packs list real, released parts; code pasted from an AI is checked
// before it runs; a scene carries that code, and code that came with a scene does not run until the person agrees.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const { normalizePack, randomParams, PACK_FORMAT } = await imp('engine/core/pack.js');
const { peekRef, staticCheck } = await imp('engine/validator/validate.js');
const { normalizeScene } = await imp('engine/core/scene.js');
const json = p => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const frozen = json('parts/frozen.json').parts;

const SHED = `// A small garden shed
export const meta = {
  name: 'my-shed', version: 1,
  footprint: [1, 1], maxHeight: 1.4, budget: 200,
  params: { door: { type: 'number', min: 0, max: 2, default: 1 } },
  listens: ['dayPhase'],
};
export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), mat('wallWarm'));
  box.position.y = 0.4;
  g.add(box);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.5, 4), mat('roofGreen'));
  roof.position.y = 1.05;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  g.userData.lit = mat('glass').clone();
  return g;
}
export function react(obj, state) {
  if (state.dayPhase) obj.userData.lit.emissiveIntensity = state.dayPhase === 'night' ? 1 : 0;
}
`;
const flat = () => ({ engine: '0.8', seed: 3, ground: { width: 12, depth: 10 }, parts: [], movers: [] });

test('every pack lists released parts that exist, each once', () => {
  const idx = json('packs/index.json');
  assert.ok(idx.packs.includes('today') && idx.packs.includes('joseon') && idx.packs.includes('eighties'));
  for (const n of idx.packs) {
    const p = normalizePack(json(`packs/${n}/pack.json`));
    assert.equal(p.name, n);
    assert.ok(p.title.en && p.title.ko && p.about.en && p.about.ko && p.style, `${n} has titles, about text and a style`);
    for (const { ref } of p.parts) {
      assert.ok(existsSync(resolve(root, 'parts', ref, 'part.js')), `${ref} exists`);
      assert.ok(frozen[ref], `${ref} is released`);
      assert.ok(existsSync(resolve(root, 'parts', ref, 'manifest.json')), `${ref} has a manifest`);
    }
  }
  const joseon = normalizePack(json('packs/joseon/pack.json'));
  for (const ref of ['hanok@1', 'choga@1', 'stone-wall@2', 'wall-gate@1', 'jangdokdae@1', 'pine-tree@1']) assert.ok(joseon.parts.some(p => p.ref === ref && p.names.ko), `${ref} has a Korean name`);
  const today = normalizePack(json('packs/today/pack.json'));
  assert.ok(today.parts.some(p => p.ref === 'fence@2' && p.names.ko === '울타리'), 'the town of today has a fence');
  assert.ok(today.parts.some(p => p.ref === 'fence-gate@1' && p.names.ko === '울타리 문'), 'and a fence gate');
  assert.ok(today.parts.some(p => p.ref === 'school@3' && p.names.ko === '학교'), 'a school (school@3 since 0.85)');
  assert.ok(today.parts.some(p => p.ref === 'child@2' && p.names.ko === '아이'), 'and children (child@2 since 0.35)');
  assert.ok(today.parts.some(p => p.ref === 'fishing-pier@1' && p.names.ko === '낚시 부두'), 'a fishing pier (0.26)');
});

test('a pack that cannot be used is turned away with a reason', () => {
  const ok = { format: PACK_FORMAT, version: 1, name: 'x', parts: ['tree-basic@1'] };
  assert.equal(normalizePack(ok).parts.length, 1);
  assert.throws(() => normalizePack({ ...ok, format: 'other' }), /format/);
  assert.throws(() => normalizePack({ ...ok, name: 'Bad Name' }), /name/);
  assert.throws(() => normalizePack({ ...ok, parts: [] }), /parts/);
  assert.throws(() => normalizePack({ ...ok, parts: ['tree-basic@1', 'tree-basic@1'] }), /twice/);
  assert.throws(() => normalizePack({ ...ok, parts: ['../x'] }), /name@version/);
});

test("random settings stay within each part's meta, whole numbers where the meta is whole", async () => {
  for (const ref of ['hanok@1', 'pine-tree@1', 'jangdokdae@1']) {
    const { meta } = await imp(`parts/${ref}/part.js`);
    for (let i = 0; i < 200; i++) {
      const p = randomParams(meta);
      for (const [k, d] of Object.entries(meta.params)) {
        assert.ok(p[k] >= d.min && p[k] <= d.max, `${ref} ${k}=${p[k]}`);
        if ([d.min, d.max, d.default].every(Number.isInteger)) assert.ok(Number.isInteger(p[k]));
      }
    }
  }
  assert.deepEqual(randomParams(null), {});
});

test('Joseon parts: snow in winter, paper doors glow at night, chimneys smoke in the cold', async () => {
  const e = makeEngine();
  await e.loadScene(flat());
  assert.ok((await e.place('hanok@1', { gx: 3, gz: 3 }, { roof: 0, chimney: 1 })).ok);
  assert.ok((await e.place('choga@1', { gx: 8, gz: 3 }, {})).ok);
  assert.ok((await e.place('stone-wall@1', { gx: 2.5, gz: 7.5 }, { cap: 1 })).ok);
  assert.ok((await e.place('jangdokdae@1', { gx: 6, gz: 7.5 }, { jars: 6 })).ok);
  assert.ok((await e.place('pine-tree@1', { gx: 10, gz: 8 }, { height: 3 })).ok);
  assert.deepEqual(e.brokenList(), []);
  e.setSeason('winter');
  e.clock.set(22);
  e.step(2);
  const parts = e.scene.getObjectByName('parts');
  const users = [];
  parts.traverse(o => { if (o.userData && (o.userData.snowCap || o.userData.snows || o.userData.snow)) users.push(o.userData); });
  assert.ok(users.length >= 5, 'every Joseon part has snow');
  for (const u of users) {
    const s = u.snowCap ? [u.snowCap] : u.snows || [u.snow];
    assert.ok(s.every(x => x.visible), 'snow shows in winter');
  }
  const houses = users.filter(u => u.paper);
  assert.equal(houses.length, 2);
  assert.ok(houses.some(u => u.paper.emissiveIntensity > 0), 'a paper door glows at night');
  assert.ok(houses.every(u => u.smoking), 'chimneys smoke in winter');
  e.setSeason('summer');
  e.clock.set(13);
  e.step(2);
  for (const u of users) { const s = u.snowCap ? [u.snowCap] : u.snows || [u.snow]; assert.ok(s.every(x => !x.visible), 'no snow in summer'); }
  assert.ok(houses.every(u => !u.smoking && u.paper.emissiveIntensity === 0), 'no smoke or light on a summer afternoon');
});

test('pasted code: named from its meta, checked, and turned away when it breaks the rules', async () => {
  assert.equal(peekRef(SHED), 'my-shed@1');
  assert.equal(peekRef('export const meta = { version: 1 };'), null);
  const e = makeEngine();
  await e.loadScene(flat());
  const good = await e.checkSource('my-shed@1', SHED);
  assert.ok(good.ok, JSON.stringify(good.report.checks.filter(c => !c.ok)));
  assert.match(good.report.sha256, /^[0-9a-f]{64}$/);
  const sneaky = SHED.replace("g.userData.lit = mat('glass').clone();", "g.userData.lit = mat('glass').clone(); const f = [].map.constructor;");
  const bad = await e.checkSource('my-shed@1', sneaky);
  assert.equal(bad.ok, false);
  assert.ok(bad.report.checks.some(c => c.id === 'forbidden' && !c.ok));
  for (const word of ['Reflect.get(a, b)', 'new Proxy({}, {})', 'x.__proto__', 'WebAssembly', 'new Worker(u)', 'opener']) assert.equal(staticCheck(SHED + `\n${word};`).ok, false, word);
  const wrong = await e.checkSource('my-hut@1', SHED);
  assert.ok(wrong.report.checks.some(c => c.id === 'ref' && !c.ok), 'the name in the code must match');
  const big = await e.checkSource('my-shed@1', SHED + '//' + 'x'.repeat(70000));
  assert.equal(big.ok, false);
  const notMine = await e.addSource('shed@1', SHED.replace("'my-shed'", "'shed'"));
  assert.equal(notMine.ok, false, 'a part made here must be named my-...');
});

test("my parts: placed, saved inside the scene, and someone else's code waits for a yes", async () => {
  const a = makeEngine();
  await a.loadScene(flat());
  assert.ok((await a.addSource('my-shed@1', SHED)).ok);
  assert.ok((await a.place('my-shed@1', { gx: 2.5, gz: 2.5 }, { door: 2 })).ok);
  assert.ok((await a.place('my-shed@1', { gx: 5.5, gz: 2.5 }, { door: 0 })).ok);
  const saved = a.serialize();
  assert.equal(saved.engine, '0.8');
  assert.deepEqual(Object.keys(saved.custom), ['my-shed@1']);
  assert.equal(saved.custom['my-shed@1'], SHED, 'the scene carries the code as it was added');
  assert.match(saved.pins['my-shed@1'], /^[0-9a-f]{64}$/);
  // The same name with other code is refused while the scene uses it
  const clash = await a.addSource('my-shed@1', SHED.replace('0.8, 0.8, 0.8', '0.7, 0.8, 0.7'));
  assert.equal(clash.ok, false);
  assert.ok(clash.inUse);
  assert.equal(a.removeSource('my-shed@1'), false, 'cannot remove code the scene uses');

  // Another browser opens the scene: the code is kept but not run
  const b = makeEngine();
  const r = await b.loadScene(saved);
  assert.equal(r.skipped, 0, 'the parts stay in the scene');
  assert.deepEqual(Object.keys(b.heldSources()), ['my-shed@1']);
  assert.equal(b.brokenList().length, 2, 'shown as gray boxes');
  assert.ok((await b.reports()).some(x => x.ref === 'my-shed@1' && x.checks.some(c => c.id === 'trust')));
  assert.equal(b.serialize().custom['my-shed@1'], SHED, 'saving again keeps the code that was not run');
  // The person agrees: the parts appear
  const ran = await b.trustSource();
  assert.ok(ran[0].ok);
  assert.deepEqual(b.heldSources(), {});
  assert.deepEqual(b.brokenList(), []);
  assert.equal(b.serialize().parts.length, 2);

  // A browser that already has this very code runs it without asking
  const c = makeEngine();
  await c.addSource('my-shed@1', SHED);
  await c.loadScene(saved);
  assert.deepEqual(c.heldSources(), {});
  assert.deepEqual(c.brokenList(), []);
  // ...but different code under the same name still waits
  const d = makeEngine();
  await d.addSource('my-shed@1', SHED.replace('0.8, 0.8, 0.8', '0.6, 0.8, 0.6'));
  await d.loadScene(saved);
  assert.deepEqual(Object.keys(d.heldSources()), ['my-shed@1']);
  assert.equal(d.brokenList().length, 2);

  // Without the code anywhere, the parts are gray boxes with a reason
  const f = makeEngine();
  await f.loadScene({ ...saved, custom: {} });
  assert.equal(f.brokenList().length, 2);
  // Free to remove once nothing uses it
  for (const p of saved.parts) assert.ok(a.remove({ kind: 'part', id: p.id }));
  assert.equal(a.removeSource('my-shed@1'), true);
});

test('scene files keep only my- code of a sane size', () => {
  const s = normalizeScene({ custom: { 'my-a@1': 'x', 'tree-basic@1': 'y', 'my-b@1': 'z'.repeat(70000), 'my-c@2': 42, 'My-d@1': 'q' } });
  assert.deepEqual(Object.keys(s.custom), ['my-a@1']);
  assert.deepEqual(normalizeScene({}).custom, {});
});

test('the AI request the page copies keeps the part rules and has a place for the part to make', () => {
  const md = readFileSync(resolve(root, 'prompts/part-request.md'), 'utf8');
  const body = md.split(/\n---\n/)[1];
  assert.ok(body && body.includes('Rules') && body.includes('\nPart to make:'));
  const app = readFileSync(resolve(root, 'app/parts-ui.js'), 'utf8');
  assert.match(app, /my-<short English name>/);
});

test('1980s city parts: lights after dark, snow in winter, the store shuts at night', async () => {
  const e = makeEngine();
  await e.loadScene(flat());
  assert.ok((await e.place('villa@1', { gx: 3, gz: 3 }, { floors: 3 })).ok);
  assert.ok((await e.place('corner-store@1', { gx: 8, gz: 2.5 }, {})).ok);
  assert.ok((await e.place('phone-booth@2', { gx: 2.5, gz: 7.5 }, {})).ok);
  assert.ok((await e.place('utility-pole@2', { gx: 5.5, gz: 7.5 }, { transformer: 1, lamp: 1 })).ok);
  assert.ok((await e.place('briquette-stack@1', { gx: 8.5, gz: 7.5 }, { rows: 4 })).ok);
  assert.deepEqual(e.brokenList(), []);
  const eighties = normalizePack(json('packs/eighties/pack.json'));
  for (const ref of ['villa@1', 'corner-store@1', 'phone-booth@2', 'utility-pole@2', 'briquette-stack@1', 'retro-car@2']) assert.ok(eighties.parts.some(p => p.ref === ref && p.names.ko), `${ref} is in the pack`);
  const parts = e.scene.getObjectByName('parts');
  const find = key => { const out = []; parts.traverse(o => { if (o.userData && o.userData[key] !== undefined) out.push(o.userData); }); return out; };
  e.setSeason('winter');
  e.clock.set(22);
  e.step(2);
  const [villa] = find('win');
  assert.ok(villa.snows.every(s => s.visible), 'snow on the row house roof and tank');
  const [store] = find('shutter');
  assert.equal(store.shutter.visible, false, 'the store is open at 22:00');
  assert.ok(store.glowMat.emissiveIntensity > 0, 'and glows after dark');
  assert.ok(store.snow.visible);
  const lamps = find('lampMat').filter(u => u.lampMat && u.snows);
  assert.ok(lamps.length && lamps.every(u => u.lampMat.emissiveIntensity > 0 && u.snows.every(s => s.visible)), 'the pole lamp is on and snow sits on the pole');
  e.clock.set(2);
  e.step(2);
  assert.equal(find('shutter')[0].shutter.visible, true, 'the shutter is down at 02:00');
  e.setSeason('summer');
  e.clock.set(13);
  e.step(2);
  assert.ok(!villa.snows.some(s => s.visible) && !store.snow.visible, 'no snow in summer');
  assert.equal(store.glowMat.emissiveIntensity, 0, 'no glow by day');
});

test('buildAlone: one part built on its own at noon for the picker, nothing added to the scene', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.8', seed: 3, ground: { width: 10, depth: 10 }, parts: [], movers: [] });
  const villa = await e.buildAlone('villa@1', { floors: 3 });
  assert.ok(villa && villa.obj.isObject3D);
  assert.deepEqual(villa.meta.footprint, [2, 2]);
  // noon in summer: no snow, windows dark
  assert.equal(villa.obj.userData.snows.some(s => s.visible), false);
  const light = await e.buildAlone('traffic-light@2');
  assert.ok(light && light.obj.isObject3D);
  assert.equal(await e.buildAlone('not-a-part@1'), null);
  assert.equal(e.serialize().parts.length, 0);
});
