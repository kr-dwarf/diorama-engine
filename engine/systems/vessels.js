// Ships and planes. Pure math, no rendering (no THREE).
// Ships sail over water cells (sea and painted water): they pick a far point of open water, find a path there
// over the water grid, and steer along it with a limited turn rate. They slow down to keep clear of each other.
// Planes fly over the whole board at their own height: they steer toward random points inside the board,
// bank into turns and climb or sink gently. Neither one touches roads, traffic lights or the ground.

const SHIP_TURN = 0.9;   // rad/s at full speed
const SHIP_ACCEL = 0.6;  // cells/s²
const SHIP_GAP = 0.8;    // clear water kept to the ship ahead (cells)
const PLANE_TURN = 0.55; // rad/s
const PLANE_MARGIN = 6;  // cells kept from the board edge for turn points (about one turning circle)

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ── Water grid ─────────────────────────────────────────
// water[i] = 1 for a water cell. open[i] = 1 when the cell and all 8 around it are water and it is not on
// the board edge, so a ship's hull stays off the shore while it sails through open cells.
export function waterGrid(w, d, isWater) {
  const water = new Uint8Array(w * d), open = new Uint8Array(w * d);
  let count = 0, openCount = 0;
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if (isWater(x, z)) { water[z * w + x] = 1; count++; }
  for (let z = 1; z < d - 1; z++) for (let x = 1; x < w - 1; x++) {
    let all = 1;
    for (let dz = -1; dz <= 1 && all; dz++) for (let dx = -1; dx <= 1; dx++) if (!water[(z + dz) * w + x + dx]) { all = 0; break; }
    if (all) { open[z * w + x] = 1; openCount++; }
  }
  return { w, d, water, open, count, openCount };
}

const cellOf = (grid, x, z) => {
  const cx = Math.floor(x), cz = Math.floor(z);
  return cx < 0 || cz < 0 || cx >= grid.w || cz >= grid.d ? -1 : cz * grid.w + cx;
};
export function isWaterAt(grid, x, z) { const i = cellOf(grid, x, z); return i >= 0 && grid.water[i] === 1; }

// Nearest water cell centre to (x, z) within r cells, or null
export function nearestWater(grid, x, z, r = 3) {
  let best = null, bd = Infinity;
  const cx = Math.floor(x), cz = Math.floor(z);
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const gx = cx + dx, gz = cz + dz;
    if (gx < 0 || gz < 0 || gx >= grid.w || gz >= grid.d || !grid.water[gz * grid.w + gx]) continue;
    const dd = Math.hypot(gx + 0.5 - x, gz + 0.5 - z);
    if (dd < bd) { bd = dd; best = [gx + 0.5, gz + 0.5]; }
  }
  return best;
}

// Breadth-first search over water cells (8 directions, no cutting past a land corner).
function bfs(grid, start) {
  const { w, d, water } = grid;
  const dist = new Int32Array(w * d).fill(-1), prev = new Int32Array(w * d).fill(-1);
  const q = [start]; dist[start] = 0;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % w, z = (i / w) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= d) continue;
      const j = nz * w + nx;
      if (!water[j] || dist[j] >= 0) continue;
      if (dx && dz && (!water[z * w + nx] || !water[nz * w + x])) continue;
      dist[j] = dist[i] + 1; prev[j] = i; q.push(j);
    }
  }
  return { dist, prev, order: q };
}

// Is the straight line a→b over water the whole way? (checked every quarter cell, with a little width)
function clearLine(grid, a, b, wide) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 4);
  for (let k = 0; k <= n; k++) {
    const x = a[0] + (b[0] - a[0]) * k / Math.max(1, n), z = a[1] + (b[1] - a[1]) * k / Math.max(1, n);
    const i = cellOf(grid, x, z);
    if (i < 0 || !(wide ? grid.open[i] : grid.water[i])) return false;
  }
  return true;
}

// A new route from (x, z) to a point of open water some way off. Returns a list of [x, z] turn points.
export function shipRoute(grid, x, z, rng, away = null, pull = true) {
  const start = cellOf(grid, x, z);
  if (start < 0 || !grid.water[start]) return [];
  const { dist, prev, order } = bfs(grid, start);
  const useOpen = order.some(i => grid.open[i] && i !== start);
  const pool = order.filter(i => i !== start && (!useOpen || grid.open[i]));
  if (!pool.length) return [];
  const maxD = dist[pool[pool.length - 1]];
  let far = pool.filter(i => dist[i] >= Math.min(6, maxD) && dist[i] <= 30);
  if (away) {
    // Turn back: only goals on the far side from the ship in the way
    const back = (far.length ? far : pool).filter(i => ((i % grid.w) + 0.5 - x) * (away[0] - x) + (((i / grid.w) | 0) + 0.5 - z) * (away[1] - z) < 0);
    if (back.length) far = back;
  }
  const pickFrom = far.length ? far : pool;
  const goal = pickFrom[Math.floor(rng() * pickFrom.length) % pickFrom.length];
  return routeAlong(grid, x, z, start, goal, prev, useOpen, pull);
}

// The turn points from start to goal over the bfs tree (prev)
function routeAlong(grid, x, z, start, goal, prev, useOpen, pull) {
  const cells = [];
  for (let i = goal; i >= 0 && i !== start; i = prev[i]) cells.push(i);
  cells.reverse();
  const pts = cells.map(i => [(i % grid.w) + 0.5, ((i / grid.w) | 0) + 0.5]);
  // A ship wedged against the shore takes the plain cell-by-cell path (no shortcuts across the corner)
  if (!pull) return [[(start % grid.w) + 0.5, ((start / grid.w) | 0) + 0.5], ...pts];
  // Pull the string: skip turn points that can be seen past
  const out = [];
  let from = [x, z], k = 0;
  while (k < pts.length) {
    let j = pts.length - 1;
    while (j > k && !clearLine(grid, from, pts[j], useOpen && grid.open[cellOf(grid, from[0], from[1])])) j--;
    out.push(pts[j]); from = pts[j]; k = j + 1;
  }
  return out;
}

// A route from (x, z) to the water cell at (tx, tz) (0.74: a boat calling at a pier), or null when there is no way
export function shipRouteTo(grid, x, z, tx, tz) {
  const start = cellOf(grid, x, z), goal = cellOf(grid, tx, tz);
  if (start < 0 || goal < 0 || !grid.water[start] || !grid.water[goal]) return null;
  if (start === goal) return [[tx, tz]];
  const { dist, prev } = bfs(grid, start);
  if (!(dist[goal] >= 0)) return null;
  const r = routeAlong(grid, x, z, start, goal, prev, false, true);
  if (r.length) r[r.length - 1] = [tx, tz];
  return r;
}

// s: { x, z, h, v, vmax, len, route, wait, id }
export function seatShip(s, grid, x, z, rng) {
  const p = isWaterAt(grid, x, z) ? [x, z] : nearestWater(grid, x, z, 3);
  if (!p) return false;
  s.x = p[0]; s.z = p[1]; s.v = 0; s.wait = 0;
  s.route = shipRoute(grid, s.x, s.z, rng);
  if (!Number.isFinite(s.h)) s.h = s.route.length ? Math.atan2(s.route[0][0] - s.x, s.route[0][1] - s.z) : 0;
  return true;
}

export function stepShips(list, dt, grid, rng) {
  if (dt <= 0) return;
  for (const s of list) {
    // Stopped at a pier, or arrived at one and about to stop there (0.74, see stepFerryCalls)
    if (s.dwell > 0 || (s.callAt && (!s.route || !s.route.length))) { s.v = 0; continue; }
    if (!s.route || !s.route.length) {
      s.route = shipRoute(grid, s.x, s.z, s.rng || rng);
      if (!s.route.length) { s.v = 0; continue; }
    }
    let [tx, tz] = s.route[0];
    if (Math.hypot(tx - s.x, tz - s.z) < 0.6) { s.route.shift(); if (!s.route.length) continue; [tx, tz] = s.route[0]; }
    let want = Math.atan2(tx - s.x, tz - s.z);
    // Other ships close in front. Ships meeting head-on both keep to the right and pass; a ship crossing
    // ahead is steered away from; a ship going the same way is followed at a distance. When two ships
    // can't pass (a narrow channel), the one with the later id turns back after a few seconds.
    let slow = 1, bias = 0, held = null;
    const fx = Math.sin(s.h), fz = Math.cos(s.h);
    // A ship that has been held up for a long time slips past the others for a few seconds (no jams)
    s.ghost = Math.max(0, (s.ghost || 0) - dt);
    if (s.v < 0.05) s.patience = (s.patience || 0) + dt; else s.patience = 0;
    if (s.patience > 8) { s.ghost = 4; s.patience = 0; }
    for (const o of list) {
      if (o === s || s.ghost > 0 || o.ghost > 0) continue;
      const dx = o.x - s.x, dz = o.z - s.z, dist = Math.hypot(dx, dz) || 0.001;
      const need = (s.len + o.len) / 2 + SHIP_GAP;
      if (dist > need * 2.2) continue;
      const ahead = (dx * fx + dz * fz) / dist;
      if (ahead < 0.2) continue;
      const facing = -(dx * Math.sin(o.h) + dz * Math.cos(o.h)) / dist > 0.3;
      const right = (-dx * fz + dz * fx) / dist; // > 0: the other ship is on our right
      const close = Math.max(0, Math.min(1, 1 - (dist - need) / (need * 1.2)));
      bias += (facing ? -1 : right > 0 ? 1 : -1) * 0.9 * close * ahead;
      // Only a ship in our path (not just near it) makes us stop
      const along = ahead * dist, inPath = Math.abs(right * dist) < 0.9;
      if (!inPath) { slow = Math.min(slow, Math.max(0.5, 1 - close)); continue; }
      const room = Math.max(0, Math.min(1, (along - need) / (need * 0.6)));
      slow = Math.min(slow, facing ? Math.max(0.25, room) : room);
      if (along < need) { slow = 0; if (facing && String(s.id) > String(o.id)) held = o; }
    }
    // Keep off the shore: steer around other ships only where there is water to do it,
    // and ease off when the water just ahead runs out
    const probe = (hh, r) => isWaterAt(grid, s.x + Math.sin(hh) * r, s.z + Math.cos(hh) * r);
    const reach = s.len / 2 + 0.6;
    const dodge = want + Math.max(-1.1, Math.min(1.1, bias));
    if (bias && probe(dodge, reach) && probe(dodge, reach * 0.6)) want = dodge;
    if (!probe(s.h, reach + 0.4)) slow = Math.min(slow, 0.3);
    if (held) { s.wait += dt; if (s.wait > 3) { s.route = shipRoute(grid, s.x, s.z, s.rng || rng, [held.x, held.z]); s.wait = 0; } }
    else s.wait = 0;
    const dh = wrap(want - s.h);
    const turn = SHIP_TURN * (0.5 + 0.5 * s.v / s.vmax);
    s.h = wrap(s.h + Math.max(-turn * dt, Math.min(turn * dt, dh)));
    // Slow down for sharp turns and when blocked
    const target = s.vmax * slow * Math.max(0.2, Math.cos(Math.min(Math.PI / 2, Math.abs(dh))));
    s.v += Math.max(-SHIP_ACCEL * 2 * dt, Math.min(SHIP_ACCEL * dt, target - s.v));
    const nx = s.x + Math.sin(s.h) * s.v * dt, nz = s.z + Math.cos(s.h) * s.v * dt;
    // The bow never leaves the water: if it would, stop and turn in place this step
    const bow = s.len / 2;
    if (isWaterAt(grid, nx + Math.sin(s.h) * bow, nz + Math.cos(s.h) * bow) && isWaterAt(grid, nx, nz)) { s.x = nx; s.z = nz; }
    else {
      // Bow at the shore: stop and turn in place toward the route; after a while pick a new route
      s.v = 0; s.stuck = (s.stuck || 0) + dt;
      // The turn point lies in the end of the water, closer than the bow reaches (0.79: a longer ship at the end of
      // a narrow stream stopped short of its last point for good): count it as reached and go on from here
      if (s.route.length && Math.hypot(tx - s.x, tz - s.z) < bow + 0.6) { s.route.shift(); continue; }
      // Pushed off its line (by dodging another ship) so that land now lies between it and its next turn point:
      // take the plain cell-by-cell way from here
      if (s.route.length && !clearLine(grid, [s.x, s.z], s.route[0], false)) s.route = shipRoute(grid, s.x, s.z, s.rng || rng, null, false);
      // Still wedged after a moment: back off slowly while turning
      const bx = s.x - Math.sin(s.h) * 0.3 * dt, bz = s.z - Math.cos(s.h) * 0.3 * dt;
      if (s.stuck > 1 && isWaterAt(grid, bx, bz) && isWaterAt(grid, bx - Math.sin(s.h) * bow, bz - Math.cos(s.h) * bow)) { s.x = bx; s.z = bz; }
      if (s.stuck > 2) { s.route = shipRoute(grid, s.x, s.z, s.rng || rng, null, false); s.stuck = 0; }
      continue;
    }
    s.stuck = 0;
  }
}

export const shipPose = s => ({ x: s.x, z: s.z, heading: s.h });

// ── Planes ─────────────────────────────────────────────
// p: { x, z, y, h, v, vmax, alt, bank, pitch, tx, tz, timer }
function newTurnPoint(p, w, d, rng) {
  const mx = Math.min(PLANE_MARGIN, w / 3), mz = Math.min(PLANE_MARGIN, d / 3);
  for (let k = 0; k < 12; k++) {
    const tx = mx + rng() * (w - 2 * mx), tz = mz + rng() * (d - 2 * mz);
    if (Math.hypot(tx - p.x, tz - p.z) >= Math.min(8, Math.max(w, d) / 3) || k === 11) { p.tx = tx; p.tz = tz; break; }
  }
  p.timer = 0;
}
export function seatPlane(p, x, z, alt, w, d, rng) {
  p.x = Math.min(w, Math.max(0, x)); p.z = Math.min(d, Math.max(0, z));
  p.alt = alt; p.y = alt; p.v = p.vmax; p.bank = 0; p.pitch = 0;
  newTurnPoint(p, w, d, rng);
  // A new plane starts out pointing at its first turn point, so one placed near an edge never starts by leaving
  if (!Number.isFinite(p.h)) p.h = Math.atan2(p.tx - p.x, p.tz - p.z);
}
// How far past the board edge a plane would get on a half circle turning one way (sign 1: right, -1: left)
function arcOver(p, sign, w, d) {
  const R = p.v / (PLANE_TURN * 1.8), a = Math.PI / 12;
  let x = p.x, z = p.z, h = p.h, worst = 0;
  for (let i = 0; i < 12; i++) {
    h += sign * a;
    x += Math.sin(h - sign * a / 2) * R * a;
    z += Math.cos(h - sign * a / 2) * R * a;
    worst = Math.max(worst, -x, -z, x - w, z - d);
  }
  return worst;
}
export function stepPlanes(list, dt, w, d, rng, floorAt = () => 0, runways = []) {
  if (dt <= 0) return;
  for (const p of list) {
    if (p.lands && landStep(p, dt, w, d, floorAt, runways, list)) continue;
    p.timer += dt;
    // Look a turning circle ahead: if that point is off the board, turn toward the inside of the edge it crosses
    // (the way that stops the plane getting closer to the edge soonest), then pick a fresh turn point once back.
    const R = 1.3 * p.v / PLANE_TURN, ax = p.x + Math.sin(p.h) * R, az = p.z + Math.cos(p.h) * R;
    const nx = (ax < 0) - (ax > w), nz = (az < 0) - (az > d);
    let dh;
    if (nx || nz) {
      // Turn hard, the way whose half circle stays closest to the board (chosen once, kept until back inside)
      if (!p.escape) p.escape = arcOver(p, 1, w, d) <= arcOver(p, -1, w, d) ? 1 : -1;
      dh = p.escape * Math.PI;
      p.retarget = true;
    } else {
      p.escape = 0;
      if (p.retarget || Math.hypot(p.tx - p.x, p.tz - p.z) < 2 || p.timer > 25) { p.retarget = false; newTurnPoint(p, w, d, p.rng || rng); }
      dh = wrap(Math.atan2(p.tx - p.x, p.tz - p.z) - p.h);
    }
    // A target almost straight behind keeps the turn going the way it already goes (no left-right dithering)
    if (Math.abs(dh) > 2.6 && p.turn) dh = Math.sign(p.turn) * Math.abs(dh);
    // Turning back from an edge, a plane banks harder (a tighter circle) so it stays over the board
    const maxTurn = p.escape ? PLANE_TURN * 1.8 : PLANE_TURN;
    const omega = Math.max(-maxTurn, Math.min(maxTurn, dh * 1.5));
    p.turn = omega;
    p.h = wrap(p.h + omega * dt);
    p.v += (p.vmax - p.v) * Math.min(1, dt);
    p.x += Math.sin(p.h) * p.v * dt;
    p.z += Math.cos(p.h) * p.v * dt;
    // Height: its own cruising height, never closer than 3 cells to the ground below
    const want = Math.max(p.alt + Math.sin(p.timer * 0.3) * 0.4, floorAt(p.x, p.z) + 3);
    const vy = Math.max(-0.8, Math.min(0.8, (want - p.y) * 0.8));
    p.y += vy * dt;
    // Bank into the turn (a left turn rolls the left wing down) and lift the nose when climbing
    const k = 1 - Math.exp(-dt * 3);
    p.bank += (Math.max(-0.8, Math.min(0.8, -omega * 1.1)) - p.bank) * k;
    p.pitch += (-Math.atan2(vy, p.v) - p.pitch) * k;
  }
}
export const planePose = p => ({ x: p.x, z: p.z, y: p.y, heading: p.h, bank: p.bank, pitch: p.pitch });

// ── Runways (0.57) ─────────────────────────────────────
// A plane whose part says lands: true flies as above for a while, then, if the board has a runway, lines up with
// it, comes down along its center line, rolls to a stop past its middle, waits, and takes off again from there.
// Other planes never land, so old scenes fly exactly as before.
// runway: { cx, cz, ux, uz, len } (center, unit direction along it, length in cells)
const LAND_ACCEL = 1.2;   // cells/s² on the ground, braking and speeding up
const LAND_GLIDE = 3;     // height over the runway where the last straight line in begins
export function runwayOf(at, fw, fd) {
  const along = fd >= fw;
  return { cx: at[0] + fw / 2, cz: at[1] + fd / 2, ux: along ? 0 : 1, uz: along ? 1 : 0, len: Math.max(fw, fd) };
}
// The way in for one direction of a runway (s = 1 or -1): where to touch down, stop and lift off, and the straight
// line in (F cells long, kept on the board). null when there is no room for a line in of at least 4 cells.
function landingPlan(r, s, w, d) {
  const ux = r.ux * s, uz = r.uz * s, L = r.len;
  const at = k => ({ x: r.cx + ux * (k - L / 2), z: r.cz + uz * (k - L / 2) });
  const touch = at(0.15 * L), stop = at(0.55 * L), lift = at(0.9 * L);
  let F = 10;
  const inside = q => q.x >= 1 && q.z >= 1 && q.x <= w - 1 && q.z <= d - 1;
  while (F >= 4 && !inside({ x: touch.x - ux * (F + 4), z: touch.z - uz * (F + 4) })) F -= 1;
  if (F < 4) return null;
  return { ux, uz, touch, stop, lift, F, entry: { x: touch.x - ux * (F + 4), z: touch.z - uz * (F + 4) } };
}
// Steer toward (tx, tz) at a turn rate, ease speed toward v0 and height toward want (vy at most vyMax)
function steer(p, dt, hx, hz, v0, want, vyMax, turn = PLANE_TURN) {
  const dh = wrap(Math.atan2(hx, hz) - p.h);
  const omega = Math.max(-turn, Math.min(turn, dh * 1.5));
  p.turn = omega;
  p.h = wrap(p.h + omega * dt);
  p.v += (v0 - p.v) * Math.min(1, dt);
  p.x += Math.sin(p.h) * p.v * dt;
  p.z += Math.cos(p.h) * p.v * dt;
  const vy = Math.max(-vyMax, Math.min(vyMax, (want - p.y) * 1.2));
  p.y += vy * dt;
  const k = 1 - Math.exp(-dt * 3);
  p.bank += (Math.max(-0.8, Math.min(0.8, -omega * 1.1)) - p.bank) * k;
  p.pitch += (-Math.atan2(vy, Math.max(0.3, p.v)) - p.pitch) * k;
}
function settle(p, dt, pitch = 0) {
  const k = 1 - Math.exp(-dt * 4);
  p.bank += (0 - p.bank) * k;
  p.pitch += (pitch - p.pitch) * k;
}
// One step for a plane that lands. Returns false when the plane is flying freely (the caller flies it).
function landStep(p, dt, w, d, floorAt, runways, list = []) {
  if (!p.phase) { p.phase = 'fly'; p.flown = 0; p.nextLand = 20 + (p.rng ? p.rng() : 0.5) * 25; }
  if (p.phase === 'fly') {
    p.flown += dt;
    if (!runways.length || p.flown < p.nextLand) return false;
    const r = runways[Math.floor((p.rng ? p.rng() : 0) * runways.length) % runways.length];
    // One plane on a runway at a time: if another is coming in, on it or taking off, try again a little later
    const key = `${r.cx},${r.cz}`;
    if (list.some(q => q !== p && q.lands && q.phase && q.phase !== 'fly' && q.runwayKey === key)) { p.nextLand = p.flown + 10; return false; }
    // Take the direction whose straight line in is longer (the first on a tie)
    const a = landingPlan(r, 1, w, d), b = landingPlan(r, -1, w, d);
    const plan = a && b ? (b.F > a.F ? b : a) : a || b;
    if (!plan) { p.flown = 0; return false; }
    p.plan = plan; p.runwayKey = key; p.phase = 'approach'; p.leg = 0; p.legTime = 0;
  }
  const pl = p.plan, floor = floorAt(p.x, p.z);
  const along = (p.x - pl.touch.x) * pl.ux + (p.z - pl.touch.z) * pl.uz;   // < 0 before the touchdown point
  const cross = (p.x - pl.touch.x) * -pl.uz + (p.z - pl.touch.z) * pl.ux; // to the left of the line, > 0
  if (p.phase === 'approach') {
    // First fly to a point well out on the extended center line, then follow the line in. A plane that reaches the
    // glide start without being lined up goes round and tries again; after a minute it gives up for now.
    p.legTime += dt;
    if (p.legTime > 60) { p.phase = 'fly'; p.flown = 0; p.plan = null; newTurnPoint(p, w, d, p.rng || Math.random); return false; }
    const lined = Math.abs(cross) < 0.8 && Math.abs(wrap(p.h - Math.atan2(pl.ux, pl.uz))) < 0.5;
    let hx, hz;
    if (p.leg === 0) {
      hx = pl.entry.x - p.x; hz = pl.entry.z - p.z;
      if (Math.hypot(hx, hz) < 3) p.leg = 1;
      // Off the board ahead: head back toward the middle for now
      const R = 1.3 * p.v / PLANE_TURN, ax = p.x + Math.sin(p.h) * R, az = p.z + Math.cos(p.h) * R;
      if (ax < 0 || az < 0 || ax > w || az > d) { hx = w / 2 - p.x; hz = d / 2 - p.z; }
    }
    if (p.leg === 1) {
      if (along > -pl.F) { if (lined) p.phase = 'final'; else { p.leg = 0; } }
      const c = Math.max(-3, Math.min(3, cross * 0.8));
      hx = pl.ux + pl.uz * c; hz = pl.uz - pl.ux * c;
    }
    if (p.phase === 'approach') {
      steer(p, dt, hx, hz, p.vmax * 0.5, floorAt(pl.touch.x, pl.touch.z) + LAND_GLIDE + 0.5, 0.9, PLANE_TURN * 2);
      return true;
    }
  }
  const ground = floorAt(pl.touch.x, pl.touch.z);
  if (p.phase === 'final') {
    // Follow the center line, gliding down to the touchdown point
    const c = Math.max(-0.7, Math.min(0.7, cross * 0.9));
    const hx = pl.ux + pl.uz * c, hz = pl.uz - pl.ux * c;
    const want = ground + LAND_GLIDE * Math.max(0, Math.min(1.4, (-along - 0.8) / pl.F));
    steer(p, dt, hx, hz, p.vmax * 0.45, want, 1.6, PLANE_TURN * 2);
    if (along >= 0 || p.y <= ground + 0.02) p.phase = 'roll';
    return true;
  }
  // On the ground: keep to the center line
  const onLine = k => { p.x -= -pl.uz * cross * k; p.z -= pl.ux * cross * k; };
  const head = Math.atan2(pl.ux, pl.uz);
  const kk = 1 - Math.exp(-dt * 4);
  p.h = wrap(p.h + wrap(head - p.h) * kk);
  onLine(kk);
  p.y += (ground - p.y) * kk;
  if (p.phase === 'roll') {
    const left = (pl.stop.x - p.x) * pl.ux + (pl.stop.z - p.z) * pl.uz;
    const vStop = Math.sqrt(2 * LAND_ACCEL * Math.max(0, left));
    p.v = Math.max(0, Math.min(p.v, vStop, p.v - 0.15 * dt));
    if (p.v > vStop) p.v = Math.max(vStop, p.v - LAND_ACCEL * dt);
    const step = Math.min(p.v * dt, Math.max(0, left));
    p.x += pl.ux * step; p.z += pl.uz * step;
    settle(p, dt);
    if (left < 0.03 || p.v < 0.02) { p.phase = 'wait'; p.v = 0; p.wait = 6 + (p.rng ? p.rng() : 0.5) * 6; }
    return true;
  }
  if (p.phase === 'wait') {
    p.wait -= dt; settle(p, dt);
    // Waiting for the fuel truck (0.88), for up to the time the engine set
    if (p.fuelWait > 0) p.fuelWait -= dt;
    if (p.wait <= 0 && !(p.fuelWait > 0)) p.phase = 'takeoff';
    return true;
  }
  if (p.phase === 'takeoff') {
    p.v = Math.min(p.vmax, p.v + LAND_ACCEL * dt);
    p.x += pl.ux * p.v * dt; p.z += pl.uz * p.v * dt;
    const past = (p.x - pl.lift.x) * pl.ux + (p.z - pl.lift.z) * pl.uz;
    settle(p, dt, p.v > p.vmax * 0.6 ? -0.15 : 0);
    if (past >= 0 || p.v >= p.vmax * 0.8) {
      // Lift off: fly on straight ahead, climbing back to cruising height, then roam again
      p.phase = 'fly'; p.flown = 0; p.nextLand = 30 + (p.rng ? p.rng() : 0.5) * 30; p.plan = null;
      p.tx = Math.min(w - 2, Math.max(2, p.x + pl.ux * 12)); p.tz = Math.min(d - 2, Math.max(2, p.z + pl.uz * 12)); p.timer = 0;
    }
    return true;
  }
  return false;
}
export const planeState = p => p.phase || 'fly';
