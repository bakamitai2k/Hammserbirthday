// ============ Diorama layout (pure data + collision checks) ============
// One spacious pastel island: every zone has its own place, paths connect them,
// decor lives at the edges. Both world.js (3D placement) and unit tests use this file.

export const ISLAND_R = 13.5;
export const GROUND_Y = 0.5;
export const RUG_Y = 0.596;
export const WALK_R = 12.2;

// solid zones (footprint circles; garden keeps its own rectangular footprint)
export const ZONES = [
  { id: 'house',   kind: 'house',   x: -6.4, z: -4.6, r: 2.1,  label: 'Домик Хэмми' },
  { id: 'garden',  kind: 'garden',  x: -3.8, z:  6.4, r: 1.9,  label: 'Садик' },
  { id: 'table',   kind: 'table',   x:  2.6, z: -5.8, r: 1.5,  label: 'Стол с угощением' },
  { id: 'pond',    kind: 'pond',    x:  7.2, z: -2.7, r: 2.25, label: 'Пруд и мостик' },
  { id: 'wheel',   kind: 'wheel',   x:  6.8, z:  2.2, r: 1.2,  label: 'Колесо' },
  { id: 'campfire', kind: 'campfire', x: -8.2, z: 2.2, r: 2.35, label: 'Костёр' },
  { id: 'mailbox', kind: 'mailbox', x: -4.25, z: -2.1, r: 0.45, label: 'Почтовый ящик' },
  { id: 'gifts',   kind: 'gifts',   x: -1.0,  z: -6.4,  r: 0.65, label: 'Подарки' },
];

// one lamp post beside the approach to each landmark (built-in island lighting)
export const LANTERNS = [
  { x: -3.55, z: -4.15 }, // by the cottage path and mailbox
  { x: -1.75, z:  4.85 }, // by the garden path
  { x:  2.65, z: -3.35 }, // by the table / treats path
  { x:  4.45, z: -2.95 }, // by the pond path
  { x: -4.95, z:  2.15 }, // by the campfire path
  { x:  4.65, z:  2.55 }, // by the wheel path
];

export const SOLIDS = [
  ...ZONES.filter(z => z.kind !== 'garden'),
  { id: 'tree1', kind: 'tree', x: 10.4,  z: -4.8, r: 1.0 },
  { id: 'tree2', kind: 'tree', x: -10.6, z: -2.6, r: 0.95 },
  { id: 'tree3', kind: 'tree', x: -7.6,  z:  8.4, r: 0.9 },
  { id: 'tree4', kind: 'tree', x: -7.8,  z: -8.8, r: 0.8 },
  { id: 'tree5', kind: 'tree', x: 11.2,  z:  1.6, r: 0.8 },
  ...LANTERNS.map((p, i) => ({ id: `lantern${i + 1}`, kind: 'lantern', x: p.x, z: p.z, r: 0.18 })),
];

export const HOME = { x: 0, z: 0.75, y: RUG_Y };
export const RUG = { x: 0, z: 0, r: 2.5 };
export const GARDEN = { x: -3.8, y: GROUND_Y, z: 6.4 };
export const POND = { x: 7.2, y: GROUND_Y, z: -2.7 };
export const HOUSE = { x: -6.4, y: GROUND_Y, z: -4.6, rot: 0.92 };
export const TABLE = { x: 2.6, y: GROUND_Y, z: -5.8 };
// world-space y where the cake base sits: table top (table group at GROUND_Y + local top .85)
export const CAKE_Y = 1.35;
export const WHEEL = { x: 6.8, y: GROUND_Y, z: 2.2, rot: -0.55 };
export const CAMPFIRE = { x: -8.2, y: GROUND_Y, z: 2.2 };
// six little log stools around the campfire, where the meadow friends gather at night
export const CAMPFIRE_SEATS = Array.from({ length: 6 }, (_, i) => {
  // offset by half a step so the default camera (≈30° from the fire) looks through a gap onto the flames
  const a = -Math.PI + (i + 1) * Math.PI / 3;
  return { angle: a, x: CAMPFIRE.x + Math.cos(a) * 1.9, z: CAMPFIRE.z + Math.sin(a) * 1.9 };
});
export const MAILBOX = { x: -4.25, y: GROUND_Y, z: -2.1, rot: 0.72 };
export const GIFTS = { x: -1.0, y: GROUND_Y, z: -6.4 };

export const TREES = [
  { id: 'tree1', x: 10.4,  z: -4.8, y: GROUND_Y, scale: 1.15, variant: 'blossom' },
  { id: 'tree2', x: -10.6, z: -2.6, y: GROUND_Y, scale: 1.1,  variant: 'round' },
  { id: 'tree3', x: -7.6,  z:  8.4, y: GROUND_Y, scale: 1.0,  variant: 'blossom' },
  { id: 'tree4', x: -7.8,  z: -8.8, y: GROUND_Y, scale: .95,  variant: 'round' },
  { id: 'tree5', x: 11.2,  z:  1.6, y: GROUND_Y, scale: .95,  variant: 'pine' },
];

// extra lanterns bought in the decor shop (up to 4)
export const DECOR_LANTERNS = [
  { x: 9.0, z: 8.6 }, { x: 10.2, z: -1.6 }, { x: -2.8, z: -5.4 }, { x: -2.4, z: 8.4 },
];
// flowerbeds bought in the decor shop (up to 4)
export const DECOR_FLOWERBEDS = [
  { x: 6.0, z: -6.2 }, { x: -5.0, z: 8.8 }, { x: 2.9, z: 7.4 }, { x: 9.2, z: 3.6 },
];

// wild forageables growing around the island: berry bushes, clover patches and
// mushroom clusters. Clicked in the 3D world, they go into the bag and regrow
// every game morning. Positions keep clear of zones, paths, decor and friends.
export const FORAGE_SPOTS = [
  { id: 'berry_0',    item: 'berry',    x:  1.40, z:  8.60, rot: 0.4, scale: 1.0 },
  { id: 'berry_1',    item: 'berry',    x:  7.60, z:  8.00, rot: 2.1, scale: 1.0 },
  { id: 'berry_2',    item: 'berry',    x:  7.60, z: -5.60, rot: 4.0, scale: 0.95 },
  { id: 'clover_0',   item: 'clover',   x: -3.20, z: -7.80, rot: 1.1, scale: 1.0 },
  { id: 'clover_1',   item: 'clover',   x: -6.90, z:  5.20, rot: 2.7, scale: 1.0 },
  { id: 'clover_2',   item: 'clover',   x:  8.60, z: -0.50, rot: 0.2, scale: 0.95 },
  { id: 'mushroom_0', item: 'mushroom', x: -1.20, z:  9.40, rot: 0.7, scale: 1.0 },
  { id: 'mushroom_1', item: 'mushroom', x: -5.40, z: -7.20, rot: 2.2, scale: 1.0 },
  { id: 'mushroom_2', item: 'mushroom', x:  5.20, z: -7.80, rot: 3.5, scale: 0.95 },
  { id: 'mushroom_3', item: 'mushroom', x: -8.40, z: -1.20, rot: 5.0, scale: 1.0 },
];

// friends stand around the meadow; unlocked by story progress
export const FRIEND_SPOTS = {
  hryunik: { x: 4.6,  y: GROUND_Y, z: 0.4,  rot: 0.22 },
  misha:   { x: -3.4, y: GROUND_Y, z: -1.0, rot: 1.25 },
  tisha:   { x: -6.4, y: GROUND_Y, z: -0.4, rot: 1.35 },
  pryg:    { x:  0.4, y: GROUND_Y, z: 5.2,  rot: 1.1 },
  romashka:{ x: -4.7, y: GROUND_Y, z: 3.0,  rot: 1.05 },
  ulya:    { x:  4.4, y: GROUND_Y, z: -4.2, rot: 0.0 },
};

// soft curved sand paths linking the rug with each zone (also drawn as ribbons in world.js)
export const PATH_CURVES = [
  { to: 'house',   pts: [[-2.10, -1.60], [-3.30, -2.70], [-4.55, -3.35]] },
  { to: 'garden',  pts: [[-1.33,  2.24], [-2.05,  3.80], [-3.00,  5.15]] },
  { to: 'table',   pts: [[ 0.98, -2.45], [ 1.55, -3.55], [ 1.98, -4.45]] },
  { to: 'pond',    pts: [[ 2.43, -0.91], [ 3.75, -1.40], [ 4.95, -1.90]] },
  { to: 'campfire', pts: [[-2.51, 0.70], [-4.25, 1.00], [-5.90, 1.58]] },
  { to: 'wheel',   pts: [[ 2.47,  0.80], [ 4.10,  1.30], [ 5.55,  1.75]] },
];

function quadPoint(p0, p1, p2, t) {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
}

export function inRug(x, z, margin = 0) {
  return Math.hypot(x - RUG.x, z - RUG.z) <= RUG.r + margin;
}

// circular footprint that fully contains a rectangular garden
function gardenBounding() {
  const hx = 1.55 + 0.08, hz = 1.02 + 0.08;
  return { x: GARDEN.x, z: GARDEN.z, r: Math.hypot(hx, hz) };
}
export function gardenFootprint() {
  const g = ZONES.find(z => z.kind === 'garden');
  return { x: g.x, z: g.z, r: gardenBounding().r };
}

export function distance(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }

export function groundHeightAt(x, z) {
  const d = Math.hypot(x - RUG.x, z - RUG.z);
  if (d <= 1.6) return RUG_Y;
  if (d <= 2.16) return 0.564;
  if (d <= 2.6) return 0.532;
  return GROUND_Y;
}

// walkable spots the hamster may stroll to (checked by validateLayout)
export const WANDER_SPOTS = [
  { x: 0.0, z: 0.75 }, { x: 1.8, z: 0.2 }, { x: -1.8, z: 1.2 }, { x: 2.4, z: 0.0 },
  { x: -2.0, z: 0.6 }, { x: -1.55, z: 1.72 }, { x: 0.8, z: 2.2 }, { x: -3.4, z: 1.1 },
  { x: 3.2, z: 0.2 }, { x: -2.6, z: 0.4 }, { x: 0.6, z: -1.75 }, { x: -0.4, z: -2.2 },
  { x: 3.9, z: 1.5 }, { x: -2.9, z: 3.5 }, { x: 4.5, z: -2.25 }, { x: -4.95, z: -2.15 },
  { x: 1.0, z: -3.2 },
];

export function pathStones() {
  const out = [];
  const solids = SOLIDS.map(s => ({ ...s, r: s.r + 0.10 }));
  const inGardenRect = (x, z) => Math.abs(x - GARDEN.x) < 1.62 && Math.abs(z - GARDEN.z) < 1.08;
  for (const curve of PATH_CURVES) {
    const [p0, p1, p2] = curve.pts;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const [x, z] = quadPoint(p0, p1, p2, t);
      if (inRug(x, z, -0.28)) continue;
      if (inGardenRect(x, z)) continue;
      if (solids.some(s => distance(x, z, s.x, s.z) < s.r)) continue;
      out.push({ x, z, rot: (i * 0.9 + curve.to.length * 0.37) % 3.14, s: 0.27 + ((i * 7) % 3) * 0.03, path: curve.to });
    }
  }
  return out;
}

// tracked circular "zone" check used by tests and decor placement
export function hitsSolid(x, z, pad = 0) {
  if (Math.abs(x - GARDEN.x) < 1.58 + pad && Math.abs(z - GARDEN.z) < 1.04 + pad) return true;
  return SOLIDS.some(s => distance(x, z, s.x, s.z) < s.r + pad);
}

// deterministic random (mulberry32)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// deterministic ground dressing: tufts, pastel flowers, mushrooms
export function generateDecor(seed = 20261216) {
  const r = rng(seed);
  const friends = Object.values(FRIEND_SPOTS);
  const decorAnchors = [...DECOR_LANTERNS, ...DECOR_FLOWERBEDS];
  const free = (x, z, pad) => {
    const rad = Math.hypot(x, z);
    if (rad > ISLAND_R - 0.35) return false;
    if (inRug(x, z, 0.22)) return false;
    if (hitsSolid(x, z, pad)) return false;
    if (friends.some(f => distance(x, z, f.x, f.z) < 0.55 + pad)) return false;
    if (decorAnchors.some(a => distance(x, z, a.x, a.z) < 0.38 + pad)) return false;
    return true;
  };
  const tufts = [], flowers = [], mushrooms = [];
  let guard = 0;
  while (tufts.length < 160 && guard++ < 7000) {
    const a = r() * Math.PI * 2, rad = 2.9 + r() * 10.2;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    if (!free(x, z, 0.12)) continue;
    tufts.push({ x, z, n: 2 + Math.floor(r() * 3), rot: r() * 6.28, tone: Math.floor(r() * 3) });
  }
  guard = 0;
  while (flowers.length < 68 && guard++ < 8000) {
    const a = r() * Math.PI * 2, rad = 3.0 + r() * 9.6;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    if (!free(x, z, 0.2)) continue;
    flowers.push({ x, z, scale: 0.68 + r() * 0.55, color: Math.floor(r() * 5), rot: r() * 6.28, sway: r() * 6.28 });
  }
  const shroomSpots = [[-6.0, 10.0], [8.2, 7.6], [-3.8, -6.4], [3.2, 10.8], [-10.6, 4.0], [1.0, -8.6]];
  for (const [x, z] of shroomSpots) {
    if (free(x, z, 0.2)) mushrooms.push({ x, z, scale: 0.7 + r() * 0.35, tone: Math.floor(r() * 3) });
  }
  return { tufts, flowers, mushrooms };
}

// validate no overlaps between solid footprints, everything inside the island,
// walkable points (home + path stones) are not inside any solid, and friend spots are clear.
export function validateLayout() {
  const overlaps = [];
  const items = [
    ...SOLIDS,
    { ...gardenFootprint(), id: 'garden', kind: 'garden' },
  ];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    const d = distance(a.x, a.z, b.x, b.z);
    if (d < a.r + b.r - 0.005) overlaps.push({ a: a.id, b: b.id, gap: +(a.r + b.r - d).toFixed(3) });
  }
  const outside = [];
  for (const it of items) {
    if (Math.hypot(it.x, it.z) + it.r > ISLAND_R + 0.25) outside.push(it.id);
  }
  const blockedStones = pathStones().filter(p => hitsSolid(p.x, p.z, -0.02));
  const friendBlocked = [];
  for (const [name, f] of Object.entries(FRIEND_SPOTS)) {
    if (hitsSolid(f.x, f.z, 0.35)) friendBlocked.push(name);
    if (Math.hypot(f.x, f.z) > WALK_R) friendBlocked.push(name + ':far');
  }
  const decor = generateDecor();
  const decorBad = decor.tufts.filter(t => hitsSolid(t.x, t.z, -0.02)).length
    + decor.flowers.filter(t => hitsSolid(t.x, t.z, -0.02)).length
    + decor.mushrooms.filter(t => hitsSolid(t.x, t.z, -0.02)).length;
  const forageBad = FORAGE_SPOTS.filter(f =>
    Math.hypot(f.x, f.z) > WALK_R || inRug(f.x, f.z, 0.3) || hitsSolid(f.x, f.z, 0.08)
  ).map(f => f.id);
  const forageIds = new Set(), forageItems = new Set(['berry', 'clover', 'mushroom']);
  let forageDup = 0;
  for (const f of FORAGE_SPOTS) {
    if (forageIds.has(f.id) || !forageItems.has(f.item)) forageDup++;
    forageIds.add(f.id);
  }
  const home = { x: HOME.x, z: HOME.z };
  if (Math.hypot(home.x, home.z) > WALK_R) outside.push('home');
  const wanderBlocked = [];
  for (const w of WANDER_SPOTS) {
    if (hitsSolid(w.x, w.z, 0.2)) wanderBlocked.push(`${w.x},${w.z}`);
    if (Math.hypot(w.x, w.z) > WALK_R) wanderBlocked.push(`${w.x},${w.z}:far`);
  }
  return {
    ok: overlaps.length === 0 && outside.length === 0 && blockedStones.length === 0 && friendBlocked.length === 0 && decorBad === 0 && wanderBlocked.length === 0 && forageBad.length === 0 && forageDup === 0,
    overlaps, outside, blockedStones, friendBlocked, decorBad, wanderBlocked, forageBad, forageDup, items,
  };
}
