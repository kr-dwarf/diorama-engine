// Clock system: a 0-24 h day. Broadcasts 'time' each minute and 'dayPhase' when the phase changes.
// Days (0.70): the clock also counts days, from day 0, a Monday. When the time passes midnight the day goes up by one
// and 'day' is broadcast. Days 5 and 6 of each week are the weekend. A scene saves its day only when it is not 0.
import { parseHM, formatHM } from '../core/scene.js';

export const PHASES = { dawn: 'Dawn', day: 'Day', dusk: 'Dusk', night: 'Night' };

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const weekdayOf = day => WEEKDAYS[((Math.floor(day) % 7) + 7) % 7];
export const isWeekend = day => { const w = ((Math.floor(day) % 7) + 7) % 7; return w >= 5; };

export function phaseOf(t) {
  if (t >= 5 && t < 7) return 'dawn';
  if (t >= 7 && t < 17) return 'day';
  if (t >= 17 && t < 19) return 'dusk';
  return 'night';
}

export function createClock(bus, cfg) {
  let time = parseHM(cfg.start);
  let speed = cfg.speed;
  let playing = false;
  let lastMinute = -1;
  let lastPhase = null;
  let day = Number.isInteger(cfg.day) && cfg.day > 0 ? cfg.day : 0;
  let lastDay = -1;

  function publish(force = false) {
    const minute = Math.floor(time * 60);
    if (force || minute !== lastMinute) { lastMinute = minute; bus.emit('time', time); }
    const p = phaseOf(time);
    if (force || p !== lastPhase) { lastPhase = p; bus.emit('dayPhase', p); }
    if (force || day !== lastDay) { lastDay = day; bus.emit('day', day); }
  }

  return {
    get time() { return time; },
    get playing() { return playing; },
    get speed() { return speed; },
    get day() { return day; },
    get weekday() { return weekdayOf(day); },
    get weekend() { return isWeekend(day); },
    setDay(n) { const v = Math.floor(Number(n)); day = Number.isFinite(v) && v > 0 ? Math.min(v, 1e6) : 0; publish(); },
    set(t) { time = ((t % 24) + 24) % 24; publish(); },
    play(on = !playing) { playing = on; bus.emit('clockPlaying', playing); },
    setSpeed(s) { speed = s; },
    tick(dt) {
      if (!playing) return;
      const next = time + (dt * speed) / 3600;
      if (next >= 24) day = Math.min(1e6, day + Math.floor(next / 24));
      time = next % 24;
      publish();
    },
    publish,
    toJSON() { return day ? { start: formatHM(time), speed, day } : { start: formatHM(time), speed }; },
  };
}
