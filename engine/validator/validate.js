// 검증기: 부품 파일을 장면에 올리기 전에 두 번 검사한다.
// 1) 정적 검사: 실행하지 않고 코드를 읽어 금지된 것을 찾는다.
// 2) 격리 실행 검사: 빈 자리에서 만들어 보고 크기, 높이, 삼각형 수, 신호 반응을 잰다.
export const SIGNALS = ['time', 'dayPhase', 'season', 'weather', 'traffic'];
export const KINDS = ['static', 'mover'];
export const DEFAULT_BUDGET = 4000; // 부품 하나당 삼각형 수 (정해야 할 것)
const ALLOWED_EXPORTS = ['meta', 'build', 'react', 'tick'];

const FORBIDDEN = [
  ['import (다른 파일 불러오기)', /\bimport\b/],
  ['require', /\brequire\s*\(/],
  ['fetch (네트워크)', /\bfetch\b/],
  ['XMLHttpRequest (네트워크)', /XMLHttpRequest/],
  ['WebSocket (네트워크)', /WebSocket/],
  ['document (화면)', /\bdocument\b/],
  ['window (전역)', /\bwindow\b/],
  ['globalThis (전역)', /\bglobalThis\b/],
  ['self (전역)', /\bself\b/],
  ['저장소 접근', /localStorage|sessionStorage|indexedDB/],
  ['eval', /\beval\b/],
  ['Function 생성자', /\bFunction\s*\(/],
  ['타이머', /\bset(Timeout|Interval)\b|requestAnimationFrame/],
  ['navigator', /\bnavigator\b/],
  ['location', /\blocation\b/],
  ['postMessage', /postMessage/],
];

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

export function staticCheck(src) {
  const code = stripComments(src);
  const checks = [];
  const found = FORBIDDEN.filter(([, re]) => re.test(code)).map(([n]) => n);
  checks.push({ label: '금지된 것 없음', ok: found.length === 0, detail: found.length ? found.join(', ') : '네트워크, 화면, 전역, 타이머 접근 없음' });
  const hasMeta = /export\s+const\s+meta\b/.test(code);
  const hasBuild = /export\s+function\s+build\b/.test(code);
  checks.push({ label: 'meta와 build를 내보냄', ok: hasMeta && hasBuild, detail: hasMeta && hasBuild ? '있음' : `meta ${hasMeta ? '있음' : '없음'}, build ${hasBuild ? '있음' : '없음'}` });
  const names = [...code.matchAll(/export\s+(?:async\s+)?(?:const|let|var|function|class)\s+(\w+)/g)].map(m => m[1]);
  const extra = names.filter(n => !ALLOWED_EXPORTS.includes(n));
  const hasDefault = /export\s+default\b|export\s*\{/.test(code);
  checks.push({ label: '정해진 것만 내보냄', ok: extra.length === 0 && !hasDefault, detail: extra.length || hasDefault ? `허용 밖: ${[...extra, hasDefault ? 'default/{}' : ''].filter(Boolean).join(', ')}` : names.join(', ') });
  return { ok: checks.every(c => c.ok), checks };
}

export function metaCheck(meta) {
  const errs = [];
  if (!meta || typeof meta !== 'object') return { ok: false, checks: [{ label: 'meta 형식', ok: false, detail: 'meta가 객체가 아님' }] };
  if (typeof meta.name !== 'string' || !/^[a-z0-9-]+$/.test(meta.name)) errs.push('name은 영소문자, 숫자, - 만');
  if (!Number.isInteger(meta.version) || meta.version < 1) errs.push('version은 1 이상의 정수');
  const fp = meta.footprint;
  if (!Array.isArray(fp) || fp.length !== 2 || !fp.every(n => Number.isInteger(n) && n >= 1 && n <= 16)) errs.push('footprint는 [가로칸, 세로칸] (1~16)');
  if (typeof meta.maxHeight !== 'number' || meta.maxHeight <= 0 || meta.maxHeight > 60) errs.push('maxHeight는 0~60');
  if (meta.params && typeof meta.params !== 'object') errs.push('params는 객체');
  for (const [k, p] of Object.entries(meta.params || {})) {
    if (p.type !== 'number' || !(p.min <= p.default && p.default <= p.max)) errs.push(`params.${k}: number와 min ≤ default ≤ max`);
  }
  const listens = meta.listens || [];
  const bad = listens.filter(s => !SIGNALS.includes(s));
  if (!Array.isArray(listens) || bad.length) errs.push(`모르는 신호: ${bad.join(', ')}`);
  const kind = meta.kind === undefined ? 'static' : meta.kind;
  if (!KINDS.includes(kind)) errs.push(`kind는 ${KINDS.join(' 또는 ')}`);
  if (kind === 'mover') {
    if (typeof meta.speed !== 'number' || !(meta.speed >= 0.5 && meta.speed <= 6)) errs.push('다니는 부품은 speed가 0.5~6 (칸/초)');
    if (Array.isArray(fp) && (fp[0] > 2 || fp[1] > 4)) errs.push('다니는 부품은 footprint가 2×4칸 이하');
  }
  return { ok: errs.length === 0, checks: [{ label: 'meta 형식', ok: errs.length === 0, detail: errs.length ? errs.join(' / ') : `${meta.name}@${meta.version}, ${kind === 'mover' ? '다니는 부품, ' : ''}${fp[0]}×${fp[1]}칸, 높이 ${meta.maxHeight} 이하` }] };
}

function paramVariants(meta) {
  const ps = Object.entries(meta.params || {});
  const pick = key => Object.fromEntries(ps.map(([k, p]) => [k, p[key]]));
  return [['기본값', pick('default')], ['최솟값', pick('min')], ['최댓값', pick('max')]];
}

export function countTriangles(obj) {
  let n = 0;
  obj.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    const per = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    n += per * (o.isInstancedMesh ? o.count : 1);
  });
  return Math.round(n);
}

// 떠 있는 조각 찾기: 조각(메시)마다 상자를 재서, 서로 닿거나 겹치는 것끼리 묶는다.
// 땅(y ≤ 0.05)에 닿은 조각에서 시작해 이어진 것만 따라가고, 끝까지 안 이어진 조각이 있으면 떠 있는 것이다.
// 숨겨 둔 조각(예: 지붕 눈)도 함께 본다. 투명한 바닥 불빛 같은 것도 땅에 닿아 있으면 괜찮다.
export function floatingPieces(THREE, obj, gap = 0.03) {
  const boxes = [];
  obj.updateMatrixWorld(true);
  obj.traverse(o => { if (o.isMesh && o.geometry) boxes.push({ name: o.name || o.geometry.type, box: new THREE.Box3().setFromObject(o, true) }); });
  if (!boxes.length) return [];
  const touch = (a, b) => a.min.x <= b.max.x + gap && b.min.x <= a.max.x + gap && a.min.y <= b.max.y + gap && b.min.y <= a.max.y + gap && a.min.z <= b.max.z + gap && b.min.z <= a.max.z + gap;
  const seen = new Set(), stack = [];
  boxes.forEach((b, i) => { if (b.box.min.y <= 0.05) { seen.add(i); stack.push(i); } });
  while (stack.length) {
    const i = stack.pop();
    boxes.forEach((b, j) => { if (!seen.has(j) && touch(boxes[i].box, b.box)) { seen.add(j); stack.push(j); } });
  }
  return boxes.filter((_, i) => !seen.has(i)).map(b => `${b.name} (높이 ${b.box.min.y.toFixed(2)}~${b.box.max.y.toFixed(2)})`);
}

export function runtimeCheck(THREE, mod, makeCtx) {
  const m = mod.meta;
  const budget = Math.min(m.budget || DEFAULT_BUDGET, DEFAULT_BUDGET);
  const [fw, fd] = m.footprint;
  const eps = 1e-3;
  const checks = [];
  let worstTri = 0, worstH = 0, worstW = 0, worstD = 0;
  const t0 = performance.now();
  try {
    // 값 3가지(기본, 최소, 최대) × 난수 3가지로 9번 만들어 본다
    const runs = [];
    for (const [label, params] of paramVariants(m)) for (const seed of ['a', 'b', 'c']) runs.push([label, params, seed]);
    for (const [label, params, seed] of runs) {
      const obj = mod.build(makeCtx(`check-${label}-${seed}`), params);
      if (!obj || !obj.isObject3D) throw new Error(`build(${label})가 3D 객체를 돌려주지 않음`);
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj, true); // 꼭짓점 기준으로 정확히 잰다
      worstW = Math.max(worstW, box.max.x - box.min.x);
      worstD = Math.max(worstD, box.max.z - box.min.z);
      worstH = Math.max(worstH, box.max.y);
      const inside = box.min.x >= -fw / 2 - eps && box.max.x <= fw / 2 + eps && box.min.z >= -fd / 2 - eps && box.max.z <= fd / 2 + eps;
      if (!inside) throw new Error(`${label}: 칸 밖으로 나감 (${(box.max.x - box.min.x).toFixed(2)}×${(box.max.z - box.min.z).toFixed(2)})`);
      if (box.min.y < -0.05) throw new Error(`${label}: 땅 밑으로 들어감`);
      if (box.max.y > m.maxHeight + eps) throw new Error(`${label}: 높이 ${box.max.y.toFixed(2)} > ${m.maxHeight}`);
      worstTri = Math.max(worstTri, countTriangles(obj));
      const floating = floatingPieces(THREE, obj);
      if (floating.length) throw new Error(`${label}: 떠 있는 조각 ${floating.length}개 (땅이나 다른 조각과 안 닿음): ${floating.slice(0, 3).join(', ')}`);
      // 모든 신호를 한 번씩 보내 본다
      if (typeof mod.react === 'function') {
        for (const phase of ['dawn', 'day', 'dusk', 'night']) mod.react(obj, { dayPhase: phase, time: 12 });
        for (let t = 0; t < 24; t += 3) mod.react(obj, { time: t, dayPhase: 'day' });
        for (const season of ['spring', 'summer', 'autumn', 'winter']) mod.react(obj, { season });
        for (const weather of ['clear', 'cloudy', 'rain', 'snow', 'fog']) mod.react(obj, { weather });
        for (const x of ['green', 'yellow', 'red']) for (const z of ['green', 'yellow', 'red']) mod.react(obj, { traffic: { x, z } });
        mod.react(obj, { season: 'winter', weather: 'snow', dayPhase: 'night', time: 23, traffic: { x: 'red', z: 'green' } });
      }
      if (typeof mod.tick === 'function') for (let i = 0; i < 10; i++) mod.tick(obj, 1 / 60, i / 60);
      obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
    checks.push({ label: '칸 안에 들어감', ok: true, detail: `가장 클 때 ${worstW.toFixed(2)}×${worstD.toFixed(2)} (허용 ${fw}×${fd})` });
    checks.push({ label: '높이 제한', ok: true, detail: `가장 높을 때 ${worstH.toFixed(2)} (허용 ${m.maxHeight})` });
    checks.push({ label: '떠 있는 조각 없음', ok: true, detail: '모든 조각이 땅이나 다른 조각에 닿아 있음' });
    checks.push({ label: '삼각형 예산', ok: worstTri <= budget, detail: `${worstTri} / ${budget}` });
    checks.push({ label: '신호 반응', ok: true, detail: typeof mod.react === 'function' ? '때 4가지, 0~24시, 계절 4가지, 날씨 5가지, 신호 9가지 모두 에러 없음' : 'react 없음 (반응 안 함)' });
    checks.push({ label: '여러 번 만들기', ok: true, detail: `값 3가지 × 난수 3가지, ${runs.length}번 모두 통과` });
  } catch (e) {
    checks.push({ label: '격리 실행', ok: false, detail: String(e && e.message || e) });
  }
  const ms = performance.now() - t0;
  checks.push({ label: '걸린 시간', ok: ms < 500, detail: `${ms.toFixed(1)}ms (500ms 이하)` });
  return { ok: checks.every(c => c.ok), checks, triangles: worstTri };
}

// 부품 파일을 읽어 검사하고, 통과하면 모듈을 돌려준다.
export async function loadPart(THREE, ref, url, makeCtx) {
  const report = { ref, ok: false, checks: [] };
  let src;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`파일을 못 읽음 (${res.status})`);
    src = await res.text();
  } catch (e) {
    report.checks.push({ label: '파일 읽기', ok: false, detail: String(e.message || e) });
    return { ok: false, report };
  }
  const s = staticCheck(src);
  report.checks.push(...s.checks);
  if (!s.ok) return { ok: false, report };
  let mod;
  try {
    mod = await import(url);
  } catch (e) {
    report.checks.push({ label: '모듈 불러오기', ok: false, detail: String(e.message || e) });
    return { ok: false, report };
  }
  const mc = metaCheck(mod.meta);
  report.checks.push(...mc.checks);
  if (!mc.ok) return { ok: false, report };
  const expected = ref.split('@');
  if (mod.meta.name !== expected[0] || String(mod.meta.version) !== expected[1]) {
    report.checks.push({ label: '이름@버전 일치', ok: false, detail: `폴더는 ${ref}, meta는 ${mod.meta.name}@${mod.meta.version}` });
    return { ok: false, report };
  }
  const rc = runtimeCheck(THREE, mod, makeCtx);
  report.checks.push(...rc.checks);
  report.triangles = rc.triangles;
  report.ok = report.checks.every(c => c.ok);
  return { ok: report.ok, mod: report.ok ? mod : null, report };
}
