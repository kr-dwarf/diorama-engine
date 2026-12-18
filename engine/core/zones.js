// Zones (0.66): a ground bigger than 400 x 400 cells is cut into zones of ZONE x ZONE cells for its cars and people.
// Each zone's traffic is stepped with only the movers in it and in the zones next to it, so the work of a step grows
// with the number of movers, not with their square, and movers in zones the camera cannot see are not drawn.
// Grounds up to 400 x 400 have no zones and step exactly as before.
export const ZONE = 256;
export const BIG_GROUND = 400 * 400;
export const isBig = (w, d) => w * d > BIG_GROUND;

// How many movers (vehicles on roads, rails, water and in the air) and people a ground may hold. Up to 400 x 400
// it is 40 and 60, as before; a bigger ground allows that many per zone, up to MOST_MOVERS and MOST_PEOPLE.
export const SMALL_MOVERS = 40, SMALL_PEOPLE = 60, MOST_MOVERS = 320, MOST_PEOPLE = 480;
export function zoneCount(w, d) { return Math.ceil(w / ZONE) * Math.ceil(d / ZONE); }
export function moverLimits(w, d) {
  if (!isBig(w, d)) return { movers: SMALL_MOVERS, people: SMALL_PEOPLE };
  const n = zoneCount(w, d);
  return { movers: Math.min(MOST_MOVERS, SMALL_MOVERS * n), people: Math.min(MOST_PEOPLE, SMALL_PEOPLE * n) };
}

export const zoneOf = (x, z) => [Math.floor(x / ZONE), Math.floor(z / ZONE)];
const key = (zx, zz) => zx * 65536 + zz;

// Puts each item in its zone: xz(item) gives its cell. Returns a Map from zone key to { zx, zz, items }.
export function byZone(items, xz) {
  const out = new Map();
  for (const it of items) {
    const [x, z] = xz(it);
    const zx = Math.floor(x / ZONE), zz = Math.floor(z / ZONE), k = key(zx, zz);
    let b = out.get(k);
    if (!b) out.set(k, (b = { zx, zz, items: [] }));
    b.items.push(it);
  }
  return out;
}

// The items in the eight zones around a zone (not the zone itself)
export function aroundZone(zones, zx, zz) {
  const out = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dz) continue;
    const b = zones.get(key(zx + dx, zz + dz));
    if (b) for (const it of b.items) out.push(it);
  }
  return out;
}
