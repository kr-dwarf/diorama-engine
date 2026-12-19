// People: walkers who live in houses and go out by the clock and the weather. Pure logic, no THREE.
// Each person has a home (the nearest house when placed), a day window (when they get up and when they come home)
// and their own random stream. In the window they pick somewhere to go: a shop, a bench, a post box, a bus stop.
// They walk the grid around parts and water, keep off roads except to cross (crosswalks are cheaper), and wait at
// the curb while a vehicle is close. Vehicles stop for a person on the road. Buses stop where people wait,
// take them on board and let them off at another stop. People carry a letter to the post box and come home from
// the shop with a bag. Rain, snow and fog keep more of them at home; nobody sits on a bench in the rain.
// Children (a part with meta.age 'child', 0.25) walk to the nearest school in the morning, stay inside until
// school is out in the afternoon and then go about like others; they post no letters and take no bus.
// Fishing (0.26): on a dry day people walk out onto a pier (a part that does 'fish') and sit fishing for a while.
// Work (0.53): a person with a job (meta.job) goes to work in their working hours: a police officer to a police box,
// a firefighter to the fire station, a doctor or nurse to a clinic, a cook to a restaurant, a shopkeeper to a shop, a
// teacher to the school. Some work on rounds instead: a mail carrier goes from post box to post box, a street cleaner
// sweeps by benches, stops and lamps, and a farmer works the garden, the stacks and the hives. A part says which jobs
// it takes with meta.jobs; the engine knows the parts made before 0.53 (WORK_AT). Work is a place like any other, so
// people without a job choose exactly as before. Pilots (0.57) work in the terminal; ground crew in the hangar, one of them
// out in front with the wands, and in the control tower. Soldiers (0.58) drill in front of the barracks, stand guard at
// the guard post, train on the obstacle course and keep watch in the watchtower.
// Sightseeing (0.60): a landmark does 'visit'. On dry days between 9:00 and 18:00 people out and about now and then walk
// to one and stand in front of it, looking up at it, for a while. Tour guides (job 'guide') work out at its front
// corner, facing the visitors. Scenes with no landmark choose exactly as before.
// Daily life (0.70): the clock counts days, and days 5 and 6 of each week are the weekend. On weekdays a worker
// steps out once for lunch, between 11:45 and 14:00, to a shop or, when it is dry, a bench, and goes back to work;
// on the way home from work they are more likely to stop at a shop first. At the weekend children have no school,
// clerks, teachers and mail carriers have the day off, people who are not working sleep in by one to two hours and
// stay out half an hour later, and they choose benches, landmarks, fishing and places a little farther away more
// often, and the bus less. People who work at the weekend keep their weekday hours. All of it comes from a hash of
// each person's id, so their own random stream draws what it drew before.
// People together (0.71): people know each other. Those who share a home are family, those who work at the same
// place are workmates, and about one pair in five are friends (from a hash of the two ids). When two who know each
// other pass on foot they wave, and when neither is in a hurry and it is dry they often stop, face each other and
// talk for a little while before walking on. Family members at home now and then go out together: the second one
// comes along to the same place at the pace of the slower, walking beside the first, and if they are still there
// together when one heads home, both go home together. Strangers pass as before. All of it comes from hashes of the
// ids, never from a person's own stream, so the rest of their day draws what it drew before.
// People and places (0.72): when the nearest shop is full, people often wait in a line outside its door instead of
// walking on to another one; they move up as people come out and go in when it is their turn, and give up and go
// elsewhere if it takes too long. Nobody walks in past a line. At a market stall people stand at the counter in the
// open and are served one at a time, first come first served, while the stall keeper is there (the two take turns
// talking); with no keeper at the stall they wait a while and then go. People choose a bench where someone they
// know sits, and keep away from one where a stranger sits if another is free nearby. Two who know each other side
// by side on a bench or in a line turn toward each other and chat. The line and the bench choice come from hashes
// of the ids, never from a person's own stream.
// All of it runs in fixed steps from the scene seed, so a replay gives the same people doing the same things.
//
// Walking routes (0.73): the walk grid knows what each cell is (WALK_KIND): open ground, pavement beside a road
// (cheaper than ground), a crosswalk, the road away from a crosswalk and the box in the middle of a crossing (both
// dear), the track, a level crossing, a bridge's footway, a station platform and a gate. So people keep to the
// pavements and cross at crosswalks. At a crosswalk with lights they wait until the light for the road they cross is
// red (looking one step on, for a corner), and at a level crossing they wait while it is closed. Over a road bridge
// they walk on the footway along its side wall, and they walk across open station platforms. Once on the road they
// keep going in front of a vehicle that is holding for them, and only stop for one passing across their way.
//
// Riding (0.74): someone going far (RIDE_FAR cells or more) takes a bus, a train or a boat when that saves most
// of the walk: they walk to the nearest stop, station platform or pier, wait there, get on, get off at the one
// nearest where they are going (or, after a long ride, at one nearer to it than where they got on) and walk the
// rest of the way. Buses stop where people wait (as before), trains at every station, and a ferry or steamer calls
// at a pier where someone waits or a rider wants to get off. At an airport people now and then fly away from the
// terminal: they wait outside it, board a plane waiting on the runway, are away while it flies, and come back with
// it at a later landing. Where trains or ferries run, people also take one now and then for a trip and come back.
// Children do not ride, and nor does anyone walking out with family (0.71). Whether a far trip goes by a ride comes
// from distances only, never from a person's own stream.
//
// Festivals, friends and birthdays (0.87): a bandstand does 'festival'. On weekend evenings from 17:00 to 21:30, when
// it is dry (or whenever the engine opens one with startFestival), people out and about often walk over and stand in a
// ring around it, facing it, cheering now and then, until it ends or rain starts. Strangers who pass each other on foot
// again and again (FRIEND_AT times) become friends, and talk the first time. On a free evening from 17:30 to 21:00 a
// person now and then goes to see a friend at home (one visit a day), and on a person's birthday (one day in each
// YEAR_DAYS, from a hash of the id) they stay home in the evening and friends who are free come over. Every choice
// comes from hashes of the ids, never from a person's own stream; friends made while the scene runs are not saved.
import { lanePoint } from '../roads/roads.js';
import { hashString } from '../core/rng.js';
import { routeTo } from './events.js';

export const PEOPLE_LIMIT = 60;
export const BUS_SEATS = 12;
// Parts made before 'does' existed: what people can do at them
export const DEFAULT_DOES = { 'house-basic': ['home'], bench: ['sit'], 'bus-stop': ['wait'], postbox: ['post'], bandstand: ['festival'] };
// Parts made before 0.53 where people work, and the jobs they take
export const WORK_AT = {
  'fire-station': ['firefighter'], school: ['teacher'],
  'shop-basic': ['shopkeeper'], 'corner-store': ['shopkeeper'], 'convenience-store': ['shopkeeper'], 'market-stall': ['shopkeeper'], 'fish-market': ['shopkeeper'],
  'seafood-restaurant': ['cook'], pojangmacha: ['cook'], 'bread-oven': ['cook'],
  postbox: ['mail'], 'post-office': ['mail'], bench: ['cleaner'], 'bus-stop': ['cleaner'], streetlamp: ['cleaner'], 'recycling-bins': ['cleaner'],
  'vegetable-garden': ['farmer'], 'straw-stack': ['farmer'], beehives: ['farmer'], well: ['farmer'],
};
// Jobs done on rounds, from place to place, rather than at one workplace
export const ROUND_JOBS = ['mail', 'cleaner', 'farmer'];
// Postboxes on a mail carrier's round between visits to the post office (0.88)
export const MAIL_ROUND = 4;
export const jobsOf = meta => (meta && Array.isArray(meta.jobs) ? meta.jobs : (meta && WORK_AT[meta.name]) || []);
export const doesOf = meta => {
  const base = meta && Array.isArray(meta.does) ? meta.does : (meta && DEFAULT_DOES[meta.name]) || [];
  return jobsOf(meta).length && !base.includes('work') ? [...base, 'work'] : base;
};
// Where a person goes (0.88): home, work (not for those on rounds), school, the shop they go to most
export function routesOf(p, places) {
  const has = id => id && places.has(id) ? id : null;
  let shop = null, most = 0;
  for (const [id, n] of Object.entries(p.shopVisits || {})) if (places.has(id) && (n > most || (n === most && shop && id < shop))) { most = n; shop = id; }
  return { home: has(p.home), work: p.job && !onRounds(p) ? has(p.lastWork) : null, school: p.child ? has(p.schoolAt) : null, shop };
}
// Knights' rounds (0.88): the fantasy buildings a knight walks between, standing a while in front of each
export const PATROL_AT = new Set(['castle-tower', 'gatehouse', 'wall-gate', 'wizard-tower', 'stone-portal', 'crooked-cottage', 'wishing-well', 'tree-house']);
export const isBus = meta => !!meta && meta.kind === 'mover' && (meta.travel || 'road') === 'road' && /^bus(-|$)/.test(meta.name);

// Where people stand or sit at a part, in the part's own frame (front = +z, cells centered on 0).
// face: which way they look, added to the part's front direction. inside: they go in and are not seen.
const SPOTS = {
  bench: { sit: [{ x: -0.2, z: 0.03, lift: 0.04, pose: 'sit', face: 0 }, { x: 0.2, z: 0.03, lift: 0.04, pose: 'sit', face: 0 }] },
  'bus-stop': {
    wait: [
      { x: -0.28, z: -0.1, lift: 0.04, pose: 'sit', face: 0 }, { x: 0.28, z: -0.1, lift: 0.04, pose: 'sit', face: 0 },
      { x: -0.72, z: 0.32, pose: 'wait', face: 0 }, { x: 0.05, z: 0.34, pose: 'wait', face: 0 }, { x: 0.72, z: 0.3, pose: 'wait', face: 0 },
    ],
  },
  postbox: { post: [{ x: 0, z: 0.42, pose: 'post', face: Math.PI }] },
  'shop-basic': { shop: [{ x: 0.5, z: 0.9, pose: 'stand', face: Math.PI, inside: true, room: 3 }] },
  'house-basic': { home: [{ x: -0.4, z: 0.9, pose: 'stand', face: Math.PI, inside: true, room: 99 }] },
  school: { school: [{ x: 0, z: 0.9, pose: 'stand', face: Math.PI, inside: true, room: 99 }] },
  // reach: the access cell, in the part's frame (here the land cell behind the pier), so they walk out along it
  // Back-to-back benches on the platform (0.31), each person facing the track on their side
  'rail-station': {
    sit: [-1.55, -0.25].flatMap(z => [{ x: 0.2, z, lift: 0.16, pose: 'sit', face: Math.PI / 2 }, { x: -0.2, z, lift: 0.16, pose: 'sit', face: -Math.PI / 2 }]),
  },
  // Work spots (0.53): outside ones are seen, people at work there use their tools; inside ones are not seen
  'police-box': { work: [{ x: 0.3, z: 0.62, pose: 'work', face: 0 }, { x: 0, z: 0.4, pose: 'stand', face: Math.PI, inside: true }] },
  clinic: { work: [{ x: 0, z: 0.9, pose: 'stand', face: Math.PI, inside: true }] },
  // Firefighters work on the apron: one beside the parked engine, one in front of the right door
  // 0.85: the station with rooms is deeper, so its crew works on the apron in front of the bays
  'fire-station@2': { work: [{ x: -0.42, z: 0.86, pose: 'work', face: -Math.PI / 2 }, { x: 0.3, z: 0.86, pose: 'work', face: 0 }, { x: 0.65, z: 0.9, pose: 'stand', face: Math.PI, inside: true }] },
  'fire-station': { work: [{ x: -0.24, z: 0.55, pose: 'work', face: -Math.PI / 2 }, { x: 0.32, z: 0.55, pose: 'work', face: 0 }, { x: 0.09, z: 0.15, pose: 'stand', face: Math.PI, inside: true }] },
  // Customers stand in the open at the stall's counter (0.72), facing the keeper behind it
  'market-stall': { work: [{ x: 0, z: -0.25, pose: 'stand', face: 0 }], shop: [{ x: -0.35, z: 0.56, pose: 'stand', face: Math.PI }, { x: 0.35, z: 0.56, pose: 'stand', face: Math.PI }] },
  // Ground crew (0.57): one out in front of the hangar guiding planes in with the wands, the others inside
  hangar: { work: [{ x: 0.9, z: 1.62, pose: 'work', face: 0 }, { x: 0, z: 1.2, pose: 'stand', face: Math.PI, inside: true }] },
  // Soldiers (0.58): drill on the square in front of the barracks, stand guard by the guard post, train on the course
  barracks: { work: [{ x: -0.55, z: 0.55, pose: 'work', face: 0 }, { x: 0.55, z: 0.55, pose: 'work', face: 0 }, { x: 0, z: 0.6, pose: 'stand', face: Math.PI, inside: true }] },
  'guard-post': { work: [{ x: 0.3, z: 0.62, pose: 'work', face: 0 }] },
  'obstacle-course': { work: [{ x: -1.1, z: 0.32, pose: 'work', face: Math.PI / 2 }, { x: 0.55, z: 0.32, pose: 'work', face: Math.PI / 2 }] },
  // Wizards (0.61): one at work in front of the tower door, the others inside; the potion seller behind the counter
  'wizard-tower': { work: [{ x: 0.55, z: 1.25, pose: 'work', face: 0 }, { x: 0, z: 0.9, pose: 'stand', face: Math.PI, inside: true }] },
  'potion-stall': { work: [{ x: 0, z: -0.15, pose: 'stand', face: 0 }] },
  'fishing-pier': { fish: [{ x: -0.19, z: 0.66, lift: 0.1, pose: 'sit', face: 0, reach: [0, -1.5] }, { x: 0.19, z: 0.66, lift: 0.1, pose: 'sit', face: 0, reach: [0, -1.5] }] },
};
const GENERIC = { pose: 'stand', face: Math.PI };
// Spots at a landmark (0.60), in its own frame: up to three visitors in a row in the cells just in front, looking at it,
// and a guide at the front right corner, just outside, facing out toward them. check: the spot's own cell must be free.
function landmarkDefs(it, act) {
  const q = ((Math.round((it.rotate || 0) / 90) % 4) + 4) % 4;
  const lw = q % 2 ? it.fd : it.fw, ld = q % 2 ? it.fw : it.fd;
  if (act === 'visit') return (lw >= 3 ? [-1, 0, 1] : lw === 2 ? [-0.5, 0.5] : [0]).map(x => ({ x, z: ld / 2 + 0.5, pose: 'stand', face: Math.PI, check: true }));
  if (act === 'work') return [{ x: lw / 2 + 0.3, z: ld / 2 + 0.3, pose: 'work', face: 0, check: true }];
  return null;
}
// Spots around a bandstand at a festival (0.87): a ring in the cells just around it, everyone facing the middle.
// check: the spot's own cell must be free.
function festivalDefs(it) {
  const q = ((Math.round((it.rotate || 0) / 90) % 4) + 4) % 4;
  const lw = q % 2 ? it.fd : it.fw, ld = q % 2 ? it.fw : it.fd;
  const out = [];
  for (let x = -lw / 2 + 0.5; x < lw / 2; x++) { out.push({ x, z: ld / 2 + 0.5 }); out.push({ x, z: -ld / 2 - 0.5 }); }
  for (let z = -ld / 2 + 0.5; z < ld / 2; z++) { out.push({ x: lw / 2 + 0.5, z }); out.push({ x: -lw / 2 - 0.5, z }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push({ x: sx * (lw / 2 + 0.4), z: sz * (ld / 2 + 0.4) });
  return out.map(d => ({ ...d, pose: 'stand', face: 0, toCenter: true, check: true }));
}
// The spot at a portal (0.61): in the cell just in front of the gate, facing it. check: that cell must be free.
function portalDefs(it) {
  const q = ((Math.round((it.rotate || 0) / 90) % 4) + 4) % 4;
  const ld = q % 2 ? it.fw : it.fd;
  return [{ x: 0, z: ld / 2 + 0.5, pose: 'stand', face: Math.PI, check: true }];
}
const INSIDE = { home: 99, shop: 3, school: 99, work: 4 };
// Where people wait to board (0.74): on a station's platform by the track, at the end of a pier, outside an
// airport terminal. mode: what calls there. Places do not 'do' board; it is only ever chosen as the way to go.
export const BOARD = {
  'rail-station': { mode: 'train', spots: [-0.62, 0.62].flatMap(x => [0.6, 1.5].map(z => ({ x, z, lift: 0.16, pose: 'wait', face: x < 0 ? -Math.PI / 2 : Math.PI / 2 }))) },
  'halt-platform': { mode: 'train', spots: [-1.2, -0.4, 0.4, 1.2].map(z => ({ x: 0, z, lift: 0.1, pose: 'wait', face: Math.PI / 2 })) },
  'old-station': { mode: 'train', spots: [-1.95, 1.95].flatMap(x => [-1, 1].map(z => ({ x, z, pose: 'wait', face: x < 0 ? Math.PI / 2 : -Math.PI / 2, check: true }))) },
  'fishing-pier': { mode: 'boat', spots: [-0.19, 0.19].map(x => ({ x, z: 0.12, lift: 0.1, pose: 'wait', face: 0, reach: [0, -1.5] })) },
  'airport-terminal': { mode: 'plane', spots: [-1.2, -0.4, 0.4, 1.2].map(x => ({ x, z: 1.5, pose: 'wait', face: Math.PI, check: true })) },
};
export const RIDE_FAR = 14;
const RIDE_MOST = 240, TRAIN_SEATS = 40, BOAT_SEATS = 16, PLANE_SEATS = 30;
// A boat that carries people: a ferry or a steamer, or any boat whose part says passengers: true (0.74)
// A gondola takes riders too (0.88)
export const isFerry = meta => !!meta && meta.kind === 'mover' && meta.travel === 'water' && (meta.passengers === true || /ferry|steamer|gondola/.test(meta.name || ''));
// Places where work is done in the open, at a spot in front of the part (0.53); elsewhere people work inside
const OUTDOOR_WORK = new Set(['postbox', 'bench', 'bus-stop', 'streetlamp', 'recycling-bins', 'vegetable-garden', 'straw-stack', 'beehives', 'well']);

// Local (part frame) -> grid. The part's holder turns by -rotate about the vertical axis.
function toGrid(pl, x, z) {
  const c = Math.cos(pl.r), s = Math.sin(pl.r);
  return { x: pl.cx + x * c - z * s, z: pl.cz + x * s + z * c };
}

// Places: every working part that people can use. inst: { id, name, does, at, fw, fd, rotate }
export function buildPlaces(list, walk) {
  const places = new Map();
  for (const it0 of [...list].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const it = PATROL_AT.has(it0.name) && !it0.does.includes('patrol') ? { ...it0, does: [...it0.does, 'patrol'] } : it0;
    if (!it.does.length) continue;
    const pl = { id: it.id, name: it.name, does: it.does, jobs: it.jobs || [], cx: it.at[0] + it.fw / 2, cz: it.at[1] + it.fd / 2, r: (it.rotate || 0) * Math.PI / 180, at: it.at, fw: it.fw, fd: it.fd, spots: {}, users: {} };
    const own = (x, z) => x >= it.at[0] && x < it.at[0] + it.fw && z >= it.at[1] && z < it.at[1] + it.fd;
    for (const act of BOARD[it.name] ? [...it.does, 'board'] : it.does) {
      const sights = it.does.includes('visit');
      const out = act === 'work' && (OUTDOOR_WORK.has(it.name) || sights);
      const mine = SPOTS[`${it.name}@${it.version}`] || SPOTS[it.name]; // a version with its own spots (0.85) comes first
      const defs = (act === 'board' && BOARD[it.name].spots) || (mine && mine[act]) || (sights && landmarkDefs(it, act)) || (act === 'portal' && portalDefs(it)) || (act === 'festival' && festivalDefs(it)) || [{ ...GENERIC, x: 0, z: 0, generic: true, inside: act in INSIDE && !out, pose: out ? 'work' : 'stand' }];
      pl.spots[act] = [];
      for (const d of defs) {
        let p = toGrid(pl, d.x, d.z);
        if (d.check) { const sx = Math.floor(p.x), sz = Math.floor(p.z); if (own(sx, sz) || !walk.ok(sx, sz)) continue; }
        // The access cell: just in front of the spot, outside the part
        let ac = null;
        if (d.reach) {
          const rc = toGrid(pl, d.reach[0], d.reach[1]), rx = Math.floor(rc.x), rz = Math.floor(rc.z);
          if (!own(rx, rz) && walk.ok(rx, rz)) ac = [rx, rz];
        }
        const front = toGrid(pl, d.x, d.z + 0.6 + (d.generic ? Math.max(it.fw, it.fd) / 2 : 0));
        const fx = Math.floor(front.x), fz = Math.floor(front.z);
        if (!ac && !own(fx, fz) && walk.at(fx, fz) === 1) ac = [fx, fz];
        if (!ac) {
          // Any free cell around the part, nearest the spot; off the road if there is one
          let best = null, bd = Infinity;
          for (let x = it.at[0] - 1; x <= it.at[0] + it.fw; x++) for (let z = it.at[1] - 1; z <= it.at[1] + it.fd; z++) {
            if (own(x, z) || !walk.ok(x, z)) continue;
            const dd = Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) + (walk.at(x, z) > 1 ? 50 : 0);
            if (dd < bd) { bd = dd; best = [x, z]; }
          }
          ac = best;
        }
        if (!ac) continue;
        if (d.generic) p = { x: ac[0] + 0.5, z: ac[1] + 0.5 };
        const heading = d.generic || d.toCenter ? Math.atan2(pl.cx - p.x, pl.cz - p.z) : -pl.r + d.face;
        pl.spots[act].push({ x: p.x, z: p.z, heading, lift: d.lift || 0, pose: d.pose, inside: !!d.inside, access: ac });
      }
      pl.users[act] = pl.spots[act].map(() => (INSIDE[act] ? [] : null));
      if (!pl.spots[act].length) delete pl.spots[act];
    }
    if (pl.spots.shop) lineSpots(pl, walk, own);
    if (pl.spots.board) pl.board = BOARD[it.name].mode;
    if (Object.keys(pl.spots).length) places.set(pl.id, pl);
  }
  return places;
}

// The line outside a shop (0.72): up to QUEUE_MOST places from the shop's door cell outward, a short step apart,
// each looking at the door. Only on open ground, never on a road or in a part; along the front when straight out
// is blocked.
export const QUEUE_MOST = 3;
const LINE_STEP = 0.42;
function lineSpots(pl, walk, own) {
  // Straight out from the door (or from behind the people at the counter), the way the shop's customers face
  const door = pl.spots.shop[0], ox = -Math.sin(door.heading), oz = -Math.cos(door.heading);
  const a = { x: door.x + ox * (door.inside ? 0.6 : 0.45), z: door.z + oz * (door.inside ? 0.6 : 0.45) };
  let best = [];
  for (const [dx, dz] of [[ox, oz], [-oz, ox], [oz, -ox]]) {
    const row = [];
    for (let k = 0; k < QUEUE_MOST; k++) {
      const x = a.x + dx * k * LINE_STEP, z = a.z + dz * k * LINE_STEP, cx = Math.floor(x), cz = Math.floor(z);
      if (own(cx, cz) || walk.at(cx, cz) !== 1) break;
      row.push({ x, z, heading: Math.atan2(door.x - x, door.z - z), lift: 0, pose: 'wait', inside: false, access: [cx, cz] });
    }
    if (row.length > best.length) best = row;
    if (best.length === QUEUE_MOST) break;
  }
  // Each one after the first looks at the back of the one in front
  for (let k = 1; k < best.length; k++) best[k].heading = Math.atan2(best[k - 1].x - best[k].x, best[k - 1].z - best[k].z);
  if (!best.length) return;
  pl.spots.queue = best;
  pl.users.queue = best.map(() => null);
}
const lineOf = (pl, pid) => !!pl.users.queue && pl.users.queue.some(u => u !== null && u !== pid);

// What a cell is to a person on foot (0.73): the engine fills walk.kind with indexes into this list
export const WALK_KIND = ['none', 'ground', 'pave', 'crosswalk', 'road', 'rail', 'trackCrossing', 'footway', 'platform', 'gate', 'box'];
const KIND = Object.fromEntries(WALK_KIND.map((v, i) => [v, i]));
// Where a person walks in a cell of the way: the cell's middle (and their own small offset), or along a bridge's
// footway, just inside its side wall (0.73)
function wayPoint(p, walk, x, z) {
  const f = walk.foot && walk.foot.get(z * walk.w + x);
  return f ? [f[0], f[1]] : [x + 0.5 + p.ox, z + 0.5 + p.oz];
}
const kindAt = (walk, x, z) => (walk.kind && x >= 0 && z >= 0 && x < walk.w && z < walk.d ? walk.kind[z * walk.w + x] : -1);

// Walk grid: 0 = cannot walk, else the cost of stepping into the cell
// (cellCost: a function of the cell, or the costs themselves, row by row, 0.73)
export function makeWalk(w, d, cellCost) {
  let cost = cellCost;
  if (typeof cellCost === 'function') { cost = new Float32Array(w * d); for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) cost[z * w + x] = cellCost(x, z); }
  return {
    w, d, cost,
    at: (x, z) => (x < 0 || z < 0 || x >= w || z >= d ? 0 : cost[z * w + x]),
    ok(x, z) { return this.at(x, z) > 0; },
  };
}

// Cheapest path over the walk grid from a cell to any of the goal cells (8 directions, no corner cutting).
// On grounds bigger than 400 x 400 (0.66) the search is kept to a box around the start and the goals, a margin
// of FAR_MARGIN cells wide, and is led toward the goal (A*), so one walk never reads the whole ground. A walk whose
// box would be wider than FAR_BOX finds no way: people use what is near them. Smaller grounds search as before.
export const FAR_MARGIN = 48, FAR_BOX = 640, FULL_SEARCH = 400 * 400;
export function findPath(walk, from, goals) {
  const { w, d } = walk;
  if (w * d > FULL_SEARCH) return findPathNear(walk, from, goals);
  const key = (x, z) => z * w + x;
  const goal = new Set(goals.filter(Boolean).map(g => key(g[0], g[1])));
  if (!goal.size) return null;
  const sx = Math.max(0, Math.min(w - 1, from[0])), sz = Math.max(0, Math.min(d - 1, from[1]));
  const start = key(sx, sz);
  if (goal.has(start)) return [[sx, sz]];
  const dist = new Float64Array(w * d).fill(Infinity), prev = new Int32Array(w * d).fill(-1);
  const heap = [];
  const push = (k, v) => { heap.push([v, k]); let i = heap.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
  dist[start] = 0;
  push(start, 0);
  let found = -1;
  while (heap.length) {
    const [dv, k] = pop();
    if (dv > dist[k]) continue;
    if (goal.has(k)) { found = k; break; }
    const x = k % w, z = (k - x) / w;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const nx = x + dx, nz = z + dz;
      const c = walk.at(nx, nz);
      if (!c) continue;
      if (dx && dz && (!walk.at(x + dx, z) || !walk.at(x, z + dz))) continue;
      const nd = dv + c * (dx && dz ? Math.SQRT2 : 1);
      const nk = key(nx, nz);
      if (nd < dist[nk]) { dist[nk] = nd; prev[nk] = k; push(nk, nd); }
    }
  }
  if (found < 0) return null;
  const out = [];
  for (let k = found; k >= 0; k = prev[k]) out.push([k % w, (k - (k % w)) / w]);
  return out.reverse();
}

function findPathNear(walk, from, goals) {
  const { w, d } = walk;
  const gs = goals.filter(Boolean).filter(g => g[0] >= 0 && g[1] >= 0 && g[0] < w && g[1] < d);
  if (!gs.length) return null;
  const sx = Math.max(0, Math.min(w - 1, from[0])), sz = Math.max(0, Math.min(d - 1, from[1]));
  if (gs.some(g => g[0] === sx && g[1] === sz)) return [[sx, sz]];
  let x0 = sx, x1 = sx, z0 = sz, z1 = sz;
  for (const g of gs) { x0 = Math.min(x0, g[0]); x1 = Math.max(x1, g[0]); z0 = Math.min(z0, g[1]); z1 = Math.max(z1, g[1]); }
  if (x1 - x0 > FAR_BOX || z1 - z0 > FAR_BOX) return null;
  x0 = Math.max(0, x0 - FAR_MARGIN); z0 = Math.max(0, z0 - FAR_MARGIN);
  x1 = Math.min(w - 1, x1 + FAR_MARGIN); z1 = Math.min(d - 1, z1 + FAR_MARGIN);
  const bw = x1 - x0 + 1, bh = z1 - z0 + 1, n = bw * bh;
  const lk = (x, z) => (z - z0) * bw + (x - x0);
  const goal = new Set(gs.map(g => lk(g[0], g[1])));
  let least = Infinity;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const c = walk.cost[z * w + x]; if (c > 0 && c < least) least = c; }
  if (!(least < Infinity)) return null;
  const h = (x, z) => {
    let best = Infinity;
    for (const g of gs) { const ax = Math.abs(g[0] - x), az = Math.abs(g[1] - z); const v = Math.max(ax, az) + (Math.SQRT2 - 1) * Math.min(ax, az); if (v < best) best = v; }
    return best * least;
  };
  const dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
  // Binary heap of cell keys, ordered by f = g + h
  let hk = new Int32Array(Math.min(n, 4096) + 16), hf = new Float64Array(hk.length);
  let size = 0;
  const push = (k, f) => {
    if (size === hk.length) { const k2 = new Int32Array(hk.length * 2), f2 = new Float64Array(hk.length * 2); k2.set(hk); f2.set(hf); hk = k2; hf = f2; }
    let i = size++;
    while (i > 0) { const j = (i - 1) >> 1; if (hf[j] <= f) break; hk[i] = hk[j]; hf[i] = hf[j]; i = j; }
    hk[i] = k; hf[i] = f;
  };
  const pop = () => {
    const top = hk[0], lastK = hk[--size], lastF = hf[size];
    let i = 0;
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = -1, mf = lastF;
      if (l < size && hf[l] < mf) { m = l; mf = hf[l]; }
      if (r < size && hf[r] < mf) { m = r; mf = hf[r]; }
      if (m < 0) break;
      hk[i] = hk[m]; hf[i] = hf[m]; i = m;
    }
    hk[i] = lastK; hf[i] = lastF;
    return top;
  };
  const at = (x, z) => (x < x0 || z < z0 || x > x1 || z > z1 ? 0 : walk.cost[z * w + x]);
  const start = lk(sx, sz);
  dist[start] = 0;
  push(start, h(sx, sz));
  const closed = new Uint8Array(n);
  let found = -1;
  while (size) {
    const k = pop();
    if (closed[k]) continue;
    closed[k] = 1;
    if (goal.has(k)) { found = k; break; }
    const lx = k % bw, x = lx + x0, z = (k - lx) / bw + z0;
    const dv = dist[k];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const nx = x + dx, nz = z + dz;
      const c = at(nx, nz);
      if (!c) continue;
      if (dx && dz && (!at(x + dx, z) || !at(x, z + dz))) continue;
      const nk = lk(nx, nz);
      if (closed[nk]) continue;
      const nd = dv + c * (dx && dz ? Math.SQRT2 : 1);
      if (nd < dist[nk]) { dist[nk] = nd; prev[nk] = k; push(nk, nd + h(nx, nz)); }
    }
  }
  if (found < 0) return null;
  const out = [];
  for (let k = found; k >= 0; k = prev[k]) { const lx = k % bw; out.push([lx + x0, (k - lx) / bw + z0]); }
  return out.reverse();
}

// A new person. rng is the person's own stream; it also sets their pace, their day and where on a path they walk.
// opts.child: a child gets up a little before 7:30, is home by 18:00 to 19:30 and is let out of school between
// 14:00 and 16:00 (out). Grown-ups draw exactly what they drew before 0.25.
export function createPerson(id, at, home, speed, rng, opts = {}) {
  const child = !!opts.child;
  const p = {
    id, home: home || null, x: at[0], z: at[1], heading: rng() * Math.PI * 2,
    pace: speed * (0.85 + rng() * 0.3), wake: child ? 6.9 + rng() * 0.6 : 6.5 + rng() * 2.5, back: child ? 18 + rng() * 1.5 : 17 + rng() * 4.5,
    ox: (rng() - 0.5) * 0.36, oz: (rng() - 0.5) * 0.36,
    state: 'idle', timer: 0, path: null, pi: 0, goal: null, spot: null, carry: null, action: 'stand',
    phase: 0, curbWait: 0, trips: 0, bus: null, rideTo: null, rideT: 0, visible: true, lift: 0, rng, ver: -1, exitAt: null,
    child,
  };
  if (child) p.out = 14 + rng() * 2;
  if (opts.part) p.part = opts.part;
  // Working hours come from a hash of the id, not the person's stream, so everything else they draw is as before
  if (opts.job && !child) {
    p.job = opts.job;
    p.workFrom = 8 + chance(p, 'workFrom', 0) * 1.5;
    p.workTo = 16.5 + chance(p, 'workTo', 0) * 2;
  }
  return p;
}

const rainy = c => (c.weather === 'rain' || c.weather === 'snow' || c.weather === 'fog') && c.intensity >= 0.25;
// Things people carry (0.27). A bag, flowers or a catch of fish are all carried home, so people decide the same way
// with any of them. Which one, and who owns an umbrella, comes from a hash of the person's id, never from their
// random stream, so the day goes exactly as before and only what is drawn changes.
const homeward = c => c === 'bag' || c === 'flowers' || c === 'fish';
const chance = (p, what, n) => hashString(`${p.id}|${what}|${n}`) / 4294967296;
const ownsUmbrella = p => chance(p, 'umbrella', 0) < 0.75;
const umbrellaWeather = c => (c.weather === 'rain' || c.weather === 'snow') && c.intensity >= 0.25;
const cellOf = p => [Math.floor(p.x), Math.floor(p.z)];

// ctx: { hour, weather, intensity, places, walk, ver, roadAt(x,z), vehicles: [{x,z,heading,v}], buses (count) }
function freeSpot(pl, act, pid) {
  const us = pl.users[act];
  if (!us) return -1;
  for (let i = 0; i < us.length; i++) {
    if (Array.isArray(us[i])) { if (us[i].length < (pl.spots[act][i].inside ? (INSIDE[act] || 3) : 1)) return i; }
    else if (us[i] === null || us[i] === pid) return i;
  }
  return -1;
}
function reserve(pl, act, i, pid) { const us = pl.users[act]; if (Array.isArray(us[i])) { if (!us[i].includes(pid)) us[i].push(pid); } else us[i] = pid; }
export function releasePerson(p, places) { release(p, places); }
function release(p, places) {
  p.talkNow = false;
  if (!p.goal) return;
  const pl = places.get(p.goal.place);
  if (pl && pl.serving === p.id) pl.serving = null;
  if (pl && pl.users[p.goal.act]) {
    const us = pl.users[p.goal.act], i = p.goal.i;
    if (Array.isArray(us[i])) { const k = us[i].indexOf(p.id); if (k >= 0) us[i].splice(k, 1); } else if (us[i] === p.id) us[i] = null;
  }
}

function nearestHome(p, places) {
  let best = null, bd = Infinity;
  for (const pl of places.values()) {
    if (!pl.spots.home) continue;
    const dd = Math.hypot(pl.cx - p.x, pl.cz - p.z);
    if (dd < bd - 1e-9) { bd = dd; best = pl.id; }
  }
  return best;
}

// Walk to spot i of act at place pl. Returns false when there is no way there.
// Along the road (0.77): where a house or shop stands right against the road there is no pavement, so a walk
// can run along the road itself. There a person keeps to the side of the road, close to the kerb, out of the
// vehicles' way, and the vehicles pass them. The direction (dx, dz) from the cell's middle to its kerb side, or
// null: a road cell walked straight along, with a road cell before or after it in that line, and a side that is
// not road on just one side.
const ROADISH = new Set([KIND.road, KIND.box, KIND.crosswalk, KIND.rail, KIND.trackCrossing]);
const KERB = 0.36;
export function kerbSide(walk, cells, i, start) {
  const [x, z] = cells[i];
  if (!walk.kind || kindAt(walk, x, z) !== KIND.road) return null;
  const axes = new Set();
  for (const c of [i > 0 ? cells[i - 1] : start, cells[i + 1]]) {
    if (!c) continue;
    const k = kindAt(walk, c[0], c[1]);
    if (k !== KIND.road && k !== KIND.box) continue;
    if (c[1] === z && Math.abs(c[0] - x) === 1) axes.add('x');
    else if (c[0] === x && Math.abs(c[1] - z) === 1) axes.add('z');
  }
  if (axes.size !== 1) return null;
  const sides = axes.has('x') ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
  const kerbs = sides.filter(([dx, dz]) => { const k = kindAt(walk, x + dx, z + dz); return k >= 0 && !ROADISH.has(k); });
  return kerbs.length === 1 ? kerbs[0] : null;
}

function goTo(p, pl, act, i, ctx) {
  const sp = pl.spots[act][i];
  const start = p.exitAt || cellOf(p);
  const path = findPath(ctx.walk, start, [sp.access]);
  if (!path) return false;
  release(p, ctx.places);
  reserve(pl, act, i, p.id);
  p.goal = { place: pl.id, act, i };
  p.away = null;
  setWalk(p, path, start, ctx);
  p.path.push([sp.x, sp.z]);
  p.kerbAt.push(false);
  return true;
}
// Set off along a way of cells (from findPath), from the start cell
function setWalk(p, path, start, ctx) {
  p.kerbAt = [];
  p.path = path.map(([x, z], j) => {
    const w = wayPoint(p, ctx.walk, x, z), k = kerbSide(ctx.walk, path, j, start);
    p.kerbAt.push(!!k);
    return !k ? w : k[0] ? [x + 0.5 + k[0] * KERB, w[1]] : [w[0], z + 0.5 + k[1] * KERB];
  });
  if (p.exitAt) { p.path.unshift(wayPoint(p, ctx.walk, p.exitAt[0], p.exitAt[1])); p.kerbAt.unshift(false); }
  p.pi = 0;
  p.state = 'walk';
  p.action = 'walk';
  p.visible = true;
  p.lift = 0;
  p.exitAt = null;
  p.ver = ctx.ver;
  p.curbWait = 0;
}

function pause(p, s) { p.state = 'pause'; p.timer = s; p.action = 'stand'; p.goal = null; }
// Away for the night (0.77): someone with no house in the scene (an airport, a square, a base) does not stand
// where they are all night, side by side with the others; they walk off the edge of the ground, the nearest
// side they can reach, as if home were out of town, and walk back in from there in the morning.
const AWAY_REACH = 24;
function goAway(p, ctx) {
  const walk = ctx.walk;
  if (!walk || !walk.kind) return false;
  const { w, d } = walk, start = p.exitAt || cellOf(p), [cx, cz] = start;
  const sides = [[cx, 0], [w - 1 - cx, 1], [cz, 2], [d - 1 - cz, 3]].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [, side] of sides) {
    const goals = [];
    for (let k = -AWAY_REACH; k <= AWAY_REACH; k++) {
      const [gx, gz] = side === 0 ? [0, cz + k] : side === 1 ? [w - 1, cz + k] : side === 2 ? [cx + k, 0] : [cx + k, d - 1];
      const kind = kindAt(walk, gx, gz);
      if (kind === KIND.ground || kind === KIND.pave || kind === KIND.footway) goals.push([gx, gz]);
    }
    const path = goals.length ? findPath(walk, start, goals) : null;
    if (!path) continue;
    release(p, ctx.places);
    p.goal = null; p.away = 'going';
    setWalk(p, path, start, ctx);
    return true;
  }
  return false;
}
// Step out of a place without choosing what to do next (the caller chooses)
function stepOut(p, ctx) {
  const pl = p.goal && ctx.places.get(p.goal.place);
  const sp = pl && pl.spots[p.goal.act] && pl.spots[p.goal.act][p.goal.i];
  if (sp) { p.x = sp.x; p.z = sp.z; p.exitAt = sp.access; }
  release(p, ctx.places);
  p.visible = true; p.lift = 0; p.action = 'stand'; p.goal = null; p.state = 'idle';
}

// How long a stay lasts (0.70). Stays were counted in seconds on the screen, so on a fast clock a person was home
// for hours of the day and a whole day went by in one or two trips. With the clock running (ctx.rate, its speed),
// a stay now lasts its time of day in minutes, never longer than before and never under lo seconds, so the day's
// rhythm shows at any speed. With the clock stopped, or slow enough, it is exactly the seconds it was.
const stay = (ctx, secs, mins, lo) => (ctx && ctx.rate > 0 ? Math.max(Math.min(lo, secs), Math.min(secs, (mins * 60) / ctx.rate)) : secs);

// Jobs with the weekend off (0.70); every other job works every day
export const WEEKDAY_JOBS = ['clerk', 'teacher', 'mail'];
// A working day for this person: they have a job, and it is a weekday or a job that works at the weekend
const worksToday = (p, ctx) => !!p.job && !(ctx.weekend && WEEKDAY_JOBS.includes(p.job));
// When they get up and when they want to be home today. At the weekend, unless working, an hour or two later
// (from a hash of the id) and home half an hour later.
const restDay = (p, ctx) => !!ctx.weekend && !worksToday(p, ctx);
const wakeAt = (p, ctx) => p.wake + (restDay(p, ctx) ? 0.8 + chance(p, 'lie', 0) * 1.2 : 0);
const backAt = (p, ctx) => (restDay(p, ctx) ? Math.min(23, p.back + 0.5) : p.back) - (EARLIER[ctx.season] || 0);

// ---- Weather and time (0.75) ----
// The season sets the daylight: in summer everything is as before; in spring and autumn it gets dark a little
// earlier, in winter an hour earlier, and people want to be home that much sooner. dusk is when benches empty,
// fishing ends half an hour before and sights an hour and a half before; on winter mornings it is light later.
export const DUSK = { spring: 18.8, summer: 19.5, autumn: 18.5, winter: 17.5 };
const EARLIER = { spring: 0.4, summer: 0, autumn: 0.5, winter: 1 };
const LATE_LIGHT = { winter: 0.8 };
const duskOf = ctx => DUSK[ctx.season] || DUSK.summer;
const morningOf = ctx => LATE_LIGHT[ctx.season] || 0;
// What people like to do in each season (summer is the measure, so it changes nothing): spring benches, sights and
// flowers; autumn sights; winter shops, home and fewer benches, sights and fishing
const SEASON_LIKES = {
  spring: { sit: 1.3, visit: 1.2 },
  autumn: { visit: 1.4 },
  winter: { sit: 0.4, fish: 0.4, visit: 0.7, shop: 1.3, home: 1.3 },
};
const likes = (ctx, act) => ((SEASON_LIKES[ctx.season] || {})[act] || 1);
// Flowers from the shop: more often in spring
const flowerOdds = ctx => (ctx.season === 'spring' ? 0.35 : 0.15);
// Walking in the weather: in rain without an umbrella people hurry; in snow and fog they go slower
export function weatherPace(p, ctx) {
  if (ctx.intensity < 0.25) return 1;
  if (ctx.weather === 'rain') return p.umbrella ? 1 : 1.25;
  if (ctx.weather === 'snow') return 0.8;
  if (ctx.weather === 'fog') return 0.9;
  return 1;
}
// Things to do in the open, given up when it starts to rain on the way there
const OUTDOOR = ['sit', 'fish', 'visit', 'festival'];

// Up and about: after waking, and early enough to get home before their evening (ctx.lead allows for a fast clock)
const awakeAt = (p, ctx) => ctx.hour >= wakeAt(p, ctx) && ctx.hour + (ctx.lead || 0) < backAt(p, ctx);
// School time for a child: a weekday, up, and before they are let out
const schoolTime = (p, ctx) => p.child && !ctx.weekend && ctx.hour >= p.wake && ctx.hour < p.out;

// In working hours: a working day, up, and between the start and end of their shift
const workTime = (p, ctx) => worksToday(p, ctx) && ctx.hour >= Math.max(p.wake, p.workFrom) && ctx.hour < p.workTo && ctx.hour + (ctx.lead || 0) < p.back;
const onRounds = p => ROUND_JOBS.includes(p.job);
// Lunch (0.70): once a working day a worker at one workplace steps out at their own time between 11:45 and 13:00,
// for up to an hour and a quarter
const lunchAt = p => 11.75 + chance(p, 'lunch', 0) * 1.25;
const lunchTime = (p, ctx) => workTime(p, ctx) && !onRounds(p) && ctx.hour >= lunchAt(p) && ctx.hour < lunchAt(p) + 1 && p.lunchDay !== (ctx.day || 0);
const goToLunch = (p, ctx) => { p.lunchDay = ctx.day || 0; p.lunch = true; leave(p, ctx, 'work'); };
// A person's day as the clock has it (0.70): when they get up and want to be home, whether they work (and their
// hours) or go to school, and when they lunch (null unless they work at one place)
export function dayOf(p, ctx) {
  const works = worksToday(p, ctx);
  return { wake: wakeAt(p, ctx), back: backAt(p, ctx), works, school: !!p.child && !ctx.weekend, lunch: works && !onRounds(p) ? lunchAt(p) : null, workFrom: works ? p.workFrom : null, workTo: works ? p.workTo : null };
}
// Just off work: in the hour and a half after the shift ends, on a working day
const offWork = (p, ctx) => worksToday(p, ctx) && ctx.hour >= p.workTo && ctx.hour < p.workTo + 1.5;

// A place to work at: the nearest with room that takes their job. On rounds, one of the three nearest, never the
// place they just left, so they move along.
function findWork(p, places) {
  // The post office (0.88): a mail carrier starts their round there, and comes back to it every few postboxes
  if (p.job === 'mail' && !((p.mailStops ?? 9) < MAIL_ROUND)) {
    let best = null, bd = Infinity;
    for (const pl of places.values()) {
      if (pl.name !== 'post-office' || !pl.spots.work || pl.id === p.lastWork) continue;
      const i = freeSpot(pl, 'work', p.id), d = Math.hypot(pl.cx - p.x, pl.cz - p.z);
      if (i >= 0 && d < bd) { bd = d; best = [d, pl, i]; }
    }
    if (best) return best;
  }
  const cands = [];
  for (const pl of places.values()) {
    if (!pl.spots.work || !pl.jobs.includes(p.job) || (onRounds(p) && pl.id === p.lastWork) || (p.job === 'mail' && pl.name === 'post-office')) continue;
    const i = freeSpot(pl, 'work', p.id);
    if (i >= 0) cands.push([Math.hypot(pl.cx - p.x, pl.cz - p.z), pl, i]);
  }
  cands.sort((a, b) => a[0] - b[0] || (a[1].id < b[1].id ? -1 : 1));
  if (!cands.length) return null;
  return cands[onRounds(p) ? Math.min(cands.length - 1, Math.floor(p.rng() * 3)) : 0];
}

// The nearest school, or null
function nearestSchool(p, places) {
  let best = null, bd = Infinity;
  for (const pl of places.values()) {
    if (!pl.spots.school || freeSpot(pl, 'school', p.id) < 0) continue;
    const dd = Math.hypot(pl.cx - p.x, pl.cz - p.z);
    if (dd < bd - 1e-9) { bd = dd; best = pl; }
  }
  return best;
}

// Choose what to do next
function decide(p, ctx, avoid) {
  const { places } = ctx;
  if (!p.home || !places.has(p.home) || !places.get(p.home).spots.home) p.home = nearestHome(p, places);
  const homePl = p.home ? places.get(p.home) : null;
  const awake = awakeAt(p, ctx);
  // Riding (0.74): far places by bus, train or boat when that saves most of the walk
  p.onward = null; p.viaRide = null;
  const go = (pl, act, i) => rideThere(p, pl, act, i, ctx) || goTo(p, pl, act, i, ctx);
  // Not into a house on fire (0.76)
  const goHome = () => homePl && !homePl.burning && go(homePl, 'home', 0);
  if (!awake) { p.lunch = false; if (!goHome() && (homePl || !goAway(p, ctx))) pause(p, 8 + p.rng() * 8); return; }
  // Back from lunch, or its time is over: lunch is done
  if (p.lunch && (avoid === 'shop' || avoid === 'sit' || !workTime(p, ctx) || ctx.hour >= lunchAt(p) + 1.25)) p.lunch = false;
  // A knight on their rounds (0.88), in the day
  if (p.part === 'knight' && ctx.hour >= 8 && ctx.hour < 19 && !p.lunch && [...places.values()].filter(pl => pl.spots.patrol).length >= 2) {
    if (!patrol(p, ctx)) pause(p, 6 + p.rng() * 6);
    return;
  }
  if (avoid !== 'work' && !p.lunch && workTime(p, ctx)) {
    const w = findWork(p, places);
    if (w && go(w[1], 'work', w[2])) return;
  }
  if (avoid !== 'school' && schoolTime(p, ctx)) {
    const sc = nearestSchool(p, places);
    if (sc && goTo(p, sc, 'school', freeSpot(sc, 'school', p.id), ctx)) return;
  }
  if (!p.lunch && social(p, ctx, avoid, go, goHome)) return;
  const wet = rainy(ctx);
  const opts = [];
  const add = (act, wgt) => { if (wgt > 0 && act !== avoid) opts.push([act, wgt]); };
  // Lunch: a shop, or a bench when it is dry, and nothing else
  if (p.lunch) {
    add('shop', 3);
    add('sit', wet ? 0 : 1.5);
  } else {
    // Weekend outings (0.70): more benches, sights and fishing, a little more shopping, less of the bus
    const wk = ctx.weekend ? 1 : 0;
    // On the way home from work: usually a shop first
    const errand = !p.child && offWork(p, ctx) && !homeward(p.carry) ? 1 : 0;
    // Seasons (0.75): what people like, and the daylight, change with the season (summer is as before)
    const dusk = duskOf(ctx), morning = morningOf(ctx);
    add('shop', 3 * (wet ? 0.6 : 1) * (homeward(p.carry) ? 0 : 1) * (errand ? 3 : 1) * (wk ? 1.2 : 1) * likes(ctx, 'shop'));
    add('sit', wet || ctx.hour < 7.5 + morning || ctx.hour > dusk ? 0 : 2 * (wk ? 1.6 : 1) * likes(ctx, 'sit'));
    add('post', p.carry === 'letter' ? 12 : 0);
    add('wait', ctx.buses > 0 && !p.carry && !p.child ? 2 * (wet ? 0.7 : 1) * (wk ? 0.6 : 1) : 0);
    // Only where there is somewhere to fish, so scenes without a pier choose exactly as before 0.26
    if ([...places.values()].some(pl => pl.spots.fish)) add('fish', wet || p.carry || ctx.hour < 6 + morning || ctx.hour > dusk - 0.5 ? 0 : (p.child ? 0.5 : 1) * (wk ? 1.5 : 1) * likes(ctx, 'fish'));
    // Likewise only where there is a landmark to see (0.60)
    if ([...places.values()].some(pl => pl.spots.visit)) add('visit', wet || ctx.hour < 9 || ctx.hour > dusk - 1.5 ? 0 : (p.child ? 0.8 : 1.4) * (wk ? 1.8 : 1) * likes(ctx, 'visit'));
    // And only where there are two portals or more, one to go in and another to come out of (0.61)
    if ([...places.values()].filter(pl => pl.spots.portal).length >= 2) add('portal', wet ? 0.3 : (p.child ? 0.5 : 0.7) * (wk ? 1.3 : 1));
    // Only where people can fly from (0.74): an airport terminal and a plane that lands
    if (ctx.planes > 0 && !p.child && [...places.values()].some(pl => pl.board === 'plane')) add('fly', p.carry || ctx.hour < 7 || ctx.hour > 18 ? 0 : 0.6 * (wk ? 1.5 : 1));
    // A trip on a train or boat and back (0.74), only where one can be taken, so other scenes choose as before
    const tripBy = [...places.values()].some(pl => (pl.board === 'train' && ctx.trains > 0) || (pl.board === 'boat' && ctx.boats > 0));
    if (tripBy) add('board', p.carry || p.child || ctx.hour < 7 || ctx.hour > 20 ? 0 : 1.2 * (wet ? 0.7 : 1) * (wk ? 1.4 : 1));
    if (homePl) add('home', (p.trips > 0 ? 1.5 : 0.3) * (wet ? 3 : 1) * (homeward(p.carry) ? 6 : 1) * (errand ? 0.3 : 1) * (wk ? 0.7 : 1) * likes(ctx, 'home'));
  }
  for (let tries = 0; tries < 4 && opts.length; tries++) {
    const sum = opts.reduce((s, o) => s + o[1], 0);
    let r = p.rng() * sum, k = 0;
    while (k < opts.length - 1 && (r -= opts[k][1]) > 0) k++;
    const [act] = opts.splice(k, 1)[0];
    if (act === 'home') { if (goHome()) return; continue; }
    if (act === 'fly') { if (toFly(p, ctx)) return; continue; }
    // Places for it with room, nearest first; usually the nearest, sometimes the second or third
    const cands = [];
    for (const pl of places.values()) {
      if (!pl.spots[act] || (p.goal && p.goal.place === pl.id && avoid)) continue;
      // A trip goes from a station with trains or a pier with a ferry, not from the airport
      if (act === 'board' && !(pl.board === 'train' ? ctx.trains > 0 : pl.board === 'boat' && ctx.boats > 0)) continue;
      // Nobody walks in past a line (0.72)
      if (act === 'shop' && lineOf(pl, p.id)) continue;
      // A stall keeper on a break does not shop at their own counter
      if (act === 'shop' && p.lastWork === pl.id && !pl.spots.shop[0].inside) continue;
      const i = freeSpot(pl, act, p.id);
      // A bench where someone they know sits counts as nearer, one where a stranger sits as farther (0.72)
      if (i >= 0) cands.push([Math.hypot(pl.cx - p.x, pl.cz - p.z) + (act === 'sit' ? benchPull(p, pl, ctx) : 0), pl, i]);
    }
    cands.sort((a, b) => a[0] - b[0] || (a[1].id < b[1].id ? -1 : 1));
    if (act === 'shop' && lineUp(p, ctx, cands)) return;
    if (!cands.length) continue;
    // At the weekend a little farther afield: up to the fifth nearest
    const pickI = Math.min(cands.length - 1, Math.floor(p.rng() * p.rng() * (ctx.weekend && !p.lunch ? 5 : 3)));
    for (const [, pl, i] of [cands[pickI], ...cands.filter((_, j) => j !== pickI)].slice(0, 3)) if (go(pl, act, i)) return;
  }
  if (!goHome()) pause(p, 6 + p.rng() * 10);
}

// Arrived at the spot
function arrive(p, ctx) {
  if (p.away === 'going') { p.away = 'out'; p.path = null; p.state = 'inside'; p.visible = false; p.action = 'stand'; p.carry = null; p.timer = 20; return; }
  const pl = ctx.places.get(p.goal.place);
  const sp = pl.spots[p.goal.act][p.goal.i];
  p.x = sp.x; p.z = sp.z; p.heading = sp.heading; p.lift = sp.lift;
  p.path = null;
  p.action = sp.pose;
  // Where they go (0.88), for the lines of who goes where: the shops they go to, and their school
  if (p.goal.act === 'shop' || p.goal.act === 'queue') { p.shopVisits = p.shopVisits || {}; p.shopVisits[pl.id] = (p.shopVisits[pl.id] || 0) + 1; }
  if (p.goal.act === 'school') p.schoolAt = pl.id;
  // In line (0.72): wait, keeping the patience left from the places behind
  if (p.goal.act === 'queue') {
    if (p.qLeft == null) { p.lines = (p.lines || 0) + 1; const u = chance(p, 'patience', p.lines); p.qLeft = stay(ctx, 35 + u * 30, 25 + u * 25, 6); }
    p.state = 'do';
    p.timer = p.qLeft;
    nextTo(p, ctx);
    return;
  }
  p.trips++;
  if (p.viaRide) { p.rodeThere = (p.rodeThere || 0) + 1; p.viaRide = null; }
  const act = p.goal.act, r = p.rng();
  // A guest at a friend's home (0.87) stays a shorter while
  if (act === 'home' && p.goal.place !== p.home) { p.with = null; p.state = 'inside'; p.visible = false; p.carry = null; p.guests = (p.guests || 0) + 1; p.timer = stay(ctx, 8 + r * 10, 40 + r * 40, 2); return; }
  if (act === 'home') { p.with = null; p.state = 'inside'; p.visible = false; p.carry = null; p.timer = stay(ctx, 10 + r * 20, 30 + r * 60, 2); return; }
  if (act === 'festival') { p.state = 'do'; p.qLeft = null; p.festivals = (p.festivals || 0) + 1; p.timer = stay(ctx, 30 + r * 30, 40 + r * 50, 4); return; }
  if (act === 'shop' && sp.inside) { p.state = 'inside'; p.visible = false; p.timer = stay(ctx, 6 + r * 8, 10 + r * 15, 2); return; }
  // At a counter in the open (0.72): wait for the keeper, then be served
  if (act === 'shop') {
    p.state = 'do'; p.qLeft = null;
    p.counterAt = (ctx.now || 0) + (p.trips % 97) * 1e-6;
    p.served = 0;
    p.serveFor = stay(ctx, 5 + r * 5, 3 + r * 4, 2);
    p.timer = stay(ctx, 20 + r * 15, 10 + r * 10, 4);
    return;
  }
  // Into the light of the portal: gone for a moment, then out of another one (see hop)
  if (act === 'portal') { p.state = 'inside'; p.visible = false; p.action = 'stand'; p.timer = 1 + r; return; }
  if (act === 'school') { p.state = 'inside'; p.visible = false; p.carry = null; p.timer = stay(ctx, 5 + r * 5, 20 + r * 20, 1); return; }
  if (act === 'work') {
    p.lastWork = pl.id;
    // At the post office the mail carrier goes in, picks up the letters and comes out with the bag (0.88)
    if (p.job === 'mail' && pl.name === 'post-office') { p.mailStops = 0; p.office = (p.office || 0) + 1; p.carry = 'bag'; p.state = 'inside'; p.visible = false; p.timer = stay(ctx, 6 + r * 4, 8 + r * 6, 1); return; }
    if (sp.inside) { p.state = 'inside'; p.visible = false; p.timer = stay(ctx, 10 + r * 10, 30 + r * 30, 2); return; }
    if (p.job === 'mail') p.mailStops = (p.mailStops ?? 0) + 1;
    p.state = 'do';
    p.carry = p.job === 'mail' ? 'letter' : null;
    p.timer = p.job === 'mail' ? 2.5 : onRounds(p) ? stay(ctx, 10 + r * 10, 20 + r * 20, 2) : stay(ctx, 25 + r * 25, 40 + r * 40, 3);
    return;
  }
  p.state = 'do';
  p.qLeft = null;
  p.timer = act === 'sit' ? stay(ctx, 12 + r * 18, 20 + r * 40, 3) : act === 'post' ? 1.6 : act === 'wait' ? 80 + r * 70 : act === 'board' ? 90 + r * 90 : act === 'fish' ? stay(ctx, 40 + r * 60, 40 + r * 80, 4) : act === 'visit' ? stay(ctx, 18 + r * 22, 15 + r * 25, 3) : 6 + r * 6;
  if (act === 'sit') nextTo(p, ctx);
}

// Leave a place: back out to its access cell, then choose again
function leave(p, ctx, avoid) {
  const from = p.goal ? p.goal.place : null;
  dropChat(p, ctx);
  const pl = p.goal && ctx.places.get(p.goal.place);
  const sp = pl && pl.spots[p.goal.act] && pl.spots[p.goal.act][p.goal.i];
  if (sp) {
    p.x = sp.x; p.z = sp.z;
    // People who were inside come out of the door; others step off the bench or away from the box
    p.exitAt = sp.access;
  }
  release(p, ctx.places);
  p.visible = true;
  p.lift = 0;
  p.action = 'stand';
  p.goal = null;
  p.state = 'idle';
  // Tired of waiting for a bus, train or boat (0.74): walk the whole way after all
  if (p.onward && walkOn(p, ctx, false)) return;
  decide(p, ctx, avoid);
  if (p.with) homeTogether(p, from, ctx);
}

// Through a portal (0.61): come out at another portal in the scene, chosen by chance, and walk on from there.
// With no other portal left (it was taken away), just step back out.
function hop(p, ctx) {
  const from = p.goal.place;
  const others = [...ctx.places.values()].filter(pl => pl.spots.portal && pl.id !== from);
  if (!others.length) { leave(p, ctx, 'portal'); return; }
  const to = others[Math.min(others.length - 1, Math.floor(p.rng() * others.length))];
  const sp = to.spots.portal[0];
  release(p, ctx.places);
  p.goal = null;
  p.x = sp.x; p.z = sp.z; p.heading = sp.heading + Math.PI;
  p.exitAt = sp.access;
  p.visible = true;
  p.lift = 0;
  p.action = 'stand';
  p.state = 'idle';
  p.hops = (p.hops || 0) + 1;
  decide(p, ctx, 'portal');
}

// Walking routes (0.73): may a person step onto the road or track cell (x, z) now? Not onto a crosswalk with lights
// while the light for the road it crosses is not red, and not onto the track at a closed level crossing.
function crossNow(p, ctx, x, z) {
  const code = ctx.walk.cross ? ctx.walk.cross[z * ctx.walk.w + x] : 0;
  if (code < 8 && code & 4 && ctx.light) { const axis = (code & 3) === 1 ? 'x' : 'z'; if (ctx.light(axis) !== 'red') return false; }
  const k = kindAt(ctx.walk, x, z);
  if ((k === KIND.rail || k === KIND.trackCrossing) && ctx.closedNear && ctx.closedNear(x + 0.5, z + 0.5)) return false;
  return true;
}
// Counts of the way walked (0.73): each time a person steps into a crosswalk, a road away from one, a bridge's
// footway, a track crossing or a platform
const WAY_COUNT = { [KIND.crosswalk]: 'crosswalks', [KIND.road]: 'midRoad', [KIND.box]: 'midRoad', [KIND.footway]: 'bridges', [KIND.trackCrossing]: 'trackCrossings', [KIND.rail]: 'onTrack', [KIND.platform]: 'platforms' };
function countWay(p, ctx) {
  if (!ctx.walk.kind) return;
  const k = kindAt(ctx.walk, Math.floor(p.x), Math.floor(p.z));
  if (k !== p.wayKind && WAY_COUNT[k]) p[WAY_COUNT[k]] = (p[WAY_COUNT[k]] || 0) + 1;
  p.wayKind = k;
}

// A vehicle pointed at a person (ahead of it and within its width): it slows for them (0.73)
function facing(v, p) {
  if (v.heading === undefined) return false;
  const dx = p.x - v.x, dz = p.z - v.z, s = Math.sin(v.heading), c = Math.cos(v.heading);
  return dx * s + dz * c > 0 && Math.abs(dx * c - dz * s) < 0.75;
}

// Is it safe to step onto the road at (x, z)? No vehicle close, none coming this way.

// wait: seconds already waited here. After 8 s a person takes smaller gaps. After 10 s they walk past a vehicle
// standing still beside the crossing (one in a queue, or one holding for them) unless it stands on the very spot,
// and after 20 s past any vehicle standing still (0.77): before, a person and a vehicle could each wait for the other.
export function curbClear(x, z, vehicles, wait = 0) {
  const patient = wait > 8, bold = wait > 10, past = wait > 20;
  for (const v of vehicles) {
    const dx = x - v.x, dz = z - v.z, dd = Math.hypot(dx, dz);
    if (bold && v.v < 0.05) { if (!past && dd < 0.45) return false; continue; }
    if (dd < (patient ? 1.1 : 1.5)) return false;
    // A moving vehicle close by may be turning toward the crossing, whatever way it faces now
    if (v.v > 0.2 && dd < (patient ? 1.8 : 2.4)) return false;
    if (dd < (patient ? 2.2 : 3.4) && v.v > 0.2 && (dx * Math.sin(v.heading) + dz * Math.cos(v.heading)) > 0) return false;
  }
  return true;
}

// One step of one person
export function stepPerson(p, dt, ctx) {
  // An open umbrella in rain and snow, for those who own one (0.27)
  p.umbrella = umbrellaWeather(ctx) && ownsUmbrella(p);
  if (p.waveT > 0) p.waveT -= dt;
  if (p.serveT > 0) p.serveT -= dt;
  switch (p.state) {
    case 'talk': {
      // Talking (0.71): until the time is up, the other walks off, rain starts or it gets late
      const q = p.talk && ctx.byId && ctx.byId.get(p.talk.with);
      p.timer -= dt;
      p.phase = (p.phase + dt * 4) % (Math.PI * 2);
      if (q && q.state === 'talk' && p.timer > 0 && !rainy(ctx) && awakeAt(p, ctx)) return;
      p.talk = null;
      p.action = 'walk';
      p.state = p.goal && p.path ? 'walk' : 'idle';
      if (p.state === 'idle') decide(p, ctx);
      return;
    }
    case 'ride':
      p.rideT += dt;
      return;
    case 'sick':
      // Taken ill (0.76): sitting at the side of the road until the ambulance comes; one that never comes, they get up
      p.timer -= dt;
      if (p.timer > 0) return;
      p.state = 'idle'; p.action = 'stand'; p.lift = 0; p.recovered = (p.recovered || 0) + 1;
      decide(p, ctx);
      return;
    case 'lost':
      // Lost (0.88): looking about, now and then waving, until found; with nobody coming, on their own way home
      p.timer -= dt;
      p.lookT = (p.lookT || 0) + dt;
      if (p.lookT > 4) { p.lookT = 0; p.waveT = 1.2; p.heading += Math.PI * 0.6; }
      if (p.timer > 0) return;
      p.state = 'idle'; p.action = 'stand'; p.lostEnd = 'own';
      {
        const h = p.home && ctx.places.get(p.home);
        if (h && h.spots.home && !h.burning && goTo(p, h, 'home', 0, ctx)) return;
      }
      decide(p, ctx);
      return;
    case 'march':
      // Marching in file (0.88): stepMarch moves them
      return;
    case 'pause':
      p.timer -= dt;
      if (p.timer <= 0) { p.state = 'idle'; decide(p, ctx); }
      return;
    case 'idle':
      decide(p, ctx);
      return;
    case 'inside': {
      // Back out of the clinic after the ambulance brought them (0.76), and home
      if (p.care) {
        p.timer -= dt;
        if (p.timer > 0) return;
        p.care = false; p.visible = true; p.lift = 0; p.action = 'stand'; p.state = 'idle';
        const h = p.home && ctx.places.get(p.home);
        if (h && h.spots.home && !h.burning && goTo(p, h, 'home', 0, ctx)) return;
        decide(p, ctx);
        return;
      }
      // Out of town for the night (0.77): back in once up and about
      if (p.away === 'out') {
        p.timer -= dt;
        if (p.timer > 0) return;
        if (!awakeAt(p, ctx)) { p.timer = 20; return; }
        p.away = null; p.visible = true; p.state = 'idle'; p.action = 'stand';
        decide(p, ctx);
        return;
      }
      const atHome = p.goal && p.goal.act === 'home';
      if (p.goal && !ctx.places.has(p.goal.place)) { p.goal = null; p.state = 'idle'; p.visible = true; decide(p, ctx); return; }
      p.timer -= dt;
      if (p.timer > 0) return;
      // A guest goes on when the visit is over (0.87)
      if (atHome && p.goal.place !== p.home) { leave(p, ctx, 'guest'); return; }
      // On their birthday evening a person stays home for the party (0.87)
      if (atHome && partyNow(p, ctx)) { p.timer = stay(ctx, 8, 20, 1); return; }
      if (atHome) {
        const awake = awakeAt(p, ctx);
        const keep = !awake || (rainy(ctx) && p.rng() < 0.5);
        let u;
        if (keep) { p.timer = stay(ctx, 5 + (u = p.rng()) * 10, 15 + u * 30, 1); return; }
        p.trips = 0;
        p.carry = !p.child && p.rng() < 0.3 ? 'letter' : null;
        leave(p, ctx, 'home');
        takeAlong(p, ctx);
      } else if (p.goal && p.goal.act === 'work') {
        // Out for lunch once a working day (0.70)
        if (lunchTime(p, ctx)) { goToLunch(p, ctx); return; }
        // At work until the shift ends, with now and then a break outside
        if (workTime(p, ctx) && p.rng() < 0.85) { const u = p.rng(); p.timer = stay(ctx, 10 + u * 10, 30 + u * 30, 2); return; }
        leave(p, ctx, 'work');
      } else if (p.goal && p.goal.act === 'school') {
        // In class until school is out (or night falls)
        if (schoolTime(p, ctx)) { const u = p.rng(); p.timer = stay(ctx, 5 + u * 5, 20 + u * 20, 1); return; }
        leave(p, ctx, 'school');
      } else if (p.goal && p.goal.act === 'portal') {
        hop(p, ctx);
      } else {
        // Now and then the shop sells flowers instead (0.27); lunch is eaten there, nothing is carried back to work
        p.shops = (p.shops || 0) + 1;
        if (!p.carry && !p.lunch) p.carry = chance(p, 'flowers', p.shops) < flowerOdds(ctx) ? 'flowers' : 'bag';
        leave(p, ctx, 'shop');
      }
      return;
    }
    case 'do': {
      if (!p.goal || !ctx.places.has(p.goal.place)) { release(p, ctx.places); p.goal = null; p.lift = 0; p.state = 'idle'; decide(p, ctx); return; }
      p.timer -= dt;
      // At work in the open the tools move (0.53)
      if (p.goal.act === 'work') {
        p.phase = (p.phase + dt * 5) % (Math.PI * 2);
        if (p.timer > 0 && workTime(p, ctx)) return;
        if (p.job === 'mail') p.carry = null;
        if (lunchTime(p, ctx)) { goToLunch(p, ctx); return; }
        // On rounds they go straight on to the next place; elsewhere they stay on or take a break
        leave(p, ctx, onRounds(p) || (workTime(p, ctx) && p.rng() < 0.6) ? undefined : 'work');
        return;
      }
      // In line, at a counter, or side by side with someone they know (0.72)
      if (p.goal.act === 'queue') { stepLine(p, dt, ctx); return; }
      if (p.goal.act === 'shop') { stepCounter(p, dt, ctx); return; }
      // At a festival (0.87): cheering now and then, until it ends
      if (p.goal.act === 'festival') {
        p.phase = (p.phase + dt * 3) % (Math.PI * 2);
        if (p.waveT <= 0 && chance(p, 'cheer', Math.floor((ctx.now || 0) / 3)) < 0.06) p.waveT = 1.2;
        if (!ctx.festival && p.timer > 0) p.timer = 0;
      }
      if (p.nb) keepChat(p, dt, ctx);
      // Time to go home: get up from the bench or leave the stop early
      // Rain or snow sends people fishing home early
      // Rain sends people away from the bench too (0.75), not only from the water and the sights
      const gone = OUTDOOR.includes(p.goal.act) && rainy(ctx);
      if (gone && p.timer > 0) p.rainedOff = (p.rainedOff || 0) + 1;
      if (p.timer > 0 && !(p.goal.act !== 'post' && !awakeAt(p, ctx)) && !gone) return;
      const act = p.goal.act;
      if (act === 'post') p.carry = null;
      // A good catch is carried home (0.27)
      if (act === 'fish' && !p.carry && p.timer <= 0) { p.catches = (p.catches || 0) + 1; if (chance(p, 'fish', p.catches) < 0.6) p.carry = 'fish'; }
      leave(p, ctx, act);
      return;
    }
    case 'walk': {
      // Walking off for the night (0.77): with the world changed, think again
      if (p.away === 'going') { if (p.ver !== ctx.ver) { p.away = null; p.state = 'idle'; decide(p, ctx); return; } }
      // The world changed (a part, a road, water): find the way again
      else if (!p.goal || !ctx.places.has(p.goal.place) || !ctx.places.get(p.goal.place).spots[p.goal.act]) { release(p, ctx.places); p.goal = null; p.state = 'idle'; decide(p, ctx); return; }
      else if (p.ver !== ctx.ver) {
        const pl = ctx.places.get(p.goal.place), g = p.goal;
        const i = g.i < pl.spots[g.act].length ? g.i : freeSpot(pl, g.act, p.id);
        release(p, ctx.places);
        p.goal = null;
        if (i < 0 || !goTo(p, pl, g.act, i, ctx)) { p.state = 'idle'; decide(p, ctx); }
        return;
      }
      // Walking together (0.71): at the slower one's pace, and wait when the other has fallen behind
      const mate = togetherWith(p, ctx);
      if (mate) {
        // The one nearer the end of the way waits once the other is a step behind, until they are side by side
        // again; never on a road, and not for long (a car or a curb can keep the other back)
        const gap = Math.hypot(mate.x - p.x, mate.z - p.z);
        const toEnd = q => { const e = q.path[q.path.length - 1]; return Math.hypot(e[0] - q.x, e[1] - q.z); };
        const ahead = mate.path && toEnd(p) < toEnd(mate) - 0.05;
        if (ahead && !ctx.roadAt(Math.floor(p.x), Math.floor(p.z)) && (gap > 0.6 || (p.waitMate > 0 && gap > 0.25))) {
          p.waitMate = (p.waitMate || 0) + dt;
          if (p.waitMate < 5) { p.action = 'stand'; return; }
          // Waited long enough: each goes on alone
          p.with = null; if (mate.with === p.id) mate.with = null;
        }
        if (p.waitMate < 5) p.waitMate = 0;
      } else p.waitMate = 0;
      // Rain on the way to a bench, the water or a sight (0.75): think again, usually home or a shop
      if (p.goal && OUTDOOR.includes(p.goal.act) && rainy(ctx) && !p.with) {
        const act = p.goal.act;
        release(p, ctx.places); p.goal = null; p.path = null; p.state = 'idle';
        p.replans = (p.replans || 0) + 1;
        decide(p, ctx, act);
        return;
      }
      // In the weather (0.75): hurrying in the rain without an umbrella, slower in snow and fog
      const wp = weatherPace(p, ctx);
      p.hurry = wp > 1;
      let left = (mate ? Math.min(p.pace * wp, mate.pace * weatherPace(mate, ctx)) : p.pace * wp) * dt;
      while (left > 0 && p.path && p.pi < p.path.length) {
        const [tx, tz] = p.path[p.pi];
        // Before stepping onto a road: wait at the curb while a vehicle is close
        const onRoadNow = ctx.roadAt(Math.floor(p.x), Math.floor(p.z));
        if (!onRoadNow && ctx.roadAt(Math.floor(tx), Math.floor(tz)) && p.pi < p.path.length - 1) {
          // Walking routes (0.73): at a crosswalk with lights, wait for the red light for the road being crossed,
          // and at a level crossing wait while it is closed (looking one step on, for a crosswalk reached over a corner of the road)
          const nx = p.path[p.pi + 1];
          if (!crossNow(p, ctx, Math.floor(tx), Math.floor(tz)) || (nx && ctx.roadAt(Math.floor(nx[0]), Math.floor(nx[1])) && !crossNow(p, ctx, Math.floor(nx[0]), Math.floor(nx[1])))) { if (p.action !== 'stand' || !p.lightWait) p.lightWaits = (p.lightWaits || 0) + 1; p.lightWait = (p.lightWait || 0) + dt; p.action = 'stand'; return; }
          if (!curbClear(tx, tz, ctx.vehicles, p.curbWait)) { p.curbWait += dt; p.action = 'stand'; return; }
        }
        p.lightWait = 0;
        // On the road: stop short of a moving vehicle just ahead and let it go first (a stopped one is holding for them)
        if (onRoadNow && !(p.kerbAt && p.kerbAt[p.pi]) && (p.yieldT || 0) < 6) {
          const wx = tx - p.x, wz = tz - p.z;
          // (0.73) but not one coming straight at them, which holds for them: standing still there only keeps both on the road
          if (ctx.vehicles.some(v => { const vx = v.x - p.x, vz = v.z - p.z; return v.v > 0.05 && Math.hypot(vx, vz) < 1.3 && vx * wx + vz * wz > 0 && !facing(v, p); })) { p.yieldT = (p.yieldT || 0) + dt; p.action = 'stand'; return; }
        }
        if (!onRoadNow) p.yieldT = 0;
        p.curbWait = 0;
        p.kerb = !!(p.kerbAt && p.kerbAt[p.pi]);
        p.action = 'walk';
        const dx = tx - p.x, dz = tz - p.z, dd = Math.hypot(dx, dz);
        if (dd > 1e-6) p.heading = Math.atan2(dx, dz);
        if (dd <= left) { p.x = tx; p.z = tz; left -= dd; p.pi++; countWay(p, ctx); }
        else { p.x += (dx / dd) * left; p.z += (dz / dd) * left; left = 0; }
      }
      p.phase = (p.phase + p.pace * wp * dt * 14) % (Math.PI * 2);
      if (p.pi >= p.path.length) arrive(p, ctx);
      return;
    }
  }
}

// A child's hips are lower than a grown-up's (0.21 against 0.32), and seats are set at a grown-up's hips (0.88):
// a sitting child is raised by the difference, so they sit on the seat and not inside it. Sitting on the ground
// (lift below 0) shrinks to a child's size instead.
export const CHILD_SEAT = 0.11;
export function sitLift(child, action, lift) {
  if (!child || action !== 'sit') return lift;
  return lift >= 0 ? lift + CHILD_SEAT : lift * 0.65;
}
// Where a person is drawn
export function personPose(p) {
  // Side by side when walking together (0.71): each a little to their own side of the path
  let x = p.x, z = p.z;
  if (p.side && p.with && p.state === 'walk') { x += Math.cos(p.heading) * p.side; z -= Math.sin(p.heading) * p.side; }
  return { x, z, heading: p.heading, y: sitLift(p.child, p.action, p.lift), visible: p.visible, action: p.action, carry: p.carry, phase: p.phase, umbrella: !!p.umbrella, wave: p.waveT > 0, talking: (p.state === 'talk' && !!p.talk && !p.talk.listen) || !!p.talkNow || p.serveT > 0 };
}

// ---- People and places (0.72) ----
// The nearest shop is full or has a line: often wait in line there rather than walk on to one much farther away.
// The odds come from a hash, so a person's own stream draws what it drew before.
function lineUp(p, ctx, cands) {
  let near = null, nd = Infinity;
  for (const pl of ctx.places.values()) {
    if (!pl.spots.shop || !pl.spots.queue || (p.goal && p.goal.place === pl.id) || p.lastWork === pl.id) continue;
    const d = Math.hypot(pl.cx - p.x, pl.cz - p.z);
    if (d < nd - 1e-9) { nd = d; near = pl; }
  }
  if (!near || (!lineOf(near, p.id) && freeSpot(near, 'shop', p.id) >= 0)) return false;
  if (cands.length && cands[0][0] < nd + 3) return false;
  const k = near.users.queue.indexOf(null);
  if (k < 0) return false;
  p.lineTries = (p.lineTries || 0) + 1;
  if (chance(p, 'line', p.lineTries) >= (rainy(ctx) ? 0.35 : 0.8)) return false;
  p.qLeft = null;
  return goTo(p, near, 'queue', k, ctx);
}
// One step in line: move up when the place in front is free, go in at the front when there is room, give up when
// it takes too long, it rains hard or it is time to go home
function stepLine(p, dt, ctx) {
  const pl = ctx.places.get(p.goal.place), k = p.goal.i;
  if (!pl.spots.queue || k >= pl.spots.queue.length || !pl.spots.shop) { p.qLeft = null; leave(p, ctx, 'shop'); return; }
  p.qLeft -= dt;
  p.timer = p.qLeft;
  if (p.nb) keepChat(p, dt, ctx);
  if (p.qLeft <= 0 || !awakeAt(p, ctx) || (rainy(ctx) && p.qLeft < 10)) {
    p.qLeft = null; p.gaveUp = (p.gaveUp || 0) + 1;
    leave(p, ctx, 'shop');
    return;
  }
  if (k > 0) {
    if (pl.users.queue[k - 1] === null) { p.nb = null; goTo(p, pl, 'queue', k - 1, ctx); }
    return;
  }
  const i = freeSpot(pl, 'shop', p.id);
  if (i >= 0) { p.nb = null; p.inLine = (p.inLine || 0) + 1; const left = p.qLeft; p.qLeft = null; if (!goTo(p, pl, 'shop', i, ctx)) p.qLeft = left; }
}
// The keeper at a place: someone at work there, in the open
function keeperAt(pl, ctx) {
  for (const q of ctx.people || []) if (q.state === 'do' && q.goal && q.goal.place === pl.id && q.goal.act === 'work') return q;
  return null;
}
const keptHere = (pl, ctx) => {
  if (!pl.jobs.length) return false;
  if (!ctx.jobsHere) { ctx.jobsHere = new Set(); for (const q of ctx.people || []) if (q.job) ctx.jobsHere.add(q.job); }
  return pl.jobs.some(j => ctx.jobsHere.has(j));
};
// One step at a counter: first come first served while the keeper is there; they take turns talking
function stepCounter(p, dt, ctx) {
  const pl = ctx.places.get(p.goal.place);
  if (!pl.spots.shop || !pl.spots.shop[p.goal.i]) { leave(p, ctx, 'shop'); return; }
  p.timer -= dt;
  // A stall nobody in the scene could keep is self-service: people take their turn and buy without a keeper
  const kept = keptHere(pl, ctx);
  const keeper = kept ? keeperAt(pl, ctx) : null;
  const atCounter = q => q && q.state === 'do' && q.goal && q.goal.place === pl.id && q.goal.act === 'shop';
  if (!atCounter(ctx.byId && ctx.byId.get(pl.serving))) {
    pl.serving = null;
    let first = null;
    for (const us of pl.users.shop) for (const id of us) {
      const q = ctx.byId && ctx.byId.get(id);
      if (atCounter(q) && (!first || q.counterAt < first.counterAt || (q.counterAt === first.counterAt && q.id < first.id))) first = q;
    }
    if (first && (keeper || !kept)) pl.serving = first.id;
  }
  if (pl.serving !== p.id) {
    p.talkNow = false;
    if (p.timer <= 0 || !awakeAt(p, ctx) || rainy(ctx)) { p.gaveUp = (p.gaveUp || 0) + 1; leave(p, ctx, 'shop'); }
    return;
  }
  p.served += dt;
  p.phase = (p.phase + dt * 4) % (Math.PI * 2);
  const mine = Math.sin(p.served * 1.6) > 0;
  p.talkNow = !!keeper && mine;
  if (keeper) keeper.serveT = mine ? 0 : 0.25;
  if (p.served < p.serveFor) return;
  if (keeper) keeper.serveT = 0;
  p.shops = (p.shops || 0) + 1;
  p.bought = (p.bought || 0) + 1;
  if (!p.carry && !p.lunch) p.carry = chance(p, 'flowers', p.shops) < flowerOdds(ctx) ? 'flowers' : 'bag';
  leave(p, ctx, 'shop');
}
// A bench where someone they know sits pulls them closer; one where only strangers sit pushes them away
export function benchPull(p, pl, ctx) {
  let known = false, other = false;
  for (const id of pl.users.sit || []) {
    if (id === null || id === p.id) continue;
    const q = ctx.byId && ctx.byId.get(id);
    if (!q) continue;
    other = true;
    if (knows(p, q, homeSizes(ctx), madeOf(ctx))) known = true;
  }
  return known ? -3 : other ? 2.5 : 0;
}
// Just sat down or stepped into line: with someone they know right beside them (on the same bench, or just in front
// or behind in line), both turn a little toward each other and chat, taking turns
function nextTo(p, ctx) {
  p.nb = null;
  const pl = ctx.places.get(p.goal.place), act = p.goal.act, us = pl.users[act];
  for (let j = 0; j < us.length; j++) {
    const id = us[j];
    if (id === null || id === p.id || Array.isArray(id) || (act === 'queue' && Math.abs(j - p.goal.i) !== 1)) continue;
    const q = ctx.byId && ctx.byId.get(id);
    if (!q || q.state !== 'do' || !q.goal || q.goal.place !== pl.id || q.goal.act !== act || q.nb) continue;
    if (Math.hypot(q.x - p.x, q.z - p.z) > 1 || !knows(p, q, homeSizes(ctx), madeOf(ctx))) continue;
    p.nb = q.id; q.nb = p.id;
    p.chatT = q.chatT = 0;
    p.chatSide = p.id < q.id ? 0 : 1; q.chatSide = 1 - p.chatSide;
    p.waveT = q.waveT = 1.2;
    p.chats = (p.chats || 0) + 1; q.chats = (q.chats || 0) + 1;
    for (const [a, b] of [[p, q], [q, p]]) {
      const to = Math.atan2(b.x - a.x, b.z - a.z);
      let d = to - a.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      a.heading += Math.max(-0.5, Math.min(0.5, d));
    }
    // On a bench they get up at about the same time
    if (act === 'sit') { const t = (p.timer + q.timer) / 2; p.timer = q.timer = t; }
    return;
  }
}
function dropChat(p, ctx) {
  if (!p.nb) return;
  const q = ctx.byId && ctx.byId.get(p.nb);
  if (q && q.nb === p.id) { q.nb = null; q.talkNow = false; }
  p.nb = null;
}
function keepChat(p, dt, ctx) {
  const q = ctx.byId && ctx.byId.get(p.nb);
  if (!q || q.nb !== p.id || q.state !== 'do' || !q.goal || !p.goal || q.goal.place !== p.goal.place || q.goal.act !== p.goal.act || rainy(ctx)) { p.nb = null; p.talkNow = false; return; }
  p.chatT += dt;
  p.phase = (p.phase + dt * 4) % (Math.PI * 2);
  p.talkNow = Math.floor(p.chatT / 3) % 2 === p.chatSide;
}

// ---- People together (0.71) ----
const pairKey = (a, b) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);
export const FRIEND_SHARE = 0.2;
// A home with many people (everyone placed nearby counts the nearest house as home) holds several families of up
// to four: which one a person is in comes from a hash of their id. sizes: Map of home id -> people living there.
export const FAMILY_MOST = 4;
export function familyOf(p, sizes) {
  const n = sizes && p.home ? sizes.get(p.home) || 1 : 1;
  const k = Math.max(1, Math.ceil(n / FAMILY_MOST));
  return `${p.home}#${k > 1 ? hashString(`family|${p.id}`) % k : 0}`;
}
const homeSizes = ctx => {
  if (ctx.homeSizes) return ctx.homeSizes;
  const m = new Map();
  for (const p of ctx.people || []) if (p.home) m.set(p.home, (m.get(p.home) || 0) + 1);
  return (ctx.homeSizes = m);
};
// How two people know each other: 'family' (the same family at home), 'work' (they have worked at the same place),
// 'friend' (about one pair in five, from a hash of the two ids) or null for strangers
export function knows(a, b, sizes, made) {
  if (!a || !b || a === b) return null;
  if (a.home && a.home === b.home && familyOf(a, sizes) === familyOf(b, sizes)) return 'family';
  if (a.job && b.job && a.lastWork && a.lastWork === b.lastWork) return 'work';
  // Friends made on the way (0.87)
  if (made && made.has(pairKey(a, b))) return 'friend';
  return hashString(`friend|${pairKey(a, b)}`) / 4294967296 < FRIEND_SHARE ? 'friend' : null;
}
const TALK_SHARE = { family: 0.3, friend: 0.55, work: 0.4 };
const TOGETHER_ACTS = new Set(['shop', 'sit', 'visit', 'fish', 'wait', 'portal']);
// In a hurry: on the way to work or school, out for lunch, due at work or school, or due home
const busy = (p, ctx) => !!(p.goal && (p.goal.act === 'work' || p.goal.act === 'school')) || !!p.lunch || workTime(p, ctx) || schoolTime(p, ctx) || !awakeAt(p, ctx);
// The person this one is walking with, while both walk to the same place
function togetherWith(p, ctx) {
  if (!p.with || !ctx.byId) return null;
  const q = ctx.byId.get(p.with);
  return q && q.with === p.id && q.state === 'walk' && q.goal && p.goal && q.goal.place === p.goal.place ? q : null;
}
// Leaving home: now and then someone else at home comes along (one draw a trip, from a hash)
function takeAlong(p, ctx) {
  if (p.state !== 'walk' || !p.goal || !TOGETHER_ACTS.has(p.goal.act) || !ctx.people) return;
  p.outs = (p.outs || 0) + 1;
  const sizes = homeSizes(ctx), fam = familyOf(p, sizes);
  const mates = ctx.people.filter(q => q !== p && q.home && q.home === p.home && familyOf(q, sizes) === fam && !q.with && q.state === 'inside' && q.goal && q.goal.act === 'home'
    && awakeAt(q, ctx) && !workTime(q, ctx) && !schoolTime(q, ctx)).sort((a, b) => (a.id < b.id ? -1 : 1));
  if (!mates.length) return;
  const q = mates[Math.floor(chance(p, 'mate', p.outs) * mates.length)];
  const odds = (p.child || q.child ? 0.5 : 0.3) * (ctx.weekend ? 1.6 : 1) * (rainy(ctx) ? 0.4 : 1);
  if (chance(p, 'together', p.outs) >= odds) return;
  const pl = ctx.places.get(p.goal.place);
  const i = freeSpot(pl, p.goal.act, q.id);
  if (i < 0) return;
  const back = { x: q.x, z: q.z, goal: q.goal };
  stepOut(q, ctx);
  if (!goTo(q, pl, p.goal.act, i, ctx)) { goTo(q, ctx.places.get(back.goal.place), 'home', back.goal.i, ctx); return; }
  q.trips = 0;
  q.carry = null;
  q.exitAt = null;
  // Start from the same door, side by side
  q.path[0] = p.path[0].slice();
  pairUp(p, q);
}
function pairUp(p, q) {
  p.with = q.id; q.with = p.id;
  const s = p.id < q.id ? 0.17 : -0.17;
  p.side = s; q.side = -s;
}
// Leaving a place that the two came to together: if this one heads home and the other is still there and lives
// there too, both go home together; otherwise they go their own ways
function homeTogether(p, from, ctx) {
  const q = ctx.byId && ctx.byId.get(p.with);
  const ok = q && q.with === p.id && from && q.goal && q.goal.place === from && (q.state === 'inside' || q.state === 'do')
    && p.state === 'walk' && p.goal && p.goal.act === 'home' && q.home === p.home && awakeAt(q, ctx);
  if (!ok) { if (q && q.with === p.id) q.with = null; p.with = null; return; }
  const home = ctx.places.get(p.goal.place);
  const i = freeSpot(home, 'home', q.id);
  stepOut(q, ctx);
  if (i < 0 || !goTo(q, home, 'home', i, ctx)) { q.with = null; p.with = null; if (q.state === 'idle') decide(q, ctx); return; }
  q.path[0] = p.path[0].slice();
}
// Two who know each other pass: a wave, and often a talk. Call once a step, after every person has stepped.
// ctx.now is the time in seconds on the screen; the same two meet again only after a minute.
export function stepTogether(people, ctx) {
  const now = ctx.now || 0;
  const walkers = people.filter(p => p.visible && p.state === 'walk' && !p.bus && !ctx.roadAt(Math.floor(p.x), Math.floor(p.z)));
  if (walkers.length < 2) return;
  const cell = p => Math.floor(p.x / 1.5) * 65536 + Math.floor(p.z / 1.5);
  const grid = new Map();
  for (const p of walkers) { const k = cell(p); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
  walkers.sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const p of walkers) {
    if (p.state !== 'walk') continue;
    const cx = Math.floor(p.x / 1.5), cz = Math.floor(p.z / 1.5);
    for (let dx = -1; dx <= 1 && p.state === 'walk'; dx++) for (let dz = -1; dz <= 1 && p.state === 'walk'; dz++) {
      const here = grid.get((cx + dx) * 65536 + cz + dz);
      if (!here) continue;
      for (const q of here) {
        if (q.id <= p.id || q.state !== 'walk' || p.with === q.id) continue;
        if (Math.hypot(q.x - p.x, q.z - p.z) > 1.1) continue;
        p.seen = p.seen || {}; q.seen = q.seen || {};
        if (now - (p.seen[q.id] ?? -Infinity) < 60) continue;
        p.seen[q.id] = now; q.seen[p.id] = now;
        if (Object.keys(p.seen).length > 24) for (const k of Object.keys(p.seen)) if (now - p.seen[k] >= 60) delete p.seen[k];
        if (Object.keys(q.seen).length > 24) for (const k of Object.keys(q.seen)) if (now - q.seen[k] >= 60) delete q.seen[k];
        const k = knows(p, q, homeSizes(ctx), madeOf(ctx));
        // Strangers who keep passing each other become friends (0.87)
        if (!k) { if (ctx.social && befriend(p, q, ctx)) break; continue; }
        meet(p, q, k, ctx);
        break;
      }
    }
  }
}
function meet(p, q, kind, ctx) {
  p.meets = (p.meets || 0) + 1; q.meets = (q.meets || 0) + 1;
  p.waveT = q.waveT = 1.4;
  const n = p.meets + q.meets;
  const roll = hashString(`talk|${pairKey(p, q)}|${n}`) / 4294967296;
  if (busy(p, ctx) || busy(q, ctx) || rainy(ctx) || roll >= TALK_SHARE[kind]) return;
  const h = hashString(`talkfor|${pairKey(p, q)}|${n}`) / 4294967296;
  const t = stay(ctx, 6 + h * 10, 4 + h * 10, 3);
  const face = (a, b) => { a.heading = Math.atan2(b.x - a.x, b.z - a.z); };
  for (const [a, b] of [[p, q], [q, p]]) {
    a.state = 'talk'; a.timer = t; a.action = 'talk'; a.talk = { with: b.id }; face(a, b);
    a.talks = (a.talks || 0) + 1;
    // Someone walking with them waits too, and listens
    const m = togetherWith(a, ctx);
    if (m && m.state === 'walk') { m.state = 'talk'; m.timer = t; m.action = 'stand'; m.talk = { with: a.id, listen: true }; face(m, b); }
  }
  // They take turns: one speaks while the other listens
  q.phase = (p.phase + Math.PI) % (Math.PI * 2);
}

// Bus stops: where a stop sits beside edge e, as a distance along it (the bus's center stops there), or null.
export function stopAlong(e, pl) {
  const s = (pl.cx - e.from.x) * e.dx + (pl.cz - e.from.z) * e.dz;
  if (s < 0.6 || s > e.len - 0.6) return null;
  const lane = lanePoint(e, s);
  const cx = e.from.x + e.dx * s, cz = e.from.z + e.dz * s;
  const side = (pl.cx - cx) * (lane.x - cx) + (pl.cz - cz) * (lane.z - cz);
  if (side <= 0) return null;
  const off = Math.hypot(pl.cx - cx, pl.cz - cz);
  return off <= e.width / 2 + 1.7 ? s : null;
}

// Does rider r get off at stop stId? At their own stop after a short ride; after a long ride at any stop
// (the bus's route may never pass their stop on the right side).
function wantsOff(r, stId, ctx) {
  if (r.change) return r.change === stId;
  // Riding somewhere (0.74): off at the stop nearest the place, or after a long ride at one nearer to it than where
  // they got on; after a very long ride anywhere
  if (r.onward) {
    if (stId === r.onward.to) return r.rideT >= 4;
    if (r.rideT >= RIDE_MOST && stId !== r.rideFrom) return true;
    if (r.rideT < 40) return false;
    const dest = ctx.places.get(r.onward.place), st = ctx.places.get(stId), from = ctx.places.get(r.rideFrom);
    if (!dest || !st) return true;
    return !from || Math.hypot(st.cx - dest.cx, st.cz - dest.cz) < Math.hypot(from.cx - dest.cx, from.cz - dest.cz) - 4;
  }
  if (r.rideTo === stId) return r.rideT >= (r.rideFrom === stId ? 25 : 6);
  return r.rideT >= (stId === r.rideFrom ? 90 : 40);
}

// Bus lines (0.88). With three bus stops or more, the stops are joined into lines: with one bus, or three or four
// stops, a single loop through them all; with more buses and stops, the stop nearest the middle of them all is the
// hub, the others are shared out by their direction from it, and each line runs from the hub round its own stops
// and back. Buses take the lines in turn (by id). A bus on a line drives from stop to stop in order along the
// shortest way, stopping where someone waits or a rider gets off, and passes stops that are not on its line.
// Someone going far gets on a bus whose line stops near where they are going; one whose line does not, but passes the
// hub, takes them there to change to the line that does. Scenes with fewer than three stops keep buses as before.
const linesMade = new WeakMap();
export function busLines(ctx, busIds) {
  const stops = [...ctx.places.values()].filter(pl => pl.spots.wait).sort((a, b) => (a.id < b.id ? -1 : 1));
  const key = `${ctx.ver}|${busIds.join(',')}|${stops.map(s => s.id).join(',')}`;
  const had = linesMade.get(ctx.places);
  if (had && had.key === key) return had.lines;
  let lines = [];
  if (stops.length >= 3 && busIds.length) {
    const mx = stops.reduce((a, s) => a + s.cx, 0) / stops.length, mz = stops.reduce((a, s) => a + s.cz, 0) / stops.length;
    const hub = stops.reduce((b, s) => (Math.hypot(s.cx - mx, s.cz - mz) < Math.hypot(b.cx - mx, b.cz - mz) - 1e-9 ? s : b), stops[0]);
    const rest = stops.filter(s => s !== hub);
    const n = busIds.length >= 2 && rest.length >= 4 ? Math.min(busIds.length, Math.floor(rest.length / 2), 4) : 1;
    const tour = (from, list) => { const out = [], left = [...list]; let at = from; while (left.length) { let k = 0; for (let i = 1; i < left.length; i++) if (Math.hypot(left[i].cx - at.cx, left[i].cz - at.cz) < Math.hypot(left[k].cx - at.cx, left[k].cz - at.cz) - 1e-9) k = i; at = left.splice(k, 1)[0]; out.push(at); } return out; };
    if (n === 1) lines = [{ id: 1, hub: hub.id, stops: [hub, ...tour(hub, rest)].map(s => s.id) }];
    else {
      const ang = s => Math.atan2(s.cz - hub.cz, s.cx - hub.cx);
      const byAng = [...rest].sort((a, b) => ang(a) - ang(b) || (a.id < b.id ? -1 : 1));
      for (let k = 0; k < n; k++) {
        const part = byAng.slice(Math.round(k * byAng.length / n), Math.round((k + 1) * byAng.length / n));
        lines.push({ id: k + 1, hub: hub.id, stops: [hub, ...tour(hub, part)].map(s => s.id) });
      }
    }
    lines.forEach(l => { l.buses = busIds.filter((_, i) => i % lines.length === l.id - 1); });
  }
  linesMade.set(ctx.places, { key, lines });
  return lines;
}
const busLineOf = (lines, busId) => lines.find(l => l.buses.includes(busId)) || null;
// Steer a bus on its line toward its next stop, once on each road; true when the stop is beside this road ahead
function steerLine(m, line, ctx) {
  const n = line.stops.length;
  for (let tries = 0; tries < n; tries++) {
    const st = ctx.places.get(line.stops[(m.lineAt || 0) % n]);
    if (!st) { m.lineAt = (m.lineAt || 0) + 1; continue; }
    const s = stopAlong(m.edge, st);
    // Gone past it: on to the next
    if (s !== null && s < m.t - 0.2 && m.lineStop !== st.id) { m.lineAt = (m.lineAt || 0) + 1; m.lineGoals = null; continue; }
    if (s !== null) return st;
    if (!ctx.edges) return st;
    if (!m.lineGoals || m.lineGoalsFor !== st.id) { m.lineGoals = new Set(ctx.edges.filter(e => stopAlong(e, st) !== null)); m.lineGoalsFor = st.id; m.lineSteered = null; }
    if (!m.lineGoals.size) { m.lineAt = (m.lineAt || 0) + 1; m.lineGoals = null; continue; }
    if (m.lineSteered !== m.edge && m.next && m.next.from === m.edge.to) {
      m.lineSteered = m.edge;
      const path = routeTo(m.edge, m.lineGoals);
      if (!path) { m.lineAt = (m.lineAt || 0) + 1; m.lineGoals = null; continue; }
      m.next = path[0];
      if (path[1]) m.next2 = path[1];
      else if (m.next2 && m.next2.from !== m.next.to) m.next2 = m.next.to.edges.find(o => o !== m.next.reverse) || m.next.reverse || m.next;
    }
    return st;
  }
  return null;
}

// One step of the bus stops. buses: [{ id, m, x, z }]; returns nothing, sets m.busHold (a t on the bus's edge) or null.
export function stepBuses(buses, people, dt, ctx) {
  const allStops = [...ctx.places.values()].filter(pl => pl.spots.wait);
  const lines = busLines(ctx, buses.map(b => b.id).sort());
  for (const b of buses) {
    const m = b.m;
    m.riders = m.riders || [];
    m.busHold = null;
    const line = lines.length ? busLineOf(lines, b.id) : null;
    m.line = line ? line.id : null;
    const stops = line ? allStops.filter(s => line.stops.includes(s.id)) : allStops;
    // A bus that has stood still a while on its way (held up at a crossing it cannot get out of) leaves its line's way
    // for a while and takes another road out, so buses on lines never wait on each other round a block for good
    if (line && !(m.dwell > 0)) {
      m.stillT = m.v < 0.05 && !Number.isFinite(m.busHold) ? (m.stillT || 0) + dt : 0;
      if (m.lineRest > 0) m.lineRest -= dt;
      else if (m.stillT > 12 && m.commit !== m.edge && m.next) {
        const outs = m.edge.to.edges.filter(o => o !== m.edge.reverse && o !== m.next);
        if (outs.length) {
          const alt = outs[0];
          m.next = alt; m.next2 = alt.to.edges.find(o => o !== alt.reverse) || alt.reverse || alt;
          m.lineRest = 30; m.lineSteered = m.edge; m.stillT = 0; m.detours = (m.detours || 0) + 1;
        }
      } else steerLine(m, line, ctx);
    }
    if (m.dwell > 0) {
      m.dwell -= dt;
      m.busHold = m.t;
      if (m.dwell <= 0) { m.lastStop = m.busStop; m.busStop = null; m.busHold = null; }
      continue;
    }
    if (m.lastStop) {
      const ls = ctx.places.get(m.lastStop);
      if (!ls || Math.hypot(ls.cx - b.x, ls.cz - b.z) > 4) m.lastStop = null;
    }
    let target = null, ts = Infinity;
    for (const st of stops) {
      if (st.id === m.lastStop) continue;
      const s = stopAlong(m.edge, st);
      if (s === null) continue;
      const needed = m.busStop === st.id || (s - m.t) >= (m.v * m.v) / (2 * 2.0) + 0.15;
      if (!needed || s < m.t - 0.15) continue;
      const waiting = people.some(p => p.state === 'do' && p.goal && p.goal.place === st.id && p.goal.act === 'wait');
      const off = m.riders.some(id => { const r = ctx.byId.get(id); return r && wantsOff(r, st.id, ctx); });
      if ((waiting && m.riders.length < BUS_SEATS) || off) if (s < ts) { ts = s; target = st; }
    }
    if (!target) { m.busStop = null; continue; }
    m.busStop = target.id;
    if (line && target.id === line.stops[(m.lineAt || 0) % line.stops.length]) m.lineStop = target.id;
    m.busHold = ts;
    if (Math.abs(m.t - ts) < 0.12 && m.v < 0.05) {
      // Doors open: riders for this stop get off, people waiting here get on
      m.dwell = 3;
      const sp = target.spots.wait[Math.min(2, target.spots.wait.length - 1)];
      for (const id of [...m.riders]) {
        const r = ctx.byId.get(id);
        if (!r || !wantsOff(r, target.id, ctx)) continue;
        m.riders.splice(m.riders.indexOf(id), 1);
        r.bus = null; r.rideTo = null; r.goal = null; r.rideMode = null;
        r.x = sp.access[0] + 0.5 + r.ox; r.z = sp.access[1] + 0.5 + r.oz;
        r.visible = true; r.lift = 0; r.state = 'idle'; r.action = 'stand';
        // Changing buses at the hub (0.88): wait there for the line that goes on
        if (r.change === target.id && r.onward) {
          r.change = null; r.changes = (r.changes || 0) + 1;
          const i = freeSpot(target, 'wait', r.id);
          if (i >= 0 && goTo(r, target, 'wait', i, ctx)) continue;
        }
        r.change = null;
        if (!(r.onward && walkOn(r, ctx, true))) decide(r, ctx, 'wait');
      }
      if (line && target.id === line.stops[(m.lineAt || 0) % line.stops.length]) { m.lineAt = (m.lineAt || 0) + 1; m.lineGoals = null; m.lineStop = null; }
      const others = stops.filter(s => s.id !== target.id);
      for (const p of people) {
        if (m.riders.length >= BUS_SEATS) break;
        if (p.state !== 'do' || !p.goal || p.goal.place !== target.id || p.goal.act !== 'wait') continue;
        // On a line (0.88): someone going somewhere takes a bus whose line stops there, or that takes them to the hub to
        // change; they leave a bus whose line does neither for the next one, unless no line goes there
        let change = null;
        if (line && p.onward && !line.stops.includes(p.onward.to)) {
          const goes = lines.filter(l => l.stops.includes(p.onward.to));
          if (goes.length && target.id === line.hub) continue;
          if (goes.length && line.stops.includes(line.hub) && !goes.some(l => l.stops.includes(target.id))) change = line.hub;
          else if (goes.length) continue;
        }
        release(p, ctx.places);
        p.goal = null;
        p.state = 'ride'; p.visible = false; p.bus = b.id; p.rideT = 0; p.rideFrom = target.id; p.rideMode = 'bus';
        p.rideTo = others.length ? others[Math.floor(p.rng() * others.length)].id : target.id;
        if (p.onward) p.rideTo = change || p.onward.to;
        p.change = change;
        p.rides = { ...p.rides, bus: ((p.rides && p.rides.bus) || 0) + 1 };
        m.riders.push(p.id);
      }
    }
  }
}

// Riding (0.74). The stops of a kind: bus stops (places people wait at), or station platforms, piers and terminals.
function stopsFor(mode, ctx) {
  const n = mode === 'bus' ? ctx.buses : mode === 'train' ? ctx.trains : ctx.boats;
  if (!(n > 0)) return [];
  return [...ctx.places.values()].filter(pl => (mode === 'bus' ? pl.spots.wait : pl.board === mode && pl.spots.board));
}
// Going to place pl (spot i for act): by bus, train or boat when the walk to the nearest stop and from the stop
// nearest pl is well under the whole way. Sets p.onward and starts the walk to the stop; false when walking is better.
function rideThere(p, pl, act, i, ctx) {
  if (p.child || p.with || !ctx.walk || act === 'wait' || act === 'board') return false;
  const D = Math.hypot(pl.cx - p.x, pl.cz - p.z);
  if (D < RIDE_FAR) return false;
  let best = null;
  for (const mode of ['bus', 'train', 'boat']) {
    const st = stopsFor(mode, ctx);
    if (st.length < 2) continue;
    const bact = mode === 'bus' ? 'wait' : 'board';
    const near = (x, z, free) => {
      let b = null, bd = Infinity;
      for (const s of st) {
        if (free && freeSpot(s, bact, p.id) < 0) continue;
        const d = Math.hypot(s.cx - x, s.cz - z);
        if (d < bd - 1e-9 || (Math.abs(d - bd) <= 1e-9 && s.id < b.id)) { bd = d; b = s; }
      }
      return b && [b, bd];
    };
    const from = near(p.x, p.z, true), to = near(pl.cx, pl.cz, false);
    if (!from || !to || from[0] === to[0]) continue;
    const walk = from[1] + to[1];
    if (walk <= 0.7 * D && (!best || walk < best.walk)) best = { mode, bact, from: from[0], to: to[0], walk };
  }
  if (!best) return false;
  if (!goTo(p, best.from, best.bact, freeSpot(best.from, best.bact, p.id), ctx)) return false;
  p.onward = { place: pl.id, act, i, mode: best.mode, to: best.to.id };
  return true;
}
// Off the bus, train or boat (or tired of waiting for it): on to the place they were going. false when it is gone.
function walkOn(p, ctx, rode) {
  const o = p.onward;
  p.onward = null;
  const pl = o && ctx.places.get(o.place);
  if (!pl || !pl.spots[o.act]) return false;
  const i = INSIDE[o.act] ? o.i : freeSpot(pl, o.act, p.id);
  if (i < 0 || i >= pl.spots[o.act].length || !goTo(p, pl, o.act, i, ctx)) return false;
  if (rode) p.viaRide = rode === true ? 'yes' : rode;
  return true;
}
// To the airport to fly away (0.74): the nearest terminal with a free place to wait outside it
function toFly(p, ctx) {
  const ts = [...ctx.places.values()].filter(pl => pl.board === 'plane' && pl.spots.board).sort((a, b) => Math.hypot(a.cx - p.x, a.cz - p.z) - Math.hypot(b.cx - p.x, b.cz - p.z) || (a.id < b.id ? -1 : 1));
  for (const t of ts) { const i = freeSpot(t, 'board', p.id); if (i >= 0 && goTo(p, t, 'board', i, ctx)) return true; }
  return false;
}
function boardOn(p, m, id, st, mode, ctx) {
  release(p, ctx.places);
  p.goal = null; p.state = 'ride'; p.visible = false; p.lift = 0; p.bus = id; p.rideMode = mode; p.rideT = 0; p.rideFrom = st.id;
  p.rideTo = p.onward ? p.onward.to : null;
  p.rides = { ...p.rides, [mode]: ((p.rides && p.rides[mode]) || 0) + 1 };
  m.riders.push(p.id);
}
function alight(r, st, ctx) {
  const sp = st.spots.board[0], mode = r.rideMode;
  r.bus = null; r.rideTo = null; r.goal = null; r.rideMode = null;
  r.x = sp.access[0] + 0.5 + r.ox; r.z = sp.access[1] + 0.5 + r.oz;
  r.visible = true; r.lift = 0; r.state = 'idle'; r.action = 'stand';
  if (!(r.onward && walkOn(r, ctx, true))) decide(r, ctx, mode === 'plane' ? 'fly' : 'board');
}
// Riders who have been on longer than most (seconds) get off at the walkable cell nearest (x, z)
function stepOff(m, ctx, x, z, most) {
  for (const rid of [...m.riders]) {
    const r = ctx.byId.get(rid);
    if (r && r.rideT < most) continue;
    m.riders.splice(m.riders.indexOf(rid), 1);
    if (!r) continue;
    const c = nearestWalkable(ctx.walk, x, z);
    r.bus = null; r.rideTo = null; r.rideMode = null; r.goal = null; r.onward = null;
    r.x = c[0] + 0.5; r.z = c[1] + 0.5; r.visible = true; r.lift = 0; r.state = 'idle'; r.action = 'stand';
    decide(r, ctx, 'board');
  }
}
// At a stop: riders who want to get off do, then people waiting there get on, up to the seats
function exchange(m, id, st, mode, ctx, seats, off) {
  m.riders = m.riders || [];
  for (const rid of [...m.riders]) {
    const r = ctx.byId.get(rid);
    if (r && !off(r)) continue;
    m.riders.splice(m.riders.indexOf(rid), 1);
    if (r) alight(r, st, ctx);
  }
  for (const p of ctx.people) {
    if (m.riders.length >= seats) break;
    if (p.state === 'do' && p.goal && p.goal.place === st.id && p.goal.act === 'board') boardOn(p, m, id, st, mode, ctx);
  }
}
// Trains (0.74): at every station they stop at, riders get off and people waiting on the platform get on.
// trains: [{ id, m }] with m.dwell and m.served (the station's id) from stepTrains.
export function stepTrainRiders(trains, ctx) {
  for (const t of trains) {
    const m = t.m;
    // A train that has not stopped at a station for a long while (it runs round a loop): riders who have been on it
    // longer than the longest ride step off beside the track the next time it stands still
    if (m.riders && m.riders.length && m.v < 0.05 && Number.isFinite(t.x)) stepOff(m, ctx, t.x, t.z, RIDE_MOST);
    if (!(m.dwell > 0) || !m.served || m.exchanged === m.servedOdo) continue;
    m.exchanged = m.servedOdo;
    const st = ctx.places.get(m.served);
    if (st && st.board === 'train') exchange(m, t.id, st, 'train', ctx, TRAIN_SEATS, r => wantsOff(r, st.id, ctx));
  }
}
// Boats (0.74): a ferry or steamer calls at the nearest pier where someone waits or a rider wants off, stops at
// its landing for a few seconds while people get off and on, then goes on its way. boats: [{ id, m }] with the
// ship's x, z and route; routeTo(x, z, tx, tz) is a route over the water or null. Piers have pl.landing.
export function stepFerryCalls(boats, ctx, dt, routeTo) {
  const piers = [...ctx.places.values()].filter(pl => pl.board === 'boat' && pl.landing);
  for (const b of boats) {
    const s = b.m;
    s.riders = s.riders || [];
    if (s.dwell > 0) {
      s.dwell -= dt; s.v = 0;
      if (s.dwell <= 0) { s.dwell = 0; s.lastCall = s.callAt; s.callAt = null; s.route = []; }
      continue;
    }
    if (s.lastCall) { const lc = ctx.places.get(s.lastCall); if (!lc || !lc.landing || Math.hypot(lc.landing[0] - s.x, lc.landing[1] - s.z) > 4) s.lastCall = null; }
    if (s.callAt) {
      const pl = ctx.places.get(s.callAt);
      if (!pl || !pl.landing) { s.callAt = null; s.route = []; continue; }
      if (Math.hypot(pl.landing[0] - s.x, pl.landing[1] - s.z) < 0.9) {
        s.dwell = 4; s.v = 0; s.calls = (s.calls || 0) + 1;
        exchange(s, b.id, pl, 'boat', ctx, BOAT_SEATS, r => wantsOff(r, pl.id, ctx));
      } else if (!s.route || !s.route.length) s.route = [[pl.landing[0], pl.landing[1]]];
      continue;
    }
    let best = null, bd = Infinity;
    for (const pl of piers) {
      if (pl.id === s.lastCall || (s.noRoute && s.noRoute.has(pl.id))) continue;
      const waiting = s.riders.length < BOAT_SEATS && ctx.people.some(p => p.state === 'do' && p.goal && p.goal.place === pl.id && p.goal.act === 'board');
      const off = s.riders.some(id => { const r = ctx.byId.get(id); return r && wantsOff(r, pl.id, ctx); });
      if (!waiting && !off) continue;
      const d = Math.hypot(pl.landing[0] - s.x, pl.landing[1] - s.z);
      if (d < bd || (d === bd && pl.id < best.id)) { bd = d; best = pl; }
    }
    if (!best) continue;
    const r = routeTo(s.x, s.z, best.landing[0], best.landing[1]);
    if (r) { s.callAt = best.id; s.route = r; } else (s.noRoute = s.noRoute || new Set()).add(best.id);
  }
}
// Planes (0.74): while a plane waits on the runway, the passengers it brought back get off at the nearest terminal
// and the people waiting outside it get on. planes: [{ id, m, x, z }] with m.phase from the landing planes.
export function stepFlights(planes, ctx) {
  const terms = [...ctx.places.values()].filter(pl => pl.board === 'plane' && pl.spots.board);
  for (const f of planes) {
    const m = f.m;
    m.riders = m.riders || [];
    const term = terms.slice().sort((a, b) => Math.hypot(a.cx - f.x, a.cz - f.z) - Math.hypot(b.cx - f.x, b.cz - f.z) || (a.id < b.id ? -1 : 1))[0];
    // A plane that cannot land any more (no runway, no terminal) lets its passengers off at the terminal after a while
    if (m.riders.length && (!term || m.phase === 'fly')) {
      if (term) {
        for (const rid of [...m.riders]) {
          const r = ctx.byId.get(rid);
          if (r && r.rideT < 2 * RIDE_MOST) continue;
          m.riders.splice(m.riders.indexOf(rid), 1);
          if (r) alight(r, term, ctx);
        }
      } else stepOff(m, ctx, f.x, f.z, 2 * RIDE_MOST);
    }
    if (m.phase !== 'wait') { m.boarded = false; continue; }
    if (m.boarded || !term || Math.hypot(term.cx - f.x, term.cz - f.z) > 40) continue;
    m.boarded = true;
    exchange(m, f.id, term, 'plane', ctx, PLANE_SEATS, r => r.rideT >= 30);
  }
}
// Piers' landings (0.74): the water cell just off the end of each pier, where a boat stops. isWater(x, z) on cells.
export function pierLandings(places, isWater) {
  for (const pl of places.values()) {
    if (pl.board !== 'boat') continue;
    const end = toGrid(pl, 0, 1.6);
    let best = null, bd = Infinity;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const x = Math.floor(end.x) + dx, z = Math.floor(end.z) + dz;
      if (!isWater(x, z)) continue;
      const d = Math.hypot(x + 0.5 - end.x, z + 0.5 - end.z);
      if (d < bd) { bd = d; best = [x + 0.5, z + 0.5]; }
    }
    pl.landing = best;
  }
}

// A bus was removed, or its rider's stop is gone: riders step off where they are
export function dropRiders(m, ctx, x, z) {
  for (const id of m.riders || []) {
    const r = ctx.byId.get(id);
    if (!r) continue;
    const c = nearestWalkable(ctx.walk, x, z);
    r.bus = null; r.rideTo = null; r.goal = null; r.rideMode = null; r.onward = null;
    r.x = c[0] + 0.5; r.z = c[1] + 0.5; r.visible = true; r.lift = 0; r.state = 'idle'; r.action = 'stand';
  }
  m.riders = [];
}

export function nearestWalkable(walk, x, z) {
  const cx = Math.floor(x), cz = Math.floor(z);
  for (let r = 0; r < 12; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    if (walk.ok(cx + dx, cz + dz) && walk.at(cx + dx, cz + dz) <= 1) return [cx + dx, cz + dz];
  }
  return [Math.max(0, Math.min(walk.w - 1, cx)), Math.max(0, Math.min(walk.d - 1, cz))];
}

// Vehicles stop for people on the road. For a road mover m (on edge m.edge, its center at m.t),
// returns the farthest t its center may reach, or Infinity.
export function pedestrianHold(m, peds) {
  let hold = Infinity;
  const look = (e, base) => {
    if (!e) return;
    for (const p of peds) {
      const s = (p.x - e.from.x) * e.dx + (p.z - e.from.z) * e.dz;
      // A little past each end too: the crossing box where the vehicle turns from one edge onto the next
      if (s < -1.0 || s > e.len + 1.0) continue;
      const lat = Math.abs((p.x - e.from.x) * e.dz - (p.z - e.from.z) * e.dx);
      if (lat > e.width / 2 + 0.25) continue;
      // Walking along by the kerb, clear of the vehicle's side (0.77): passed, not waited for
      if (p.kerb && lat > e.width / 2 - 0.25) continue;
      const at = base + s;
      // Ahead of the vehicle, or level with its body (someone who stepped up close to a waiting vehicle): stay put
      if (at < m.t - m.len / 2 || at > m.t + m.len / 2 + 5) continue;
      hold = Math.min(hold, at - m.len / 2 - 0.45);
    }
  };
  look(m.edge, 0);
  look(m.next, m.edge.len);
  return hold;
}

// ---- Small events (0.76) ----
// Taken ill: someone out walking sits down where they are, at the side of the road, and waits for the ambulance.
// Nobody comes within WAIT_ILL seconds: they feel better and walk on.
export const WAIT_ILL = 240;
export function fallIll(p, ctx) {
  dropChat(p, ctx);
  release(p, ctx.places);
  p.goal = null; p.path = null; p.talk = null; p.with = null; p.onward = null; p.viaRide = null; p.away = null;
  p.state = 'sick'; p.action = 'sit'; p.lift = -0.13; p.carry = null; p.visible = true; p.umbrella = false;
  p.timer = WAIT_ILL;
  p.ill = (p.ill || 0) + 1;
}
// Into the ambulance: out of sight, riding it as on a bus
export function boardAmbulance(p, id) {
  p.goal = null; p.state = 'ride'; p.visible = false; p.lift = 0; p.bus = id; p.rideMode = 'ambulance'; p.rideT = 0; p.action = 'stand';
}
// Helped on the spot, where there is no clinic: they get up and go on
export function helpUp(p, ctx) {
  p.state = 'idle'; p.action = 'stand'; p.lift = 0; p.visible = true; p.helped = (p.helped || 0) + 1;
  decide(p, ctx);
}
// At the clinic: in through its door for a while, then out of it and home
export function admit(p, pl, ctx) {
  const list = Object.values(pl.spots)[0] || [];
  const sp = list[0];
  p.bus = null; p.rideTo = null; p.rideMode = null; p.onward = null; p.goal = null;
  if (sp) { p.x = sp.x; p.z = sp.z; p.exitAt = sp.access; }
  p.state = 'inside'; p.visible = false; p.lift = 0; p.care = true;
  p.timer = stay(ctx, 20, 60, 6);
  p.cared = (p.cared || 0) + 1;
}
// Lost (0.88): a child out walking stops where they are and looks about, now and then waving, until the police car
// comes. Nobody comes within `wait` seconds: they find their own way and go on.
export function getLost(p, ctx, wait) {
  dropChat(p, ctx);
  release(p, ctx.places);
  p.goal = null; p.path = null; p.talk = null; p.with = null; p.onward = null; p.viaRide = null; p.away = null;
  p.state = 'lost'; p.action = 'stand'; p.lift = 0; p.carry = null; p.visible = true;
  p.timer = wait; p.lookT = 0;
  p.lost = (p.lost || 0) + 1;
}
// Into the police car: out of sight, riding it as on a bus
export function pickUpLost(p, id) {
  p.goal = null; p.state = 'ride'; p.visible = false; p.lift = 0; p.bus = id; p.rideMode = 'police'; p.rideT = 0; p.action = 'stand';
}
// Brought home: out of the car at the kerb and in at their own door (or, with no home, on their way)
export function bringHome(p, pl, ctx) {
  p.bus = null; p.rideTo = null; p.rideMode = null; p.onward = null; p.goal = null;
  p.state = 'idle'; p.action = 'stand'; p.lift = 0; p.visible = true; p.broughtHome = (p.broughtHome || 0) + 1;
  if (pl && pl.spots.home && ctx.walk && goTo(p, pl, 'home', 0, ctx)) return;
  decide(p, ctx);
}
// A knight's rounds (0.88): to the nearest patrol point they have not stood at lately, where they stand a while
function patrol(p, ctx) {
  const pts = [...ctx.places.values()].filter(pl => pl.spots.patrol);
  if (pts.length < 2) return false;
  p.patrolSeen = (p.patrolSeen || []).filter(id => ctx.places.has(id));
  if (p.patrolSeen.length >= pts.length - 1) p.patrolSeen = p.patrolSeen.slice(-1);
  let best = null, bd = Infinity;
  for (const pl of pts) {
    if (p.patrolSeen.includes(pl.id)) continue;
    const i = freeSpot(pl, 'patrol', p.id), d = Math.hypot(pl.cx - p.x, pl.cz - p.z);
    if (i >= 0 && (d < bd - 1e-9 || (Math.abs(d - bd) <= 1e-9 && pl.id < best[0].id))) { bd = d; best = [pl, i]; }
  }
  if (!best || !goTo(p, best[0], 'patrol', best[1], ctx)) return false;
  p.patrolSeen.push(best[0].id);
  p.patrols = (p.patrols || 0) + 1;
  return true;
}

// Marching (0.88): on weekdays at 9:00 and 15:00 the soldiers at work come out and march in a file behind the first
// of them to the farthest place the army keeps (two or more soldiers, and such a place more than 4 cells off), halt
// there in their file, and when the half hour is up go back to what they were doing.
export const MARCH_AT = [9, 15], MARCH_LONG = 0.5;
export function createMarch() { return { on: false, slot: null, leader: null, files: [], trail: [], legs: 0, done: 0, marched: [] }; }
const marchTime = ctx => !ctx.weekend && MARCH_AT.some(h => ctx.hour >= h && ctx.hour < h + MARCH_LONG);
function marchEnd(mr, ctx) {
  for (const id of mr.files) {
    const q = ctx.byId.get(id);
    if (q && q.state === 'march') { q.state = 'idle'; q.action = 'stand'; q.visible = true; decide(q, ctx); }
  }
  const l = ctx.byId.get(mr.leader);
  if (l) l.marching = false;
  mr.on = false; mr.files = []; mr.trail = []; mr.leader = null; mr.done++;
}
const ARMY = new Set(['barracks', 'guard-post', 'watchtower', 'obstacle-course', 'armory', 'mess-hall', 'helipad', 'field-kitchen', 'radio-mast', 'searchlight']);
export function stepMarch(mr, people, ctx) {
  if (mr.on && !marchTime(ctx)) { marchEnd(mr, ctx); return; }
  const slot = Math.floor((ctx.day || 0) * 24 + ctx.hour);
  if (!mr.on) {
    if (!marchTime(ctx) || mr.slot === slot) return;
    const sol = people.filter(p => p.job === 'soldier' && !p.child && (p.state === 'inside' || p.state === 'do') && p.goal && p.goal.act === 'work').sort((a, b) => (a.id < b.id ? -1 : 1));
    if (sol.length < 2) return;
    const lead = sol[0];
    // To the army place farthest from where they are, through its own way in
    const army = [...ctx.places.values()].filter(pl => ARMY.has(pl.name) && Object.keys(pl.spots).length);
    let far = null, fd = -1;
    for (const pl of army) { const d = Math.hypot(pl.cx - lead.x, pl.cz - lead.z); if (d > fd && d > 4) { fd = d; far = pl; } }
    if (!far) return;
    const act = far.spots.work ? 'work' : Object.keys(far.spots)[0];
    const i = freeSpot(far, act, lead.id);
    lead.timer = 0;
    lead.exitAt = lead.state === 'inside' && lead.goal ? (ctx.places.get(lead.goal.place)?.spots[lead.goal.act]?.[lead.goal.i]?.access || null) : null;
    if (i < 0 || !goTo(lead, far, act, i, ctx)) return;
    lead.marching = true;
    mr.slot = slot;
    mr.on = true; mr.leader = lead.id; mr.trail = [{ x: lead.x, z: lead.z }]; mr.legs++;
    mr.files = [];
    for (const q of sol.slice(1)) {
      release(q, ctx.places);
      q.goal = null; q.path = null; q.talk = null; q.with = null; q.onward = null;
      q.state = 'march'; q.action = 'stand'; q.visible = false; q.x = lead.x; q.z = lead.z; q.carry = null;
      mr.files.push(q.id);
    }
    mr.marched = [lead.id, ...mr.files];
    return;
  }
  const lead = ctx.byId.get(mr.leader);
  if (!lead || !lead.marching) { marchEnd(mr, ctx); return; }
  const last = mr.trail[mr.trail.length - 1];
  if (Math.hypot(lead.x - last.x, lead.z - last.z) > 0.08) { mr.trail.push({ x: lead.x, z: lead.z }); if (mr.trail.length > 400) mr.trail.shift(); }
  // There: the file halts in its row; when the time is up they all go back
  const there = lead.state !== 'walk';
  mr.files.forEach((id, k) => {
    const q = ctx.byId.get(id);
    if (!q || q.state !== 'march') return;
    // Each a step and a half behind the one in front, along the way the first one walked
    let left = (k + 1) * 0.6, px = lead.x, pz = lead.z, ok = false, hx = lead.x, hz = lead.z;
    for (let j = mr.trail.length - 1; j >= 0; j--) {
      const d = Math.hypot(mr.trail[j].x - px, mr.trail[j].z - pz);
      if (d >= left) { const f = left / d; hx = px; hz = pz; px += (mr.trail[j].x - px) * f; pz += (mr.trail[j].z - pz) * f; ok = true; break; }
      left -= d; hx = px; hz = pz; px = mr.trail[j].x; pz = mr.trail[j].z;
    }
    if (!ok) { q.visible = false; return; }
    const moved = Math.hypot(px - q.x, pz - q.z);
    if (Math.hypot(hx - px, hz - pz) > 1e-3) q.heading = Math.atan2(hx - px, hz - pz);
    q.x = px; q.z = pz; q.visible = true;
    q.action = there || moved < 1e-4 ? 'stand' : 'walk';
    q.phase = lead.phase;
  });
}
// A house on fire: everyone at home in it comes out
export function evacuate(placeId, ctx) {
  let n = 0;
  for (const p of ctx.people) {
    if (p.state !== 'inside' || !p.goal || p.goal.place !== placeId || p.goal.act !== 'home') continue;
    p.timer = 0; p.evacuated = (p.evacuated || 0) + 1; n++;
    leave(p, ctx, 'home');
  }
  return n;
}

// ---- Festivals, friends and birthdays (0.87) ----
export const FRIEND_AT = 3;
export const YEAR_DAYS = 28;
export const PARTY_FROM = 17.5, PARTY_TO = 21;
const VISIT_FROM = 17.5, VISIT_TO = 21;
const madeOf = ctx => (ctx.social ? ctx.social.made : null);
// The day in each YEAR_DAYS that is a person's birthday
export const birthdayOf = p => hashString(`birthday|${p.id}`) % YEAR_DAYS;
export const isBirthday = (p, day) => ((day || 0) % YEAR_DAYS + YEAR_DAYS) % YEAR_DAYS === birthdayOf(p);
const partyNow = (p, ctx) => !!p.home && isBirthday(p, ctx.day) && ctx.hour >= PARTY_FROM && ctx.hour < PARTY_TO && awakeAt(p, ctx);
// The social state of a scene while it runs: how often two strangers have passed, and the pairs who became friends
export function createSocial() { return { passes: new Map(), made: new Set(), log: [] }; }
// Two strangers pass: count it, and at FRIEND_AT they become friends and stop to talk (when neither is busy and it is dry)
function befriend(p, q, ctx) {
  const key = pairKey(p, q), n = (ctx.social.passes.get(key) || 0) + 1;
  ctx.social.passes.set(key, n);
  if (n < FRIEND_AT || busy(p, ctx) || busy(q, ctx) || rainy(ctx)) return false;
  ctx.social.made.add(key);
  ctx.social.passes.delete(key);
  ctx.social.log.push({ a: p.id < q.id ? p.id : q.id, b: p.id < q.id ? q.id : p.id, day: ctx.day || 0, hour: ctx.hour });
  if (ctx.social.log.length > 200) ctx.social.log.shift();
  p.meets = (p.meets || 0) + 1; q.meets = (q.meets || 0) + 1;
  p.waveT = q.waveT = 1.4;
  const t = stay(ctx, 8, 6, 3);
  const face = (a, b) => { a.heading = Math.atan2(b.x - a.x, b.z - a.z); };
  for (const [a, b] of [[p, q], [q, p]]) { a.state = 'talk'; a.timer = t; a.action = 'talk'; a.talk = { with: b.id }; face(a, b); a.talks = (a.talks || 0) + 1; }
  q.phase = (p.phase + Math.PI) % (Math.PI * 2);
  return true;
}
// Everyone a person knows as a friend, by id: from the hash of the two ids, or made on the way
export function friendsOf(p, ctx) {
  const sizes = homeSizes(ctx), made = madeOf(ctx);
  return (ctx.people || []).filter(q => q !== p && knows(p, q, sizes, made) === 'friend');
}
// Is this person at home now (inside their own home)?
const homeNow = q => q.state === 'inside' && q.goal && q.goal.act === 'home' && q.goal.place === q.home;
// Festivals, birthdays and visits, before the usual choice. Returns true when the person is on their way.
function social(p, ctx, avoid, go, goHome) {
  const { places } = ctx;
  // A festival: often go and stand around the bandstand
  if (ctx.festival && avoid !== 'festival' && !rainy(ctx)) {
    p.festDraws = (p.festDraws || 0) + 1;
    if (chance(p, 'festival', p.festDraws) < (p.child ? 0.6 : 0.5)) {
      let best = null, bd = Infinity;
      for (const pl of places.values()) {
        if (!pl.spots.festival) continue;
        const i = freeSpot(pl, 'festival', p.id);
        const dd = Math.hypot(pl.cx - p.x, pl.cz - p.z);
        if (i >= 0 && dd < bd - 1e-9) { bd = dd; best = [pl, i]; }
      }
      if (best && go(best[0], 'festival', best[1])) return true;
    }
  }
  if (ctx.hour < VISIT_FROM || ctx.hour >= VISIT_TO || p.child && ctx.hour >= 20) return false;
  // Their own birthday: home for the party
  if (partyNow(p, ctx) && avoid !== 'home' && !(p.goal && p.goal.place === p.home)) { if (goHome()) return true; }
  if (avoid === 'guest' || p.visitDay === (ctx.day || 0)) return false;
  // A friend at home: on their birthday most friends come over; any other day now and then
  const friends = friendsOf(p, ctx).filter(q => q.home && q.home !== p.home && homeNow(q) && places.has(q.home) && !places.get(q.home).burning)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  if (!friends.length) return false;
  p.visitDraws = (p.visitDraws || 0) + 1;
  const party = friends.find(q => partyNow(q, ctx));
  const host = party || friends[Math.floor(chance(p, 'visitWho', p.visitDraws) * friends.length)];
  if (chance(p, 'visit', p.visitDraws) >= (party ? 0.85 : 0.1)) return false;
  const pl = places.get(host.home);
  const i = freeSpot(pl, 'home', p.id);
  if (i < 0 || !go(pl, 'home', i)) return false;
  p.visitDay = ctx.day || 0;
  p.visiting = host.id;
  return true;
}
// Who is at a festival, at each party, and who is visiting whom: for the engine's state and looks
export function socialNow(people, ctx) {
  const festival = people.filter(p => p.goal && p.goal.act === 'festival' && p.state === 'do').map(p => p.id);
  const parties = [];
  for (const p of people) {
    if (!partyNow(p, ctx) || !homeNow(p)) continue;
    const guests = people.filter(q => q !== p && q.state === 'inside' && q.goal && q.goal.act === 'home' && q.goal.place === p.home && q.home !== p.home).map(q => q.id);
    if (guests.length) parties.push({ host: p.id, place: p.home, guests });
  }
  const visits = people.filter(q => q.state === 'inside' && q.goal && q.goal.act === 'home' && q.goal.place !== q.home).map(q => ({ guest: q.id, place: q.goal.place }));
  return { festival, parties, visits };
}
// Everyone a person knows, by kind (0.87): family at home, workmates, and friends (made: met on the way)
export function relationsOf(p, ctx) {
  const sizes = homeSizes(ctx), made = madeOf(ctx);
  const out = { family: [], work: [], friends: [] };
  for (const q of [...(ctx.people || [])].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const k = knows(p, q, sizes, made);
    if (k === 'family') out.family.push(q.id);
    else if (k === 'work') out.work.push(q.id);
    else if (k === 'friend') out.friends.push({ id: q.id, made: !!(made && made.has(pairKey(p, q))) });
  }
  return out;
}
