// The engine's version, kept in this one place (0.41). The page title and the UI read it from here;
// `node tools/set-version.mjs <x.y.z>` writes it into package.json, index.html and the READMEs, and
// test/core/version.test.mjs fails if any of them disagree.
export const VERSION = '0.95.0';
export const VERSION_SHORT = VERSION.split('.').slice(0, 2).join('.');
