// Part: stone-portal (stone-portal@1)
// 2×1 cells. A magic gate of rough standing stones: two leaning uprights and a heavy lintel, a ring of small
// stones on the threshold, and inside the arch a disc of light that turns slowly. People who step into one portal
// come out of another portal in the same scene (does 'portal'), so a scene needs two or more for anyone to use
// them. The disc is soft by day and bright after dark. No writing or signs on the stones.
// tone: the light, 0 blue, 1 violet, 2 green.
export const meta = {
  name: 'stone-portal',
  version: 1,
  footprint: [2, 1],
  maxHeight: 2.2,
  budget: 900,
  params: {
    tone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
  does: ['portal'],
};

const TONES = [['#7fd4ff', '#3aa8ff'], ['#c79bff', '#8a52ff'], ['#8ff0b4', '#2fd17a']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const t = TONES[Math.max(0, Math.min(2, Math.round((p && p.tone) || 0)))];
  const g = new THREE.Group();
  const rock = mat('#8d877c'), rockDark = mat('#726d63'), moss = mat('#6f8a55');
  const light = new THREE.MeshStandardMaterial({ color: t[0], emissive: t[1], emissiveIntensity: 0.6, roughness: 0.4, transparent: true, opacity: 0.85, side: THREE.DoubleSide, flatShading: true });
  const glow = new THREE.MeshStandardMaterial({ color: t[0], emissive: t[1], emissiveIntensity: 0.3, roughness: 0.6, flatShading: true });
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const stone = (w, h, d, m) => new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0).scale(w / 2, h / 2, d / 2), m);
  // A low earth step under it all
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.08, 10).scale(1, 1, 0.48), rockDark), 0, 0.04, 0).receiveShadow = true;
  // Uprights, leaning in a little, and the lintel across them
  put(stone(0.34, 1.7, 0.36, rock), -0.62, 0.88, 0).rotation.z = -0.06;
  put(stone(0.34, 1.65, 0.36, rock), 0.62, 0.86, 0).rotation.z = 0.07;
  put(stone(1.7, 0.32, 0.4, rockDark), 0, 1.84, 0).rotation.z = 0.03;
  put(stone(0.3, 0.18, 0.34, moss), -0.5, 2.0, 0.02);
  // Moss low on the uprights
  put(stone(0.36, 0.3, 0.38, moss), -0.62, 0.18, 0.02);
  put(stone(0.36, 0.26, 0.38, moss), 0.63, 0.16, -0.02);
  // Threshold stones in a ring, glowing faintly
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2;
    put(stone(0.12, 0.08, 0.12, glow), Math.cos(a) * 0.36, 0.11, Math.sin(a) * 0.22);
  }
  // The disc of light, made of two rings that turn against each other
  const disc = new THREE.Group();
  disc.position.set(0, 0.98, 0);
  g.add(disc);
  disc.add(new THREE.Mesh(new THREE.CircleGeometry(0.42, 16).scale(1, 1.6, 1), light));
  const swirl = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.3, 12, 1, 0, Math.PI * 1.4).scale(1, 1.6, 1), glow);
  swirl.position.z = 0.01;
  disc.add(swirl);
  const swirl2 = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.3, 12, 1, 0, Math.PI * 1.4).scale(1, 1.6, 1), glow);
  swirl2.position.z = -0.01;
  swirl2.rotation.y = Math.PI;
  disc.add(swirl2);
  g.userData = { light, glow, swirl, swirl2, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'fog' || u.weather === 'rain';
  u.light.emissiveIntensity = u.phase === 'night' ? 2.2 : dark ? 1.4 : 0.6;
  u.glow.emissiveIntensity = u.phase === 'night' ? 1.6 : dark ? 0.9 : 0.3;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u || !u.swirl) return;
  u.swirl.rotation.z = t * 0.9;
  u.swirl2.rotation.z = -t * 0.6;
}
