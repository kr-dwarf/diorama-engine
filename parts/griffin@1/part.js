// Part: a griffin (griffin@1)
// A mover part that flies (travel: 'air'), beak at +z. A made-up beast of the old stories in miniature: the front
// of a great bird (a white feathered head with a hooked golden beak, a ruff of feathers, taloned front legs tucked
// under the chest) and the back of a big cat (a tawny body, strong hind legs with the paws at the floor of the part,
// a long tail with a dark tuft). Two broad feathered wings, brown with pale tips, beat slowly in tick. The eyes
// glow amber after dark.
// wingSpan 0.8 to 1 scales the wings.
// Like the dragon, each piece that moves together is joined into one mesh per material: the body, the head, the
// tail and each wing.
export const meta = {
  name: 'griffin',
  version: 1,
  kind: 'mover',
  travel: 'air',
  speed: 2.4,
  footprint: [2, 3],
  maxHeight: 2.1,
  budget: 1800,
  params: {
    wingSpan: { type: 'number', min: 0.8, max: 1, default: 0.9 },
  },
  listens: ['dayPhase'],
};

// The same triangles facing the other way: corners in the other order and the normals reversed
function turned(THREE, geo) {
  const pos = geo.attributes.position.array.slice(), nor = geo.attributes.normal.array.slice();
  for (let t = 0; t < pos.length; t += 9) {
    for (const a of [pos, nor]) for (let k = 0; k < 3; k++) { const x = a[t + 3 + k]; a[t + 3 + k] = a[t + 6 + k]; a[t + 6 + k] = x; }
  }
  for (let i = 0; i < nor.length; i++) nor[i] = -nor[i];
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

// Join the meshes that sit directly in a group into one mesh per material. Pieces whose material is a color
// string are painted that color on their corners and share the painted material. Thin skins (the wings and the
// tail fin) get a second, turned-over copy of every triangle, so both faces are lit from their own side and the
// face turned away from the sun is not drawn black.
function joinGroup(THREE, group, painted, skin) {
  const buckets = new Map();
  for (const m of [...group.children]) {
    if (!m.isMesh) continue;
    group.remove(m);
    m.updateMatrix();
    let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    m.geometry.dispose();
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.applyMatrix4(m.matrix);
    const key = typeof m.material === 'string' ? painted : m.material;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push([geo, typeof m.material === 'string' ? m.material : null]);
    if (m.material === skin) buckets.get(key).push([turned(THREE, geo), null]);
  }
  const out = [];
  for (const [material, list] of buckets) {
    const n = list.reduce((s, [g]) => s + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    const col = material === painted ? new Float32Array(n * 3) : null;
    let o = 0;
    for (const [g, c] of list) {
      const k = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (col) { const cc = new THREE.Color(c); for (let v = 0; v < k; v++) col.set([cc.r, cc.g, cc.b], (o + v) * 3); }
      o += k;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    group.add(mesh);
    out.push(mesh);
  }
  return out;
}

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const p = params || {};
  const raw = Number.isFinite(p.wingSpan) ? p.wingSpan : 0.9;
  const span = Math.min(1, Math.max(0.8, raw));

  const g = new THREE.Group();
  // Plain colors: painted on the corners when the pieces are joined (see joinGroup)
  const fur = '#b88a4f', furDark = '#9a7040', white = '#efe9dc', beakC = '#e0a92e', claw = '#3b3128', tuft = '#5a3f26';
  const painted = mat('#ffffff', { vertexColors: true });
  const feather = mat('#7a5634', { roughness: 0.8 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#ffcf5c', emissive: '#ffa62b', emissiveIntensity: 0.25, roughness: 0.35, flatShading: true });

  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cone = (r, h, m, seg) => new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 4), m);
  const put = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const bone = (parent, a, b, r1, r2, m, seg) => {
    const A = new THREE.Vector3(a[0], a[1], a[2]);
    const B = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = new THREE.Vector3().subVectors(B, A);
    const len = dir.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, seg || 5, 1), m);
    mesh.position.copy(A).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(mesh);
    return mesh;
  };

  // Body: a cat's barrel behind, a feathered chest in front
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.8, 6).rotateX(Math.PI / 2), fur), 0, 0.9, -0.08);
  put(g, new THREE.Mesh(new THREE.IcosahedronGeometry(0.23, 0), white), 0, 0.97, 0.32);
  put(g, box(0.3, 0.08, 0.5, furDark), 0, 0.72, -0.12);
  // A ruff of feathers round the neck
  for (let k = 0; k < 6; k++) {
    const a = -1.3 + k * 0.52;
    const f = cone(0.05, 0.16, white);
    f.position.set(Math.sin(a) * 0.17, 1.12, 0.42 + Math.cos(a) * 0.05);
    f.rotation.set(-0.9, 0, -Math.sin(a) * 0.6);
    g.add(f);
  }
  bone(g, [0, 1.05, 0.45], [0, 1.3, 0.66], 0.12, 0.09, white, 6);

  // Head: a bird's head with a hooked beak and amber eyes
  const head = new THREE.Group();
  head.position.set(0, 1.36, 0.72);
  g.add(head);
  put(head, new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), white), 0, 0.02, 0);
  const beak = cone(0.055, 0.2, beakC, 5);
  beak.rotation.x = Math.PI / 2 + 0.35;
  put(head, beak, 0, -0.01, 0.17);
  const hook = cone(0.03, 0.06, beakC, 4);
  hook.rotation.x = Math.PI;
  put(head, hook, 0, -0.07, 0.24);
  for (const sx of [-1, 1]) {
    put(head, box(0.04, 0.04, 0.04, eyeMat), sx * 0.08, 0.05, 0.08);
    const crest = cone(0.03, 0.14, white);
    crest.position.set(sx * 0.05, 0.12, -0.08);
    crest.rotation.set(-1.0, 0, -sx * 0.2);
    head.add(crest);
  }

  // Front legs: a bird's legs with talons, tucked under the chest
  for (const sx of [-1, 1]) {
    bone(g, [sx * 0.13, 0.86, 0.32], [sx * 0.17, 0.7, 0.44], 0.06, 0.045, white);
    bone(g, [sx * 0.17, 0.7, 0.44], [sx * 0.17, 0.6, 0.38], 0.035, 0.03, beakC);
    for (const k of [-1, 0, 1]) {
      const t = cone(0.014, 0.07, claw, 4);
      t.position.set(sx * 0.17 + k * 0.022, 0.58, 0.43);
      t.rotation.x = 1.2;
      g.add(t);
    }
  }
  // Hind legs: a cat's legs, paws on the floor (y = 0)
  for (const sx of [-1, 1]) {
    bone(g, [sx * 0.15, 0.82, -0.25], [sx * 0.19, 0.45, -0.36], 0.1, 0.07, fur);
    bone(g, [sx * 0.19, 0.45, -0.36], [sx * 0.17, 0.08, -0.44], 0.07, 0.05, fur);
    put(g, box(0.1, 0.06, 0.14, furDark), sx * 0.17, 0.03, -0.47);
  }

  // Tail: a long cat's tail with a dark tuft, swaying
  const tail = new THREE.Group();
  tail.position.set(0, 0.92, -0.46);
  g.add(tail);
  bone(tail, [0, 0, 0], [0, -0.08, -0.3], 0.05, 0.04, fur);
  bone(tail, [0, -0.08, -0.3], [0, -0.02, -0.6], 0.04, 0.03, fur);
  put(tail, new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), tuft), 0, 0.0, -0.66);

  // Wings: broad feathered wings, a fan of long flat feathers from each shoulder
  const wings = [];
  for (const sx of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(sx * 0.14, 1.1, 0.12);
    g.add(wing);
    const R = 0.78 * span * sx;
    wing.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), furDark));
    bone(wing, [0, 0.03, 0.06], [R * 0.55, 0.16, 0.12], 0.05, 0.035, furDark);
    bone(wing, [R * 0.55, 0.16, 0.12], [R, 0.22, -0.02], 0.035, 0.02, furDark);
    // The feather fan: one flat shape from the shoulder round the long feathers' tips
    const pts = [[0.02 * sx, 0.04, 0.08], [R * 0.55, 0.16, 0.12], [R, 0.22, -0.02], [R * 1.02, 0.14, -0.22], [R * 0.8, 0.06, -0.4], [R * 0.5, 0.0, -0.44], [R * 0.2, -0.02, -0.3], [0.02 * sx, -0.02, -0.04]];
    const tri = [];
    for (let i = 1; i < pts.length - 1; i++) tri.push(0, i, i + 1);
    const pos = new Float32Array(tri.length * 3);
    for (let i = 0; i < tri.length; i++) { const q = pts[tri[i]]; pos[i * 3] = q[0]; pos[i * 3 + 1] = q[1]; pos[i * 3 + 2] = q[2]; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const skin = new THREE.Mesh(geo, feather);
    skin.castShadow = true;
    wing.add(skin);
    // Pale tips on the long feathers
    for (const [a, b] of [[3, 4], [4, 5], [2, 3]]) {
      const A = pts[a], B = pts[b];
      put(wing, box(0.1, 0.02, 0.06, white), (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 0.01, (A[2] + B[2]) / 2);
    }
    wing.rotation.set(0, sx * 0.1, sx * 0.35);
    wings.push({ group: wing, side: sx });
  }

  for (const grp of [g, head, tail, ...wings.map(w => w.group)]) joinGroup(THREE, grp, painted, feather);

  g.userData = { head, tail, wings, eyeMat, flap: 0.4 };
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (!u || !state || !state.dayPhase) return;
  u.eyeMat.emissiveIntensity = state.dayPhase === 'night' ? 1.8 : state.dayPhase === 'dusk' ? 1.1 : 0.25;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u || !u.wings) return;
  u.flap = (u.flap + dt * 1.6) % (Math.PI * 2);
  const beat = Math.sin(u.flap);
  for (const w of u.wings) w.group.rotation.z = w.side * (0.35 + 0.32 * beat);
  u.tail.rotation.y = Math.sin(u.flap * 0.5) * 0.12;
  u.head.rotation.x = Math.sin(u.flap * 0.5 + 0.6) * 0.05;
  u.head.rotation.y = Math.sin(t * 0.5) * 0.08;
}
