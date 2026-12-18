// Part: stone-circle (stone-circle@1)
// 3×3 cells. A prehistoric stone circle in the manner of a famous one on a grassy plain: a ring of standing stones
// with lintels laid across their tops, some gaps and fallen stones, and a horseshoe of taller pairs inside, round a
// flat stone in the middle. No writing. People come to see it (does 'visit') and tour guides work at its front corner
// (jobs: guide). Frost whitens the grass in winter.
export const meta = {
  name: 'stone-circle',
  version: 1,
  footprint: [3, 3],
  maxHeight: 0.8,
  budget: 1200,
  params: {},
  listens: ['season', 'weather'],
  does: ['visit', 'work'],
  jobs: ['guide'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const grassM = new THREE.MeshStandardMaterial({ color: '#86a45e', roughness: 1, flatShading: true });
  const sA = mat('#9c988e'), sB = mat('#8b877d'), lintel = mat('#a6a296');
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const grass = put(new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.03, 20), grassM), 0, 0.015, 0);
  grass.receiveShadow = true; grass.castShadow = false;
  // Fixed small differences, so every copy is the same
  const jit = k => ((k * 37) % 11) / 11 - 0.5;
  // Outer ring: 16 stones; lintels across neighbours where both stand
  const N = 16, R = 1.2;
  const stands = k => ![3, 4, 10].includes(k);
  for (let k = 0; k < N; k++) {
    const a = k / N * Math.PI * 2;
    if (!stands(k)) {
      if (k === 4) put(box(0.12, 0.08, 0.34, sB), Math.cos(a) * (R + 0.15), 0.07, Math.sin(a) * (R + 0.15)).rotation.y = -a + 0.4;
      continue;
    }
    const h = 0.42 + jit(k) * 0.06;
    const st = put(box(0.16, h, 0.1, k % 2 ? sA : sB), Math.cos(a) * R, 0.03 + h / 2, Math.sin(a) * R);
    st.rotation.set(jit(k + 3) * 0.06, -a + Math.PI / 2, jit(k + 5) * 0.06);
    const n = (k + 1) % N;
    if (stands(n) && k % 2 === 0) {
      const am = (k + 0.5) / N * Math.PI * 2;
      const l = put(box(0.5, 0.07, 0.11, lintel), Math.cos(am) * R, 0.03 + 0.45, Math.sin(am) * R);
      l.rotation.y = -am + Math.PI / 2;
    }
  }
  // Inner horseshoe of five tall pairs with their lintels, open toward +z
  for (let k = 0; k < 5; k++) {
    const a = Math.PI + 0.35 + k * (Math.PI - 0.7) / 4 + Math.PI / 2;
    const r = 0.62, cx = Math.cos(a) * r, cz = Math.sin(a) * r, t = -a + Math.PI / 2;
    const h = 0.55 + (k === 2 ? 0.12 : 0);
    for (const s of [-1, 1]) {
      const st = put(box(0.13, h, 0.12, s > 0 ? sA : sB), cx + Math.cos(t) * s * 0.09, 0.03 + h / 2, cz - Math.sin(t) * s * 0.09);
      st.rotation.y = t;
    }
    if (k !== 3) {
      const l = put(box(0.34, 0.08, 0.13, lintel), cx, 0.03 + h + 0.04, cz);
      l.rotation.y = t;
    } else {
      put(box(0.34, 0.08, 0.13, lintel), cx * 0.7, 0.07, cz * 0.7).rotation.set(0, t + 0.5, 0.05);
    }
  }
  // The flat stone in the middle
  put(box(0.36, 0.05, 0.14, sB), 0, 0.055, 0.05).rotation.y = 0.2;
  g.userData = { grassM, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const white = u.season === 'winter' || u.weather === 'snow';
  u.grassM.color.set(white ? '#e8ece8' : u.season === 'autumn' ? '#a3a25e' : '#86a45e');
}
