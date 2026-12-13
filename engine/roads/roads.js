// 길 그물: 장면의 길(곧은 선분)들로 교차로와 구간을 만든다.
// 길 하나 = { from: [x, z], to: [x, z], width }. 가로(x 방향) 아니면 세로(z 방향)만 된다.
// 좌표는 칸 단위 연속값이고, 중심선이다. 폭 3인 가로길이 z 13~15칸을 덮으면 중심선 z는 14.5.
// 우측통행: 다니는 것(버스 등)은 진행 방향 오른쪽 차로(폭의 1/4만큼 오른쪽)를 달린다.

const EPS = 1e-6;

// 길이 덮는 칸들 [x, z] 목록
export function roadCells(r, w, d) {
  const out = [];
  const half = r.width / 2;
  if (r.axis === 'x') {
    const z0 = Math.round(r.from[1] - half);
    const x0 = Math.max(0, Math.floor(Math.min(r.from[0], r.to[0]))), x1 = Math.min(w, Math.ceil(Math.max(r.from[0], r.to[0])));
    for (let z = Math.max(0, z0); z < Math.min(d, z0 + r.width); z++) for (let x = x0; x < x1; x++) out.push([x, z]);
  } else {
    const xa = Math.round(r.from[0] - half);
    const z0 = Math.max(0, Math.floor(Math.min(r.from[1], r.to[1]))), z1 = Math.min(d, Math.ceil(Math.max(r.from[1], r.to[1])));
    for (let x = Math.max(0, xa); x < Math.min(w, xa + r.width); x++) for (let z = z0; z < z1; z++) out.push([x, z]);
  }
  return out;
}

// 그물 만들기: 노드(끝점과 교차점)와 구간(edge)
export function buildNetwork(roads) {
  const nodes = [];
  const keyOf = (x, z) => `${Math.round(x * 100)},${Math.round(z * 100)}`;
  const byKey = new Map();
  function node(x, z) {
    const k = keyOf(x, z);
    if (!byKey.has(k)) { const n = { id: nodes.length, x, z, edges: [], cross: false, crossWidth: { x: 0, z: 0 } }; nodes.push(n); byKey.set(k, n); }
    return byKey.get(k);
  }
  const H = roads.filter(r => r.axis === 'x'), V = roads.filter(r => r.axis === 'z');
  // 길마다 그 위에 놓인 점들(끝점 + 교차점)을 모은다
  const stops = new Map(roads.map(r => [r, []]));
  const drop = new Set();
  for (const r of roads) {
    stops.get(r).push(r.from, r.to);
  }
  for (const h of H) for (const v of V) {
    const hx0 = Math.min(h.from[0], h.to[0]), hx1 = Math.max(h.from[0], h.to[0]);
    const vz0 = Math.min(v.from[1], v.to[1]), vz1 = Math.max(v.from[1], v.to[1]);
    const x = v.from[0], z = h.from[1];
    // 끝이 상대 길의 폭 안에 들어오면 이어진 것으로 본다 (T자, ㄱ자 길)
    if (x >= hx0 - v.width / 2 - EPS && x <= hx1 + v.width / 2 + EPS && z >= vz0 - h.width / 2 - EPS && z <= vz1 + h.width / 2 + EPS) {
      stops.get(h).push([x, z]);
      stops.get(v).push([x, z]);
      // 상대 길 폭 안에서 끝나는 끝점은 교차점으로 당긴다 (교차로 한가운데서 막다른 길이 생기지 않게)
      for (const p of [h.from, h.to]) if (Math.abs(p[0] - x) <= v.width / 2 + EPS && Math.abs(p[0] - x) > EPS) drop.add(p);
      for (const p of [v.from, v.to]) if (Math.abs(p[1] - z) <= h.width / 2 + EPS && Math.abs(p[1] - z) > EPS) drop.add(p);
      const n = node(x, z);
      n.cross = true;
      n.crossWidth.x = Math.max(n.crossWidth.x, h.width); // x 방향 길의 폭 (z 방향으로 달리는 차가 건너는 폭)
      n.crossWidth.z = Math.max(n.crossWidth.z, v.width);
    }
  }
  const edges = [];
  for (const r of roads) {
    const ax = r.axis === 'x' ? 0 : 1;
    const pts = stops.get(r).filter(p => !drop.has(p)).map(p => (ax === 0 ? [p[0], r.from[1]] : [r.from[0], p[1]]));
    pts.sort((a, b) => a[ax] - b[ax]);
    const uniq = pts.filter((p, i) => i === 0 || Math.abs(p[ax] - pts[i - 1][ax]) > EPS);
    for (let i = 0; i < uniq.length - 1; i++) {
      const a = node(uniq[i][0], uniq[i][1]), b = node(uniq[i + 1][0], uniq[i + 1][1]);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < EPS) continue;
      // 양쪽 방향을 따로 둔다
      for (const [p, q] of [[a, b], [b, a]]) {
        const e = { id: edges.length, from: p, to: q, len, axis: r.axis, width: r.width, dx: (q.x - p.x) / len, dz: (q.z - p.z) / len, road: r };
        edges.push(e);
        p.edges.push(e);
      }
    }
  }
  for (const e of edges) e.reverse = edges.find(o => o.from === e.to && o.to === e.from && o.road === e.road);
  return { nodes, edges };
}

// 진행 방향 오른쪽 차로 위의 점
export function lanePoint(e, t) {
  const off = e.width / 4;
  return { x: e.from.x + e.dx * t - e.dz * off, z: e.from.z + e.dz * t + e.dx * off };
}

// 어떤 점에서 가장 가까운 구간과 그 위치
export function nearestEdge(net, gx, gz) {
  let best = null, bd = Infinity;
  for (const e of net.edges) {
    const t = Math.max(0, Math.min(e.len, (gx - e.from.x) * e.dx + (gz - e.from.z) * e.dz));
    const p = lanePoint(e, t);
    const dd = Math.hypot(p.x - gx, p.z - gz);
    if (dd < bd - EPS) { bd = dd; best = { edge: e, t, dist: dd }; }
  }
  return best;
}

// 어떤 칸이 덮는 길 (없으면 null)
export function roadAtCell(roads, x, z, w, d) {
  for (const r of roads) if (roadCells(r, w, d).some(([cx, cz]) => cx === x && cz === z)) return r;
  return null;
}
