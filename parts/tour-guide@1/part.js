// Part: tour-guide (tour-guide@1)
// A person at work as a tour guide: a short jacket in a bright colour over a plain shirt, light trousers, walking
// shoes, a soft cap and a little shoulder bag. No badge, name tag, logo or lettering. At work they stand at the front
// corner of a landmark, facing the visitors, holding a furled umbrella high so the group can find them, and now and
// then turn the other arm out toward the sight.
export const meta = {
  name: 'tour-guide',
  version: 1,
  kind: 'mover',
  travel: 'foot',
  speed: 0.65,
  job: 'guide',
  footprint: [1, 1],
  maxHeight: 1.05,
  budget: 900,
  params: {
    skin: { type: 'number', min: 0, max: 4, default: 1 },
    hair: { type: 'number', min: 0, max: 5, default: 0 },
    style: { type: 'number', min: 0, max: 2, default: 0 },
    tone: { type: 'number', min: 0, max: 2, default: 0 },
  },
};

const SKIN = ['#f1d3b8', '#e0b48f', '#c68f63', '#9a6646', '#6b4430'];
const HAIR = ['#2b2420', '#5a3b26', '#9a6a3e', '#d9b46a', '#8f8f8f', '#a8432e'];
const HIP = 0.32, THIGH = 0.15, SHIN = 0.15, NECK = HIP + 0.21, HEAD = HIP + 0.275;

// Join pieces into one geometry, each piece painted its own color on its corners
function joined(THREE, pieces) {
  const flat = pieces.map(([g, c]) => [g.index ? g.toNonIndexed() : g, new THREE.Color(c)]);
  const n = flat.reduce((s, [g]) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const [g, c] of flat) {
    const k = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    for (let v = 0; v < k; v++) { col[(o + v) * 3] = c.r; col[(o + v) * 3 + 1] = c.g; col[(o + v) * 3 + 2] = c.b; }
    o += k;
  }
  for (const [g] of pieces) g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

// tone: the jacket, 0 orange, 1 teal, 2 red; the umbrella matches it
const TONES = [['#e07b2e', '#d9d2c0', '#e8a43c'], ['#2c8c88', '#cfd3cf', '#3fb3a8'], ['#c4423a', '#d6cfbd', '#e06a5a']];
function look(p, i) { const [top, bottom, brolly] = TONES[i(p.tone, 3)]; return { top, sleeve: top, bottom, shoe: '#6b5a48', brolly, tallHat: true }; }
function dress(K, parts, L) {
  const { box, THREE, HIP } = K;
  parts.push([box(0.06, 0.15, 0.012, 0, HIP + 0.11, 0.051), '#f1efe8']); // the shirt showing down the front
  parts.push([box(0.02, 0.2, 0.012, 0.045, HIP + 0.12, 0.053), '#5a4a3a']); // the bag's strap
  parts.push([box(0.07, 0.06, 0.035, -0.095, HIP + 0.02, 0.02), '#5a4a3a']); // the little bag at the hip
  parts.push([new THREE.SphereGeometry(0.068, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(0, HIP + 0.295, 0), L.top]); // soft cap
  parts.push([box(0.08, 0.012, 0.06, 0, HIP + 0.3, 0.06), L.top]); // its peak
}
// A furled umbrella, held up by its handle
function tool(K, L) {
  const { cyl, along, THREE } = K;
  return [
    [along(cyl(0.007, 0.007, 0.34, 0, 0, 0, 5), 0, 0.15), '#3a332c'],
    [along(new THREE.ConeGeometry(0.025, 0.2, 6).rotateX(Math.PI), 0, 0.2), L.brolly],
    [along(cyl(0.012, 0.012, 0.03, 0, 0, 0, 6), 0, 0.33), '#3a332c'],
  ];
}
// Umbrella raised high and swaying a little; the other arm turns out toward the sight now and then
function atWork(arms, ph) {
  arms[1].rotation.x = -2.9;
  arms[1].rotation.z = Math.sin(ph * 0.5) * 0.12;
  const point = Math.sin(ph * 0.21) > 0.3;
  arms[0].rotation.x = point ? -1.3 : 0;
  arms[0].rotation.z = point ? -0.9 : 0;
}

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const i = (v, n) => Math.max(0, Math.min(n - 1, Math.round(v)));
  const skin = SKIN[i(p.skin, 5)], hair = HAIR[i(p.hair, 6)];
  const L = look(p, i);
  const painted = mat('#ffffff', { vertexColors: true });
  const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const cyl = (r0, r1, h, x, y, z, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
  // A tool's piece, d along a line from the hand that leans b forward from straight down
  const along = (g, b, d) => g.rotateX(-b).translate(0, -0.185 - Math.cos(b) * d, Math.sin(b) * d);
  const K = { THREE, box, cyl, along, HIP, NECK, HEAD, skin, hair };
  const one = (pieces, shadow = false) => {
    const m = new THREE.Mesh(joined(THREE, pieces), painted);
    m.castShadow = shadow;
    return m;
  };
  const body = new THREE.Group();
  // Legs: hip -> thigh, knee -> shin and shoe
  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.045, HIP, 0);
    hip.add(one([[box(0.07, THIGH + 0.01, 0.08, 0, -THIGH / 2, 0), L.bottom]]));
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    knee.add(one([[box(0.065, SHIN, 0.075, 0, -SHIN / 2, 0), L.bottom], [box(0.07, L.boot || 0.035, 0.11, 0, -SHIN + (L.boot || 0.035) / 2, 0.015), L.shoe]]));
    hip.add(knee);
    body.add(hip);
    legs.push({ hip, knee });
  }
  // The body: torso, neck, head, hair, the uniform's own pieces and the hat, in one mesh
  const parts = [
    [box(0.17, 0.2, 0.1, 0, HIP + 0.095, 0), L.top],
    [box(0.05, 0.04, 0.05, 0, NECK, 0), skin],
    [new THREE.IcosahedronGeometry(0.06, 1).translate(0, HEAD, 0), skin],
    [new THREE.SphereGeometry(0.064, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, HIP + 0.28, 0), hair],
  ];
  const style = i(p.style, 3);
  if (style === 1) parts.push([box(0.11, 0.12, 0.03, 0, HIP + 0.23, -0.05), hair]); // long hair down the back
  else if (style === 2 && !L.tallHat) parts.push([new THREE.IcosahedronGeometry(0.03, 0).translate(0, HIP + 0.33, -0.045), hair]); // bun
  dress(K, parts, L);
  body.add(one(parts, true));
  // Arms hang from the shoulders: sleeve and hand in one mesh, with any bands on the sleeve
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(sx * 0.11, HIP + 0.185, 0);
    const arm = [[box(0.05, 0.17, 0.06, 0, -0.085, 0), L.sleeve || L.top], [box(0.045, 0.04, 0.05, 0, -0.185, 0), skin]];
    if (L.armBand) arm.push([box(0.056, 0.022, 0.066, 0, -0.12, 0), L.armBand]);
    sh.add(one(arm));
    body.add(sh);
    arms.push(sh);
  }
  // Things it can hold, in the right hand: a letter, a shopping bag, and the tool of the job, held at work
  const letter = one([[box(0.08, 0.055, 0.012), '#f4f2ec']]);
  letter.position.set(0, -0.21, 0.035);
  letter.visible = false;
  arms[1].add(letter);
  const bag = one([[box(0.09, 0.1, 0.06), '#b98a56']]);
  bag.position.set(0, -0.24, 0);
  bag.visible = false;
  arms[1].add(bag);
  const tp = tool(K, L);
  let held = null;
  if (tp) {
    held = one(tp);
    held.visible = false;
    arms[1].add(held);
  }
  body.userData = { legs, arms, letter, bag, tool: held };
  return body;
}

// s: { action: 'walk' | 'stand' | 'sit' | 'wait' | 'post' | 'work', phase (radians), carry: null | 'letter' | 'bag' | ... }
export function pose(obj, s) {
  const u = obj.userData;
  if (!u || !u.legs) return;
  const action = s && s.action, ph = (s && Number.isFinite(s.phase)) ? s.phase : 0;
  const swing = action === 'walk' ? Math.sin(ph) * 0.5 : 0;
  const sit = action === 'sit';
  u.legs.forEach((l, k) => {
    const sgn = k ? -1 : 1;
    l.hip.rotation.x = sit ? -1.45 : swing * sgn;
    l.knee.rotation.x = sit ? 1.2 : (action === 'walk' ? Math.max(0, -Math.sin(ph) * sgn) * 0.6 : 0);
  });
  u.arms.forEach((a, k) => {
    const sgn = k ? 1 : -1;
    a.rotation.z = 0;
    a.rotation.x = sit ? -0.35 : action === 'post' && k === 1 ? -1.2 : swing * sgn * 0.8;
  });
  const work = action === 'work';
  if (work) atWork(u.arms, ph);
  const c = s && s.carry;
  u.letter.visible = c === 'letter';
  u.bag.visible = c === 'bag' && !work;
  if (u.tool) u.tool.visible = work && c !== 'letter';
  if (c === 'bag' && action !== 'post' && !work) u.arms[1].rotation.x = sit ? -0.35 : swing * 0.3;
  u.carry = c || null;
}
