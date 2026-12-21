// 0.81: UI/UX. On a phone a tap first shows where a part would go and a second tap on the same spot places it;
// touching the scene folds the panel; a whole-view button and a one-time finger hint; buttons at least 44 px
// for fingers; on a computer the tools stay at the top of the panel; failure toasts stay longer and repeats count;
// and a strip on the scene says which mode is on, with an End button.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root } from '../headless.mjs';

const read = p => readFileSync(resolve(root, p), 'utf8');
const { createI18n } = await import(pathToFileURL(resolve(root, 'app/i18n.js')).href);
const app = read('app/app.js'), css = read('app/app.css'), html = read('index.html');
const branch = (start, len = 900) => app.slice(app.indexOf(start), app.indexOf(start) + len);

test('the page has the new controls, and every new word is in English and Korean', () => {
  for (const id of ['modestrip', 'modestrip-text', 'modestrip-end', 'camhome', 'touchhint', 'touchhint-close']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(/id="camhome"[^>]*data-cam="home"/.test(html), 'the whole-view button uses the camera buttons\' home step');
  const en = createI18n('en'), ko = createI18n('ko');
  for (const k of ['cam.homeTouch', 'touch.hint', 'strip.end', 'strip.preview', 'strip.road', 'strip.row', 'strip.many',
    'strip.manyMove', 'strip.manyPaste', 'strip.paste', 'strip.move']) {
    assert.notEqual(en.t(k), k, k);
    assert.notEqual(ko.t(k), k, k);
  }
  // every mode the strip can show has its words
  for (const m of app.match(/return '(\w+)';/g).map(s => s.slice(8, -2)).filter(Boolean)) {
    if (['preview', 'road', 'row', 'many', 'manyMove', 'manyPaste', 'paste', 'move'].includes(m)) assert.notEqual(ko.t('strip.' + m), 'strip.' + m, m);
  }
});

test('a touch tap first shows where it goes, and the second tap on the same spot does it', () => {
  assert.ok(app.includes("if (e.pointerType === 'mouse') return false;"), 'a mouse still places at once');
  assert.ok(app.includes('sameCell(touchWait.g, g)'));
  for (const kind of ["'set'", "'row'", "'place'", "'many-' + manyAct", "'paste'", "'move'", "'road'"]) {
    assert.ok(app.includes(`touchFirst(e, ${kind}`), kind);
  }
  // the preview comes before the change in each branch
  for (const [first, change] of [["touchFirst(e, 'set'", 'engine.placeSet('], ["touchFirst(e, 'place'", 'engine.place(current'],
    ["touchFirst(e, 'paste'", 'engine.paste(clip'], ["touchFirst(e, 'move'", 'engine.edit(editing, { to: g })'], ["touchFirst(e, 'road'", 'engine.addRoad(']]) {
    assert.ok(branch(first, 700).includes(change), change);
  }
  // a finger leaves the canvas after every tap: that must not wipe the preview it just showed
  assert.ok(app.includes("canvas.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return;"));
  // the waiting tap is dropped when the tool, the turn or the mode changes
  for (const fn of ['function stopRoad() {', 'function setRowStart(g) {', 'function setMoving(on) {', 'function setPasting(on) {',
    'function setMany(on) {', 'function setManyAct(act) {']) {
    assert.ok(branch(fn, 60).includes('touchWait = null;'), fn);
  }
  assert.ok(branch("document.querySelectorAll('[data-tool]').forEach(b => b.onclick", 120).includes('clearTouchWait();'));
  assert.ok(app.includes("$('rotate').onclick = () => { clearTouchWait();"));
});

test('on a phone, touching the scene folds the panel; touch screens get a home button and a one-time hint', () => {
  const down = branch("canvas.addEventListener('pointerdown'", 700);
  assert.ok(down.includes("e.pointerType !== 'mouse' && phone.matches") && down.includes('fold(true)'));
  assert.ok(app.includes("const phone = matchMedia('(max-width: 640px)');"));
  assert.ok(app.includes("const TOUCHHINT_KEY = 'diorama-engine-touchhint';"));
  assert.ok(app.includes("localStorage.setItem(TOUCHHINT_KEY, '1')"));
  // the home button is wired by the camera buttons' loop, so it must come before it in the page
  assert.ok(html.indexOf('id="camhome"') > 0 && app.includes("document.querySelectorAll('[data-cam]')"));
  assert.ok(/@media \(hover: none\), \(pointer: coarse\) \{\s*#camhome \{ display: grid; \}\s*#touchhint:not\(\[hidden\]\) \{ display: block; \}/.test(css));
});

test('fingers get buttons of at least 44 px, and on a computer the tools stay at the top', () => {
  const coarse = css.slice(css.indexOf('@media (pointer: coarse) {'));
  const block = coarse.slice(0, coarse.indexOf('\n}\n'));
  for (const sel of ['.packnav', '.chips.small .chip', '#lang', '#fold', '#campad .icon']) assert.ok(block.includes(sel), sel);
  for (const m of block.matchAll(/(?:width|height|min-height): (\d+)px/g)) {
    if (!/check input/.test(block.slice(Math.max(0, m.index - 40), m.index))) assert.ok(Number(m[1]) >= 44, m[0]);
  }
  const desk = css.slice(css.indexOf('@media (min-width: 641px) {'));
  assert.ok(desk.includes('#panel { display: flex; flex-direction: column; overflow: hidden; }'));
  // 0.92 took off the 55% cap on the tool's box, so it can take the panel (test/editing/v092.test.mjs); it still scrolls on its own
  assert.ok(/#panel > #opts \{[^}]*min-height: 0; overflow: auto/.test(desk));
  assert.ok(/#panel > \.more \{[^}]*overflow: auto/.test(desk));
});

test('failure toasts stay longer and look different, and a repeat shows a count', () => {
  assert.ok(app.includes('const TOAST_MS = 2200, TOAST_BAD_MS = 4500;'));
  assert.ok(app.includes('i18n.reason = res => markBad(reasonText(res));'));
  assert.ok(app.includes("/fail/i.test(key) ? markBad(text) : text"));
  const fn = branch('function toast(msg) {', 600);
  assert.ok(fn.includes("el.classList.toggle('bad', bad)"));
  assert.ok(fn.includes('(×${toastCount})'));
  assert.ok(fn.includes('bad ? TOAST_BAD_MS : TOAST_MS'));
  assert.ok(css.includes('#toast.bad {'));
  // the wrapped reason still gives the words in the language picked
  const ko = createI18n('ko');
  assert.equal(ko.reason({ code: 'busy' }), '잠깐만요, 방금 바꾼 게 아직 끝나지 않았어요.');
});

test('the mode strip names the mode and its End button ends it', () => {
  const end = branch('function endMode() {', 600);
  for (const call of ['clearTouchWait()', 'stopRoad()', 'setRowStart(null)', 'setManyAct(null)', 'setMany(false)', 'setPasting(false)', 'setMoving(false)']) {
    assert.ok(end.includes(call), call);
  }
  assert.ok(app.includes("$('modestrip-end').onclick = endMode;"));
  assert.ok(app.includes('setInterval(showStrip, 250);'));
  assert.ok(branch('function showStrip() {', 200).includes('if (m === stripMode) return;'), 'the page changes only when the mode does');
  assert.ok(css.includes('#modestrip[hidden] { display: none; }'));
});
