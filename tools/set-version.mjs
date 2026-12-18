// Sets the engine's version everywhere it is written (0.41): engine/version.js, package.json, the title and
// search text in index.html, the version line of both READMEs, and the desktop app's package.json (0.67).
//   node tools/set-version.mjs 0.42.0
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const full = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(full || '')) { console.error('usage: node tools/set-version.mjs <major.minor.patch>'); process.exit(1); }
const short = full.split('.').slice(0, 2).join('.');
const edit = (file, pairs) => {
  const p = join(root, file);
  let s = readFileSync(p, 'utf8');
  for (const [re, to] of pairs) {
    if (!re.test(s)) { console.error(`${file}: nothing matched ${re}`); process.exit(1); }
    s = s.replace(re, to);
  }
  writeFileSync(p, s);
  console.log(`ok ${file}`);
};
edit('engine/version.js', [[/VERSION = '[^']*'/, `VERSION = '${full}'`]]);
edit('package.json', [[/"version": "[^"]*"/, `"version": "${full}"`]]);
edit('index.html', [[/<title>Diorama Engine v[\d.]+<\/title>/, `<title>Diorama Engine v${short}</title>`],
  [/content="Diorama Engine v[\d.]+ /, `content="Diorama Engine v${short} `]]);
edit('README.md', [[/^Version [\d.]+\./m, `Version ${short}.`]]);
edit('README.ko.md', [[/^버전 [\d.]+\./m, `버전 ${short}.`]]);
edit('desktop/package.json', [[/"version": "[^"]*"/, `"version": "${full}"`]]); // the desktop app (0.67)
