// Sky and light: the clock time sets the sun, moon, sky color and fog. Parts never touch this.
// Clouds dim the sun and gray the sky; fog blurs the distance.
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
  // Layer 1 holds meshes drawn only into the shadow map (0.40): rough copies that throw the shadow of a part drawn in
  // full. The picture's camera sees layer 0 only.
  sun.shadow.camera.layers.enable(1);
  scene.add(sun, sun.target);
  const moon = new THREE.DirectionalLight(0x9fb4ff, 0.4);
  scene.add(moon, moon.target);

  let span = 40;
  // Where the sun's shadows are drawn (0.28). One shadow map covers a square around this point. A small ground fits
  // in it whole; on a big ground the square follows what the camera looks at and shrinks as the camera comes closer,
  // so shadows stay sharp up close. The square only changes in steps and snaps to the map's own pixels, so shadows
  // do not shimmer while the camera moves.
  const SHADOW_FOLLOW_FROM = 120;
  let fx = 0, fz = 0, half = 30;
  function setShadowBox(h) {
    if (h === half) return;
    half = h;
    const cam = sun.shadow.camera;
    cam.left = -h; cam.right = h; cam.top = h; cam.bottom = -h;
    cam.updateProjectionMatrix();
  }
  // Weather: cloud amount (0-1) and fog amount (0-1), easing toward their targets.
  let cloud = 0, mist = 0, cloudTo = 0, mistTo = 0;
  const grey = new THREE.Color();

  return {
    setSize(w, d) {
      span = Math.max(w, d);
      const cam = sun.shadow.camera;
      cam.near = 0.5; cam.far = span * 4;
      half = -1; fx = fz = 0;
      setShadowBox(span * 0.75);
    },
    // x, z: the point the camera looks at (world units); dist: how far the camera is from it
    setShadowFocus(x, z, dist) {
      if (span <= SHADOW_FOLLOW_FROM || !Number.isFinite(dist)) return;
      const whole = span * 0.75;
      let h = Math.max(30, dist * 0.9 + 10);
      h = Math.min(whole, 30 * Math.pow(1.25, Math.round(Math.log(h / 30) / Math.log(1.25))));
      if (h >= whole) { setShadowBox(whole); fx = fz = 0; return; }
      setShadowBox(h);
      const texel = (2 * h) / sun.shadow.mapSize.x;
      fx = Math.round(x / texel) * texel;
      fz = Math.round(z / texel) * texel;
    },
    get shadowBox() { return { x: fx, z: fz, half }; },
    // The space the sun's shadow map covers now, for counting what the shadow pass draws (0.40); null when the sun
    // throws no shadow (night, heavy cloud)
    shadowFrustum() {
      if (!sun.castShadow) return null;
      sun.position.x += fx - sun.target.position.x; sun.position.z += fz - sun.target.position.z;
      sun.target.position.set(fx, 0, fz);
      sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
      sun.shadow.updateMatrices(sun);
      return { frustum: sun.shadow.getFrustum(), layers: sun.shadow.camera.layers };
    },
    get sunDirection() { return sun.position.clone().sub(sun.target.position).normalize(); },
    // Light mode (0.29): a smaller shadow map is cheaper to draw on a weak laptop
    setShadowMapSize(n) {
      if (sun.shadow.mapSize.x === n) return;
      sun.shadow.mapSize.set(n, n);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    },
    get shadowMapSize() { return sun.shadow.mapSize.x; },
    setWeather(type, intensity) {
      const i = Math.min(1, Math.max(0, intensity));
      cloudTo = { clear: 0, cloudy: 0.25 + 0.55 * i, rain: 0.45 + 0.45 * i, snow: 0.35 + 0.4 * i, fog: 0.3 }[type] ?? 0;
      mistTo = { fog: 0.45 + 0.55 * i, rain: 0.3 * i, snow: 0.35 * i }[type] ?? 0;
    },
    // True while clouds or mist are still drifting to the weather's amount (0.41)
    get settling() { return Math.abs(cloud - cloudTo) > 1e-3 || Math.abs(mist - mistTo) > 1e-3; },
    update(t, dt = 1 / 60) {
      const k = Math.min(1, dt * 1.5);
      cloud += (cloudTo - cloud) * k;
      mist += (mistTo - mist) * k;
      const dayU = (t - 6) / 12; // 0 at 06:00, 1 at 18:00
      const az = Math.PI * dayU;
      const R = span * 1.4;
      const elev = Math.sin(Math.PI * Math.min(1, Math.max(0, dayU)));
      sun.position.set(fx + Math.cos(az) * R, Math.max(0.08, elev) * R + 2, fz - R * 0.35);
      sun.target.position.set(fx, 0, fz);
      const nightU = ((t + 6) % 24) / 12; // 0 at 18:00, 1 at 06:00
      const maz = Math.PI * nightU;
      moon.position.set(Math.cos(maz) * R, Math.max(0.15, Math.sin(Math.PI * Math.min(1, nightU))) * R, R * 0.4);

      sun.intensity = lerpNum(SUN_POWER, t) * (1 - 0.72 * cloud);
      sun.castShadow = sun.intensity > 0.05;
      lerpColor(sunKeys, t, sun.color);
      moon.intensity = lerpNum(MOON_POWER, t);
      hemi.intensity = lerpNum(HEMI_POWER, t) * (1 - 0.15 * cloud);
      lerpColor(skyKeys, t, background);
      // Clouds pull the sky toward a gray of the same brightness; fog toward a lighter gray
      const lum = background.r * 0.3 + background.g * 0.55 + background.b * 0.15;
      grey.setRGB(lum * 0.95, lum * 0.98, lum * 1.04);
      background.lerp(grey, 0.8 * Math.max(cloud, mist));
      if (mist > 0.01) background.lerp(grey.setRGB(lum * 1.15, lum * 1.17, lum * 1.2), 0.5 * mist);
      scene.fog.near = span * (1.6 - 0.8 * mist);
      scene.fog.far = span * (4.5 - 2.3 * mist);
      hemi.color.copy(background).lerp(tmp.set(0xffffff), 0.45);
      scene.fog.color.copy(background);
    },
    dispose() { scene.remove(hemi, sun, sun.target, moon, moon.target); },
  };
}
