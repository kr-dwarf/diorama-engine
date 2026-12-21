// Release helpers for the Windows app (0.95), used by .github/workflows/windows-app.yml.
//   node tools/release.mjs check [v0.95.0]   every version agrees (and with the tag, when one is given)
//   node tools/release.mjs notes 0.95.1       prints that version's part of CHANGELOG.md, with the earlier patches of
//                                             the same minor version (0.95.0) under it, for the release page
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(root, f), 'utf8');

// The problems that should stop a release, as plain lines; none means it is fine.
export function checkVersions(tag = '') {
  const why = [];
  const engine = (read('engine/version.js').match(/VERSION = '([^']+)'/) || [])[1];
  const pkg = JSON.parse(read('package.json')).version;
  const app = JSON.parse(read('desktop/package.json')).version;
  if (!/^\d+\.\d+\.\d+$/.test(engine || '')) why.push(`engine/version.js has no version (${engine})`);
  if (pkg !== engine) why.push(`package.json is ${pkg}, engine/version.js is ${engine}`);
  if (app !== engine) why.push(`desktop/package.json is ${app}, engine/version.js is ${engine}`);
  if (!changelogPart(engine)) why.push(`CHANGELOG.md has no "## ${engine} " heading`);
  if (tag && tag !== `v${engine}`) why.push(`the tag is ${tag}, but the version is ${engine} (the tag should be v${engine})`);
  return why;
}

// That version's heading and text in CHANGELOG.md, up to the next version's heading.
export function changelogPart(version, text = read('CHANGELOG.md')) {
  const lines = text.split('\n');
  const start = lines.findIndex(l => l.startsWith(`## ${version} `));
  if (start < 0) return '';
  let end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  if (end < 0) end = lines.length;
  return lines.slice(start, end).join('\n').trim();
}

// 0.95.1: a fix release also carries what came with its minor version, newest first (0.95.1, then 0.95.0).
export function releaseNotes(version, text = read('CHANGELOG.md')) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version || '');
  if (!m || !changelogPart(version, text)) return '';
  const parts = [];
  for (let p = Number(m[3]); p >= 0; p--) {
    const part = changelogPart(`${m[1]}.${m[2]}.${p}`, text);
    if (part) parts.push(part);
  }
  return parts.join('\n\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'check') {
    const why = checkVersions(arg || '');
    for (const w of why) console.error(w);
    if (why.length) process.exit(1);
    console.log('ok: every version agrees');
  } else if (cmd === 'notes') {
    const part = releaseNotes(arg);
    if (!part) { console.error(`CHANGELOG.md has no "## ${arg} " heading`); process.exit(1); }
    console.log(part);
  } else {
    console.error('usage: node tools/release.mjs check [vX.Y.Z] | notes X.Y.Z');
    process.exit(1);
  }
}
