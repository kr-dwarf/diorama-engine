// Who goes where (0.88): arcs from each person's home to their work, their school and the shop they go to most, and
// each bus line as a loop through its stops, drawn over the board while the page shows them. Only for looks; the
// places come from people.js and nothing here is saved.
export const ROUTE_COLORS = { work: '#3f6ea8', school: '#4f8a5b', shop: '#e07b39', bus: '#8a5ac8' };

export function createRouteLook(THREE) {
  const group = new THREE.Group();
  group.name = 'routes';
  group.visible = false;
  const mats = Object.fromEntries(Object.entries(ROUTE_COLORS).map(([k, c]) => [k, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false })]));
  const dim = Object.fromEntries(Object.entries(ROUTE_COLORS).map(([k, c]) => [k, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.18, depthWrite: false })]));
  let key = '';
  function clear() {
    for (const o of [...group.children]) { group.remove(o); o.geometry.dispose(); }
    key = '';
  }
  // arcs: [{ kind, a: {x, y, z}, b: {x, y, z}, own }] in world units; loops: [[{x, y, z}, ...]] for bus lines
  function show(arcs, loops, focus) {
    const k = JSON.stringify([arcs, loops, focus]);
    if (k === key) return;
    clear();
    key = k;
    const by = new Map();
    const push = (kind, faint, pts) => { const id = `${kind}|${faint}`; if (!by.has(id)) by.set(id, []); by.get(id).push(...pts); };
    for (const r of arcs) {
      const d = Math.hypot(r.b.x - r.a.x, r.b.z - r.a.z), h = Math.min(3, 0.4 + d * 0.12), seg = 14;
      const pts = [];
      for (let i = 0; i <= seg; i++) {
        const f = i / seg;
        pts.push(r.a.x + (r.b.x - r.a.x) * f, r.a.y + (r.b.y - r.a.y) * f + Math.sin(Math.PI * f) * h, r.a.z + (r.b.z - r.a.z) * f);
      }
      const segs = [];
      for (let i = 0; i < seg; i++) segs.push(...pts.slice(i * 3, i * 3 + 6));
      push(r.kind, focus && !r.own ? 1 : 0, segs);
    }
    for (const loop of loops) {
      const segs = [];
      for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length]; segs.push(p.x, p.y + 0.15, p.z, q.x, q.y + 0.15, q.z); }
      push('bus', focus ? 1 : 0, segs);
    }
    for (const [id, arr] of by) {
      const [kind, faint] = id.split('|');
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      const l = new THREE.LineSegments(g, (faint === '1' ? dim : mats)[kind]);
      l.renderOrder = 5;
      group.add(l);
    }
  }
  return { group, show, clear, count: () => group.children.length };
}
