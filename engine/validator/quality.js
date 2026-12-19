// Quality check (0.84): warnings, not failures. A part that passes the checks in validate.js can still look poor
// (one box, the wrong size, one color, dark at night). These look at the built part and say what to make better,
// each with a one-line fix, so a part made by any AI comes out close to the parts already here.
// Nothing here stops a part from loading; tools/check-part.mjs prints the warnings and writes them to report.json.
import { sizeCheck, partKind, CHART, metres } from '../core/sizes.js';
import { countTriangles } from './validate.js';

const hexOf = c => '#' + c.getHexString();
// Places people live, shop or learn in, and any part measured as a building: these light their windows at night
const LIT = ['home', 'shop', 'school'];

function defaults(meta) {
  return Object.fromEntries(Object.entries(meta.params || {}).map(([k, p]) => [k, p.default]));
}

// What a build looks like, for comparing two builds and for the warnings below
function look(THREE, obj) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj, true);
  const colors = new Set();
  let meshes = 0, shadows = 0, lights = 0;
  obj.traverse(o => {
    if (o.isLight) lights++;
    if (!o.isMesh || !o.geometry) return;
    meshes++;
    if (o.castShadow) shadows++;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m) continue;
      if (m.color && !m.vertexColors) colors.add(hexOf(m.color));
      if (m.vertexColors && o.geometry.attributes.color) {
        const a = o.geometry.attributes.color, c = new THREE.Color();
        for (let i = 0; i < a.count; i += Math.max(1, Math.floor(a.count / 64))) colors.add(hexOf(c.fromBufferAttribute(a, i)));
      }
    }
  });
  const size = { w: box.max.x - box.min.x, len: box.max.z - box.min.z, h: box.max.y };
  return { box, size, colors, meshes, shadows, lights, triangles: countTriangles(obj), key: '' };
}
const sig = l => [l.size.w, l.size.len, l.size.h].map(v => v.toFixed(3)).join(',') + `|${l.triangles}|${l.meshes}|${[...l.colors].sort().join(',')}`;

// How the part looks now: each mesh's materials (color, glow) and what is shown, and each light's strength
function lookNow(obj) {
  const out = [];
  obj.traverse(o => {
    out.push(o.visible ? 1 : 0);
    if (o.isLight) out.push(o.intensity);
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) out.push(m && m.color ? hexOf(m.color) + (m.emissive ? hexOf(m.emissive) + m.emissiveIntensity : '') + (m.opacity ?? '') : '');
  });
  return out.join('|');
}
// Does anything change from midday to the evening or the night? If not, the windows stay dark
function lightsUp(mod, obj) {
  mod.react(obj, { dayPhase: 'day', time: 12, season: 'summer', weather: 'clear' });
  const day = lookNow(obj);
  mod.react(obj, { dayPhase: 'dusk', time: 19 });
  if (lookNow(obj) !== day) return true;
  mod.react(obj, { dayPhase: 'night', time: 22 });
  return lookNow(obj) !== day;
}
// Is a param's name used anywhere in the part's code outside meta? (a param may only change tick or react)
function usedInCode(mod, k, src) {
  const code = typeof src === 'string' ? src.replace(/export\s+const\s+meta\s*=\s*\{[\s\S]*?\n\};/, '') : ['build', 'react', 'tick', 'pose'].map(f => (typeof mod[f] === 'function' ? String(mod[f]) : '')).join('\n');
  return new RegExp(`\\b${k}\\b`).test(code);
}

// Answers { warnings: [{ id, label, detail, fix }], facts } for a part that already passed validate.js.
// opts.src: the part's code, so a param used only in a helper function still counts as used
export function qualityCheck(THREE, mod, makeCtx, opts = {}) {
  const m = mod.meta;
  const warnings = [];
  const warn = (id, label, detail, fix) => warnings.push({ id, label, detail, fix });
  const kind = m.kind === 'mover' ? 'mover' : 'static';
  const [fw, fd] = m.footprint;
  const obj = mod.build(makeCtx('quality-a'), defaults(m));
  const l = look(THREE, obj);
  const r2 = v => Math.round(v * 100) / 100;

  // 1. Size against the size chart (by name, or by meta.sizeAs)
  const pk = partKind(m);
  if (pk.kind) {
    const sc = sizeCheck(m, { len: r2(l.size.len), h: r2(l.size.h) });
    for (const o of sc.off) {
      const what = o.what === 'h' ? 'height' : 'length';
      warn('size', 'Size chart', `${what} ${o.got} cells (${metres(o.got)} m); a ${pk.kind === 'storey' ? `${pk.floors}-floor building` : CHART[pk.kind].label} is ${o.want[0]}–${o.want[1]} cells`,
        o.what === 'h' ? `scale the part so its top is between ${o.want[0]} and ${o.want[1]} (docs/size-chart.md)` : `make it ${o.want[0]}–${o.want[1]} cells long along z (docs/size-chart.md)`);
    }
  } else if (!m.joins && !m.runway && !pk.free) {
    warn('sizeAs', 'Size chart', 'not checked: the engine does not know what kind of thing this is',
      `add sizeAs to meta, one of the size chart's kinds (for example 'car', 'tree' or 'building' with floors), so its size is checked`);
  }

  // 2. Does it fill its cells? A tiny thing in a big footprint leaves a bare patch and blocks cells for nothing
  if (kind === 'static' && !m.joins && !m.walkThrough && !m.runway && fw * fd >= 2) {
    const fill = (l.size.w * l.size.len) / (fw * fd);
    if (fill < 0.3) warn('fill', 'Fills its cells', `covers ${Math.round(fill * 100)}% of its ${fw}×${fd} cells`, 'make it wider and deeper, or give it a smaller footprint');
  }
  if (kind === 'mover' && m.travel !== 'foot' && fd >= 2 && l.size.len < fd * 0.5) {
    warn('fill', 'Fills its cells', `${r2(l.size.len)} cells long on a ${fd}-cell footprint`, `make it about ${fd} cells long along z, or shorten the footprint`);
  }

  // 3. Enough pieces to read as a thing, and not so many it is slow
  if (l.meshes < 3 && l.triangles < 200) warn('plain', 'Detail', `only ${l.meshes} piece${l.meshes === 1 ? '' : 's'}`, 'add the pieces that say what it is: a roof edge, windows, a door, wheels, a trunk and leaves');
  else if (l.triangles < 40 && fw * fd >= 2) warn('plain', 'Detail', `only ${l.triangles} triangles for ${fw}×${fd} cells`, 'add a few details (window frames, a step, a chimney, a rim)');
  if (l.meshes > 300) warn('pieces', 'Pieces', `${l.meshes} separate pieces`, 'use fewer, bigger pieces, or one InstancedMesh for repeated ones (posts, windows)');

  // 4. Colors: more than one, and mostly from the palette
  const colors = [...l.colors];
  if (colors.length === 1) warn('oneColor', 'Colors', 'everything is one color', "use two or three palette colors, for example ctx.mat('wall'), ctx.mat('roofRed'), ctx.mat('glass')");

  // 5. Shadows: a part with no shadow looks pasted on
  if (l.meshes && !l.shadows && l.size.h > 0.3) warn('shadow', 'Shadows', 'no piece casts a shadow', 'set castShadow = true on the big pieces (walls, body, trunk)');

  // 6. Buildings light up at night
  const lived = Array.isArray(m.does) && m.does.some(d => LIT.includes(d));
  const building = lived || pk.kind === 'storey';
  if (kind === 'static' && building) {
    const listens = m.listens || [];
    if (!listens.includes('dayPhase') && !listens.includes('time')) warn('night', 'At night', 'the windows stay dark at night', "listen to 'dayPhase' and switch the window material to ctx.mat('glassLit') at dusk and night in react");
    else if (typeof mod.react === 'function' && !lightsUp(mod, obj)) warn('night', 'At night', 'nothing changes when night comes', "in react, switch windows to ctx.mat('glassLit') when dayPhase is 'dusk' or 'night'");
  }

  // 7. Every param changes something
  for (const [k, p] of Object.entries(m.params || {})) {
    if (p.min === p.max) continue;
    const lo = look(THREE, mod.build(makeCtx('quality-lo'), { ...defaults(m), [k]: p.min }));
    const hi = look(THREE, mod.build(makeCtx('quality-lo'), { ...defaults(m), [k]: p.max }));
    if (sig(lo) === sig(hi) && !usedInCode(mod, k, opts.src)) warn('param', 'Params', `${k} changes nothing between ${p.min} and ${p.max}`, `use params.${k} in build, or take it out of meta.params`);
  }

  obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  return { warnings, facts: { pieces: l.meshes, triangles: l.triangles, colors: colors.length, size: { w: r2(l.size.w), len: r2(l.size.len), h: r2(l.size.h) }, kind: pk.kind ? (pk.kind === 'storey' ? `building, ${pk.floors} floor${pk.floors > 1 ? 's' : ''}` : CHART[pk.kind].label) : null } };
}
