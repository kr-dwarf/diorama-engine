// Part: pilot (pilot@1)
// A person at work as an airline pilot: a dark navy uniform jacket with light cuff stripes, a white shirt and a plain
// tie, and a peaked cap with a white top. No wings badge, crest, name tag or lettering. At work they carry a small
// dark flight bag. In working hours they go to an airport terminal and work inside.
export const meta = {
  name: 'pilot',
  version: 1,
  kind: 'mover',
  travel: 'foot',
  speed: 0.6,
  job: 'pilot',
  footprint: [1, 1],
  maxHeight: 0.85,
  budget: 900,
  params: {
    skin: { type: 'number', min: 0, max: 4, default: 1 },
    hair: { type: 'number', min: 0, max: 5, default: 0 },
    style: { type: 'number', min: 0, max: 2, default: 0 },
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

const NAVY = '#1f2a40';
function look() { return { top: NAVY, sleeve: NAVY, bottom: NAVY, shoe: '#1d1d1f', armBand: '#d9c890', tallHat: true }; }
function dress(K, parts) {
  const { box, cyl, HIP } = K;
  parts.push([box(0.06, 0.16, 0.012, 0, HIP + 0.115, 0.051), '#eef1f4']); // white shirt between the jacket's fronts
  parts.push([box(0.016, 0.12, 0.013, 0, HIP + 0.12, 0.053), '#1d1d1f']); // plain dark tie
  parts.push([cyl(0.064, 0.06, 0.035, 0, HIP + 0.33, 0), NAVY]); // peaked cap with a white top
  parts.push([cyl(0.068, 0.068, 0.012, 0, HIP + 0.352, 0), '#f1efe8']);
  parts.push([box(0.09, 0.01, 0.06, 0, HIP + 0.31, 0.075), '#1d1d1f']);
}
// A small dark flight bag, carried by its handle at work
function tool(K) { return [[K.box(0.1, 0.08, 0.05, 0, -0.25, 0), '#2b2d31'], [K.box(0.04, 0.03, 0.01, 0, -0.2, 0), '#2b2d31']]; }
function atWork(arms) { arms[1].rotation.x = 0; arms[0].rotation.x = 0; }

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
  const tp = tool(K);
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
