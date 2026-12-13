// 하늘과 빛: 시계의 시간으로 해, 달, 하늘색, 안개를 정한다. 부품은 이걸 건드리지 않는다.
const SKY = [
  [0, '#0c1230'], [4.6, '#111a3e'], [5.6, '#3c3f6e'], [6.4, '#eea47d'], [7.6, '#a9d6f2'],
  [12, '#8ecdf2'], [16.4, '#a9d6f2'], [17.6, '#f29b6c'], [18.5, '#5b4a7c'], [19.4, '#1b1e45'], [24, '#0c1230'],
];
const SUN_COLOR = [
  [0, '#ffb27a'], [6.3, '#ff9a5c'], [8, '#fff1dc'], [16, '#fff1dc'], [17.8, '#ff9452'], [24, '#ff9452'],
];
const SUN_POWER = [[0, 0], [5.7, 0], [6.6, 1.3], [9, 2.7], [15, 2.7], [17.4, 1.3], [18.3, 0], [24, 0]];
const MOON_POWER = [[0, 0.55], [5.4, 0.5], [6.4, 0], [17.8, 0], [19, 0.5], [24, 0.55]];
const HEMI_POWER = [[0, 0.35], [5.5, 0.4], [7, 1.0], [17, 1.0], [18.8, 0.42], [24, 0.35]];

function lerpNum(keys, t) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    if (t >= t0 && t <= t1) {
      const u = (t - t0) / (t1 - t0 || 1);
      const s = u * u * (3 - 2 * u);
      return a + (b - a) * s;
    }
  }
  return keys[keys.length - 1][1];
}

export function createSky(THREE, scene) {
  const skyKeys = SKY.map(([t, c]) => [t, new THREE.Color(c)]);
  const sunKeys = SUN_COLOR.map(([t, c]) => [t, new THREE.Color(c)]);
  const tmp = new THREE.Color();
  function lerpColor(keys, t, out) {
    for (let i = 0; i < keys.length - 1; i++) {
      const [t0, a] = keys[i], [t1, b] = keys[i + 1];
      if (t >= t0 && t <= t1) {
        const u = (t - t0) / (t1 - t0 || 1);
        return out.copy(a).lerp(b, u * u * (3 - 2 * u));
      }
    }
    return out.copy(keys[keys.length - 1][1]);
  }

  const background = new THREE.Color();
  scene.background = background;
  scene.fog = new THREE.Fog(background.clone(), 100, 300);

  const hemi = new THREE.HemisphereLight(0xdcefff, 0x6b5a3e, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const moon = new THREE.DirectionalLight(0x9fb4ff, 0.4);
  scene.add(moon, moon.target);

  let span = 40;

  return {
    setSize(w, d) {
      span = Math.max(w, d);
      const half = span * 0.75;
      const cam = sun.shadow.camera;
      cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half;
      cam.near = 0.5; cam.far = span * 4;
      cam.updateProjectionMatrix();
      scene.fog.near = span * 1.6;
      scene.fog.far = span * 4.5;
    },
    update(t) {
      const dayU = (t - 6) / 12; // 6시 0, 18시 1
      const az = Math.PI * dayU;
      const R = span * 1.4;
      const elev = Math.sin(Math.PI * Math.min(1, Math.max(0, dayU)));
      sun.position.set(Math.cos(az) * R, Math.max(0.08, elev) * R + 2, -R * 0.35);
      const nightU = ((t + 6) % 24) / 12; // 18시 0, 6시 1
      const maz = Math.PI * nightU;
      moon.position.set(Math.cos(maz) * R, Math.max(0.15, Math.sin(Math.PI * Math.min(1, nightU))) * R, R * 0.4);

      sun.intensity = lerpNum(SUN_POWER, t);
      sun.castShadow = sun.intensity > 0.05;
      lerpColor(sunKeys, t, sun.color);
      moon.intensity = lerpNum(MOON_POWER, t);
      hemi.intensity = lerpNum(HEMI_POWER, t);
      lerpColor(skyKeys, t, background);
      hemi.color.copy(background).lerp(tmp.set(0xffffff), 0.45);
      scene.fog.color.copy(background);
    },
    dispose() { scene.remove(hemi, sun, sun.target, moon, moon.target); },
  };
}
