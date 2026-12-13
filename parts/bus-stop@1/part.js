// Part: bus stop (bus-stop@1)
// 2×1 cells. A shelter with a glass back, a bench, a roof and a sign pole. No names or logos.
// The roof light comes on at dusk, at night, at dawn and in rain or fog. Snow settles on the roof in winter.
export const meta = {
  name: 'bus-stop',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.7,
  budget: 400,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const FRAMES = ['#3f7fbf', '#4f9a5a', '#3e4347'];

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const stop = new THREE.Group();
  const frame = mat(FRAMES[Math.min(2, Math.max(0, Math.round(params.color)))]);
  const H = 1.25;
  // Four posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, H, 0.05), frame);
    post.position.set(sx * 0.6, H / 2, sz * 0.2 - 0.05);
    stop.add(post);
  }
  // Glass back wall
  const glass = new THREE.MeshStandardMaterial({ color: '#9fc3d6', transparent: true, opacity: 0.45, roughness: 0.2, flatShading: true });
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.02), glass);
  back.position.set(0, 0.2 + 0.45, -0.25);
  stop.add(back);
  // Roof and its light strip
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.62), frame);
  roof.position.set(0, H + 0.03, -0.05);
  roof.castShadow = true;
  stop.add(roof);
  const lightMat = new THREE.MeshStandardMaterial({ color: '#e8e4d8', emissive: '#000000', roughness: 0.5, flatShading: true });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.06), lightMat);
  strip.position.set(0, H - 0.01, -0.05);
  stop.add(strip);
  const snow = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.6), mat('snow'));
  snow.position.set(0, H + 0.085, -0.05);
  snow.visible = false;
  stop.add(snow);
  // Bench inside
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.2), mat('#9a6a3e'));
  seat.position.set(0, 0.34, -0.14);
  stop.add(seat);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.16), mat('metal'));
    leg.position.set(sx * 0.42, 0.16, -0.14);
    stop.add(leg);
  }
  // Sign pole with a plain round sign
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.45, 6), mat('metal'));
  pole.position.set(0.85, 0.725, 0.3);
  stop.add(pole);
  const sign = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12).rotateX(Math.PI / 2), frame);
  sign.position.set(0.85, 1.5, 0.3);
  stop.add(sign);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.01), mat('#f4f2ec'));
  mark.position.set(0.85, 1.5, 0.32);
  stop.add(mark);
  stop.userData = { lightMat, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return stop;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const on = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.lightMat.emissive.set(on ? '#fff1c4' : '#000000');
  u.lightMat.emissiveIntensity = on ? 1.3 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
