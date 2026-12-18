// Part: highway lamp (highway-lamp@1)
// 1×1 cell. A tall roadside light pole with two arms reaching out to each side and a long flat lamp head on each,
// for wide roads, bridges and tunnel approaches. The lamps come on at dusk, night and dawn and in fog, with a soft pool
// of light on the ground under each.
export const meta = {
  name: 'highway-lamp',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.75,
  budget: 500,
  listens: ['dayPhase', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const steel = mat('#8d9398', { roughness: 0.5, metalness: 0.4 });
  const add = (geo, m, x, y, z, rz = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.z = rz; me.castShadow = true; g.add(me); return me; };
  add(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 10), mat('#a9a49b'), 0, 0.03, 0);
  add(new THREE.CylinderGeometry(0.03, 0.045, 1.66, 8), steel, 0, 0.86, 0);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.4, 0.03, 0.03), steel, sx * 0.2, 1.62, 0, sx * -0.15);
  const bulb = new THREE.MeshStandardMaterial({ color: '#e9e3cf', emissive: '#ffe2a3', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const pool = new THREE.MeshBasicMaterial({ color: '#ffe2a3', transparent: true, opacity: 0, depthWrite: false });
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.16, 0.04, 0.09), steel, sx * 0.4, 1.69, 0);
    add(new THREE.BoxGeometry(0.14, 0.015, 0.07), bulb, sx * 0.4, 1.665, 0);
    const pl = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), pool);
    pl.rotation.x = -Math.PI / 2; pl.position.set(sx * 0.4, 0.01, 0); pl.renderOrder = 1;
    g.add(pl);
  }
  g.userData = { bulb, pool, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const on = u.phase !== 'day' || u.weather === 'fog';
  u.bulb.emissiveIntensity = on ? 2 : 0;
  u.pool.opacity = on ? 0.3 : 0;
}
