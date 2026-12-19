// Part packs and parts made in the page (0.14), with pictures and search (0.16).
// The picker shows one pack at a time: a town of today, a Joseon village, a 1980s city, a medieval village (0.29), a seaside town and a near-future city (0.30),
// "My parts" (made with an AI here) or "Recent" (0.29: parts placed lately, newest first, kept in this browser).
// Each part is a card with a small picture, its name and its size in cells. Typing in the search box looks
// through every pack at once.
// My parts: copy a request for any AI, paste the code it gives back, check it, add it. The code is kept in
// this browser and goes into saved scenes. A scene that brings someone else's code is never run without asking.
import { normalizePack, randomParams, packWarnings, indexWarnings, PACK_LIMITS } from '../engine/core/pack.js';
import { normalizeSet } from '../engine/core/set.js';
import { peekRef, MY_PART } from '../engine/validator/validate.js';
import { fixFor } from '../engine/validator/hints.js';

const MY_KEY = 'diorama-engine-my-parts';
const MY_MAX = 16;
const MINE = 'mine';
const RECENT = 'recent';
// Sets (0.33): a whole group of parts placed at once; in the picker a set is chosen as 'set:<name>'
const SETS = 'sets';
export const SET_REF = /^set:([a-z0-9-]{1,32})$/;
export const setName = ref => { const m = SET_REF.exec(ref || ''); return m ? m[1] : null; };
const RECENT_KEY = 'diorama-engine-recent';
const RECENT_MAX = 8;

export function createPartsUI({ engine, i18n, toast, $, fixed, onPick, thumbs = null }) {
  const { t } = i18n;
  let packs = [];
  let setList = [];
  let packName = 'today';
  let mine = []; // [{ ref, src }]
  let current = null;
  let promptBase = null;
  let stored = true;
  let query = '';
  let recent = [];

  function readMine() {
    try {
      const l = JSON.parse(localStorage.getItem(MY_KEY) || '[]');
      return Array.isArray(l) ? l.filter(x => x && typeof x.ref === 'string' && MY_PART.test(x.ref) && typeof x.src === 'string').slice(0, MY_MAX) : [];
    } catch { return []; }
  }
  function readRecent() {
    try {
      const l = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(l) ? l.filter(x => typeof x === 'string' && /^[a-z0-9-]+@\d+$/.test(x)).slice(0, RECENT_MAX) : [];
    } catch { return []; }
  }
  // A part was placed: it goes to the front of Recent
  function used(ref) {
    if (setName(ref)) return; // Recent holds parts only
    const before = recent.length;
    recent = [ref, ...recent.filter(r => r !== ref)].slice(0, RECENT_MAX);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent)); } catch { /* the list still works until the page closes */ }
    if (!query && (packName === RECENT || !before)) render(); // the Recent chip shows up after the first part
  }
  function writeMine() {
    try { localStorage.setItem(MY_KEY, JSON.stringify(mine)); stored = true; } catch { stored = false; }
  }

  async function load() {
    // Packs and sets are read all at once (0.51), and kept in the order of their index.
    // Anything a limit leaves out is said in the console, so a pack that grew too big is noticed.
    const warn = (what, list) => { for (const w of list) console.warn(`${what}: ${w}`); };
    const json = async url => { const res = await fetch(url); if (!res.ok) throw new Error(`could not read ${url} (${res.status})`); return res.json(); };
    try {
      const idx = await json('packs/index.json');
      warn('packs/index.json', indexWarnings(idx.packs, PACK_LIMITS.packs, 'packs'));
      const got = await Promise.all((idx.packs || []).slice(0, PACK_LIMITS.packs).map(async n => {
        try { const raw = await json(`packs/${n}/pack.json`); warn(`pack ${n}`, packWarnings(raw)); return normalizePack(raw); } catch (e) { console.warn(`pack ${n}:`, e.message); return null; }
      }));
      packs.push(...got.filter(Boolean));
    } catch (e) { console.warn('packs:', e); }
    try {
      const idx = await json('sets/index.json');
      warn('sets/index.json', indexWarnings(idx.sets, PACK_LIMITS.sets, 'sets'));
      const got = await Promise.all((idx.sets || []).slice(0, PACK_LIMITS.sets).map(async n => {
        try { return normalizeSet(await json(`sets/${n}/set.json`)); } catch (e) { console.warn(`set ${n}:`, e.message); return null; }
      }));
      setList.push(...got.filter(Boolean));
    } catch (e) { console.warn('sets:', e); }
    if (!packs.length) packs.push({ name: 'today', title: { en: 'Parts', ko: 'Parts' }, about: { en: '', ko: '' }, style: '', parts: Object.keys(fixed).map(ref => ({ ref })) });
    packName = packs[0].name;
    // My own parts run again here: they are code this person added in this browser
    mine = readMine();
    recent = readRecent();
    for (const m of mine) await engine.addSource(m.ref, m.src);
  }

  const pack = () => packs.find(p => p.name === packName);
  const lang = () => i18n.lang;
  const setOf = ref => setList.find(x => x.name === setName(ref));
  function name(ref) {
    const st = setOf(ref);
    if (st) return st.title[lang()] || st.name;
    for (const p of packs) { const e = p.parts.find(x => x.ref === ref); if (e && e.names) return e.names[lang()] || e.names.en; }
    const k = 'part.' + ref, v = t(k);
    if (v !== k) return v;
    return ref.replace(/^my-/, '').replace(/@\d+$/, '').replace(/-/g, ' ');
  }
  const known = ref => packs.some(p => p.parts.some(e => e.ref === ref)) || mine.some(m => m.ref === ref);
  const refsOf = n => (n === SETS ? setList.map(x => 'set:' + x.name) : n === MINE ? mine.map(m => m.ref) : n === RECENT ? recent.filter(known) : (packs.find(p => p.name === n) || { parts: [] }).parts.map(e => e.ref));
  const allRefs = () => [...new Set([...packs.flatMap(p => p.parts.map(e => e.ref)), ...mine.map(m => m.ref)])];

  function chip(label, data, value, on) {
    const b = document.createElement('button');
    b.className = 'chip' + (on ? ' on' : '');
    b.dataset[data] = value;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(on));
    b.textContent = label;
    return b;
  }
  // Every name a part goes by, in both languages, for the search box
  function names(ref) {
    const out = [ref.replace(/@\d+$/, '').replace(/-/g, ' '), name(ref)];
    for (const p of packs) { const e = p.parts.find(x => x.ref === ref); if (e && e.names) out.push(...Object.values(e.names)); }
    const st = setOf(ref);
    if (st) out.push(st.title.en, st.title.ko, 'set', '세트');
    return out.join(' ').toLowerCase();
  }
  function shown() {
    if (!query) return refsOf(packName);
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return [...allRefs(), ...refsOf(SETS)].filter(ref => { const n = names(ref); return words.every(w => n.includes(w)); });
  }
  function size(fp) { return Array.isArray(fp) && fp.length === 2 ? `${fp[0]}×${fp[1]}` : ''; }
  function card(ref) {
    const on = ref === current;
    const b = document.createElement('button');
    b.className = 'card' + (on ? ' on' : '');
    b.dataset.part = ref;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(on));
    const label = name(ref);
    const pic = document.createElement('span');
    pic.className = 'pic';
    pic.setAttribute('aria-hidden', 'true');
    const letter = document.createElement('span');
    letter.className = 'letter';
    letter.textContent = label.slice(0, 1).toUpperCase();
    pic.appendChild(letter);
    const nm = document.createElement('span');
    nm.className = 'nm';
    nm.textContent = label;
    const sz = document.createElement('span');
    sz.className = 'sz';
    b.append(pic, nm, sz);
    const fill = got => {
      if (!got) return;
      sz.textContent = size(got.footprint);
      if (got.url && !pic.querySelector('img')) {
        const img = document.createElement('img');
        img.alt = '';
        img.src = got.url;
        pic.replaceChildren(img);
      }
    };
    const st = setOf(ref);
    if (st) { b.classList.add('set'); sz.textContent = size(st.size); letter.textContent = '▦'; }
    else if (thumbs) {
      const seen = thumbs.peek(ref);
      if (seen) fill(seen); else thumbs.get(ref).then(fill, () => {});
    }
    b.onclick = () => pick(ref);
    return b;
  }
  function render() {
    const pc = $('pack-chips');
    pc.innerHTML = '';
    if (refsOf(RECENT).length) pc.appendChild(chip(t('pack.recent'), 'pack', RECENT, !query && packName === RECENT));
    for (const p of packs) pc.appendChild(chip(p.title[lang()] || p.name, 'pack', p.name, !query && p.name === packName));
    if (setList.length) pc.appendChild(chip(t('pack.sets'), 'pack', SETS, !query && packName === SETS));
    pc.appendChild(chip(t('pack.mine'), 'pack', MINE, !query && packName === MINE));
    pc.querySelectorAll('[data-pack]').forEach(b => b.onclick = () => { query = ''; $('part-find').value = ''; choosePack(b.dataset.pack); });
    const on = pc.querySelector('.chip.on');
    if (on && on.scrollIntoView && pc.scrollWidth > pc.clientWidth + 2) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    packNav();
    const list = shown();
    const parts = $('part-chips');
    parts.innerHTML = '';
    for (const ref of list) parts.appendChild(card(ref));
    const none = $('part-none');
    none.hidden = !(query && !list.length);
    const p = pack();
    $('pack-about').textContent = query ? t('find.count', list.length) : packName === MINE ? (mine.length ? t('pack.mineAbout') : t('my.empty')) : packName === RECENT ? t('pack.recentAbout') : packName === SETS ? (setOf(current) ? `${t('pack.setsAbout')} ${setOf(current).about[lang()]}` : t('pack.setsAbout')) : (p ? p.about[lang()] : '');
    $('my-del').hidden = !(MY_PART.test(current || '') && mine.some(m => m.ref === current));
    const style = $('my-style');
    const keep = style.value;
    style.innerHTML = '';
    for (const q of packs) { const o = document.createElement('option'); o.value = q.name; o.textContent = q.title[lang()] || q.name; style.appendChild(o); }
    style.value = keep && packs.some(q => q.name === keep) ? keep : (packName === MINE || packName === RECENT || packName === SETS ? packs[0].name : packName);
  }
  function choosePack(n) {
    packName = n;
    const list = refsOf(n);
    if (list.length && !list.includes(current)) current = list[0];
    if (n === MINE && !mine.length) $('my-editor').hidden = false;
    render();
    if (list.includes(current)) onPick(current);
  }
  function pick(ref) {
    current = ref;
    render();
    onPick(ref);
  }

  // Settings for a new copy: the page's own choices for built-in parts, otherwise random within the part's meta
  async function params(ref) {
    if (setName(ref)) return {};
    if (fixed[ref]) return fixed[ref].params();
    return randomParams(await engine.partMeta(ref));
  }
  async function moverNote(ref) {
    if (setName(ref)) return '';
    if (fixed[ref] && fixed[ref].mover) return t('toast.' + fixed[ref].mover);
    const m = fixed[ref] ? null : await engine.partMeta(ref);
    return m && m.kind === 'mover' ? t('toast.moverGeneric') : '';
  }

  // The AI request: the part rules from prompts/part-request.md, the chosen era and style, and what to make
  async function request() {
    if (promptBase === null) {
      try {
        const md = await (await fetch('prompts/part-request.md')).text();
        const body = md.split(/\n---\n/)[1] || md;
        promptBase = body.split(/\nPart to make:/)[0].trim();
      } catch { promptBase = ''; }
    }
    const p = packs.find(q => q.name === $('my-style').value) || packs[0];
    const want = $('my-want').value.trim();
    return [
      promptBase,
      '',
      'This part is made inside the page, so also:',
      "- Name it my-<short English name> (lowercase letters, digits and -), version 1. For example: name: 'my-pavilion', version: 1.",
      `- It goes into this kind of scene: ${p && p.style ? p.style : 'a small town'}`,
      '- Answer with the code only, in one js code block.',
      '',
      'Part to make:',
      want || '(describe the part here: what it is, how many cells, how tall, how it reacts to night, seasons and weather)',
    ].join('\n');
  }
  async function copyRequest() {
    const text = await request();
    try {
      await navigator.clipboard.writeText(text);
      toast(t('my.copied'));
    } catch {
      const box = $('my-code');
      box.value = text;
      box.focus();
      box.select();
      toast(t('my.copyFail'));
    }
  }

  function showReport(r, head) {
    const out = $('my-report');
    out.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'rep';
    const h = document.createElement('h4');
    h.textContent = head;
    box.appendChild(h);
    const ul = document.createElement('ul');
    for (const c of (r && r.checks) || []) {
      const li = document.createElement('li');
      const a = document.createElement('span'); a.className = c.ok ? 'ok' : 'no'; a.textContent = c.ok ? '✓' : '✗';
      const b = document.createElement('span'); b.textContent = i18n.checkLabel(c);
      const d = document.createElement('span'); d.textContent = c.detail;
      li.append(a, b, d);
      // how to fix a failed check (0.84)
      const fx = fixFor(c);
      if (fx) { const f = document.createElement('div'); f.className = 'fix'; f.textContent = `${i18n.t('report.fix')} ${fx}`; li.appendChild(f); }
      ul.appendChild(li);
    }
    box.appendChild(ul);
    out.appendChild(box);
  }
  // Names the pasted code, or says why it cannot be used. Returns { ref, src } or null.
  function pasted() {
    const src = $('my-code').value;
    const ref = peekRef(src);
    if (!ref) { showReport(null, t('my.noName')); return null; }
    if (!MY_PART.test(ref)) { showReport(null, t('my.badName', ref)); return null; }
    return { ref, src };
  }
  async function check() {
    const p = pasted();
    if (!p) return null;
    showReport(null, t('my.checking'));
    const r = await engine.checkSource(p.ref, p.src);
    showReport(r.report, t(r.ok ? 'my.pass' : 'my.fail', p.ref));
    return r.ok ? p : null;
  }
  function keepMine(ref, src) {
    const at = mine.findIndex(m => m.ref === ref);
    if (at >= 0) mine[at] = { ref, src };
    else if (mine.length >= MY_MAX) return false;
    else mine.push({ ref, src });
    writeMine();
    return true;
  }
  async function add() {
    const p = pasted();
    if (!p) return;
    if (!mine.some(m => m.ref === p.ref) && mine.length >= MY_MAX) { toast(t('my.full')); return; }
    showReport(null, t('my.checking'));
    const r = await engine.addSource(p.ref, p.src);
    if (r.inUse) { showReport(r.report, t('my.inUse')); return; }
    showReport(r.report, t(r.ok ? 'my.pass' : 'my.fail', p.ref));
    if (!r.ok) return;
    keepMine(p.ref, p.src);
    if (thumbs) thumbs.forget(p.ref);
    query = ''; $('part-find').value = '';
    packName = MINE;
    current = p.ref;
    render();
    onPick(p.ref);
    toast(stored ? t('my.added', name(p.ref)) : t('my.noStore'));
  }
  function remove() {
    if (!MY_PART.test(current || '')) return;
    if (!engine.removeSource(current)) { toast(t('my.cantDelete')); return; }
    const gone = current;
    mine = mine.filter(m => m.ref !== gone);
    if (thumbs) thumbs.forget(gone);
    writeMine();
    toast(t('my.deleted', name(gone)));
    current = mine.length ? mine[0].ref : null;
    if (!current) { packName = packs[0].name; current = refsOf(packName)[0]; }
    render();
    onPick(current);
  }

  // A scene came with code nobody here agreed to: say so and let the person choose
  function checkTrust() {
    const held = engine.heldSources();
    const refs = Object.keys(held);
    $('trustbar').hidden = !refs.length;
    if (refs.length) $('trust-text').textContent = t('trust.text', refs.length, refs.join(', '));
  }
  $('trust-show').onclick = () => {
    const held = engine.heldSources();
    $('my-editor').hidden = false;
    $('my-code').value = Object.entries(held).map(([ref, src]) => `// ===== ${ref} =====\n${src}`).join('\n\n');
    $('my-code').scrollIntoView({ block: 'nearest' });
  };
  $('trust-run').onclick = async () => {
    const held = engine.heldSources();
    const reports = await engine.trustSource();
    let n = 0;
    for (const r of reports) if (r && r.ok && keepMine(r.ref, held[r.ref])) n++;
    $('trustbar').hidden = true;
    render();
    toast(t('trust.ran', n));
  };
  $('trust-skip').onclick = () => { $('trustbar').hidden = true; toast(t('trust.left')); };

  $('my-new').onclick = () => {
    const ed = $('my-editor');
    ed.hidden = !ed.hidden;
    $('my-new').textContent = t(ed.hidden ? 'my.new' : 'my.close');
  };
  // The pack row on a computer (0.55): the mouse wheel moves it sideways, ‹ › buttons page through it, and it can
  // be dragged with the mouse. Before, its scroll bar was hidden, so a mouse could not reach the packs at the back.
  const row = $('pack-chips'), prev = $('pack-prev'), next = $('pack-next');
  function packNav() {
    const row = $('pack-chips'), prev = $('pack-prev'), next = $('pack-next');
    if (!row || !prev || !next) return;
    const over = row.scrollWidth > row.clientWidth + 2;
    prev.hidden = next.hidden = !over;
    prev.disabled = row.scrollLeft <= 1;
    next.disabled = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
  }
  if (row && prev && next) {
    row.addEventListener('wheel', e => {
      if (row.scrollWidth <= row.clientWidth + 2) return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!d) return;
      const before = row.scrollLeft;
      row.scrollBy({ left: d * (e.deltaMode === 1 ? 30 : 1), behavior: 'auto' });
      if (row.scrollLeft !== before) e.preventDefault();
    }, { passive: false });
    const page = k => row.scrollBy({ left: k * Math.max(80, row.clientWidth * 0.8) });
    prev.onclick = () => page(-1);
    next.onclick = () => page(1);
    row.addEventListener('scroll', packNav, { passive: true });
    if (typeof ResizeObserver === 'function') new ResizeObserver(packNav).observe(row);
    // Dragging with a mouse; a drag longer than a few pixels does not count as a click on a pack
    let drag = null;
    row.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, left: row.scrollLeft, moved: false }; });
    row.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 6) return;
      if (!drag.moved) { drag.moved = true; row.classList.add('dragging'); try { row.setPointerCapture(e.pointerId); } catch { /* fine without */ } }
      row.scrollLeft = drag.left - dx;
    });
    const stop = () => { if (drag && drag.moved) { row.classList.remove('dragging'); row.addEventListener('click', ev => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true }); } drag = null; };
    row.addEventListener('pointerup', stop);
    row.addEventListener('pointercancel', () => { row.classList.remove('dragging'); drag = null; });
  }
  $('part-find').addEventListener('input', e => { query = e.target.value.trim(); render(); });
  $('part-find').addEventListener('keydown', e => { if (e.key === 'Escape') { e.target.value = ''; query = ''; render(); } });
  $('my-prompt').onclick = copyRequest;
  $('my-check').onclick = check;
  $('my-add').onclick = add;
  $('my-del').onclick = remove;
  i18n.onChange(() => { render(); $('my-new').textContent = t($('my-editor').hidden ? 'my.new' : 'my.close'); checkTrust(); });

  return {
    load, render, name, params, moverNote, allRefs, checkTrust, request, used,
    get current() { return current; },
    set current(ref) { current = ref; },
  };
}
