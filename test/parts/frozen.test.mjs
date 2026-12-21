// Parts listed in parts/frozen.json must not change. To change one, publish a new version (name@2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { root } from '../headless.mjs';

const frozen = JSON.parse(readFileSync(resolve(root, 'parts/frozen.json'), 'utf8'));
for (const [ref, hash] of Object.entries(frozen.parts)) {
  test(`frozen ${ref} is unchanged`, () => {
    const src = readFileSync(resolve(root, 'parts', ref, 'part.js'), 'utf8').replace(/\r\n?/g, '\n');
    assert.equal(createHash('sha256').update(src).digest('hex'), hash, `${ref} changed; make ${ref.split('@')[0]}@${Number(ref.split('@')[1]) + 1} instead`);
  });
}
