// Part: 1980s sedan (retro-car@1)
// A boxy three-box sedan of the 1980s, a mover part (kind: 'mover') with its front at +z. No brand, no logo.
// Flat hood and trunk, an upright cabin, chrome bumpers and square headlights.
// color 0 cream, 1 maroon, 2 navy, 3 gray, 4 gold brown.
// Head and tail lights and a lit cabin come on at dusk, night, dawn, and in rain or fog.
export const meta = {
  name: 'retro-car',
  version: 1,
  kind: 'mover',
  speed: 2.5,
  footprint: [1, 1],
  maxHeight: 0.75,
  budget: 700,
  params: {
    color: { type: 'number', min: 0, max: 4, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#e6dcc0', '#7a2b2e', '#2c3a5c', '#8e9296', '#9a7a48'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const car = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const paint = mat(COLORS[Math.max(0, Math.min(4, Math.round(p.color)))]);
  const chrome = mat('#cfd3d6');

  const wheelGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, mat('#25282b'));
    w.position.set(sx * 0.24, 0.1, sz * 0.31);
    car.add(w);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 8).rotateZ(Math.PI / 2), chrome);
    cap.position.set(sx * 0.285, 0.1, sz * 0.31);
    car.add(cap);
  }
  // Long, low body with a flat hood and trunk
  const body = box(0.56, 0.18, 0.96, paint);
  body.position.y = 0.19;
  body.castShadow = true;
  car.add(body);
  const stripe = box(0.57, 0.03, 0.9, chrome);
  stripe.position.y = 0.21;
  car.add(stripe);
  // Upright cabin with flat glass and thin pillars
  const glass = mat('glass').clone();
  const cabin = box(0.5, 0.2, 0.44, glass);
  cabin.position.set(0, 0.38, -0.05);
  car.add(cabin);
  const roof = box(0.52, 0.04, 0.42, paint);
  roof.position.set(0, 0.5, -0.05);
  roof.castShadow = true;
  car.add(roof);
  for (const pz of [-0.25, 0.15]) {
    const pil = box(0.51, 0.2, 0.04, paint);
    pil.position.set(0, 0.38, pz);
    car.add(pil);
  }
  // Chrome bumpers and a grille
  for (const bz of [-1, 1]) {
    const b = box(0.6, 0.06, 0.04, chrome);
    b.position.set(0, 0.13, bz * 0.48);
    car.add(b);
  }
  const grille = box(0.24, 0.07, 0.02, mat('#3a3d40'));
  grille.position.set(0, 0.22, 0.485);
  car.add(grille);
  // Square headlights and red tail lights
  const headMat = new THREE.MeshStandardMaterial({ color: '#dcd8c8', emissive: '#000000', roughness: 0.4, flatShading: true });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#7a1f1a', emissive: '#000000', roughness: 0.5, flatShading: true });
  for (const sx of [-1, 1]) {
    const h = box(0.08, 0.07, 0.02, headMat);
    h.position.set(sx * 0.2, 0.22, 0.485);
    car.add(h);
    const t = box(0.12, 0.06, 0.02, tailMat);
    t.position.set(sx * 0.2, 0.22, -0.485);
    car.add(t);
  }
  car.userData = { glass, headMat, tailMat, phase: 'day', weather: 'clear' };
  return car;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.headMat.emissive.set(on ? '#ffe9b0' : '#000000');
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissive.set(on ? '#ff3b2e' : '#000000');
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
  u.glass.color.set(dark ? '#e8c27a' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#4a3816' : '#000000');
}
