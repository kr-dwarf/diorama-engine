// Camera feel and camera steps (moved out of engine.js in 0.41; unchanged).

export const CAMERA_FEEL = { damping: 0.12, rotate: 0.75, zoom: 1.1, pan: 0.9 };

export function feelControls(controls, light) {
// How the mouse feels (0.29): a little calmer turning, zoom toward the pointer, and dragging with the right
// button slides the view along the ground like a map instead of up and down the screen.
controls.dampingFactor = light ? CAMERA_FEEL.damping * 2 : CAMERA_FEEL.damping;
controls.rotateSpeed = CAMERA_FEEL.rotate;
controls.zoomSpeed = CAMERA_FEEL.zoom;
controls.panSpeed = CAMERA_FEEL.pan;
controls.screenSpacePanning = false;
controls.zoomToCursor = true;
controls.maxPolarAngle = 1.3;
controls.minPolarAngle = 0.2;
}

export function createCameraSteps(THREE, camera, controls, canvas) {
  // Camera steps from buttons and keys (0.26): turn and tilt around the point being looked at, and zoom.
  // A step is spread over a few frames so it reads as a move, not a jump.
  const camSph = new THREE.Spherical(), camOff = new THREE.Vector3();
  const pending = { turn: 0, tilt: 0, zoom: 0 };
  const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));
  function turnCamera(turn, tilt, zoom) {
    camOff.copy(camera.position).sub(controls.target);
    camSph.setFromVector3(camOff);
    camSph.theta += turn;
    camSph.phi = clampTo(camSph.phi + tilt, controls.minPolarAngle, controls.maxPolarAngle);
    camSph.radius = clampTo(camSph.radius * Math.exp(zoom), controls.minDistance, controls.maxDistance);
    camOff.setFromSpherical(camSph);
    camera.position.copy(controls.target).add(camOff);
    camera.lookAt(controls.target);
  }
  // turn and tilt in degrees (turn > 0 goes left around, tilt > 0 looks more from above); zoom in steps (> 0 is closer)
  function nudgeCamera({ turn = 0, tilt = 0, zoom = 0 } = {}, opts = {}) {
    if (!controls.enabled) return false;
    const d = { turn: (Number(turn) || 0) * Math.PI / 180, tilt: -(Number(tilt) || 0) * Math.PI / 180, zoom: -(Number(zoom) || 0) * 0.2 };
    if (opts.now) { turnCamera(d.turn, d.tilt, d.zoom); controls.update(); return true; }
    pending.turn += d.turn; pending.tilt += d.tilt; pending.zoom += d.zoom;
    return true;
  }
  function easeCamera(dt) {
    if (!pending.turn && !pending.tilt && !pending.zoom) return;
    const k = Math.min(1, dt * 12);
    const t = pending.turn * k, p = pending.tilt * k, z = pending.zoom * k;
    turnCamera(t, p, z);
    pending.turn -= t; pending.tilt -= p; pending.zoom -= z;
    for (const key of ['turn', 'tilt', 'zoom']) if (Math.abs(pending[key]) < 1e-4) pending[key] = 0;
  }
  // A touchpad's sideways two-finger swipe turns the view; up and down still zoom, as OrbitControls does (0.26)
  canvas.addEventListener('wheel', ev => {
    if (!controls.enabled || ev.ctrlKey || Math.abs(ev.deltaX) <= Math.abs(ev.deltaY) * 1.5) return;
    turnCamera(-ev.deltaX * 0.004, 0, 0);
  }, { passive: true });
  return {
    turn: turnCamera, nudge: nudgeCamera, ease: easeCamera,
    // a step from a button or key is still being spread over the next frames
    get moving() { return !!(pending.turn || pending.tilt || pending.zoom); },
  };
}
