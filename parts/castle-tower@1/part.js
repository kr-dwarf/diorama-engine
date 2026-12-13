// Part: stone tower of a medieval castle or town wall (castle-tower@1)
// 2×2 cells. A round tower of gray stone on a wider footing, with narrow arrow-slit windows, a ring of battlements
// and either an open top with a flag pole or a pointed slate roof. The plain flag (no emblem) waves in the wind.
// The windows glow at night. Snow lies on the top in winter.
export const meta = {
  name: 'castle-tower',
  version: 1,
  footprint: [2, 2],
  maxHeight: 5.6,
  budget: 1800,
  params: {
    roof: { type: 'number', min: 0, max: 1, default: 1 },
    flag: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const FLAGS = ['#b8473a', '#3f6fa8', '#d9b23a'];

export function build(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const stone = mat('#9c988f');
  const R = 0.72, H = 3.0;
  const footing = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.12, R + 0.2, 0.3, 12), mat('#8a867d'));
  footing.position.y = 0.15;
  footing.receiveShadow = true;
  g.add(footing);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.06, H, 12), stone);
  body.position.y = 0.3 + H / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const topY = 0.3 + H;
  // A jutting ring under the battlements
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.1, R, 0.16, 12), mat('#8a867d'));
  ring.position.y = topY + 0.08;
  g.add(ring);
  // Battlements: blocks around the rim with gaps between them
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const m = box(0.22, 0.24, 0.14, stone);
    m.position.set(Math.sin(a) * (R + 0.02), topY + 0.16 + 0.12, Math.cos(a) * (R + 0.02));
    m.rotation.y = a;
    g.add(m);
  }
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.06, 12), mat('#7d786f'));
  floor.position.y = topY + 0.19;
  g.add(floor);
  // Arrow slits that glow at night, facing the front and the sides
  const glowMat = new THREE.MeshStandardMaterial({ color: '#2f2d2a', emissive: '#ffc670', emissiveIntensity: 0, roughness: 0.6, flatShading: true });
  for (const [y, a] of [[1.0, 0], [1.9, 0.9], [1.9, -0.9], [2.7, 0], [2.7, Math.PI]]) {
    const s = box(0.07, 0.3, 0.06, glowMat);
    s.position.set(Math.sin(a) * (R + 0.01), y, Math.cos(a) * (R + 0.01));
    s.rotation.y = a;
    g.add(s);
  }
  const door = box(0.34, 0.56, 0.08, mat('door'));
  door.position.set(0, 0.3 + 0.28, R + 0.02);
  g.add(door);
  const snow = [];
  let flagPole = null, flag = null;
  if (Math.round(p.roof) === 1) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(R + 0.16, 1.4, 12), mat('#4f555c'));
    cone.position.y = topY + 0.22 + 0.7;
    cone.castShadow = true;
    g.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(R + 0.04, 1.0, 12), mat('snow'));
    cap.position.y = topY + 0.22 + 0.98;
    cap.visible = false;
    g.add(cap);
    snow.push(cap);
    flagPole = box(0.03, 0.5, 0.03, mat('metal'));
    flagPole.position.y = topY + 0.22 + 1.4 + 0.2;
  } else {
    const drift = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.04, R - 0.04, 0.05, 12), mat('snow'));
    drift.position.y = topY + 0.24;
    drift.visible = false;
    g.add(drift);
    snow.push(drift);
    flagPole = box(0.04, 1.0, 0.04, mat('metal'));
    flagPole.position.y = topY + 0.22 + 0.5;
  }
  g.add(flagPole);
  // The flag hangs from a pivot at the pole so it can wave
  const pivot = new THREE.Group();
  pivot.position.set(0.02, flagPole.position.y + 0.25 - 0.13, 0);
  flag = box(0.4, 0.24, 0.02, mat(FLAGS[Math.max(0, Math.min(2, Math.round(p.flag)))]));
  flag.position.x = 0.2;
  pivot.add(flag);
  g.add(pivot);
  g.userData = { glowMat, snow, pivot, phase: 'day', season: 'summer', weather: 'clear', wave: rng() * 6.28 };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.glowMat.emissiveIntensity = u.phase === 'night' || u.phase === 'dusk' || u.weather === 'fog' ? 0.9 : 0;
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snow) m.visible = snowy;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  const gust = u.weather === 'rain' || u.weather === 'snow' ? 1.6 : 1;
  u.pivot.rotation.y = Math.sin(t * 2.1 * gust + u.wave) * 0.35 + 0.15;
}
