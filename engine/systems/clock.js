// Clock system: a 0-24 h day. Broadcasts 'time' each minute and 'dayPhase' when the phase changes.
import { parseHM, formatHM } from '../core/scene.js';

export const PHASES = { dawn: 'Dawn', day: 'Day', dusk: 'Dusk', night: 'Night' };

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

  function publish(force = false) {
    const minute = Math.floor(time * 60);
    if (force || minute !== lastMinute) { lastMinute = minute; bus.emit('time', time); }
    const p = phaseOf(time);
    if (force || p !== lastPhase) { lastPhase = p; bus.emit('dayPhase', p); }
  }

  return {
    get time() { return time; },
    get playing() { return playing; },
    get speed() { return speed; },
    set(t) { time = ((t % 24) + 24) % 24; publish(); },
    play(on = !playing) { playing = on; bus.emit('clockPlaying', playing); },
    setSpeed(s) { speed = s; },
    tick(dt) {
      if (!playing) return;
      time = (time + (dt * speed) / 3600) % 24;
      publish();
    },
    publish,
    toJSON() { return { start: formatHM(time), speed }; },
  };
}
