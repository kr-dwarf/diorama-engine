// Shared colors and materials. Parts take their materials from here so the diorama keeps one look.
// Materials are shared between parts: never change one in place, clone() it first.
export const COLORS = {
  grass: '#86b86a',
  soil: '#8b6747',
  soilDark: '#6f5238',
  plinth: '#d9cfbf',
  bark: '#7b5233',
  leafA: '#4e8f3a',
  leafB: '#64a548',
  leafC: '#3d7a34',
  broken: '#9a9a9a',
  wall: '#efe6d6',
  wallWarm: '#e8d3b8',
  roofRed: '#b5553c',
  roofBlue: '#4f6f8f',
  roofGreen: '#5f7f4f',
  glass: '#3b4a5c',
  glassLit: '#ffd27a',
  door: '#7a5a3c',
  metal: '#3e4347',
  lampGlow: '#ffe2a3',
  path: '#cbbd9f',
  water: '#5f9fc4',
  sand: '#e3d3a5',
  rock: '#8d8a84',
  snow: '#f4f6f7',
  seabed: '#b9a67c',
  road: '#8f8e8a',
  roadLine: '#f2c94c',
  roadMark: '#f4f2ec',
  signalRed: '#e5483b',
  signalYellow: '#f2b233',
  signalGreen: '#3fbf6a',
  signalOff: '#2b2f33',
};

export function createPalette(THREE) {
  const cache = new Map();
  const shared = new WeakSet(); // materials handed out here (0.30: only these can be painted)
  function mat(name, opts = {}) {
    const key = name + JSON.stringify(opts);
    if (!cache.has(key)) {
      cache.set(key, new THREE.MeshStandardMaterial({
        color: COLORS[name] || name,
        roughness: 0.92,
        metalness: 0,
        flatShading: true,
        ...opts,
      }));
      shared.add(cache.get(key));
    }
    return cache.get(key);
  }
  return { colors: { ...COLORS }, mat, isShared: m => shared.has(m) };
}
