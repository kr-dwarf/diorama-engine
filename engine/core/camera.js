// Camera feel and camera steps (moved out of engine.js in 0.41).

// 0.92: turning a little slower (0.75 -> 0.6) and a view that stops soon after the mouse lets go (damping 0.12 ->
// 0.25, so what is left of a drag fades in under half the frames; the whole turn of a drag stays the same). soft is how near a zoom limit, in log steps of the
// distance, the wheel starts to slow down; turn is how much a touchpad's sideways swipe turns per pixel.
export const CAMERA_FEEL = { damping: 0.25, rotate: 0.6, zoom: 1.1, pan: 0.9, soft: 0.6, turn: 0.0032 };

// The wheel's zoom for one event, as a step of the log distance (> 0 is farther). It is the same amount OrbitControls
// zooms by (0.95 to the power of zoomSpeed x |deltaY| / 100), so a wheel notch goes as far as before, only smoothly.
export function wheelZoomStep(ev, zoomSpeed = CAMERA_FEEL.zoom) {
  let dy = Number(ev.deltaY) || 0;
  if (ev.deltaMode === 1) dy *= 16; else if (ev.deltaMode === 2) dy *= 100;
  return Math.sign(dy) * zoomSpeed * Math.abs(dy) * 0.01 * -Math.log(0.95);
}

// How much of a zoom step is left near a limit (0.92): all of it while the distance is more than CAMERA_FEEL.soft log
// steps from the limit, then less and less, so the view slows down and comes to rest instead of stopping dead.
export function zoomRoom(radius, zoom, min, max, soft = CAMERA_FEEL.soft) {
  if (!zoom) return 0;
  const room = zoom < 0 ? Math.log(radius / min) : Math.log(max / radius);
  return Math.max(0, Math.min(1, room / soft));
}

export function feelControls(controls, light) {
// How the mouse feels (0.29): a little calmer turning, and dragging with the right button slides the view along the
// ground like a map instead of up and down the screen. Zoom toward the pointer stays on for what OrbitControls zooms
// itself (0.92): Ctrl+wheel (also a touchpad pinch), the middle button and two fingers on a touch screen. The plain
// wheel goes straight to the middle of the view (createCameraSteps).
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
    // 0.92: near the nearest and farthest distance the zoom slows down instead of stopping dead
    const z = zoom * zoomRoom(camSph.radius, zoom, controls.minDistance, controls.maxDistance);
    camSph.radius = clampTo(camSph.radius * Math.exp(z), controls.minDistance, controls.maxDistance);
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
  // The wheel (0.92). OrbitControls zoomed toward the pointer: it moved the camera along the pointer's ray and then
  // looked for a new point to turn around, and when the view was low it turned the camera back to the old point
  // instead, so a zoom bent into an arc. Now the plain wheel zooms straight in and out along the line to the point in
  // the middle of the view, eased over a few frames like the zoom buttons. Ctrl+wheel (and a touchpad pinch, which the
  // browser sends as Ctrl+wheel) is left to OrbitControls and still zooms toward the pointer. A touchpad's sideways
  // two-finger swipe turns the view (0.26). This listens before OrbitControls (capture), and stops it for the plain
  // wheel so the two never zoom the same turn of the wheel.
  canvas.addEventListener('wheel', ev => {
    if (!controls.enabled || controls.enableZoom === false || ev.ctrlKey) return;
    if (controls.state !== undefined && controls.state !== -1) return;
    ev.preventDefault();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    controls.dispatchEvent({ type: 'start' });
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY) * 1.5) turnCamera(-ev.deltaX * CAMERA_FEEL.turn, 0, 0);
    else pending.zoom += wheelZoomStep(ev, controls.zoomSpeed);
    controls.dispatchEvent({ type: 'end' });
  }, { passive: false, capture: true });
  return {
    turn: turnCamera, nudge: nudgeCamera, ease: easeCamera,
    // a step from a button or key is still being spread over the next frames
    get moving() { return !!(pending.turn || pending.tilt || pending.zoom); },
  };
}
