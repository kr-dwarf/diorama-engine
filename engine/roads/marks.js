// Road markings: the yellow center line and the white crosswalk stripes, laid on the ground as it is
// (moved out of engine.js in 0.41; unchanged). net is the road network, ground the ground (heightAt, width, depth).

export function buildRoadMarks(THREE, net, ground, lineMat, markMat) {
  const group = new THREE.Group();
  group.name = 'road-marks';
  const yellow = [], white = [];
  // One quad on the ground: center (cx, cz), direction (ux, uz), half length a, half width b
  function quad(out, cx, cz, ux, uz, a, b) {
    const vx = -uz, vz = ux, pts = [];
    for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const gx = cx + ux * a * sa + vx * b * sb, gz = cz + uz * a * sa + vz * b * sb;
      pts.push([gx - ground.width / 2, ground.heightAt(gx, gz) + 0.03, gz - ground.depth / 2]);
    }
    for (const k of [0, 2, 1, 0, 3, 2]) out.push(...pts[k]); // facing up
  }
  // Crossings kept by squares of 8 cells (0.41), so each piece of line asks only the crossings near it
  const crossings = new Map(), SQ = 8;
  let crossReach = 0;
  for (const n of net.nodes) {
    if (!n.cross) continue;
    crossReach = Math.max(crossReach, n.crossWidth.x / 2 + 0.9, n.crossWidth.z / 2 + 0.9);
    const key = Math.floor(n.x / SQ) * 65536 + Math.floor(n.z / SQ);
    if (!crossings.has(key)) crossings.set(key, []);
    crossings.get(key).push(n);
  }
  const crossBox = (x, z) => {
    if (!crossings.size) return false;
    for (let sx = Math.floor((x - crossReach) / SQ); sx <= Math.floor((x + crossReach) / SQ); sx++) {
      for (let sz = Math.floor((z - crossReach) / SQ); sz <= Math.floor((z + crossReach) / SQ); sz++) {
        for (const n of crossings.get(sx * 65536 + sz) || []) if (Math.abs(x - n.x) < n.crossWidth.z / 2 + 0.9 && Math.abs(z - n.z) < n.crossWidth.x / 2 + 0.9) return true;
      }
    }
    return false;
  };
  // Yellow center line (roads of width 2+), in half-cell pieces that follow the ground
  for (const e of net.edges) {
    if (e.width < 2 || e.dx + e.dz < 0) continue; // one direction only
    for (let t = 0; t < e.len - 1e-6; t += 0.5) {
      const tt = Math.min(e.len, t + 0.5), mid = (t + tt) / 2;
      const x = e.from.x + e.dx * mid, z = e.from.z + e.dz * mid;
      if (crossBox(x, z)) continue;
      quad(yellow, x, z, e.dx, e.dz, (tt - t) / 2, 0.035);
    }
  }
  // Crosswalks: white stripes in front of each approach to a crossing
  for (const n of net.nodes) {
    if (!n.cross) continue;
    for (const e of n.edges) {
      if (e.width < 2) continue;
      const half = (e.axis === 'x' ? n.crossWidth.z : n.crossWidth.x) / 2;
      const d0 = half + 0.45;
      if (e.len < d0 + 0.5) continue;
      const cx = n.x + e.dx * d0, cz = n.z + e.dz * d0;
      const bars = Math.max(2, Math.floor(e.width / 0.32));
      for (let i = 0; i < bars; i++) {
        const off = -e.width / 2 + (i + 0.5) * (e.width / bars);
        quad(white, cx - e.dz * off, cz + e.dx * off, e.dx, e.dz, 0.32, 0.07);
      }
    }
  }
  for (const [arr, m] of [[yellow, lineMat], [white, markMat]]) {
    if (!arr.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    group.add(mesh);
  }
  return group;
}
