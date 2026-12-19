// Size chart (0.78): how big things are, in cells, so that parts made by different hands look right side by side.
// One cell is 2.5 metres. A grown person is about 1.7 m, so 0.68 cells. The chart gives a range for each kind of
// thing, and sizeCheck says whether a built part falls inside it. Parts are not changed here: 0.79 brings the ones
// outside the chart in line as new versions (name@2), so saved scenes still open as before.
//
// Big things are shortened, as on a model railway: a part is at most 16 cells and a mover at most 2 × 4 cells, so a
// bus, a ship or an airliner cannot be its true length. Their ranges say how long they should be on the board.

export const CELL_M = 2.5;

// Each kind: what it is, the range of length (along z, for movers) and of height, in cells.
// A range left out is not checked. For buildings the height range comes from the number of floors.
export const CHART = {
  person: { label: 'grown person', h: [0.62, 0.84], note: '1.55 to 2.1 m, a hat included' },
  child: { label: 'child', h: [0.4, 0.56], note: '1 to 1.4 m' },
  car: { label: 'car', len: [1.5, 1.9], h: [0.54, 0.68], note: '3.75 to 4.75 m long, about 1.5 m high' },
  small: { label: 'small vehicle', len: [1, 1.3], h: [0.5, 0.72], note: '2.5 to 3.25 m long' },
  motorcycle: { label: 'motorcycle', len: [0.8, 0.92], h: [0.4, 0.62], note: 'about 2.1 m long' },
  van: { label: 'van', len: [1.8, 2.4], h: [0.84, 1.1], note: '4.5 to 6 m long, 2.1 to 2.75 m high' },
  bus: { label: 'bus', len: [3.2, 4], h: [1.12, 1.3], note: '8 to 10 m long (a 12 m bus shortened), about 3 m high' },
  truck: { label: 'lorry', len: [2.4, 4], h: [1.1, 1.5], note: '6 to 10 m long, 2.75 to 3.75 m high' },
  tank: { label: 'tracked vehicle', len: [2.4, 3], h: [0.88, 1.06], note: '6 to 7.5 m long, about 2.4 m high' },
  train: { label: 'train', h: [1.36, 1.6], note: '3.4 to 4 m high (length is set by its rail footprint)' },
  boat: { label: 'boat or ship', len: [2.4, 4], note: '6 to 10 m on the board (bigger ships shortened)' },
  aircraft: { label: 'aircraft', len: [2.4, 4], note: '6 to 10 m on the board (bigger aircraft shortened)' },
  storey: { label: 'one floor of a building', h: [1.1, 1.3], note: '2.75 to 3.25 m a floor; a roof adds up to 1.4 cells' },
  tree: { label: 'tree', h: [2.8, 6.4], note: '7 to 16 m' },
  streetlamp: { label: 'street lamp', h: [2.4, 3.6], note: '6 to 9 m' },
  highwayLamp: { label: 'highway lamp', h: [3.2, 4.8], note: '8 to 12 m' },
  pole: { label: 'utility pole', h: [3.2, 4.4], note: '8 to 11 m' },
  trafficLight: { label: 'traffic light', h: [1.8, 2.4], note: '4.5 to 6 m' },
  bench: { label: 'bench', h: [0.4, 0.5], note: 'back 1 to 1.25 m high; the seat is at the height where people sit (0.79)' },
  postbox: { label: 'postbox', h: [0.48, 0.6], note: '1.2 to 1.5 m' },
  booth: { label: 'phone booth', h: [0.88, 0.96], note: '2.2 to 2.4 m' },
  vending: { label: 'vending machine', h: [0.7, 0.76], note: '1.75 to 1.9 m' },
  shelter: { label: 'bus shelter', h: [0.96, 1.12], note: '2.4 to 2.8 m' },
  fence: { label: 'fence', h: [0.4, 0.6], note: '1 to 1.5 m' },
  barrier: { label: 'noise barrier', h: [1.2, 2], note: '3 to 5 m' },
  guardrail: { label: 'guardrail', h: [0.28, 0.34], note: '0.7 to 0.85 m' },
};

// A roof, a parapet or a chimney on top of the floors may add up to this much
export const ROOF_ALLOW = 1.4;

const PEOPLE = ['person-basic', 'ao-dai', 'boubou', 'clerk', 'cook', 'deel', 'doctor', 'farmer', 'firefighter', 'ground-crew',
  'hanbok', 'kilt', 'kimono', 'mail-carrier', 'nurse', 'pilot', 'police-officer', 'poncho', 'qipao', 'sari', 'shopkeeper',
  'soldier', 'street-cleaner', 'teacher', 'tour-guide', 'tracht', 'wizard'];
const TREES = ['bamboo', 'birch', 'cherry-tree', 'elder-tree', 'fir-tree', 'ginkgo', 'maple-tree', 'oak-tree', 'palm-tree',
  'persimmon-tree', 'pine-tree', 'tree-basic', 'willow'];

// Which kind each part is, by name. Floors for buildings. Parts not named here (props, landmarks, fantasy beasts,
// carts) are listed with their size but not checked.
export const PART_KIND = {
  ...Object.fromEntries(PEOPLE.map(n => [n, 'person'])),
  child: 'child',
  ...Object.fromEntries(TREES.map(n => [n, 'tree'])),
  'car-basic': 'car', taxi: 'car', 'retro-car': 'car', 'scout-car': 'car',
  'three-wheeler': 'small',
  motorcycle: 'motorcycle',
  ambulance: 'van', 'camper-van': 'van', shuttle: 'van',
  'bus-basic': 'bus', 'retro-bus': 'bus',
  'truck-basic': 'truck', 'container-truck': 'truck', 'tanker-truck': 'truck', 'military-truck': 'truck',
  'fire-engine': 'truck', 'car-carrier': 'truck',
  tank: 'tank',
  train: 'train', 'diesel-train': 'train', 'steam-train': 'train',
  'boat-basic': 'boat', 'car-ferry': 'boat', 'cog-ship': 'boat', 'fishing-boat': 'boat', 'paddle-steamer': 'boat', 'sail-boat': 'boat',
  'air-taxi': 'aircraft', airliner: 'aircraft', biplane: 'aircraft', helicopter: 'aircraft', 'plane-basic': 'aircraft', seaplane: 'aircraft',
  streetlamp: 'streetlamp', 'highway-lamp': 'highwayLamp', 'utility-pole': 'pole', 'traffic-light': 'trafficLight',
  bench: 'bench', postbox: 'postbox', 'phone-booth': 'booth', 'vending-machine': 'vending', 'bus-stop': 'shelter',
  fence: 'fence', 'noise-barrier': 'barrier', guardrail: 'guardrail',
};

// Buildings whose floors are fixed. Parts with a `floors` param use its default instead.
export const FLOORS = {
  'airport-terminal': 1, barracks: 1, bathhouse: 2, 'beach-hut': 1, blacksmith: 1, choga: 1, 'city-hall': 2, clinic: 1,
  'convenience-store': 1, 'corner-store': 1, 'fire-station': 2, 'freight-shed': 1, 'gas-station': 1, 'goods-shed': 1,
  hanok: 1, library: 1, 'mushroom-house': 1, 'police-box': 1, school: 2, 'seafood-restaurant': 1, 'shop-basic': 1,
  'signal-box': 2,
  // 0.85: buildings that were unchecked before
  chapel: 1, 'fish-market': 1, 'old-station': 1, hangar: 1, gatehouse: 1,
};

// Parts left out of the size chart on purpose (0.85), and why: landmarks and fantasy are made like souvenir models at
// their own scale; carts, props and structures (platforms, towers, piers, gardens) have no row a size could be held
// to. The size check skips them without a warning. A new part can say the same with sizeAs: 'free'.
const FREE_OF = {
  landmark: ['arena-ruin', 'broadcast-tower', 'clock-tower', 'jangseung', 'lattice-tower', 'leaning-tower', 'lighthouse', 'palace-gate',
    'pyramid', 'sail-hall', 'sculpture', 'stone-circle', 'stone-pagoda', 'torch-statue', 'water-tower', 'windmill', 'wind-turbine',
    'castle-tower', 'control-tower', 'jeongja', 'sotdae'],
  fantasy: ['crystal-cluster', 'dragon', 'fairy-ring', 'floating-isle', 'griffin', 'potion-stall', 'rune-stone', 'stone-portal', 'wizard-tower'],
  cart: ['baggage-tug', 'delivery-bike', 'hay-cart', 'horse-cart', 'ox-cart', 'platform-cart', 'robot-sweeper', 'cargo-pod', 'pojangmacha'],
  prop: ['beach-parasol', 'beehives', 'bike-rack', 'bottle-crates', 'bread-oven', 'briquette-stack', 'buffer-stop', 'charger', 'container-stack',
    'gear-pile', 'gull-post', 'highway-sign', 'jangdokdae', 'market-stall', 'net-rack', 'notice-board', 'oil-lamp', 'parcel-locker', 'planter',
    'recycling-bins', 'sandbags', 'scooter-dock', 'semaphore', 'smart-kiosk', 'straw-stack', 'supply-crates', 'tetrapods', 'traffic-cones',
    'well', 'windsock', 'field-tent', 'fountain', 'treadle-mill'],
  structure: ['boarding-stairs', 'coal-stage', 'drone-pad', 'fishing-pier', 'guard-post', 'halt-platform', 'lifeguard-tower', 'obstacle-course',
    'outdoor-gym', 'playground', 'pocket-park', 'rail-station', 'vegetable-garden', 'vertical-farm', 'watchtower', 'watermill'],
};
export const FREE = Object.fromEntries(Object.entries(FREE_OF).flatMap(([why, names]) => names.map(n => [n, why])));

const nameOf = ref => String(ref).split('@')[0];
const round = v => Math.round(v * 100) / 100;

// What a part may say it is with meta.sizeAs (0.84), so a new part gets the size check without being named here.
// 'building' is one floor or more: meta.floors, or the default of a `floors` param, says how many (1 if neither).
// 'free' (0.85): a thing the chart has no row for, left out of the size check on purpose
export const SIZE_AS = [...Object.keys(CHART).filter(k => k !== 'storey'), 'building', 'free'];

// The kind of a part and, for a building, its floors (from FLOORS or the default of a `floors` param)
export function partKind(meta) {
  const name = meta.name;
  const paramFloors = meta.params && meta.params.floors && Number.isFinite(meta.params.floors.default) ? meta.params.floors.default : null;
  if (typeof meta.sizeAs === 'string' && SIZE_AS.includes(meta.sizeAs)) {
    if (meta.sizeAs === 'free') return { kind: null, free: 'free' };
    if (meta.sizeAs !== 'building') return { kind: meta.sizeAs };
    return { kind: 'storey', floors: paramFloors || (Number.isInteger(meta.floors) ? meta.floors : 1) };
  }
  if (PART_KIND[name]) return { kind: PART_KIND[name] };
  const floors = paramFloors || FLOORS[name];
  if (floors) return { kind: 'storey', floors };
  return FREE[name] ? { kind: null, free: FREE[name] } : { kind: null };
}

// The ranges a part should fall in: { len, h } in cells, either may be missing
export function wanted(kind, floors) {
  const c = CHART[kind];
  if (!c) return {};
  if (kind === 'storey') return { h: [round(floors * c.h[0]), round(floors * c.h[1] + ROOF_ALLOW)] };
  return { len: c.len, h: c.h };
}

// size: { len, h } measured in cells. Answers { kind, floors, want, ok, off: ['len', 'h'] and how }
export function sizeCheck(meta, size) {
  const { kind, floors } = partKind(meta);
  if (!kind) return { kind: null, ok: null, off: [] };
  const want = wanted(kind, floors);
  const off = [];
  for (const k of ['len', 'h']) {
    const r = want[k];
    if (!r) continue;
    if (size[k] < r[0] - 0.005) off.push({ what: k, by: 'short', got: size[k], want: r });
    else if (size[k] > r[1] + 0.005) off.push({ what: k, by: 'long', got: size[k], want: r });
  }
  return { kind, floors, want, ok: off.length === 0, off };
}

export const metres = cells => round(cells * CELL_M);
export { nameOf };
