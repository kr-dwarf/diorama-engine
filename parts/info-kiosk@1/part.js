// Part: information kiosk (info-kiosk@1)
// 1×1 cells. A round tourist information kiosk: a short glass drum with a counter window, a domed copper-green roof
// with a ball on top, a map board on a stand beside it and a rack of leaflets. The map shows only coloured shapes,
// no names. The glass and the map board glow at dusk and night; snow lies on the dome in winter.
export const meta = {
  name: 'info-kiosk',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.4,
  budget: 600,
  sizeAs: 'free',
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const green = mat('#5f9a86'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), green), -0.1, 0.1, -0.1).castShadow = true;
  const drum = put(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 12), mat('glass')), -0.1, 0.475, -0.1);
  drum.castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.05, 12), green), -0.1, 0.775, -0.1);
  put(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), green), -0.1, 0.8, -0.1).castShadow = true;
  put(new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), mat('#c9a24a')), -0.1, 1.12, -0.1);
  put(box(0.3, 0.04, 0.1, green), -0.1, 0.42, 0.22); // counter
  const snow = put(new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 4, 0, Math.PI * 2, 0, Math.PI / 3), mat('snow')), -0.1, 0.83, -0.1);
  snow.visible = false;
  // Map board on a stand
  put(box(0.04, 0.4, 0.04, dark), 0.33, 0.2, 0.3);
  const map = put(box(0.3, 0.22, 0.02, mat('#e8e2cf')), 0.33, 0.48, 0.32);
  map.rotation.x = -0.3;
  for (const [x, y, c] of [[-0.06, 0.03, '#86b86a'], [0.05, -0.04, '#5f9fc4'], [0.07, 0.05, '#e2b23c']]) put(box(0.08, 0.06, 0.005, mat(c)), x, y, 0.012, map);
  put(box(0.16, 0.24, 0.08, mat('#b9bec3')), 0.32, 0.12, -0.3); // leaflet rack
  g.userData = {
    drum, map, snow,
    glass: mat('glass'), glassLit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }),
    paper: mat('#e8e2cf'), paperLit: mat('#fff7dc', { emissive: new THREE.Color('#ffefc0'), emissiveIntensity: 0.6 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) {
    const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
    u.drum.material = on ? u.glassLit : u.glass;
    u.map.material = on ? u.paperLit : u.paper;
  }
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}
