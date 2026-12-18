// Part: lattice-tower (lattice-tower@1)
// 3×3 cells. A tall iron lattice tower in the manner of a famous one: four curved legs joined by arches near the
// ground, two viewing decks, a tapering shaft and a small top cabin with a spire. Plain brown iron, no lettering,
// lights or logos of any real tower. People come to see it (does 'visit') and tour guides work at its front corner
// (jobs: guide). After dark the ironwork glows warm, as if floodlit, and a lamp shines at the top.
export const meta = {
  name: 'lattice-tower',
  version: 1,
  footprint: [3, 3],
  maxHeight: 7.2,
  budget: 3200,
  params: {},
  listens: ['dayPhase', 'weather'],
  does: ['visit', 'work'],
  jobs: ['guide'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: '#7d5f47', emissive: '#c88a3c', emissiveIntensity: 0, roughness: 0.8, flatShading: true });
  const deck = new THREE.MeshStandardMaterial({ color: '#6a5040', emissive: '#c88a3c', emissiveIntensity: 0, roughness: 0.8, flatShading: true });
  const lamp = new THREE.MeshStandardMaterial({ color: '#f3e6c4', emissive: '#ffe0a0', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const Z = V(0, 0, 1);
  const beam = (a, b, t, m = iron) => {
    const d = V(0, 0, 0).subVectors(b, a), len = d.length();
    const ms = new THREE.Mesh(new THREE.BoxGeometry(t, t, len), m);
    ms.position.copy(a).addScaledVector(d, 0.5);
    ms.quaternion.setFromUnitVectors(Z, d.normalize());
    ms.castShadow = true;
    g.add(ms);
    return ms;
  };
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  // A pale gravel square under the tower
  put(new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.02, 2.96), mat('#cfc6b2')), 0, 0.01, 0).receiveShadow = true;
  // Leg profile: distance of a leg's middle from the centre, and its half width, at each height
  const LV = [[0.02, 1.12, 0.17], [0.95, 0.86, 0.14], [2.15, 0.44, 0.11]];
  // Four legs, each a square of four chords with zigzag bracing on its two outer faces
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const pt = (lv, cx, cz) => V(sx * LV[lv][1] + cx * LV[lv][2], LV[lv][0], sz * LV[lv][1] + cz * LV[lv][2]);
    for (let lv = 0; lv < 2; lv++) {
      for (const [cx, cz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) beam(pt(lv, cx, cz), pt(lv + 1, cx, cz), 0.045);
      // outer faces: the one facing out along x and the one facing out along z
      for (const face of [0, 1]) {
        const corner = (l, side) => face ? pt(l, side, 1) : pt(l, 1, side);
        const a0 = corner(lv, -1), a1 = corner(lv, 1), b0 = corner(lv + 1, -1), b1 = corner(lv + 1, 1);
        const mid0 = a0.clone().lerp(b0, 0.5), mid1 = a1.clone().lerp(b1, 0.5);
        beam(a0, mid1, 0.022); beam(mid1, b0, 0.022); beam(a1, mid0, 0.022); beam(mid0, b1, 0.022);
      }
    }
  }
  // Arches between the legs, low down, one on each side
  for (let side = 0; side < 4; side++) {
    const ang = side * Math.PI / 2;
    const c = Math.cos(ang), s = Math.sin(ang);
    const prev = [];
    for (let k = 0; k <= 6; k++) {
      const u = -1 + k / 3, r = 0.98 - 0.02 * (1 - u * u);
      const along = u * 0.82, up = 0.25 + 0.42 * Math.sqrt(Math.max(0, 1 - u * u));
      // a point on the side facing +x rotated to this side
      const p = V(c * r - s * along, up, s * r + c * along);
      if (prev.length) beam(prev[0], p, 0.05);
      prev[0] = p;
    }
  }
  // First deck: a square ring with a railing
  const ring = (y, half, w, h, m) => {
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(k % 2 ? w : half * 2 + w, h, k % 2 ? half * 2 : w), m);
      const sgn = k < 2 ? 1 : -1;
      put(b, k % 2 ? sgn * half : 0, y, k % 2 ? 0 : sgn * half).castShadow = true;
    }
  };
  ring(0.98, 0.86, 0.3, 0.08, deck);
  ring(1.1, 1.0, 0.025, 0.1, iron);
  ring(2.18, 0.44, 0.24, 0.07, deck);
  put(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.7), deck), 0, 2.16, 0);
  ring(2.29, 0.55, 0.02, 0.09, iron);
  // The shaft: four corner chords tapering to the top, braced on all four faces
  const SV = [[2.15, 0.33], [3.4, 0.24], [4.7, 0.16], [6.05, 0.09]];
  for (let lv = 0; lv < 3; lv++) {
    const [y0, h0] = SV[lv], [y1, h1] = SV[lv + 1];
    for (const [cx, cz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) beam(V(cx * h0, y0, cz * h0), V(cx * h1, y1, cz * h1), 0.04);
    for (let f = 0; f < 4; f++) {
      const c = Math.cos(f * Math.PI / 2), s = Math.sin(f * Math.PI / 2);
      const at = (y, h, u) => V(c * h - s * u * h, y, s * h + c * u * h);
      const n = 2;
      for (let k = 0; k < n; k++) {
        const ya = y0 + (y1 - y0) * k / n, yb = y0 + (y1 - y0) * (k + 1) / n;
        const ha = h0 + (h1 - h0) * k / n, hb = h0 + (h1 - h0) * (k + 1) / n;
        beam(at(ya, ha, -1), at(yb, hb, 1), 0.018);
        beam(at(ya, ha, 1), at(yb, hb, -1), 0.018);
      }
    }
  }
  // Top cabin, its roof and the spire, with a lamp
  put(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.26), deck), 0, 6.12, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.32), iron), 0, 6.235, 0);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.22, 6), iron), 0, 6.36, 0);
  put(new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), lamp), 0, 6.52, 0);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.02, 0.6, 5), iron), 0, 6.85, 0);
  g.userData = { iron, deck, lamp, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const night = u.phase === 'night', dusk = u.phase === 'dusk' || u.phase === 'dawn' || u.weather === 'fog';
  u.iron.emissiveIntensity = night ? 0.55 : dusk ? 0.25 : 0;
  u.deck.emissiveIntensity = night ? 0.45 : dusk ? 0.2 : 0;
  u.lamp.emissiveIntensity = night || dusk ? 1.2 : 0;
}
