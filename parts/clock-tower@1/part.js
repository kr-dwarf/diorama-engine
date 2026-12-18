// Part: clock tower (clock-tower@1)
// 1×1 cell. A slim square tower for a square or a city hall, with a clock on each of its four sides: a white face
// with twelve marks (no numbers or lettering) and two hands that show the scene's own time. The faces glow after dark
// and in fog. A small pyramid roof, with snow in winter.
export const meta = {
  name: 'clock-tower',
  version: 1,
  footprint: [1, 1],
  maxHeight: 2.4,
  budget: 1000,
  params: {
    stone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['time', 'dayPhase', 'season', 'weather'],
};

const STONES = ['#d6d0c4', '#a65a43', '#8f969b'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const stone = mat(STONES[Math.max(0, Math.min(2, Math.round(p.stone || 0)))]), trim = mat('#c9c2b2'), dark = mat('#2f3236');
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  put(box(0.6, 0.08, 0.6, trim), 0, 0.04, 0).castShadow = true;
  put(box(0.42, 1.6, 0.42, stone), 0, 0.88, 0).castShadow = true;
  put(box(0.5, 0.42, 0.5, trim), 0, 1.86, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.3, 4).rotateY(Math.PI / 4), mat('#5a6a72')), 0, 2.22, 0).castShadow = true;
  const face = new THREE.MeshStandardMaterial({ color: '#f4f1e8', emissive: '#fff4d6', emissiveIntensity: 0, roughness: 0.6, flatShading: true });
  const hands = [];
  for (let k = 0; k < 4; k++) {
    const side = new THREE.Group();
    side.rotation.y = k * Math.PI / 2;
    g.add(side);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16).rotateX(Math.PI / 2), face), 0, 1.86, 0.255, side);
    for (let m = 0; m < 12; m++) {
      const a = m / 12 * Math.PI * 2, l = m % 3 ? 0.02 : 0.035;
      put(box(0.012, l, 0.006, dark), Math.sin(a) * 0.135, 1.86 + Math.cos(a) * 0.135, 0.268, side).rotation.z = -a;
    }
    const hour = new THREE.Group(), minute = new THREE.Group();
    put(hour, 0, 1.86, 0.272, side); put(minute, 0, 1.86, 0.276, side);
    put(box(0.018, 0.08, 0.004, dark), 0, 0.035, 0, hour);
    put(box(0.012, 0.12, 0.004, dark), 0, 0.055, 0, minute);
    hands.push([hour, minute]);
  }
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(0.39, 0.2, 4).rotateY(Math.PI / 4), mat('snow')), 0, 2.27, 0);
  snow.visible = false;
  g.userData = { hands, face, snow, phase: 'day', season: 'summer', weather: 'clear' };
  setTime(g.userData, 10.1);
  return g;
}

// Hands for an hour of the day (0-24): the hour hand turns twice a day, the minute hand once an hour
function setTime(u, h) {
  const hh = ((h % 12) + 12) % 12, mm = ((h % 1) + 1) % 1;
  for (const [hour, minute] of u.hands) { hour.rotation.z = -hh / 12 * Math.PI * 2; minute.rotation.z = -mm * Math.PI * 2; }
}

export function react(obj, s) {
  const u = obj.userData;
  if (Number.isFinite(s.time)) setTime(u, s.time);
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.face.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 0.9 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
