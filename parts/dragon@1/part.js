// Part: a small flying dragon (dragon@1)
// A mover part that flies (travel: 'air'), snout at +z. Low-poly miniature: a moss-green body with a sand belly,
// a horned head with a long snout, a neck, four legs (front legs tucked under the chest, hind legs trailing back
// with the claws at the floor of the part), a segmented tail with a spade fin, and two bat wings on the shoulders
// that flap in tick. The eyes, the mouth and a chest ember glow at dusk and at night.
// wingSpan 0.8 to 1 scales the wings.
// Air movers are drawn one by one, so every piece that moves together is joined into one mesh per material:
// the body, the head, the tail and each wing. The plain colors are painted on the corners of the pieces and
// share one material, as the people do. About 11 meshes in place of about 88.
export const meta = {
  name: 'dragon',
  version: 1,
  kind: 'mover',
  travel: 'air',
  speed: 2.6,
  footprint: [2, 3],
  maxHeight: 2.2,
  budget: 1800,
  params: {
    wingSpan: { type: 'number', min: 0.8, max: 1, default: 0.92 },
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
  const raw = Number.isFinite(p.wingSpan) ? p.wingSpan : 0.92;
  const span = Math.min(1, Math.max(0.8, raw));

  const g = new THREE.Group();
  // Plain colors: painted on the corners when the pieces are joined (see joinGroup)
  const scale = '#41604f';
  const scaleDark = '#35503f';
  const belly = '#cdb994';
  const limb = '#453324';
  const horn = '#d2c29c';
  const painted = mat('#ffffff', { vertexColors: true });
  const membrane = mat('#8a5343', { roughness: 0.75 });
  // Lights: materials this part turns on by itself, so they are made here and not taken from the palette
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#ffd15c', emissive: '#ffb347', emissiveIntensity: 0.3, roughness: 0.35, flatShading: true });
  const emberMat = new THREE.MeshStandardMaterial({ color: '#ff9a4a', emissive: '#ff5a17', emissiveIntensity: 0.15, roughness: 0.5, flatShading: true });

  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cone = (r, h, m, seg) => new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 4), m);
  const put = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  // A tapered limb or bone between two points (radius1 at a, radius2 at b)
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

  // Body: a six-sided barrel that is wide at the hips and slim at the chest, a chest ball, a pale belly slab
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.92, 6).rotateX(Math.PI / 2), scale);
  put(g, torso, 0, 0.92, 0.02);
  torso.castShadow = true;
  const chest = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), scale);
  put(g, chest, 0, 0.95, 0.4);
  chest.castShadow = true;
  const slab = box(0.34, 0.1, 0.66, belly);
  put(g, slab, 0, 0.71, 0.04);
  slab.receiveShadow = true;
  for (let i = 0; i < 4; i++) {
    const ridge = box(0.3, 0.035, 0.06, belly);
    put(g, ridge, 0, 0.665, -0.16 + i * 0.15);
  }
  const hump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), scaleDark);
  put(g, hump, 0, 1.09, 0.16);

  // Spikes down the spine and the neck
  for (const [y, z, h] of [[1.19, 0.22, 0.14], [1.19, -0.04, 0.15], [1.19, -0.3, 0.13]]) {
    const s = cone(0.055, h, scaleDark);
    put(g, s, 0, y, z);
  }
  for (const [y, z, h] of [[1.29, 0.63, 0.1], [1.36, 0.74, 0.09]]) put(g, cone(0.04, h, scaleDark), 0, y, z);

  // Neck up to the head, head turned a little forward
  bone(g, [0, 1.02, 0.54], [0, 1.38, 0.8], 0.14, 0.09, scale, 6);
  const throat = box(0.16, 0.1, 0.26, belly);
  put(g, throat, 0, 1.15, 0.58);

  const head = new THREE.Group();
  head.position.set(0, 1.41, 0.9);
  g.add(head);
  const skull = box(0.26, 0.22, 0.28, scale);
  put(head, skull, 0, 0.04, 0);
  skull.castShadow = true;
  const snout = box(0.21, 0.13, 0.24, scale);
  put(head, snout, 0, 0.005, 0.2);
  const jaw = box(0.18, 0.06, 0.22, scaleDark);
  put(head, jaw, 0, -0.1, 0.19);
  const mouth = box(0.13, 0.04, 0.16, emberMat);
  put(head, mouth, 0, -0.065, 0.25);
  // Brow ridges and the glowing eyes just under them
  for (const sx of [-1, 1]) {
    put(head, box(0.09, 0.05, 0.14, scaleDark), sx * 0.085, 0.12, 0.06);
    put(head, box(0.06, 0.05, 0.06, eyeMat), sx * 0.1, 0.05, 0.13);
    // Horns sweeping up and back, and a small ear fin behind each eye
    const h = cone(0.055, 0.42, horn);
    h.position.set(sx * 0.095, 0.21, -0.05);
    h.rotation.set(-1.15, 0, -sx * 0.16);
    head.add(h);
    const ear = box(0.02, 0.11, 0.1, scaleDark);
    ear.position.set(sx * 0.13, 0.06, -0.1);
    ear.rotation.z = sx * 0.25;
    head.add(ear);
    // Fangs under the snout
    const fang = cone(0.02, 0.07, horn);
    fang.position.set(sx * 0.055, -0.14, 0.28);
    fang.rotation.x = Math.PI;
    head.add(fang);
  }
  // Nostril bumps at the snout tip
  put(head, box(0.05, 0.03, 0.03, scaleDark), -0.05, 0.04, 0.34);
  put(head, box(0.05, 0.03, 0.03, scaleDark), 0.05, 0.04, 0.34);

  // Chest ember: a glowing seam at the front of the chest
  const ember = box(0.09, 0.13, 0.035, emberMat);
  put(g, ember, 0, 0.94, 0.615);

  // Front legs folded under the chest, claws held up
  for (const sx of [-1, 1]) {
    bone(g, [sx * 0.15, 0.86, 0.34], [sx * 0.21, 0.72, 0.47], 0.075, 0.058, scale);
    bone(g, [sx * 0.21, 0.72, 0.47], [sx * 0.22, 0.62, 0.4], 0.058, 0.044, scale);
    const foot = box(0.09, 0.05, 0.12, scaleDark);
    put(g, foot, sx * 0.22, 0.595, 0.42);
    for (const k of [-1, 0, 1]) {
      const claw = cone(0.016, 0.07, horn, 4);
      claw.position.set(sx * 0.22 + k * 0.025, 0.585, 0.49);
      claw.rotation.x = 1.2;
      g.add(claw);
    }
  }

  // Hind legs trailing back, toes on the floor (y = 0) so the part stands on them
  for (const sx of [-1, 1]) {
    bone(g, [sx * 0.16, 0.82, -0.2], [sx * 0.2, 0.47, -0.34], 0.11, 0.075, scale);
    bone(g, [sx * 0.2, 0.47, -0.34], [sx * 0.18, 0.11, -0.46], 0.075, 0.05, scale);
    const foot = box(0.1, 0.05, 0.16, scaleDark);
    put(g, foot, sx * 0.18, 0.075, -0.51);
    for (const k of [-1, 0, 1]) {
      const toe = box(0.035, 0.05, 0.12, scaleDark);
      put(g, toe, sx * 0.18 + k * 0.04, 0.025, -0.6);
      const claw = cone(0.017, 0.07, horn, 4);
      claw.position.set(sx * 0.18 + k * 0.04, 0.025, -0.68);
      claw.rotation.x = -1.35;
      g.add(claw);
    }
  }

  // Tail: three tapering segments and a leaf fin, swaying together
  const tail = new THREE.Group();
  tail.position.set(0, 0.92, -0.42);
  g.add(tail);
  bone(tail, [0, 0, 0], [0, -0.05, -0.3], 0.13, 0.1, scale);
  bone(tail, [0, -0.05, -0.3], [0, -0.12, -0.58], 0.1, 0.07, scale);
  bone(tail, [0, -0.12, -0.58], [0, -0.18, -0.8], 0.07, 0.035, scale);
  for (const [y, z, h] of [[0.07, -0.04, 0.1], [0.01, -0.24, 0.09], [-0.06, -0.46, 0.08]]) put(tail, cone(0.033, h, scaleDark), 0, y, z);
  // Leaf fin: a flat diamond standing on the tail tip
  const finPts = [[0, 0.02, -0.7], [0, 0.12, -0.86], [0, 0.01, -1.02], [0, -0.1, -0.88]];
  const finGeo = new THREE.BufferGeometry().setFromPoints(finPts.map(q => new THREE.Vector3(q[0], q[1], q[2])));
  finGeo.setIndex([0, 1, 2, 0, 2, 3]);
  finGeo.computeVertexNormals();
  const fin = new THREE.Mesh(finGeo, membrane);
  tail.add(fin);
  put(tail, box(0.035, 0.09, 0.3, scaleDark), 0, -0.09, -0.87);

  // Wings: one group per shoulder, so each can flap around its shoulder. A bat wing with a bent leading edge,
  // three fingers and a scalloped membrane between them.
  const wings = [];
  for (const sx of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(sx * 0.15, 1.13, 0.04);
    g.add(wing);
    const R = 0.74 * span * sx;
    const joint = new THREE.Mesh(new THREE.IcosahedronGeometry(0.095, 0), scaleDark);
    wing.add(joint);
    // Outline of the wing: shoulder, elbow, wrist, then the three finger tips and back to the body
    const pts = [
      [0.02 * sx, 0.05, 0.12],
      [R * 0.58, 0.15, 0.16],
      [R, 0.24, -0.02],
      [R * 0.82, 0.02, -0.34],
      [R * 0.52, -0.04, -0.4],
      [R * 0.22, -0.05, -0.26],
      [0.02 * sx, -0.03, 0],
    ];
    bone(wing, pts[0], pts[1], 0.055, 0.04, limb);
    bone(wing, pts[1], pts[2], 0.04, 0.024, limb);
    bone(wing, pts[2], pts[3], 0.024, 0.015, limb);
    bone(wing, pts[3], pts[4], 0.02, 0.013, limb);
    bone(wing, pts[4], pts[5], 0.018, 0.012, limb);
    bone(wing, pts[5], pts[6], 0.016, 0.012, limb);
    // The membrane: one fan from the shoulder round the wing edge
    const tri = [];
    for (let i = 1; i < pts.length - 1; i++) tri.push(0, i, i + 1);
    const pos = new Float32Array(tri.length * 3);
    for (let i = 0; i < tri.length; i++) {
      const q = pts[tri[i]];
      pos[i * 3] = q[0];
      pos[i * 3 + 1] = q[1];
      pos[i * 3 + 2] = q[2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const skin = new THREE.Mesh(geo, membrane);
    skin.castShadow = true;
    wing.add(skin);
    // Claw at the wrist
    const wristClaw = cone(0.022, 0.1, horn, 4);
    wristClaw.position.set(R * 0.98, 0.27, 0.02);
    wristClaw.rotation.set(-1.2, 0, 0);
    wing.add(wristClaw);
    wing.rotation.set(0, sx * 0.1, sx * 0.4);
    wings.push({ group: wing, side: sx });
  }

  // Join each moving group's pieces: the body, the head, the tail and each wing
  for (const grp of [g, head, tail, ...wings.map(w => w.group)]) joinGroup(THREE, grp, painted, membrane);

  g.userData = { head, tail, wings, eyeMat, emberMat, flap: 0.7 };
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (!u || !state || !state.dayPhase) return;
  const lit = state.dayPhase === 'dusk' || state.dayPhase === 'night';
  u.eyeMat.emissiveIntensity = lit ? 2 : 0.3;
  u.emberMat.emissiveIntensity = lit ? 1.4 : 0.15;
  u.emberMat.color.set(lit ? '#ff7a2c' : '#8a4a34');
  u.emberMat.emissive.set(lit ? '#ff5a17' : '#3a1a0c');
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u || !u.wings) return;
  u.flap = (u.flap + dt * 2) % (Math.PI * 2);
  const beat = Math.sin(u.flap);
  for (const w of u.wings) w.group.rotation.z = w.side * (0.4 + 0.3 * beat);
  u.tail.rotation.y = Math.sin(u.flap * 0.5) * 0.07;
  u.tail.rotation.x = Math.sin(u.flap * 0.5 + 1.2) * 0.04;
  u.head.rotation.x = Math.sin(u.flap * 0.5 + 0.6) * 0.05;
  u.head.rotation.y = Math.sin(t * 0.6) * 0.06;
}
