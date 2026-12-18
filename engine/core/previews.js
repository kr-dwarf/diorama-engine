// Edit previews (moved out of engine.js in 0.41; unchanged): in red what a tap would erase, and the road or rails
// from the first point to the current one, half transparent (green when it can be laid, red when not).
// The engine's state is read through deps when a preview is drawn.
import { normalizeRoads, normalizeRails, roadAxis } from './scene.js';
import { roadCells } from '../roads/roads.js';
import { roadWaterRuns } from '../roads/spans.js';
import { railCellsOf, railOverRoad } from '../rails/rails.js';

export function createEditPreviews(THREE, world, deps) {
  const { instances, movers, pick, pickPart, pickMover, cutPlan, railCutPlan, doublePlan, railFitsWater, roadsWithAxis } = deps;
  let ground = null, occupancy = null;
  const look = () => { ground = deps.ground(); occupancy = deps.occupancy(); };
  // Erase preview (mouse): shows in red what a tap would erase
  const eraseMat = new THREE.MeshBasicMaterial({ color: 0xe03131, transparent: true, opacity: 0.4, depthWrite: false });
  const erasePool = [];
  function eraseRect(k, x0, z0, x1, z1, y, rotY = 0, cx, cz) {
    while (erasePool.length <= k) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), eraseMat);
      m.renderOrder = 3; m.visible = false; world.add(m); erasePool.push(m);
    }
    const m = erasePool[k];
    m.scale.set(x1 - x0, 1, z1 - z0);
    m.rotation.y = rotY;
    m.position.copy(ground.gridToWorld(cx !== undefined ? cx : (x0 + x1) / 2, cz !== undefined ? cz : (z0 + z1) / 2)).setY(y);
    m.visible = true;
  }
  function hideErase() { erasePool.forEach(m => { m.visible = false; }); }
  function showErasePreview(clientX, clientY, roadMode = 'cell') {
    look();
    hideErase();
    if (!ground) return null;
    const id = pickPart(clientX, clientY);
    if (id && instances.has(id)) {
      const inst = instances.get(id);
      const [ax, az] = inst.entry.at;
      eraseRect(0, ax, az, ax + inst.fw, az + inst.fd, ground.topHeight(inst.entry.at, inst.fw, inst.fd) + 0.06);
      return 'part';
    }
    const mid = pickMover(clientX, clientY);
    if (mid) {
      const mv = movers.get(mid);
      const [w, l0] = mv.mod.meta.footprint;
      const l = mv.travel === 'rail' ? mv.m.len : l0;
      eraseRect(0, 0, 0, w + 0.2, l + 0.2, ground.heightAt(mv.vis.x, mv.vis.z) + 0.06, mv.vis.h, mv.vis.x, mv.vis.z);
      return 'mover';
    }
    const g = pick(clientX, clientY);
    const rp = cutPlan(g, roadMode), plan = rp || railCutPlan(g, roadMode);
    if (plan) {
      plan.removed.forEach(([x0, z0, x1, z1], k) => eraseRect(k, x0, z0, x1, z1, ground.topHeight([Math.floor(x0), Math.floor(z0)], Math.ceil(x1 - x0), Math.ceil(z1 - z0)) + 0.06));
      return rp ? 'road' : 'rail';
    }
    return null;
  }
  // Road preview: the road from the first point to the current one, half transparent
  const roadPreviewMat = new THREE.MeshBasicMaterial({ color: 0x2f9e44, transparent: true, opacity: 0.35, depthWrite: false });
  const roadPreview = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), roadPreviewMat);
  roadPreview.visible = false;
  roadPreview.renderOrder = 2;
  world.add(roadPreview);
  // width 'rail' (0.31) shows rails instead: one cell wide, red over water, parts or along a road
  function showRoadPreview(a, g, width = 2) {
    look();
    if (!a || !g) { roadPreview.visible = false; return; }
    if (width === 'rail2') {
      // Double track: the box covers both rails; red when it cannot be laid
      const p = doublePlan(a, g);
      const [r] = normalizeRails([{ from: [a.gx, a.gz], to: [g.gx, g.gz] }], ground.width, ground.depth);
      if (!r) { roadPreview.visible = false; return; }
      const cells = (p.ok ? [p.plan.main, p.plan.second] : [r]).flatMap(q => railCellsOf(q, ground.width, ground.depth));
      const xs = cells.map(c => c[0]), zs = cells.map(c => c[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, z0 = Math.min(...zs), z1 = Math.max(...zs) + 1;
      roadPreview.scale.set(x1 - x0, 1, z1 - z0);
      roadPreview.position.copy(ground.gridToWorld((x0 + x1) / 2, (z0 + z1) / 2)).setY(ground.topHeight([x0, z0], x1 - x0, z1 - z0) + 0.05);
      roadPreviewMat.color.set(p.ok ? 0x2f9e44 : 0xe03131);
      roadPreview.visible = true;
      return;
    }
    const isRail = width === 'rail';
    const [r] = isRail ? normalizeRails([{ from: [a.gx, a.gz], to: [g.gx, g.gz] }], ground.width, ground.depth) : normalizeRoads([{ from: [a.gx, a.gz], to: [g.gx, g.gz], width }], ground.width, ground.depth);
    if (!r) { roadPreview.visible = false; return; }
    const cells = isRail ? railCellsOf(r, ground.width, ground.depth) : roadCells({ ...r, axis: roadAxis(r) }, ground.width, ground.depth);
    const xs = cells.map(c => c[0]), zs = cells.map(c => c[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, z0 = Math.min(...zs), z1 = Math.max(...zs) + 1;
    const blocked = cells.some(([x, z]) => occupancy[z * ground.width + x]) || (isRail && !railFitsWater(r)) || (isRail && railOverRoad(r, roadsWithAxis(), ground.width, ground.depth)) || (!isRail && !roadWaterRuns({ ...r, axis: roadAxis(r) }, ground.width, ground.depth, ground.isWater));
    roadPreview.scale.set(x1 - x0, 1, z1 - z0);
    roadPreview.position.copy(ground.gridToWorld((x0 + x1) / 2, (z0 + z1) / 2)).setY(ground.topHeight([x0, z0], x1 - x0, z1 - z0) + 0.05);
    roadPreviewMat.color.set(blocked ? 0xe03131 : 0x2f9e44);
    roadPreview.visible = true;
  }
  return { showErasePreview, hideErase, showRoadPreview, hideRoadPreview() { roadPreview.visible = false; } };
}
