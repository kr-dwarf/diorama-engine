// Part: half-timbered house of a European medieval village (timber-house@1)
// 2×2 cells. A stone ground floor, an upper floor of white plaster crossed by dark timber beams that juts out a
// little over the street, and a steep gable roof of red tiles, straw or gray slate with a stone chimney.
// The small windows glow in the evening and on dark rainy or foggy days. Snow lies on the roof in winter. People live here.
export const meta = {
  name: 'timber-house',
  version: 1,
  footprint: [2, 2],
  maxHeight: 3.3,
  budget: 1200,
  does: ['home'],
  params: {
    floors: { type: 'number', min: 1, max: 2, default: 2 },
    roof: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOFS = ['#a5503a', '#c9a75e', '#5d6168'];
const BEAM = '#4a3426';

// A gable: a triangle of width `wid` (across z) and height `rise`, pushed `len` along x
function gable(THREE, len, wid, rise) {
  const s = new THREE.Shape();
  s.moveTo(-wid / 2, 0);
  s.lineTo(wid / 2, 0);
  s.lineTo(0, rise);
  s.lineTo(-wid / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  g.translate(0, 0, -len / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const floors = Math.max(1, Math.min(2, Math.round(p.floors)));
  const roofCol = ROOFS[Math.max(0, Math.min(2, Math.round(p.roof)))];
  const W = 1.6, D = 1.3, FH = 0.78, base = 0.06;
  const beam = mat(BEAM);
  const glowMat = new THREE.MeshStandardMaterial({ color: '#3b3a36', emissive: '#ffcf7a', emissiveIntensity: 0, roughness: 0.5, flatShading: true });

  const plinth = box(W + 0.06, base, D + 0.06, mat('#8f8a80'));
  plinth.position.y = base / 2;
  g.add(plinth);
  // Ground floor of rough stone
  const ground = box(W, FH, D, mat('#a49d90'));
  ground.position.y = base + FH / 2;
  ground.castShadow = true;
  ground.receiveShadow = true;
  g.add(ground);
  const door = box(0.3, 0.52, 0.04, mat('door'));
  door.position.set(-0.35, base + 0.26, D / 2 + 0.02);
  g.add(door);
  const win0 = box(0.26, 0.22, 0.04, glowMat);
  win0.position.set(0.35, base + 0.46, D / 2 + 0.02);
  g.add(win0);
  let top = base + FH;
  // Upper floor: plaster and timber, jutting out a little at the front and back
  if (floors === 2) {
    const UW = W + 0.08, UD = D + 0.16;
    const sill = box(UW + 0.04, 0.06, UD + 0.04, beam);
    sill.position.y = top + 0.03;
    g.add(sill);
    const upper = box(UW, FH, UD, mat('#efe8d8'));
    upper.position.y = top + 0.06 + FH / 2;
    upper.castShadow = true;
    g.add(upper);
    const y0 = top + 0.06, front = UD / 2 + 0.015;
    // Posts and one brace on each side of the front and back
    for (const z of [front, -front]) {
      for (const x of [-UW / 2 + 0.04, -0.27, 0.27, UW / 2 - 0.04]) {
        const post = box(0.06, FH, 0.03, beam);
        post.position.set(x, y0 + FH / 2, z);
        g.add(post);
      }
      for (const sx of [-1, 1]) {
        const brace = box(0.05, 0.62, 0.03, beam);
        brace.position.set(sx * 0.52, y0 + FH / 2, z);
        brace.rotation.z = sx * 0.62;
        g.add(brace);
      }
      const rail = box(UW, 0.05, 0.03, beam);
      rail.position.set(0, y0 + FH - 0.03, z);
      g.add(rail);
    }
    for (const x of [-0.12, 0.12]) {
      const w = box(0.16, 0.22, 0.04, glowMat);
      w.position.set(x, y0 + 0.46, front + 0.01);
      g.add(w);
    }
    top = y0 + FH;
  }
  // Steep gable roof along x, with eaves over every side
  const RW = (floors === 2 ? D + 0.16 : D) + 0.28, rise = 0.95;
  const roofCore = new THREE.Mesh(gable(THREE, W + 0.02, RW - 0.24, rise - 0.12), mat('#efe8d8'));
  roofCore.position.y = top;
  g.add(roofCore);
  const slopeLen = Math.hypot(RW / 2, rise), ang = Math.atan2(rise, RW / 2);
  const roofM = mat(roofCol);
  const snowParts = [];
  for (const s of [-1, 1]) {
    const slope = box(W + 0.24, 0.07, slopeLen, roofM);
    slope.position.set(0, top + rise / 2, s * RW / 4);
    slope.rotation.x = s * ang;
    slope.castShadow = true;
    g.add(slope);
    const snow = box(W + 0.2, 0.04, slopeLen * 0.92, mat('snow'));
    snow.position.set(0, top + rise / 2 + 0.05, s * RW / 4);
    snow.rotation.x = s * ang;
    snow.visible = false;
    g.add(snow);
    snowParts.push(snow);
  }
  // Stone chimney through the back slope
  const chimney = box(0.2, 0.6, 0.2, mat('#8f8a80'));
  chimney.position.set(W / 2 - 0.3, top + rise * 0.62, -RW / 4);
  g.add(chimney);
  g.userData = { glowMat, snowParts, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glowMat.emissiveIntensity = dark ? 0.85 : 0;
  const snow = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snowParts) m.visible = snow;
}
