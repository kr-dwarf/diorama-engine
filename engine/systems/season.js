// 계절 시스템: 봄, 여름, 가을, 겨울. 바뀔 때 'season'을 방송한다.
// 바닥 색은 엔진이 바꾸고, 나무 잎 색이나 지붕의 눈은 부품이 react로 바꾼다.
export const SEASONS = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
export const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];

export function createSeason(bus, cfg = {}) {
  let current = SEASON_ORDER.includes(cfg.current) ? cfg.current : 'summer';
  return {
    get current() { return current; },
    set(name) {
      if (!SEASON_ORDER.includes(name) || name === current) return;
      current = name;
      bus.emit('season', current);
    },
    next() { this.set(SEASON_ORDER[(SEASON_ORDER.indexOf(current) + 1) % 4]); },
    publish() { bus.emit('season', current); },
    toJSON() { return { current }; },
  };
}
