// ============ Hamster rig math (pure; shared by hamster.js + unit tests) ============
// All coordinates are local to hamster.root. Feet rest exactly at y = 0,
// so placing root.position.y = groundHeightAt(x, z) seats the hamster on any surface.

export const RIG_SCALE = 0.8;

export const BODY = { y: 0.64, rx: 0.62, ry: 0.6076, rz: 0.657 };
export const HEAD = { y: 1.5, rx: 0.52, ry: 0.48, rz: 0.5 };

// front surface z of an ellipsoid at (x, y)
export function ellipsoidFrontZ(e, x, y) {
  const dx = x / e.rx, dy = y / e.ry;
  const k = Math.max(0, 1 - dx * dx - dy * dy);
  return e.rz * Math.sqrt(k);
}
export function headSurfaceZ(x, y) { return ellipsoidFrontZ(HEAD, x, y); }
export function bodySurfaceZ(x, y) { return ellipsoidFrontZ(BODY, x, y - BODY.y); }

export const FEET_Y = 0.0715; // 0.13 * 0.55 — bottom touches y = 0
export const FEET = [
  { x: -0.22, y: FEET_Y, z: 0.36 },
  { x: 0.22, y: FEET_Y, z: 0.36 },
];

// facial feature placement — every feature sits ON / slightly proud of the head surface
export const EYES = [
  { x: -0.17, y: 0.05, z: +(headSurfaceZ(-0.17, 0.05) - 0.015).toFixed(4) },
  { x: 0.17, y: 0.05, z: +(headSurfaceZ(0.17, 0.05) - 0.015).toFixed(4) },
];
export const MUZZLE = { x: 0, y: -0.12, z: 0.46 };
export const NOSE = { x: 0, y: -0.06, z: 0.52 };
export const MOUTH = { x: 0, y: -0.135, z: 0.54 };
export const CHEEKS = [{ x: -0.3, y: -0.02, z: 0.31 }, { x: 0.3, y: -0.02, z: 0.31 }];
export const BLUSH = [
  { x: -0.33, y: 0.05, z: 0.373 },
  { x: 0.33, y: 0.05, z: 0.373 },
];
export const EARS = [{ x: -0.27, y: 0.46, z: -0.02 }, { x: 0.27, y: 0.46, z: -0.02 }];
export const PAWS = [
  { x: -0.44, y: 0.86, z: 0.4 },
  { x: 0.44, y: 0.86, z: 0.4 },
];
export const TAIL = { x: 0, y: 0.45, z: -0.60 };

// feature half-extents along z (for the "not buried" invariant check)
export const FEATURE_REACH = {
  eyeFront: 0.105 * 0.7,      // white sphere z half-depth
  pupilFront: 0.055 + 0.068 * 0.6,
  muzzleFront: 0.13 * 0.85,
  noseFront: 0.045 * 0.9,
  cheekFront: 0.2,
  blushFront: 0.1 * 0.4,
  pawHandFront: 0.04 + 0.075 * 1.1,
  tailBack: 0.115,
};
