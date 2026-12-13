// Season system: spring, summer, autumn, winter. Broadcasts 'season' when it changes.
// The engine recolors the ground; parts change their own look (leaves, roof snow) in react.
export const SEASONS = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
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
