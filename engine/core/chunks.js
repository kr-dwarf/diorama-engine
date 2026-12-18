// Squares of the ground (0.63). Road marks, round road ends, bridges and tunnels and the rail bed are each built as one
// long list of triangles over the whole ground. On a ground bigger than one square (CHUNK cells, engine/ground/ground.js)
// such a mesh is cut into one mesh per square, by where each triangle's middle is, so the picture leaves out the
// squares the camera does not see. On a ground of one square nothing changes.
import { CHUNK } from '../ground/ground.js';

// The square (cx, cz) a world point is in, on a w x d ground
export function chunkOf(x, z, w, d, size = CHUNK) {
  const cx = Math.max(0, Math.min(Math.ceil(w / size) - 1, Math.floor((x + w / 2) / size)));
  const cz = Math.max(0, Math.min(Math.ceil(d / size) - 1, Math.floor((z + d / 2) / size)));
  return [cx, cz];
}

// Cuts every mesh directly in `group` that is a plain list of triangles (no index, no children) and reaches over more
// than one square. Each piece keeps the mesh's name, material, shadows, draw order and userData, plus userData.chunk.
// Gives back the number of pieces made (0 when nothing was cut).
export function splitByChunks(THREE, group, w, d, size = CHUNK) {
  if (!group || (w <= size && d <= size)) return 0;
  let made = 0;
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.children.length || !mesh.geometry || mesh.geometry.index) continue;
    const g = mesh.geometry, pos = g.attributes.position;
    if (!pos || pos.count < 3) continue;
    const names = Object.keys(g.attributes);
    if (names.some(n => g.attributes[n].count !== pos.count || g.attributes[n].isInterleavedBufferAttribute)) continue;
    mesh.updateMatrix();
    const m = mesh.matrix, p = new THREE.Vector3();
    const byKey = new Map();
    for (let t = 0; t < pos.count; t += 3) {
      let sx = 0, sz = 0;
      for (let k = 0; k < 3; k++) { p.fromBufferAttribute(pos, t + k).applyMatrix4(m); sx += p.x; sz += p.z; }
      const [cx, cz] = chunkOf(sx / 3, sz / 3, w, d, size), key = cz * 65536 + cx;
      let list = byKey.get(key);
      if (!list) byKey.set(key, list = { cx, cz, tris: [] });
      list.tris.push(t);
    }
    if (byKey.size < 2) continue;
    const at = group.children.indexOf(mesh);
    const pieces = [];
    for (const { cx, cz, tris } of [...byKey.values()].sort((a, b) => a.cz - b.cz || a.cx - b.cx)) {
      const ng = new THREE.BufferGeometry();
      for (const n of names) {
        const src = g.attributes[n], k = src.itemSize, arr = new src.array.constructor(tris.length * 3 * k);
        let o = 0;
        for (const t of tris) for (let v = t * k, e = (t + 3) * k; v < e; v++) arr[o++] = src.array[v];
        ng.setAttribute(n, new THREE.BufferAttribute(arr, k, src.normalized));
      }
      ng.computeBoundingBox(); ng.computeBoundingSphere();
      const piece = new THREE.Mesh(ng, mesh.material);
      piece.name = mesh.name;
      piece.castShadow = mesh.castShadow; piece.receiveShadow = mesh.receiveShadow;
      piece.renderOrder = mesh.renderOrder; piece.visible = mesh.visible;
      piece.position.copy(mesh.position); piece.quaternion.copy(mesh.quaternion); piece.scale.copy(mesh.scale);
      piece.layers.mask = mesh.layers.mask;
      piece.userData = { ...mesh.userData, chunk: [cx, cz] };
      pieces.push(piece);
    }
    group.remove(mesh);
    g.dispose();
    for (let i = 0; i < pieces.length; i++) { group.add(pieces[i]); }
    // keep the place in the group's order: move the pieces where the mesh was
    group.children.splice(group.children.length - pieces.length, pieces.length);
    group.children.splice(at, 0, ...pieces);
    made += pieces.length;
  }
  return made;
}
