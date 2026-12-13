#!/usr/bin/env node
// 부품 검사 명령줄 도구: 브라우저 없이 부품 파일 하나를 검사한다.
// 쓰는 법: node tools/check-part.mjs parts/house-basic@1/part.js
// 통과하면 0, 실패하면 1로 끝난다. 결과는 같은 폴더의 report.json에도 남긴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
const THREE = await import(pathToFileURL(resolve(root, 'vendor/three.module.min.js')).href);
const { staticCheck, metaCheck, runtimeCheck } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const { createPalette } = await import(pathToFileURL(resolve(root, 'engine/palette/palette.js')).href);
const { makeRng, hashString } = await import(pathToFileURL(resolve(root, 'engine/core/rng.js')).href);

const file = process.argv[2];
if (!file) { console.error('쓰는 법: node tools/check-part.mjs <부품 파일>'); process.exit(2); }
const path = resolve(file);
const palette = createPalette(THREE);
const makeCtx = k => ({ THREE, palette, mat: palette.mat, rng: makeRng(hashString('check:' + k)), cell: 1 });

const checks = [];
let ok = false, triangles = 0, mod = null;
const src = readFileSync(path, 'utf8');
const s = staticCheck(src);
checks.push(...s.checks);
if (s.ok) {
  try { mod = await import(pathToFileURL(path).href); }
  catch (e) { checks.push({ label: '모듈 불러오기', ok: false, detail: String(e.message || e) }); }
}
if (mod) {
  const m = metaCheck(mod.meta);
  checks.push(...m.checks);
  const folder = basename(dirname(path));
  if (m.ok && folder !== `${mod.meta.name}@${mod.meta.version}`) {
    checks.push({ label: '이름@버전 일치', ok: false, detail: `폴더는 ${folder}, meta는 ${mod.meta.name}@${mod.meta.version}` });
  } else if (m.ok) {
    const r = runtimeCheck(THREE, mod, makeCtx);
    checks.push(...r.checks);
    triangles = r.triangles;
  }
}
ok = checks.length > 0 && checks.every(c => c.ok);
for (const c of checks) console.log(`${c.ok ? '✓' : '✗'} ${c.label}: ${c.detail}`);
console.log(ok ? '\n통과' : '\n실패');
try {
  writeFileSync(resolve(dirname(path), 'report.json'), JSON.stringify({ part: mod ? `${mod.meta.name}@${mod.meta.version}` : basename(dirname(path)), ok, triangles, checks }, null, 2) + '\n');
} catch { /* 기록 못 해도 결과는 위에 출력됨 */ }
process.exit(ok ? 0 : 1);
