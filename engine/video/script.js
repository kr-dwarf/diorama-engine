// Video scripts: a small JSON file that says what the camera does, when the weather or the clock changes
// and how long the video runs. An AI (or a person) writes the script; the engine plays it frame by frame at a
// fixed step, so the same scene and the same script always give the same world in every frame.
//
// Positions are in grid cells: x along the width, z along the depth, y is height above the ground's base.
// This file has no browser or three.js code, so it runs in tests too.

export const SCRIPT_FORMAT = 'diorama-video';
export const SCRIPT_VERSION = 1;
export const FPS = [12, 15, 20, 24, 25, 30, 60];
export const SIZES = {
  '480x270': [480, 270], '640x360': [640, 360], '1280x720': [1280, 720], '1920x1080': [1920, 1080],
  '720x1280': [720, 1280], '1080x1920': [1080, 1920], '720x720': [720, 720], '1080x1080': [1080, 1080],
};
export const MAX_SECONDS = 120;
export const GIF_MAX_SECONDS = 30;
export const GIF_MAX_SIDE = 800;
export const CAMERA_TYPES = ['orbit', 'fly', 'follow', 'fixed', 'top'];
export const FOLLOW_SIDES = { behind: 0, left: 90, front: 180, right: -90 };
export const EASES = ['linear', 'in', 'out', 'inOut'];
export const SOURCES = ['live', 'replay'];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const WEATHERS = ['clear', 'cloudy', 'rain', 'snow', 'fog'];
const STEPS_PER_SECOND = 60;

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r3 = v => Math.round(v * 1000) / 1000;

export function easeOf(name, u) {
  u = clamp(u, 0, 1);
  if (name === 'linear') return u;
  if (name === 'in') return u * u;
  if (name === 'out') return 1 - (1 - u) * (1 - u);
  return u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
}

// Checks a script against the scene it will play in and fills in defaults.
// world: { w, d, movers: [ids], hasReplay }. Returns { ok, script, problems, warnings }.
export function checkScript(raw, world = {}) {
  const problems = [], warnings = [];
  const bad = (path, code, reason) => problems.push({ path, code, reason });
  const warn = (path, code, reason) => warnings.push({ path, code, reason });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, script: null, problems: [{ path: '', code: 'notObject', reason: 'a script is a JSON object' }], warnings };
  if (raw.format !== undefined && raw.format !== SCRIPT_FORMAT) bad('format', 'format', `format must be "${SCRIPT_FORMAT}"`);
  if (raw.version !== undefined && raw.version !== SCRIPT_VERSION) bad('version', 'version', `version must be ${SCRIPT_VERSION}`);
  const w = num(world.w) || 40, d = num(world.d) || 30;
  const movers = new Set(Array.isArray(world.movers) ? world.movers : []);
  const s = { format: SCRIPT_FORMAT, version: SCRIPT_VERSION };
  s.title = typeof raw.title === 'string' ? raw.title.slice(0, 80) : '';

  const size = raw.size === undefined ? '1280x720' : raw.size;
  if (!SIZES[size]) bad('size', 'size', `size must be one of ${Object.keys(SIZES).join(', ')}`);
  s.size = SIZES[size] ? size : '1280x720';
  const fps = raw.fps === undefined ? 30 : raw.fps;
  if (!FPS.includes(fps)) bad('fps', 'fps', `fps must be one of ${FPS.join(', ')}`);
  s.fps = FPS.includes(fps) ? fps : 30;
  const dur = raw.duration === undefined ? 10 : num(raw.duration);
  if (dur === null || dur < 1 || dur > MAX_SECONDS) bad('duration', 'duration', `duration must be 1 to ${MAX_SECONDS} seconds`);
  s.duration = dur === null ? 10 : r3(clamp(dur, 1, MAX_SECONDS));
  const src = raw.source === undefined ? 'live' : raw.source;
  if (!SOURCES.includes(src)) bad('source', 'source', 'source must be "live" or "replay"');
  s.source = SOURCES.includes(src) ? src : 'live';
  if (s.source === 'replay' && world.hasReplay === false) bad('source', 'noReplay', 'a replay video needs edits to replay');

  // Starting settings (live videos only)
  s.start = {};
  if (raw.start !== undefined) {
    if (!raw.start || typeof raw.start !== 'object') bad('start', 'start', 'start is an object');
    else {
      const st = setting(raw.start, 'start', bad);
      if (s.source === 'replay' && Object.keys(st).length) warn('start', 'ignored', 'a replay video starts from the replay itself, so start is not used');
      else s.start = st;
    }
  }

  // Cues: changes to the world at a time in the video
  s.cues = [];
  if (raw.cues !== undefined && !Array.isArray(raw.cues)) bad('cues', 'cues', 'cues is a list');
  (Array.isArray(raw.cues) ? raw.cues : []).slice(0, 200).forEach((c, i) => {
    const p = `cues[${i}]`;
    if (!c || typeof c !== 'object') return bad(p, 'cue', 'a cue is an object');
    const at = num(c.at);
    if (at === null || at < 0 || at > s.duration) return bad(`${p}.at`, 'at', 'at must be a time inside the video');
    const set = setting(c, p, bad);
    if (!Object.keys(set).length) return bad(p, 'emptyCue', 'a cue needs time, play, speed, season, weather or intensity');
    if (s.source === 'replay') return warn(p, 'ignored', 'cues are not used in a replay video');
    s.cues.push({ at: r3(at), ...set });
  });
  s.cues.sort((a, b) => a.at - b.at);

  // Shots: the camera, one after another
  s.shots = [];
  if (!Array.isArray(raw.shots) || !raw.shots.length) {
    if (raw.shots !== undefined) bad('shots', 'shots', 'shots is a list with at least one shot');
    s.shots.push({ at: 0, blend: 0, ease: 'inOut', camera: { type: 'orbit' } });
  } else {
    raw.shots.slice(0, 60).forEach((sh, i) => {
      const p = `shots[${i}]`;
      if (!sh || typeof sh !== 'object') return bad(p, 'shot', 'a shot is an object');
      const at = sh.at === undefined && i === 0 ? 0 : num(sh.at);
      if (at === null || at < 0 || at >= s.duration) return bad(`${p}.at`, 'at', 'at must be a time inside the video');
      const ease = sh.ease === undefined ? 'inOut' : sh.ease;
      if (!EASES.includes(ease)) bad(`${p}.ease`, 'ease', `ease must be one of ${EASES.join(', ')}`);
      const blend = sh.blend === undefined ? 0 : num(sh.blend);
      if (blend === null || blend < 0 || blend > 10) bad(`${p}.blend`, 'blend', 'blend is 0 to 10 seconds');
      const cam = camera(sh.camera, `${p}.camera`, { w, d, movers }, bad, warn);
      if (cam) s.shots.push({ at: r3(at), blend: r3(clamp(blend || 0, 0, 10)), ease: EASES.includes(ease) ? ease : 'inOut', camera: cam });
    });
    s.shots.sort((a, b) => a.at - b.at);
    if (s.shots.length && s.shots[0].at > 0) s.shots[0].at = 0;
    if (!s.shots.length) s.shots.push({ at: 0, blend: 0, ease: 'inOut', camera: { type: 'orbit' } });
  }
  return { ok: !problems.length, script: s, problems, warnings };
}

function setting(o, p, bad) {
  const out = {};
  if (o.time !== undefined) { const t = num(o.time); if (t === null || t < 0 || t >= 24) bad(`${p}.time`, 'time', 'time is an hour from 0 to 24'); else out.time = r3(t); }
  if (o.play !== undefined) { if (typeof o.play !== 'boolean') bad(`${p}.play`, 'play', 'play is true or false'); else out.play = o.play; }
  if (o.speed !== undefined) { const v = num(o.speed); if (v === null || v < 1 || v > 86400) bad(`${p}.speed`, 'speed', 'speed is 1 to 86400 (game seconds per real second)'); else out.speed = Math.round(v); }
  if (o.season !== undefined) { if (!SEASONS.includes(o.season)) bad(`${p}.season`, 'season', `season is one of ${SEASONS.join(', ')}`); else out.season = o.season; }
  if (o.weather !== undefined) { if (!WEATHERS.includes(o.weather)) bad(`${p}.weather`, 'weather', `weather is one of ${WEATHERS.join(', ')}`); else out.weather = o.weather; }
  if (o.intensity !== undefined) { const v = num(o.intensity); if (v === null || v < 0 || v > 1) bad(`${p}.intensity`, 'intensity', 'intensity is 0 to 1'); else out.intensity = r3(v); }
  return out;
}

function point(v, p, bad, n = 3) {
  if (!Array.isArray(v) || v.length !== n || v.some(x => num(x) === null)) { bad(p, 'point', n === 3 ? 'a point is [x, y, z] in cells' : 'a point is [x, z] in cells'); return null; }
  return v.map(x => r3(clamp(x, -1000, 1000)));
}

function camera(c, p, world, bad, warn) {
  if (!c || typeof c !== 'object') { bad(p, 'camera', 'a shot needs a camera object'); return null; }
  if (!CAMERA_TYPES.includes(c.type)) { bad(`${p}.type`, 'cameraType', `camera type is one of ${CAMERA_TYPES.join(', ')}`); return null; }
  const out = { type: c.type };
  if (c.fov !== undefined) { const f = num(c.fov); if (f === null || f < 15 || f > 90) bad(`${p}.fov`, 'fov', 'fov is 15 to 90 degrees'); else out.fov = r3(f); }
  const n = (key, lo, hi) => {
    if (c[key] === undefined) return;
    const v = num(c[key]);
    if (v === null || v < lo || v > hi) bad(`${p}.${key}`, key, `${key} is ${lo} to ${hi}`);
    else out[key] = r3(v);
  };
  if (c.type === 'orbit' || c.type === 'top') {
    if (c.target !== undefined) { const t = point(c.target, `${p}.target`, bad, 2); if (t) out.target = t; }
    n('radius', 1, 2000); n('height', 0.5, 2000); n('from', -3600, 3600); n('to', -3600, 3600);
  } else if (c.type === 'fly') {
    for (const k of ['from', 'to']) {
      const e = c[k];
      if (!e || typeof e !== 'object') { bad(`${p}.${k}`, 'fly', 'fly needs from and to, each with pos and look'); continue; }
      const pos = point(e.pos, `${p}.${k}.pos`, bad), look = point(e.look, `${p}.${k}.look`, bad);
      if (pos && look) out[k] = { pos, look };
    }
    if (!out.from || !out.to) return null;
  } else if (c.type === 'fixed') {
    const pos = point(c.pos, `${p}.pos`, bad), look = point(c.look, `${p}.look`, bad);
    if (!pos || !look) return null;
    out.pos = pos; out.look = look;
  } else if (c.type === 'follow') {
    if (typeof c.target !== 'string' || !/^[a-z0-9-]{1,80}$/.test(c.target)) { bad(`${p}.target`, 'target', 'follow needs the id of a mover or a person'); return null; }
    out.target = c.target;
    if (world.movers.size && !world.movers.has(c.target)) warn(`${p}.target`, 'noTarget', `nothing in the scene has the id ${c.target}, so this shot looks at the middle`);
    n('distance', 1, 200); n('height', 0, 200);
    if (c.side !== undefined) { if (!(c.side in FOLLOW_SIDES)) bad(`${p}.side`, 'side', `side is one of ${Object.keys(FOLLOW_SIDES).join(', ')}`); else out.side = c.side; }
  }
  return out;
}

export const sizeOf = script => SIZES[script.size] || SIZES['1280x720'];
export const frameCount = script => Math.max(1, Math.round(script.duration * script.fps));
// World steps from the start of the video to frame i (a whole part and how far into the next step)
export function stepsAt(script, i) {
  const s = (i * STEPS_PER_SECOND) / script.fps;
  const whole = Math.floor(s + 1e-9);
  return { whole, frac: Math.max(0, s - whole) };
}

// The director turns a checked script into a camera for each frame, in order.
// world: { w, d, heightAt(x, z), track(id) -> { x, y, z, heading } | null } (cells).
export function createDirector(script, world) {
  const w = world.w, d = world.d;
  const span = Math.max(w, d);
  const hAt = (x, z) => (world.heightAt ? world.heightAt(clamp(x, 0, w), clamp(z, 0, d)) : 0);
  const total = frameCount(script);
  let next = 0, shotIdx = -1, shotStart = null, chase = null, lastCam = null, cueIdx = 0;

  const shotAt = t => { let k = 0; for (let i = 0; i < script.shots.length; i++) if (script.shots[i].at <= t + 1e-9) k = i; return k; };
  const endOf = k => (k + 1 < script.shots.length ? script.shots[k + 1].at : script.duration);

  function still(cam, sh, u) {
    const c = cam;
    const fov = c.fov || 35;
    if (c.type === 'orbit') {
      const tg = c.target || [w / 2, d / 2];
      const r = c.radius || span * 0.9, h = c.height || r * 0.55;
      const a0 = c.from !== undefined ? c.from : 30, a1 = c.to !== undefined ? c.to : a0 + 60;
      const a = ((a0 + (a1 - a0) * easeOf(sh.ease, u)) * Math.PI) / 180;
      const gy = hAt(tg[0], tg[1]);
      return { pos: [tg[0] + Math.sin(a) * r, gy + h, tg[1] + Math.cos(a) * r], look: [tg[0], gy, tg[1]], fov };
    }
    if (c.type === 'top') {
      const tg = c.target || [w / 2, d / 2];
      const h = c.height || span * 1.4;
      const gy = hAt(tg[0], tg[1]);
      return { pos: [tg[0], gy + h, tg[1] + h * 0.02], look: [tg[0], gy, tg[1]], fov };
    }
    if (c.type === 'fly') {
      const k = easeOf(sh.ease, u);
      const L = (a, b) => a.map((v, i) => v + (b[i] - v) * k);
      return { pos: L(c.from.pos, c.to.pos), look: L(c.from.look, c.to.look), fov };
    }
    if (c.type === 'fixed') return { pos: [...c.pos], look: [...c.look], fov };
    return null;
  }

  function follow(c, dt, snap) {
    const tr = world.track ? world.track(c.target) : null;
    if (!tr) return lastCam ? { ...lastCam } : still({ type: 'orbit' }, { ease: 'linear' }, 0);
    const dist = c.distance || 6, h = c.height !== undefined ? c.height : 2.5;
    const side = ((FOLLOW_SIDES[c.side || 'behind'] || 0) * Math.PI) / 180;
    const hd = (tr.heading || 0) + Math.PI + side;
    const want = [tr.x + Math.sin(hd) * dist, tr.y + h, tr.z + Math.cos(hd) * dist];
    const look = [tr.x + Math.sin(tr.heading || 0) * 1.5, tr.y + 0.4, tr.z + Math.cos(tr.heading || 0) * 1.5];
    if (snap || !chase) chase = { pos: want, look };
    else {
      const k = 1 - Math.exp(-dt * 3);
      chase = { pos: chase.pos.map((v, i) => v + (want[i] - v) * k), look: chase.look.map((v, i) => v + (look[i] - v) * k) };
    }
    // Keep the camera above the ground it passes over
    const floor = hAt(chase.pos[0], chase.pos[2]) + 0.4;
    if (chase.pos[1] < floor) chase.pos[1] = floor;
    return { pos: [...chase.pos], look: [...chase.look], fov: c.fov || 45 };
  }

  return {
    total,
    // Camera for frame i (frames must be asked for in order: 0, 1, 2 …)
    frame(i) {
      if (i !== next) throw new Error(`frames go in order: expected ${next}, got ${i}`);
      next++;
      const t = i / script.fps, dt = 1 / script.fps;
      const k = shotAt(t);
      const fresh = k !== shotIdx;
      if (fresh) { shotIdx = k; shotStart = lastCam; chase = null; }
      const sh = script.shots[k];
      const len = Math.max(1e-6, endOf(k) - sh.at);
      const u = (t - sh.at) / len;
      let cam = sh.camera.type === 'follow' ? follow(sh.camera, dt, fresh) : still(sh.camera, sh, u);
      if (sh.blend > 0 && shotStart && t - sh.at < sh.blend) {
        const b = easeOf('inOut', (t - sh.at) / sh.blend);
        const L = (a, c2) => a.map((v, j) => v + (c2[j] - v) * b);
        cam = { pos: L(shotStart.pos, cam.pos), look: L(shotStart.look, cam.look), fov: shotStart.fov + (cam.fov - shotStart.fov) * b };
      }
      cam = { pos: cam.pos.map(r3), look: cam.look.map(r3), fov: r3(cam.fov) };
      lastCam = cam;
      return cam;
    },
    // Cues due at or before frame i that have not run yet
    cuesFor(i) {
      const t = i / script.fps, out = [];
      while (cueIdx < script.cues.length && script.cues[cueIdx].at <= t + 1e-9) out.push(script.cues[cueIdx++]);
      return out;
    },
  };
}

// Ready-made scripts. world: { w, d, movers: [{ id, travel }] }
export function presetScript(name, world = {}) {
  const w = world.w || 40, d = world.d || 30, span = Math.max(w, d);
  const list = Array.isArray(world.movers) ? world.movers : [];
  const pick = t => (list.find(m => m.travel === t) || {}).id;
  const base = { format: SCRIPT_FORMAT, version: SCRIPT_VERSION, size: '1280x720', fps: 30 };
  if (name === 'follow') {
    const id = pick('road') || pick('foot') || pick('water') || pick('air');
    return { ...base, title: 'Follow', duration: 15,
      shots: id
        ? [{ at: 0, camera: { type: 'orbit', radius: span * 0.8, from: 20, to: 50 } }, { at: 3, blend: 1.5, camera: { type: 'follow', target: id, distance: 5, height: 2.2 } }]
        : [{ at: 0, camera: { type: 'orbit', radius: span * 0.8, from: 20, to: 80 } }] };
  }
  if (name === 'dayToNight') {
    return { ...base, title: 'Day to night', duration: 16, start: { time: 15, play: true, speed: 1800 },
      shots: [{ at: 0, ease: 'linear', camera: { type: 'orbit', radius: span * 0.95, height: span * 0.45, from: 200, to: 250 } }],
      cues: [{ at: 8, weather: 'cloudy' }] };
  }
  if (name === 'timelapse') {
    return { ...base, title: 'Building it', duration: 12, source: 'replay',
      shots: [{ at: 0, ease: 'linear', camera: { type: 'orbit', radius: span * 1.0, height: span * 0.6, from: 0, to: 120 } }] };
  }
  // 'tour': a slow orbit, then a low pass across the middle
  return { ...base, title: 'Tour', duration: 14,
    shots: [
      { at: 0, camera: { type: 'orbit', radius: span * 0.9, height: span * 0.5, from: 20, to: 110 } },
      { at: 8, blend: 1.2, camera: { type: 'fly', from: { pos: [w * 0.1, 4, d * 0.9], look: [w * 0.5, 0, d * 0.5] }, to: { pos: [w * 0.9, 3, d * 0.6], look: [w * 0.5, 0, d * 0.3] } } },
    ] };
}
