// Small pictures of parts for the picker (0.16).
// Each part is built alone (engine.buildAlone), lit at noon and drawn once into a small canvas of its own.
// Pictures are made one at a time and kept for the page's life. Without WebGL there are no pictures,
// and the picker shows a plain tile with the part's first letter instead.
import * as THREE from 'three';

const PX = 160; // drawn at this size, shown at about half for sharp screens

export function createThumbs(engine) {
  const done = new Map();   // ref -> { url, footprint } (url may be null)
  const waiting = new Map(); // ref -> Promise
  let renderer = null, broken = false, gate;
  // Nothing is drawn until open(): the scene loads first, pictures come when the picker is first shown
  let chain = new Promise(res => { gate = res; });

  function setup() {
    if (renderer || broken) return renderer;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = PX;
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1);
      renderer.setSize(PX, PX, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.setClearColor(0x000000, 0);
    } catch { broken = true; renderer = null; }
    return renderer;
  }

  function draw(obj) {
    const r = setup();
    if (!r) return null;
    const stage = new THREE.Scene();
    stage.add(new THREE.HemisphereLight(0xffffff, 0x8d9282, 1.5));
    const sun = new THREE.DirectionalLight(0xfff6e8, 1.8);
    sun.position.set(4, 7, 5);
    stage.add(sun);
    stage.add(obj);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) { stage.remove(obj); obj.traverse(o => { if (o.geometry) o.geometry.dispose(); }); return null; }
    const mid = box.getCenter(new THREE.Vector3());
    const radius = Math.max(0.35, box.getSize(new THREE.Vector3()).length() / 2);
    const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 200);
    const dir = new THREE.Vector3(1.1, 0.9, 1.4).normalize();
    cam.position.copy(mid).addScaledVector(dir, radius / Math.sin(THREE.MathUtils.degToRad(14)));
    cam.lookAt(mid);
    r.render(stage, cam);
    stage.remove(obj);
    let url = null;
    try { url = r.domElement.toDataURL('image/png'); } catch { url = null; }
    // The picture is kept, the shapes are not (0.51): without this each part's shapes stay on the graphics card.
    // Materials are shared with the scene, so only shapes are let go
    obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    return url;
  }

  // { url, footprint } for one part. url is null where no picture could be made.
  function get(ref) {
    if (done.has(ref)) return Promise.resolve(done.get(ref));
    if (waiting.has(ref)) return waiting.get(ref);
    const job = chain.then(async () => {
      let out = { url: null, footprint: null };
      try {
        const a = await engine.buildAlone(ref);
        if (a) out = { url: draw(a.obj), footprint: a.meta.footprint || null };
      } catch { /* keep the plain tile */ }
      done.set(ref, out);
      waiting.delete(ref);
      return out;
    });
    chain = job.catch(() => {});
    waiting.set(ref, job);
    return job;
  }
  // Forget a part's picture (a part made in the page was changed or deleted)
  function forget(ref) { done.delete(ref); }

  return { get, forget, open: () => gate(), peek: ref => done.get(ref) || null };
}
