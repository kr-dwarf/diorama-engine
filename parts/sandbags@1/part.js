// Part: sandbag wall (sandbags@1)
// 1×1 cell. A low curved wall of stacked sandbags, three rows high, each bag a soft rounded block in a slightly
// different shade of sacking, laid in a bond so the joins do not line up. Nothing written on the bags. Snow lies on
// the top row in winter. shape 0 a curve, 1 a straight run along the cell.
export const meta = {
  name: 'sandbags',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.3,
  budget: 900,
  params: {
    shape: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
};

const SHADES = ['#b9a77e', '#a89770', '#c2b18a', '#9f8f69'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const painted = mat('#ffffff', { vertexColors: true });
  const curve = Math.round(p.shape || 0) === 0;
  const pieces = [], snowPieces = [];
  const color = new THREE.Color();
  // A bag: a box with its edges pulled in a little, laid along the path at a turn
  const bag = (x, y, z, ry, shade, list, h = 0.085) => {
    const geo = new THREE.BoxGeometry(0.16, h, 0.11, 2, 1, 1).toNonIndexed();
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) { const px = pos.getX(v); pos.setX(v, px * (1 - Math.abs(pos.getY(v)) * 1.6)); }
    geo.computeVertexNormals();
    geo.rotateY(ry).translate(x, y, z);
    const col = new Float32Array(pos.count * 3);
    color.set(shade);
    for (let v = 0; v < pos.count; v++) col.set([color.r, color.g, color.b], v * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(geo);
  };
  for (let row = 0; row < 3; row++) {
    const n = 5 - (row === 2 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const u = (i + (row % 2 ? 0.5 : 0) + (row === 2 ? 0.5 : 0)) / 5;
      let x, z, ry;
      if (curve) { const a = -1.05 + u * 2.1 + 0.21; x = Math.sin(a) * 0.32; z = Math.cos(a) * 0.32 - 0.08; ry = a + Math.PI / 2; }
      else { x = -0.34 + u * 0.8 - 0.06; z = 0; ry = 0; }
      bag(x, 0.045 + row * 0.08, z, ry, SHADES[(row * 3 + i * 7) % 4], pieces);
      if (row === 2) bag(x, 0.045 + row * 0.08 + 0.04, z, ry, '#f4f6f8', snowPieces, 0.02);
    }
  }
  const join = list => {
    const n = list.reduce((s, q) => s + q.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const q of list) { pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); col.set(q.attributes.color.array, o * 3); o += q.attributes.position.count; q.dispose(); }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  };
  const wall = new THREE.Mesh(join(pieces), painted);
  wall.castShadow = true;
  g.add(wall);
  const snow = new THREE.Mesh(join(snowPieces), painted);
  snow.visible = false;
  g.add(snow);
  g.userData = { snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
