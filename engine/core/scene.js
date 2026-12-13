// 장면 파일 형식(engine 0.1). 바닥 크기, 시계 설정, 부품 배치만 담는다.
export const LIMITS = { minSize: 4, maxSize: 120 };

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
  const clock = (s.systems && s.systems.clock) || {};
  const parts = Array.isArray(s.parts) ? s.parts : [];
  return {
    engine: '0.1',
    seed: clampInt(s.seed, 0, 2 ** 31 - 1, 42),
    ground: { width, depth, cell: 1, heights: 'flat', tiles: [{ area: [0, 0, width, depth], type: 'grass' }] },
    systems: {
      clock: {
        start: typeof clock.start === 'string' ? clock.start : '13:50',
        speed: clampInt(clock.speed, 1, 86400, 1200),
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
