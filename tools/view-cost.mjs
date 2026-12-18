// What the graphics card is asked to draw (0.39), without a browser: node tools/view-cost.mjs [scene.json ...] [--light]
// Opens each example scene (or the files you name) and two big towns, looks at each from three places (the whole
// ground, half way in, and close to a street) and prints, with leaving out what is too small or off screen turned off
// and on, the meshes drawn, the copies in them and their triangles. It counts the picture pass only; the shadow pass
// draws about the same again. It does not time anything: a weak laptop's graphics is what feels the difference.
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../test/headless.mjs';
import { bigTown } from './profile.mjs';

// Three looks: the whole ground, five zoom steps in, and ten steps in, a little lower
export const VIEWS = [['whole', null], ['half', { zoom: 5 }], ['street', { zoom: 10, tilt: -15 }]];
export async function costs(scene, opts = {}) {
  const e = makeEngine(opts);
  await e.loadScene(scene);
  e.step(1);
  const out = {};
  for (const [name, move] of VIEWS) {
    e.fitCamera();
    if (move) e.nudgeCamera(move, { now: true });
    e.setTrim(false);
    const off = e.viewCost();
    e.setTrim(true);
    const on = e.viewCost();
    // 0.79: how many parts (on their own or copies drawn together) are drawn from a rough copy in this look (0.64)
    out[name] = { off, on, rough: e.trimView().rough + (e.drawStats().far || 0) };
  }
  return out;
}

// Run as a command (not when a test imports VIEWS and costs)
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const light = args.includes('--light');
  const files = args.filter(a => !a.startsWith('--'));
  const list = files.length ? files.map(f => [basename(f, '.scene.json'), JSON.parse(readFileSync(f, 'utf8'))])
    : readdirSync(join(root, 'scenes')).filter(f => f.endsWith('.scene.json')).sort()
      .map(f => [basename(f, '.scene.json'), JSON.parse(readFileSync(join(root, 'scenes', f), 'utf8'))]);
  if (!files.length) list.push(['big town 200', bigTown(200, 2500, 1400)], ['big town 400', bigTown(400, 10000, 4000)]);

  const k = n => (n >= 10000 ? `${Math.round(n / 1000)}k` : String(n));
  console.log(`${light ? 'light mode, ' : ''}meshes / copies / triangles drawn, everything -> with small and off-screen left out`);
  let sumOff = 0, sumOn = 0;
  for (const [name, scene] of list) {
    const c = await costs(scene, { light });
    const row = VIEWS.map(([v]) => {
      const { off, on } = c[v];
      sumOff += off.triangles; sumOn += on.triangles;
      return `${v} ${off.calls}/${k(off.copies)}/${k(off.triangles)} -> ${on.calls}/${k(on.copies)}/${k(on.triangles)}`;
    });
    console.log(`${name.padEnd(18)} ${row.join('   ')}`);
  }
  console.log(`triangles in all: ${k(sumOff)} -> ${k(sumOn)} (${Math.round(100 - 100 * sumOn / Math.max(1, sumOff))}% fewer)`);
}
