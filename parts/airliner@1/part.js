// Part: twin-jet airliner (airliner@1)
// A mover that flies (travel: 'air'), nose at +z, 2×4 cells. A white body with a row of dark windows, swept wings
// with an engine under each, and a tail in one colour (color 0 blue, 1 red, 2 green, 3 grey). No names or logos.
// lands: true, so now and then it comes down on a runway, rolls, waits and takes off again.
// Lights: red on the left wingtip, green on the right, a blinking white strobe on the tail and landing lights
// in the wing roots that glow after dark and in bad weather.
export const meta = {
  name: 'airliner',
  version: 1,
  kind: 'mover',
  travel: 'air',
  lands: true,
  speed: 3.2,
  footprint: [2, 4],
  maxHeight: 1.2,
  budget: 1400,
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const TAIL = ['#2f5f9e', '#b8423a', '#3c7d5a', '#7d848c'];

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const c = Math.min(3, Math.max(0, Math.round(params.color)));
  const body = mat('#f2f2ee'), tailC = mat(TAIL[c]), dark = mat('#26292c'), metal = mat('#9aa0a6');
  const add = (geo, m, x, y, z, shadow = false) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; g.add(o); return o; };
  // Landing gear: two main legs under the wings and one under the nose (the bottom is at y = 0)
  const wheel = new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8).rotateZ(Math.PI / 2);
  for (const [x, z] of [[-0.22, -0.05], [0.22, -0.05], [0, 1.15]]) {
    add(wheel, dark, x, 0.06, z);
    add(new THREE.BoxGeometry(0.03, 0.16, 0.03), metal, x, 0.16, z);
  }
  // Fuselage: a long rounded body that tapers to the nose and the tail
  const Y = 0.38;
  add(new THREE.CylinderGeometry(0.2, 0.2, 2.4, 10).rotateX(Math.PI / 2), body, 0, Y, 0.05, true);
  add(new THREE.CylinderGeometry(0.02, 0.2, 0.5, 10).rotateX(Math.PI / 2), body, 0, Y, 1.5, true);
  add(new THREE.CylinderGeometry(0.2, 0.05, 0.55, 10).rotateX(Math.PI / 2), body, 0, Y + 0.05, -1.42, true);
  // Cockpit windows and a dark window band on both sides
  add(new THREE.BoxGeometry(0.22, 0.06, 0.12), dark, 0, Y + 0.1, 1.42);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.01, 0.05, 1.9), dark, s * 0.198, Y + 0.07, 0.1);
  // Swept wings with an engine under each
  for (const s of [-1, 1]) {
    const wing = add(new THREE.BoxGeometry(0.78, 0.04, 0.42), body, s * 0.54, Y - 0.08, -0.08, true);
    wing.rotation.y = s * 0.35;
    add(new THREE.CylinderGeometry(0.09, 0.08, 0.38, 8).rotateX(Math.PI / 2), metal, s * 0.44, Y - 0.2, 0.18, true);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8).rotateX(Math.PI / 2), dark, s * 0.44, Y - 0.2, 0.38);
    add(new THREE.BoxGeometry(0.03, 0.08, 0.14), body, s * 0.44, Y - 0.12, 0.12);
  }
  // Tail: a tall fin and the stabilisers, in the tail colour
  const fin = add(new THREE.BoxGeometry(0.04, 0.5, 0.45), tailC, 0, Y + 0.38, -1.45, true);
  fin.rotation.x = -0.35;
  for (const s of [-1, 1]) {
    const st = add(new THREE.BoxGeometry(0.42, 0.03, 0.22), body, s * 0.24, Y + 0.06, -1.5);
    st.rotation.y = s * 0.3;
  }
  // Lights: +x is the left wing when the nose points along +z
  const light = col => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.4, roughness: 0.4, flatShading: true });
  const red = light('#e03131'), green = light('#2f9e44'), white = light('#f4f2ec'), land = light('#fff3c8');
  add(new THREE.BoxGeometry(0.05, 0.05, 0.08), red, 0.9, Y - 0.08, -0.36);
  add(new THREE.BoxGeometry(0.05, 0.05, 0.08), green, -0.9, Y - 0.08, -0.36);
  add(new THREE.BoxGeometry(0.05, 0.05, 0.05), white, 0, Y + 0.6, -1.62);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.04, 0.04), land, s * 0.25, Y - 0.1, 0.14);
  g.userData = { red, green, white, land, phase: 'day', weather: 'clear', bright: 0.4 };
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dim = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.bright = dim ? 2 : 0.4;
  u.red.emissiveIntensity = u.bright;
  u.green.emissiveIntensity = u.bright;
  u.land.emissiveIntensity = dim ? 2.2 : 0.2;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  u.white.emissiveIntensity = (t % 1.2) < 0.12 ? u.bright * 1.5 : 0;
}
