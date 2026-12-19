#!/usr/bin/env node
// Size chart check (0.78): builds the newest version of every part with its default settings, measures it and holds
// it against the size chart in engine/core/sizes.js.
//   node tools/size-chart.mjs           prints the parts outside the chart
//   node tools/size-chart.mjs --write   writes docs/size-table.md, the whole table
//   node tools/size-chart.mjs --check   exits 1 if docs/size-table.md is out of date
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
const imp = p => import(pathToFileURL(resolve(root, p)).href);

export async function measureAll() {
  const THREE = await imp('vendor/three.module.min.js');
  const { createPalette } = await imp('engine/palette/palette.js');
  const { makeRng, hashString } = await imp('engine/core/rng.js');
  const { sizeCheck } = await imp('engine/core/sizes.js');
  const palette = createPalette(THREE);
  const newest = {};
  for (const d of readdirSync(resolve(root, 'parts'))) {
    const m = /^([a-z0-9-]+)@(\d+)$/.exec(d);
    if (!m || m[1].startsWith('test-') || !existsSync(resolve(root, 'parts', d, 'part.js'))) continue;
    if (!newest[m[1]] || +m[2] > newest[m[1]]) newest[m[1]] = +m[2];
  }
  const rows = [];
  for (const name of Object.keys(newest).sort()) {
    const ref = `${name}@${newest[name]}`;
    const mod = await import(pathToFileURL(resolve(root, 'parts', ref, 'part.js')).href);
    const params = {};
    for (const [k, p] of Object.entries(mod.meta.params || {})) params[k] = p.default;
    const obj = mod.build({ THREE, palette, mat: palette.mat, rng: makeRng(hashString('size:' + name)), cell: 1 }, params);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj, true);
    const size = { w: r2(box.max.x - box.min.x), len: r2(box.max.z - box.min.z), h: r2(box.max.y) };
    rows.push({ ref, meta: mod.meta, size, check: sizeCheck(mod.meta, size) });
  }
  return rows;
}

const r2 = v => Math.round(v * 100) / 100;
const range = r => (r ? `${r[0]}–${r[1]}` : '');

export async function tableText(rows) {
  const { CHART, CELL_M, partKind } = await imp('engine/core/sizes.js');
  const checked = rows.filter(r => r.check.kind);
  const off = checked.filter(r => !r.check.ok);
  const lines = [
    '# Size table',
    '',
    `Made by \`node tools/size-chart.mjs --write\`. Each part at its newest version with default settings, measured in cells`,
    `(one cell is ${CELL_M} m). See [the size chart](size-chart.md) for the ranges. ${checked.length} parts are checked, ${off.length} are outside the chart.`,
    '',
    '| Part | Kind | Cells | Length | Height | Wanted | |',
    '|---|---|---|---|---|---|---|',
  ];
  const order = Object.keys(CHART);
  const sorted = [...rows].sort((a, b) => {
    const ka = a.check.kind ? order.indexOf(a.check.kind) : order.length, kb = b.check.kind ? order.indexOf(b.check.kind) : order.length;
    return ka - kb || a.ref.localeCompare(b.ref);
  });
  for (const r of sorted) {
    const c = r.check;
    const free = !c.kind && partKind(r.meta).free;
    const kind = c.kind ? (c.kind === 'storey' ? `building, ${c.floors} floor${c.floors > 1 ? 's' : ''}` : CHART[c.kind].label) : free ? `not checked (${free})` : '';
    const want = c.kind ? [c.want.len && `length ${range(c.want.len)}`, c.want.h && `height ${range(c.want.h)}`].filter(Boolean).join(', ') : '';
    const mark = c.kind ? (c.ok ? 'ok' : c.off.map(o => `${o.what === 'len' ? 'length' : 'height'} too ${o.by === 'short' ? (o.what === 'h' ? 'low' : 'short') : (o.what === 'h' ? 'high' : 'long')}`).join(', ')) : '';
    lines.push(`| \`${r.ref}\` | ${kind} | ${r.meta.footprint.join('×')} | ${r.size.len} | ${r.size.h} | ${want} | ${mark} |`);
  }
  return lines.join('\n') + '\n';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rows = await measureAll();
  const file = resolve(root, 'docs/size-table.md');
  const text = await tableText(rows);
  if (process.argv.includes('--write')) {
    writeFileSync(file, text);
    console.log('wrote docs/size-table.md');
  } else if (process.argv.includes('--check')) {
    const same = existsSync(file) && readFileSync(file, 'utf8') === text;
    console.log(same ? 'docs/size-table.md is up to date' : 'docs/size-table.md is out of date: run node tools/size-chart.mjs --write');
    process.exit(same ? 0 : 1);
  } else {
    const off = rows.filter(r => r.check.kind && !r.check.ok);
    for (const r of off) console.log(`${r.ref}: ${r.check.off.map(o => `${o.what} ${o.got} (wanted ${range(o.want)})`).join(', ')}`);
    console.log(`\n${rows.filter(r => r.check.kind).length} checked, ${off.length} outside the chart`);
  }
}
