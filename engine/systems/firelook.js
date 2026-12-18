// What a fire looks like (0.76): flickering flames over the roof and smoke rising from it, and only fading smoke
// once it is out. Only for looks: the fire itself is kept by events.js and is never saved.
const PUFFS = 6, FLAMES = 3;

export function createFireLook(THREE) {
  const group = new THREE.Group();
  group.name = 'fires';
  const flameGeo = new THREE.ConeGeometry(0.16, 0.5, 6);
  const puffGeo = new THREE.IcosahedronGeometry(0.2, 0);
  const flameMat = new THREE.MeshStandardMaterial({ color: '#ff8a2a', emissive: '#ff5a10', emissiveIntensity: 1.6, roughness: 0.6, flatShading: true });
  const coreMat = new THREE.MeshStandardMaterial({ color: '#ffd25a', emissive: '#ffb02a', emissiveIntensity: 1.8, roughness: 0.6, flatShading: true });
  const fires = new Map();

  function add(id, x, y, z, size) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const flames = [];
    for (let k = 0; k < FLAMES; k++) {
      const a = (k / FLAMES) * Math.PI * 2;
      const f = new THREE.Mesh(flameGeo, k === 0 ? coreMat : flameMat);
      f.position.set(Math.cos(a) * 0.18 * size, 0.2, Math.sin(a) * 0.18 * size);
      f.scale.setScalar(size);
      g.add(f);
      flames.push(f);
    }
    const puffs = [];
    for (let k = 0; k < PUFFS; k++) {
      const m = new THREE.MeshStandardMaterial({ color: '#4a4a4c', roughness: 1, flatShading: true, transparent: true, opacity: 0.5, depthWrite: false });
      const p = new THREE.Mesh(puffGeo, m);
      g.add(p);
      puffs.push(p);
    }
    group.add(g);
    fires.set(id, { g, flames, puffs, size, out: false, fade: 1 });
  }
  function remove(id) {
    const f = fires.get(id);
    if (!f) return;
    group.remove(f.g);
    for (const p of f.puffs) p.material.dispose();
    fires.delete(id);
  }
  // list: [{ id, x, y, z, size, out, fade (1 to 0 while the smoke clears) }]
  function sync(list) {
    const keep = new Set();
    for (const it of list) {
      keep.add(it.id);
      if (!fires.has(it.id)) add(it.id, it.x, it.y, it.z, it.size);
      const f = fires.get(it.id);
      f.out = it.out; f.fade = it.fade;
    }
    for (const id of [...fires.keys()]) if (!keep.has(id)) remove(id);
  }
  // t: simulated seconds, so a replay looks the same
  function tick(t) {
    for (const [id, f] of fires) {
      const s = f.size, seed = (id.length * 7) % 10;
      f.flames.forEach((fl, k) => {
        fl.visible = !f.out;
        fl.scale.set(s * (0.9 + 0.15 * Math.sin(t * 7 + k * 2.3 + seed)), s * (0.8 + 0.35 * Math.sin(t * 9 + k * 1.7 + seed)), s * (0.9 + 0.15 * Math.cos(t * 6 + k)));
      });
      f.puffs.forEach((p, k) => {
        const u = (t * 0.22 + k / PUFFS + seed / 10) % 1;
        p.position.set(Math.sin(k * 2.1 + u * 2) * 0.12 * s + u * 0.25, 0.3 + u * 1.6 * s, Math.cos(k * 1.3) * 0.12 * s);
        p.scale.setScalar(s * (0.6 + u * 1.5));
        p.material.color.set(f.out ? '#9a9a9a' : '#4a4a4c');
        p.material.opacity = (1 - u) * (f.out ? 0.4 * f.fade : 0.6);
      });
    }
  }
  function clear() { for (const id of [...fires.keys()]) remove(id); }
  return { group, sync, tick, clear, get count() { return fires.size; } };
}
