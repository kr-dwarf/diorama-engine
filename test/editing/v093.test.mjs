// 0.93: from his try of 0.92 on a computer. With Place, the long text that described the chosen pack was drawn over
// the part cards and the One / In a row buttons sat on top of it. The description is gone (computer and phone), and
// on a computer the part box scrolls when the panel is too short, instead of letting what does not fit spill out.
// From the same picture: no sideways scrollbar at the bottom of the panel, and One / In a row on one line each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { root } from '../headless.mjs';

const read = p => readFileSync(resolve(root, p), 'utf8');

test('the line under the part box no longer describes the pack, set, Recent or My parts', () => {
  const ui = read('app/parts-ui.js');
  const at = ui.indexOf("$('pack-about')");
  assert.ok(at > 0, 'the line is still filled in parts-ui.js');
  const block = ui.slice(at - 200, ui.indexOf("$('my-del')", at));
  assert.doesNotMatch(block, /\.about\[/, 'no pack or set about text');
  assert.doesNotMatch(block, /pack\.(mine|recent|sets)About/);
  // Only a search count, or how to start while My parts is empty, and the line hides itself otherwise
  assert.match(block, /query \? t\('find\.count', list\.length\) : packName === MINE && !mine\.length \? t\('my\.empty'\) : ''/);
  assert.match(block, /about\.hidden = !about\.textContent;/);
  assert.doesNotMatch(ui, /\.about\[lang\(\)\]/, 'no pack about text anywhere in the part box');
});

test('the description texts are gone from both languages; the search count and the empty hint stay', () => {
  const i18n = read('app/i18n.js');
  for (const k of ['pack.mineAbout', 'pack.recentAbout', 'pack.setsAbout']) assert.ok(!i18n.includes(`'${k}'`), k);
  for (const k of ['find.count', 'my.empty', 'my.new']) {
    assert.equal(i18n.split(`'${k}':`).length - 1, 2, `${k} in English and Korean`);
  }
  // No other page file reads the removed texts
  for (const f of readdirSync(resolve(root, 'app'))) {
    if (f.endsWith('.js')) assert.doesNotMatch(read(`app/${f}`), /pack\.(mine|recent|sets)About/, f);
  }
});

test('Make a part with AI stays in the box under the part cards', () => {
  const html = read('index.html');
  const bar = html.slice(html.indexOf('<section class="row terrain" id="mybar"'), html.indexOf('id="my-editor"'));
  assert.match(bar, /<p id="pack-about" class="hint"><\/p>/);
  assert.match(bar, /<button id="my-new" class="btn" data-i18n="my\.new">/);
  // [hidden] beats the hint's own display, so the empty line takes no room
  assert.match(read('app/app.css'), /\[hidden\] \{ display: none !important; \}/);
});

test('on a computer the part box scrolls instead of spilling over the box under it', () => {
  const css = read('app/app.css');
  const at = css.indexOf('/* 0.92:');
  const block = css.slice(at, css.indexOf('@media (min-width: 1200px)', at));
  assert.match(block, /#panel\[data-mode="place"\] #picker:not\(\[hidden\]\) \{ flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden;/);
  // The cards still fill the box and keep at least 150 px; the place buttons stay their own size
  assert.match(block, /#picker > \.cards \{ flex: 1 1 auto; min-height: 150px; max-height: none; \}/);
  assert.match(block, /#panel\[data-mode="place"\] #picker > \* \{ flex: none; \}/);
  assert.ok(css.includes('/* 0.93: nothing spills out of the part box.'));
  // The phone rules are as they were
  assert.match(css, /@media \(max-width: 640px\) \{\n  #panel \{ left: 0; right: 0; top: auto; bottom: 0; width: auto; max-height: 72%;/);
});

test('the packs keep their about text in pack.json', () => {
  const today = JSON.parse(read('packs/today/pack.json'));
  assert.equal(typeof today.about.ko, 'string');
  assert.ok(today.about.ko.length > 0);
});

test('a section arrow stays inside the panel, and the panel never scrolls sideways on a computer', () => {
  const css = read('app/app.css');
  // The arrow is an 8 px box turned 45 degrees, so it reaches about 1.7 px past its own box; 3 px keeps it inside
  assert.match(css, /summary::after \{ content: ""; margin-left: auto; margin-right: 3px; width: 8px; height: 8px;/);
  const at = css.indexOf('/* 0.93: no sideways scrollbar');
  assert.ok(at > 0);
  const block = css.slice(at, css.indexOf('@media (min-width: 1200px)', at));
  assert.match(block, /@media \(min-width: 641px\) \{\n  #panel > #opts, #panel > \.more \{ overflow-x: hidden; \}\n\}/);
  // It comes after the rule that makes them scroll, so it wins for the sideways direction only
  assert.ok(at > css.indexOf('#panel > #opts { flex: 0 1 auto; min-height: 0; overflow: auto;'));
  // The pack chips keep their own sideways scroll
  assert.match(css, /\.packs \{ flex: 1; min-width: 0; flex-wrap: nowrap !important; overflow-x: auto;/);
});

test('One and In a row keep their width and their words do not break', () => {
  const html = read('index.html');
  assert.match(html, /<div class="chips small placemode" role="radiogroup" data-i18n-aria="aria\.placeMode"/);
  assert.match(html, /data-placemode="one"[^>]*data-i18n="place\.one"/);
  assert.match(html, /data-placemode="row"[^>]*data-i18n="place\.row"/);
  const css = read('app/app.css');
  assert.match(css, /\.chips\.small\.placemode \{ flex: none; \}/);
  assert.match(css, /\.chips\.small\.placemode \.chip \{ flex: none; white-space: nowrap; word-break: keep-all; padding: 0 12px; \}/);
  // Its line still wraps, so on a narrow phone the pair goes under the turn button instead of off the edge
  assert.match(css, /\.tline\.buttons \{ flex-wrap: wrap; justify-content: space-between; \}/);
});
