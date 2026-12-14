// Weather system: clear, cloudy, rain, snow, fog, plus an intensity (0-1).
// Parts only hear 'weather' (the kind). The engine draws rain, snow, fog and the darker sky.
export const WEATHERS = { clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', snow: 'Snow', fog: 'Fog' };
export const WEATHER_ORDER = ['clear', 'cloudy', 'rain', 'snow', 'fog'];

export function createWeather(THREE, parent, bus, cfg = {}) {
  let type = WEATHER_ORDER.includes(cfg.type) ? cfg.type : 'clear';
  let intensity = clamp01(cfg.intensity ?? 0.6);
  let w = 40, d = 30, top = 16;
  // Drops and flakes come from the scene's own random stream (setRng), so a replay looks the same
  let rand = Math.random;
  const rnd = (a, b) => a + rand() * (b - a);

  // Rain is many short line segments, snow many round points. Both are built once; only the visible count changes.
  const group = new THREE.Group();
  group.name = 'weather';
  parent.add(group);
  let share = 1; // light mode (0.31) draws half the drops and flakes
  let rain = null, snow = null, rainData = null, snowData = null, maxRain = 0, maxSnow = 0;

  const dot = makeDotTexture(THREE);
  function rebuild() {
    for (const o of [rain, snow]) if (o) { group.remove(o); o.geometry.dispose(); o.material.dispose(); }
    maxRain = Math.min(5000, Math.round(w * d * 2.2));
    maxSnow = Math.min(4000, Math.round(w * d * 1.6));
    // Rain
    const rp = new Float32Array(maxRain * 6);
    rainData = new Float32Array(maxRain * 3); // x, y, z (bottom end of the streak)
    for (let i = 0; i < maxRain; i++) { rainData[i * 3] = rnd(-w / 2, w / 2); rainData[i * 3 + 1] = rnd(0, top); rainData[i * 3 + 2] = rnd(-d / 2, d / 2); }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xb8c8d8, transparent: true, opacity: 0.55, depthWrite: false }));
    rain.frustumCulled = false;
    // Snow
    const sp = new Float32Array(maxSnow * 3);
    snowData = new Float32Array(maxSnow * 2); // sway phase, fall speed
    for (let i = 0; i < maxSnow; i++) {
      sp[i * 3] = rnd(-w / 2, w / 2); sp[i * 3 + 1] = rnd(0, top); sp[i * 3 + 2] = rnd(-d / 2, d / 2);
      snowData[i * 2] = rnd(0, Math.PI * 2); snowData[i * 2 + 1] = rnd(0.8, 1.6);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, map: dot, transparent: true, alphaTest: 0.2, depthWrite: false }));
    snow.frustumCulled = false;
    group.add(rain, snow);
    apply();
  }

  function apply() {
    if (!rain) return;
    rain.visible = type === 'rain';
    snow.visible = type === 'snow';
    rain.geometry.setDrawRange(0, Math.round(maxRain * (0.15 + 0.85 * intensity) * share) * 2);
    snow.geometry.setDrawRange(0, Math.round(maxSnow * (0.15 + 0.85 * intensity) * share));
  }

  function update(dt, t) {
    if (type === 'rain') {
      const pos = rain.geometry.attributes.position.array;
      const n = Math.round(maxRain * (0.15 + 0.85 * intensity) * share);
      const fall = 14 * dt, len = 0.45;
      for (let i = 0; i < n; i++) {
        let y = rainData[i * 3 + 1] - fall;
        if (y < 0) { y += top; rainData[i * 3] = rnd(-w / 2, w / 2); rainData[i * 3 + 2] = rnd(-d / 2, d / 2); }
        rainData[i * 3 + 1] = y;
        const x = rainData[i * 3], z = rainData[i * 3 + 2], j = i * 6;
        pos[j] = x; pos[j + 1] = y; pos[j + 2] = z;
        pos[j + 3] = x - 0.06; pos[j + 4] = y + len; pos[j + 5] = z;
      }
      rain.geometry.attributes.position.needsUpdate = true;
    } else if (type === 'snow') {
      const pos = snow.geometry.attributes.position.array;
      const n = Math.round(maxSnow * (0.15 + 0.85 * intensity) * share);
      for (let i = 0; i < n; i++) {
        const j = i * 3;
        let y = pos[j + 1] - snowData[i * 2 + 1] * dt;
        if (y < 0) { y += top; pos[j] = rnd(-w / 2, w / 2); pos[j + 2] = rnd(-d / 2, d / 2); }
        pos[j + 1] = y;
        pos[j] += Math.sin(t * 0.9 + snowData[i * 2]) * 0.25 * dt;
      }
      snow.geometry.attributes.position.needsUpdate = true;
    }
  }

  return {
    get type() { return type; },
    // True while rain or snow is falling (0.41)
    get falling() { return type === 'rain' || type === 'snow'; },
    get intensity() { return intensity; },
    setRng(r) { rand = typeof r === 'function' ? r : Math.random; },
    setSize(nw, nd) { w = nw; d = nd; top = Math.max(12, Math.max(w, d) * 0.4); rebuild(); },
    set(next) {
      const before = type;
      if (WEATHER_ORDER.includes(next)) type = next;
      apply();
      if (type !== before) bus.emit('weather', type);
    },
    setIntensity(v) { intensity = clamp01(v); apply(); },
    setShare(v) { share = Math.min(1, Math.max(0.1, Number(v) || 1)); apply(); },
    publish() { bus.emit('weather', type); },
    update,
    toJSON() { return { type, intensity: Math.round(intensity * 100) / 100 }; },
    dispose() { parent.remove(group); for (const o of [rain, snow]) if (o) { o.geometry.dispose(); o.material.dispose(); } dot.dispose(); },
  };
}

function clamp01(v) { const n = Number(v); return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.6; }

// Round dot for snowflakes (soft edge)
function makeDotTexture(THREE) {
  const N = 32, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2);
    const a = Math.max(0, Math.min(1, (1 - r) * 2.2));
    const i = (y * N + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
}
