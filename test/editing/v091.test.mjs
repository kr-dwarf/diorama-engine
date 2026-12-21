// 0.91: from his phone test of 0.90. See inside, Festival and Who goes where each get a line of their own under the
// clock, so they no longer sit on the clock or run off the edge; the list of what the scene holds under Ground and
// examples is gone (on a phone it ran one letter to a line).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { root } from '../headless.mjs';

const read = p => readFileSync(resolve(root, p), 'utf8');

test('the clock row keeps the clock and slider on one line and puts each chip on a line of its own', () => {
  const css = read('app/app.css');
  assert.match(css, /\.row\.time \{ flex-wrap: wrap; \}/);
  assert.match(css, /\.row\.time #slider \{ order: 1; \}/);
  assert.match(css, /\.row\.time \.inside, \.row\.time \.festival, \.row\.time \.routes \{ order: 2; flex: 1 1 100%; \}/);
  const html = read('index.html');
  const row = html.slice(html.indexOf('<section class="row time">'), html.indexOf('</section>', html.indexOf('<section class="row time">')));
  for (const id of ['play', 'hm', 'inside', 'festival', 'routes', 'slider']) assert.match(row, new RegExp(`id="${id}"`), id);
});

test('the list of what the scene holds is gone from the page', () => {
  assert.doesNotMatch(read('index.html'), /id="count"/);
  assert.doesNotMatch(read('app/app.js'), /\$\('count'\)/);
});
