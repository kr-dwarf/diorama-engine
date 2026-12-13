// Part: public phone booth (phone-booth@1)
// 1×1 cells. A glass phone booth on a low step, with a colored frame and roof, a phone on the back wall and a light
// in the roof that comes on in the evening, at night and in fog. No name or logo. Snow on the roof in winter.
export const meta = {
  name: 'phone-booth',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.3,
  budget: 500,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const FRAMES = ['#d8792f', '#3f6ea8', '#c8463b'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const S = 0.5, H = 1.0, base = 0.05;
  const frame = mat(FRAMES[Math.max(0, Math.min(2, Math.round(p.color)))]);

  const step = box(S + 0.1, base, S + 0.1, mat('#9b968c'));
  step.position.y = base / 2;
  g.add(step);
  // Four corner posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const post = box(0.05, H, 0.05, frame);
    post.position.set(sx * (S / 2 - 0.025), base + H / 2, sz * (S / 2 - 0.025));
    post.castShadow = true;
    g.add(post);
  }
  // Back wall (solid) with the phone, glass on the sides and the door at the front
  const back = box(S - 0.05, H, 0.03, frame);
  back.position.set(0, base + H / 2, -S / 2 + 0.02);
  g.add(back);
  const glass = new THREE.MeshStandardMaterial({ color: '#a9c6d4', transparent: true, opacity: 0.45, roughness: 0.1, flatShading: true });
  for (const sx of [-1, 1]) {
    const side = box(0.02, H * 0.78, S - 0.06, glass);
    side.position.set(sx * (S / 2 - 0.025), base + H * 0.5, 0);
    g.add(side);
  }
  const door = box(S - 0.06, H * 0.78, 0.02, glass);
  door.position.set(0, base + H * 0.5, S / 2 - 0.025);
  g.add(door);
  // Low panels under the glass and a band at the top
  for (const sz of [-1, 1]) {
    const band = box(S, 0.08, 0.05, frame);
    band.position.set(0, base + H - 0.04, sz * (S / 2 - 0.025));
    g.add(band);
  }
  for (const sx of [-1, 1]) {
    const band = box(0.05, 0.08, S, frame);
    band.position.set(sx * (S / 2 - 0.025), base + H - 0.04, 0);
    g.add(band);
  }
  // Phone on the back wall: a box, a handset and a cord block
  const phone = box(0.16, 0.22, 0.08, mat('#e9e4d6'));
  phone.position.set(0, base + 0.62, -S / 2 + 0.075);
  g.add(phone);
  const handset = box(0.04, 0.16, 0.04, mat('#2b2f33'));
  handset.position.set(-0.1, base + 0.62, -S / 2 + 0.08);
  g.add(handset);
  // Roof with a light under it
  const roof = box(S + 0.1, 0.06, S + 0.1, frame);
  roof.position.y = base + H + 0.03;
  roof.castShadow = true;
  g.add(roof);
  const lightMat = new THREE.MeshStandardMaterial({ color: '#f0ead8', emissive: '#000000', roughness: 0.5, flatShading: true });
  const light = box(0.16, 0.03, 0.16, lightMat);
  light.position.y = base + H - 0.015;
  g.add(light);
  const snow = box(S + 0.06, 0.05, S + 0.06, mat('snow'));
  snow.position.y = base + H + 0.085;
  snow.visible = false;
  g.add(snow);
  g.userData = { lightMat, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const on = u.phase !== 'day' || u.weather === 'fog';
  u.lightMat.emissive.set(on ? '#fff0c8' : '#000000');
  u.lightMat.emissiveIntensity = on ? 1.4 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
