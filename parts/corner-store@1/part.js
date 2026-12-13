// Part: neighborhood store of the 1980s (corner-store@1)
// 2×1 cells. A small one-room store with sliding glass doors, a corrugated canopy, a blank sign board (no name
// or logo) and plastic crates stacked by the door. Open from 7:00 to 23:00: the shop glows after dark while open,
// and a rolling shutter comes down while it is closed. Snow on the roof in winter. People shop here.
export const meta = {
  name: 'corner-store',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.7,
  budget: 900,
  does: ['shop'],
  params: {
    canopy: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'time', 'season', 'weather'],
};

const CANOPIES = ['#3f7fb8', '#c8463b', '#4f8a5b'];
const CRATES = ['#d9b23a', '#c8463b', '#3f7fb8'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const W = 1.8, D = 0.62, H = 1.08, zc = -0.15; // body centre sits back, leaving room for crates in front
  const front = zc + D / 2;

  const plinth = box(W + 0.04, 0.08, D + 0.04, mat('#9b968c'));
  plinth.position.set(0, 0.04, zc);
  g.add(plinth);
  const body = box(W, H, D, mat('#e3ddd0'));
  body.position.set(0, 0.08 + H / 2, zc);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const roof = box(W + 0.06, 0.08, D + 0.06, mat('#6b6f73'));
  roof.position.set(0, 0.08 + H + 0.04, zc);
  g.add(roof);
  const snow = box(W, 0.05, D, mat('snow'));
  snow.position.set(0, 0.08 + H + 0.105, zc);
  snow.visible = false;
  g.add(snow);
  // Blank sign board along the top of the front
  const sign = box(1.6, 0.26, 0.05, mat('#f4f2ec'));
  sign.position.set(0, 0.08 + H + 0.2, front - 0.04);
  g.add(sign);
  const signEdge = box(1.66, 0.04, 0.06, mat(CANOPIES[Math.max(0, Math.min(2, Math.round(p.canopy)))]));
  signEdge.position.set(0, 0.08 + H + 0.05, front - 0.04);
  g.add(signEdge);
  // Sliding glass doors and a window, glowing while open after dark
  const glowMat = new THREE.MeshStandardMaterial({ color: '#b9d4e0', emissive: '#ffd58a', emissiveIntensity: 0, roughness: 0.2, flatShading: true });
  const glass = box(1.5, 0.66, 0.03, glowMat);
  glass.position.set(0, 0.08 + 0.38, front + 0.01);
  g.add(glass);
  for (const x of [-0.75, -0.25, 0.25, 0.75]) {
    const mull = box(0.04, 0.68, 0.04, mat('#9aa3a8'));
    mull.position.set(x, 0.08 + 0.38, front + 0.02);
    g.add(mull);
  }
  // Rolling shutter: shown when the store is closed
  const shutter = box(1.56, 0.7, 0.03, mat('#9aa0a4'));
  shutter.position.set(0, 0.08 + 0.38, front + 0.04);
  shutter.visible = false;
  g.add(shutter);
  const shutterBox = box(1.6, 0.08, 0.06, mat('#80868a'));
  shutterBox.position.set(0, 0.08 + 0.76, front + 0.03);
  g.add(shutterBox);
  // Corrugated canopy: a few ridged strips leaning out over the door
  const cMat = mat(CANOPIES[Math.max(0, Math.min(2, Math.round(p.canopy)))]);
  for (let k = 0; k < 6; k++) {
    const s = box(0.3, 0.03, 0.2, cMat);
    s.position.set(-0.75 + k * 0.3, 0.08 + 0.86 + (k % 2) * 0.015, front + 0.09);
    s.rotation.x = 0.3;
    g.add(s);
  }
  // Plastic crates by the door
  const crates = [[-0.72, 0, 0], [-0.72, 1, 1], [-0.42, 0, 2], [0.62, 0, 1]];
  for (const [x, lvl, c] of crates) {
    const cr = box(0.26, 0.16, 0.18, mat(CRATES[c]));
    cr.position.set(x, 0.08 + lvl * 0.16, 0.36);
    g.add(cr);
    if (lvl === 0) {
      const foot = box(0.26, 0.02, 0.18, mat('#6b6f73'));
      foot.position.set(x, 0.01, 0.36);
      g.add(foot);
    }
  }
  g.userData = { glowMat, shutter, snow, time: 12, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (Number.isFinite(s.time)) u.time = s.time;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const open = u.time >= 7 && u.time < 23;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glowMat.emissiveIntensity = open && dark ? 0.9 : 0;
  u.shutter.visible = !open;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
