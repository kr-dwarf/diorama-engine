// 장면 파일 형식(engine 0.3). 바닥 크기와 칸 종류, 언덕, 시계, 계절, 날씨, 부품 배치를 담는다.
// 0.2 장면도 그대로 열린다 (언덕 없음, 여름, 맑음으로 본다).
export const TILE_TYPES = ['grass', 'path', 'soil', 'water'];
export const LIMITS = { minSize: 4, maxSize: 120, maxHills: 64, maxHillHeight: 12, maxHillRadius: 20 };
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
  return {
    engine: '0.3',
    seed: clampInt(s.seed, 0, 2 ** 31 - 1, 42),
    ground: { width, depth, cell: 1, heights: normalizeHeights(g.heights, width, depth), tiles: normalizeTiles(g.tiles, width, depth) },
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
  };
}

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
