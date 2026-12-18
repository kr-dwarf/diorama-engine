// Things people hold that their own part does not draw (0.27): a catch of fish or a bunch of flowers in the right
// hand, and an open umbrella in rain and snow. Person parts are frozen, so the engine adds these itself, on top of
// any person part. A part that names its arms in obj.userData.arms gets them in the hand; any other part gets them
// beside its body. Each person makes its own few meshes the first time it needs them.
import * as THREE from 'three';
import { hashString } from '../core/rng.js';

const mats = {};
function mat(c, both = false) {
  const key = both ? c + '|both' : c;
  if (!mats[key]) mats[key] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, side: both ? THREE.DoubleSide : THREE.FrontSide });
  return mats[key];
}
function mesh(geo, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
const UMBRELLA_COLORS = ['#c0392b', '#2f6f9f', '#2d7d46', '#d4a017', '#5b4a8a', '#3b3b3b'];

function makeFish() {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(0.035, 0.12, 0.025), '#8fa3ad', 0, -0.06, 0);
  const tail = mesh(new THREE.ConeGeometry(0.03, 0.04, 3), '#7d8f99', 0, -0.135, 0);
  tail.rotation.x = Math.PI;
  const string = mesh(new THREE.BoxGeometry(0.006, 0.03, 0.006), '#d8d2c2', 0, 0.01, 0);
  g.add(body, tail, string);
  return g;
}
function makeFlowers() {
  const g = new THREE.Group();
  const stems = mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.14, 5), '#4f7d3a', 0, 0.02, 0.03);
  g.add(stems);
  const heads = [['#e8657b', -0.02, 0.1, 0.02], ['#f2c14e', 0.022, 0.105, 0.03], ['#f4f2ec', 0, 0.118, 0.045], ['#b86bd1', 0.004, 0.098, 0.012]];
  for (const [c, x, y, z] of heads) g.add(mesh(new THREE.IcosahedronGeometry(0.022, 0), c, x, y, z));
  return g;
}
function makeUmbrella(color, s) {
  const g = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 4), '#3b3b3b', 0, 0.25, 0);
  const canopy = mesh(new THREE.ConeGeometry(0.26, 0.1, 8, 1, true), color, 0, 0.5, 0);
  canopy.material = mat(color, true);
  g.add(pole, canopy);
  g.scale.setScalar(s);
  return g;
}

// Called after the part's own pose. p: { action, phase, carry, umbrella, wave, talking }
// Waving and talking (0.71): a wave raises the free arm high; whoever is speaking moves a hand as they talk.
export function poseHeld(mv, p) {
  const obj = mv.obj;
  if (!obj) return;
  let h = mv.held;
  const carry = p.carry === 'fish' || p.carry === 'flowers' ? p.carry : null;
  if (!h && !carry && !p.umbrella && !p.wave && !p.talking) return;
  if (!h || h.owner !== obj) {
    // New person, or the part was rebuilt (its meshes went with the old body)
    const s = (Number.isFinite(mv.mod.meta.maxHeight) ? mv.mod.meta.maxHeight : 0.8) / 0.8;
    const arms = obj.userData && Array.isArray(obj.userData.arms) ? obj.userData.arms : null;
    const hand = arms && arms[1] && arms[1].isObject3D ? arms[1] : null;
    h = mv.held = { owner: obj, s, arms: hand ? arms : null, hand, things: {} };
  }
  const thing = name => {
    if (h.things[name]) return h.things[name];
    let o;
    if (name === 'umbrella') {
      o = makeUmbrella(UMBRELLA_COLORS[hashString(`umbrella|${mv.m && mv.m.id}`) % UMBRELLA_COLORS.length], h.s);
      o.position.set(0.04 * h.s, 0.42 * h.s, 0.07 * h.s);
      obj.add(o);
    } else {
      o = name === 'fish' ? makeFish() : makeFlowers();
      o.scale.setScalar(h.s);
      if (h.hand) { o.position.set(0, -0.2 * h.s, 0.01); h.hand.add(o); }
      else { o.position.set(0.14 * h.s, 0.3 * h.s, 0); obj.add(o); }
    }
    h.things[name] = o;
    return o;
  };
  for (const name of ['fish', 'flowers']) {
    if (name === carry) thing(name).visible = true;
    else if (h.things[name]) h.things[name].visible = false;
  }
  if (p.umbrella) thing('umbrella').visible = true;
  else if (h.things.umbrella) h.things.umbrella.visible = false;
  if (!h.arms) return;
  // Hold the arm steady with something in it, and raise the other one to the umbrella
  const action = p.action;
  const sit = action === 'sit';
  const swing = action === 'walk' && Number.isFinite(p.phase) ? Math.sin(p.phase) * 0.5 : 0;
  if (carry && action !== 'post' && action !== 'fish') h.arms[1].rotation.x = sit ? -0.35 : swing * 0.3;
  if (p.umbrella && h.arms[0] && h.arms[0].isObject3D) h.arms[0].rotation.x = -0.6;
  // The free arm: the left one unless it holds the umbrella, then the right one unless it carries something
  const free = !p.umbrella ? h.arms[0] : !carry ? h.arms[1] : null;
  if (!free || !free.isObject3D) return;
  if (p.wave) free.rotation.x = -2.5 + 0.25 * Math.sin((p.phase || 0) * 3);
  else if (p.talking) free.rotation.x = -0.55 + Math.max(0, Math.sin(p.phase || 0)) * -0.45;
}
