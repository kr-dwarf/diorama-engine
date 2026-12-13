// 다니는 것(버스 등)의 움직임. 화면(THREE)과 상관없는 계산만 한다.
// 길 그물의 구간을 따라 오른쪽 차로로 달리고, 교차로에서는 다음 구간을 고른다.
// 신호등이 있는 교차로에서는 빨강과 노랑에 정지선 앞에 선다. 같은 줄 앞차와는 간격을 둔다.
// 교차로 안에 다른 방향에서 온 차가 있으면 정지선에서 기다린다 (먼저 들어간 차가 먼저).
import { lanePoint } from '../roads/roads.js';

const ACCEL = 1.6;   // 칸/초²
const BRAKE = 3.2;   // 칸/초²
const GAP = 0.7;     // 앞차와 띄우는 거리 (칸)
const LINE = 0.25;   // 교차로 가장자리에서 정지선까지 (칸)

// 구간 끝 교차로의 가장자리까지 거리: 가로지르는 길 폭의 절반
function halfAt(n, axis) {
  if (!n.cross) return 0;
  return (axis === 'x' ? n.crossWidth.z : n.crossWidth.x) / 2;
}
const crossHalf = e => halfAt(e.to, e.axis);

// 교차로 n 안에 있는가: 들어오는 구간의 정지선을 넘었거나, 나가는 구간에서 아직 교차로를 다 못 빠져나갔으면
function inBox(m, n) {
  const e = m.edge;
  if (e.to === n && m.t > stopT(e, m.len) + 0.01) return true;
  if (e.from === n && m.t < halfAt(n, e.axis) + m.len / 2 + LINE) return true;
  return false;
}

// 정지선에서 앞머리가 설 때의 t
export function stopT(e, len) {
  return e.len - crossHalf(e) - LINE - len / 2;
}

export function pickNext(e, rng) {
  const outs = e.to.edges.filter(o => o !== e.reverse);
  if (!outs.length) return e.reverse || e;
  return outs[Math.floor(rng() * outs.length) % outs.length];
}

// m: { edge, t, v, vmax, len, next }
export function placeMover(m, hit, rng) {
  m.edge = hit.edge;
  m.t = Math.min(hit.edge.len, Math.max(0, hit.t));
  m.v = 0;
  m.next = pickNext(m.edge, rng);
}

// 한 걸음. light(axis) → 'green' | 'yellow' | 'red' (신호등 있는 교차로만)
export function stepMovers(list, dt, light, rng) {
  if (dt <= 0) return;
  // 앞차부터 움직이게 구간 위 위치 순서로
  const order = [...list].sort((a, b) => b.t - a.t);
  for (const m of order) {
    const e = m.edge;
    let limit = Infinity; // 이번 구간 기준으로 갈 수 있는 가장 먼 t
    // 신호
    if (e.to.cross && e.to.signal) {
      const s = light(e.axis);
      const st = stopT(e, m.len);
      if (s !== 'green' && m.t <= st + 0.05) {
        // 노랑인데 이미 정지선에 거의 닿았고 빠르면 그냥 지나간다
        const canStop = s === 'red' || (st - m.t) > (m.v * m.v) / (2 * BRAKE) * 0.6;
        if (canStop) limit = Math.min(limit, st);
      }
    }
    // 교차로가 비었나: 정지선 앞에 있는 차는, 다른 길에서 와서 교차로 안에 있는 차가 있으면 기다린다
    if (e.to.cross) {
      const st = stopT(e, m.len);
      if (m.t <= st + 0.01) {
        const busy = list.some(o => o !== m && o.edge !== e && o.edge !== m.next && inBox(o, e.to));
        if (busy) limit = Math.min(limit, st);
      }
    }
    // 앞차 (같은 구간, 또는 다음 구간 앞쪽)
    for (const o of list) {
      if (o === m) continue;
      let ahead = null;
      if (o.edge === e && o.t > m.t) ahead = o.t;
      else if (o.edge === m.next) ahead = e.len + o.t;
      if (ahead === null) continue;
      limit = Math.min(limit, ahead - (o.len + m.len) / 2 - GAP);
    }
    // 속도: 가속하되, 멈춰야 할 곳까지 제동 거리 안에서
    let v = Math.min(m.vmax, m.v + ACCEL * dt);
    if (Number.isFinite(limit)) v = Math.min(v, Math.sqrt(Math.max(0, 2 * BRAKE * (limit - m.t))));
    let nt = m.t + v * dt;
    if (nt > limit) nt = Math.max(m.t, limit);
    m.v = (nt - m.t) / dt;
    m.t = nt;
    // 구간 끝을 넘으면 다음 구간으로
    let guard = 0;
    while (m.t >= m.edge.len && guard++ < 4) {
      m.t -= m.edge.len;
      m.edge = m.next;
      m.next = pickNext(m.edge, rng);
    }
  }
}

export function moverPose(m) {
  const p = lanePoint(m.edge, m.t);
  return { x: p.x, z: p.z, heading: Math.atan2(m.edge.dx, m.edge.dz) };
}
