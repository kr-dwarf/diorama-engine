// 장면 파일 형식(engine 0.4). 바닥 크기와 칸 종류, 언덕, 길, 시계, 계절, 날씨, 신호, 부품 배치, 다니는 것을 담는다.
// 0.2, 0.3 장면도 그대로 열린다 (없는 것은 기본값: 언덕 없음, 길 없음, 여름, 맑음).
export const TILE_TYPES = ['grass', 'path', 'soil', 'water'];
export const LIMITS = { minSize: 4, maxSize: 120, maxHills: 64, maxHillHeight: 12, maxHillRadius: 20, maxRoads: 64, maxRoadWidth: 3, maxMovers: 40 };
export const SEASON_NAMES = ['spring', 'summer', 'autumn', 'winter'];
export const WEATHER_NAMES = ['clear', 'cloudy', 'rain', 'snow', 'fog'];

const clampInt = (v, lo, hi, dflt) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

export function parseHM(s) {
  if (typeof s === 'number') return ((s % 24) + 24) % 24;
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ''));
  if (!m) return 12;
  return Math.min(23, Number(m[1])) + Math.min(59, Number(m[2])) / 60;
}

export function formatHM(t) {
  const total = Math.floor((((t % 24) + 24) % 24) * 60 + 1e-6);
  const h = Math.floor(total / 60), m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function normalizeScene(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const g = s.ground || {};
  const width = clampInt(g.width, LIMITS.minSize, LIMITS.maxSize, 40);
  const depth = clampInt(g.depth, LIMITS.minSize, LIMITS.maxSize, 30);
  const sys = s.systems || {};
  const clock = sys.clock || {};
  const season = sys.season || {};
  const weather = sys.weather || {};
  const wi = Number(weather.intensity);
  const parts = Array.isArray(s.parts) ? s.parts : [];
  const movers = Array.isArray(s.movers) ? s.movers : [];
  const traffic = sys.traffic || {};
  return {
    engine: '0.4',
    seed: clampInt(s.seed, 0, 2 ** 31 - 1, 42),
    ground: { width, depth, cell: 1, heights: normalizeHeights(g.heights, width, depth), tiles: normalizeTiles(g.tiles, width, depth), roads: normalizeRoads(g.roads, width, depth) },
    systems: {
      clock: {
        start: typeof clock.start === 'string' ? clock.start : '13:50',
        speed: clampInt(clock.speed, 1, 86400, 1200),
      },
      season: { current: SEASON_NAMES.includes(season.current) ? season.current : 'summer' },
      weather: {
        type: WEATHER_NAMES.includes(weather.type) ? weather.type : 'clear',
        intensity: Number.isFinite(wi) ? Math.min(1, Math.max(0, wi)) : 0.6,
      },
      traffic: { green: clampInt(traffic.green, 3, 60, 8) },
    },
    parts: parts
      .filter(p => p && typeof p.part === 'string' && Array.isArray(p.at))
      .map((p, i) => ({
        id: typeof p.id === 'string' ? p.id : `part-${i + 1}`,
        part: p.part,
        at: [clampInt(p.at[0], 0, width - 1, 0), clampInt(p.at[1], 0, depth - 1, 0)],
        rotate: [0, 90, 180, 270].includes(p.rotate) ? p.rotate : 0,
        params: p.params && typeof p.params === 'object' ? { ...p.params } : {},
      })),
    movers: movers
      .filter(m => m && typeof m.part === 'string' && Array.isArray(m.at))
      .slice(0, LIMITS.maxMovers)
      .map((m, i) => {
        const sp = Number(m.speed);
        const out = {
          id: typeof m.id === 'string' ? m.id : `mover-${i + 1}`,
          part: m.part,
          at: [num(m.at[0], 0, width, width / 2), num(m.at[1], 0, depth, depth / 2)].map(r2),
          params: m.params && typeof m.params === 'object' ? { ...m.params } : {},
        };
        if (Number.isFinite(sp)) out.speed = Math.round(Math.min(6, Math.max(0.5, sp)) * 10) / 10;
        return out;
      }),
  };
}

const num = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
const r2 = v => Math.round(v * 100) / 100;
const half = v => Math.round(v * 2) / 2;

// 길: 곧은 중심선 { from: [x, z], to: [x, z], width } (폭 1~3칸).
// 가로(x 방향) 아니면 세로(z 방향)만 된다. 비스듬하면 더 긴 쪽으로 곧게 편다.
// 중심선은 길이 칸을 꽉 채우도록 맞춘다 (폭 3이면 14.5처럼 칸 가운데, 폭 2면 14처럼 칸 경계).
// 끝점은 0.5칸 단위. 같은 줄에서 겹치는 길은 하나로 합친다.
export function normalizeRoads(list, width, depth) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const r of list) {
    if (!r || !Array.isArray(r.from) || !Array.isArray(r.to)) continue;
    const w = clampInt(r.width, 1, LIMITS.maxRoadWidth, 2);
    const fx = num(r.from[0], 0, width, NaN), fz = num(r.from[1], 0, depth, NaN);
    const tx = num(r.to[0], 0, width, NaN), tz = num(r.to[1], 0, depth, NaN);
    if (![fx, fz, tx, tz].every(Number.isFinite)) continue;
    const axis = Math.abs(tx - fx) >= Math.abs(tz - fz) ? 'x' : 'z';
    const road = axis === 'x' ? snapRoad('x', fx, tx, (fz + tz) / 2, w, width, depth) : snapRoad('z', fz, tz, (fx + tx) / 2, w, depth, width);
    if (road) out.push(road);
  }
  return mergeRoads(out).slice(0, LIMITS.maxRoads);
}

// a, b: 길 방향 좌표, c: 가로지르는 방향 좌표, along: 길 방향 바닥 길이, across: 가로지르는 방향 바닥 길이
function snapRoad(axis, a, b, c, w, along, across) {
  let lo = half(Math.max(0, Math.min(a, b))), hi = half(Math.min(along, Math.max(a, b)));
  if (hi - lo < 1) { hi = Math.min(along, lo + 1); lo = Math.max(0, hi - 1); }
  const start = Math.min(across - w, Math.max(0, Math.round(c - w / 2)));
  if (start < 0) return null;
  const cc = start + w / 2;
  return axis === 'x' ? { from: [lo, cc], to: [hi, cc], width: w } : { from: [cc, lo], to: [cc, hi], width: w };
}

function mergeRoads(roads) {
  const axisOf = r => (r.from[1] === r.to[1] && r.from[0] !== r.to[0] ? 'x' : 'z');
  const out = [];
  for (const r of roads) {
    const ax = axisOf(r), i = ax === 'x' ? 0 : 1, j = 1 - i;
    const same = out.find(o => axisOf(o) === ax && o.width === r.width && o.from[j] === r.from[j] && o.from[i] <= r.to[i] && r.from[i] <= o.to[i]);
    if (same) { same.from[i] = Math.min(same.from[i], r.from[i]); same.to[i] = Math.max(same.to[i], r.to[i]); }
    else out.push({ from: [...r.from], to: [...r.to], width: r.width });
  }
  return out;
}

export const roadAxis = r => (Math.abs(r.to[0] - r.from[0]) >= Math.abs(r.to[1] - r.from[1]) ? 'x' : 'z');

// 칸 종류: [x, z, 가로, 세로] 영역에 종류를 칠한다. 뒤에 적은 것이 위에 덮인다.
function normalizeTiles(tiles, width, depth) {
  const out = [{ area: [0, 0, width, depth], type: 'grass' }];
  if (!Array.isArray(tiles)) return out;
  for (const t of tiles) {
    if (!t || !Array.isArray(t.area) || !TILE_TYPES.includes(t.type)) continue;
    const x = clampInt(t.area[0], 0, width - 1, 0), z = clampInt(t.area[1], 0, depth - 1, 0);
    const w = clampInt(t.area[2], 1, width - x, 1), d = clampInt(t.area[3], 1, depth - z, 1);
    if (x === 0 && z === 0 && w === width && d === depth && t.type === 'grass') continue;
    out.push({ area: [x, z, w, d], type: t.type });
  }
  return out;
}

// 언덕: 'flat' 또는 { hills: [{ at: [x, z], radius, height }] }. 높이는 위로만 (0.2~12).
function normalizeHeights(h, width, depth) {
  if (!h || typeof h !== 'object' || !Array.isArray(h.hills)) return 'flat';
  const num = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
  const hills = h.hills
    .filter(x => x && Array.isArray(x.at))
    .slice(0, LIMITS.maxHills)
    .map(x => ({
      at: [num(x.at[0], 0, width, width / 2), num(x.at[1], 0, depth, depth / 2)].map(v => Math.round(v * 100) / 100),
      radius: Math.round(num(x.radius, 1, LIMITS.maxHillRadius, 4) * 100) / 100,
      height: Math.round(num(x.height, 0.2, LIMITS.maxHillHeight, 2) * 100) / 100,
    }));
  return hills.length ? { hills } : 'flat';
}
