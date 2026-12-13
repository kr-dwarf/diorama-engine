// 조작판: 엔진을 쓰는 쪽. 엔진 안쪽은 건드리지 않고 공개된 기능만 부른다.
import { createEngine } from '../engine/core/engine.js';
import { formatHM } from '../engine/core/scene.js';
import { PHASES } from '../engine/systems/clock.js';
import { LIMITS } from '../engine/core/scene.js';
import { SEASONS } from '../engine/systems/season.js';
import { WEATHERS } from '../engine/systems/weather.js';

const $ = id => document.getElementById(id);
const SAVE_KEY = 'diorama-engine-v0.4-scene';
// 0.3 이전에 저장한 장면은 길과 버스가 없어서, 처음에는 새 처음 장면을 보여 준다. 예전 장면은 장면 파일로 열 수 있다.
const PARTS = {
  'tree-basic@1': { label: '나무', unit: '그루', params: () => ({ height: Math.round((2.4 + Math.random() * 2.4) * 10) / 10 }) },
  'house-basic@1': { label: '집', unit: '채', params: () => ({ floors: Math.random() < 0.4 ? 2 : 1, roof: Math.floor(Math.random() * 3) }) },
  'streetlamp@1': { label: '가로등', unit: '개', params: () => ({}) },
  'traffic-light@1': { label: '신호등', unit: '개', params: () => ({}) },
  'bus-basic@1': { label: '버스', unit: '대', mover: true, params: () => ({ color: Math.floor(Math.random() * 4) }) },
};
let current = 'tree-basic@1';
let rotate = 0;

const engine = createEngine($('view'), { preserveDrawingBuffer: true });
window.__engine = engine; // 확인용

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// 시간
engine.bus.on('time', t => {
  $('hm').textContent = formatHM(t);
  if (document.activeElement !== $('slider') || engine.clock.playing) $('slider').value = t.toFixed(3);
});
engine.bus.on('dayPhase', p => { $('phase').textContent = PHASES[p]; });
engine.bus.on('clockPlaying', on => {
  $('ico-play').classList.toggle('off', on); $('ico-pause').classList.toggle('off', !on);
  $('play').setAttribute('aria-label', on ? '시간 멈춤' : '시간 재생');
});
$('play').onclick = () => engine.clock.play();
$('slider').addEventListener('input', e => {
  if (engine.clock.playing) engine.clock.play(false);
  engine.clock.set(Number(e.target.value));
});

// 계절과 날씨
function markChips(attr, value) {
  document.querySelectorAll(`[data-${attr}]`).forEach(x => {
    const on = x.dataset[attr] === value;
    x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on));
  });
}
document.querySelectorAll('[data-season]').forEach(b => b.onclick = () => engine.setSeason(b.dataset.season));
document.querySelectorAll('[data-weather]').forEach(b => b.onclick = () => engine.setWeather(b.dataset.weather));
engine.bus.on('season', v => markChips('season', v));
engine.bus.on('weather', v => markChips('weather', v));
function showPower(v) { $('power').value = v; $('power-v').textContent = `${Math.round(v * 100)}%`; }
$('power').addEventListener('input', e => { engine.setWeatherIntensity(Number(e.target.value)); showPower(Number(e.target.value)); });

// 도구
let tool = 'look';
let hillDir = 1;
let roadW = 2, roadStart = null, eraseMode = 'cell';
function setRoadStep(text) { $('roadstep').textContent = text; }
document.querySelectorAll('.seg').forEach(b => b.onclick = () => {
  tool = b.dataset.tool;
  document.querySelectorAll('.seg').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
  $('picker').hidden = tool !== 'place';
  $('hillbar').hidden = tool !== 'hill';
  $('roadbar').hidden = tool !== 'road';
  $('erasebar').hidden = tool !== 'erase';
  engine.hideErasePreview();
  roadStart = null; engine.hideRoadPreview(); setRoadStep('시작점을 눌러 주세요');
  if (tool !== 'place') engine.hidePreview();
  if (tool === 'place') toast(`바닥을 누르면 ${PARTS[current].label}을(를) 놓아요`);
  if (tool === 'erase') toast('누른 부품, 버스, 길 한 칸만 지워요');
  if (tool === 'road') toast('시작점과 끝점을 차례로 누르면 길이 생겨요');
  if (tool === 'hill') toast('바닥을 누를 때마다 언덕이 1씩 올라가요');
});

// 언덕 올리기와 내리기
document.querySelectorAll('[data-hill]').forEach(b => b.onclick = () => { hillDir = Number(b.dataset.hill); markChips('hill', b.dataset.hill); });
$('flatten').onclick = () => { engine.flatten(); toast('바닥을 평평하게 했어요'); };

// 길 지우는 범위
document.querySelectorAll('[data-erasew]').forEach(b => b.onclick = () => { eraseMode = b.dataset.erasew; markChips('erasew', eraseMode); });

// 길 폭
document.querySelectorAll('[data-roadw]').forEach(b => b.onclick = () => { roadW = Number(b.dataset.roadw); markChips('roadw', b.dataset.roadw); if (roadStart) engine.showRoadPreview(roadStart, roadStart, roadW); });

// 놓을 부품 고르기와 방향
document.querySelectorAll('[data-part]').forEach(b => b.onclick = () => {
  current = b.dataset.part;
  markChips('part', current);
});
$('rotate').onclick = () => { rotate = (rotate + 90) % 360; $('rot').textContent = `${rotate}°`; };

// 누르기와 끌기 구분: 6px 넘게 움직이면 카메라 돌리기로 본다
const canvas = $('view');
let down = null;
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointermove', e => {
  if (tool === 'place' && e.pointerType === 'mouse' && !down) engine.showPreview(current, engine.pick(e.clientX, e.clientY), rotate);
  if (tool === 'road' && roadStart && e.pointerType === 'mouse' && !down) engine.showRoadPreview(roadStart, engine.pick(e.clientX, e.clientY), roadW);
  if (tool === 'erase' && e.pointerType === 'mouse' && !down) engine.showErasePreview(e.clientX, e.clientY, eraseMode);
});
canvas.addEventListener('pointerleave', () => { engine.hidePreview(); engine.hideErasePreview(); if (roadStart) engine.showRoadPreview(roadStart, roadStart, roadW); });
canvas.addEventListener('pointerup', async e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 6 || tool === 'look') return;
  if (tool === 'place') {
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    const res = await engine.place(current, g, PARTS[current].params(), rotate);
    if (!res.ok) toast(res.reason);
    else if (res.broken) toast('부품이 검사를 통과하지 못해 회색 상자로 놓았어요');
    else if (PARTS[current].mover) toast('버스가 길을 따라 달려요');
    if (e.pointerType === 'mouse') engine.showPreview(current, g, rotate);
  } else if (tool === 'erase') {
    const what = engine.removeAt(e.clientX, e.clientY, eraseMode);
    if (!what) toast('여기에는 지울 게 없어요');
    else if (what === 'road') toast(eraseMode === 'cell' ? '길 한 칸을 지웠어요' : '교차로 사이 길을 지웠어요');
    if (e.pointerType === 'mouse') engine.showErasePreview(e.clientX, e.clientY, eraseMode); else engine.hideErasePreview();
  } else if (tool === 'road') {
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    if (!roadStart) {
      roadStart = g;
      engine.showRoadPreview(g, g, roadW);
      setRoadStep('끝점을 눌러 주세요');
    } else {
      const res = engine.addRoad(roadStart, g, roadW);
      roadStart = null;
      engine.hideRoadPreview();
      setRoadStep('시작점을 눌러 주세요');
      toast(res.ok ? '길을 만들었어요' : res.reason);
    }
  } else if (tool === 'hill') {
    const res = engine.shapeHill(engine.pick(e.clientX, e.clientY), hillDir);
    if (!res.ok) toast(res.reason);
  }
});

// 바닥 크기
function readSize(el) {
  const n = Math.round(Number(el.value));
  const v = Math.min(LIMITS.maxSize, Math.max(LIMITS.minSize, Number.isFinite(n) ? n : 40));
  el.value = v;
  return v;
}
$('make').onclick = async () => {
  const width = readSize($('w')), depth = readSize($('d'));
  const cur = engine.serialize();
  await engine.loadScene({ ...cur, ground: { width, depth }, parts: [], movers: [] });
  toast(`${width}×${depth} 바닥을 만들었어요`);
};

$('grid').onchange = e => engine.setGridVisible(e.target.checked);

async function loadDemo() {
  const res = await fetch('scenes/demo.scene.json');
  const scene = await res.json();
  await openScene(scene);
}
$('demo').onclick = () => loadDemo().then(() => toast('처음 장면으로 돌아왔어요'));

async function openScene(scene) {
  const r = await engine.loadScene(scene);
  $('w').value = engine.ground.width;
  $('d').value = engine.ground.depth;
  showPower(engine.weather.intensity);
  if (r.skipped) toast(`놓을 수 없는 부품 ${r.skipped}개는 뺐어요`);
  renderReports();
}

// 장면 파일
$('copy').onclick = async () => {
  const text = JSON.stringify(engine.serialize(), null, 2);
  $('json').value = text;
  try { await navigator.clipboard.writeText(text); toast('장면 파일을 복사했어요'); }
  catch { $('json').select(); toast('글자를 길게 눌러 복사해 주세요'); }
};
$('open').onclick = async () => {
  try { await openScene(JSON.parse($('json').value)); toast('붙여 넣은 장면을 열었어요'); }
  catch (e) { toast('장면 파일을 읽지 못했어요: ' + e.message); }
};

// 부품 검사 결과
async function renderReports() {
  const reps = await engine.reports();
  const broken = engine.brokenList();
  $('report').innerHTML = '';
  for (const r of reps) {
    const box = document.createElement('div');
    box.className = 'rep';
    const h = document.createElement('h4');
    h.textContent = `${r.ref} ${r.ok ? '통과' : '실패'}`;
    box.appendChild(h);
    const ul = document.createElement('ul');
    for (const c of r.checks) {
      const li = document.createElement('li');
      const a = document.createElement('span'); a.className = c.ok ? 'ok' : 'no'; a.textContent = c.ok ? '✓' : '✗';
      const b = document.createElement('span'); b.textContent = c.label;
      const d = document.createElement('span'); d.textContent = c.detail;
      li.append(a, b, d); ul.appendChild(li);
    }
    box.appendChild(ul);
    $('report').appendChild(box);
  }
  if (broken.length) {
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = `회색 상자로 바뀐 부품 ${broken.length}개: ` + broken.map(b => `${b.id} (${b.why})`).join(', ');
    $('report').appendChild(p);
  }
}

// 바뀔 때마다 개수 표시와 자동 저장
engine.onChange(() => {
  const sc = engine.serialize();
  const list = [...sc.parts, ...sc.movers];
  const parts = Object.entries(PARTS).map(([ref, p]) => {
    const n = list.filter(x => x.part === ref).length;
    return n ? `${p.label} ${n}${p.unit}` : '';
  }).filter(Boolean);
  const broken = engine.brokenList().length;
  const hills = engine.ground ? engine.ground.hills.length : 0;
  const roads = sc.ground.roads.length;
  $('count').textContent = (parts.join(' · ') || '부품 0개') + (roads ? ` · 길 ${roads}` : '') + (hills ? ` · 언덕 ${hills}` : '') + (broken ? ` · 회색 상자 ${broken}` : '');
  $('json').value = JSON.stringify(sc, null, 2);
  try { localStorage.setItem(SAVE_KEY, $('json').value); } catch { /* 저장 못 해도 계속 */ }
  clearTimeout(repTimer);
  repTimer = setTimeout(renderReports, 300);
});
let repTimer = 0;

// 휴대폰에서 조작판 접기
$('grab').onclick = () => $('panel').classList.toggle('folded');
if (matchMedia('(max-width: 640px)').matches) $('panel').classList.add('folded');

// 시작: 저장된 장면이 있으면 그걸, 없으면 처음 장면
(async () => {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { saved = null; }
  const params = new URLSearchParams(location.search);
  try {
    if (saved && !params.has('fresh')) await openScene(saved);
    else await loadDemo();
  } catch (e) {
    console.error(e);
    await loadDemo();
  }
  await engine.preload(Object.keys(PARTS));
  renderReports();
  if (SEASONS[params.get('season')]) engine.setSeason(params.get('season'));
  if (WEATHERS[params.get('weather')]) engine.setWeather(params.get('weather'));
  if (params.has('t')) engine.clock.set(Number(params.get('t')));
  else engine.clock.play(true);
  $('loading').remove();
  window.__ready = true;
})();
