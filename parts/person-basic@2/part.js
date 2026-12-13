// Part: person (person-basic@2)
// The same walker as person-basic@1, with the same look settings, poses and things to hold, drawn with far fewer
// meshes (0.35). Every piece that moves together is one mesh: the body with its head, hair and hat, each thigh, each
// shin with its shoe, and each arm with its hand. The colors are painted on the corners of the pieces, so all people
// share one material. A crowd of people now costs about half as many draw calls as with person-basic@1.
// The engine moves it (travel 'foot'); pose() only sets the limbs.
export const meta = {
  name: 'person-basic',
  version: 2,
  kind: 'mover',
  travel: 'foot',
  speed: 0.6,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 700,
  params: {
    skin: { type: 'number', min: 0, max: 4, default: 1 },
    hair: { type: 'number', min: 0, max: 5, default: 0 },
    style: { type: 'number', min: 0, max: 2, default: 0 },
    top: { type: 'number', min: 0, max: 7, default: 0 },
    bottom: { type: 'number', min: 0, max: 4, default: 0 },
    hat: { type: 'number', min: 0, max: 2, default: 0 },
  },
};

const SKIN = ['#f1d3b8', '#e0b48f', '#c68f63', '#9a6646', '#6b4430'];
const HAIR = ['#2b2420', '#5a3b26', '#9a6a3e', '#d9b46a', '#8f8f8f', '#a8432e'];
const TOP = ['#3f6ea8', '#c8463b', '#4f8a5b', '#e2b23c', '#f4f2ec', '#6b4fa0', '#2b2f33', '#e07b39'];
const BOTTOM = ['#2f3b52', '#4a4a4a', '#7a5c3e', '#c9c1b0', '#1f2a24'];
const HAT = [null, '#c8463b', '#3f6ea8'];
const SHOE = '#2b2420';

const HIP = 0.32, THIGH = 0.15, SHIN = 0.15;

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

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const i = (v, n) => Math.max(0, Math.min(n - 1, Math.round(v)));
  const skin = SKIN[i(p.skin, 5)], hair = HAIR[i(p.hair, 6)], top = TOP[i(p.top, 8)], bottom = BOTTOM[i(p.bottom, 5)];
  const painted = mat('#ffffff', { vertexColors: true });
  const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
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
    hip.add(one([[box(0.07, THIGH + 0.01, 0.08, 0, -THIGH / 2, 0), bottom]]));
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    knee.add(one([[box(0.065, SHIN, 0.075, 0, -SHIN / 2, 0), bottom], [box(0.07, 0.035, 0.11, 0, -SHIN + 0.0175, 0.015), SHOE]]));
    hip.add(knee);
    body.add(hip);
    legs.push({ hip, knee });
  }
  // The body: torso, neck, head, hair and hat in one mesh
  const parts = [
    [box(0.17, 0.2, 0.1, 0, HIP + 0.095, 0), top],
    [box(0.05, 0.04, 0.05, 0, HIP + 0.21, 0), skin],
    [new THREE.IcosahedronGeometry(0.06, 1).translate(0, HIP + 0.275, 0), skin],
    [new THREE.SphereGeometry(0.064, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, HIP + 0.28, 0), hair],
  ];
  const style = i(p.style, 3);
  if (style === 1) parts.push([box(0.11, 0.12, 0.03, 0, HIP + 0.23, -0.05), hair]); // long hair down the back
  else if (style === 2) parts.push([new THREE.IcosahedronGeometry(0.03, 0).translate(0, HIP + 0.33, -0.045), hair]); // bun
  const hatKind = i(p.hat, 3);
  if (hatKind === 1) { // cap with a peak
    parts.push([new THREE.CylinderGeometry(0.058, 0.064, 0.04, 8).translate(0, HIP + 0.325, 0), HAT[1]]);
    parts.push([box(0.08, 0.01, 0.06, 0, HIP + 0.31, 0.07), HAT[1]]);
  } else if (hatKind === 2) { // knitted beanie
    parts.push([new THREE.SphereGeometry(0.066, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(0, HIP + 0.29, 0), HAT[2]]);
  }
  body.add(one(parts, true));
  // Arms hang from the shoulders: arm and hand in one mesh
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(sx * 0.11, HIP + 0.185, 0);
    sh.add(one([[box(0.05, 0.17, 0.06, 0, -0.085, 0), top], [box(0.045, 0.04, 0.05, 0, -0.185, 0), skin]]));
    body.add(sh);
    arms.push(sh);
  }
  // Things it can hold, in the right hand
  const letter = one([[box(0.08, 0.055, 0.012), '#f4f2ec']]);
  letter.position.set(0, -0.21, 0.035);
  letter.visible = false;
  arms[1].add(letter);
  const bag = one([[box(0.09, 0.1, 0.06), '#b98a56']]);
  bag.position.set(0, -0.24, 0);
  bag.visible = false;
  arms[1].add(bag);
  body.userData = { legs, arms, letter, bag };
  return body;
}

// s: { action: 'walk' | 'stand' | 'sit' | 'wait' | 'post', phase (walk cycle, radians), carry: null | 'letter' | 'bag' }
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
    a.rotation.x = sit ? -0.35 : action === 'post' && k === 1 ? -1.2 : swing * sgn * 0.8;
  });
  const c = s && s.carry;
  u.letter.visible = c === 'letter';
  u.bag.visible = c === 'bag';
  if (c === 'bag' && action !== 'post') u.arms[1].rotation.x = sit ? -0.35 : swing * 0.3;
  u.carry = c || null;
}
