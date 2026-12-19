// Control panel: the engine's user. It never reaches inside the engine, only calls its public API.
import { createEngine } from '../engine/core/engine.js';
import { formatHM, LIMITS, sceneText, compactScene } from '../engine/core/scene.js';
import { SEASONS } from '../engine/systems/season.js';
import { WEATHERS } from '../engine/systems/weather.js';
import { createI18n } from './i18n.js';
import { fixFor } from '../engine/validator/hints.js';
import { isReplay } from '../engine/core/journal.js';
import { checkScript, presetScript, frameCount } from '../engine/video/script.js';
import { recordVideo, canRecord, canEncode, gifPlan } from '../engine/video/recorder.js';
import { packShare, unpackShare, LONG_LINK } from '../engine/video/share.js';
import { createPartsUI, setName } from './parts-ui.js';
import { createThumbs } from './thumbs.js';
import { hashString } from '../engine/core/rng.js';
import { createSlots, keepPrevious, readPrevious, sceneFileName, sameCell, cellsBetween } from './myscenes.js';

const $ = id => document.getElementById(id);
// The saved scene keeps its 0.4 key: format 0.5 only adds ground.terrain, and old saves still open.
const SAVE_KEY = 'diorama-engine-v0.4-scene';
const EXAMPLES = ['demo', 'small-town', 'island', 'harbor', 'seaside-town', 'railway-town', 'steam-valley', 'world-square', 'city-hall-square', 'airport', 'army-base', 'bridges-and-tunnels', 'landmark-park', 'fantasy-glade', 'theme-city', 'big-city', 'big-land', 'joseon-village', 'city-1980s', 'medieval-village', 'future-city'];
// Where an example opens the camera, in cells. The big land (0.66) opens over its west town, not the whole land.
const START_VIEWS = { 'big-land': { pos: [610, 120, 1150], look: [500, 0, 1000] } };
// The page's own random settings for built-in parts. Parts from other packs, and parts made here, get random settings within their meta.
const PARTS = {
  'tree-basic@1': { params: () => ({ height: Math.round((2.4 + Math.random() * 2.4) * 10) / 10 }) },
  'house-basic@1': { params: () => ({ floors: Math.random() < 0.4 ? 2 : 1, roof: Math.floor(Math.random() * 3) }) },
  'house-basic@2': { params: () => ({ floors: Math.random() < 0.4 ? 2 : 1, roof: Math.floor(Math.random() * 3), chimney: Math.random() < 0.7 ? 1 : 0 }) },
  'house-basic@3': { params: () => ({ floors: Math.random() < 0.4 ? 2 : 1, roof: Math.floor(Math.random() * 3), chimney: Math.random() < 0.7 ? 1 : 0 }) },
  'bench@1': { params: () => ({ wood: Math.floor(Math.random() * 3) }) },
  'bench@2': { params: () => ({ wood: Math.floor(Math.random() * 3) }) },
  'postbox@1': { params: () => ({}) },
  'postbox@2': { params: () => ({}) },
  // Walls and fences that join (0.23) start plain, so a run looks like one wall; change a stretch with Edit.
  'stone-wall@2': { params: () => ({}) },
  'fence@1': { params: () => ({}) },
  'fence@2': { params: () => ({}) },
  'wall-gate@1': { params: () => ({}) },
  'fence-gate@1': { params: () => ({}) },
  'bus-stop@1': { params: () => ({ color: Math.floor(Math.random() * 3) }) },
  'bus-stop@2': { params: () => ({ color: Math.floor(Math.random() * 3) }) },
  'shop-basic@1': { params: () => ({ color: Math.floor(Math.random() * 4), awning: Math.floor(Math.random() * 3) }) },
  'shop-basic@2': { params: () => ({ color: Math.floor(Math.random() * 4), awning: Math.floor(Math.random() * 3) }) },
  'person-basic@1': { mover: 'personWalks', params: () => ({ ...look }) },
  'person-basic@2': { mover: 'personWalks', params: () => ({ ...look }) },
  // Children (0.25) use the same look designer as grown-ups
  'child@1': { mover: 'childWalks', params: () => ({ ...look }) },
  'child@2': { mover: 'childWalks', params: () => ({ ...look }) },
  'school@1': { params: () => ({ color: Math.floor(Math.random() * 4) }) },
  'school@2': { params: () => ({ color: Math.floor(Math.random() * 4) }) },
  'school@3': { params: () => ({ color: Math.floor(Math.random() * 4) }) },
  // Fishing pier (0.26): goes at the water's edge, its front over the water
  'fishing-pier@1': { params: () => ({ wood: Math.floor(Math.random() * 3) }) },
  'streetlamp@1': { params: () => ({}) },
  'streetlamp@2': { params: () => ({}) },
  'traffic-light@1': { params: () => ({}) },
  'traffic-light@2': { params: () => ({}) },
  'bus-basic@1': { mover: 'busRuns', params: () => ({ color: Math.floor(Math.random() * 4) }) },
  'bus-basic@2': { mover: 'busRuns', params: () => ({ color: Math.floor(Math.random() * 4) }) },
  'car-basic@1': { mover: 'carDrives', params: () => ({ color: Math.floor(Math.random() * 6), style: Math.random() < 0.4 ? 1 : 0 }) },
  'car-basic@2': { mover: 'carDrives', params: () => ({ color: Math.floor(Math.random() * 6), style: Math.random() < 0.4 ? 1 : 0 }) },
  'boat-basic@1': { mover: 'boatSails', params: () => ({ style: Math.random() < 0.4 ? 1 : 0, color: Math.floor(Math.random() * 4) }) },
  'boat-basic@2': { mover: 'boatSails', params: () => ({ style: Math.random() < 0.4 ? 1 : 0, color: Math.floor(Math.random() * 4) }) },
  'plane-basic@1': { mover: 'planeFlies', params: () => ({ color: Math.floor(Math.random() * 4) }) },
  'plane-basic@2': { mover: 'planeFlies', params: () => ({ color: Math.floor(Math.random() * 4) }) },
  'truck-basic@1': { mover: 'truckDrives', params: () => ({ color: Math.floor(Math.random() * 5), cab: Math.random() < 0.6 ? 0 : 1 }) },
  'truck-basic@2': { mover: 'truckDrives', params: () => ({ color: Math.floor(Math.random() * 5), cab: Math.random() < 0.6 ? 0 : 1 }) },
};
let current = 'tree-basic@1';

// A person's look: chosen in the designer, placed as the person's params, and kept in this browser
const LOOKS_KEY = 'diorama-engine-looks';
const LOOK_MAX = { skin: 4, hair: 5, style: 2, top: 7, bottom: 4, hat: 2 };
// Parts that take a look from the designer: grown-ups and children (0.25)
const LOOK_PARTS = new Set(['person-basic@1', 'person-basic@2', 'child@1', 'child@2']);
const randomLook = () => Object.fromEntries(Object.entries(LOOK_MAX).map(([k, n]) => [k, Math.floor(Math.random() * (n + 1))]));
let look = randomLook();
function readLooks() {
  try {
    const l = JSON.parse(localStorage.getItem(LOOKS_KEY) || '[]');
    return Array.isArray(l) ? l.filter(x => x && typeof x === 'object').slice(0, 12) : [];
  } catch { return []; }
}
const cleanLook = x => Object.fromEntries(Object.entries(LOOK_MAX).map(([k, n]) => [k, Math.max(0, Math.min(n, Math.round(Number(x[k]) || 0)))]));
let rotate = 0;

const i18n = createI18n();
// Toasts (0.81): texts that tell of a failure are kept here, so the toast can stay longer and look different
const badText = new Set();
function markBad(text) { if (badText.size > 300) badText.clear(); badText.add(text); return text; }
const t = (key, ...args) => { const text = i18n.t(key, ...args); return /fail/i.test(key) ? markBad(text) : text; };
const reasonText = i18n.reason;
i18n.reason = res => markBad(reasonText(res));

// Light mode (0.29): kept in this browser once chosen; 'auto' until the person picks
const LIGHT_KEY = 'diorama-engine-light';
const lightSaved = (() => { try { return localStorage.getItem(LIGHT_KEY); } catch { return null; } })();
const lightChosen = () => { try { return !!localStorage.getItem(LIGHT_KEY); } catch { return false; } };
// With no saved choice, a computer with little memory or few cores starts in light mode (0.31)
const weakDevice = (() => { const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency; return (mem && mem <= 4) || (cores && cores <= 2); })();
const engine = createEngine($('view'), { preserveDrawingBuffer: true, light: lightSaved === 'on' || (!lightSaved && weakDevice) });
window.__engine = engine; // for debugging
const thumbs = createThumbs(engine);
const parts = createPartsUI({ engine, i18n, toast: m => toast(m), $, fixed: PARTS, thumbs, onPick: ref => { current = ref; if (!setName(ref)) engine.hideSetPreview(); showLookbar(); } });
parts.current = current;
const partName = ref => parts.name(ref);

// 0.81: a failure stays 4.5 s instead of 2.2 s and is drawn in red; the same toast again while it shows becomes "(×2)"
const TOAST_MS = 2200, TOAST_BAD_MS = 4500;
let toastTimer = 0, toastLast = '', toastCount = 0;
function toast(msg) {
  const el = $('toast');
  const bad = badText.has(msg);
  toastCount = el.classList.contains('show') && msg === toastLast ? toastCount + 1 : 1;
  toastLast = msg;
  el.textContent = toastCount > 1 ? `${msg} (×${toastCount})` : msg;
  el.classList.toggle('bad', bad);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('show'); toastCount = 0; }, bad ? TOAST_BAD_MS : TOAST_MS);
}

// Tools state (declared early: showLang reads roadStart)
let tool = 'look';
// A first touch tap that waits for the second (0.81); see touchFirst
let touchWait = null;
let hillDir = 1;
let roadW = 2, roadStart = null, eraseMode = 'cell';
function setRoadStep(text) { $('roadstep').textContent = text; }
function stopRoad() {
  touchWait = null;
  roadStart = null;
  engine.hideRoadPreview();
  setRoadStep(t('road.start'));
  $('road-stop').hidden = true;
}
// Rows (0.22): in the place tool, "In a row" places the picked part again and again from one tap to the next
let placeMode = 'one', rowStart = null, rowGap = 0;
function setRowStart(g) {
  touchWait = null;
  rowStart = g || null;
  $('rowstep').textContent = t(rowStart ? 'row.end' : 'row.start');
  if (!rowStart) engine.hideRowPreview();
}

// Language
function showLang() {
  i18n.apply();
  $('lang').setAttribute('lang', i18n.lang === 'ko' ? 'en' : 'ko');
  if (engine.bus.state.dayPhase) $('phase').textContent = t('phase.' + engine.bus.state.dayPhase);
  showDay();
  $('play').setAttribute('aria-label', t(engine.clock.playing ? 'aria.pause' : 'aria.play'));
  setRoadStep(t(roadStart ? 'road.next' : 'road.start'));
  $('rowstep').textContent = t(rowStart ? 'row.end' : 'row.start');
  fillLookbar();
  updateCount();
  showTerrain();
  renderReports();
  if (tool === 'edit') showEdit();
  showMany();
  showSlots();
}
$('lang').onclick = () => i18n.set(i18n.lang === 'ko' ? 'en' : 'ko');
i18n.onChange(showLang);

// Time
engine.bus.on('time', v => {
  $('hm').textContent = formatHM(v);
  if (document.activeElement !== $('slider') || engine.clock.playing) $('slider').value = v.toFixed(3);
});
engine.bus.on('dayPhase', p => { $('phase').textContent = t('phase.' + p); });
// The day of the week (0.70): the weekend shows apart; a tap moves to the next day
function showDay() {
  if (!engine.clock) return;
  $('wday').textContent = t('wday.' + engine.clock.weekday);
  $('wday').classList.toggle('weekend', engine.clock.weekend);
}
engine.bus.on('day', showDay);
$('wday').onclick = () => { if (engine.clock) engine.clock.setDay(engine.clock.day + 1); };
// See inside (0.85): lifts the roofs of buildings that have rooms and shows the people in them; I does the same
function showInside(on) {
  engine.setInside(on);
  $('inside').setAttribute('aria-pressed', String(on));
  $('inside').classList.toggle('on', on);
  $('inside').textContent = t(on ? 'inside.hide' : 'inside.show');
}
$('inside').onclick = () => showInside(!engine.inside);
i18n.onChange(() => showInside(engine.inside));

// Who goes where (0.88): lines from homes to work, school and shops, and the bus lines; with a person's card open,
// that person's lines stand out
function showRoutes(on) {
  engine.setRoutes(on);
  if (on && personId) engine.focusRoutes(personId);
  $('routes').setAttribute('aria-pressed', String(on));
  $('routes').classList.toggle('on', on);
  $('routes').textContent = t(on ? 'routes.hide' : 'routes.show');
}
$('routes').onclick = () => { const on = !engine.routes; showRoutes(on); if (on) toast(t('toast.routes')); };
i18n.onChange(() => showRoutes(engine.routes));

// News (0.88): a short note at the top for each thing that happens; a tap turns the view there, and each goes by
// itself after a while. At most three show at once.
const NOTICE_SHOW = 9000;
function addNotice(n) {
  const box = $('notices');
  const el = document.createElement('div');
  el.className = `notice ${n.kind}`;
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.title = t('notice.go');
  const dot = document.createElement('span'); dot.className = 'dot';
  const txt = document.createElement('span'); txt.className = 'txt'; txt.textContent = t('notice.' + n.kind);
  const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', t('notice.close'));
  el.append(dot, txt, x);
  const go = () => { stopFollow(); engine.lookAtCell(n.x, n.z); el.remove(); };
  el.onclick = e => { if (e.target === x) { el.remove(); return; } go(); };
  el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
  box.append(el);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => el.remove(), NOTICE_SHOW);
}
engine.bus.on('notice', addNotice);

// Festivals (0.87): the button shows only where a bandstand stands, and lights up while a festival is on
function showFestival() {
  const f = engine.ground ? engine.festivalState() : { places: 0, on: false };
  $('festival').hidden = !f.places;
  $('festival').classList.toggle('on', !!f.on);
  $('festival').setAttribute('aria-pressed', String(!!f.on));
  $('festival').textContent = t(f.on ? 'festival.on' : 'festival.open');
}
engine.bus.on('festival', showFestival);
i18n.onChange(showFestival);
$('festival').onclick = () => {
  const r = engine.startFestival();
  toast(t(r ? 'toast.festival' : 'toast.festivalNone'));
  if (r && !engine.clock.playing) engine.clock.play();
  showFestival();
};

// The person card (0.87): tap a person in the Look tool to see who they are; Follow keeps them in view
let personId = null, followId = null, followTimer = null;
const personName = id => { const names = t('person.names'); return Array.isArray(names) ? names[hashString(`name|${id}`) % names.length] : id; };
const hm = h => formatHM(((h % 24) + 24) % 24);
function personFacts(p) {
  const rows = [];
  const add = (k, v) => rows.push([t(k), v]);
  add('person.home', p.home ? partName(p.home.part) : t('person.noHome'));
  if (p.child) add('person.job', t('person.child'));
  else add('person.job', p.job ? t('job.' + p.job) + (p.work ? ` · ${partName(p.work.part)}` : '') : t('person.noJob'));
  const friends = p.friends.slice(0, 5).map(f => personName(f.id) + (f.made ? ` ${t('person.newFriend')}` : ''));
  add('person.friends', friends.length ? friends.join(', ') + (p.friends.length > 5 ? ' …' : '') : t('person.noFriends'));
  if (p.family.length) add('person.family', t('person.familyN', p.family.length));
  if (p.workmates.length) add('person.workmates', t('person.workN', p.workmates.length));
  add('person.birthday', p.birthday.inDays === 0 ? t('person.birthdayToday') : t('person.inDays', p.birthday.inDays));
  const day = [t('person.day', hm(p.today.wake), hm(p.today.back))];
  if (p.today.works) day.push(t('person.work', hm(p.today.workFrom), hm(p.today.workTo)));
  if (p.today.lunch) day.push(t('person.lunch', hm(p.today.lunch)));
  add('person.today', day.join(', '));
  const doing = t('person.doing') || {};
  const what = p.visiting ? 'guest' : p.state === 'walk' ? 'walk' : p.state === 'inside' || p.state === 'do' ? p.act : p.state;
  let now = doing[what] || doing.idle || '';
  if (p.state === 'walk' && p.act && doing[p.act === 'home' && p.place && p.home && p.place.id !== p.home.id ? 'guest' : p.act]) now = t('person.walkTo', doing[p.act === 'home' && p.place && p.home && p.place.id !== p.home.id ? 'guest' : p.act]);
  add('person.now', now);
  if (p.busLine) add('person.line', t('person.lineN', p.busLine));
  return rows;
}
function showPerson(id) {
  const p = id && engine.personInfo(id);
  if (!p) { hidePerson(); return; }
  personId = id;
  $('pc-name').textContent = personName(id);
  $('pc-kind').textContent = partName(p.part);
  const dl = $('pc-facts');
  dl.innerHTML = '';
  for (const [k, v] of personFacts(p)) {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = v;
    dl.append(dt, dd);
  }
  const on = followId === id;
  $('pc-follow').textContent = t(on ? 'person.unfollow' : 'person.follow');
  $('pc-follow').setAttribute('aria-pressed', String(on));
  $('person-card').hidden = false;
  // With the lines of who goes where on, only this person's stand out (0.88)
  if (engine.routes) engine.focusRoutes(id);
}
function hidePerson() { personId = null; $('person-card').hidden = true; if (engine.routes) engine.focusRoutes(null); }
function stopFollow() { followId = null; if (followTimer) { clearInterval(followTimer); followTimer = null; } if (personId) showPerson(personId); }
function follow(id) {
  stopFollow();
  followId = id;
  let n = 0;
  followTimer = setInterval(() => {
    const tr = followId && engine.track(followId), v = engine.view();
    if (!tr || !v) { stopFollow(); return; }
    // Keep the same angle and distance, moved so the person stays in the middle
    const dx = tr.x - v.look[0], dy = tr.y - v.look[1], dz = tr.z - v.look[2];
    engine.setView({ pos: [v.pos[0] + dx, v.pos[1] + dy, v.pos[2] + dz], look: [tr.x, tr.y, tr.z], fov: v.fov });
    if (personId && ++n % 20 === 0) showPerson(personId);
  }, 50);
  showPerson(id);
  toast(t('toast.following'));
}
$('pc-follow').onclick = () => { if (followId === personId) stopFollow(); else if (personId) follow(personId); };
$('pc-close').onclick = () => { stopFollow(); hidePerson(); };
engine.onCameraStart(() => { if (followId) stopFollow(); });
setInterval(() => { if (personId && !followId && !$('person-card').hidden) showPerson(personId); }, 1000);
i18n.onChange(() => { if (personId) showPerson(personId); });
engine.bus.on('clockPlaying', on => {
  $('ico-play').classList.toggle('off', on); $('ico-pause').classList.toggle('off', !on);
  $('play').setAttribute('aria-label', t(on ? 'aria.pause' : 'aria.play'));
});
$('play').onclick = () => engine.clock.play();
$('slider').addEventListener('input', e => {
  if (engine.clock.playing) engine.clock.play(false);
  engine.clock.set(Number(e.target.value));
});

// Season and weather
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
document.querySelectorAll('[data-placemode]').forEach(b => b.onclick = () => {
  placeMode = b.dataset.placemode === 'row' ? 'row' : 'one';
  markChips('placemode', placeMode);
  $('rowbar').hidden = placeMode !== 'row';
  setRowStart(null);
  if (placeMode === 'row') toast(t('row.start'));
});
$('row-gap').onchange = e => { rowGap = Number(e.target.value) || 0; };
$('power').addEventListener('input', e => { engine.setWeatherIntensity(Number(e.target.value)); showPower(Number(e.target.value)); });

// Tools
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => {
  clearTouchWait();
  tool = b.dataset.tool;
  document.querySelectorAll('[data-tool]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
  $('lookhint').hidden = tool !== 'look';
  if (tool === 'place') thumbs.open();
  $('picker').hidden = tool !== 'place';
  $('mybar').hidden = tool !== 'place';
  $('hillbar').hidden = tool !== 'hill';
  $('roadbar').hidden = tool !== 'road';
  $('erasebar').hidden = tool !== 'erase';
  $('terrainbar').hidden = tool !== 'terrain';
  $('waterbar').hidden = tool !== 'water';
  $('editbar').hidden = tool !== 'edit';
  if (tool !== 'edit') { stopEditing(); setMany(false); }
  showLookbar();
  engine.hideErasePreview();
  stopRoad();
  setRowStart(null);
  syncDrag();
  if (tool !== 'place') { engine.hidePreview(); engine.hideSetPreview(); }
  if (tool === 'place') toast(t('toast.place', partName(current)));
  if (tool === 'erase') toast(t('toast.erase'));
  if (tool === 'edit') { showEdit(); toast(t('toast.edit')); }
  if (tool === 'road') toast(t('toast.road'));
  if (tool === 'hill') toast(t('toast.hill'));
  if (tool === 'terrain') { showTerrain(); toast(t(mtnMode === 'add' ? 'toast.terrain' : 'toast.mountainRemove')); }
  if (tool === 'water') toast(t(waterMode === 'add' ? 'toast.water' : 'toast.waterRemove'));
});

// Raise and lower hills
document.querySelectorAll('[data-hill]').forEach(b => b.onclick = () => { hillDir = Number(b.dataset.hill); markChips('hill', b.dataset.hill); });
$('flatten').onclick = () => { engine.flatten(); toast(t('toast.flat')); };

// Terrain: each tap adds a mountain with the numbers set here (or removes the one tapped). The sea applies at once.
const TF = ['peaks', 'height', 'spread', 'size'];
let mtnMode = 'add', waterMode = 'add', brush = 1;
function showTerrain() {
  const tr = engine.terrain;
  if (engine.ground) $('t-size').max = Math.max(1, Math.floor(Math.min(engine.ground.width, engine.ground.depth) / 2) - 2);
  $('t-side').value = tr ? tr.sea.side : 'none';
  if (tr) $('t-size').value = tr.sea.size;
  for (const k of TF) $(`t-${k}-v`).textContent = $(`t-${k}`).value;
  $('t-size').disabled = $('t-side').value === 'none';
  const n = tr ? tr.mountains.length : 0;
  $('t-count').textContent = t('count.mountains', n);
  $('t-clear').disabled = n === 0;
}
function landToast(res, okKey, ...args) {
  if (!res.ok) { toast(i18n.reason(res)); return; }
  const gone = (res.removedParts || 0) + (res.removedRoads || 0) + (res.removedMovers || 0);
  toast(gone ? t('toast.seaCleared', res.removedParts, res.removedRoads, res.removedMovers) : t(okKey, ...args));
  showTerrain();
}
for (const k of TF) $(`t-${k}`).addEventListener('input', () => { $(`t-${k}-v`).textContent = $(`t-${k}`).value; });
const applySea = () => landToast(engine.setSea({ side: $('t-side').value, size: Number($('t-size').value) }), 'toast.seaMade');
$('t-side').onchange = applySea;
$('t-size').addEventListener('change', applySea);
document.querySelectorAll('[data-mtn]').forEach(b => b.onclick = () => {
  mtnMode = b.dataset.mtn; markChips('mtn', mtnMode);
  toast(t(mtnMode === 'add' ? 'toast.terrain' : 'toast.mountainRemove'));
});
$('t-clear').onclick = () => landToast(engine.clearMountains(), 'toast.mountainsCleared');
document.querySelectorAll('[data-wmode]').forEach(b => b.onclick = () => {
  waterMode = b.dataset.wmode; markChips('wmode', waterMode);
  toast(t(waterMode === 'add' ? 'toast.water' : 'toast.waterRemove'));
});
document.querySelectorAll('[data-brush]').forEach(b => b.onclick = () => { brush = Number(b.dataset.brush); markChips('brush', b.dataset.brush); });

// Road erase range
document.querySelectorAll('[data-erasew]').forEach(b => b.onclick = () => { eraseMode = b.dataset.erasew; markChips('erasew', eraseMode); });

// Road width
document.querySelectorAll('[data-roadw]').forEach(b => b.onclick = () => { roadW = ['rail', 'rail2'].includes(b.dataset.roadw) ? b.dataset.roadw : Number(b.dataset.roadw); markChips('roadw', b.dataset.roadw); if (roadStart) engine.showRoadPreview(roadStart, roadStart, roadW); });

// Part to place: chosen in the pack picker (parts-ui.js)

// Person designer
function showLookbar() { $('lookbar').hidden = !(tool === 'place' && LOOK_PARTS.has(current)); }
function fillLookbar() {
  document.querySelectorAll('[data-look]').forEach(sel => {
    const key = sel.dataset.look, names = t('opt.' + key);
    sel.innerHTML = '';
    for (let v = 0; v <= LOOK_MAX[key]; v++) {
      const o = document.createElement('option');
      o.value = String(v); o.textContent = Array.isArray(names) && names[v] ? names[v] : String(v + 1);
      sel.appendChild(o);
    }
    sel.value = String(look[key]);
  });
  const saved = readLooks(), list = $('look-saved');
  list.innerHTML = '';
  const none = document.createElement('option');
  none.value = ''; none.textContent = t(saved.length ? 'look.pick' : 'look.noneSaved');
  list.appendChild(none);
  saved.forEach((l, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = t('look.name', i + 1); list.appendChild(o); });
  $('look-forget').disabled = !saved.some(l => JSON.stringify(cleanLook(l)) === JSON.stringify(look));
}
document.querySelectorAll('[data-look]').forEach(sel => sel.onchange = () => { look[sel.dataset.look] = Number(sel.value); fillLookbar(); });
$('look-random').onclick = () => { look = randomLook(); fillLookbar(); };
$('look-saved').onchange = e => {
  const l = readLooks()[Number(e.target.value)];
  if (e.target.value !== '' && l) { look = cleanLook(l); fillLookbar(); }
};
$('look-save').onclick = () => {
  const saved = readLooks().filter(l => JSON.stringify(cleanLook(l)) !== JSON.stringify(look));
  saved.unshift({ ...look });
  try { localStorage.setItem(LOOKS_KEY, JSON.stringify(saved.slice(0, 12))); toast(t('toast.lookSaved')); }
  catch { toast(t('toast.lookNotSaved')); }
  fillLookbar();
};
$('look-forget').onclick = () => {
  const saved = readLooks().filter(l => JSON.stringify(cleanLook(l)) !== JSON.stringify(look));
  try { localStorage.setItem(LOOKS_KEY, JSON.stringify(saved)); } catch { /* keep going */ }
  fillLookbar();
};
// Edit tool (0.17): tap something placed, then change its settings, turn it or remove it.
// Every change goes through engine.edit, so it is saved with the scene and kept in the edit log.
// Copy and paste (0.21): clip holds what was copied (part, settings and turn) and stays after Done,
// so Ctrl+V can paste it later; while pasting, every tap on the ground places one more copy.
let editing = null, moving = false, pasting = false, clip = null;
const ON_OFF = new Set(['chimney', 'cap', 'transformer', 'lamp']);
function stopEditing() { editing = null; setMoving(false); setPasting(false); engine.select(null); showEdit(); }
function setMoving(on) {
  touchWait = null;
  moving = !!on;
  if (moving && pasting) setPasting(false);
  if (!moving && !pasting) engine.hidePreview();
  $('edit-move').setAttribute('aria-pressed', String(moving));
  $('edit-move').textContent = t(moving ? 'edit.moveStop' : 'edit.move');
  $('edit-movehint').hidden = !moving;
}
function setPasting(on) {
  touchWait = null;
  pasting = !!(on && clip);
  if (pasting && moving) setMoving(false);
  if (!pasting && !moving) engine.hidePreview();
  $('edit-copy').setAttribute('aria-pressed', String(pasting));
  $('edit-copy').textContent = t(pasting ? 'edit.pasteStop' : 'edit.copy');
  $('edit-pastehint').hidden = !pasting;
  if (pasting) $('edit-pastehint').textContent = t('edit.pasteHint', partName(clip.part));
  $('edit-empty').hidden = pasting || !$('edit-card').hidden;
}
function copyNow() {
  const c = editing && engine.copyOf(editing);
  if (!c) return false;
  clip = c;
  return true;
}
function editChoices(ref, key, s) {
  const n = Math.round(s.max) - Math.round(s.min) + 1;
  if (LOOK_PARTS.has(ref)) { const names = t('opt.' + key); if (Array.isArray(names) && names.length === n) return names; }
  if (ON_OFF.has(key) && s.min === 0 && s.max === 1) return [t('edit.off'), t('edit.on')];
  // settings from 0 count from 1 for people (color 1, 2, 3); settings like floors show their own number
  const from = Math.round(s.min) === 0 ? 1 : Math.round(s.min);
  return Array.from({ length: n }, (_, i) => String(from + i));
}
function editLabel(key) { const v = t('param.' + key); return v === 'param.' + key ? key : v; }
function showEdit() {
  const d = editing ? engine.describe(editing) : null;
  if (editing && !d) { editing = null; engine.select(null); }
  if (!d && moving) setMoving(false);
  $('edit-empty').hidden = !!d || pasting;
  $('edit-card').hidden = !d;
  if (!d) return;
  $('edit-name').textContent = partName(d.part);
  $('edit-size').textContent = d.kind === 'part' ? t('edit.size', d.footprint[0], d.footprint[1]) : t('edit.vehicle');
  const box = $('edit-fields');
  box.innerHTML = '';
  const keys = Object.keys(d.settings).filter(k => d.settings[k] && d.settings[k].type === 'number');
  $('edit-none').hidden = keys.length > 0;
  for (const key of keys) {
    const s = d.settings[key], v = d.params[key];
    const field = document.createElement('div');
    field.className = 'efield';
    const whole = key !== 'height' && Number.isInteger(s.min) && Number.isInteger(s.max) && s.max - s.min <= 8;
    if (whole) {
      const lab = document.createElement('label');
      lab.textContent = editLabel(key);
      const chips = document.createElement('div');
      chips.className = 'chips small';
      chips.setAttribute('role', 'radiogroup');
      chips.setAttribute('aria-label', editLabel(key));
      editChoices(d.part, key, s).forEach((text, i) => {
        const val = Math.round(s.min) + i, on = Math.round(v) === val;
        const b = document.createElement('button');
        b.className = 'chip' + (on ? ' on' : '');
        b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on));
        b.textContent = text;
        b.onclick = () => applyEdit({ params: { [key]: val } });
        chips.appendChild(b);
      });
      field.append(lab, chips);
    } else {
      const line = document.createElement('div');
      line.className = 'tline';
      const lab = document.createElement('label');
      lab.textContent = editLabel(key);
      const range = document.createElement('input');
      range.type = 'range'; range.min = String(s.min); range.max = String(s.max);
      range.step = String(Math.max(0.01, Math.round((s.max - s.min) / 20 * 100) / 100));
      range.value = String(v);
      range.setAttribute('aria-label', editLabel(key));
      const out = document.createElement('span');
      out.className = 'muted';
      out.textContent = String(Math.round(v * 10) / 10);
      range.addEventListener('input', () => { out.textContent = String(Math.round(Number(range.value) * 10) / 10); });
      range.addEventListener('change', () => applyEdit({ params: { [key]: Number(range.value) } }));
      line.append(lab, range, out);
      field.append(line);
    }
    box.appendChild(field);
  }
  showPaint(d);
  const turn = d.kind === 'part' && d.footprint;
  $('edit-turn').hidden = !turn;
  setMoving(turn && moving);
  if (turn) $('edit-rot-v').textContent = `${d.rotate}°`;
}
// Painting (0.30): one swatch per color of the part (its biggest surfaces first). Picking a new color for a
// swatch changes that color everywhere on this part; the part's own settings stay as they are.
function showPaint(d) {
  const slots = d.broken ? [] : engine.paintSlots(editing);
  const wrap = $('edit-paint'), box = $('edit-swatches');
  wrap.hidden = !slots.length;
  box.innerHTML = '';
  const now = d.colors || {};
  $('edit-paint-reset').hidden = !d.colors;
  slots.forEach((from, i) => {
    const lab = document.createElement('label');
    lab.className = 'swatch' + (now[from] ? ' on' : '');
    lab.style.background = now[from] || from;
    lab.title = t('edit.paintPick', i + 1);
    const input = document.createElement('input');
    input.type = 'color';
    input.value = now[from] || from;
    input.setAttribute('aria-label', t('edit.paintPick', i + 1));
    input.addEventListener('input', () => { lab.style.background = input.value; });
    input.addEventListener('change', () => {
      const next = { ...now };
      if (input.value.toLowerCase() === from) delete next[from]; else next[from] = input.value.toLowerCase();
      applyEdit({ params: { colors: Object.keys(next).length ? next : null } }, t('toast.painted'));
    });
    lab.appendChild(input);
    box.appendChild(lab);
  });
}
$('edit-paint-reset').onclick = () => applyEdit({ params: { colors: null } }, t('toast.paintReset'));
async function applyEdit(change, note) {
  if (!editing) return;
  const res = await engine.edit(editing, change);
  if (!res.ok) toast(i18n.reason(res));
  else if (note) toast(note);
  showEdit();
}
$('edit-rot').onclick = () => {
  const d = editing && engine.describe(editing);
  if (!d || d.kind !== 'part') return;
  const to = (d.rotate + 90) % 360;
  applyEdit({ rotate: to }, t('toast.turned', to));
};
$('edit-del').onclick = () => {
  if (!editing) return;
  if (engine.remove(editing)) toast(t('toast.removed'));
  stopEditing();
};
$('edit-done').onclick = () => stopEditing();
$('edit-copy').onclick = () => {
  if (pasting) { setPasting(false); return; }
  if (!copyNow()) return;
  lastClip = 'one';
  setPasting(true);
  toast(t('toast.partCopied', partName(clip.part)));
};
$('edit-move').onclick = () => {
  const d = editing && engine.describe(editing);
  if (!d || d.kind !== 'part') return;
  setMoving(!moving);
  if (moving) toast(t('edit.moveHint'));
};

$('rotate').onclick = () => { clearTouchWait(); rotate = (rotate + 90) % 360; $('rot').textContent = `${rotate}°`; };

// Tap versus drag: moving more than 6px turns the camera instead
const canvas = $('view');
let down = null;
// Fingers and buttons down on the scene now (0.80): a second finger means the view is being turned or zoomed
const pressed = new Set();
// On a phone the panel can cover most of the scene (0.81): touching the scene folds it down to the tools
const phone = matchMedia('(max-width: 640px)');
canvas.addEventListener('pointerdown', e => {
  pressed.add(e.pointerId);
  down = { x: e.clientX, y: e.clientY };
  // while placing (0.83) it goes all the way down, so the spot being placed on is not hidden; Open brings it back
  if (e.pointerType !== 'mouse' && phone.matches) {
    if (placingNow()) { if (!$('panel').classList.contains('down')) lower(true); }
    else if (!$('panel').classList.contains('folded')) fold(true);
  }
  if (pressed.size > 1) { endStroke(true); endBox(true); return; }
  if (!engine.dragTool || (e.pointerType === 'mouse' && e.button !== 0)) return;
  if (tool === 'edit') { boxing = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, add: e.shiftKey }; return; }
  stroke = { id: e.pointerId, x: e.clientX, y: e.clientY, started: false, last: null, lastDone: null, queue: [], done: 0, blocked: 0, err: null, what: null, ending: false };
  // A mouse paints at once; a finger waits until it moves or lifts, so a pinch with two fingers paints nothing
  if (e.pointerType === 'mouse') startStroke();
});
canvas.addEventListener('pointermove', e => {
  if (stroke && e.pointerId === stroke.id && !stroke.ending) {
    if (!stroke.started) {
      if (pressed.size > 1 || Math.hypot(e.clientX - stroke.x, e.clientY - stroke.y) <= 6) return;
      startStroke();
    }
    paintAt(e.clientX, e.clientY);
  }
  if (boxing && e.pointerId === boxing.id) { boxing.x1 = e.clientX; boxing.y1 = e.clientY; drawBox(); }
});
const letGo = e => {
  pressed.delete(e.pointerId);
  if (stroke && e.pointerId === stroke.id) {
    if (e.type === 'pointerup' && !stroke.started) startStroke();
    endStroke(e.type !== 'pointerup');
  }
  if (boxing && e.pointerId === boxing.id) endBox(e.type !== 'pointerup', e);
};
canvas.addEventListener('pointerup', letGo);
canvas.addEventListener('pointercancel', letGo);

// Placing by touch (0.81): a finger has no hover, so the first tap only shows where it would go
// (green fits, red does not) and a second tap on the same cell does it. A mouse places at once, as before.
function touchFirst(e, kind, g, show) {
  if (e.pointerType === 'mouse') return false;
  if (touchWait && touchWait.kind === kind && sameCell(touchWait.g, g)) { touchWait = null; return false; }
  hideTouchPreview();
  touchWait = { kind, g };
  show();
  return true;
}
function hideTouchPreview() {
  engine.hidePreview(); engine.hideSetPreview(); engine.hideManyPreview();
  if (rowStart) engine.showRowPreview(current, rowStart, rowStart, rotate, rowGap);
  if (roadStart) engine.showRoadPreview(roadStart, roadStart, roadW);
}
function clearTouchWait() { if (!touchWait) return; touchWait = null; hideTouchPreview(); }

// Painting by dragging (0.80): water, hills and erasing keep going while the button or finger is held down.
// The whole drag is one undo step. Cells the pointer skipped over on a fast drag are painted too.
const DRAG_TOOLS = new Set(['water', 'hill', 'erase']);
const HILL_GAP = 2, STROKE_MAX = 400;
let stroke = null, boxing = null;
function dragWanted() { return DRAG_TOOLS.has(tool) || (tool === 'edit' && manyMode && !manyAct); }
function syncDrag() { engine.setDragTool(dragWanted()); }
function startStroke() {
  if (!stroke || stroke.started) return;
  stroke.started = true;
  stroke.grouped = engine.beginStroke();
  if (tool === 'erase') engine.hideErasePreview();
  paintAt(stroke.x, stroke.y);
}
function paintAt(x, y) {
  const st = stroke;
  if (!st || !st.started) return;
  if (tool === 'erase') {
    // what is under the pointer goes: a part, a vehicle, then a road or rail cell; each cell once
    const g = engine.pick(x, y);
    const key = g ? `${Math.floor(g.gx)},${Math.floor(g.gz)}` : `${Math.round(x)},${Math.round(y)}`;
    if (st.last === key) return;
    st.last = key;
    const what = engine.removeAt(x, y, eraseMode);
    if (what) { st.done++; st.what = st.what && st.what !== what ? 'many' : what; }
    return;
  }
  const g = engine.pick(x, y);
  if (!g) return;
  const cell = { x: Math.floor(g.gx), z: Math.floor(g.gz) };
  if (st.last && st.last.x === cell.x && st.last.z === cell.z) return;
  const path = st.last ? cellsBetween({ gx: st.last.x + 0.5, gz: st.last.z + 0.5 }, g) : [cell];
  st.last = cell;
  for (const c of path) if (st.queue.length < STROKE_MAX) st.queue.push(c);
  pump();
}
// One land change a frame, so a long drag on a big ground does not freeze the page
function pump() {
  const st = stroke;
  if (!st || st.pumping) return;
  st.pumping = true;
  const next = () => {
    if (stroke !== st) return;
    const c = st.queue.shift();
    if (!c) { st.pumping = false; if (st.ending) finishStroke(st); return; }
    const g = { gx: c.x + 0.5, gz: c.z + 0.5 };
    if (tool === 'hill') {
      if (!st.lastDone || Math.hypot(c.x - st.lastDone.x, c.z - st.lastDone.z) >= HILL_GAP) {
        const res = engine.shapeHill(g, hillDir);
        if (res.ok) { st.done++; st.lastDone = c; } else if (!st.err) st.err = res;
      }
    } else if (tool === 'water') {
      const res = engine.paintWater(g, waterMode === 'add', brush);
      if (res.ok) { st.done++; st.blocked += res.blocked || 0; } else if (!st.err) st.err = res;
    }
    requestAnimationFrame(next);
  };
  next();
}
function endStroke(cancel) {
  const st = stroke;
  if (!st) return;
  if (!st.started) { stroke = null; return; }
  st.ending = true;
  if (cancel) st.queue.length = 0;
  if (!st.pumping) finishStroke(st);
}
function finishStroke(st) {
  if (stroke === st) stroke = null;
  if (st.grouped) engine.endStroke();
  if (tool === 'erase') {
    if (!st.done) toast(t('toast.nothing'));
    else if (st.done > 1) toast(t('drag.erased', st.done));
    else if (st.what === 'road') toast(t(eraseMode === 'cell' ? 'toast.roadCell' : 'toast.roadSegment'));
    else if (st.what === 'rail') toast(t(eraseMode === 'cell' ? 'toast.railCell' : 'toast.railSegment'));
    else toast(t('drag.erased', 1));
    return;
  }
  if (st.err && !st.done) toast(i18n.reason(st.err));
  else if (st.blocked) toast(t('toast.waterSkipped', st.blocked));
  else if (st.err) toast(i18n.reason(st.err));
}

// Picking several parts (0.80): a box dragged on the screen, or taps that add and take out one part at a time
function drawBox() {
  const b = $('boxsel'), r = $('stage').getBoundingClientRect();
  const l = Math.min(boxing.x0, boxing.x1), tp = Math.min(boxing.y0, boxing.y1);
  b.style.left = `${l - r.left}px`; b.style.top = `${tp - r.top}px`;
  b.style.width = `${Math.abs(boxing.x1 - boxing.x0)}px`; b.style.height = `${Math.abs(boxing.y1 - boxing.y0)}px`;
  b.hidden = Math.hypot(boxing.x1 - boxing.x0, boxing.y1 - boxing.y0) <= 6;
}
function endBox(cancel, e) {
  const bx = boxing;
  boxing = null;
  $('boxsel').hidden = true;
  if (!bx || cancel) return;
  const have = engine.manySelected;
  if (Math.hypot(bx.x1 - bx.x0, bx.y1 - bx.y0) <= 6) {
    const hit = engine.thingAt(bx.x0, bx.y0);
    if (!hit || hit.kind !== 'part') { if (!bx.add) engine.selectMany([]); }
    else engine.selectMany(have.includes(hit.id) ? have.filter(id => id !== hit.id) : [...have, hit.id]);
  } else {
    const ids = engine.thingsInBox(bx.x0, bx.y0, bx.x1, bx.y1);
    engine.selectMany(bx.add ? [...have, ...ids] : ids);
  }
  showMany();
}
let manyMode = false, manyAct = null, manyClip = null, lastClip = 'one';
function setMany(on) {
  touchWait = null;
  manyMode = !!on;
  manyAct = null;
  if (manyMode) { stopEditing(); } else engine.selectMany([]);
  engine.hideManyPreview();
  showMany();
  syncDrag();
}
function setManyAct(act) {
  touchWait = null;
  manyAct = act || null;
  engine.hideManyPreview();
  showMany();
  syncDrag();
}
function showMany() {
  const n = manyMode ? engine.manySelected.length : 0;
  $('edit-many').setAttribute('aria-pressed', String(manyMode));
  $('edit-many').textContent = t(manyMode ? 'many.stop' : 'many.start');
  $('many-info').textContent = manyMode ? t('many.count', n) : '';
  $('many-card').hidden = !manyMode;
  $('many-move').disabled = !n && manyAct !== 'move';
  $('many-del').disabled = !n || !!manyAct;
  $('many-copy').disabled = !n && manyAct !== 'paste';
  $('many-move').setAttribute('aria-pressed', String(manyAct === 'move'));
  $('many-move').textContent = t(manyAct === 'move' ? 'many.moveStop' : 'many.move');
  $('many-copy').setAttribute('aria-pressed', String(manyAct === 'paste'));
  $('many-copy').textContent = t(manyAct === 'paste' ? 'edit.pasteStop' : 'many.copy');
  $('many-hint').textContent = t(manyAct === 'move' ? 'many.moveHint' : manyAct === 'paste' ? 'many.pasteHint' : 'many.hint');
  if (manyMode) { $('edit-empty').hidden = true; $('edit-card').hidden = true; $('edit-pastehint').hidden = true; }
  else if (tool === 'edit') showEdit();
}
async function removeManyNow() {
  const res = await engine.removeMany(engine.manySelected);
  toast(res.ok ? t('many.removed', res.removed) : i18n.reason(res));
  showMany();
}
function copyManyNow() {
  const c = engine.copyMany(engine.manySelected);
  if (!c) return false;
  manyClip = c; lastClip = 'many';
  return true;
}
$('edit-many').onclick = () => setMany(!manyMode);
$('many-done').onclick = () => setMany(false);
$('many-del').onclick = () => removeManyNow();
$('many-move').onclick = () => {
  if (manyAct === 'move') { setManyAct(null); return; }
  if (!engine.manySelected.length) return;
  setManyAct('move');
  toast(t('many.moveHint'));
};
$('many-copy').onclick = () => {
  if (manyAct === 'paste') { setManyAct(null); return; }
  if (!copyManyNow()) return;
  setManyAct('paste');
  toast(t('many.copied', manyClip.items.length));
};

// Asking before the scene is replaced (0.80). A scene the person changed is theirs; an example just opened, a new
// empty ground, or a scene just opened from a file or a saved name has nothing new to lose yet.
const SRC_KEY = 'diorama-engine-src';
const store = (() => {
  try { const s = window.localStorage; s.getItem(SRC_KEY); return s; }
  catch { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; }
})();
let ownScene = store.getItem(SRC_KEY) !== 'example';
function markOwn(own) { ownScene = !!own; try { store.setItem(SRC_KEY, own ? 'own' : 'example'); } catch { /* keep going */ } }
const sceneNow = () => sceneText(engine.serialize({ compact: true }));
function askBox(text, yes, no) {
  return new Promise(done => {
    $('ask-text').textContent = text;
    $('ask-yes').textContent = yes;
    $('ask-no').textContent = no;
    $('askbox').hidden = false;
    $('ask-no').focus();
    const key = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(false); } };
    const finish = v => {
      $('askbox').hidden = true;
      $('ask-yes').onclick = $('ask-no').onclick = null;
      document.removeEventListener('keydown', key, true);
      done(v);
    };
    document.addEventListener('keydown', key, true);
    $('ask-yes').onclick = () => finish(true);
    $('ask-no').onclick = () => finish(false);
  });
}
// Before an example, a new ground, a file, a pasted scene or a saved one takes the place of the scene:
// ask when the scene is the person's own, and keep it as the scene before.
async function mayReplace() {
  if (!ownScene) return true;
  const ok = await askBox(t('ask.replace'), t('ask.yes'), t('ask.no'));
  if (ok) { keepPrevious(store, sceneNow()); showPrev(); }
  return ok;
}
function showPrev() { $('prev-open').disabled = !readPrevious(store); }
$('prev-open').onclick = async () => {
  const text = readPrevious(store);
  if (!text) return;
  let data;
  try { data = JSON.parse(text); } catch (e) { toast(t('toast.openFail', e.message)); return; }
  const now = sceneNow();
  try { await openScene(data); } catch (e) { toast(t('toast.openFail', e.message)); return; }
  keepPrevious(store, now);
  markOwn(true);
  showPrev();
  toast(t('prev.opened'));
};

// Scenes kept under a name in this browser, and scenes in files (0.80)
const slots = createSlots(store);
function showSlots(pick) {
  const box = $('slot'), had = pick || box.value;
  const list = slots.list();
  box.innerHTML = '';
  if (!list.length) {
    const o = document.createElement('option');
    o.value = ''; o.textContent = t('mine.none'); o.disabled = true; o.selected = true;
    box.appendChild(o);
  }
  for (const it of list) {
    const o = document.createElement('option');
    o.value = it.name;
    o.textContent = it.at ? `${it.name} · ${it.at.slice(0, 10)}` : it.name;
    box.appendChild(o);
  }
  if (list.some(it => it.name === had)) box.value = had;
  $('slot-open').disabled = $('slot-del').disabled = !list.length;
}
$('slot').onchange = () => { if ($('slot').value) $('slot-name').value = $('slot').value; };
$('slot-save').onclick = async () => {
  const name = $('slot-name').value.trim();
  if (!name) { toast(t('mine.needName')); $('slot-name').focus(); return; }
  if (slots.get(name) !== null && !(await askBox(t('mine.replaceAsk', name), t('mine.replaceYes'), t('ask.cancel')))) return;
  const res = slots.save(name, sceneNow());
  if (!res.ok) { toast(i18n.reason(res)); return; }
  showSlots(res.name);
  toast(t('mine.saved', res.name));
};
$('slot-open').onclick = async () => {
  const name = $('slot').value;
  const text = name && slots.get(name);
  if (!text) return;
  let data;
  try { data = JSON.parse(text); } catch (e) { toast(t('toast.openFail', e.message)); return; }
  if (!(await mayReplace())) return;
  try { await openScene(data); } catch (e) { toast(t('toast.openFail', e.message)); return; }
  markOwn(false);
  $('slot-name').value = name;
  toast(t('mine.opened', name));
};
$('slot-del').onclick = async () => {
  const name = $('slot').value;
  if (!name) return;
  if (!(await askBox(t('mine.deleteAsk', name), t('mine.deleteYes'), t('ask.cancel')))) return;
  const res = slots.remove(name);
  showSlots();
  toast(res.ok ? t('mine.deleted', name) : i18n.reason(res));
};
$('file-save').onclick = () => {
  const filename = sceneFileName($('slot-name').value.trim() || (ownScene ? 'my-diorama' : $('example').value));
  const blob = new Blob([sceneNow()], { type: 'application/json' });
  if (saver) {
    saver.save({ filename, data: blob }).then(() => toast(t('file.saved', filename)), e => {
      if (e && e.code === 'declined') return;
      toast(t(e && e.code === 'rate_limited' ? 'video.saveBusy' : 'video.saveFail'));
    });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(t('file.saved', filename));
};
$('file-open').onclick = () => $('file-pick').click();
const FILE_MAX = 32 * 1048576;
$('file-pick').onchange = async () => {
  const f = $('file-pick').files && $('file-pick').files[0];
  $('file-pick').value = '';
  if (!f) return;
  if (f.size > FILE_MAX) { toast(t('file.tooBig')); return; }
  let text;
  try { text = await f.text(); } catch (e) { toast(t('toast.openFail', e.message)); return; }
  try { JSON.parse(text); } catch (e) { toast(t('toast.openFail', e.message)); return; }
  if (!(await mayReplace())) return;
  if (await openJsonText(text)) { markOwn(false); toast(t('file.opened', f.name)); }
};
canvas.addEventListener('pointermove', e => {
  if (tool === 'place' && e.pointerType === 'mouse' && !down) {
    if (setName(current)) engine.showSetPreview(setName(current), engine.pick(e.clientX, e.clientY), rotate);
    else if (placeMode === 'row' && rowStart) engine.showRowPreview(current, rowStart, engine.pick(e.clientX, e.clientY), rotate, rowGap);
    else engine.showPreview(current, engine.pick(e.clientX, e.clientY), rotate);
  }
  if (tool === 'road' && roadStart && e.pointerType === 'mouse' && !down) engine.showRoadPreview(roadStart, engine.pick(e.clientX, e.clientY), roadW);
  if (tool === 'erase' && e.pointerType === 'mouse' && !down) engine.showErasePreview(e.clientX, e.clientY, eraseMode);
  if (tool === 'edit' && manyMode && manyAct && e.pointerType === 'mouse' && !down) {
    engine.showManyPreview(manyAct === 'paste' ? manyClip : engine.manySelected, engine.pick(e.clientX, e.clientY));
  }
  if (tool === 'edit' && pasting && clip && e.pointerType === 'mouse' && !down) {
    engine.showPreview(clip.part, engine.pick(e.clientX, e.clientY), clip.kind === 'part' ? clip.rotate : 0);
  }
  if (tool === 'edit' && moving && editing && e.pointerType === 'mouse' && !down) {
    const d = engine.describe(editing);
    if (d) engine.showPreview(d.part, engine.pick(e.clientX, e.clientY), d.rotate, d.id);
  }
});
canvas.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; engine.hidePreview(); engine.hideSetPreview(); engine.hideManyPreview(); if (rowStart) engine.showRowPreview(current, rowStart, rowStart, rotate, rowGap); engine.hideErasePreview(); if (roadStart) engine.showRoadPreview(roadStart, roadStart, roadW); });
canvas.addEventListener('pointerup', async e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 6) return;
  // The Look tool: a tap on a person shows who they are (0.87)
  if (tool === 'look') {
    const id = engine.personAt(e.clientX, e.clientY);
    if (id) showPerson(id); else if (personId && !followId) hidePerson();
    return;
  }
  // a drag tool's taps are strokes (0.80), and the right button only turns the view
  if (dragWanted() || (engine.dragTool && e.button === 2)) return;
  if (tool === 'place' && setName(current)) {
    // A set (0.33): placed whole, on empty land, as one undo step; a row of sets is not a thing
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    if (touchFirst(e, 'set', g, () => engine.showSetPreview(setName(current), g, rotate))) return;
    const res = await engine.placeSet(setName(current), g, rotate);
    toast(res.ok ? t('toast.set', partName(current), res.placed + res.roads) : i18n.reason(res));
    if (e.pointerType === 'mouse') engine.showSetPreview(setName(current), g, rotate); else engine.hideSetPreview();
  } else if (tool === 'place' && placeMode === 'row') {
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    if (!rowStart) {
      const plan = await engine.rowPlan(current, g, g, rotate, rowGap);
      if (!plan.ok) { toast(i18n.reason(plan)); return; }
      setRowStart(g);
      engine.showRowPreview(current, g, g, rotate, rowGap);
      return;
    }
    if (touchFirst(e, 'row', g, () => engine.showRowPreview(current, rowStart, g, rotate, rowGap))) return;
    const from = rowStart;
    setRowStart(null);
    const res = await engine.placeRow(current, from, g, await parts.params(current), rotate, { gap: rowGap });
    if (res.ok) parts.used(current);
    toast(res.ok ? t('toast.row', res.placed, res.skipped) : i18n.reason(res));
    if (e.pointerType === 'mouse') engine.showPreview(current, g, rotate);
  } else if (tool === 'place') {
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    if (touchFirst(e, 'place', g, () => engine.showPreview(current, g, rotate))) return;
    const params = await parts.params(current);
    let res = await engine.place(current, g, params, rotate);
    // A shore part (0.26) that does not face the water here: try the other three turns and keep the one that fits
    if (!res.ok && res.code === 'needShore') {
      for (let k = 1; k < 4 && !res.ok; k++) {
        const r = (rotate + 90 * k) % 360;
        const tryRes = await engine.place(current, g, params, r);
        if (tryRes.ok) { rotate = r; $('rot').textContent = `${rotate}°`; res = tryRes; toast(t('toast.turnedToWater')); }
      }
    }
    if (res.ok) parts.used(current);
    if (!res.ok) toast(i18n.reason(res));
    else if (res.broken) toast(t('toast.broken'));
    else { const note = await parts.moverNote(current); if (note) toast(note); }
    if (e.pointerType === 'mouse') engine.showPreview(current, g, rotate); else engine.hidePreview();
  } else if (tool === 'edit' && manyMode && manyAct) {
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    if (touchFirst(e, 'many-' + manyAct, g, () => engine.showManyPreview(manyAct === 'paste' ? manyClip : engine.manySelected, g))) return;
    if (manyAct === 'move') {
      const res = await engine.moveMany(engine.manySelected, g);
      if (!res.ok) { toast(i18n.reason(res)); return; }
      setManyAct(null);
      toast(t('many.moved', res.moved));
    } else {
      const res = await engine.pasteMany(manyClip, g);
      toast(res.ok ? t('many.pasted', res.placed, res.skipped) : i18n.reason(res));
      if (e.pointerType === 'mouse') engine.showManyPreview(manyClip, g); else engine.hideManyPreview();
    }
  } else if (tool === 'edit' && manyMode) {
    return;
  } else if (tool === 'edit' && pasting && clip) {
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    if (touchFirst(e, 'paste', g, () => engine.showPreview(clip.part, g, clip.kind === 'part' ? clip.rotate : 0))) return;
    const res = await engine.paste(clip, g);
    if (!res.ok) toast(i18n.reason(res));
    else if (res.broken) toast(t('toast.broken'));
    else toast(t('toast.pasted'));
    if (e.pointerType === 'mouse') engine.showPreview(clip.part, g, clip.kind === 'part' ? clip.rotate : 0); else engine.hidePreview();
  } else if (tool === 'edit' && moving && editing) {
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    const d = engine.describe(editing);
    if (d && touchFirst(e, 'move', g, () => engine.showPreview(d.part, g, d.rotate, d.id))) return;
    const res = await engine.edit(editing, { to: g });
    if (!res.ok) { toast(i18n.reason(res)); return; }
    setMoving(false);
    toast(t('toast.moved'));
    showEdit();
  } else if (tool === 'edit') {
    const hit = engine.thingAt(e.clientX, e.clientY);
    editing = hit;
    engine.select(hit);
    showEdit();
  } else if (tool === 'erase') {
    const what = engine.removeAt(e.clientX, e.clientY, eraseMode);
    if (!what) toast(t('toast.nothing'));
    else if (what === 'road') toast(t(eraseMode === 'cell' ? 'toast.roadCell' : 'toast.roadSegment'));
    else if (what === 'rail') toast(t(eraseMode === 'cell' ? 'toast.railCell' : 'toast.railSegment'));
    if (e.pointerType === 'mouse') engine.showErasePreview(e.clientX, e.clientY, eraseMode); else engine.hideErasePreview();
  } else if (tool === 'road') {
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    if (!roadStart) {
      roadStart = g;
      engine.showRoadPreview(g, g, roadW);
      setRoadStep(t('road.end'));
      $('road-stop').hidden = false;
    } else if (sameCell(roadStart, g)) {
      // the same point again ends the line of roads (0.80)
      stopRoad();
      toast(t('road.stopped'));
    } else {
      if (touchFirst(e, 'road', g, () => engine.showRoadPreview(roadStart, g, roadW))) return;
      const rail = roadW === 'rail', rail2 = roadW === 'rail2';
      const res = rail2 ? engine.addDoubleRail(roadStart, g) : rail ? engine.addRail(roadStart, g) : engine.addRoad(roadStart, g, roadW);
      // 0.80: the end of a road is where the next one starts, until the same point is tapped again or Esc
      if (res.ok) { roadStart = g; engine.showRoadPreview(g, g, roadW); setRoadStep(t('road.next')); }
      toast(res.ok ? t(rail2 ? 'toast.rail2Made' : rail ? 'toast.railMade' : 'toast.roadMade') : i18n.reason(res));
    }
  } else if (tool === 'hill') {
    const res = engine.shapeHill(engine.pick(e.clientX, e.clientY), hillDir);
    if (!res.ok) toast(i18n.reason(res));
  } else if (tool === 'terrain') {
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    if (mtnMode === 'add') {
      const res = engine.addMountain(g, { peaks: Number($('t-peaks').value), height: Number($('t-height').value), spread: Number($('t-spread').value) });
      landToast(res, 'toast.mountainAdded', res.mountains);
    } else landToast(engine.removeMountainAt(g), 'toast.mountainRemoved');
  } else if (tool === 'water') {
    const g = engine.pick(e.clientX, e.clientY);
    if (!g) return;
    const res = engine.paintWater(g, waterMode === 'add', brush);
    if (!res.ok) toast(i18n.reason(res));
    else if (res.blocked) toast(t('toast.waterSkipped', res.blocked));
  }
});

// Ground size
function readSize(el) {
  const n = Math.round(Number(el.value));
  const v = Math.min(LIMITS.maxSize, Math.max(LIMITS.minSize, Number.isFinite(n) ? n : 40));
  el.value = v;
  return v;
}
$('make').onclick = async () => {
  const width = readSize($('w')), depth = readSize($('d'));
  if (!(await mayReplace())) return;
  const cur = engine.serialize();
  await engine.loadScene({ ...cur, ground: { width, depth }, parts: [], movers: [] });
  stopEditing();
  markOwn(false);
  toast(t('toast.made', width, depth));
};

$('grid').onchange = e => engine.setGridVisible(e.target.checked);
$('light').checked = engine.light;
$('light').onchange = e => {
  engine.setLight(e.target.checked);
  try { localStorage.setItem(LIGHT_KEY, e.target.checked ? 'on' : 'off'); } catch { /* keep going */ }
  toast(t(e.target.checked ? 'toast.lightOn' : 'toast.lightOff'));
};
// When no choice is saved, watch the first seconds after each scene opens: if pictures take over 40 ms
// (under about 25 a second), turn light mode on once and say so. A bigger example can be the one that
// is too much, so every scene that opens is watched until light mode is on or a choice is saved (0.31).
let lightWatch = 0;
function watchSpeed() {
  if (lightChosen() || engine.light) return;
  const mine = ++lightWatch;
  const look = () => {
    if (mine !== lightWatch) return; // a newer scene started its own watch
    if (document.hidden) { setTimeout(look, 5000); return; } // a hidden tab draws nothing worth timing
    const ms = engine.frameMs();
    if (ms > 40 && !engine.light && !lightChosen()) {
      engine.setLight(true);
      $('light').checked = true;
      try { localStorage.setItem(LIGHT_KEY, 'on'); } catch { /* keep going */ }
      toast(t('toast.lightAuto'));
    }
  };
  setTimeout(look, 5000);
}
$('details').onchange = e => engine.setDetails(e.target.checked);

// Speed box (0.89): what drawing costs right now, updated twice a second while the box is on
const PERF_KEY = 'diorama.perf';
let perfTimer = 0;
function showPerf(on) {
  $('perfbox').hidden = !on;
  clearInterval(perfTimer); perfTimer = 0;
  if (!on) return;
  const draw = () => {
    const p = engine.perfStats(), dash = v => v == null ? '–' : v;
    const fps = `<span${p.fps != null && p.fps < 30 ? ' class="slow"' : ''}>${dash(p.fps)}</span>`;
    $('perfbox').innerHTML = [
      `${t('perf.fps')} ${fps}  (${dash(p.frameMs)} ms)`,
      `${t('perf.calls')} ${dash(p.calls)}  ${t('perf.tris')} ${p.triangles == null ? '–' : (p.triangles / 1000).toFixed(0) + 'k'}`,
      `${t('perf.memory')} ${p.heapMB == null ? '–' : p.heapMB + ' MB'}  ${t('perf.geo')} ${dash(p.geometries)}`,
      `${t('perf.parts')} ${p.parts}  ${t('perf.quality')} ${t('perf.q' + p.quality)}`,
    ].join('\n');
  };
  draw(); perfTimer = setInterval(draw, 500);
}
try { $('perf').checked = localStorage.getItem(PERF_KEY) === 'on'; } catch { /* keep going */ }
showPerf($('perf').checked);
$('perf').onchange = e => {
  showPerf(e.target.checked);
  try { localStorage.setItem(PERF_KEY, e.target.checked ? 'on' : 'off'); } catch { /* keep going */ }
};
// When pictures stay slow even at the lowest sharpness, the engine draws smaller shadows, then none (0.89)
engine.bus.on('quality', q => { if (q > 0) toast(t('toast.quality' + q)); });

// Example scenes (scenes/<name>.scene.json)
async function loadExample(name) {
  if (!EXAMPLES.includes(name)) name = 'demo';
  // The example's parts in one file (0.89), when it has one; without it each part file is read as before
  const parts = fetch(`bundles/${name}.parts.json`).then(r => r.ok ? r.json() : null).catch(() => null);
  const res = await fetch(`scenes/${name}.scene.json`);
  const scene = await res.json();
  const bundle = await parts;
  if (bundle) engine.useBundle(bundle);
  $('example').value = name;
  await openScene(scene);
  if (START_VIEWS[name]) engine.setView(START_VIEWS[name]);
}
$('demo').onclick = async () => {
  const name = $('example').value;
  if (!(await mayReplace())) return;
  await loadExample(name);
  markOwn(false);
  toast(t('toast.example', t('example.' + name)));
};

async function openScene(scene) {
  const r = await engine.loadScene(scene);
  $('notices').innerHTML = '';
  $('w').value = engine.ground.width;
  $('d').value = engine.ground.depth;
  showPower(engine.weather.intensity);
  showTerrain();
  stopEditing();
  stopFollow(); hidePerson(); showFestival();
  if (r.skipped) toast(t('toast.skipped', r.skipped));
  parts.checkTrust();
  renderReports();
  showPartWarn();
  watchSpeed();
}
// When parts fail their checks, say which and why on the screen, not only as gray boxes (0.25)
async function showPartWarn() {
  const reps = (await engine.reports()).filter(r => r && !r.ok);
  const sc = engine.serialize();
  const used = new Set([...sc.parts, ...sc.movers].map(x => x.part));
  const bad = reps.filter(r => used.has(r.ref));
  if (!bad.length) { $('partwarn').hidden = true; return; }
  const first = bad[0].checks.find(c => !c.ok);
  $('partwarn-text').textContent = t('warn.broken', bad.length, bad.slice(0, 3).map(r => partName(r.ref)).join(', '), first ? `${i18n.checkLabel(first)}: ${first.detail}` : '');
  $('partwarn').hidden = false;
}
$('partwarn-close').onclick = () => { $('partwarn').hidden = true; };

// Scene file
$('copy').onclick = async () => {
  const text = sceneText(engine.serialize({ compact: true }));
  $('json').value = text;
  try { await navigator.clipboard.writeText(text); toast(t('toast.copied')); }
  catch { $('json').select(); toast(t('toast.copyManual')); }
};
$('copyReplay').onclick = async () => {
  const text = JSON.stringify(engine.replayLog());
  $('json').value = text;
  try { await navigator.clipboard.writeText(text); toast(t('toast.replayCopied', engine.replayLog().events.length)); }
  catch { $('json').select(); toast(t('toast.copyManual')); }
};
// The same box opens a scene or a replay; a replay rebuilds the world edit by edit
// Opens a scene or a replay from its text; true when it opened (0.80: also from a file)
async function openJsonText(text, quiet) {
  let data;
  try { data = JSON.parse(text); } catch (e) { toast(t('toast.openFail', e.message)); return false; }
  try {
    if (isReplay(data)) {
      const r = await engine.replay(data);
      if (!r.ok) { toast(t('toast.replayFail')); return false; }
      $('w').value = engine.ground.width;
      $('d').value = engine.ground.depth;
      showPower(engine.weather.intensity);
      showTerrain();
      renderReports();
      if (!quiet) toast(t('toast.replayed', r.applied, r.failed + r.ignored));
    } else { await openScene(data); if (!quiet) toast(t('toast.opened')); }
  } catch (e) { toast(t('toast.openFail', e.message)); return false; }
  return true;
}
$('open').onclick = async () => {
  try { JSON.parse($('json').value); } catch (e) { toast(t('toast.openFail', e.message)); return; }
  if (!(await mayReplace())) return;
  if (await openJsonText($('json').value)) markOwn(false);
};


// Video and sharing
function videoWorld() {
  const movers = [
    ...engine.moversState().map(m => ({ id: m.id, travel: m.travel, part: m.part })),
    ...engine.peopleState().map(p => ({ id: p.id, travel: 'foot', part: p.part || 'person-basic@2' })),
  ];
  return { w: engine.ground.width, d: engine.ground.depth, movers, ids: movers.map(m => m.id), hasReplay: engine.replayLog().events.length > 0 };
}
function fillScript() {
  const name = $('v-preset').value;
  if (name !== 'custom') { const w = videoWorld(); $('v-script').value = JSON.stringify(presetScript(name, w), null, 2); }
  checkVideo();
}
// Reads the script box; shows what will be recorded or what to fix. Gives back the checked script or null.
function checkVideo() {
  const out = $('v-check');
  let raw;
  try { raw = JSON.parse($('v-script').value); } catch (e) { out.textContent = t('video.notJson', e.message); out.classList.add('bad'); return null; }
  const w = videoWorld();
  const r = checkScript(raw, { w: w.w, d: w.d, movers: w.ids, hasReplay: w.hasReplay });
  if (!r.ok) {
    out.textContent = r.problems.some(p => p.code === 'noReplay') ? t('video.noEdits') : t('video.bad', r.problems.slice(0, 3).map(p => `${p.path}: ${p.reason}`).join('; '));
    out.classList.add('bad');
    return null;
  }
  out.classList.remove('bad');
  const gif = $('v-format').value === 'gif';
  let text;
  if (gif) { const g = gifPlan(r.script); text = t('video.okGif', r.script.duration, g.width, g.height, g.fps); }
  else text = t('video.ok', r.script.duration, r.script.size, frameCount(r.script));
  if (r.warnings.length) text += ' · ' + t('video.warn', r.warnings[0].reason);
  if (!gif && !canEncode() && canRecord()) text += ' · ' + t('video.realtime');
  out.textContent = text;
  return r.script;
}
$('v-preset').onchange = fillScript;
$('v-format').onchange = checkVideo;
$('v-script').oninput = () => { $('v-preset').value = 'custom'; checkVideo(); };
$('videobox').addEventListener('toggle', () => { if ($('videobox').open && !$('v-script').value) fillScript(); });

// Adds the screen's camera as a fixed shot a few seconds after the last one
$('v-here').onclick = () => {
  let raw;
  try { raw = JSON.parse($('v-script').value || '{}'); } catch { raw = presetScript('tour', videoWorld()); }
  const v = engine.view();
  if (!v) return;
  raw.shots = Array.isArray(raw.shots) ? raw.shots : [];
  const last = raw.shots.reduce((m, sh) => Math.max(m, Number(sh && sh.at) || 0), 0);
  const at = raw.shots.length ? last + 3 : 0;
  raw.shots.push({ at, blend: raw.shots.length ? 1.5 : 0, camera: { type: 'fixed', pos: v.pos, look: v.look, fov: Math.round(v.fov) } });
  raw.duration = Math.max(Number(raw.duration) || 0, at + 3);
  $('v-script').value = JSON.stringify(raw, null, 2);
  $('v-preset').value = 'custom';
  checkVideo();
  toast(t('video.added'));
};

$('v-prompt').onclick = async () => {
  let text = '';
  try { const md = await (await fetch('prompts/video-script.md')).text(); text = md.split('\n---\n').slice(1).join('\n---\n').trim(); } catch { text = ''; }
  const w = videoWorld();
  const scene = { size: [w.w, w.d], movers: w.movers.slice(0, 60).map(m => ({ id: m.id, kind: m.travel, part: m.part })), parts: engine.count, roads: engine.roads.length, rails: engine.rails.length, now: { time: engine.clock.time, weather: engine.weather.type, season: engine.season } };
  text += `\n\n## This scene\n\n\`\`\`json\n${JSON.stringify(scene)}\n\`\`\`\n\n## The video I want\n\n`;
  try { await navigator.clipboard.writeText(text); toast(t('video.promptCopied')); }
  catch { $('v-script').value = text; $('v-script').select(); toast(t('toast.copyManual')); }
};

let videoUrl = null, recording = null;
$('rec-stop').onclick = () => { if (recording) recording.abort(); };
$('v-record').onclick = async () => {
  if (recording) return;
  const script = checkVideo();
  if (!script) { $('videobox').open = true; return; }
  if (!canRecord() && $('v-format').value !== 'gif') { toast(t('video.noRecorder')); return; }
  const saved = engine.replayLog();
  const savedView = engine.view();
  recording = new AbortController();
  $('rec').hidden = false;
  $('rec-text').textContent = t('video.recording');
  $('rec-bar').value = 0;
  $('panel').inert = true;
  let res = null, err = null;
  try {
    res = await recordVideo(engine, script, {
      format: $('v-format').value, replayLog: script.source === 'replay' ? saved : undefined, signal: recording.signal,
      onProgress: (i, n) => { $('rec-bar').value = i / n; $('rec-text').textContent = t('video.progress', i, n); },
    });
  } catch (e) { err = e; console.error(e); }
  $('rec-text').textContent = t('video.restoring');
  $('rec-stop').disabled = true;
  try { await engine.replay(saved); engine.setView(savedView); } catch (e) { console.error(e); }
  $('rec-stop').disabled = false;
  $('rec').hidden = true;
  $('panel').inert = false;
  const stopped = recording.signal.aborted;
  recording = null;
  if (err) { toast(err.code === 'gifTooLong' ? t('video.gifTooLong') : err.code === 'noRecorder' ? t('video.noRecorder') : t('video.fail', err.message)); return; }
  if (!res) return;
  if (videoUrl) URL.revokeObjectURL(videoUrl);
  videoUrl = URL.createObjectURL(res.blob);
  const gif = res.ext === 'gif';
  $('v-gif').hidden = !gif; $('v-video').hidden = gif;
  if (gif) { $('v-gif').src = videoUrl; $('v-video').removeAttribute('src'); }
  else { $('v-video').src = videoUrl; $('v-gif').removeAttribute('src'); }
  const name = (script.title || 'diorama').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'diorama';
  $('v-save').href = videoUrl;
  $('v-save').download = `${name}.${res.ext}`;
  lastVideo = { blob: res.blob, filename: `${name}.${res.ext}` };
  const mb = (res.blob.size / 1048576).toFixed(1);
  $('v-info').textContent = `${res.seconds.toFixed(1)} s · ${mb} MB`;
  $('v-result').hidden = false;
  toast(stopped ? t('video.stopped', res.frames) : t('video.done', res.seconds.toFixed(1), mb));
};

// Inside the claude.ai viewer a plain download link does nothing, so the page asks the viewer to save the file there.
// Anywhere else (a normal web host, a local server) the link downloads as usual.
let lastVideo = null, saver = null;
if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then(d => { saver = d; }, () => {});
$('v-save').addEventListener('click', ev => {
  if (!saver || !lastVideo) return;
  ev.preventDefault();
  saver.save({ filename: lastVideo.filename, data: lastVideo.blob }).catch(e => {
    if (e && e.code === 'declined') return;
    if (e && e.code === 'rate_limited') { toast(t('video.saveBusy')); return; }
    toast(t('video.saveFail'));
  });
});

// Share links: the scene and the camera packed after "#s=" (that part of a link never reaches a server)
$('share').onclick = async () => {
  let url;
  try { url = `${location.origin}${location.pathname}#s=${await packShare(engine.serialize({ compact: true }), engine.view())}`; }
  catch (e) { toast(t('video.fail', e.message)); return; }
  try { await navigator.clipboard.writeText(url); toast(url.length > LONG_LINK ? t('share.long', url.length) : t('share.copied')); }
  catch { $('json').value = url; $('json').closest('details').open = true; $('json').select(); toast(t('toast.copyManual')); }
};
async function openShared() {
  if (!/[#&]s=/.test(location.hash)) return false;
  const r = await unpackShare(location.hash);
  if (!r.ok) { toast(t('share.fail')); return false; }
  await openScene(r.scene);
  if (r.camera) engine.setView(r.camera);
  toast(t('share.opened'));
  return true;
}

// Part check results
async function renderReports() {
  const reps = await engine.reports();
  const broken = engine.brokenList();
  $('report').innerHTML = '';
  for (const r of reps) {
    const box = document.createElement('div');
    box.className = 'rep';
    const h = document.createElement('h4');
    h.textContent = `${r.ref} ${t(r.ok ? 'report.pass' : 'report.fail')}`;
    box.appendChild(h);
    const ul = document.createElement('ul');
    for (const c of r.checks) {
      const li = document.createElement('li');
      const a = document.createElement('span'); a.className = c.ok ? 'ok' : 'no'; a.textContent = c.ok ? '✓' : '✗';
      const b = document.createElement('span'); b.textContent = i18n.checkLabel(c);
      const d = document.createElement('span'); d.textContent = c.detail;
      li.append(a, b, d);
      // how to fix a failed check (0.84)
      const fx = fixFor(c);
      if (fx) { const f = document.createElement('div'); f.className = 'fix'; f.textContent = `${t('report.fix')} ${fx}`; li.appendChild(f); }
      ul.appendChild(li);
    }
    box.appendChild(ul);
    $('report').appendChild(box);
  }
  if (broken.length) {
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = t('report.broken', broken.length) + broken.map(b => `${b.id} (${b.why})`).join(', ');
    $('report').appendChild(p);
  }
}

// Count line and autosave on every change
function updateCount() {
  if (!engine.ground) return null;
  const sc = engine.serialize();
  const list = [...sc.parts, ...sc.movers];
  const used = [...new Set(list.map(x => x.part))];
  const counts = used.map(ref => t('count', partName(ref), list.filter(x => x.part === ref).length, i18n.unit(ref)));
  const broken = engine.brokenList().length;
  const hills = engine.ground.hills.length;
  const roads = sc.ground.roads.length;
  const rails = (sc.ground.rails || []).length;
  $('count').textContent = (counts.join(' · ') || t('count.none'))
    + (roads ? ` · ${t('count.roads', roads)}` : '')
    + (rails ? ` · ${t('count.rails', rails)}` : '')
    + (hills ? ` · ${t('count.hills', hills)}` : '')
    + (sc.ground.terrain && sc.ground.terrain.mountains.length ? ` · ${t('count.mountains', sc.ground.terrain.mountains.length)}` : '')
    + (broken ? ` · ${t('count.broken', broken)}` : '');
  return sc;
}
let repTimer = 0;
engine.onChange(() => {
  const sc = updateCount();
  if (!sc) return;
  if (tool === 'terrain') showTerrain();
  // what was being edited went away (a new scene, or removed some other way)
  if (editing && !engine.selected) { editing = null; showEdit(); }
  $('json').value = sceneText(compactScene(sc));
  try { localStorage.setItem(SAVE_KEY, $('json').value); } catch { /* keep going without saving */ }
  clearTimeout(repTimer);
  repTimer = setTimeout(renderReports, 300);
});

// Undo and redo (0.19): the two arrows in the header, or Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y (Cmd on a Mac).
// They step back and forward through placing, erasing, changing and moving, and (0.20) changes to the land.
function showHistory() {
  $('undo').disabled = !engine.history.canUndo;
  $('redo').disabled = !engine.history.canRedo;
}
async function stepHistory(back) {
  if (back ? !engine.history.canUndo : !engine.history.canRedo) return;
  const res = await (back ? engine.undo() : engine.redo());
  if (res.ok) toast(t(back ? 'toast.undone' : 'toast.redone', t('hist.' + res.op)));
  else if (res.code !== 'nothing') toast(i18n.reason(res));
  if (editing && engine.describe(editing)) showEdit();
}
engine.history.onChange(showHistory);
engine.history.onChange(() => { if (engine.history.canUndo && !ownScene) markOwn(true); });
showHistory();
$('undo').onclick = () => stepHistory(true);
$('redo').onclick = () => stepHistory(false);
const typing = el => !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'
  || (el.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(el.type)));
// Camera buttons, keys and a hint of the mouse controls (0.26). The hint goes away once the camera has been turned by hand.
const CAM_STEP = { left: { turn: 30 }, right: { turn: -30 }, up: { tilt: 12 }, down: { tilt: -12 }, in: { zoom: 1 }, out: { zoom: -1 } };
const CAM_KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '+': 'in', '=': 'in', '-': 'out', _: 'out' };
function cameraStep(what) {
  if (what === 'home') engine.fitCamera();
  else if (CAM_STEP[what]) engine.nudgeCamera(CAM_STEP[what]);
}
document.querySelectorAll('[data-cam]').forEach(b => { b.onclick = () => cameraStep(b.dataset.cam); });
const CAMHINT_KEY = 'diorama-engine-camhint';
function hideCamHint() { $('camhint').hidden = true; try { localStorage.setItem(CAMHINT_KEY, '1'); } catch {} }
try { $('camhint').hidden = localStorage.getItem(CAMHINT_KEY) === '1'; } catch { $('camhint').hidden = false; }
$('camhint-close').onclick = hideCamHint;
engine.onCameraStart(() => { if (!$('camhint').hidden) hideCamHint(); });
// Phones and tablets (0.81): a whole-view button on the scene and a one-time hint of what fingers do
const touchScreen = matchMedia('(hover: none), (pointer: coarse)');
const TOUCHHINT_KEY = 'diorama-engine-touchhint';
function hideTouchHint() { $('touchhint').hidden = true; try { localStorage.setItem(TOUCHHINT_KEY, '1'); } catch {} }
try { $('touchhint').hidden = localStorage.getItem(TOUCHHINT_KEY) === '1'; } catch { $('touchhint').hidden = false; }
$('touchhint-close').onclick = hideTouchHint;
engine.onCameraStart(() => { if (touchScreen.matches && !$('touchhint').hidden) hideTouchHint(); });

// Mode strip (0.81): while roads join, a row waits for its end, several are picked, something is moved
// or pasted, or a touch waits for its second tap, a strip on the scene says so and has an End button
// (a phone has no Esc). It reads the state four times a second and changes the page only when the mode changes.
// Tools that put something on the scene where the finger lands (0.83): on a phone the panel goes down for them
function placingNow() {
  if (['place', 'road', 'erase', 'hill', 'water'].includes(tool)) return true;
  return tool === 'edit' && (moving || pasting || (manyMode && !!manyAct));
}
function modeNow() {
  if (touchWait) return 'preview';
  if (tool === 'road' && roadStart) return 'road';
  if (tool === 'place' && rowStart) return 'row';
  if (tool === 'edit' && manyMode) return manyAct === 'move' ? 'manyMove' : manyAct === 'paste' ? 'manyPaste' : 'many';
  if (tool === 'edit' && pasting) return 'paste';
  if (tool === 'edit' && moving) return 'move';
  return '';
}
let stripMode = null;
// On a phone (0.83) the strip keeps only the words before the colon, so it stays one short line
function showStrip() {
  const m = modeNow();
  if (m === stripMode) return;
  stripMode = m;
  $('modestrip').hidden = !m;
  if (m) { const full = t('strip.' + m); $('modestrip-text').textContent = phone.matches ? full.split(/\s*:\s*/)[0] : full; $('modestrip').title = full; }
}
phone.addEventListener('change', () => { stripMode = null; showStrip(); });
function endMode() {
  const m = modeNow();
  if (m === 'preview') clearTouchWait();
  else if (m === 'road') stopRoad();
  else if (m === 'row') setRowStart(null);
  else if (m === 'manyMove' || m === 'manyPaste') setManyAct(null);
  else if (m === 'many') setMany(false);
  else if (m === 'paste') setPasting(false);
  else if (m === 'move') setMoving(false);
  showStrip();
}
$('modestrip-end').onclick = endMode;
i18n.onChange(() => { stripMode = null; showStrip(); });
setInterval(showStrip, 250);

document.addEventListener('keydown', ev => {
  if (typing(ev.target)) return;
  // Arrow keys, + and - and Home move the camera when nothing in the panel has the keyboard
  const onScene = ev.target === document.body || ev.target === canvas || ev.target === document.documentElement || ev.target.tagName === 'BUTTON';
  if (onScene && !ev.ctrlKey && !ev.metaKey && !ev.altKey && (CAM_KEYS[ev.key] || ev.key === 'Home')) {
    ev.preventDefault();
    cameraStep(ev.key === 'Home' ? 'home' : CAM_KEYS[ev.key]);
    return;
  }
  // Number keys 1 to 8 pick a tool (0.29)
  if (onScene && !ev.ctrlKey && !ev.metaKey && !ev.altKey && /^[1-8]$/.test(ev.key)) {
    const b = document.querySelector(`[data-tool][data-key="${ev.key}"]`);
    if (b) { ev.preventDefault(); b.click(); return; }
  }
  if (ev.key === 'Escape' && (pasting || moving)) { ev.preventDefault(); setPasting(false); setMoving(false); return; }
  if (ev.key === 'Escape' && rowStart) { ev.preventDefault(); setRowStart(null); return; }
  // 0.80: Esc ends a line of roads; in "Pick several" it stops moving or pasting, then lets go of what is picked
  if (ev.key === 'Escape' && roadStart) { ev.preventDefault(); stopRoad(); return; }
  if (ev.key === 'Escape' && manyMode) {
    ev.preventDefault();
    if (manyAct) setManyAct(null);
    else if (engine.manySelected.length) { engine.selectMany([]); showMany(); }
    else setMany(false);
    return;
  }
  const plain = !ev.ctrlKey && !ev.metaKey && !ev.altKey;
  // R turns what is being placed, or the part being edited (0.80)
  if (onScene && plain && (ev.key === 'r' || ev.key === 'R')) {
    if (tool === 'place') { ev.preventDefault(); $('rotate').click(); return; }
    if (tool === 'edit' && editing && !$('edit-card').hidden && !$('edit-turn').hidden) { ev.preventDefault(); $('edit-rot').click(); return; }
  }
  if (onScene && plain && (ev.key === 'i' || ev.key === 'I')) { ev.preventDefault(); showInside(!engine.inside); return; }
  // Delete (or Backspace) removes what the edit tool has picked (0.80)
  if (onScene && plain && (ev.key === 'Delete' || ev.key === 'Backspace') && tool === 'edit') {
    if (manyMode && engine.manySelected.length && !manyAct) { ev.preventDefault(); removeManyNow(); return; }
    if (!manyMode && editing) { ev.preventDefault(); $('edit-del').click(); return; }
  }
  if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
  const k = (ev.key || '').toLowerCase();
  if (k === 'z') { ev.preventDefault(); stepHistory(!ev.shiftKey); }
  else if (k === 'y') { ev.preventDefault(); stepHistory(false); }
  // Ctrl+C copies what the edit tool has picked; Ctrl+V starts pasting it (and opens the edit tool)
  else if (k === 'c' && tool === 'edit' && manyMode && engine.manySelected.length && !(typeof getSelection === 'function' && String(getSelection()))) {
    if (copyManyNow()) { ev.preventDefault(); toast(t('many.copied', manyClip.items.length)); }
  } else if (k === 'c' && tool === 'edit' && editing && !(typeof getSelection === 'function' && String(getSelection()))) {
    if (copyNow()) { ev.preventDefault(); lastClip = 'one'; toast(t('toast.partCopied', partName(clip.part))); }
  } else if (k === 'v' && lastClip === 'many' && manyClip) {
    ev.preventDefault();
    if (tool !== 'edit') document.querySelector('[data-tool="edit"]').click();
    if (!manyMode) setMany(true);
    setManyAct('paste');
    toast(t('many.pasteHint'));
  } else if (k === 'v' && clip) {
    ev.preventDefault();
    if (tool !== 'edit') document.querySelector('[data-tool="edit"]').click();
    setPasting(true);
    toast(t('edit.pasteHint', partName(clip.part)));
  }
});

// Fold the panel: on phones the handle at the top, elsewhere the button in the header.
// Folded, the panel keeps the clock, the tools and the tool's own settings.
function fold(on) {
  $('panel').classList.toggle('folded', on);
  $('fold').setAttribute('aria-expanded', String(!on));
  syncGrab();
}
// On a phone the panel can also go all the way down (0.83): only the handle row stays, and the handle opens it again.
// The handle says what a tap does: Fold, Unfold, or Open the controls.
function lower(on) {
  $('panel').classList.toggle('down', on);
  syncGrab();
}
function syncGrab() {
  const p = $('panel'), dn = p.classList.contains('down'), fd = p.classList.contains('folded');
  $('grab-text').textContent = dn ? t('panel.open') : fd ? t('panel.unfold') : t('panel.fold');
  $('grab').setAttribute('aria-expanded', String(!dn && !fd));
  $('lower').hidden = dn;
}
$('grab').onclick = () => { if ($('panel').classList.contains('down')) lower(false); else fold(!$('panel').classList.contains('folded')); };
$('lower').onclick = () => lower(true);
$('fold').onclick = () => fold(!$('panel').classList.contains('folded'));
i18n.onChange(syncGrab);
fold(matchMedia('(max-width: 640px)').matches);

// Sections open or shut as the person left them last time
const UI_KEY = 'diorama-engine-ui';
let uiState = {};
try { uiState = JSON.parse(localStorage.getItem(UI_KEY) || '{}') || {}; } catch { uiState = {}; }
document.querySelectorAll('details[data-sec]').forEach(d => {
  if (typeof uiState[d.dataset.sec] === 'boolean') d.open = uiState[d.dataset.sec];
  d.addEventListener('toggle', () => {
    uiState[d.dataset.sec] = d.open;
    try { localStorage.setItem(UI_KEY, JSON.stringify(uiState)); } catch { /* keep going without saving */ }
  });
});

// Start: ?scene=<example> opens that example; otherwise the saved scene, or the demo
(async () => {
  i18n.apply();
  await parts.load();
  parts.render();
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { saved = null; }
  const params = new URLSearchParams(location.search);
  try {
    // 0.80: a share link or ?scene= opening over the person's own saved scene keeps it as the scene before
    if (saved && ownScene && (/[#&]s=/.test(location.hash) || EXAMPLES.includes(params.get('scene')))) keepPrevious(store, localStorage.getItem(SAVE_KEY));
    if (await openShared()) { markOwn(false); }
    else if (EXAMPLES.includes(params.get('scene'))) { await loadExample(params.get('scene')); markOwn(false); }
    else if (saved && !params.has('fresh')) await openScene(saved);
    else { await loadExample('demo'); markOwn(false); }
  } catch (e) {
    console.error(e);
    await loadExample('demo');
  }
  await engine.preload(parts.allRefs());
  showLang();
  showPrev();
  if (SEASONS[params.get('season')]) engine.setSeason(params.get('season'));
  if (WEATHERS[params.get('weather')]) engine.setWeather(params.get('weather'));
  if (params.has('t')) engine.clock.set(Number(params.get('t')));
  if (params.get('details') === '0') { engine.setDetails(false); $('details').checked = false; }
  else engine.clock.play(true);
  $('loading').remove();
  watchSpeed();
  window.__ready = true;
})();
