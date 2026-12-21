// 0.41: the version is kept in engine/version.js; everything else that shows it must agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const { VERSION, VERSION_SHORT } = await import(pathToFileURL(join(root, 'engine/version.js')).href);
const read = f => readFileSync(join(root, f), 'utf8');

test('package.json, index.html and both READMEs show the version from engine/version.js', () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(read('package.json')).version, VERSION);
  const html = read('index.html');
  assert.ok(html.includes(`<title>Diorama Engine v${VERSION_SHORT}</title>`), 'index.html title');
  assert.ok(html.includes(`content="Diorama Engine v${VERSION_SHORT} `), 'index.html search text');
  assert.match(read('README.md'), new RegExp(`^Version ${VERSION_SHORT.replace('.', '\\.')}\\.`, 'm'));
  assert.match(read('README.ko.md'), new RegExp(`^버전 ${VERSION_SHORT.replace('.', '\\.')}\\.`, 'm'));
  assert.ok(read('CHANGELOG.md').includes(`## ${VERSION} `), 'the changelog has this version');
});

test('the UI title and the engine read the same version', async () => {
  assert.equal(makeEngine().version, VERSION);
  const i18n = read('app/i18n.js');
  assert.ok(!/v0\.\d+'/.test(i18n), 'no version typed into the UI text');
});
