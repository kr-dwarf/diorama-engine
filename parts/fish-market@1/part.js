// Part: harbor fish market (fish-market@1)
// 2×2 cells. An open shed with a sloping corrugated roof over a wet concrete floor. Two counters hold red rubber
// tubs and white foam boxes of ice with fish laid out. Open from 5:00 to 14:00; while closed, blue tarps cover the
// counters. Bare bulbs glow over the counters when it is open in the dark. Snow on the roof in winter. People shop here.
// roof 0 blue, 1 green, 2 rust red.
export const meta = {
  name: 'fish-market',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.8,
  budget: 1800,
  does: ['shop'],
  params: {
    roof: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['time', 'dayPhase', 'season', 'weather'],
};

const ROOFS = ['#3f6f9e', '#4e8a68', '#9a4f36'];
const FISH = ['#9aa7b0', '#c0a27e', '#7d8f9a', '#c9746a'];
const OPEN = 5, CLOSE = 14;

export function build(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const roofCol = ROOFS[Math.max(0, Math.min(2, Math.round(p.roof)))];
  // Concrete floor, a little darker where it is wet
  const floor = at(box(1.9, 0.06, 1.9, mat('#a9a7a0')), 0, 0.03, 0);
  floor.receiveShadow = true;
  at(box(1.3, 0.005, 0.4, mat('#8f8d87')), 0, 0.062, 0.12);
  // Posts: tall at the back, shorter at the front, so the roof slopes toward the street (+z)
  const steel = mat('#8a9094');
  for (const x of [-0.88, 0.88]) {
    at(box(0.06, 1.62, 0.06, steel), x, 0.06 + 0.81, -0.86);
    at(box(0.06, 1.26, 0.06, steel), x, 0.06 + 0.63, 0.86);
  }
  // Corrugated roof: a row of thin ridges on a sheet
  const roof = new THREE.Group();
  const rise = 1.68 - 1.32, ang = Math.atan2(rise, 1.72);
  roof.position.set(0, (1.68 + 1.32) / 2 + 0.02, 0);
  roof.rotation.x = ang;
  g.add(roof);
  const sheet = at(box(2.0, 0.03, 2.0, mat(roofCol)), 0, 0, 0, roof);
  sheet.castShadow = true;
  for (let i = 0; i < 9; i++) at(box(0.05, 0.03, 2.0, mat(roofCol)), -0.9 + i * 0.225, 0.025, 0, roof);
  const snowRoof = at(box(1.96, 0.04, 1.96, mat('snow')), 0, 0.05, 0, roof);
  snowRoof.visible = false;
  // Two long counters on legs
  const goods = new THREE.Group(), tarps = new THREE.Group();
  g.add(goods, tarps);
  const counterTop = 0.5;
  for (const z of [-0.42, 0.38]) {
    at(box(1.5, 0.05, 0.46, mat('#c9c6bd')), 0, counterTop, z);
    for (const x of [-0.7, 0.7]) for (const dz of [-0.18, 0.18]) at(box(0.04, counterTop - 0.08, 0.04, steel), x, 0.06 + (counterTop - 0.08) / 2, z + dz);
    // Tubs and foam boxes along the counter
    for (let i = 0; i < 4; i++) {
      const x = -0.54 + i * 0.36;
      if ((i + (z > 0 ? 1 : 0)) % 2) {
        const tub = at(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.12, 10), mat('#b8352e')), x, counterTop + 0.085, z, goods);
        tub.castShadow = true;
        at(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 10), mat('#4f7f9c')), x, counterTop + 0.14, z, goods);
      } else {
        at(box(0.3, 0.1, 0.32, mat('#eeeeea')), x, counterTop + 0.075, z, goods);
        at(box(0.26, 0.02, 0.28, mat('#dfe9ee')), x, counterTop + 0.135, z, goods);
      }
      // Fish laid side by side on top
      const c = FISH[(i + Math.floor(rng() * 4)) % 4];
      for (let k = 0; k < 3; k++) {
        const fish = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 5).rotateX(Math.PI / 2), mat(c));
        fish.scale.y = 0.55;
        at(fish, x - 0.08 + k * 0.08, counterTop + 0.16, z, goods);
      }
    }
    // A blue tarp over the counter for when the market is closed
    const tarp = at(box(1.56, 0.24, 0.5, mat('#3d78b8')), 0, counterTop + 0.145, z, tarps);
    tarp.castShadow = true;
  }
  tarps.visible = false;
  // Stacked foam boxes and a hose reel at the back
  for (let i = 0; i < 3; i++) at(box(0.32, 0.12, 0.26, mat('#eeeeea')), -0.6, 0.12 + i * 0.12, -0.82 + 0.13);
  at(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 4, 10), mat('#d9b23a')), 0.62, 0.2, -0.78);
  at(box(0.04, 0.14, 0.04, steel), 0.62, 0.13, -0.78);
  // Bare bulbs hanging over the counters
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#efe6c8', emissive: '#ffd690', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const wire = mat('#2b2f33');
  for (const [x, z] of [[-0.4, -0.42], [0.4, -0.42], [-0.4, 0.38], [0.4, 0.38]]) {
    const yRoof = (1.68 + 1.32) / 2 + 0.02 - Math.tan(ang) * z - 0.03;
    const len = yRoof - 1.12;
    at(box(0.012, len, 0.012, wire), x, 1.12 + len / 2, z);
    at(new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), bulbMat), x, 1.09, z);
  }
  g.userData = { goods, tarps, bulbMat, snow: [snowRoof], time: 8, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (Number.isFinite(s.time)) u.time = s.time;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const open = u.time >= OPEN && u.time < CLOSE;
  u.goods.visible = open;
  u.tarps.visible = !open;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.bulbMat.emissiveIntensity = open && dark ? 1.2 : 0;
  const snow = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snow) m.visible = snow;
}
