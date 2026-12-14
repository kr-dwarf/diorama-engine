// Part: parcel locker (parcel-locker@1)
// 2×1 cells. A long white bank of parcel lockers with doors in three sizes, a small blank touch screen and a
// thin light strip along the top, under a flat canopy with a solar panel. The strip glows after dark and in rain
// or fog. Snow on the canopy in winter. No brand, no numbers, no text.
// accent 0 teal, 1 amber, 2 violet.
export const meta = {
  name: 'parcel-locker',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.4,
  budget: 900,
  params: {
    accent: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ACCENTS = ['#4fd1c5', '#f2b233', '#a98bff'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const col = ACCENTS[Math.max(0, Math.min(2, Math.round(p.accent)))];
  const white = mat('#eef0ee');
  const door = mat('#dfe3e2');
  const strip = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  // Paved pad
  put(box(1.9, 0.03, 0.9, mat('#cfd2cf')), 0, 0.015, 0).receiveShadow = true;
  // Locker body
  const BW = 1.6, BH = 1.0, BD = 0.4, BZ = -0.18;
  put(box(BW, BH, BD, white), 0, 0.03 + BH / 2, BZ).castShadow = true;
  const fz = BZ + BD / 2 + 0.006;
  // Doors in columns: small, medium and large, leaving a gap for the screen column in the middle
  const cols = [-0.68, -0.46, -0.24, 0.24, 0.46, 0.68];
  cols.forEach((x, i) => {
    const rows = i % 3 === 0 ? [0.2, 0.2, 0.2, 0.2] : i % 3 === 1 ? [0.3, 0.3, 0.2] : [0.45, 0.4];
    let y = 0.1;
    for (const h of rows) {
      put(box(0.19, h - 0.03, 0.012, door), x, y + h / 2, fz);
      put(box(0.03, 0.012, 0.012, mat('#9aa0a4')), x + 0.06, y + h / 2, fz + 0.01);
      y += h;
    }
  });
  // Screen column with a blank screen and a small shelf
  put(box(0.36, 0.86, 0.012, mat('#d4d8d6')), 0, 0.53, fz);
  put(box(0.24, 0.18, 0.012, mat('glass')), 0, 0.7, fz + 0.008);
  put(box(0.26, 0.03, 0.08, white), 0, 0.45, fz + 0.04);
  // Light strip along the top front
  put(box(BW, 0.04, 0.012, strip), 0, 0.03 + BH - 0.04, fz);
  // Canopy on two posts with a solar panel
  for (const x of [-0.86, 0.86]) put(box(0.05, 1.22, 0.05, mat('metal')), x, 0.03 + 0.61, -0.36);
  const roofY = 1.25;
  put(box(1.84, 0.05, 0.76, white), 0, roofY + 0.025, -0.06).castShadow = true;
  put(box(1.7, 0.03, 0.6, mat('#2a3a55')), 0, roofY + 0.065, -0.06);
  const snow = put(box(1.8, 0.04, 0.72, mat('snow')), 0, roofY + 0.07, -0.06);
  snow.visible = false;
  g.userData = { strip, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.strip.emissiveIntensity = dark ? 1.2 : 0.3;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
