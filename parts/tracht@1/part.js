// Part: person in Alpine tracht (tracht@1)
// A person in Alpine traditional dress. With cut 0: a dirndl, a white blouse with puffed sleeves, a laced bodice, a
// full skirt to mid-calf and an apron. With cut 1: leather shorts (lederhosen) with braces over a white shirt, and
// knee socks. Four color sets (tone). Skin and hair are chosen apart from the clothes. Walks, sits and goes about like
// any person.
export const meta = {
  name: 'tracht',
  version: 1,
  kind: 'mover',
  travel: 'foot',
  speed: 0.6,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 900,
  params: {
    skin: { type: 'number', min: 0, max: 4, default: 1 },
    hair: { type: 'number', min: 0, max: 5, default: 0 },
    style: { type: 'number', min: 0, max: 2, default: 0 },
    tone: { type: 'number', min: 0, max: 3, default: 0 },
    cut: { type: 'number', min: 0, max: 1, default: 0 },
  },
};

// Any skin and any hair go with any clothes: the clothes say nothing about who wears them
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

const TONES = [['#2f5a3a', '#c8463b', '#f4f2ec'], ['#2f3f6a', '#6a8fc0', '#f6e9c8'], ['#7a2e3a', '#2f3f6a', '#f2d6dc'], ['#3a3530', '#4f8a5b', '#e8dcc0']];
function look(p, i, K) {
  const [bodice, skirtC, apron] = TONES[i(p.tone, 4)];
  const cut = i(p.cut, 2);
  if (cut === 1) return { top: '#f4f2ec', sleeve: '#f4f2ec', thigh: '#6a4a2e', shin: '#e9e4d6', shoe: '#3a2a20', cut, bodice };
  return { top: '#f4f2ec', sleeve: '#f4f2ec', cuff: bodice, thigh: skirtC, shin: '#f4f2ec', shoe: '#2b2420', cut, bodice, apron,
    skirt: K => ({ top: K.HIP + 0.0, bottom: K.HIP - 0.2, pieces: [[K.cyl(0.09, 0.12, 0.2, 0, K.HIP - 0.1, 0, 12), skirtC], [K.box(0.1, 0.19, 0.012, 0, 0, 0).rotateX(-0.14).translate(0, K.HIP - 0.095, 0.108), apron]] }) };
}
function dress(K, parts, L) {
  const { box, HIP } = K;
  if (L.cut === 1) {
    parts.push([box(0.172, 0.05, 0.102, 0, HIP + 0.01, 0), '#6a4a2e']); // top of the shorts
    for (const x of [-0.04, 0.04]) {
      parts.push([box(0.018, 0.17, 0.012, x, HIP + 0.11, 0.052), '#6a4a2e']); // braces, front
      parts.push([box(0.018, 0.17, 0.012, x, HIP + 0.11, -0.052), '#6a4a2e']); // and back
    }
    parts.push([box(0.1, 0.03, 0.014, 0, HIP + 0.14, 0.054), '#6a4a2e']); // cross piece
    return;
  }
  parts.push([box(0.175, 0.13, 0.105, 0, HIP + 0.065, 0), L.bodice]); // laced bodice
  for (const y of [0.04, 0.07, 0.1]) parts.push([box(0.04, 0.008, 0.012, 0, HIP + y, 0.054), '#e9e4d6']); // lacing
}

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const i = (v, n) => Math.max(0, Math.min(n - 1, Math.round(v)));
  const skin = SKIN[i(p.skin, 5)], hair = HAIR[i(p.hair, 6)];
  const painted = mat('#ffffff', { vertexColors: true });
  const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const cyl = (r0, r1, h, x, y, z, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
  const K = { THREE, box, cyl, HIP, NECK, HEAD, skin, hair };
  const L = look(p, i, K);
  const one = (pieces, shadow = false) => {
    const m = new THREE.Mesh(joined(THREE, pieces), painted);
    m.castShadow = shadow;
    return m;
  };
  const body = new THREE.Group();
  // Legs: hip -> thigh, knee -> shin and shoe
  const legs = [];
  const boot = L.boot || 0.035;
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.045, HIP, 0);
    hip.add(one([[box(0.07, THIGH + 0.01, 0.08, 0, -THIGH / 2, 0), L.thigh]]));
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    knee.add(one([[box(0.065, SHIN, 0.075, 0, -SHIN / 2, 0), L.shin], [box(0.07, boot, 0.11, 0, -SHIN + boot / 2, 0.015), L.shoe]]));
    hip.add(knee);
    body.add(hip);
    legs.push({ hip, knee });
  }
  // The body: torso, neck, head, hair and the clothes' own pieces, in one mesh
  const parts = [
    [box(0.17, 0.2, 0.1, 0, HIP + 0.095, 0), L.top],
    [box(0.05, 0.04, 0.05, 0, NECK, 0), skin],
    [new THREE.IcosahedronGeometry(0.06, 1).translate(0, HEAD, 0), skin],
    [new THREE.SphereGeometry(0.064, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, HIP + 0.28, 0), hair],
  ];
  const style = i(p.style, 3);
  if (style === 1) parts.push([box(0.11, 0.12, 0.03, 0, HIP + 0.23, -0.05), hair]); // long hair down the back
  else if (style === 2) parts.push([new THREE.IcosahedronGeometry(0.03, 0).translate(0, HIP + 0.33, -0.045), hair]); // bun
  dress(K, parts, L);
  body.add(one(parts, true));
  // A skirt or a long robe hangs from its own top edge, so it can fold up when the person sits
  let skirt = null;
  const sk = L.skirt && L.skirt(K, L);
  if (sk) {
    for (const [g] of sk.pieces) g.translate(0, -sk.top, 0);
    skirt = one(sk.pieces, true);
    skirt.position.y = sk.top;
    skirt.userData = { fold: Math.max(0.2, (sk.top - HIP + 0.03) / (sk.top - sk.bottom)) };
    body.add(skirt);
  }
  // Arms hang from the shoulders: sleeve and hand in one mesh
  const arms = [];
  const sw = L.sleeveW || 0.05, sd = L.sleeveD || 0.06;
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(sx * 0.11, HIP + 0.185, 0);
    const arm = [[box(sw, 0.17, sd, 0, -0.085, 0), L.sleeve], [box(0.045, 0.04, 0.05, 0, -0.185, 0), skin]];
    if (L.cuff) arm.push([box(sw + 0.004, 0.02, sd + 0.004, 0, -0.16, 0), L.cuff]);
    sh.add(one(arm));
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
  body.userData = { legs, arms, letter, bag, skirt };
  return body;
}

// s: { action: 'walk' | 'stand' | 'sit' | 'wait' | 'post', phase (walk cycle, radians), carry: null | 'letter' | 'bag' }
export function pose(obj, s) {
  const u = obj.userData;
  if (!u || !u.legs) return;
  const action = s && s.action, ph = (s && Number.isFinite(s.phase)) ? s.phase : 0;
  const long = !!(u.skirt && u.skirt.userData.fold < 0.6);
  // A long skirt or robe takes shorter steps
  const swing = action === 'walk' ? Math.sin(ph) * (long ? 0.3 : 0.5) : 0;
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
  if (u.skirt) u.skirt.scale.y = sit ? u.skirt.userData.fold : 1;
  const c = s && s.carry;
  u.letter.visible = c === 'letter';
  u.bag.visible = c === 'bag';
  if (c === 'bag' && action !== 'post') u.arms[1].rotation.x = sit ? -0.35 : swing * 0.3;
  u.carry = c || null;
}
