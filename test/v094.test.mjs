// 0.94: from his try of 0.93 on a computer. With Look, the hint under the tools showed only its first line, with a
// small scrollbar of its own: the tool's box shared the short height left under the tools with the sections below it
// and shrank. Now, with Look, the box keeps the hint's full height and only the sections under it scroll.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { root } from './headless.mjs';

const read = p => readFileSync(resolve(root, p), 'utf8');

test('with Look, the tool box on a computer keeps its full height and has no scrollbar of its own', () => {
  const css = read('app/app.css');
  const at = css.indexOf('/* 0.94:');
  assert.ok(at > 0, 'the 0.94 note is in app.css');
  const block = css.slice(at);
  assert.match(block, /@media \(min-width: 641px\) \{\n  #panel\[data-mode="look"\] > #opts \{ flex: none; overflow: visible; \}\n\}/);
  // It comes after the 0.92 rule that lets the box shrink, so it wins with Look
  assert.ok(at > css.indexOf('#panel:not([data-mode="look"]) > #opts { flex: 0 1 auto; }'));
  assert.ok(at > css.indexOf('#panel > #opts { flex: 0 1 auto; min-height: 0; overflow: auto;'));
  // The sections under the tools still scroll
  assert.match(css, /#panel > \.more \{ flex: 0 1 auto; min-height: 0; overflow: auto;/);
});

test('the hint wraps on whole words and can still break a very long one', () => {
  const css = read('app/app.css');
  assert.match(css, /#lookhint \{ word-break: keep-all; overflow-wrap: anywhere; \}/);
  assert.match(css, /#lookhint \{ margin: 0; \}/);
});

test('the hint is still the only thing in the box with Look, in both languages', () => {
  const html = read('index.html');
  assert.match(html, /<div class="opts" id="opts">\n    <p id="lookhint" class="hint" data-i18n="look\.toolHint">/);
  assert.match(read('app/app.js'), /\$\('lookhint'\)\.hidden = tool !== 'look';/);
  const i18n = read('app/i18n.js');
  assert.equal(i18n.split("'look.toolHint':").length - 1, 2);
});

test('the phone rules are as they were', () => {
  const css = read('app/app.css');
  assert.match(css, /@media \(max-width: 640px\) \{\n  #panel \{ left: 0; right: 0; top: auto; bottom: 0; width: auto; max-height: 72%;/);
  const at = css.indexOf('/* 0.94:');
  assert.doesNotMatch(css.slice(at, css.indexOf('*/', at) + 400), /max-width: 640px/);
});

test('version 0.94, with a changelog entry and phone and computer checks in both try-it files', () => {
  assert.match(read('engine/version.js'), /VERSION = '0\.94\.0'/);
  assert.match(read('package.json'), /"version": "0\.94\.0"/);
  assert.match(read('CHANGELOG.md'), /^## 0\.94\.0 — whole Look hint$/m);
  assert.match(read('README.md'), /^32\. \*\*0\.94, whole Look hint:\*\*/m);
  assert.match(read('README.ko.md'), /^32\. \*\*0\.94, 보기 안내 글 다 보이기:\*\*/m);
  const ko = read('docs/try-it.ko.md'), en = read('docs/try-it.md');
  assert.match(ko, /### 폰에서 조작판 확인 \(0\.94\)/);
  assert.match(en, /### Checking the panel on a phone \(0\.94\)/);
  assert.ok(ko.indexOf('### 폰에서 조작판 확인') < ko.indexOf('## 컴퓨터에서'));
  assert.match(ko, /13\. \*\*보기 안내 글이 다 보인다 \(0\.94\):\*\*/);
  assert.match(en, /13\. \*\*The whole Look hint \(0\.94\):\*\*/);
});
