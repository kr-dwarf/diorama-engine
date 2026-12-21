// 0.83: phone fixes from a real try on a phone. The ask before a scene is replaced shows above the panel;
// the panel can go all the way down to its handle row; it goes down while placing; the handle says Fold,
// Unfold or Open the controls; the mode strip is one short line on a phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root } from '../headless.mjs';

const read = p => readFileSync(resolve(root, p), 'utf8');
const html = read('index.html'), css = read('app/app.css'), app = read('app/app.js');
const { createI18n } = await import(pathToFileURL(resolve(root, 'app/i18n.js')).href);
const branch = (start, n) => { const i = app.indexOf(start); assert.ok(i >= 0, start); return app.slice(i, i + n); };

test('the ask box is outside the scene layer and above the panel', () => {
  const stageEnd = html.indexOf('</aside>');
  assert.ok(html.indexOf('id="askbox"') > stageEnd, 'askbox comes after the panel');
  assert.equal(html.split('id="askbox"').length, 2);
  assert.ok(css.includes('#askbox { position: fixed; z-index: 30; }'));
});

test('the handle row has the handle and a Lower button, with words in both languages', () => {
  for (const id of ['grab', 'grab-text', 'lower']) assert.ok(html.includes(`id="${id}"`), id);
  for (const lang of ['en', 'ko']) {
    const i18n = createI18n(lang);
    for (const k of ['panel.fold', 'panel.unfold', 'panel.open', 'panel.lower', 'aria.lower']) assert.notEqual(i18n.t(k), k, `${lang} ${k}`);
  }
  const ko = createI18n('ko');
  assert.equal(ko.t('panel.fold'), '접기');
  assert.equal(ko.t('panel.unfold'), '펴기');
});

test('the panel folds, unfolds, goes down and opens again, and says which', () => {
  const sync = branch('function syncGrab()', 400);
  assert.ok(sync.includes("t('panel.open')") && sync.includes("t('panel.unfold')") && sync.includes("t('panel.fold')"));
  assert.ok(sync.includes("$('lower').hidden = dn;"));
  assert.ok(app.includes("$('lower').onclick = () => lower(true);"));
  assert.ok(branch("$('grab').onclick", 200).includes('lower(false)'));
  assert.ok(css.includes('#panel.down > :not(.grabrow) { display: none !important; }'));
});

test('on a phone, touching the scene while placing lowers the panel; otherwise it folds', () => {
  const down = branch("canvas.addEventListener('pointerdown'", 700);
  assert.ok(down.includes('placingNow()') && down.includes('lower(true)') && down.includes('fold(true)'));
  const p = branch('function placingNow()', 300);
  for (const tool of ['place', 'road', 'erase', 'hill', 'water']) assert.ok(p.includes(`'${tool}'`), tool);
  assert.ok(p.includes('moving') && p.includes('pasting') && p.includes('manyAct'));
});

test('on a phone the mode strip is one short line', () => {
  const s = branch('function showStrip()', 400);
  assert.ok(s.includes('phone.matches') && s.includes('split('));
  assert.ok(css.includes('#modestrip-text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }'));
  assert.ok(createI18n('ko').t('strip.preview').length <= 20);
});

test('the try-it list tells how to fold and lower the panel', () => {
  const ko = read('docs/try-it.ko.md'), en = read('docs/try-it.md');
  for (const w of ['접기', '펴기', '내리기', '조작판 열기']) assert.ok(ko.includes(w), w);
  for (const w of ['Fold', 'Unfold', 'Lower', 'Open the controls']) assert.ok(en.includes(w), w);
});
