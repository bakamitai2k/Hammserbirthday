// ============ Hamster rig math (pure; shared by hamster.js + unit tests) ============
// All coordinates are local to hamster.root. Feet rest exactly at y = 0,
// so placing root.position.y = groundHeightAt(x, z) seats the hamster on any surface.
// v4 chibi proportions: oversized round head, compact pear body, tiny limbs.

export const RIG_SCALE = 0.8;

export const BODY = { y: 0.54, rx: 0.43, ry: 0.42, rz: 0.45 };
export const HEAD = { y: 1.24, rx: 0.64, ry: 0.58, rz: 0.60 };

// front surface z of an ellipsoid at (x, y)
export function ellipsoidFrontZ(e, x, y) {
  const dx = x / e.rx, dy = y / e.ry;
  const k = Math.max(0, 1 - dx * dx - dy * dy);
  return e.rz * Math.sqrt(k);
}
export function headSurfaceZ(x, y) { return ellipsoidFrontZ(HEAD, x, y); }
export function bodySurfaceZ(x, y) { return ellipsoidFrontZ(BODY, x, y - BODY.y); }

export const FEET_Y = 0.075; // foot half-height — bottom touches y = 0
export const FEET = [
  { x: -0.19, y: FEET_Y, z: 0.20 },
  { x: 0.19, y: FEET_Y, z: 0.20 },
];

// facial feature placement — every feature sits ON / slightly proud of the head surface
export const EYES = [
  { x: -0.23, y: 0.02, z: +(headSurfaceZ(-0.23, 0.02) - 0.02).toFixed(4) },
  { x: 0.23, y: 0.02, z: +(headSurfaceZ(0.23, 0.02) - 0.02).toFixed(4) },
];
export const MUZZLE = { x: 0, y: -0.13, z: 0.56 };
export const NOSE = { x: 0, y: -0.085, z: 0.69 };
export const MOUTH = { x: 0, y: -0.165, z: 0.685 };
export const CHEEKS = [{ x: -0.21, y: -0.12, z: 0.48 }, { x: 0.21, y: -0.12, z: 0.48 }];
export const BLUSH = [
  { x: -0.43, y: -0.045, z: 0.444 },
  { x: 0.43, y: -0.045, z: 0.444 },
];
export const EARS = [{ x: -0.37, y: 0.45, z: 0.02 }, { x: 0.37, y: 0.45, z: 0.02 }];
export const PAWS = [
  { x: -0.41, y: 0.64, z: 0.33 },
  { x: 0.41, y: 0.64, z: 0.33 },
];
export const TAIL = { x: 0, y: 0.34, z: -0.53 };

// feature half-extents along z (for the "not buried" invariant check)
export const FEATURE_REACH = {
  eyeFront: 0.12 * 0.52,      // dark eye sphere z half-depth
  pupilFront: 0.04 + 0.06 * 0.52,
  muzzleFront: 0.12 * 0.9,
  noseFront: 0.045 * 0.85,
  cheekFront: 0.10,
  blushFront: 0.045,
  pawHandFront: 0.02 + 0.065 * 1.05,
  tailBack: 0.09,
};
