// ============ Chibi character kit (Japanese kawaii clay-figurine style) ============
// Shared building blocks for the hamster and the meadow friends:
// oversized round head, tiny body and limbs, big glossy eyes with catch-lights,
// soft blush, tiny nose and a little "w" mouth — smooth matte clay materials.

import * as THREE from 'three';

export const CHIBI = {
  eye: 0x2a1d1c, iris: 0x7a4a35, white: 0xffffff,
  blush: 0xff9aae, mouth: 0x8c4b55,
  outline: 0x3a2a28,
};

// soft matte clay material
export function clay(color, { rough = .82, metal = 0, transparent = false, opacity = 1, emissive = 0x000000, emissiveIntensity = 0, env = null } = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: rough, metalness: metal, transparent, opacity,
    emissive, emissiveIntensity,
    envMapIntensity: env != null ? env : (rough < .55 ? 1.05 : .5),
  });
}

// smooth ellipsoid ("clay ball") helper
export function ell(parent, x, y, z, sx, sy, sz, color, opts = {}) {
  const geo = opts.geo || new THREE.SphereGeometry(1, 36, 28);
  const m = new THREE.Mesh(geo, clay(color, opts));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  if (opts.cast !== false) m.castShadow = true;
  if (opts.receive) m.receiveShadow = true;
  if (opts.rot) m.rotation.set(opts.rot[0] || 0, opts.rot[1] || 0, opts.rot[2] || 0);
  parent.add(m);
  return m;
}

// Big glossy chibi eye (dark oval + warm lower glow + two catch-lights).
// Returns a Group positioned at (x,y,z); scale.y = 0..1 for blinking.
export function chibiEye(parent, x, y, z, { r = .12, color = CHIBI.eye, tilt = 0, shine = 1 } = {}) {
  const g = new THREE.Group();
  const dark = new THREE.Mesh(
    new THREE.SphereGeometry(1, 28, 22),
    new THREE.MeshStandardMaterial({ color, roughness: .14, metalness: 0, envMapIntensity: 1.25 })
  );
  dark.scale.set(r, r * 1.18, r * .52);
  g.add(dark);
  // warm brown glow at the bottom of the iris
  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(1, 18, 14),
    new THREE.MeshBasicMaterial({ color: CHIBI.iris, transparent: true, opacity: .42, depthWrite: false })
  );
  iris.scale.set(r * .58, r * .34, r * .16);
  iris.position.set(0, -r * .56, r * .40);
  g.add(iris);
  // catch-lights: big top-left, small bottom-right
  const hiMat = new THREE.MeshBasicMaterial({ color: CHIBI.white });
  const hi = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), hiMat);
  hi.scale.set(r * .34 * shine, r * .34 * shine, r * .13);
  hi.position.set(-r * .28, r * .36, r * .45);
  g.add(hi);
  const hi2 = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), hiMat);
  hi2.scale.set(r * .15 * shine, r * .15 * shine, r * .1);
  hi2.position.set(r * .32, -r * .32, r * .46);
  g.add(hi2);
  g.position.set(x, y, z);
  g.rotation.z = tilt;
  g.userData.isEye = true;
  parent.add(g);
  return g;
}

// Soft blush patch sitting on the cheek surface
export function chibiBlush(parent, x, y, z, { rx = .11, ry = .07, color = CHIBI.blush, opacity = .68, rotZ = 0 } = {}) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
  );
  m.scale.set(rx, ry, .045);
  m.position.set(x, y, z);
  m.rotation.z = rotZ;
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

// Tiny nose: soft rounded button
export function chibiNose(parent, x, y, z, { color = 0xe57a94, s = .045, rotX = 0 } = {}) {
  const m = ell(parent, x, y, z, s * 1.25, s, s * .85, color, { rough: .42, env: 1.0, cast: false });
  m.rotation.x = rotX;
  return m;
}

// Little mouth: 'w' (cat-like double smile), 'smile' (single curve), 'open' (happy open mouth)
export function chibiMouth(parent, x, y, z, { s = .062, color = CHIBI.mouth, style = 'w', rotX = 0 } = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.x = rotX;
  const m = clay(color, { rough: .5 });
  const addArc = (cx, cy, rad, tube, arc = Math.PI, rot = Math.PI) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, 20, arc), m);
    mesh.rotation.z = rot;
    mesh.position.set(cx, cy, 0);
    g.add(mesh);
    return mesh;
  };
  if (style === 'w') {
    addArc(-s * .82, 0, s * .82, s * .16);
    addArc(s * .82, 0, s * .82, s * .16);
    // tiny philtrum line from nose down to the middle of the "w"
    const line = new THREE.Mesh(new THREE.CapsuleGeometry(s * .13, s * .38, 4, 8), m);
    line.position.set(0, s * .36, 0);
    g.add(line);
  } else if (style === 'smile') {
    addArc(0, s * .5, s * 1.5, s * .16);
  } else if (style === 'open') {
    const mouth = ell(g, 0, 0, 0, s * .95, s * .72, s * .34, 0x8a3d4b, { rough: .55, cast: false });
    const tongue = ell(g, 0, -s * .28, s * .22, s * .55, s * .34, s * .16, 0xff8fa6, { rough: .6, cast: false });
    mouth.rotation.x = rotX; tongue.rotation.x = rotX;
  }
  parent.add(g);
  return g;
}

// Soft round cheek puff (cream)
export function cheekPuff(parent, x, y, z, { rx = .15, ry = .12, rz = .11, color = 0xfff6e8 } = {}) {
  return ell(parent, x, y, z, rx, ry, rz, color, { rough: .9 });
}

// Tiny rounded paw/hand with a stubby arm. Pivot sits at the shoulder.
export function chibiArm(parent, x, y, z, { color = 0xf3b56b, hand = 0xfff4e2, armR = .05, armLen = .1, handR = .065, tilt = 0 } = {}) {
  const g = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(armR, armLen, 6, 12), clay(color, { rough: .88 }));
  arm.position.y = -armLen * .5;
  arm.castShadow = true;
  const paw = ell(g, 0, -armLen - armR * .4, .02, handR, handR * .92, handR * 1.05, hand, { rough: .9 });
  g.add(arm);
  g.position.set(x, y, z);
  g.rotation.z = tilt;
  parent.add(g);
  return g;
}

// Tiny foot: bottom rests exactly at local y = 0 when parented at y = halfHeight
export function chibiFoot(parent, x, y, z, { color = 0xe89a52, rx = .13, ry = .075, rz = .16, rotY = 0 } = {}) {
  const f = ell(parent, x, y, z, rx, ry, rz, color, { rough: .9 });
  f.rotation.y = rotY;
  return f;
}

// Rounded ear disc with inner ear (hamster / bear / etc.)
export function roundEar(parent, x, y, z, { color = 0xe89a52, inner = 0xffb3c2, r = .15, depth = .07, tilt = 0 } = {}) {
  const g = new THREE.Group();
  ell(g, 0, 0, 0, r, r * 1.04, depth, color, { rough: .9 });
  ell(g, 0, -r * .02, depth * .55, r * .58, r * .6, depth * .55, inner, { rough: .95 });
  g.position.set(x, y, z);
  g.rotation.z = tilt;
  parent.add(g);
  return g;
}

// Long upright rabbit-like ear
export function tallEar(parent, x, y, z, { color = 0xfff4e8, inner = 0xffb3c6, w = .095, h = .34, depth = .075, tilt = 0 } = {}) {
  const g = new THREE.Group();
  ell(g, 0, h * .5, 0, w, h, depth, color, { rough: .9 });
  ell(g, 0, h * .48, depth * .62, w * .52, h * .68, depth * .5, inner, { rough: .95 });
  g.position.set(x, y, z);
  g.rotation.z = tilt;
  parent.add(g);
  return g;
}
