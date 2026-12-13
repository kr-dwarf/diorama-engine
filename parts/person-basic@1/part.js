// Part: person (person-basic@1)
// A walker, about 0.68 cells tall (a cell is about 2.5 m). Skin, hair, hair style, top, bottom and hat are params,
// so a look can be designed, saved and placed again. Hips and knees bend, so the same figure walks, stands and sits.
// It can hold a letter or a shopping bag. The engine moves it (travel 'foot'); pose() only sets the limbs.
export const meta = {
  name: 'person-basic',
  version: 1,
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

const HIP = 0.32, THIGH = 0.15, SHIN = 0.15;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const i = (v, n) => Math.max(0, Math.min(n - 1, Math.round(v)));
  const skin = mat(SKIN[i(p.skin, 5)]), hair = mat(HAIR[i(p.hair, 6)]);
  const top = mat(TOP[i(p.top, 8)]), bottom = mat(BOTTOM[i(p.bottom, 5)]), shoe = mat('#2b2420');
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const body = new THREE.Group();
  // Legs: hip -> thigh -> knee -> shin and shoe
  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.045, HIP, 0);
    const thigh = box(0.07, THIGH + 0.01, 0.08, bottom);
    thigh.position.y = -THIGH / 2;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    const shin = box(0.065, SHIN, 0.075, bottom);
    shin.position.y = -SHIN / 2;
    knee.add(shin);
    const foot = box(0.07, 0.035, 0.11, shoe);
    foot.position.set(0, -SHIN + 0.0175, 0.015);
    knee.add(foot);
    hip.add(knee);
    body.add(hip);
    legs.push({ hip, knee });
  }
  const torso = box(0.17, 0.2, 0.1, top);
  torso.position.y = HIP + 0.095;
  torso.castShadow = true;
  body.add(torso);
  const neck = box(0.05, 0.04, 0.05, skin);
  neck.position.y = HIP + 0.21;
  body.add(neck);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), skin);
  head.position.y = HIP + 0.275;
  head.castShadow = true;
  body.add(head);
  const style = i(p.style, 3);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  cap.position.y = HIP + 0.28;
  body.add(cap);
  if (style === 1) { // long hair down the back
    const back = box(0.11, 0.12, 0.03, hair);
    back.position.set(0, HIP + 0.23, -0.05);
    body.add(back);
  } else if (style === 2) { // bun
    const bun = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), hair);
    bun.position.set(0, HIP + 0.33, -0.045);
    body.add(bun);
  }
  const hatKind = i(p.hat, 3);
  if (hatKind === 1) { // cap with a peak
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.04, 8), mat(HAT[1]));
    crown.position.y = HIP + 0.325;
    body.add(crown);
    const peak = box(0.08, 0.01, 0.06, mat(HAT[1]));
    peak.position.set(0, HIP + 0.31, 0.07);
    body.add(peak);
  } else if (hatKind === 2) { // knitted beanie
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.066, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(HAT[2]));
    beanie.position.y = HIP + 0.29;
    body.add(beanie);
  }
  // Arms hang from the shoulders
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(sx * 0.11, HIP + 0.185, 0);
    const arm = box(0.05, 0.17, 0.06, top);
    arm.position.y = -0.085;
    sh.add(arm);
    const hand = box(0.045, 0.04, 0.05, skin);
    hand.position.y = -0.185;
    sh.add(hand);
    body.add(sh);
    arms.push(sh);
  }
  // Things it can hold, in the right hand
  const letter = box(0.08, 0.055, 0.012, mat('#f4f2ec'));
  letter.position.set(0, -0.21, 0.035);
  letter.visible = false;
  arms[1].add(letter);
  const bag = box(0.09, 0.1, 0.06, mat('#b98a56'));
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
  if (u.carry && u.carry !== (s && s.carry)) { u.letter.visible = false; u.bag.visible = false; }
  const c = s && s.carry;
  u.letter.visible = c === 'letter';
  u.bag.visible = c === 'bag';
  if (c === 'bag' && action !== 'post') u.arms[1].rotation.x = sit ? -0.35 : swing * 0.3;
  u.carry = c || null;
}
