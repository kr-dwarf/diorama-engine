// Part: broadcast-tower (broadcast-tower@1)
// 2×2 cells. A slim city tower in the manner of a famous hilltop one: a round base building, a tall white shaft, a
// round viewing pod of several floors near the top, and a banded mast above it with a red lamp. No lettering. Looks
// best on a hill. People come to see it (does 'visit') and tour guides work at its front corner (jobs: guide). After
// dark the pod's windows glow, the shaft is washed in soft colour and the mast lamp blinks.
export const meta = {
  name: 'broadcast-tower',
  version: 1,
  footprint: [2, 2],
  maxHeight: 6.6,
  budget: 1400,
  params: {
    tone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
  does: ['visit', 'work'],
  jobs: ['guide'],
};

// tone: the colour the shaft is washed in after dark: 0 blue, 1 violet, 2 teal
const WASH = ['#5a8cff', '#a77dff', '#46c7b5'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const shaft = new THREE.MeshStandardMaterial({ color: '#eeeeea', emissive: WASH[Math.max(0, Math.min(2, Math.round(p.tone || 0)))], emissiveIntensity: 0, roughness: 0.5, flatShading: true });
  const glass = new THREE.MeshStandardMaterial({ color: '#46525a', emissive: '#ffe1a8', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  const beacon = new THREE.MeshStandardMaterial({ color: '#c8312a', emissive: '#ff3a2a', emissiveIntensity: 0, roughness: 0.5, flatShading: true });
  const white = mat('#f2f2ee'), grey = mat('#b7bcc0'), red = mat('#c8433a'), plaza = mat('#c9c4b8');
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const cyl = (r0, r1, h, m, n = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
  put(new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.02, 1.96), plaza), 0, 0.01, 0).receiveShadow = true;
  // Base building with a band of windows
  put(cyl(0.7, 0.74, 0.32, white), 0, 0.18, 0);
  put(cyl(0.71, 0.71, 0.08, glass), 0, 0.22, 0);
  put(cyl(0.6, 0.7, 0.06, grey), 0, 0.37, 0);
  // The shaft, tapering
  put(cyl(0.11, 0.17, 3.5, shaft, 10), 0, 0.4 + 1.75, 0);
  // The pod: a floor of windows between pale rings, then a smaller restaurant floor
  const P = 3.9;
  put(cyl(0.26, 0.12, 0.18, white), 0, P - 0.09, 0);
  put(cyl(0.38, 0.3, 0.08, white), 0, P + 0.04, 0);
  put(cyl(0.38, 0.38, 0.18, glass), 0, P + 0.17, 0);
  put(cyl(0.4, 0.4, 0.04, white), 0, P + 0.28, 0);
  put(cyl(0.33, 0.33, 0.15, glass), 0, P + 0.375, 0);
  put(cyl(0.2, 0.36, 0.08, white), 0, P + 0.49, 0);
  // The mast in red and white bands, with the lamp at the top
  let y = P + 0.53;
  for (let k = 0; k < 6; k++) {
    const h = 0.26, r = 0.05 - k * 0.006;
    put(cyl(r - 0.004, r, h, k % 2 ? white : red, 6), 0, y + h / 2, 0);
    y += h;
  }
  put(new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), beacon), 0, y + 0.03, 0);
  g.userData = { shaft, glass, beacon, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const night = u.phase === 'night', dim = u.phase !== 'day' || u.weather === 'fog';
  u.glass.emissiveIntensity = dim ? 1.0 : 0;
  u.shaft.emissiveIntensity = night ? 0.5 : u.phase === 'dusk' ? 0.2 : 0;
  u.lit = dim;
  if (!dim) u.beacon.emissiveIntensity = 0;
}

// The mast lamp blinks after dark
export function tick(obj, dt, t) {
  const u = obj.userData;
  if (u.lit) u.beacon.emissiveIntensity = (t % 1.6) < 0.5 ? 1.8 : 0.1;
}
