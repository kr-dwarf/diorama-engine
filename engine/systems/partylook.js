// What a birthday party looks like from outside (0.87): a bunch of balloons tied above the house, bobbing in the
// air. Only for looks: who is at the party is worked out by people.js and is never saved.
const COLORS = ['#e8505b', '#f2b233', '#4f8fd0', '#62b85a', '#c06fd0'];

export function createPartyLook(THREE) {
  const group = new THREE.Group();
  group.name = 'parties';
  const ballGeo = new THREE.SphereGeometry(0.12, 8, 6);
  const stringGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.5, 3);
  const mats = COLORS.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, flatShading: true }));
  const stringMat = new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 1 });
  const parties = new Map();
  function add(id, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const balls = [];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2, b = new THREE.Group();
      b.position.set(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1);
      const ball = new THREE.Mesh(ballGeo, mats[(k + id.length) % mats.length]);
      ball.position.y = 0.55 + (k % 2) * 0.1;
      ball.scale.y = 1.2;
      const str = new THREE.Mesh(stringGeo, stringMat);
      str.position.y = 0.25;
      b.add(ball, str);
      g.add(b);
      balls.push(b);
    }
    group.add(g);
    parties.set(id, { g, balls });
  }
  function remove(id) {
    const p = parties.get(id);
    if (!p) return;
    group.remove(p.g);
    parties.delete(id);
  }
  // list: [{ id (the house), x, y (the roof top), z }]
  function sync(list) {
    const keep = new Set();
    for (const it of list) {
      keep.add(it.id);
      if (!parties.has(it.id)) add(it.id, it.x, it.y, it.z);
    }
    for (const id of [...parties.keys()]) if (!keep.has(id)) remove(id);
  }
  // t: simulated seconds, so a replay looks the same
  function tick(t) {
    for (const p of parties.values()) p.balls.forEach((b, k) => { b.rotation.z = Math.sin(t * 1.3 + k * 1.7) * 0.18; b.rotation.x = Math.cos(t * 1.1 + k) * 0.12; });
  }
  function clear() { for (const id of [...parties.keys()]) remove(id); }
  return { group, sync, tick, clear, get count() { return parties.size; } };
}
