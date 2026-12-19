// Template: a person (template-person@1). Copy this folder to parts/<your-name>@1, rename meta.name, and change the
// lines marked CHANGE. It already passes node tools/check-part.mjs with no warnings.
//
// What it shows: a grown person 0.68 cells tall (1.7 m) with feet at y = 0, facing +z. Hips, knees and shoulders
// are groups, so pose() can bend them for walking, standing, sitting, waiting and posting a letter. The engine moves
// the person; the part only draws the figure and sets the limbs. userData.arms lets the engine hang flowers, a fish
// or an umbrella from the hands. Clothes are where most of the look is: change the colors and add a hat, an apron or
// a bag, keeping each piece attached to the body part it moves with.
export const meta = {
  name: 'template-person',       // CHANGE: your part's name; the folder is <name>@<version>
  version: 1,
  kind: 'mover',
  travel: 'foot',
  speed: 0.6,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 700,
  sizeAs: 'person',              // size chart: 0.62-0.84 high, a hat included
  params: {
    top: { type: 'number', min: 0, max: 3, default: 0 },  // CHANGE: shirt colors
    skin: { type: 'number', min: 0, max: 3, default: 1 },
  },
};

const TOP = ['#3f6ea8', '#c8463b', '#4f8a5b', '#e2b23c'];
const SKIN = ['#f1d3b8', '#e0b48f', '#c68f63', '#8a5a3c'];
const HIP = 0.32, THIGH = 0.15, SHIN = 0.15; // the hips are 0.32 up; thigh and shin make up the legs

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const skin = mat(SKIN[Math.round(p.skin)]), top = mat(TOP[Math.round(p.top)]);
  const trousers = mat('#2f3b52'), shoe = mat('#2b2420'), hair = mat('#3a2a20');
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const body = new THREE.Group();

  // Legs: hip group -> thigh, knee group -> shin and shoe. The shoe bottom is at y = 0.
  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.045, HIP, 0);
    const thigh = box(0.07, THIGH + 0.01, 0.08, trousers);
    thigh.position.y = -THIGH / 2;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    const shin = box(0.065, SHIN, 0.075, trousers);
    shin.position.y = -SHIN / 2;
    knee.add(shin);
    const foot = box(0.07, 0.035, 0.11, shoe);
    foot.position.set(0, -SHIN + 0.0175, 0.015);
    knee.add(foot);
    hip.add(knee);
    body.add(hip);
    legs.push({ hip, knee });
  }
  // Body, neck, head and hair stacked on the hips
  const torso = box(0.17, 0.2, 0.1, top);
  torso.position.y = HIP + 0.095;
  body.add(torso);
  const neck = box(0.05, 0.04, 0.05, skin);
  neck.position.y = HIP + 0.21;
  body.add(neck);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), skin);
  head.position.y = HIP + 0.275;
  head.castShadow = true;
  body.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  cap.position.y = HIP + 0.28;
  body.add(cap);
  // Arms hang from shoulder groups; the hand is 0.185 below the shoulder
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
  // Things it can hold in the right hand, hidden until pose() shows them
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

// s: { action: 'walk' | 'stand' | 'sit' | 'wait' | 'post' | 'work', phase: 0 to 2π through a stride, carry }
export function pose(obj, s) {
  const u = obj.userData;
  const action = s.action, ph = Number.isFinite(s.phase) ? s.phase : 0;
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
  u.letter.visible = s.carry === 'letter';
  u.bag.visible = s.carry === 'bag';
}
