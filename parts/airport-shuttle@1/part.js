// Part: airport shuttle (airport-shuttle@1)
// 1×4 cells. A low-floor apron bus that carries passengers between the gate and the plane: very wide doors on one
// side, big windows all round, a flat roof with an air unit, and a light grey body with a coloured band. No name or
// lettering. Head lights and the inside lights glow at dusk and night. band 0 blue, 1 green, 2 orange.
export const meta = {
  name: 'airport-shuttle',
  version: 1,
  kind: 'mover',
  travel: 'road',
  speed: 1.5,
  footprint: [1, 4],
  maxHeight: 1.4,
  budget: 900,
  sizeAs: 'bus',
  params: {
    band: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase'],
};

const BAND = ['#3f6ea8', '#4f8a5b', '#e07b2e'];
const LEN = 3.7, WID = 0.96, R = 0.12;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const body = mat('#e4e6e8'), band = mat(BAND[Math.round(p.band)]), dark = mat('metal');
  const add = (geo, m, x, y, z, shadow = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; g.add(o); return o; };
  const wheel = new THREE.CylinderGeometry(R, R, 0.12, 10).rotateZ(Math.PI / 2);
  for (const x of [-WID / 2 + 0.07, WID / 2 - 0.07]) for (const z of [LEN / 2 - 0.5, -LEN / 2 + 0.5]) add(wheel, dark, x, R, z);
  add(new THREE.BoxGeometry(WID, 1.0, LEN), body, 0, R + 0.52, 0);
  add(new THREE.BoxGeometry(WID + 0.01, 0.1, LEN + 0.01), band, 0, R + 0.18, 0, false);
  // Windows: one long strip on each side, and the windscreen
  const panes = [];
  for (const sx of [-1, 1]) panes.push(add(new THREE.BoxGeometry(0.01, 0.42, LEN - 0.3), mat('glass'), sx * (WID / 2 + 0.005), R + 0.72, 0, false));
  panes.push(add(new THREE.BoxGeometry(WID - 0.12, 0.5, 0.01), mat('glass'), 0, R + 0.68, LEN / 2 + 0.005, false));
  // Three wide doors on the right side
  for (const z of [1.1, 0, -1.1]) add(new THREE.BoxGeometry(0.012, 0.78, 0.48), mat('#9aa3ab'), WID / 2 + 0.01, R + 0.45, z, false);
  add(new THREE.BoxGeometry(0.5, 0.1, 0.9), mat('#c9ccd0'), 0, R + 1.07, -0.6); // air unit
  const heads = [];
  for (const x of [-0.32, 0.32]) {
    heads.push(add(new THREE.BoxGeometry(0.12, 0.06, 0.02), mat('lampGlow'), x, R + 0.24, LEN / 2 + 0.01, false));
    add(new THREE.BoxGeometry(0.1, 0.06, 0.02), mat('signalRed'), x, R + 0.24, -LEN / 2 - 0.01, false);
  }
  g.userData = {
    heads, panes, off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffe2a3'), emissiveIntensity: 0.9 }),
    glass: mat('glass'), lit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase === undefined) return;
  const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
  for (const h of u.heads) h.material = on ? u.on : u.off;
  for (const w of u.panes) w.material = on ? u.lit : u.glass;
}
