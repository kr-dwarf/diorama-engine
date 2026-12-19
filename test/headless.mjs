// Runs the engine in Node without a browser or WebGL: just enough of window/document/canvas,
// a renderer that draws nothing, and fetch that reads local files.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { register } from 'node:module';

register('./three-hooks.mjs', import.meta.url);

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const doc = { baseURI: pathToFileURL(root + '/').href, addEventListener() {}, removeEventListener() {} };
globalThis.window ??= { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} };
globalThis.document ??= doc;
globalThis.ResizeObserver ??= class { observe() {} };
globalThis.requestAnimationFrame = () => 0;
globalThis.fetch = async url => {
  const p = fileURLToPath(url);
  return { ok: existsSync(p), status: existsSync(p) ? 200 : 404, text: async () => readFileSync(p, 'utf8'), json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};

const canvas = {
  clientWidth: 800, clientHeight: 600, style: {}, ownerDocument: globalThis.document,
  addEventListener() {}, removeEventListener() {}, setPointerCapture() {}, releasePointerCapture() {},
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
  getRootNode() { return globalThis.document; },
};
const renderer = { setPixelRatio() {}, shadowMap: {}, setSize() {}, render() {} };

const { createEngine } = await import(pathToFileURL(resolve(root, 'engine/core/engine.js')).href);
export function makeEngine(extra = {}) { return createEngine(canvas, { renderer, ...extra }); }
// 0.90: the examples that grew (airport, army base, fantasy glade, world square, city hall square, small town, theme
// city) are kept as they were in test/fixtures/scenes-0.89, so the tests that check the engine still moves, draws and
// chooses exactly as before go on reading the same scenes. readExample reads the example as it is now.
export const OLD_SCENES = resolve(root, 'test/fixtures/scenes-0.89');
export function readScene(name) {
  const old = resolve(OLD_SCENES, `${name}.scene.json`);
  return JSON.parse(readFileSync(existsSync(old) ? old : resolve(root, `scenes/${name}.scene.json`), 'utf8'));
}
export function readExample(name) { return JSON.parse(readFileSync(resolve(root, `scenes/${name}.scene.json`), 'utf8')); }
