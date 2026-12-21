// 0.78: the size chart
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CELL_M, CHART, PART_KIND, FLOORS, ROOF_ALLOW, sizeCheck, wanted, metres } from '../../engine/core/sizes.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

test('the chart: one cell is 2.5 m, a person 1.7 m fits, every range is low to high', () => {
  assert.equal(CELL_M, 2.5);
  const [lo, hi] = CHART.person.h;
  assert.ok(lo * CELL_M <= 1.7 && hi * CELL_M >= 1.7);
  for (const [k, c] of Object.entries(CHART)) for (const r of [c.len, c.h]) if (r) assert.ok(r[0] > 0 && r[0] < r[1], k);
  for (const k of Object.values(PART_KIND)) assert.ok(CHART[k], k);
  assert.equal(metres(0.68), 1.7);
  // a car is longer than a person is tall, a bus longer than a car, a floor taller than a person
  assert.ok(CHART.car.len[0] > CHART.person.h[1] && CHART.bus.len[0] > CHART.car.len[1] && CHART.storey.h[0] > CHART.person.h[1]);
});

test('sizeCheck: inside, too short, too high, floors from a param or the list, and unchecked parts', () => {
  assert.equal(sizeCheck({ name: 'car-basic' }, { len: 1.7, h: 0.6 }).ok, true);
  const c = sizeCheck({ name: 'car-basic' }, { len: 0.98, h: 0.54 });
  assert.equal(c.ok, false);
  assert.deepEqual(c.off.map(o => [o.what, o.by]), [['len', 'short']]);
  assert.deepEqual(sizeCheck({ name: 'postbox' }, { len: 0.4, h: 1.02 }).off.map(o => [o.what, o.by]), [['h', 'long']]);
  const v = sizeCheck({ name: 'villa', params: { floors: { type: 'number', min: 2, max: 3, default: 2 } } }, { len: 1.6, h: 2.4 });
  assert.equal(v.kind, 'storey');
  assert.equal(v.floors, 2);
  assert.deepEqual(v.want.h, [2.2, 2 * 1.3 + ROOF_ALLOW]);
  assert.equal(v.ok, true);
  assert.equal(sizeCheck({ name: 'clinic' }, { len: 1, h: 0.97 }).ok, false);
  assert.equal(FLOORS.clinic, 1);
  const free = sizeCheck({ name: 'dragon' }, { len: 2.7, h: 1.7 });
  assert.equal(free.kind, null);
  assert.equal(free.ok, null);
  assert.deepEqual(wanted('nothing'), {});
});

test('every part is measured, people and trees are inside the chart, and the size table is up to date', async () => {
  const { measureAll, tableText } = await import(pathToFileURL(resolve(root, 'tools/size-chart.mjs')).href);
  const rows = await measureAll();
  assert.ok(rows.length > 200);
  assert.ok(!rows.some(r => r.ref.startsWith('test-')));
  const by = Object.fromEntries(rows.map(r => [r.ref.split('@')[0], r]));
  for (const [name, kind] of Object.entries(PART_KIND)) assert.ok(by[name], `${name} (${kind}) is a part`);
  for (const r of rows.filter(r => ['person', 'child', 'tree'].includes(r.check.kind))) assert.ok(r.check.ok, `${r.ref} ${JSON.stringify(r.size)}`);
  // every road, rail, water and air mover is checked, except carts, small robots and beasts
  const free = new Set(['horse-cart', 'ox-cart', 'cargo-pod', 'baggage-tug', 'dragon', 'griffin']);
  for (const r of rows.filter(r => r.meta.kind === 'mover' && r.meta.travel !== 'foot')) {
    if (!free.has(r.meta.name)) assert.ok(r.check.kind, `${r.ref} has a kind`);
  }
  // 0.79 brought every checked part inside the chart (test/parts/v079); the plain car is now car-basic@2
  assert.equal(by['car-basic'].ref, 'car-basic@2');
  const text = await tableText(rows);
  assert.equal(readFileSync(resolve(root, 'docs/size-table.md'), 'utf8'), text, 'run node tools/size-chart.mjs --write');
});

test('the docs point to the chart', () => {
  for (const f of ['docs/size-chart.md', 'docs/size-chart.ko.md']) assert.ok(readFileSync(resolve(root, f), 'utf8').includes('2.5 m'), f);
  assert.ok(readFileSync(resolve(root, 'docs/part-contract.md'), 'utf8').includes('size-chart.md'));
  assert.ok(readFileSync(resolve(root, 'docs/part-contract.ko.md'), 'utf8').includes('size-chart.ko.md'));
  assert.ok(readFileSync(resolve(root, 'README.md'), 'utf8').includes('docs/size-chart.md'));
});
