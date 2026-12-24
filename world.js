// ============ Cozy diorama world (three.js) ============
// Miniature island: house, campfire, wheel, table+cake, plants, lanterns, rug, gifts, balloons.

import * as THREE from 'three';
import {
  ISLAND_R, GROUND_Y, RUG_Y, RUG, HOUSE, TABLE, CAKE_Y, WHEEL, CAMPFIRE, CAMPFIRE_SEATS, MAILBOX, GIFTS, GARDEN, POND,
  TREES, LANTERNS, DECOR_LANTERNS, DECOR_FLOWERBEDS, FRIEND_SPOTS, PATH_CURVES, WALK_R,
  FORAGE_SPOTS, hitsSolid, pathStones, generateDecor,
} from './layout.js';
import {
  clay, ell, chibiEye, chibiBlush, chibiNose, chibiMouth, chibiArm, chibiFoot, roundEar, tallEar,
} from './chibi.js';

export const PAL={cream:0xfff6e8,milk:0xfffdf7,pink:0xffb6c9,pinkDeep:0xff8fab,peach:0xffd9c0,lav:0xcdb4f6,mint:0xbde5d3,yellow:0xffe9a8,wood:0xd9a066,woodDark:0xb97f4a,leaf:0x8fd08a,leafDark:0x6cb86f};

function M(color,{rough=.9,metal=0,flat=false,transparent=false,opacity=1,emissive=0x000000,emissiveIntensity=0,env=null}={}){
  // Soft pastel env-map reflections: glossy things (glass, frosting, ribbons, eyes) pick up
  // more of the sky than matte clay-like surfaces.
  const envMapIntensity=env!=null?env:(rough<.62?.88:.44);
  return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,flatShading:flat,transparent,opacity,emissive,emissiveIntensity,envMapIntensity});
}
const shadow=(m)=>{m.castShadow=true;m.receiveShadow=true;return m;};

// ---------- shared soft glow / contact-shadow helpers ----------
let _glowTex=null, _blobTex=null;
export function glowTexture(){
  if(_glowTex)return _glowTex;
  const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d');
  const g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.28,'rgba(255,255,255,.72)');
  g.addColorStop(.62,'rgba(255,255,255,.2)'); g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g; x.fillRect(0,0,64,64);
  _glowTex=new THREE.CanvasTexture(c); return _glowTex;
}
function blobTexture(){
  if(_blobTex)return _blobTex;
  const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d');
  const g=x.createRadialGradient(64,64,4,64,64,62);
  g.addColorStop(0,'rgba(255,255,255,.95)'); g.addColorStop(.45,'rgba(255,255,255,.62)');
  g.addColorStop(.8,'rgba(255,255,255,.18)'); g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g; x.fillRect(0,0,128,128);
  _blobTex=new THREE.CanvasTexture(c); return _blobTex;
}
// Additive halo sprite (bloom-like without postprocessing). Color tints the glow.
export function makeGlow(color,size=1,opacity=0){
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture(),color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  s.scale.setScalar(size); s.renderOrder=2;
  return s;
}
// Soft lilac contact shadow blob that grounds an object on the pastel floor.
export function makeBlobShadow(w=1.2,d=1.2,opacity=.34){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:blobTexture(),color:0x46365e,transparent:true,opacity,depthWrite:false,fog:false,toneMapped:false}));
  m.rotation.x=-Math.PI/2; m.renderOrder=1;
  return m;
}

// ---------- procedural textures (no external assets) ----------
let _grassTex = null, _roofTex = null, _sandTex = null;
function seededRng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function makeTex(canvas, repX = 1, repY = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repX, repY);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function grassTexture() {
  if (_grassTex) return _grassTex;
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const rnd = seededRng(20261218);
  x.fillStyle = '#73c75f'; x.fillRect(0, 0, S, S);
  // Draw each feature plus wrapped copies near the borders so the tile repeats seamlessly
  // (no clipped patches -> no visible square tile grid on the lawn).
  const wrap = (px, py, r, fn) => {
    for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) {
      const cx = px + ox, cy = py + oy;
      if (cx + r < 0 || cx - r > S || cy + r < 0 || cy - r > S) continue;
      fn(cx, cy);
    }
  };
  // soft mottled lawn patches (wrapped, low-contrast)
  for (let i = 0; i < 64; i++) {
    const px = rnd() * S, py = rnd() * S, r = 34 + rnd() * 76;
    const col = rnd() < .5 ? '150,218,112' : '78,160,74';
    const a = (.10 + rnd() * .10).toFixed(3);
    wrap(px, py, r, (cx, cy) => {
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    });
  }
  // tiny grass blades
  for (let i = 0; i < 640; i++) {
    const px = rnd() * S, py = rnd() * S, bh = 4 + rnd() * 6, dx = (rnd() - .5) * 5;
    const lw = 1.2 + rnd() * .8;
    const style = rnd() < .55
      ? `rgba(176,234,132,${(.18 + rnd() * .14).toFixed(3)})`
      : `rgba(66,142,66,${(.14 + rnd() * .12).toFixed(3)})`;
    wrap(px, py, 14, (cx, cy) => {
      x.strokeStyle = style; x.lineWidth = lw; x.lineCap = 'round';
      x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + dx, cy - bh); x.stroke();
    });
  }
  // sparse soft clover / light flecks
  for (let i = 0; i < 110; i++) {
    const px = rnd() * S, py = rnd() * S, r = 1.4 + rnd() * 2.4;
    const style = rnd() < .5 ? 'rgba(214,246,170,.26)' : 'rgba(58,128,62,.20)';
    wrap(px, py, r + 2, (cx, cy) => { x.fillStyle = style; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); });
  }
  _grassTex = makeTex(c, 5, 5); return _grassTex;
}
function roofTexture() {
  if (_roofTex) return _roofTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  const rnd = seededRng(424242);
  x.fillStyle = '#b84a33'; x.fillRect(0, 0, 256, 256);
  const cols = ['#dc6544', '#d65b3c', '#e2724f', '#cf5638', '#e06a48'];
  const rows = 4, rh = 256 / rows, tw = 32;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    for (let i = -1; i < 256 / tw + 2; i++) {
      const tx = i * tw + (r % 2 ? tw / 2 : 0);
      const col = cols[Math.floor(rnd() * cols.length)];
      x.fillStyle = '#a9432e'; x.beginPath(); x.roundRect(tx + 1.5, y0, tw - 3, rh - 2, [0, 0, 9, 9]); x.fill();
      x.fillStyle = col; x.beginPath(); x.roundRect(tx + 3, y0 - 3, tw - 6, rh - 3, [0, 0, 8, 8]); x.fill();
      x.fillStyle = 'rgba(255,214,180,.28)'; x.beginPath(); x.roundRect(tx + 6, y0 + 1, tw - 12, 7, 3); x.fill();
    }
  }
  _roofTex = makeTex(c, 1, 1); return _roofTex;
}
function sandTexture() {
  if (_sandTex) return _sandTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const rnd = seededRng(777);
  x.fillStyle = '#f3e0b8'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    const px = rnd() * 128, py = rnd() * 128, r = .8 + rnd() * 2.2;
    x.fillStyle = rnd() < .5 ? 'rgba(255,248,228,.55)' : 'rgba(200,168,118,.42)';
    x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  _sandTex = makeTex(c, 1, 1); return _sandTex;
}
// soft, opaque winter snow cover with pale blue hollows and tiny sparkles
let _snowTex = null;
function snowTexture() {
  if (_snowTex) return _snowTex;
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const rnd = seededRng(20260101);
  x.fillStyle = '#eef5fd'; x.fillRect(0, 0, S, S);
  const wrap = (px, py, r, fn) => {
    for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) {
      const cx = px + ox, cy = py + oy;
      if (cx + r < 0 || cx - r > S || cy + r < 0 || cy - r > S) continue;
      fn(cx, cy);
    }
  };
  // broad wind-swept hollows and bright snow pillows
  for (let i = 0; i < 46; i++) {
    const px = rnd() * S, py = rnd() * S, r = 42 + rnd() * 92;
    const col = rnd() < .52 ? '207,224,243' : '255,255,255';
    const a = (.15 + rnd() * .16).toFixed(3);
    wrap(px, py, r, (cx, cy) => {
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.65, `rgba(${col},${+a * .45})`); g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    });
  }
  // thin wind ripples
  for (let i = 0; i < 24; i++) {
    const py = rnd() * S, px = rnd() * S, len = 40 + rnd() * 90;
    wrap(px, py, len, (cx, cy) => {
      x.strokeStyle = 'rgba(190,211,235,.22)'; x.lineWidth = 2 + rnd() * 2; x.lineCap = 'round';
      x.beginPath(); x.moveTo(cx - len / 2, cy); x.bezierCurveTo(cx - len / 6, cy - 5, cx + len / 6, cy + 5, cx + len / 2, cy); x.stroke();
    });
  }
  // crisp little sparkles catching the light
  for (let i = 0; i < 210; i++) {
    const px = rnd() * S, py = rnd() * S, r = .8 + rnd() * 1.6;
    const bright = rnd() < .35;
    wrap(px, py, 4, (cx, cy) => {
      x.fillStyle = bright ? 'rgba(255,255,255,.95)' : 'rgba(210,228,247,.7)';
      x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
      if (bright) { x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = .8; x.beginPath(); x.moveTo(cx - 3.5, cy); x.lineTo(cx + 3.5, cy); x.moveTo(cx, cy - 3.5); x.lineTo(cx, cy + 3.5); x.stroke(); }
    });
  }
  _snowTex = makeTex(c, 5, 5); return _snowTex;
}

// ---------- organic wavy island outline + layered clay strata ----------
const ISLAND_RV = ISLAND_R + 0.25; // visual radius slightly wider than the logical walk radius
function islandWave(a) {
  return 1 + 0.030 * Math.sin(a * 3 + 0.6) + 0.024 * Math.sin(a * 5 + 2.2) + 0.014 * Math.sin(a * 7 + 4.0);
}
function islandR(a, k = 1) { return ISLAND_RV * k * islandWave(a); }
function groundDisc(k, y, mat, seg = 128, down = false) {
  const geo = new THREE.CircleGeometry(ISLAND_RV * k, seg);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), r = Math.hypot(vx, vy);
    if (r < 1e-4) continue;
    // match the island outline in WORLD space: the up-facing disc is rotated -90° about X,
    // which mirrors local Y into world Z, so its angle is negated (down-facing disc is not mirrored)
    const a = Math.atan2(vy, vx) * (down ? 1 : -1);
    const s = islandR(a, k) / r;
    pos.setXY(i, vx * s, vy * s);
  }
  pos.needsUpdate = true; geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = down ? Math.PI / 2 : -Math.PI / 2; m.position.y = y;
  m.receiveShadow = !down; return m;
}
function blobBand(topY, botY, k, mat, { bulge = 1.03, rows = 5, seg = 128, kBot = null } = {}) {
  const pos = [], uv = [], idx = [];
  const kb = kBot == null ? k : kBot;
  for (let j = 0; j < rows; j++) {
    const v = j / (rows - 1), y = topY + (botY - topY) * v;
    const bk = 1 + (bulge - 1) * Math.sin(v * Math.PI);
    const kk = k + (kb - k) * v; // taper between seam radii so adjacent layers meet flush
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, r = islandR(a, kk) * bk;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push(i / seg * 8, v * 2);
    }
  }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m;
}

// ---------- sand path ribbons between the rug and every zone ----------
function quadPt(p0, p1, p2, t) {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
}
const PATH_EXTENDS = { house: [-5.15, -3.55], garden: [-3.15, 5.3], table: [2.05, -4.5], wheel: [5.7, 1.84], campfire: [-6.0, 1.6] };
function ribbonGeo(pts, width, yOff) {
  const pos = [], uv = [], idx = []; let len = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b.x - a.x, tz = b.z - a.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const nx = -tz, nz = tx;
    const w = (typeof width === 'function' ? width(i / (pts.length - 1)) : width) / 2;
    if (i > 0) len += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const y = groundHeightAtSafe(p.x, p.z) + yOff;
    pos.push(p.x + nx * w, y, p.z + nz * w, p.x - nx * w, y, p.z - nz * w);
    uv.push(0, len * 0.42, 1, len * 0.42);
    if (i > 0) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
function buildPaths() {
  const g = new THREE.Group();
  const borderMat = M(0xd7b382, { rough: 1 });
  const sandMat = new THREE.MeshStandardMaterial({ map: sandTexture(), color: 0xffffff, roughness: 1, envMapIntensity: .4 });
  for (const curve of PATH_CURVES) {
    const [p0, p1, p2] = curve.pts;
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const [x, z] = quadPt(p0, p1, p2, i / 30);
      if (Math.hypot(x - RUG.x, z - RUG.z) < 2.72) continue;
      const prev = pts[pts.length - 1];
      if (prev && Math.hypot(x - prev.x, z - prev.z) < 0.12) continue;
      pts.push({ x, z });
    }
    const ext = PATH_EXTENDS[curve.to];
    if (ext) pts.push({ x: ext[0], z: ext[1] });
    if (pts.length < 2) continue;
    const border = new THREE.Mesh(ribbonGeo(pts, 0.84, 0.010), borderMat); border.receiveShadow = true; g.add(border);
    const sand = new THREE.Mesh(ribbonGeo(pts, 0.62, 0.018), sandMat); sand.receiveShadow = true; g.add(sand);
    // rounded end cap where the path meets a zone
    const end = pts[pts.length - 1];
    for (const [r, mat, yo] of [[0.42, borderMat, 0.011], [0.31, sandMat, 0.019]]) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(r, 20), mat);
      cap.rotation.x = -Math.PI / 2; cap.position.set(end.x, groundHeightAtSafe(end.x, end.z) + yo, end.z); cap.receiveShadow = true; g.add(cap);
    }
  }
  // a few little pebbles dotted along the paths
  const pebMat = M(0xe8d2ad, { rough: 1 });
  PATH_CURVES.forEach((curve, ci) => {
    const [p0, p1, p2] = curve.pts;
    for (const t of [0.35, 0.7]) {
      const [x, z] = quadPt(p0, p1, p2, t);
      if (Math.hypot(x - RUG.x, z - RUG.z) < 2.9) continue;
      const peb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), pebMat);
      peb.scale.set(1.25, 0.45, 0.95); peb.position.set(x + 0.48 * (ci % 2 ? 1 : -1), groundHeightAtSafe(x, z) + 0.026, z + 0.16); g.add(peb);
    }
  });
  return g;
}

function buildGround(){
  const g=new THREE.Group();
  // ---- layered pastel diorama island: lush grass top + clay/earth strata ----
  // lids overlap the lip roots radially + vertically so no hairline gap can open at the island rim
  const grassTop = groundDisc(1.004, GROUND_Y + 0.004, new THREE.MeshStandardMaterial({ map: grassTexture(), color: 0xffffff, roughness: 1, envMapIntensity: .3 }));
  g.add(grassTop);
  // rounded grass lip (hidden in winter)
  const grassLip = blobBand(GROUND_Y + 0.002, GROUND_Y - 0.40, 1.0, M(0x5eb552, { rough: 1 }), { bulge: 1.012, rows: 4 });
  g.add(grassLip);
  // opaque winter snow blanket: covers the whole lawn, sits under paths, rug and props
  const snowTop = groundDisc(1.006, GROUND_Y + 0.006, new THREE.MeshStandardMaterial({ map: snowTexture(), color: 0xffffff, roughness: .94, envMapIntensity: .28 }));
  snowTop.receiveShadow = true; snowTop.visible = false; g.add(snowTop);
  const snowLip = blobBand(GROUND_Y + 0.004, GROUND_Y - 0.40, 1.003, M(0xdce8f6, { rough: .95 }), { bulge: 1.012, rows: 4 });
  snowLip.visible = false; g.add(snowLip);
  g.userData = { grassTop, grassLip, snowTop, snowLip };
  // earthy strata: warm terracotta, cream clay, deep umber base.
  // Each layer starts at the exact radius where the previous one ends, so there are no gaps/holes.
  g.add(blobBand(GROUND_Y - 0.40, GROUND_Y - 0.90, 1.0, M(0xc98a5c, { rough: 1 }), { bulge: 1.032, rows: 5, kBot: 0.95 }));
  g.add(blobBand(GROUND_Y - 0.90, GROUND_Y - 1.32, 0.95, M(0xe6bb8c, { rough: 1 }), { bulge: 1.032, rows: 5, kBot: 0.88 }));
  g.add(blobBand(GROUND_Y - 1.32, GROUND_Y - 1.70, 0.88, M(0xb27551, { rough: 1 }), { bulge: 1.02, rows: 5, kBot: 0.78 }));
  g.add(groundDisc(0.78, GROUND_Y - 1.70, M(0x8d5a3e, { rough: 1 }), 96, true));
  // sandy paths
  g.add(buildPaths());

  // ---- layered round rug plaza (top exactly RUG_Y) ----
  const rug=(radius,top,h,color,rough=1)=>{
    const m=shadow(new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,h,64),M(color,{rough})));
    m.position.set(RUG.x,top-h/2,RUG.z); g.add(m); return m;
  };
  rug(2.60,.532,.030,0xf6e8d2);
  rug(2.16,.564,.034,0xffa9c3);
  rug(1.60,RUG_Y,.034,0xfff8ee);
  // scalloped cream petals around the rug edge
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .026, 16), M(0xfff3e2, { rough: 1 }));
    petal.position.set(RUG.x + Math.cos(a) * 2.68, .516, RUG.z + Math.sin(a) * 2.68); petal.receiveShadow = true; g.add(petal);
  }
  // stitched ring + tiny hearts on the pink band
  const stitch=new THREE.Mesh(new THREE.TorusGeometry(1.86,.022,6,64),M(0xfff4f7,{rough:1}));
  stitch.rotation.x=Math.PI/2; stitch.position.set(RUG.x,RUG_Y+.003,RUG.z); g.add(stitch);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + .3;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), M(0xfff4f7, { rough: 1 }));
    dot.position.set(RUG.x + Math.cos(a) * 1.86, RUG_Y + .012, RUG.z + Math.sin(a) * 1.86); g.add(dot);
  }
  return g;
}
function groundHeightAtSafe(x,z){
  const d=Math.hypot(x-RUG.x,z-RUG.z);
  if(d<=1.6)return RUG_Y; if(d<=2.16)return .564; if(d<=2.6)return .532; return GROUND_Y;
}

// ---------- classic cottage (Animal Crossing reference: cream walls, tiled gable roof) ----------
function archShape(w, h, r) {
  // rounded-top door / window opening: straight sides and a half-circle top
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - r);
  s.absarc(0, h - r, r, Math.PI, 0, true);
  s.lineTo(w / 2, 0); s.closePath();
  return s;
}
function archMesh(w, h, r, depth, mat) {
  const geo = new THREE.ExtrudeGeometry(archShape(w, h, r), { depth, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1, curveSegments: 16 });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
function buildHouse(){
  // base at local y = 0, front faces +z
  const g = new THREE.Group();
  const wallMat = M(0xfff3e1, { rough: .95 });
  const trimMat = M(0xf7e3c6, { rough: .9 });
  const woodMat = M(0xa96f45, { rough: .9 });
  const woodDark = M(0x7b4f33, { rough: .92 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTexture(), color: 0xffffff, roughness: .8, metalness: 0, envMapIntensity: .35 });
  const roofDark = M(0xa9432c, { rough: .85 });
  const doorMat = M(0x2d8d84, { rough: .5, env: 1.0 });
  const glassMat = M(0xffe8b6, { rough: .3, emissive: 0xffcf82, emissiveIntensity: .8, env: 1.1 });
  const stoneMat = M(0xe7d3bc, { rough: .95 });

  // stone foundation + cream body
  const base = shadow(new THREE.Mesh(new THREE.BoxGeometry(2.06, .18, 1.72), stoneMat)); base.position.y = .09; g.add(base);
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.32, 1.56), wallMat)); body.position.y = .84; g.add(body);
  // timber corner posts + beam
  for (const [px, pz] of [[-.9, .72], [.9, .72], [-.9, -.72], [.9, -.72]]) {
    const post = shadow(new THREE.Mesh(new THREE.BoxGeometry(.11, 1.34, .11), woodMat)); post.position.set(px, .85, pz); g.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.96, .08, 1.62), woodMat); beam.position.y = 1.47; g.add(beam);

  // front & back gables
  for (const z of [.74, -.74]) {
    const tri = new THREE.Shape(); tri.moveTo(-.95, 0); tri.lineTo(.95, 0); tri.lineTo(0, .9); tri.closePath();
    const gm = shadow(new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: .08, bevelEnabled: false }), wallMat));
    gm.position.set(0, 1.5, z); g.add(gm);
  }

  // steep tiled gable roof (two slabs + ridge cap + bargeboards)
  const ang = Math.atan2(1.06, 1.2);
  for (const s of [-1, 1]) {
    const slab = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.74, .11, 2.04), roofMat));
    slab.position.set(s * .60, 1.90, 0); slab.rotation.z = -s * ang; g.add(slab);
    // eave fascia: a short trim running along the roof edge (no beams poking out sideways)
    const eave = shadow(new THREE.Mesh(new THREE.BoxGeometry(.085, .11, 2.09), roofDark));
    eave.position.set(s * 1.25, 1.325, 0); g.add(eave);
    // wooden bargeboards framing the gable edges
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.68, .055, .06), woodDark);
    board.position.set(s * .58, 1.905, 1.045); board.rotation.z = -s * ang; g.add(board);
    const board2 = board.clone(); board2.position.z = -1.045; g.add(board2);
  }
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, 2.08, 12), roofDark);
  ridge.rotation.x = Math.PI / 2; ridge.position.y = 2.44; g.add(ridge);

  // stone chimney with a warm dark opening
  for (let i = 0; i < 3; i++) {
    const block = shadow(new THREE.Mesh(new THREE.BoxGeometry(.36, .26, .36), i % 2 ? M(0xddc6ae, { rough: .95 }) : stoneMat));
    block.position.set(.56, 1.82 + i * .27, -.36); g.add(block);
  }
  const cap = shadow(new THREE.Mesh(new THREE.BoxGeometry(.46, .09, .46), M(0xcbb49d, { rough: .9 }))); cap.position.set(.56, 2.535, -.36); g.add(cap);
  const flue = new THREE.Mesh(new THREE.BoxGeometry(.2, .05, .2), M(0x5b4236, { rough: 1 })); flue.position.set(.56, 2.59, -.36); g.add(flue);
  g.userData.chimneyLocal = new THREE.Vector3(.56, 2.60, -.36);

  // round attic window in the front gable
  const attic = new THREE.Mesh(new THREE.CylinderGeometry(.235, .235, .08, 24), glassMat);
  attic.rotation.x = Math.PI / 2; attic.position.set(0, 1.96, .83); g.add(attic);
  const atticFrame = new THREE.Mesh(new THREE.TorusGeometry(.235, .045, 10, 26), woodMat);
  atticFrame.position.set(0, 1.96, .87); g.add(atticFrame);
  for (const [w, h] of [[.42, .035], [.035, .42]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), woodDark); bar.position.set(0, 1.96, .885); g.add(bar);
  }

  // arched teal front door + wooden frame + stone step
  const doorFrame = archMesh(.72, 1.02, .36, .06, trimMat); doorFrame.position.set(-.33, .17, .75); g.add(doorFrame);
  const door = archMesh(.58, .94, .29, .07, doorMat); door.position.set(-.33, .18, .79); g.add(door);
  for (const px of [-.12, .04, .2]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(.018, .62, .02), M(0x1f6f68, { rough: .7 }));
    plank.position.set(-.33 + px, .55, .875); g.add(plank);
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 10), M(0xf5c860, { rough: .35, metal: .35 })); knob.position.set(-.12, .62, .89); g.add(knob);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(.82, .07, .14), woodMat); lintel.position.set(-.33, 1.13, .82); g.add(lintel);
  const step = shadow(new THREE.Mesh(new THREE.BoxGeometry(.86, .12, .42), stoneMat)); step.position.set(-.33, .06, 1.0); g.add(step);

  // side window with teal shutters + flower box
  const win = new THREE.Mesh(new THREE.BoxGeometry(.5, .56, .06), glassMat); win.position.set(.46, 1.03, .83); g.add(win);
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(.62, .68, .09), trimMat); winFrame.position.set(.46, 1.03, .79); g.add(winFrame);
  const winInner = new THREE.Mesh(new THREE.BoxGeometry(.48, .54, .04), glassMat); winInner.position.set(.46, 1.03, .845); g.add(winInner);
  for (const [w, h] of [[.48, .035], [.035, .54]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), woodMat); bar.position.set(.46, 1.03, .87); g.add(bar);
  }
  for (const s of [-1, 1]) {
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(.14, .58, .05), M(0x62a99e, { rough: .8 }));
    shutter.position.set(.46 + s * .39, 1.03, .82); g.add(shutter);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(.09, .04, .02), M(0x4c8c83, { rough: .9 }));
    slit.position.set(.46 + s * .39, 1.03, .855); g.add(slit);
  }
  const box = new THREE.Mesh(new THREE.BoxGeometry(.66, .15, .18), woodMat); box.position.set(.46, .66, .9); g.add(box);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(.58, .04, .13), M(0x7d4f33, { rough: 1 })); soil.position.set(.46, .73, .9); g.add(soil);
  for (let i = 0; i < 4; i++) {
    const f = buildFlower([0xffb3c8, 0xffe08a, 0xffffff, 0xffb3c8][i]);
    f.position.set(.22 + i * .16, .76, .92); g.add(f);
  }

  // tiny wall lantern by the door + soft halo
  const lampPost = new THREE.Mesh(new THREE.BoxGeometry(.05, .16, .05), woodDark); lampPost.position.set(-.78, 1.12, .82); g.add(lampPost);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(.11, .15, .11), new THREE.MeshBasicMaterial({ color: 0xffdf9e })); lamp.position.set(-.78, 1.0, .86); g.add(lamp);
  const lampHalo = makeGlow(0xffcf82, .8, .25); lampHalo.position.set(-.78, 1.0, .92); g.add(lampHalo);
  const doorLight = new THREE.PointLight(0xffc97e, .55, 2.2); doorLight.position.set(-.5, 1.1, 1.05); g.add(doorLight);

  // warm window glow used by the night lighting
  const winGlow = makeGlow(0xffdca0, 1.9, 0); winGlow.position.set(.46, 1.05, 1.02); g.add(winGlow);
  g.userData.winGlow = winGlow;
  g.userData.extraGlows = [lampHalo];
  g.scale.setScalar(1.12);
  return g;
}

// strawberry house (reference: plump pink berry with leafy cap, seeds and round window)
function buildStrawberryHouse(){
  const g = new THREE.Group();
  const R = 1.30, cy = 1.14;
  const berryMat = M(0xff6f96, { rough: .5, env: 1.05 });
  const berry = shadow(new THREE.Mesh(new THREE.SphereGeometry(R, 36, 26), berryMat));
  berry.scale.set(1.03, .98, 1.03); berry.position.y = cy; g.add(berry);
  // soft lighter belly at the bottom front
  const belly = new THREE.Mesh(new THREE.SphereGeometry(R * .72, 24, 18), M(0xff9ab6, { rough: .55, env: .9 }));
  belly.scale.set(1, .5, 1); belly.position.set(0, .32, .1); g.add(belly);
  // pale seeds scattered over the berry (skip the doorway)
  const seedMat = M(0xffe3ea, { rough: .6, env: .7 });
  for (let i = 0; i < 30; i++) {
    const yN = -.45 + ((i * 7) % 11) / 11 * 1.15;
    const a = i * 2.399;
    const rad = Math.sqrt(Math.max(.08, 1 - yN * yN));
    const x = Math.cos(a) * rad * R * 1.02, z = Math.sin(a) * rad * R * 1.02, y = cy + yN * R * .98;
    if (z > .62 && Math.abs(x) < .5 && y < 1.35) continue;
    const seed = new THREE.Mesh(new THREE.SphereGeometry(.085, 10, 8), seedMat);
    seed.scale.set(.9, 1.25, .38); seed.position.set(x, y, z);
    seed.lookAt(0, cy, 0); g.add(seed);
  }
  // big leafy crown: broad drooping leaves sitting on top of the berry + curvy stem
  const leafMat = M(0x62c654, { rough: .75, env: .5 }), leafMat2 = M(0x4fb347, { rough: .75, env: .5 });
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const leaf = shadow(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), i % 2 ? leafMat : leafMat2));
    leaf.scale.set(.68, .12, .31);
    leaf.position.set(Math.cos(a) * .62, 2.34 - (i % 3) * .025, Math.sin(a) * .62);
    leaf.rotation.set(0, -a, -.52);
    g.add(leaf);
  }
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + .35;
    const leaf = shadow(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), i % 2 ? leafMat : leafMat2));
    leaf.scale.set(.46, .11, .25); leaf.position.set(Math.cos(a) * .34, 2.48, Math.sin(a) * .34);
    leaf.rotation.set(0, -a, -.26); g.add(leaf);
  }
  const calyx = shadow(new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 10), leafMat2));
  calyx.scale.set(1, .5, 1); calyx.position.set(0, 2.42, 0); g.add(calyx);
  const stem = shadow(new THREE.Mesh(new THREE.CylinderGeometry(.06, .1, .42, 10), M(0x4fb347, { rough: .9 })));
  stem.position.set(.02, 2.62, 0); stem.rotation.z = .2; g.add(stem);
  const stemTop = new THREE.Mesh(new THREE.SphereGeometry(.085, 10, 8), M(0x439c3d, { rough: .9 })); stemTop.position.set(.07, 2.83, 0); g.add(stemTop);

  // rounded berry-coloured entry porch: a flat arched projection so the whole door sits proud of the berry
  const portal = shadow(archMesh(1.0, 1.34, .5, .52, berryMat)); portal.position.set(0, .05, .84); g.add(portal);
  // arched pink door with a cream-pink frame, planks and a golden knob
  const frame = shadow(archMesh(.84, 1.18, .42, .07, M(0xffc9d7, { rough: .85 }))); frame.position.set(0, .05, 1.37); g.add(frame);
  const door = archMesh(.64, 1.04, .32, .06, M(0xff9ab7, { rough: .55, env: .9 })); door.position.set(0, .08, 1.45); g.add(door);
  for (const px of [-.15, .0, .15]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(.018, .66, .02), M(0xe87fa4, { rough: .8 }));
    plank.position.set(px, .49, 1.542); g.add(plank);
  }
  const knobD = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 10), M(0xf5c860, { rough: .35, metal: .35 })); knobD.position.set(.2, .55, 1.555); g.add(knobD);
  const step = shadow(new THREE.Mesh(new THREE.BoxGeometry(.98, .1, .42), M(0xffd4df, { rough: .9 }))); step.position.set(0, .05, 1.36); g.add(step);

  // round window with a pink frame and cross bars, sitting on the berry surface
  const winG = new THREE.Group(); winG.position.set(.776, 1.42, 1.085); winG.rotation.y = .62; g.add(winG);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .07, 22), M(0xffe8b6, { rough: .3, emissive: 0xffcf82, emissiveIntensity: .8, env: 1.1 }));
  glass.rotation.x = Math.PI / 2; winG.add(glass);
  const winFrame = new THREE.Mesh(new THREE.TorusGeometry(.24, .05, 10, 24), M(0xffd3df, { rough: .8 })); winG.add(winFrame);
  for (const [w, h] of [[.42, .032], [.032, .42]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), M(0xffb7cc, { rough: .8 })); bar.position.z = .03; winG.add(bar);
  }
  const winGlow = makeGlow(0xffd9a0, 1.6, 0); winGlow.position.set(0, 0, .22); winG.add(winGlow);
  g.userData.winGlow = winGlow;

  // tiny round side window on the left, also flush on the berry surface
  const side = new THREE.Group(); side.position.set(-.766, 1.22, 1.121); side.rotation.y = -.6; g.add(side);
  const sideGlass = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .06, 18), M(0xffe8b6, { rough: .3, emissive: 0xffcf82, emissiveIntensity: .7 }));
  sideGlass.rotation.x = Math.PI / 2; side.add(sideGlass);
  const sideFrame = new THREE.Mesh(new THREE.TorusGeometry(.14, .035, 8, 18), M(0xffd3df, { rough: .8 })); side.add(sideFrame);
  g.userData.chimneyLocal = null;
  g.scale.setScalar(1.12);
  return g;
}

function buildFlower(color=PAL.pink){
  const g=new THREE.Group();
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.018,.024,.3,6),M(PAL.leafDark,{rough:1}));
  stem.position.y=.15; g.add(stem);
  for(let i=0;i<5;i++){
    const p=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),M(color,{rough:.95}));
    const a=i/5*Math.PI*2; p.position.set(Math.cos(a)*.08,.32,Math.sin(a)*.08); p.scale.z=.6; g.add(p);
  }
  const c=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),M(PAL.yellow,{rough:.9}));
  c.position.y=.33; g.add(c);
  g.userData.sway=Math.random()*6.28;
  return g;
}

function buildTree(variant='round'){
  const g=new THREE.Group();
  const foliage = []; g.userData.foliage = foliage;
  // tapered trunk with a root flare
  const trunk=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.15,.23,1.0,12),M(0xa86f45,{rough:.95})));
  trunk.position.y=.5; g.add(trunk);
  const rootMat=M(0x8e5b39,{rough:1});
  for(const a of [.4,2.5,4.6]){
    const root=new THREE.Mesh(new THREE.SphereGeometry(.18,10,8),rootMat);
    root.scale.set(1.4,.55,1.1); root.position.set(Math.cos(a)*.16,.06,Math.sin(a)*.16); g.add(root);
  }
  if(variant==='pine'){
    const cols=[0x4fae5c,0x5bbc66,0x4aa456,0x69c773];
    const roles=['base','light','base','dark'];
    for(let i=0;i<4;i++){
      const mat=M(cols[i],{rough:1});
      const cone=shadow(new THREE.Mesh(new THREE.ConeGeometry(.78-i*.16,1.02,14),mat));
      cone.position.y=1.0+i*.52; g.add(cone);
      foliage.push({ mesh: cone, kind: 'pine', role: roles[i] });
    }
    return g;
  }
  const blossom=variant==='blossom';
  const kind = blossom ? 'blossom' : 'green';
  const baseCol=blossom?0xffb7cf:0x63c355;
  const lightCol=blossom?0xffcfe0:0x8adc70;
  const darkCol=blossom?0xf59fbd:0x4fae49;
  const clusters=[
    [0,1.58,0,.86,0],[.56,1.46,.14,.58,1],[-.56,1.5,-.12,.6,2],
    [.14,1.98,.12,.62,1],[-.3,2.02,-.08,.55,0],[.52,1.92,-.28,.42,2],[-.5,1.86,.3,.4,1],
    [0,1.34,.42,.46,2],
  ];
  for(const [x,y,z,r,tone] of clusters){
    const col=tone===1?lightCol:(tone===2?darkCol:baseCol);
    const b=shadow(new THREE.Mesh(new THREE.SphereGeometry(r,18,14),M(col,{rough:.95})));
    b.position.set(x,y,z); g.add(b);
    foliage.push({ mesh: b, kind, role: tone === 1 ? 'light' : (tone === 2 ? 'dark' : 'base') });
  }
  // sunlit highlights on the upper-left of the canopy
  for(const [x,y,z,r] of [[-.22,2.12,.06,.24],[.18,1.72,.5,.2],[-.32,1.66,.34,.18]]){
    const hi=new THREE.Mesh(new THREE.SphereGeometry(r,12,10),M(blossom?0xffe3ee:0xa9e98c,{rough:.9}));
    hi.position.set(x,y,z); g.add(hi);
    foliage.push({ mesh: hi, kind, role: 'hi' });
  }
  // blossom petals / little fruit dots
  const dotCols=blossom?[0xffe6f0,0xffffff,0xffd1e2]:[0xfff0c2,0xffc3d6,0xffe3a0];
  for(let i=0;i<10;i++){
    const a=i/10*6.28+((i*3)%5)*.3, el=((i*7)%10)/10*1.4-.2;
    const d=new THREE.Mesh(new THREE.SphereGeometry(.055+((i*5)%3)*.018,8,6),M(dotCols[i%3],{rough:.8,env:.8}));
    d.position.set(Math.cos(a)*Math.cos(el)*.68, 1.48+Math.sin(el)*.62, Math.sin(a)*Math.cos(el)*.62);
    g.add(d); foliage.push({ mesh: d, kind, role: 'dot' + (i % 3) });
  }
  return g;
}

function buildFlowerbed(){
  const g=new THREE.Group();
  const soil=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.52,.58,.12,18),M(0x9a6a4a,{rough:1})));
  soil.position.y=.06; g.add(soil);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.56,.045,8,22),M(0xfff3e2,{rough:.9}));
  rim.rotation.x=Math.PI/2; rim.position.y=.12; g.add(rim);
  for(let i=0;i<5;i++){
    const a=i/5*Math.PI*2+.3, r=i===0?0:.3;
    const f=buildFlower([PAL.pink,PAL.yellow,PAL.lav,PAL.mint,0xffc3d6][i]);
    f.position.set(Math.cos(a)*r,.13,Math.sin(a)*r); f.scale.setScalar(.9); g.add(f);
  }
  return g;
}

// cozy wooden bench with a pastel cushion — placeable in free mode
function buildBench(){
  const g=new THREE.Group();
  const wood=M(0xcf9563,{rough:.85}), woodD=M(0xa9744a,{rough:.9}), cushion=M(PAL.pink,{rough:.7});
  const seat=shadow(new THREE.Mesh(new THREE.BoxGeometry(1.25,.09,.44),wood)); seat.position.y=.4; g.add(seat);
  const pad=shadow(new THREE.Mesh(new THREE.BoxGeometry(1.1,.07,.38),cushion)); pad.position.y=.47; g.add(pad);
  for(let i=0;i<2;i++){ const sl=shadow(new THREE.Mesh(new THREE.BoxGeometry(1.25,.14,.06),wood)); sl.position.set(0,.68+i*.2,-.2); sl.rotation.x=-.12; g.add(sl); }
  for(const sx of [-1,1]){
    const legF=shadow(new THREE.Mesh(new THREE.BoxGeometry(.08,.4,.08),woodD)); legF.position.set(sx*.52,.2,.16); g.add(legF);
    const legB=shadow(new THREE.Mesh(new THREE.BoxGeometry(.08,.72,.08),woodD)); legB.position.set(sx*.52,.36,-.18); g.add(legB);
    const arm=shadow(new THREE.Mesh(new THREE.BoxGeometry(.08,.07,.46),wood)); arm.position.set(sx*.6,.6,0); g.add(arm);
  }
  return g;
}

// placeable props for free mode (also used for the translucent placement ghost)
export function buildFreeProp(type){
  let g;
  if(type==='lantern'){ g=buildLantern(); g.scale.setScalar(1.35); }
  else if(type==='flowerbed'){ g=buildFlowerbed(); }
  else if(type==='tree'){ g=buildTree('round'); g.scale.setScalar(.82); }
  else if(type==='bush'){ g=buildBush(1.05,false); }
  else if(type==='rock'){ g=buildRock(.9); }
  else if(type==='bench'){ g=buildBench(); }
  else { g=new THREE.Group(); }
  g.userData.propType=type;
  return g;
}

// ---------- lush shrubs & boulders (island dressing) ----------
function buildBush(scale = 1, blossom = false) {
  const g = new THREE.Group();
  const kind = blossom ? 'blossom' : 'green';
  const foliage = [], blossoms = [];
  g.userData.foliage = foliage; g.userData.blossoms = blossoms;
  const cols = blossom ? [0xffc2d8, 0xffd5e4, 0xf7adc8] : [0x66c255, 0x7bd266, 0x55b349];
  const roles = ['base', 'light', 'dark'];
  const blobs = [[0, .3, 0, .38], [.3, .24, .1, .26], [-.28, .25, -.08, .27], [.05, .5, .04, .28], [-.12, .36, .24, .22]];
  blobs.forEach(([x, y, z, r], i) => {
    const b = shadow(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 11), M(cols[i % 3], { rough: 1 })));
    b.scale.y = .82; b.position.set(x, y, z); g.add(b);
    foliage.push({ mesh: b, kind, role: roles[i % 3] });
  });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + .4;
    const f = buildFlower(blossom ? [0xffffff, 0xffe3ee, 0xfff0c2][i % 3] : [PAL.pink, PAL.yellow, 0xffffff][i % 3]);
    f.position.set(Math.cos(a) * .34, .42 + (i % 2) * .1, Math.sin(a) * .3); f.scale.setScalar(.9); g.add(f);
    blossoms.push(f);
  }
  g.scale.setScalar(scale);
  return g;
}
function buildRock(scale = 1) {
  const g = new THREE.Group();
  const cols = [0xc9bfd2, 0xd9cdd2, 0xb9b0c6];
  const blobs = [[0, .16, 0, .3], [.26, .1, .08, .19], [-.22, .11, -.06, .17]];
  blobs.forEach(([x, y, z, r], i) => {
    const b = shadow(new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), M(cols[i % 3], { rough: .95 })));
    b.scale.set(1.1, .78, .95); b.position.set(x, y, z); g.add(b);
  });
  g.scale.setScalar(scale);
  return g;
}

// ---------- wild forageables: berry bushes, four-leaf clover patches, mushroom clusters ----------
function buildForageNode(item) {
  const g = new THREE.Group();
  if (item === 'berry') {
    // low leafy bush dotted with plump blue forest berries
    const leafCols = [0x4fae57, 0x63c465, 0x3f9a4f, 0x7ad37a];
    const blobs = [[0, .26, 0, .30], [.24, .22, .06, .23], [-.24, .21, -.03, .22], [.06, .40, .05, .23], [-.10, .25, .22, .18], [.13, .24, -.21, .19]];
    blobs.forEach(([x, y, z, r], i) => {
      const b = shadow(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 11), M(leafCols[i % leafCols.length], { rough: .95 })));
      b.scale.y = .82; b.position.set(x, y, z); g.add(b);
    });
    const berryCols = [0x6f7fe8, 0x5c6fd8, 0x8b7ef0, 0x4f62c9];
    const berries = [[.10, .36, .28], [-.20, .35, .22], [.31, .30, .10], [-.31, .30, .06], [.04, .50, .10], [-.10, .30, -.26], [.20, .28, -.22], [0, .46, -.16], [-.28, .36, -.12]];
    berries.forEach(([x, y, z], i) => {
      const b = shadow(new THREE.Mesh(new THREE.SphereGeometry(.065, 12, 10), M(berryCols[i % berryCols.length], { rough: .35, env: 1.0 })));
      b.position.set(x, y, z); g.add(b);
      const hi = new THREE.Mesh(new THREE.SphereGeometry(.018, 6, 5), new THREE.MeshBasicMaterial({ color: 0xdfe6ff }));
      hi.position.set(x - .022, y + .032, z + .05); g.add(hi);
    });
    for (let i = 0; i < 3; i++) {
      const lf = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), M(0x7ad37a, { rough: .9 }));
      lf.scale.set(1.1, .32, .7); lf.position.set((i - 1) * .10, .56, .02); lf.rotation.z = (i - 1) * .5; g.add(lf);
    }
  } else if (item === 'clover') {
    // patch of iconic four-leaf clovers with tiny pale blossoms
    const leafMat = M(0x46b866, { rough: .8, emissive: 0x0f5a2a, emissiveIntensity: .18 });
    const leafMat2 = M(0x62cc7a, { rough: .8, emissive: 0x0f5a2a, emissiveIntensity: .15 });
    const patch = [[0, 0, .95, 1.0], [.30, .10, .72, 2.1], [-.27, .12, .68, 4.0], [.08, -.28, .62, 3.2], [-.22, -.22, .55, 1.4]];
    patch.forEach(([px, pz, s, rot], k) => {
      const c = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.012, .016, .16 * s, 6), M(0x3f9a4f, { rough: .9 }));
      stem.position.y = .08 * s; c.add(stem);
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * Math.PI * 2 + Math.PI / 4;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(.072 * s, 10, 7), k % 2 ? leafMat2 : leafMat);
        leaf.scale.set(1.15, .26, .85);
        leaf.position.set(Math.cos(a) * .075 * s, .17 * s, Math.sin(a) * .075 * s);
        leaf.rotation.y = -a; leaf.rotation.z = -.18;
        c.add(leaf);
      }
      const bud = new THREE.Mesh(new THREE.SphereGeometry(.025 * s, 8, 6), M(0xfff3f8, { rough: .7, emissive: 0xffd9e8, emissiveIntensity: .15 }));
      bud.position.y = .20 * s; c.add(bud);
      c.position.set(px, .01, pz); c.rotation.y = rot; g.add(c);
    });
  } else {
    // warm woodland mushroom family (stands apart from the small pastel lawn mushrooms)
    const shrooms = [[0, 0, 1.0, 0], [.22, .08, .72, 1], [-.18, .12, .62, 2]];
    const capCols = [0xc9763f, 0xd68a4f, 0xb86636];
    const stemMat = M(0xfff1dc, { rough: .9 });
    shrooms.forEach(([px, pz, s, rot], i) => {
      const m = new THREE.Group();
      const stem = shadow(new THREE.Mesh(new THREE.CylinderGeometry(.045 * s, .062 * s, .22 * s, 10), stemMat));
      stem.position.y = .11 * s; m.add(stem);
      const cap = shadow(new THREE.Mesh(new THREE.SphereGeometry(.16 * s, 16, 12, 0, Math.PI * 2, 0, Math.PI * .58), M(capCols[i % 3], { rough: .62, env: .8 })));
      cap.position.y = .22 * s; cap.scale.set(1.05, .82, 1.05); m.add(cap);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.15 * s, .022 * s, 7, 20), M(0xfff1dc, { rough: .9 }));
      rim.rotation.x = Math.PI / 2; rim.position.y = .205 * s; m.add(rim);
      for (const [dx, dz, r] of [[.05, .05, .032], [-.06, .02, .026], [.01, -.07, .028], [-.02, .08, .02]]) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(r * s, 8, 6), M(0xfff7e8, { rough: .8 }));
        dot.position.set(dx * s, .275 * s, dz * s); m.add(dot);
      }
      m.position.set(px, 0, pz); m.rotation.y = rot; g.add(m);
    });
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(.028, .13, 5), M(i % 2 ? 0x5eb552 : 0x7dd17a, { rough: 1 }));
      const a = i / 4 * Math.PI * 2 + .4;
      blade.position.set(Math.cos(a) * .10, .065, Math.sin(a) * .10); blade.rotation.z = Math.cos(a) * .35; blade.rotation.x = Math.sin(a) * .35; g.add(blade);
    }
  }
  g.userData.forage = true;
  return g;
}
// seasonal re-tint for wild forageables (green leaves turn frosty in winter and warm in autumn;
// berries, mushroom caps and stems keep their colours so the nodes still read as useful)
const FORAGE_TINT = {
  autumn: { 0x4fae57: 0xc98a3a, 0x63c465: 0xe0a64a, 0x3f9a4f: 0xa86e2e, 0x7ad37a: 0xf0c060, 0x46b866: 0xc9963f, 0x62cc7a: 0xe6b052, 0x5eb552: 0xb37c33, 0x7dd17a: 0xdaa54a },
  winter: { 0x4fae57: 0x7a9a94, 0x63c465: 0x94b4ac, 0x3f9a4f: 0x648680, 0x7ad37a: 0xb7d4cd, 0x46b866: 0x86a8a0, 0x62cc7a: 0xa8c8c0, 0x5eb552: 0x7a9a94, 0x7dd17a: 0xb7d4cd },
};
function paintForage(root, season) {
  const map = FORAGE_TINT[season] || null;
  root.traverse(o => {
    const m = o.material;
    if (!m || !m.color) return;
    if (m.userData.baseForageHex == null) m.userData.baseForageHex = m.color.getHex();
    const base = m.userData.baseForageHex;
    const next = map && map[base] != null ? map[base] : base;
    m.color.setHex(next);
  });
}

// ---------- meadow friends (chibi v4: big glossy eyes, round heads, tiny outfits) ----------
function buildFriend(key){
  const g=new THREE.Group();
  const eyes=[];
  const E=(x,y,z,r,opts={})=>{ const e=chibiEye(g,x,y,z,{r,...opts}); eyes.push(e); return e; };
  // blush + features are placed on the head ellipsoid surface
  const makeFace=(H)=>({
    surf:(dx,dy)=>H.rz*Math.sqrt(Math.max(0,1-(dx/H.rx)**2-(dy/H.ry)**2)),
    eye:(dx,dy,r=H.rx*.22)=>E(dx,H.y+dy,H.rz*Math.sqrt(Math.max(0,1-(dx/H.rx)**2-(dy/H.ry)**2))-.02,r),
    blush:(dx,dy,color=0xff9aae,rx=.095,ry=.06)=>chibiBlush(g,dx,H.y+dy,H.rz*Math.sqrt(Math.max(0,1-(dx/H.rx)**2-(dy/H.ry)**2))+.005,{rx,ry,color,opacity:.62}),
  });

  if(key==='hryunik'){ // piglet — soft pink, mint overalls, curly tail
    const fur=0xffb9cb, dark=0xf497b2, cream=0xffe6ee, cloth=0x9fdfc9, clothD=0x7fcfb5;
    ell(g,0,.52,0,.38,.40,.38,fur); // body
    ell(g,0,.40,0,.385,.27,.385,cloth); // overalls bottom
    ell(g,0,.60,.36,.24,.17,.085,cloth); // bib
    for(const s of[-1,1]){
      const strap=new THREE.Mesh(new THREE.CapsuleGeometry(.035,.12,6,10),clay(cloth,{rough:.9}));
      strap.position.set(s*.15,.71,.31); strap.rotation.x=.18; strap.rotation.z=s*-.12; strap.castShadow=true; g.add(strap);
      const btn=new THREE.Mesh(new THREE.SphereGeometry(.032,12,10),clay(0xffd166,{rough:.5})); btn.position.set(s*.07,.63,.447); g.add(btn);
    }
    const H={y:1.2,rx:.54,ry:.50,rz:.50}; ell(g,0,H.y,0,H.rx,H.ry,H.rz,fur);
    for(const s of[-1,1]) roundEar(g,s*.38,H.y+.33,-.02,{color:dark,inner:0xffa9c2,r:.17,depth:.085,tilt:s*.55});
    const F=makeFace(H);
    F.eye(-.21,.02,.118); F.eye(.21,.02,.118);
    const snout=ell(g,0,H.y-.11,H.rz*.93,.19,.14,.12,0xffa3bb,{rough:.75});
    for(const s of[-1,1]) ell(g,s*.06,H.y-.10,H.rz*.93+.11,.032,.042,.02,0xe0728f,{rough:.6,cast:false});
    chibiMouth(g,0,H.y-.225,H.rz*.93+.02,{s:.048,style:'smile'});
    F.blush(-.38,-.07); F.blush(.38,-.07);
    for(const s of[-1,1]){ chibiArm(g,s*.37,.64,.22,{color:fur,hand:dark,armR:.045,armLen:.09,handR:.06}); chibiFoot(g,s*.18,.075,.16,{color:0xf08fb0,rx:.12,ry:.075,rz:.15}); }
    const tail=new THREE.Mesh(new THREE.TorusGeometry(.07,.025,8,16,Math.PI*1.4),clay(dark,{rough:.9}));
    tail.position.set(0,.58,-.4); tail.rotation.y=Math.PI/2; g.add(tail);
    // propeller beanie: red cap, butter-yellow brim, spinning two-tone propeller
    const hat=new THREE.Group(); hat.position.set(0,H.y+.44,-.03); hat.rotation.x=-.1; g.add(hat);
    const capMat=clay(0xff7b8e,{rough:.82}), hatTrim=clay(0xffe08a,{rough:.75});
    const dome=new THREE.Mesh(new THREE.SphereGeometry(.31,22,14,0,Math.PI*2,0,Math.PI*.52),capMat);
    dome.scale.set(1,.66,1); dome.castShadow=true; hat.add(dome);
    const brim=new THREE.Mesh(new THREE.TorusGeometry(.30,.045,10,28),hatTrim);
    brim.rotation.x=Math.PI/2; brim.scale.set(1,1,.94); brim.position.y=.008; brim.castShadow=true; hat.add(brim);
    for(const s of[-1,1]){
      const seam=new THREE.Mesh(new THREE.TorusGeometry(.305,.012,6,24,Math.PI),clay(0xff9db0,{rough:.8}));
      seam.rotation.set(0,s*Math.PI/2,Math.PI/2); seam.position.y=.01; seam.scale.set(1,.66,1); hat.add(seam);
    }
    const mast=new THREE.Mesh(new THREE.CylinderGeometry(.016,.022,.15,8),clay(0xfff1dc,{rough:.6}));
    mast.position.y=.23; hat.add(mast);
    const bead=new THREE.Mesh(new THREE.SphereGeometry(.036,10,8),hatTrim); bead.position.y=.20; hat.add(bead);
    const prop=new THREE.Group(); prop.position.y=.315; hat.add(prop);
    for(const s of[-1,1]){
      const blade=new THREE.Mesh(new THREE.CapsuleGeometry(.045,.21,6,10),clay(s<0?0xffe08a:0x8fd8e8,{rough:.6}));
      blade.rotation.z=Math.PI/2; blade.scale.set(.42,1,1); blade.position.x=s*.14; blade.castShadow=true; prop.add(blade);
    }
    const propHub=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),capMat); prop.add(propHub);
    g.userData.propeller=prop;
  } else if(key==='misha'){ // honey bear — warm brown, coral tee, honey pot
    const fur=0xd99a5b, dark=0xc78545, cream=0xffe3b8, cloth=0xff9a82;
    ell(g,0,.53,0,.40,.41,.39,fur);
    ell(g,0,.45,0,.41,.25,.40,cloth); // coral tee
    ell(g,0,.60,.39,.23,.16,.08,cloth); // tee chest
    for(const s of[-1,1]){ const b=new THREE.Mesh(new THREE.SphereGeometry(.03,10,8),clay(0xfff1dc,{rough:.6})); b.position.set(s*.09,.69,.472); g.add(b); }
    const H={y:1.22,rx:.56,ry:.52,rz:.52}; ell(g,0,H.y,0,H.rx,H.ry,H.rz,fur);
    for(const s of[-1,1]) roundEar(g,s*.36,H.y+.42,-.02,{color:dark,inner:0xf7c48a,r:.17,depth:.08});
    const F=makeFace(H);
    F.eye(-.22,.02,.125); F.eye(.22,.02,.125);
    ell(g,0,H.y-.11,H.rz*.86,.20,.15,.12,cream,{rough:.9});
    chibiNose(g,0,H.y-.065,H.rz*.86+.12,{color:0x5a4034,s:.052});
    chibiMouth(g,0,H.y-.18,H.rz*.86+.115,{s:.05,style:'w'});
    F.blush(-.38,-.07,0xffb08f); F.blush(.38,-.07,0xffb08f);
    for(const s of[-1,1]){ chibiArm(g,s*.39,.66,.2,{color:fur,hand:dark,armR:.05,armLen:.1,handR:.065}); chibiFoot(g,s*.19,.075,.16,{color:dark,rx:.13,ry:.075,rz:.16}); }
    // honey pot held by the right paw
    const pot=new THREE.Mesh(new THREE.CylinderGeometry(.1,.13,.18,16),clay(0xffd27a,{rough:.45})); pot.position.set(.5,.44,.3); pot.castShadow=true; g.add(pot);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(.1,.025,8,16),clay(0xfff1d6,{rough:.8})); rim.rotation.x=Math.PI/2; rim.position.set(.5,.54,.3); g.add(rim);
    ell(g,.5,.56,.3,.08,.025,.08,0xf6b23c,{rough:.4,cast:false});
  } else if(key==='tisha'){ // donkey — periwinkle, long ears, mane tuft, star clip
    const fur=0xb9bede, dark=0x989ec6, cream=0xeee8f8, earIn=0xf0b6cc;
    ell(g,0,.52,0,.36,.38,.36,fur);
    ell(g,0,.48,.22,.23,.27,.15,cream,{rough:.9}); // belly
    const H={y:1.18,rx:.50,ry:.47,rz:.47}; ell(g,0,H.y,0,H.rx,H.ry,H.rz,fur);
    for(const s of[-1,1]) tallEar(g,s*.19,H.y+.36,-.02,{color:fur,inner:earIn,w:.085,h:.33,depth:.07,tilt:s*.2});
    // floppy mane tuft
    ell(g,0,H.y+.42,-.12,.12,.12,.12,dark); ell(g,0,H.y+.3,-.2,.11,.12,.11,dark); ell(g,0,H.y+.16,-.24,.1,.11,.1,dark);
    const F=makeFace(H);
    F.eye(-.19,.02,.112); F.eye(.19,.02,.112);
    ell(g,0,H.y-.12,H.rz*.88,.18,.14,.12,cream,{rough:.9});
    for(const s of[-1,1]) ell(g,s*.055,H.y-.09,H.rz*.88+.11,.022,.028,.015,0x6d6390,{rough:.6,cast:false});
    chibiMouth(g,0,H.y-.22,H.rz*.88+.10,{s:.048,style:'smile'});
    F.blush(-.35,-.06,0xf59bb5); F.blush(.35,-.06,0xf59bb5);
    for(const s of[-1,1]){ chibiArm(g,s*.36,.62,.2,{color:fur,hand:dark,armR:.045,armLen:.09,handR:.06}); chibiFoot(g,s*.18,.075,.15,{color:dark,rx:.12,ry:.075,rz:.15}); }
    const tl=new THREE.Mesh(new THREE.CylinderGeometry(.022,.028,.42,8),clay(dark,{rough:.9})); tl.position.set(0,.55,-.4); tl.rotation.x=.55; tl.castShadow=true; g.add(tl);
    ell(g,0,.36,-.52,.085,.11,.085,dark);
    // little daisy clip tucked by the ear
    const flower=new THREE.Group();
    for(let i=0;i<5;i++){ const a=i/5*Math.PI*2; ell(flower,Math.cos(a)*.055,Math.sin(a)*.055,0,.045,.045,.03,0xfffdf5,{rough:.85,cast:false}); }
    ell(flower,0,0,.02,.04,.04,.035,0xffd166,{rough:.6,cast:false});
    flower.position.set(.36,H.y+.26,.22); flower.rotation.set(0,.5,0); g.add(flower);
  } else if(key==='pryg'){ // rabbit gardener — white fur, blue overalls, red scarf (ref style)
    const fur=0xfff6ec, cream=0xffffff, earIn=0xffb6cb, blue=0x5f9fd4, blueD=0x4a87bd, red=0xe8604f;
    ell(g,0,.52,0,.36,.38,.36,fur);
    ell(g,0,.40,0,.37,.26,.37,blue); // overalls bottom
    ell(g,0,.60,.36,.23,.17,.085,blue); // bib
    for(const s of[-1,1]){
      const strap=new THREE.Mesh(new THREE.CapsuleGeometry(.035,.12,6,10),clay(blueD,{rough:.9}));
      strap.position.set(s*.14,.71,.31); strap.rotation.x=.18; strap.rotation.z=s*-.12; strap.castShadow=true; g.add(strap);
      const btn=new THREE.Mesh(new THREE.SphereGeometry(.032,12,10),clay(0xffd166,{rough:.5})); btn.position.set(s*.07,.63,.447); g.add(btn);
    }
    const H={y:1.2,rx:.54,ry:.50,rz:.50}; ell(g,0,H.y,0,H.rx,H.ry,H.rz,fur);
    for(const s of[-1,1]) tallEar(g,s*.17,H.y+.36,-.02,{color:fur,inner:earIn,w:.105,h:.38,depth:.08,tilt:s*.16});
    const F=makeFace(H);
    F.eye(-.2,.02,.12); F.eye(.2,.02,.12);
    ell(g,0,H.y-.12,H.rz*.86,.19,.14,.12,cream,{rough:.9});
    chibiNose(g,0,H.y-.09,H.rz*.86+.115,{color:0xff8fa8,s:.042});
    chibiMouth(g,0,H.y-.19,H.rz*.86+.11,{s:.048,style:'w'});
    F.blush(-.36,-.07,0xff9db4); F.blush(.36,-.07,0xff9db4);
    // red scarf
    const scarf=new THREE.Mesh(new THREE.TorusGeometry(.33,.062,12,28),clay(red,{rough:.88})); scarf.rotation.x=Math.PI/2; scarf.scale.set(1,1,.92); scarf.position.set(0,.78,.02); scarf.castShadow=true; g.add(scarf);
    const flap=new THREE.Mesh(new THREE.BoxGeometry(.11,.2,.045),clay(red,{rough:.88})); flap.position.set(.25,.68,.335); flap.rotation.set(.12,.25,.32); flap.castShadow=true; g.add(flap);
    for(const s of[-1,1]){ chibiArm(g,s*.36,.63,.24,{color:fur,hand:fur,armR:.045,armLen:.09,handR:.06}); chibiFoot(g,s*.19,.075,.17,{color:fur,rx:.14,ry:.075,rz:.19}); }
    ell(g,0,.42,-.37,.11,.11,.11,0xffffff,{rough:.95}); // fluffy tail
    // little carrot in paw
    const carrot=new THREE.Mesh(new THREE.ConeGeometry(.045,.16,10),clay(0xff9a3c,{rough:.6})); carrot.position.set(.42,.5,.32); carrot.rotation.z=-.5; carrot.castShadow=true; g.add(carrot);
    ell(g,.37,.58,.32,.05,.04,.04,0x6cc46f,{rough:.8});
  } else if(key==='romashka'){ // owl — cream feathers, big round glasses, book
    const base=0xe9d2ab, dark=0xcfb083, cream=0xfff4e0, beakC=0xffb347;
    ell(g,0,.60,0,.42,.50,.38,base);
    ell(g,0,.56,.26,.28,.36,.16,cream,{rough:.9});
    const H={y:1.26,rx:.46,ry:.42,rz:.42}; ell(g,0,H.y,0,H.rx,H.ry,H.rz,base);
    for(const s of[-1,1]){ const tuft=ell(g,s*.3,H.y+.34,-.02,.08,.17,.07,dark,{rot:[0,0,s*.32]}); }
    // big face discs + glossy eyes + spectacles
    for(const s of[-1,1]){
      ell(g,s*.18,H.y+.03,H.rz*.82,.17,.17,.06,cream,{rough:.9});
      const e=chibiEye(g,s*.18,H.y+.03,H.rz*.82+.05,{r:.095}); eyes.push(e);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.12,.014,8,22),clay(0x9a6b45,{rough:.6})); ring.position.set(s*.18,H.y+.03,H.rz*.82+.075); g.add(ring);
    }
    const bridge=new THREE.Mesh(new THREE.CapsuleGeometry(.012,.1,4,8),clay(0x9a6b45,{rough:.6})); bridge.rotation.z=Math.PI/2; bridge.position.set(0,H.y+.03,H.rz*.82+.075); g.add(bridge);
    // beak
    const beak=new THREE.Mesh(new THREE.ConeGeometry(.065,.14,12),clay(beakC,{rough:.55})); beak.rotation.x=Math.PI/2; beak.position.set(0,H.y-.09,H.rz*.88+.03); beak.castShadow=true; g.add(beak);
    chibiBlush(g,-.31,H.y-.05,H.rz*.8,{rx:.085,ry:.055,color:0xffb0a0});
    chibiBlush(g,.31,H.y-.05,H.rz*.8,{rx:.085,ry:.055,color:0xffb0a0});
    for(const s of[-1,1]){ const w=ell(g,s*.42,.64,.02,.1,.27,.16,dark,{rot:[0,0,s*.22]}); }
    for(const s of[-1,1]) ell(g,s*.15,.06,.12,.1,.06,.14,0xffc84d,{rough:.7});
    // book tucked in right wing
    const bk=new THREE.Mesh(new THREE.BoxGeometry(.24,.035,.3),clay(0x9bb8e8,{rough:.7})); bk.position.set(.46,.56,.26); bk.rotation.set(.1,.45,.05); bk.castShadow=true; g.add(bk);
    const pages=new THREE.Mesh(new THREE.BoxGeometry(.21,.02,.27),clay(0xfffdf7,{rough:.9})); pages.position.set(.46,.575,.26); pages.rotation.set(.1,.45,.05); g.add(pages);
  } else if(key==='ulya'){ // squirrel artist — orange fur, fluffy tail, pink beret, brush & palette
    const fur=0xf0a05e, dark=0xdc8746, cream=0xffe9cf, earIn=0xffc9a8, beret=0xffb3c6;
    ell(g,0,.52,0,.33,.36,.32,fur);
    ell(g,0,.50,.22,.21,.26,.14,cream,{rough:.9});
    const H={y:1.14,rx:.48,ry:.45,rz:.45}; ell(g,0,H.y,0,H.rx,H.ry,H.rz,fur);
    for(const s of[-1,1]) roundEar(g,s*.28,H.y+.34,-.02,{color:dark,inner:earIn,r:.125,depth:.065});
    const F=makeFace(H);
    F.eye(-.18,.02,.108); F.eye(.18,.02,.108);
    ell(g,0,H.y-.1,H.rz*.86,.17,.13,.11,cream,{rough:.9});
    chibiNose(g,0,H.y-.075,H.rz*.86+.105,{color:0x9a5a3c,s:.038});
    chibiMouth(g,0,H.y-.165,H.rz*.86+.10,{s:.045,style:'w'});
    F.blush(-.32,-.06,0xff9a8f); F.blush(.32,-.06,0xff9a8f);
    // big fluffy tail curling up behind
    ell(g,0,.52,-.36,.23,.28,.2,dark,{rot:[-.25,0,0]});
    ell(g,0,.94,-.46,.25,.27,.2,dark);
    ell(g,0,1.3,-.4,.2,.22,.17,0xf8b27a);
    // pink beret
    const ber=ell(g,.08,H.y+.42,-.01,.26,.085,.24,beret,{rough:.9,rot:[0,0,-.14]});
    ell(g,.08,H.y+.49,-.01,.03,.03,.03,beret,{rough:.9});
    for(const s of[-1,1]){ chibiArm(g,s*.33,.6,.2,{color:fur,hand:cream,armR:.045,armLen:.085,handR:.058}); chibiFoot(g,s*.17,.07,.14,{color:dark,rx:.11,ry:.07,rz:.15}); }
    // paintbrush + palette
    const br=new THREE.Mesh(new THREE.CylinderGeometry(.02,.026,.46,8),clay(0xc9a27a,{rough:.8})); br.position.set(.4,.52,.28); br.rotation.z=-.5; br.castShadow=true; g.add(br);
    ell(g,.5,.72,.3,.065,.085,.05,0xff9db8,{rough:.6,rot:[0,0,-.5]});
    const pal=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.025,16,1,false,0,Math.PI*1.7),clay(0xfff2de,{rough:.85})); pal.position.set(-.36,.52,.24); pal.rotation.set(Math.PI/2,0,.5); pal.castShadow=true; g.add(pal);
    [[0xff9db8,-.4,.56], [0xffe07a,-.33,.58], [0xa8e2cf,-.37,.49]].forEach(([c,x,y])=>{ ell(g,x,y,.28,.035,.035,.03,c,{rough:.6,cast:false}); });
  }
  // Хрюник — маленький поросёнок, заметно меньше остальных друзей
  if(key==='hryunik'){
    const inner=new THREE.Group();
    while(g.children.length) inner.add(g.children[0]);
    inner.scale.setScalar(.82);
    g.add(inner);
    g.userData.emoteY=1.46;
  }
  g.traverse(o=>{ if(o.isMesh && !o.material?.isMeshBasicMaterial){ o.castShadow=true; } });
  g.userData.eyes=eyes;
  return g;
}

// ---------- friend life: wander, hop, wave and little emote bubbles ----------
const _emoteTex = {};
function emoteTex(ch) {
  if (_emoteTex[ch]) return _emoteTex[ch];
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
  x.font = '64px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(255,255,255,.92)'; x.beginPath(); x.arc(48, 48, 37, 0, 7); x.fill();
  x.strokeStyle = 'rgba(255,182,201,.9)'; x.lineWidth = 3; x.stroke();
  x.fillStyle = '#b26f98'; x.fillText(ch, 48, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  _emoteTex[ch] = t; return t;
}
function showFriendEmote(f, ch) {
  const u = f.userData; if (!u.emote) return;
  u.emote.material.map = emoteTex(ch); u.emote.material.needsUpdate = true;
  u.emoteT = 1.7;
}
function pickOne(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function chooseFriendAction(W, f, u) {
  const ai = u.ai;
  if (W._party) { ai.mode = 'dance'; ai.actionT = ai.actionDur = 1.8; if (Math.random() < .6) showFriendEmote(f, pickOne(['♪', '♥', '✨'])); return; }
  const r = Math.random();
  if (r < .46) {
    const tryPick = (cx, cz, rmin, rmax, tries) => {
      for (let tries0 = 0; tries0 < tries; tries0++) {
        const a = Math.random() * Math.PI * 2, dist = rmin + Math.random() * (rmax - rmin);
        const x = cx + Math.cos(a) * dist, z = cz + Math.sin(a) * dist;
        if (Math.hypot(x, z) > WALK_R - .3) continue;
        if (Math.hypot(x - ai.x, z - ai.z) < .38) continue;
        let blocked = false;
        for (let j = 1; j <= 5; j++) {
          const t = j / 5, sx = ai.x + (x - ai.x) * t, sz = ai.z + (z - ai.z) * t;
          if (hitsSolid(sx, sz, .27)) { blocked = true; break; }
        }
        if (blocked) continue;
        return [x, z];
      }
      return null;
    };
    // prefer roaming around the home spot, but fall back to a nearby reachable step
    const tgt = tryPick(ai.homeX, ai.homeZ, .55, 2.0, 20) || tryPick(ai.x, ai.z, .35, 1.1, 12);
    if (tgt) {
      ai.tx = tgt[0]; ai.tz = tgt[1]; ai.mode = 'walk'; ai.timer = 4.2;
      ai.targetHeading = Math.atan2(tgt[0] - ai.x, tgt[1] - ai.z); return;
    }
    ai.mode = 'idle'; ai.timer = 1.5 + Math.random() * 2;
  } else if (r < .68) {
    ai.mode = 'hop'; ai.actionT = ai.actionDur = .9;
    showFriendEmote(f, pickOne(['♪', '✨', '!']));
  } else if (r < .84) {
    ai.mode = 'wave'; ai.actionT = ai.actionDur = 1.6;
    if (W.hammyPos) ai.targetHeading = Math.atan2(W.hammyPos.x - ai.x, W.hammyPos.z - ai.z);
    showFriendEmote(f, '♥');
  } else {
    ai.mode = 'idle'; ai.timer = 1.6 + Math.random() * 2.6;
  }
}
function initFriendAI(scene, f, spot, name, seat = null) {
  const u = f.userData;
  u.ph = name.length * 1.7;
  u.seat = seat ? {
    x: seat.x, z: seat.z,
    heading: Math.atan2(CAMPFIRE.x - seat.x, CAMPFIRE.z - seat.z),
  } : null;
  u.ai = {
    homeX: spot.x, homeZ: spot.z, x: spot.x, z: spot.z,
    homeHeading: spot.rot,
    heading: spot.rot, targetHeading: spot.rot,
    mode: 'idle', timer: .6 + Math.random() * 2.2,
    tx: spot.x, tz: spot.z, walkPhase: Math.random() * 6.28,
    speed: .42 + Math.random() * .26, actionT: 0, actionDur: 1,
    nightMode: false, travelKind: null,
  };
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoteTex('♥'), transparent: true, depthWrite: false, opacity: 0, fog: false }));
  sp.scale.setScalar(.001); sp.visible = false; sp.renderOrder = 3; scene.add(sp);
  u.emote = sp; u.emoteT = 0;
  u.react = () => { u.ai.mode = 'dance'; u.ai.actionT = u.ai.actionDur = 1.7; showFriendEmote(f, pickOne(['♥', '♪', '✨'])); };
}
function friendTick(W, f, u, time, dt) {
  const ai = u.ai;
  ai.timer -= dt;
  // ending cutscene: everyone stands in a friendly arc, faces the camera and waves with little hearts
  if (W._ending) {
    if (ai.mode !== 'wave' || ai.actionT <= 0) { ai.mode = 'wave'; ai.actionT = ai.actionDur = 1.8; }
    if (u.endingHeading != null) ai.targetHeading = u.endingHeading;
    ai._emoteT = (ai._emoteT == null ? .5 + (u.ph % 1) * .7 : ai._emoteT) - dt;
    if (ai._emoteT <= 0) { ai._emoteT = 1.9 + (u.ph % 1) * .9; showFriendEmote(f, (u.ph % 2) < 1 ? '♥' : '✨'); }
  }
  // at nightfall the friends gather around the campfire; in the morning they head home
  const night = (W._night || 0) > .35;
  const campTime = night && !W._party && !W._ending;
  if (ai.nightMode !== night && !W._ending) {
    ai.nightMode = night;
    if (night && u.seat) {
      ai.mode = 'travel'; ai.travelKind = 'camp'; ai.tx = u.seat.x; ai.tz = u.seat.z; ai.timer = 30; ai.actionT = 0;
    } else if (!night && u.seat && (ai.mode === 'sit' || (ai.mode === 'travel' && ai.travelKind === 'camp'))) {
      ai.mode = 'travel'; ai.travelKind = 'home'; ai.tx = ai.homeX; ai.tz = ai.homeZ; ai.timer = 30; ai.actionT = 0;
    }
  }
  if (campTime && u.seat && ['idle', 'walk', 'hop', 'wave'].includes(ai.mode)) {
    ai.mode = 'travel'; ai.travelKind = 'camp'; ai.tx = u.seat.x; ai.tz = u.seat.z; ai.timer = 30; ai.actionT = 0;
  }
  // face the hamster when partying, otherwise follow the walk direction
  if (W._party && !W._ending) {
    if (ai.mode !== 'dance') { ai.mode = 'dance'; ai.actionT = ai.actionDur = 1.6; }
    ai.targetHeading = Math.atan2((W.hammyPos?.x || 0) - ai.x, (W.hammyPos?.z || 0) - ai.z);
  }
  if (ai.mode === 'travel') {
    const tx = ai.tx, tz = ai.tz;
    let dx = tx - ai.x, dz = tz - ai.z; const d = Math.hypot(dx, dz);
    const step = ai.speed * 2.6 * dt;
    if (d <= step + .02 || ai.timer <= 0) {
      ai.x = tx; ai.z = tz;
      if (ai.travelKind === 'camp' && u.seat) { ai.mode = 'sit'; ai.timer = 1.5 + Math.random() * 3; }
      else { ai.mode = 'idle'; ai.timer = .8 + Math.random() * 2; }
    } else {
      let nx = ai.x + dx / d * step, nz = ai.z + dz / d * step;
      // walk around the fire instead of straight through it
      if (Math.hypot(nx - CAMPFIRE.x, nz - CAMPFIRE.z) < .78) {
        const curA = Math.atan2(ai.z - CAMPFIRE.z, ai.x - CAMPFIRE.x);
        const tgtA = Math.atan2(tz - CAMPFIRE.z, tx - CAMPFIRE.x);
        let da = ((tgtA - curA + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const dir = da >= 0 ? 1 : -1;
        const na = curA + dir * Math.min(Math.abs(da), (step * 1.25) / .82);
        nx = CAMPFIRE.x + Math.cos(na) * .82; nz = CAMPFIRE.z + Math.sin(na) * .82;
      }
      const rr = Math.hypot(nx, nz);
      if (rr > WALK_R - .25) { nx *= (WALK_R - .25) / rr; nz *= (WALK_R - .25) / rr; }
      ai.x = nx; ai.z = nz; ai.walkPhase += dt * 9;
      ai.targetHeading = Math.atan2(dx, dz);
    }
  } else if (ai.mode === 'sit') {
    if (u.seat) ai.targetHeading = u.seat.heading;
    if (ai.timer <= 0) {
      ai.timer = 3.5 + Math.random() * 5;
      if (Math.random() < .5) showFriendEmote(f, pickOne(['♪', '♥', '✨']));
    }
  } else if (ai.mode === 'idle') {
    ai.heading += Math.sin(time * .9 + u.ph) * .004;
    if (ai.timer <= 0) chooseFriendAction(W, f, u);
  } else if (ai.mode === 'walk') {
    let dx = ai.tx - ai.x, dz = ai.tz - ai.z; const d = Math.hypot(dx, dz);
    if (d < .1 || ai.timer <= 0) { ai.mode = 'idle'; ai.timer = 1.4 + Math.random() * 2.6; }
    else {
      const step = Math.min(d, ai.speed * dt);
      const nx = ai.x + dx / d * step, nz = ai.z + dz / d * step;
      if (hitsSolid(nx, nz, .27) || Math.hypot(nx, nz) > WALK_R - .29) {
        ai.mode = 'idle'; ai.timer = 1 + Math.random() * 1.8;
      } else {
        ai.x = nx; ai.z = nz; ai.walkPhase += dt * 8;
        ai.targetHeading = Math.atan2(dx, dz);
      }
    }
  } else if (ai.mode === 'hop' || ai.mode === 'wave' || ai.mode === 'dance') {
    ai.actionT -= dt;
    if (ai.actionT <= 0) { ai.mode = 'idle'; ai.timer = 1.2 + Math.random() * 2.4; }
  }
  // smooth shortest-path turn
  const dh = ((ai.targetHeading - ai.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  ai.heading += dh * Math.min(1, dt * 5.5);
  // pose
  let bob = 0, rotZ = 0, spin = 0, sy = 1, sxz = 1;
  if (ai.mode === 'walk' || ai.mode === 'travel') { bob = Math.abs(Math.sin(ai.walkPhase)) * .085; rotZ = Math.sin(ai.walkPhase) * .055; }
  else if (ai.mode === 'sit') {
    bob = .1 + Math.sin(time * 1.4 + u.ph) * .012;
    rotZ = Math.sin(time * .9 + u.ph) * .025;
    sy = 1 + Math.sin(time * 2.2 + u.ph) * .012;
  }
  else if (ai.mode === 'hop') {
    const k = Math.sin(Math.min(1, 1 - ai.actionT / ai.actionDur) * Math.PI);
    bob = k * .42; sy = 1 + k * .06; sxz = 1 - k * .03;
  } else if (ai.mode === 'dance') {
    const t = time * 9;
    bob = Math.abs(Math.sin(t)) * .22; rotZ = Math.sin(t * .5) * .12;
    spin = Math.sin(time * 3.2) * .7;
    sy = 1 + Math.sin(t) * .05;
  } else if (ai.mode === 'wave') {
    bob = Math.abs(Math.sin(time * 8)) * .1; rotZ = Math.sin(time * 13) * .14;
  } else {
    bob = Math.sin(time * 1.7 + u.ph) * .025;
  }
  f.position.set(ai.x, groundHeightAtSafe(ai.x, ai.z) + bob, ai.z);
  f.rotation.y = ai.heading + spin;
  f.rotation.z = rotZ;
  f.scale.set(sxz, sy, sxz);
  // occasional chibi blink
  if (u.eyes && u.eyes.length) {
    const bt = (time + u.ph * 1.3) % 3.9;
    const lid = bt > 3.76 ? .12 : 1;
    for (const e of u.eyes) e.scale.y = lid;
  }
  // propeller beanie spins faster when the piglet is excited
  if (u.propeller) u.propeller.rotation.y += dt * (ai.mode === 'idle' ? 2.4 : 14);
  // floating emote bubble
  if (u.emote) {
    if (u.emoteT > 0) {
      u.emoteT -= dt;
      const k = 1 - Math.max(0, u.emoteT) / 1.7;
      u.emote.visible = true;
      u.emote.position.set(ai.x, f.position.y + (u.emoteY || 1.72) + k * .5, ai.z);
      u.emote.scale.setScalar(.34 + Math.sin(Math.min(1, k * 2.5) * Math.PI * .5) * .07);
      u.emote.material.opacity = Math.min(1, Math.max(0, u.emoteT) * 2.2);
    } else if (u.emote.visible) { u.emote.visible = false; u.emote.material.opacity = 0; }
  }
}

function buildWheel(){
  const g=new THREE.Group();
  const wood=M(PAL.wood,{rough:.8}), woodD=M(PAL.woodDark,{rough:.85}), milk=M(PAL.milk,{rough:.8}), pink=M(PAL.pink,{rough:.65}), gold=M(0xffd166,{rough:.45});
  // sturdy rounded wooden base resting on the grass
  const base=shadow(new THREE.Mesh(new THREE.BoxGeometry(.94,.08,.84),woodD));
  base.position.y=.04; g.add(base);
  // two A-frame supports (front and back of the wheel) holding the axle
  for(const s of[-1,1]){
    for(const sx of[-1,1]){
      const leg=shadow(new THREE.Mesh(new THREE.CapsuleGeometry(.048,.52,6,10),wood));
      leg.position.set(sx*.17,.35,s*.31); leg.rotation.z=sx*.5; g.add(leg);
    }
    const tie=new THREE.Mesh(new THREE.BoxGeometry(.36,.055,.06),woodD); tie.position.set(0,.27,s*.31); g.add(tie);
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.072,12,10),gold); cap.position.set(0,.62,s*.38); cap.castShadow=true; g.add(cap);
  }
  // axle through the hub
  const axle=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,.82,10),woodD);
  axle.rotation.x=Math.PI/2; axle.position.y=.62; g.add(axle);
  // spinning wheel: chunky pink rim, inner track, wooden rungs, spokes and hub
  const wheel=new THREE.Group(); wheel.position.y=.62; g.add(wheel);
  const R=.46;
  const rim=shadow(new THREE.Mesh(new THREE.TorusGeometry(R,.06,12,44),pink)); wheel.add(rim);
  const track=new THREE.Mesh(new THREE.TorusGeometry(R-.085,.022,8,40),milk); wheel.add(track);
  const N=16;
  for(let i=0;i<N;i++){
    const a=i/N*Math.PI*2;
    const rung=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.32,8),milk));
    rung.rotation.x=Math.PI/2; rung.position.set(Math.cos(a)*(R-.04),Math.sin(a)*(R-.04),0); wheel.add(rung);
  }
  for(let i=0;i<6;i++){
    const a=i/6*Math.PI*2;
    const sp=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,R-.07,6),wood));
    sp.position.set(Math.cos(a)*(R-.07)/2,Math.sin(a)*(R-.07)/2,0); sp.rotation.z=a+Math.PI/2; wheel.add(sp);
  }
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.36,14),gold); hub.rotation.x=Math.PI/2; hub.castShadow=true; wheel.add(hub);
  const hubCap=new THREE.Mesh(new THREE.SphereGeometry(.065,12,10),pink); hubCap.position.z=.19; wheel.add(hubCap);
  g.userData.wheel=wheel;
  return g;
}

function buildCampfire(){
  // cosy campsite: stone ring, glowing embers, crossed logs, dancing flames and six little log stools
  const g=new THREE.Group();
  const pit=new THREE.Group(); g.add(pit);
  const stone=M(0xb7b1ab,{rough:.95}), stoneD=M(0x938d87,{rough:.95}), stoneL=M(0xd6d0c8,{rough:.9});
  const wood=M(0xa46f43,{rough:.9}), woodD=M(0x71482b,{rough:.95}), char=M(0x3d2c26,{rough:1});
  const ash=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.4,.46,.055,18),M(0x5f504a,{rough:1})));
  ash.position.y=.03; pit.add(ash);
  for(let i=0;i<10;i++){
    const a=i/10*Math.PI*2+.2;
    const s=shadow(new THREE.Mesh(new THREE.DodecahedronGeometry(.115+(i%3)*.012,0), i%2?stone:stoneL));
    s.position.set(Math.cos(a)*.46,.085,Math.sin(a)*.46); s.scale.set(1.12,.78,1.02); s.rotation.y=a*1.7; pit.add(s);
  }
  // four charred logs leaning into the fire
  const logDefs=[[1.2,.35,-.05,.13],[1.06,-.95,.04,.15],[-1.15,.7,.06,.12],[-1.02,-.55,-.06,.14]];
  for(const [rz,ry,px,py] of logDefs){
    const log=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.052,.07,.62,8),char));
    log.position.set(0,py,0); log.rotation.set(.35,ry,rz); pit.add(log);
  }
  // warm ember pile
  const emberMat=new THREE.MeshBasicMaterial({color:0xff8a3a});
  const emberMat2=new THREE.MeshBasicMaterial({color:0xffc45c});
  for(const [ex,ey,ez,er,hot] of [[0,.09,.02,.09,1],[.1,.085,-.05,.07,0],[-.09,.085,.05,.07,0],[.02,.09,.1,.06,1],[-.04,.09,-.1,.06,0]]){
    const e=new THREE.Mesh(new THREE.SphereGeometry(er,10,8),hot?emberMat2:emberMat);
    e.position.set(ex,ey,ez); e.scale.y=.55; pit.add(e);
  }
  // layered flames: outer orange, middle gold, cream core + two little side tongues
  const flames=[];
  const mkFlame=(r,h,color,x,z,baseY=0)=>{
    const f=new THREE.Mesh(new THREE.ConeGeometry(r,h,10),new THREE.MeshBasicMaterial({color}));
    f.position.set(x,baseY+h/2,z); pit.add(f); flames.push(f); return f;
  };
  const fOut=mkFlame(.17,.5,0xff8a3d,0,0,.08);
  mkFlame(.105,.36,0xffc552,0,0,.09);
  mkFlame(.062,.25,0xfff2b8,0,0,.1);
  mkFlame(.1,.3,0xff9b46,.15,0,.06);
  mkFlame(.085,.26,0xffa24e,-.14,.06,.06);
  const halo=makeGlow(0xffa25a,1.35,.28); halo.position.set(0,.34,0); pit.add(halo);
  const light=new THREE.PointLight(0xffa257,1.2,4.6); light.position.set(0,.5,0); pit.add(light);
  // rising sparks (soft glow sprites)
  const sparks=[];
  for(let i=0;i<6;i++){
    const sp=makeGlow(i%2?0xffd07a:0xff9d52,.16,0);
    sp.position.set(0,.3,0); sp.userData={ph:i/6,sp:.55+i*.07}; pit.add(sp); sparks.push(sp);
  }
  // warm contact glow on the ground (painted disc, not a shadow)
  const groundGlow=new THREE.Mesh(new THREE.CircleGeometry(1.35,24),new THREE.MeshBasicMaterial({color:0xff9d58,transparent:true,opacity:.14,depthWrite:false}));
  groundGlow.rotation.x=-Math.PI/2; groundGlow.position.y=.012; pit.add(groundGlow);
  pit.scale.setScalar(1.55);
  // little log stools around the fire
  for(const seat of CAMPFIRE_SEATS){
    const sx=seat.x-CAMPFIRE.x, sz=seat.z-CAMPFIRE.z;
    const stump=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.17,.19,.19,12),wood));
    stump.position.set(sx,.095,sz); g.add(stump);
    const top=new THREE.Mesh(new THREE.CylinderGeometry(.155,.155,.025,12),M(0xe4c193,{rough:.9}));
    top.position.set(sx,.2,sz); g.add(top);
    // little bark rings on the cut face
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.09,.012,6,14),woodD); ring.rotation.x=Math.PI/2; ring.position.set(sx,.214,sz); g.add(ring);
  }
  g.userData={flames,forcedOuter:fOut,halo,light,sparks,groundGlow};
  return g;
}

function buildTable(){
  const g=new THREE.Group();
  const top=shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.05,.14,28),M(PAL.milk,{rough:.9})));
  top.position.y=.78; g.add(top);
  // checkered tablecloth (skirt)
  const cloth=shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.3,.5,28),M(PAL.pink,{rough:1})));
  cloth.position.y=.5; g.add(cloth);
  for(let i=0;i<4;i++){
    const leg=shadow(new THREE.Mesh(new THREE.CapsuleGeometry(.06,.78,6,10),M(PAL.wood,{rough:.85})));
    const a=i/4*Math.PI*2+Math.PI/4; leg.position.set(Math.cos(a)*.6,.42,Math.sin(a)*.6); g.add(leg);
  }
  // tiny flower vase + plates so the table looks lived-in when the cake is away
  const vase=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.07,.095,.26,14),M(PAL.mint,{rough:.35,metal:.05})));
  vase.position.set(-.62,.98,.24); g.add(vase);
  const vaseRim=new THREE.Mesh(new THREE.TorusGeometry(.07,.018,8,16),M(PAL.milk,{rough:.5}));vaseRim.rotation.x=Math.PI/2;vaseRim.position.set(-.62,1.11,.24);g.add(vaseRim);
  [[0,-.04,.02,PAL.pink],[.045,.02,-.03,PAL.yellow],[-.04,.03,-.02,PAL.lav]].forEach(([fx,fy,fz,fc],i)=>{
    const f=buildFlower(fc); f.scale.setScalar(1.35); f.rotation.y=i*2.1; f.position.set(-.62+fx,1.1+fy*.4,.24+fz); g.add(f);
  });
  for(const [px,pz,pc] of [[.48,.2,PAL.pink],[.22,-.52,PAL.lav]]){
    const plate=new THREE.Mesh(new THREE.CylinderGeometry(.15,.12,.025,18),M(pc,{rough:.4,metal:.05}));
    plate.position.set(px,.865,pz); g.add(plate);
    const cup=new THREE.Mesh(new THREE.CylinderGeometry(.055,.045,.085,12),M(PAL.milk,{rough:.35}));
    cup.position.set(px,.92,pz); g.add(cup);
  }
  return g;
}

function buildCake(){
  const g=new THREE.Group();
  const plate=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.5,.46,.06,26),M(PAL.milk,{rough:.4,metal:.1})));
  plate.position.y=.03; g.add(plate);
  const c1=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.4,.42,.22,26),M(PAL.peach,{rough:1})));
  c1.position.y=.17; g.add(c1);
  const drip=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.08,26),M(PAL.milk,{rough:.9}));
  drip.position.y=.3; g.add(drip);
  const c2=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.18,24),M(PAL.pink,{rough:1})));
  c2.position.y=.42; g.add(c2);
  // strawberry dots
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;
    const s=new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),M(0xff6b81,{rough:.7}));
    s.position.set(Math.cos(a)*.34,.3,Math.sin(a)*.34); g.add(s);}
  // candles
  const candles=[];
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2+.3;
    const cg=new THREE.Group();
    const stick=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.18,8),M([PAL.pink,PAL.lav,PAL.mint,PAL.yellow,PAL.cream][i],{rough:.8}));
    stick.position.y=.09; cg.add(stick);
    const wick=new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,.03,4),M(0x7a5c50));wick.position.y=.19;cg.add(wick);
    const flame=shadow(new THREE.Mesh(new THREE.ConeGeometry(.028,.09,10),new THREE.MeshBasicMaterial({color:0xffd66b})));
    flame.position.y=.25; cg.add(flame);
    const glow=new THREE.PointLight(0xffc36b,.5,1.4);glow.position.y=.25;cg.add(glow);
    const halo=makeGlow(0xffc978,.62,0);halo.position.y=.25;cg.add(halo);
    cg.position.set(Math.cos(a)*.16,.5,Math.sin(a)*.16);
    cg.userData={flame,glow,halo,on:false};
    candles.push(cg); g.add(cg);}
  g.userData.candles=candles;
  return g;
}

function buildGift(color=PAL.lav,ribbon=PAL.pink){
  const g=new THREE.Group();
  const box=shadow(new THREE.Mesh(new THREE.BoxGeometry(.4,.36,.4),M(color,{rough:.75})));
  box.position.y=.18; g.add(box);
  const lid=shadow(new THREE.Mesh(new THREE.BoxGeometry(.44,.09,.44),M(color,{rough:.75})));
  lid.position.y=.4; g.add(lid);
  const r1=new THREE.Mesh(new THREE.BoxGeometry(.46,.1,.1),M(ribbon,{rough:.7}));r1.position.y=.4;g.add(r1);
  const r2=new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.46),M(ribbon,{rough:.7}));r2.position.y=.4;g.add(r2);
  // bow: two loops
  for(const s of[-1,1]){const loop=new THREE.Mesh(new THREE.TorusGeometry(.07,.028,8,14),M(ribbon,{rough:.7}));
    loop.position.set(s*.06,.49,0);loop.rotation.y=Math.PI/2;loop.rotation.z=s*.5;g.add(loop);}
  const knot=new THREE.Mesh(new THREE.SphereGeometry(.035,10,8),M(ribbon,{rough:.7}));knot.position.y=.49;g.add(knot);
  return g;
}

function buildBalloon(color){
  const g=new THREE.Group();
  const b=shadow(new THREE.Mesh(new THREE.SphereGeometry(.3,20,16),new THREE.MeshStandardMaterial({color,roughness:.3,metalness:.12,envMapIntensity:1.25})));
  b.scale.y=1.18; b.position.y=1.4; g.add(b);
  const knot=new THREE.Mesh(new THREE.ConeGeometry(.05,.09,8),M(color,{rough:.6}));knot.position.y=1.03;g.add(knot);
  // string: wiggly line
  const pts=[];for(let i=0;i<=12;i++){const t=i/12;pts.push(new THREE.Vector3(Math.sin(t*8)*.05,1.0-t*.9,Math.cos(t*6)*.04));}
  const str=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),16,.008,5),M(PAL.milk,{rough:1}));g.add(str);
  g.userData={ph:Math.random()*6.28,baseY:0};
  return g;
}

function buildLantern(){
  const g=new THREE.Group();
  // small stone foot, chunky wooden post and a wider, cuter hanging lamp
  const foot=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.11,.14,.09,12),M(0xd9cfc2,{rough:.95})));
  foot.position.y=.045; g.add(foot);
  const pole=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.042,.055,.78,10),M(PAL.woodDark,{rough:.9})));
  pole.position.y=.48; g.add(pole);
  const arm=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.34,8),M(PAL.woodDark,{rough:.9}));
  arm.rotation.z=Math.PI/2; arm.position.set(.15,.88,0); g.add(arm);
  const finial=new THREE.Mesh(new THREE.SphereGeometry(.058,10,8),M(PAL.wood,{rough:.8}));
  finial.position.y=.9; g.add(finial);
  const hook=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.07,6),M(PAL.woodDark,{rough:.9}));
  hook.position.set(.3,.845,0); g.add(hook);
  const lampG=new THREE.Group();
  const shade=new THREE.Mesh(new THREE.ConeGeometry(.2,.17,16),M(PAL.pinkDeep,{rough:.8})); shade.position.y=.085; shade.castShadow=true; lampG.add(shade);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.185,.022,8,20),M(PAL.milk,{rough:.7})); rim.rotation.x=Math.PI/2; rim.position.y=.012; lampG.add(rim);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.105,14,12),new THREE.MeshBasicMaterial({color:0xffe9a8})); bulb.position.y=-.01; lampG.add(bulb);
  const halo=makeGlow(0xffd88a,1.1,.14); halo.position.y=-.01; lampG.add(halo);
  const light=new THREE.PointLight(0xffd98a,.7,2.6); light.position.y=0; lampG.add(light);
  lampG.position.set(.3,.78,0); g.add(lampG);
  g.userData={lamp:lampG,light,halo,ph:Math.random()*6.28};
  return g;
}

function buildStringLights(){
  const g=new THREE.Group();
  // soft garlands over the party table
  const anchors=[[TABLE.x-1.75,2.15,TABLE.z+.55],[TABLE.x,1.75,TABLE.z-.85],[TABLE.x+1.75,2.15,TABLE.z+.55]];
  // wooden posts holding the garland above the birthday table
  for(const[x,z]of[[TABLE.x-1.75,TABLE.z+.55],[TABLE.x+1.75,TABLE.z+.55]]){
    const pole=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.045,.058,1.8,8),M(0xb97f4a,{rough:.9})));
    pole.position.set(x,GROUND_Y+.9,z);pole.castShadow=true;g.add(pole);
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.075,12,10),M(PAL.yellow,{rough:.6}));
    cap.position.set(x,GROUND_Y+1.84,z);g.add(cap);
  }
  for(let s=0;s<2;s++){
    const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(...anchors[s]),
      new THREE.Vector3((anchors[s][0]+anchors[s+1][0])/2,1.62,(anchors[s][2]+anchors[s+1][2])/2),
      new THREE.Vector3(...anchors[s+1])]);
    const wire=new THREE.Mesh(new THREE.TubeGeometry(curve,18,.011,5),M(0x9a8f84,{rough:1}));g.add(wire);
    for(let i=1;i<=3;i++){const t=i/4;const p=curve.getPoint(t);
      const col=[PAL.pink,PAL.yellow,PAL.mint,PAL.lav][i%4];
      const b=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),new THREE.MeshBasicMaterial({color:col}));
      b.position.copy(p).add(new THREE.Vector3(0,-.08,0)); g.add(b);
      const halo=makeGlow(0xffe6b8,.34,.08); halo.position.copy(b.position); g.add(halo);
      g.userData.bulbs=g.userData.bulbs||[];g.userData.bulbs.push({m:b.material,ph:i*.7+s*2});
      g.userData.glows=g.userData.glows||[];g.userData.glows.push(halo);}
  }
  return g;
}

function buildFence(){
  // Cute white picket fence hugging the back arc of the island (open towards the camera).
  const g=new THREE.Group();
  const picketMat=M(0xfffbf4,{rough:.82});
  const railMat=M(0xfff1e2,{rough:.88});
  const R=ISLAND_R-.35, a0=Math.PI*.56, a1=Math.PI*1.63, n=48;
  const picketGeo=new THREE.BoxGeometry(.115,.5,.05);
  const tipGeo=new THREE.ConeGeometry(.074,.14,4);
  for(let i=0;i<=n;i++){
    const a=a0+(a1-a0)*i/n;
    const p=new THREE.Group();
    const h=.94+(i%3===0?.05:0)+(i%4===1?-.035:0);
    const body=shadow(new THREE.Mesh(picketGeo,picketMat));
    body.scale.y=h; body.position.y=.25*h; p.add(body);
    const tip=new THREE.Mesh(tipGeo,picketMat); tip.rotation.y=Math.PI/4; tip.position.y=.5*h+.065; p.add(tip);
    p.position.set(Math.cos(a)*R,GROUND_Y+.015,Math.sin(a)*R);
    p.rotation.y=Math.PI/2-a;
    g.add(p);
  }
  for(const yy of [.70,.88]){
    const geo=new THREE.TorusGeometry(R-.055,.032,6,144,a1-a0);
    geo.rotateX(Math.PI/2); geo.rotateY(-a0);
    const rail=shadow(new THREE.Mesh(geo,railMat)); rail.position.y=GROUND_Y+(yy-.515); g.add(rail);
  }
  return g;
}

// ---------- particles: dust motes + sparkles (shared shader) ----------
export function buildParticles(count=140){
  const geo=new THREE.BufferGeometry();
  const pos=new Float32Array(count*3),seed=new Float32Array(count);
  for(let i=0;i<count;i++){const a=Math.random()*6.28,r=Math.sqrt(Math.random())*8.2;
    pos[i*3]=Math.cos(a)*r;pos[i*3+1]=.7+Math.random()*3.4;pos[i*3+2]=Math.sin(a)*r;seed[i]=Math.random();}
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('aSeed',new THREE.BufferAttribute(seed,1));
  const tex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
    const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.4,'rgba(255,240,220,.5)');g.addColorStop(1,'rgba(255,240,220,0)');
    x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
  const matP=new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0},uMap:{value:tex},uTint:{value:new THREE.Color(0xfff3d6)}},
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`attribute float aSeed;varying float vA;uniform float uTime;
      void main(){vec3 p=position;p.y+=sin(uTime*.5+aSeed*20.)*.4+mod(uTime*.08*(aSeed+.4),1.)*.6- .3;
      p.x+=sin(uTime*.3+aSeed*13.)*.3;vA=.35+.65*abs(sin(uTime*1.2+aSeed*30.));
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=(3.5+aSeed*4.5)*(4./-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D uMap;varying float vA;uniform vec3 uTint;
      void main(){vec4 t=texture2D(uMap,gl_PointCoord);gl_FragColor=vec4(uTint,t.a*vA*.8);}`
  });
  return new THREE.Points(geo,matP);
}

// ---------- confetti burst pool ----------
export class Confetti{
  constructor(scene,count=320){
    this.count=count;
    const geo=new THREE.BufferGeometry();
    this.posA=new Float32Array(count*3);this.vel=new Float32Array(count*3);
    this.rot=new Float32Array(count);this.spin=new Float32Array(count);this.life=new Float32Array(count);
    const col=new Float32Array(count*3),c1=new THREE.Color();
    geo.setAttribute('position',new THREE.BufferAttribute(this.posA,3));
    geo.setAttribute('color',new THREE.BufferAttribute(col,3));
    const palette=[0xff8fab,0xffd166,0xcdb4f6,0xbde5d3,0xfff3c4,0xff9db8,0x8fd0ff];
    for(let i=0;i<count;i++){c1.setHex(palette[i%palette.length]);col[i*3]=c1.r;col[i*3+1]=c1.g;col[i*3+2]=c1.b;}
    const mat=new THREE.PointsMaterial({size:.09,map:(()=>{const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(3,3,10,10);return new THREE.CanvasTexture(c);})(),vertexColors:true,transparent:true,depthWrite:false});
    this.points=new THREE.Points(geo,mat);this.points.frustumCulled=false;scene.add(this.points);
    this.cursor=0;
  }
  burst(origin,{spread=4,up=5,n=90,life=2.6}={}){
    if(this.reduced)return; // prefers-reduced-motion: skip particle burst
    for(let k=0;k<n;k++){const i=this.cursor=(this.cursor+1)%this.count;
      this.posA[i*3]=origin.x+(Math.random()-.5)*.3;this.posA[i*3+1]=origin.y+(Math.random()-.5)*.3;this.posA[i*3+2]=origin.z+(Math.random()-.5)*.3;
      const a=Math.random()*6.28,r=Math.random()*spread;
      this.vel[i*3]=Math.cos(a)*r*.4;this.vel[i*3+1]=up*(.6+Math.random()*.7);this.vel[i*3+2]=Math.sin(a)*r*.4;
      this.life[i]=life*(.7+Math.random()*.5);}
  }
  update(dt){let dirty=false;
    for(let i=0;i<this.count;i++){if(this.life[i]<=0)continue;dirty=true;
      this.life[i]-=dt;this.vel[i*3+1]-=6.2*dt;
      this.posA[i*3]+=this.vel[i*3]*dt;this.posA[i*3+1]+=this.vel[i*3+1]*dt;this.posA[i*3+2]+=this.vel[i*3+2]*dt;}
    if(dirty)this.points.geometry.attributes.position.needsUpdate=true;
  }
}

// floating emoji sprites (hearts/stars) for celebration
export class EmojiRain{
  constructor(scene){this.scene=scene;this.items=[];
    const mk=(ch,col)=>{const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d');
      x.font='72px serif';x.textAlign='center';x.textBaseline='middle';x.fillText(ch,48,52);
      return new THREE.CanvasTexture(c);};
    this.texs={heart:mk('💗'),star:mk('⭐'),note:mk('🎵'),spark:mk('✨'),smoke:mk('💨')};
  }
  pop(type,pos,count=6){if(this.reduced)count=Math.min(count,1);for(let i=0;i<count;i++){
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:this.texs[type],transparent:true,depthWrite:false}));
    s.position.copy(pos).add(this.reduced?new THREE.Vector3(0,.3,0):new THREE.Vector3((Math.random()-.5)*.8,(Math.random())*.4,(Math.random()-.5)*.8));
    s.userData={vy:this.reduced?.15:.9+Math.random()*.8,vx:this.reduced?0:(Math.random()-.5)*.6,life:1.6+Math.random(),s0:this.reduced?.28:.4+Math.random()*.35};
    this.scene.add(s);this.items.push(s);}}
  update(dt){for(let i=this.items.length-1;i>=0;i--){const s=this.items[i],u=s.userData;
    u.life-=dt;if(u.life<=0){this.scene.remove(s);s.material.dispose();this.items.splice(i,1);continue;}
    s.position.y+=u.vy*dt;s.position.x+=u.vx*dt;
    const k=Math.min(1,u.life);s.scale.setScalar(u.s0*(.6+.4*Math.sin(u.life*9))*k+u.s0*.4);}}
}

// ---------- garden (6 beds in 3x2) ----------
export const GARDEN_POS = { x: GARDEN.x, y: GARDEN.y, z: GARDEN.z };

export function buildGarden(){
  const g = new THREE.Group();
  const plots = [];
  const cols = 3, dx = 0.84, dz = 0.84;
  const frameMat = M(PAL.wood, { rough: .9 });
  const soilMat = M(0x8a5a3c, { rough: 1 });
  const soilDark = M(0x734a30, { rough: 1 });
  for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, x = (c - 1) * dx, z = (r - .5) * dz;
    const pg = new THREE.Group();
    const frame = shadow(new THREE.Mesh(new THREE.BoxGeometry(.68, .14, .68), frameMat));
    frame.position.y = .07; pg.add(frame);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(.58, .07, .58), soilMat);
    soil.position.y = .135; soil.receiveShadow = true; pg.add(soil);
    // little furrows
    for (let k = -1; k <= 1; k++) {
      const fur = new THREE.Mesh(new THREE.BoxGeometry(.5, .02, .05), soilDark);
      fur.position.set(0, .175, k * .16); pg.add(fur);
    }
    const plant = new THREE.Group(); plant.position.y = .17; pg.add(plant);
    // little water droplets shown on freshly watered soil
    const droplets = new THREE.Group(); droplets.position.y = .17; droplets.visible = false; pg.add(droplets);
    for (const [dx, dz] of [[-.17, .12], [.15, -.14], [.02, .19], [-.13, -.16]]) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(.028, 8, 6), M(0xbfe9ff, { rough: .15, env: 1.2, emissive: 0x69b8ff, emissiveIntensity: .25 }));
      d.scale.y = .5; d.position.set(dx, .012, dz); droplets.add(d);
    }
    pg.position.set(x, 0, z);
    g.add(pg);
    plots.push({ index: i, x, z, group: pg, plant, droplets, crop: null, stage: -1 });
  }
  // corner pegs around the garden
  const pegMat = M(PAL.milk, { rough: .9 });
  for (const [px, pz] of [[-1.45, -.88], [1.45, -.88], [-1.45, .88], [1.45, .88]]) {
    const peg = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(.045, .34, 4, 8), pegMat));
    peg.position.set(px, .22, pz); g.add(peg);
  }
  // rail along the back
  for (const yy of [.2, .32]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.94, .045, .04), pegMat);
    rail.position.set(0, yy, -.88); g.add(rail);
  }
  // little sign
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(.03, .035, .42, 8), M(PAL.woodDark, { rough: .9 }));
  signPost.position.set(-1.5, .21, .3); g.add(signPost);
  const signTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 72; const x = c.getContext('2d');
    x.fillStyle = '#fff6e8'; x.fillRect(0, 0, 128, 72);
    x.strokeStyle = '#d9a066'; x.lineWidth = 6; x.strokeRect(3, 3, 122, 66);
    x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#8a5f4a'; x.fillText('🌱 Сад', 64, 38);
    return new THREE.CanvasTexture(c);
  })();
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(.42, .24), new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }));
  sign.position.set(-1.5, .46, .3); sign.rotation.y = .5; g.add(sign);
  // soft ground blob under the whole bed
  const groundBlob = makeBlobShadow(3.5, 2.6, .3); groundBlob.position.set(0, .012, 0); g.add(groundBlob);
  g.position.set(GARDEN_POS.x, GARDEN_POS.y, GARDEN_POS.z);
  g.userData.plots = plots;
  return g;
}

function leafBlob(mat, sx, sy, sz) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mat);
  m.scale.set(sx, sy, sz); m.castShadow = true; return m;
}

// Build a small plant model for a crop at growth stage 0..4
export function makePlant(cropId, stage) {
  const g = new THREE.Group();
  const color = { strawberry: 0xff5d73, carrot: 0xff9a3c, sunflower: 0xffd23f, starberry: 0x8fd0ff }[cropId] || 0xff8fab;
  const leafMat = M(cropId === 'carrot' ? 0x7fcf7a : 0x8fd08a, { rough: .95 });
  const leafDark = M(0x6cb86f, { rough: .95 });
  const fruitMat = M(color, { rough: .55, emissive: cropId === 'starberry' ? color : 0x000000, emissiveIntensity: cropId === 'starberry' ? .55 : 0 });
  const stemMat = M(0x7cc47a, { rough: .95 });
  const addStem = (h, r = .028) => {
    const s = shadow(new THREE.Mesh(new THREE.CylinderGeometry(r * .8, r, h, 7), stemMat));
    s.position.y = h / 2; g.add(s); return s;
  };
  const addLeaves = (n, y, len, tilt = .7) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + .4;
      const pivot = new THREE.Group(); pivot.rotation.y = a; pivot.position.y = y;
      const l = leafBlob(i % 2 ? leafMat : leafDark, len, len * .22, len * .5);
      l.position.set(len * .8, 0, 0); l.rotation.z = tilt;
      pivot.add(l); g.add(pivot);
    }
  };
  if (stage <= 0) {
    // freshly planted: tiny mound + seed
    const mound = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), M(0x734a30, { rough: 1 }));
    mound.scale.y = .5; mound.position.y = .02; g.add(mound);
    const seed = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), M(0xf6e2c0, { rough: .8 }));
    seed.position.y = .06; g.add(seed);
    return g;
  }
  if (stage === 1) {
    addStem(.16, .022); addLeaves(2, .13, .1, .45);
    return g;
  }
  if (stage === 2) {
    const h = cropId === 'sunflower' ? .42 : .3;
    addStem(h, .03); addLeaves(4, h * .55, .14, .55);
    return g;
  }
  // stage 3 (budding) and 4 (ready) differ per crop
  if (cropId === 'sunflower') {
    const h = stage === 4 ? .8 : .62;
    addStem(h, .04); addLeaves(6, h * .45, .2, .6);
    const head = new THREE.Group(); head.position.set(0, h, .03); head.rotation.x = .35; g.add(head);
    const center = new THREE.Mesh(new THREE.SphereGeometry(stage === 4 ? .095 : .06, 14, 10), M(stage === 4 ? 0x7a4a2a : 0xd9b24a, { rough: .8 }));
    center.scale.z = .55; head.add(center);
    if (stage === 4) {
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2;
        const p = leafBlob(fruitMat, .075, .13, .03);
        p.position.set(Math.cos(a) * .15, Math.sin(a) * .15, 0); p.rotation.z = a - Math.PI / 2; head.add(p);
      }
      // seeds on the center
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * 6.28;
        const s = new THREE.Mesh(new THREE.SphereGeometry(.018, 6, 5), M(0x4a2c1a, { rough: .8 }));
        s.position.set(Math.cos(a) * .04, Math.sin(a) * .04, .05); s.scale.z = .5; head.add(s);
      }
    }
  } else if (cropId === 'carrot') {
    addStem(stage === 4 ? .34 : .26, .03);
    addLeaves(stage === 4 ? 5 : 3, stage === 4 ? .14 : .12, stage === 4 ? .17 : .12, .8);
    if (stage === 4) {
      const top = shadow(new THREE.Mesh(new THREE.ConeGeometry(.075, .18, 10), fruitMat));
      top.rotation.x = Math.PI; top.position.y = .07; g.add(top);
      addLeaves(3, .34, .12, .5);
    }
  } else if (cropId === 'strawberry') {
    const h = stage === 4 ? .24 : .2;
    addStem(h, .026); addLeaves(stage === 4 ? 4 : 2, h * .7, stage === 4 ? .15 : .1, .35);
    if (stage === 4) {
      for (const [bx, by, bz] of [[.13, .1, .07], [-.12, .08, .08], [.02, .09, -.13]]) {
        const b = shadow(new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 10), fruitMat));
        b.scale.set(1, 1.2, 1); b.position.set(bx, by, bz); g.add(b);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(.055, .035, 8), leafMat);
        cap.position.set(bx, by + .085, bz); g.add(cap);
      }
      const fl = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), M(0xffffff, { rough: .7 }));
      fl.position.set(-.02, .3, .02); g.add(fl);
    } else {
      const bud = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), M(0xffe3ea, { rough: .8 }));
      bud.position.y = h + .02; g.add(bud);
    }
  } else { // starberry
    const h = stage === 4 ? .32 : .24;
    addStem(h, .026); addLeaves(stage === 4 ? 4 : 2, h * .6, stage === 4 ? .14 : .1, .45);
    const starGeo = new THREE.OctahedronGeometry(stage === 4 ? .085 : .045, 0);
    const positions = stage === 4 ? [[.11, .2, .06], [-.11, .17, .08], [0, .33, -.02]] : [[0, h + .04, 0]];
    for (const [sx, sy, sz] of positions) {
      const st = new THREE.Mesh(starGeo, fruitMat);
      st.position.set(sx, sy, sz); st.castShadow = true; g.add(st);
    }
  }
  return g;
}

// set the visual of one plot in the garden (rebuilds only when stage/crop changed)
export function setPlotVisual(plotObj, cropId, stage) {
  if (plotObj.crop === cropId && plotObj.stage === stage) return;
  plotObj.crop = cropId; plotObj.stage = stage;
  while (plotObj.plant.children.length) {
    const ch = plotObj.plant.children.pop();
    ch.traverse?.(o => { if (o.geometry) o.geometry.dispose?.(); });
  }
  if (!cropId || stage < 0) { plotObj.plant.userData.sway = 0; return; }
  const p = makePlant(cropId, stage);
  p.userData.sway = Math.random() * 6.28;
  plotObj.plant.add(p);
}

// ---------- mailbox ----------
export function buildMailbox() {
  const g = new THREE.Group();
  const woodMat = M(PAL.woodDark, { rough: .9 });
  // post goes all the way up into the base of the box (no floating gap)
  const post = shadow(new THREE.Mesh(new THREE.CylinderGeometry(.055, .075, .84, 10), woodMat));
  post.position.y = .42; g.add(post);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, .05, 12), M(PAL.wood, { rough: .85 }));
  collar.position.y = .80; g.add(collar);
  const boxG = new THREE.Group(); boxG.position.y = .82; g.add(boxG);
  const pink = M(0xff7ba1, { rough: .6 }), pinkL = M(0xff9db8, { rough: .7 });
  // base plate sits right on the post collar
  const base = shadow(new THREE.Mesh(new THREE.BoxGeometry(.52, .045, .38), M(PAL.milk, { rough: .8 })));
  base.position.y = .022; boxG.add(base);
  // classic rounded-top mailbox body (extruded arch profile along X, closed ends)
  const W2 = .16, Hh = .17;
  const profile = new THREE.Shape();
  profile.moveTo(-W2, 0); profile.lineTo(W2, 0); profile.lineTo(W2, Hh);
  profile.absarc(0, Hh, W2, 0, Math.PI, false);
  profile.lineTo(-W2, 0);
  const bodyGeo = new THREE.ExtrudeGeometry(profile, { depth: .46, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 14 });
  bodyGeo.translate(0, 0, -.23);
  bodyGeo.rotateY(Math.PI / 2);
  const body = shadow(new THREE.Mesh(bodyGeo, pink));
  body.position.y = .045; boxG.add(body);
  // lighter pink end plates
  for (const s of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.ShapeGeometry(profile, 14), pinkL);
    plate.position.set(s * .246, .045, 0); plate.rotation.y = s * Math.PI / 2;
    boxG.add(plate);
  }
  // dark letter slot on the flat front face
  const slot = new THREE.Mesh(new THREE.BoxGeometry(.25, .028, .02), M(0x7a4758, { rough: .8 }));
  slot.position.set(0, .17, .174); boxG.add(slot);
  // little white envelope peeking out of the slot
  const env = new THREE.Mesh(new THREE.BoxGeometry(.13, .07, .012), M(0xfffaf2, { rough: .8 }));
  env.position.set(0, .18, .186); env.rotation.x = -.28; boxG.add(env);
  // flag mounted on the side of the box
  const flagPivot = new THREE.Group(); flagPivot.position.set(.265, .06, .02);
  const fp = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .38, 6), M(0xffe9a8, { rough: .5 }));
  fp.position.y = .19; fp.castShadow = true; flagPivot.add(fp);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(.14, .095, .025), M(0xffd166, { rough: .5 }));
  fl.position.set(.072, .31, 0); fl.castShadow = true; flagPivot.add(fl);
  boxG.add(flagPivot);
  // floating letter hint
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
    x.font = '68px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('💌', 48, 52);
    return new THREE.CanvasTexture(c);
  })();
  const hint = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
  hint.position.set(0, 1.32, 0); hint.scale.setScalar(.36); g.add(hint);
  const groundBlob = makeBlobShadow(.95, .8, .32); groundBlob.position.set(0, .012, 0); g.add(groundBlob);
  g.userData = { flagPivot, hint, ph: 0, hasLetter: false };
  return g;
}

// ---------- butterflies / fireflies ----------
function emojiTex(ch, size = 96) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  x.font = `${Math.floor(size * .72)}px serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, size / 2, size / 2 + 2);
  return new THREE.CanvasTexture(c);
}

function buildButterflies(scene) {
  const list = [];
  const defs = [
    { emoji: '🦋', cx: 4.2, cz: 3.0, rx: 3.2, rz: 2.6, y: 2.1, speed: .55, ph: 0 },
    { emoji: '🦋', cx: -5.4, cz: 6.6, rx: 2.7, rz: 2.3, y: 1.9, speed: .42, ph: 2.1 },
    { emoji: '🐝', cx: -3.4, cz: -2.2, rx: 2.4, rz: 2.0, y: 1.7, speed: .7, ph: 4.0 },
  ];
  for (const d of defs) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(d.emoji), transparent: true, depthWrite: false }));
    s.scale.setScalar(.3); s.userData = d; scene.add(s); list.push(s);
  }
  return list;
}

function buildFireflies(scene) {
  const N = 26, pos = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) {
    const a = Math.random() * 6.28, r = 4.2 + Math.random() * 5.5;
    const b = { x: Math.cos(a) * r, z: Math.sin(a) * r, y: .9 + Math.random() * 1.8, ph: Math.random() * 6.28, sp: .3 + Math.random() * .5 };
    seeds.push(b); pos[i * 3] = b.x; pos[i * 3 + 1] = b.y; pos[i * 3 + 2] = b.z;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 1, 32, 32, 30); g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(.35, 'rgba(255,236,140,.6)'); g.addColorStop(1, 'rgba(255,236,140,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex, size: .34, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff3b0 }));
  pts.frustumCulled = false; pts.renderOrder = 2; scene.add(pts);
  pts.userData.seeds = seeds;
  return pts;
}

// ---------- weather effects (rain / snow) ----------
export class WeatherFX {
  constructor(scene) {
    this.type = 'sunny';
    const mk = (count, size, color, map, opacity) => {
      const pos = new Float32Array(count * 3), spd = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - .5) * 15; pos[i * 3 + 1] = .4 + Math.random() * 10; pos[i * 3 + 2] = (Math.random() - .5) * 15;
        spd[i] = .7 + Math.random() * .6;
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ size, color, map, transparent: true, opacity, depthWrite: false, alphaTest: map ? .02 : 0 });
      const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
      return { pts, pos, spd, count, target: 0, opacity };
    };
    const rainTex = (() => {
      const c = document.createElement('canvas'); c.width = 16; c.height = 64; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, 'rgba(190,226,250,0)'); g.addColorStop(.25, 'rgba(210,238,255,.85)');
      g.addColorStop(.8, 'rgba(168,214,246,.95)'); g.addColorStop(1, 'rgba(168,214,246,0)');
      x.strokeStyle = g; x.lineWidth = 3.2; x.lineCap = 'round'; x.beginPath(); x.moveTo(8, 4); x.lineTo(8, 60); x.stroke();
      return new THREE.CanvasTexture(c);
    })();
    const snowTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
      const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.55, 'rgba(250,253,255,.96)');
      g.addColorStop(.8, 'rgba(190,216,245,.7)'); g.addColorStop(1, 'rgba(190,216,245,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    // two snow layers: near large flakes + distant fine flakes, both readable on a pale sky
    this.rain = mk(720, .44, 0xd8efff, rainTex, 0);
    this.snow = mk(560, .36, 0xffffff, snowTex, 0);
    this.snowFar = mk(380, .22, 0xdcebff, snowTex, 0);
    this.systems = [this.rain, this.snow, this.snowFar];
  }
  // deterministic re-seed for visual regression screenshots
  reset() {
    for (const sys of this.systems) {
      sys.target = 0; sys.pts.material.opacity = 0;
      const p = sys.pos;
      for (let i = 0; i < sys.count; i++) {
        const k = i * 3;
        p[k] = (Math.random() - .5) * 15; p[k + 1] = .4 + Math.random() * 10; p[k + 2] = (Math.random() - .5) * 15;
        sys.spd[i] = .7 + Math.random() * .6;
      }
      sys.pts.geometry.attributes.position.needsUpdate = true;
    }
    this.type = 'sunny';
  }
  setWeather(type, season = 'spring') {
    this.type = type;
    this.rain.target = type === 'rain' ? .9 : 0;
    // winter keeps a light flurry even on clear/cloudy days so the season reads at once
    const wintry = season === 'winter' || type === 'snow';
    const snowTarget = type === 'snow' ? 1 : (wintry ? (type === 'cloudy' ? .62 : .32) : 0);
    this.snow.target = snowTarget;
    this.snowFar.target = snowTarget * .85;
  }
  update(dt, time) {
    const mdt = this.reduced ? dt * .25 : dt;
    for (const sys of this.systems) {
      const on = sys.target > 0;
      sys.pts.material.opacity += (sys.target - sys.pts.material.opacity) * Math.min(1, mdt * 2.5);
      if (sys.pts.material.opacity < .01) continue;
      const isRain = sys === this.rain;
      const p = sys.pos;
      for (let i = 0; i < sys.count; i++) {
        const k = i * 3, s = sys.spd[i];
        if (isRain) {
          p[k + 1] -= mdt * 14.5 * s; p[k] -= mdt * 2.2; p[k + 2] += mdt * .6;
          if (p[k + 1] < .35) { p[k + 1] = 9 + Math.random() * 2; p[k] = (Math.random() - .5) * 15 + 3; p[k + 2] = (Math.random() - .5) * 15; }
        } else {
          const fall = sys === this.snowFar ? .85 : 1.15;
          p[k + 1] -= mdt * fall * s;
          p[k] += (Math.sin(time * 1.3 + i) * .55 + .22) * mdt;
          p[k + 2] += Math.cos(time * 1.1 + i * 1.7) * .38 * mdt;
          if (p[k + 1] < .4) { p[k + 1] = 9 + Math.random() * 2; p[k] = (Math.random() - .5) * 15; p[k + 2] = (Math.random() - .5) * 15; }
        }
      }
      sys.pts.geometry.attributes.position.needsUpdate = true;
    }
  }
}

// ---------- pond (animated pastel water, lily pads, cattails, pebbles) ----------
function buildPond(){
  const g=new THREE.Group();
  // sandy/stone shore rim
  const rim=new THREE.Mesh(new THREE.CircleGeometry(1.27,36),M(0xdcc9ae,{rough:1}));
  rim.rotation.x=-Math.PI/2; rim.scale.set(1.14,.84,1); rim.position.y=.008; rim.receiveShadow=true; g.add(rim);
  // gentle animated pastel water shader (soft rolling waves, no grid/dot pattern)
  const waterMat=new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{uTime:{value:0},uA:{value:new THREE.Color(0xa9e7f4)},uB:{value:new THREE.Color(0x82d1ee)},uHi:{value:new THREE.Color(0xffffff)}},
    vertexShader:'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:`varying vec2 vP; uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uHi;
      void main(){ float r=length(vP)/1.07; float t=uTime;
        float w=sin(vP.x*2.9+t*.85+sin(vP.y*2.3+t*.55)*1.15)*.55
               +sin(vP.y*3.6-t*.65+sin(vP.x*2.7-t*.45)*1.05)*.45;
        vec3 col=mix(uA,uB,smoothstep(-.85,.85,w)*.62+.1);
        // wide, very soft sheen streaks drifting across the surface
        float sheen=sin(vP.x*4.2+vP.y*2.1+t*1.0)+sin(vP.y*4.7-vP.x*1.9-t*.8);
        float gl=pow(max(0.,sheen*.5),6.0);
        col+=uHi*gl*.22*(1.-smoothstep(.65,.95,r));
        // gentle concentric ripple from the middle
        float ring=sin(r*9.-t*1.2)*.5+.5;
        col=mix(col,uHi,ring*ring*.045);
        // pale shoreline foam
        float shore=smoothstep(.78,1.0,r);
        col=mix(col,vec3(.96,.99,1.),shore*.5);
        gl_FragColor=vec4(col, smoothstep(1.0,.94,r));
      }`
  });
  const water=new THREE.Mesh(new THREE.CircleGeometry(1.07,48),waterMat);
  water.rotation.x=-Math.PI/2; water.scale.set(1.14,.84,1); water.position.y=.022; water.renderOrder=1; g.add(water);
  // lily pads (flat notched discs) + little lotus
  const padMat=M(0x86cf86,{rough:.8}), padDark=M(0x6cbb73,{rough:.8});
  const padShape=new THREE.Shape();
  const notch=.62, a0=notch/2, a1=Math.PI*2-notch/2;
  padShape.moveTo(0,0); padShape.absarc(0,0,1,a0,a1,false); padShape.lineTo(0,0);
  const padGeo=new THREE.ExtrudeGeometry(padShape,{depth:.022,bevelEnabled:false,curveSegments:22});
  padGeo.rotateX(-Math.PI/2);
  for(const [px,pz,r,rot,mat] of [[.32,.58,.16,.5,padMat],[.68,.30,.10,2.3,padDark],[-.05,.72,.085,4.1,padMat],[-.25,-.6,.12,1.2,padDark]]){
    const pad=shadow(new THREE.Mesh(padGeo,mat));
    pad.scale.set(r,1,r); pad.position.set(px,.04,pz); pad.rotation.y=rot; g.add(pad);
  }
  const lotus=new THREE.Group(); lotus.position.set(.32,.07,.58); lotus.scale.setScalar(1.15); g.add(lotus);
  for(let i=0;i<6;i++){
    const a=i/6*Math.PI*2, p=new THREE.Mesh(new THREE.SphereGeometry(.05,8,6),M(0xffc3d6,{rough:.7}));
    p.scale.set(.72,.55,1.3); p.position.set(Math.cos(a)*.062,.025,Math.sin(a)*.062); p.rotation.y=-a+Math.PI/2; lotus.add(p);
  }
  const lotusC=new THREE.Mesh(new THREE.SphereGeometry(.032,8,6),M(0xffe08a,{rough:.6})); lotusC.position.y=.045; lotus.add(lotusC);
  // pastel pebbles around the shore
  const rockMat=M(0xd2c8e2,{rough:.9}), rockMat2=M(0xe9d9cc,{rough:.9});
  for(let i=0;i<10;i++){
    const a=i/10*Math.PI*2+.3, s=.1+((i*37)%10)/10*.085;
    const r=shadow(new THREE.Mesh(new THREE.SphereGeometry(s,10,8),i%2?rockMat:rockMat2));
    r.scale.y=.6; r.position.set(Math.cos(a)*1.26*1.12,.035+s*.32,Math.sin(a)*1.26*.83); g.add(r);
  }
  // cattails at the back shore
  for(const [cx,cz,ch] of [[-.86,-.44,1.02],[-.66,-.6,.88],[-.98,-.26,.78]]){
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(.018,.022,ch,6),M(0x76b977,{rough:.95}));
    stem.position.set(cx,ch/2,cz); g.add(stem);
    const head=new THREE.Mesh(new THREE.CapsuleGeometry(.042,.14,6,8),M(0x9a6b4f,{rough:.9}));
    head.position.set(cx,ch+.03,cz); g.add(head);
    const leaf=new THREE.Mesh(new THREE.ConeGeometry(.028,.42,5),M(0x8acb84,{rough:.95}));
    leaf.position.set(cx+.07,ch*.42,cz-.02); leaf.rotation.z=-.28; g.add(leaf);
  }
  // cute arched wooden bridge across the pond
  const bridge=new THREE.Group(); bridge.rotation.y=.55;
  const plankMat=M(0xe7c08c,{rough:.9}), plankMat2=M(0xdcb27c,{rough:.9});
  const N=11;
  for(let i=0;i<N;i++){
    const t=i/(N-1), x=(t-.5)*2.95;
    const arch=Math.cos((t-.5)*Math.PI)*.22;
    const plank=shadow(new THREE.Mesh(new THREE.BoxGeometry(.26,.07,.82),i%2?plankMat:plankMat2));
    plank.position.set(x,.1+arch,0); plank.rotation.z=Math.sin((t-.5)*Math.PI)*.28; bridge.add(plank);
  }
  // side rails with posts
  for(const s of[-1,1]){
    for(let i=0;i<5;i++){
      const t=i/4, x=(t-.5)*2.9, arch=Math.cos((t-.5)*Math.PI)*.22;
      const post=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.035,.04,.48,7),M(PAL.woodDark,{rough:.9})));
      post.position.set(x,.32+arch,s*.4); bridge.add(post);
      const knob=new THREE.Mesh(new THREE.SphereGeometry(.06,10,8),M(0xffe9a8,{rough:.6})); knob.position.set(x,.58+arch,s*.4); bridge.add(knob);
    }
    for(let i=0;i<4;i++){
      const t=(i+.5)/4, x=(t-.5)*2.9, arch=Math.cos((t-.5)*Math.PI)*.22;
      const rail=shadow(new THREE.Mesh(new THREE.BoxGeometry(.78,.045,.055),M(PAL.woodDark,{rough:.9})));
      rail.position.set(x,.46+arch,s*.4); rail.rotation.z=Math.sin((t-.5)*Math.PI)*.28; bridge.add(rail);
    }
  }
  g.add(bridge);
  g.userData={waterMat,bridge,water};
  return g;
}

// ---------- fluffy clouds far in the sky ----------
function buildClouds(scene){
  const c=document.createElement('canvas'); c.width=256; c.height=128; const x=c.getContext('2d');
  const puff=(cx,cy,r)=>{const g=x.createRadialGradient(cx,cy,2,cx,cy,r);g.addColorStop(0,'rgba(255,255,255,.96)');g.addColorStop(.55,'rgba(255,255,255,.72)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();};
  puff(70,78,42); puff(110,60,50); puff(152,72,44); puff(186,84,34); puff(40,86,26); puff(128,88,40);
  const tex=new THREE.CanvasTexture(c);
  const defs=[[-22,8.6,-29,16,7.8,.88],[13,10.2,-35,19,8.7,.8],[28,8.2,-20,13,6.4,.72],[-32,7.6,-12,15,7,.75],[-7,11.8,-40,20,9,.6]];
  const list=[];
  for(const [x0,y0,z0,sx,sy,op] of defs){
    const m=new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false,fog:false,opacity:op});
    const s=new THREE.Sprite(m); s.position.set(x0,y0,z0); s.scale.set(sx,sy,1); s.renderOrder=-1.5; s.userData={x0,sp:.12+Math.random()*.16,op}; scene.add(s); list.push(s);
  }
  return list;
}

// ---------- ground dressing: grass tufts, pastel mushrooms, rain puddles ----------
function buildGroundDeco(){
  const g=new THREE.Group();
  const tuftMat=M(0x86cc7d,{rough:1}), tuftMat2=M(0x9adc8c,{rough:1});
  for(let i=0;i<78;i++){
    const a=i*2.399, r=2.8+((i*29)%100)/100*3.05;
    const x=Math.cos(a)*r, z=Math.sin(a)*r;
    if (Math.abs(x+1.0)<1.85 && Math.abs(z-3.05)<1.35) continue; // garden
    if (Math.hypot(x-4.0,z+1.05)<1.75) continue;                     // pond
    if (Math.hypot(x,z+3.1)<1.45) continue;                          // table
    if (Math.hypot(x-3.4,z-.9)<1.05) continue;                       // wheel
    if (Math.hypot(x-2.55,z-2.55)<0.95) continue;                    // gifts
    if (Math.hypot(x-MAILBOX.x,z-MAILBOX.z)<0.9) continue;             // mailbox
    const t=new THREE.Group();
    const n=2+((i*7)%3);
    for(let k=0;k<n;k++){
      const b=new THREE.Mesh(new THREE.ConeGeometry(.032+((i+k)%3)*.011,.15+((i+k*3)%4)*.035,5),(k+i)%2?tuftMat:tuftMat2);
      b.position.set((k-(n-1)/2)*.05,.075,((k*5+i)%3-1)*.028); b.rotation.z=((k+i)%3-1)*.2; b.rotation.x=((k*2+i)%3-1)*.12; t.add(b);
    }
    t.position.set(x,.503,z); t.rotation.y=i*.9; g.add(t);
  }
  // pastel mushrooms
  const capCols=[0xff9db8,0xf7a8a0,0xffb3c6];
  const shrooms=[[-4.0,2.55,.95],[3.05,1.95,.8],[-2.95,-2.95,.9],[4.95,1.95,.7],[-1.35,-3.05,.72]];
  shrooms.forEach(([x,z,s],i)=>{
    const m=new THREE.Group();
    const stem=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.035,.05,.16,10),M(0xfff2e2,{rough:.9}))); stem.position.y=.08; m.add(stem);
    const cap=shadow(new THREE.Mesh(new THREE.SphereGeometry(.115,14,10,0,Math.PI*2,0,Math.PI*.55),M(capCols[i%3],{rough:.7}))); cap.position.y=.15; cap.scale.y=.85; m.add(cap);
    for(const [dx,dz] of [[.04,.06],[-.05,.03],[.01,-.06]]){const d=new THREE.Mesh(new THREE.SphereGeometry(.018,6,5),M(0xfffaf2,{rough:.8}));d.position.set(dx,.222,dz);m.add(d);}
    m.position.set(x,.5,z); m.scale.setScalar(s); g.add(m);
  });
  return g;
}

function buildPuddles(scene){
  const list=[];
  const mat=()=>new THREE.MeshBasicMaterial({color:0xb9e2f6,transparent:true,opacity:0,depthWrite:false,fog:false});
  for(const [x,z,sx,sz,rot] of [[2.25,3.2,1.45,.78,.5],[-4.6,3.7,1.15,.65,-.6],[3.4,-2.25,1.0,.58,.25],[-1.75,-4.0,1.05,.6,-.3]]){
    const m=new THREE.Mesh(new THREE.CircleGeometry(.42,22),mat());
    m.rotation.x=-Math.PI/2; m.rotation.z=rot; m.scale.set(sx,sz,1); m.position.set(x,.511,z); m.renderOrder=1; scene.add(m); list.push(m);
  }
  return list;
}

// ---------- seasonal drift: petals (spring), dandelion fluff (summer), leaves (autumn) ----------
export class SeasonDrift {
  constructor(scene) {
    this.scene = scene; this.season = 'spring'; this.k = 0; this.day = 1; this.items = [];
    const mk = (col, col2, leaf) => {
      const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d');
      if (leaf) {
        x.save(); x.translate(24, 24); x.rotate(.5);
        x.fillStyle = col; x.beginPath(); x.ellipse(0, 0, 17, 9, 0, 0, 7); x.fill();
        x.fillStyle = col2; x.beginPath(); x.ellipse(-3, -1, 10, 4.5, 0, 0, 7); x.fill();
        x.strokeStyle = 'rgba(170,95,50,.55)'; x.lineWidth = 2; x.beginPath(); x.moveTo(-16, 0); x.lineTo(17, 0); x.stroke();
        x.restore();
      } else {
        const g = x.createRadialGradient(24, 24, 2, 24, 24, 22);
        g.addColorStop(0, col); g.addColorStop(.72, col2); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.beginPath(); x.ellipse(24, 24, 21, 13, .4, 0, 7); x.fill();
      }
      return new THREE.CanvasTexture(c);
    };
    this.tex = {
      petalPink: mk('#ffe3ec', '#ffb8cf', false), petalWhite: mk('#ffffff', '#ffe4ec', false),
      fluff: mk('rgba(255,255,255,.95)', 'rgba(255,252,240,.55)', false),
      leafOrange: mk('#ffb36b', '#ffd166', true), leafRed: mk('#ff8f7a', '#ffc07a', true),
    };
    this.cfg = {
      spring: { keys: ['petalPink', 'petalWhite', 'petalPink'], op: .85, vy: .55, sw: 1.1 },
      summer: { keys: ['fluff', 'fluff', 'fluff'], op: .5, vy: .32, sw: .7 },
      autumn: { keys: ['leafOrange', 'leafRed', 'leafOrange'], op: .9, vy: .8, sw: 1.5 },
      winter: { keys: ['fluff', 'fluff', 'fluff'], op: 0, vy: .5, sw: 1 },
    };
    for (let i = 0; i < 20; i++) {
      const m = new THREE.SpriteMaterial({ map: this.tex.petalPink, transparent: true, depthWrite: false, opacity: 0 });
      const s = new THREE.Sprite(m); s.renderOrder = 2;
      s.userData = {
        x0: (Math.random() - .5) * 20, z0: -9.5 + Math.random() * 19.0,
        y: .7 + Math.random() * 6.2, vy: .7 + Math.random() * .6, sw: .6 + Math.random() * .9,
        ph: Math.random() * 6.28, size: .17 + Math.random() * .12, variant: i % 3, k: Math.random(),
      };
      s.scale.setScalar(.01); scene.add(s); this.items.push(s);
    }
  }
  setSeason(season) { if (this.cfg[season]) this.season = season; }
  setDay(d) { this.day = Math.max(.22, d); }
  // deterministic layout/fade reseed (visual regression helpers)
  reset(seed = 20260415) {
    const rnd = seededRng(seed); this.k = 0;
    for (let i = 0; i < this.items.length; i++) {
      const s = this.items[i], u = s.userData;
      u.x0 = (rnd() - .5) * 20; u.z0 = -9.5 + rnd() * 19.0;
      u.y = .7 + rnd() * 6.2; u.vy = .7 + rnd() * .6; u.sw = .6 + rnd() * .9;
      u.ph = rnd() * 6.28; u.size = .17 + rnd() * .12; u.k = rnd();
      s.visible = false; s.scale.setScalar(.01);
    }
  }
  update(dt, time) {
    const cfg = this.cfg[this.season] || this.cfg.spring;
    this.k += (cfg.op - this.k) * Math.min(1, dt * 1.5);
    const mdt = this.reduced ? dt * .25 : dt, swAmp = this.reduced ? .12 : 1;
    for (const s of this.items) {
      const u = s.userData, vis = this.k * this.day;
      if (vis < .01) { if (s.visible) s.visible = false; continue; }
      s.visible = true;
      const want = this.tex[cfg.keys[u.variant]];
      if (s.material.map !== want) { s.material.map = want; s.material.needsUpdate = true; }
      u.y -= mdt * u.vy * cfg.vy;
      if (u.y < .5) { u.y = 6.2 + Math.random() * 1.0; u.x0 = (Math.random() - .5) * 20; u.z0 = -9.5 + Math.random() * 19.0; }
      const sw = time * u.sw * cfg.sw + u.ph;
      s.position.set(u.x0 + Math.sin(sw) * .8 * swAmp, u.y, u.z0 + Math.cos(sw * .7) * .55 * swAmp);
      s.material.rotation = (Math.sin(sw) * .9 + Math.sin(time * 2.3 + u.ph) * .3) * swAmp;
      s.material.opacity = Math.min(1, vis * (.65 + .35 * Math.sin(time * 2 + u.ph * 3)));
      s.scale.setScalar(u.size);
    }
  }
}

// ============ Seasonal dressing & weather details (built progressively after boot) ============
// Spring wildflowers, summer sunflowers, autumn leaf scatter + pumpkins, winter snow
// patches, drifts and snowmen. All decorative (no collision solids, kept off zones
// and paths) and toggled by setSeason() from main.js.

function dressingFree(x, z, pad = .38) {
  const rad = Math.hypot(x, z);
  if (rad > ISLAND_R - .7 || rad < RUG.r + .55) return false;
  if (Math.hypot(x - RUG.x, z - RUG.z) < RUG.r + .45) return false;
  if (hitsSolid(x, z, pad)) return false;
  for (const t of TREES) {
    if (Math.hypot(x - t.x, z - t.z) < 1.05 * (t.scale || 1)) return false;
  }
  return true;
}
function pickDressingSpot(rnd, pad = .38, minR = RUG.r + .8, maxR = ISLAND_R - 1.0) {
  for (let i = 0; i < 80; i++) {
    const a = rnd() * Math.PI * 2, r = minR + rnd() * (maxR - minR);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (dressingFree(x, z, pad)) return { x, z };
  }
  return null;
}
function petalTex(petal, center, petals = 5) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.translate(32, 32);
  for (let i = 0; i < petals; i++) {
    x.save(); x.rotate(i / petals * Math.PI * 2);
    const g = x.createRadialGradient(0, -12, 2, 0, -12, 13);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.35, petal); g.addColorStop(1, petal);
    x.fillStyle = g; x.beginPath(); x.ellipse(0, -14, 10, 14, 0, 0, Math.PI * 2); x.fill();
    x.restore();
  }
  x.fillStyle = center; x.beginPath(); x.arc(0, 0, 7.5, 0, Math.PI * 2); x.fill();
  x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(-2, -2, 2.6, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function leafTex(col, col2) {
  const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d');
  x.translate(24, 24); x.rotate(.4);
  x.fillStyle = col; x.beginPath(); x.ellipse(0, 0, 18, 9, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = col2; x.beginPath(); x.ellipse(-4, -2, 10, 4, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = 'rgba(150,80,45,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(-17, 0); x.lineTo(18, 0); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildPumpkin(scale = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 10), M(0xff9a4d, { rough: .75 }));
  body.scale.set(1.15, .82, 1.1); body.position.y = .23; body.castShadow = true; g.add(body);
  for (const rz of [-.55, .55]) {
    const rib = new THREE.Mesh(new THREE.SphereGeometry(.29, 10, 8), M(0xffab5e, { rough: .8 }));
    rib.scale.set(.55, .78, 1.08); rib.position.set(rz * .3, .23, 0); rib.rotation.z = rz; g.add(rib);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.035, .055, .12, 7), M(0x7d9a55, { rough: .9 }));
  stem.position.y = .49; stem.rotation.z = .2; g.add(stem);
  g.scale.setScalar(scale); return g;
}
function buildSnowman() {
  const g = new THREE.Group();
  const snow = makeSnowMaterial();
  const ball = (r, y) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), snow); m.position.y = y; m.scale.y = .9; m.castShadow = true; g.add(m); return m; };
  ball(.36, .32); ball(.25, .75); ball(.17, 1.04);
  const coal = new THREE.MeshBasicMaterial({ color: 0x4a4655 });
  for (const [x, y] of [[-.06, 1.07], [.06, 1.07]]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), coal); e.position.set(x, y, .155); g.add(e);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.03, .16, 8), new THREE.MeshBasicMaterial({ color: 0xff9a4d }));
  nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.02, .23); g.add(nose);
  for (const y of [.68, .78]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), coal); b.position.set(0, y, .225); g.add(b); }
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(.135, .035, 8, 18), M(0xff9db8, { rough: .8 }));
  scarf.rotation.x = Math.PI / 2; scarf.position.y = .9; g.add(scarf);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.07, .2, .035), M(0xff9db8, { rough: .8 }));
  tail.position.set(.13, .8, .1); tail.rotation.z = -.24; g.add(tail);
  const armMat = M(0x9b7048, { rough: .95 });
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.018, .014, .34, 6), armMat);
    arm.position.set(s * .32, .8, 0); arm.rotation.z = s * 1.0; g.add(arm);
  }
  return g;
}
let _snowMat = null;
function makeSnowMaterial() {
  if (_snowMat) return _snowMat;
  _snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: .92, emissive: 0x26344d, emissiveIntensity: .08, envMapIntensity: .3 });
  return _snowMat;
}
// Foliage palettes: each tree / bush canopy is retinted with the season, so winter
// turns the meadow snowy instead of leaving spring blossom and green bushes behind.
const FOLIAGE_PALETTE = {
  green: {
    spring: { base: 0x63c355, light: 0x8adc70, dark: 0x4fae49, hi: 0xa9e98c, dot0: 0xfff0c2, dot1: 0xffc3d6, dot2: 0xffe3a0 },
    summer: { base: 0x59bd4b, light: 0x7fd96b, dark: 0x44a543, hi: 0x9fe88a, dot0: 0xfff0c2, dot1: 0xffb7cf, dot2: 0xffe08a },
    autumn: { base: 0xef9c3d, light: 0xffc05a, dark: 0xd97d2f, hi: 0xffdd8a, dot0: 0xc85a32, dot1: 0xffe0a0, dot2: 0xa9442e },
    winter: { base: 0x86aa9e, light: 0xa9c9bd, dark: 0x71968a, hi: 0xf2f9ff, dot0: 0xd95757, dot1: 0xff9a9a, dot2: 0xffe8ec },
  },
  blossom: {
    spring: { base: 0xffb7cf, light: 0xffcfe0, dark: 0xf59fbd, hi: 0xffe3ee, dot0: 0xffe6f0, dot1: 0xffffff, dot2: 0xffd1e2 },
    summer: { base: 0x7cc96d, light: 0xa2e08e, dark: 0x65b65e, hi: 0xc7f0ad, dot0: 0xffd1e2, dot1: 0xfff2c4, dot2: 0xffffff },
    autumn: { base: 0xf07a5c, light: 0xff9f7f, dark: 0xd85f4c, hi: 0xffc2a3, dot0: 0xffdf8a, dot1: 0xc9473a, dot2: 0xfff0d6 },
    winter: { base: 0xeaf3ff, light: 0xf9fcff, dark: 0xd6e6fa, hi: 0xffffff, dot0: 0xd95757, dot1: 0xffb0b8, dot2: 0xffffff },
  },
  pine: {
    spring: { base: 0x4fae5c, light: 0x5bbc66, dark: 0x4aa456, hi: 0x69c773 },
    summer: { base: 0x3f9f52, light: 0x54b866, dark: 0x358c48, hi: 0x7acf84 },
    autumn: { base: 0x678c55, light: 0x7ea262, dark: 0x577a47, hi: 0x97b579 },
    winter: { base: 0x4a8079, light: 0x5f958e, dark: 0x3d6e68, hi: 0x7aa9a4 },
  },
};
function paintFoliage(root, season) {
  const list = root?.userData?.foliage;
  if (Array.isArray(list)) {
    for (const f of list) {
      const pal = FOLIAGE_PALETTE[f.kind]?.[season] || FOLIAGE_PALETTE[f.kind]?.spring;
      if (!pal) continue;
      const col = pal[f.role];
      if (col != null && f.mesh?.material?.color) f.mesh.material.color.setHex(col);
    }
  }
  const blossoms = root?.userData?.blossoms;
  if (Array.isArray(blossoms)) for (const b of blossoms) b.visible = season !== 'winter';
}

function buildSeasonDressing(scene, W) {
  const rnd = seededRng(20260415);
  const spring = new THREE.Group(), summer = new THREE.Group(), autumn = new THREE.Group(), winter = new THREE.Group();
  const groups = { spring, summer, autumn, winter };
  const swayers = [];

  // spring: pastel wildflower clusters swaying in the breeze
  const springTex = [
    petalTex('#ff9dbb', '#ffe07a'), petalTex('#ffffff', '#ffd166'),
    petalTex('#cdb4f6', '#fff0a8'), petalTex('#ffd0e0', '#ffb347'),
  ];
  const clusters = [];
  for (let i = 0; i < 11; i++) {
    const spot = pickDressingSpot(rnd, .5);
    if (spot) clusters.push(spot);
  }
  if (clusters.length) {
    for (let i = 0; i < 46; i++) {
      const c = clusters[i % clusters.length];
      const a = rnd() * Math.PI * 2, r = .12 + rnd() * .72;
      const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      if (!dressingFree(x, z, .16)) continue;
      const mat = new THREE.SpriteMaterial({ map: springTex[i % springTex.length], transparent: true, depthWrite: false });
      const s = new THREE.Sprite(mat);
      const sc = .26 + rnd() * .16;
      s.position.set(x, groundHeightAtSafe(x, z) + sc * .28 + rnd() * .05, z);
      s.scale.setScalar(sc); s.renderOrder = 2;
      s.userData = { baseY: s.position.y, ph: rnd() * 6.28, baseS: sc };
      spring.add(s); swayers.push(s);
    }
  }

  // summer: cheerful sunflowers around the garden and sunny glades
  const sunTex = petalTex('#ffd24a', '#8a5a2b', 8);
  const daisyTex = petalTex('#ffffff', '#ffcf5a');
  for (let i = 0; i < 22; i++) {
    const spot = pickDressingSpot(rnd, .42);
    if (!spot) continue;
    const sun = i % 3 !== 2;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sun ? sunTex : daisyTex, transparent: true, depthWrite: false }));
    const sc = sun ? .34 + rnd() * .12 : .24 + rnd() * .1;
    s.position.set(spot.x, groundHeightAtSafe(spot.x, spot.z) + sc * .5 + (sun ? .08 : 0), spot.z);
    s.scale.setScalar(sc); s.renderOrder = 2;
    s.userData = { baseY: s.position.y, ph: rnd() * 6.28, baseS: sc };
    summer.add(s); swayers.push(s);
  }

  // autumn: fallen leaves scattered on the grass + a few pumpkins
  const leafMaps = [leafTex('#ff9d4d', '#ffc56b'), leafTex('#ff7d66', '#ffb08a'), leafTex('#ffbf4d', '#ffe08a')];
  for (let i = 0; i < 64; i++) {
    const spot = pickDressingSpot(rnd, .14, RUG.r + .35, ISLAND_R - .55);
    if (!spot) continue;
    const mat = new THREE.MeshBasicMaterial({ map: leafMaps[i % leafMaps.length], transparent: true, alphaTest: .25, depthWrite: false });
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(.28, .28), mat);
    leaf.rotation.x = -Math.PI / 2; leaf.rotation.z = rnd() * 6.28;
    const sc = .8 + rnd() * .7; leaf.scale.setScalar(sc);
    leaf.position.set(spot.x, groundHeightAtSafe(spot.x, spot.z) + .016 + (i % 4) * .002, spot.z);
    leaf.userData = { ph: rnd() * 6.28, x: spot.x, z: spot.z };
    autumn.add(leaf);
  }
  const pumpkinSpots = [];
  for (let i = 0; i < 4; i++) { const p = pickDressingSpot(rnd, .55, RUG.r + .9, ISLAND_R - 2.2); if (p) pumpkinSpots.push(p); }
  pumpkinSpots.forEach((p, i) => {
    const pk = buildPumpkin(.75 + (i % 2) * .28);
    pk.position.set(p.x, groundHeightAtSafe(p.x, p.z), p.z); pk.rotation.y = i * 1.7;
    autumn.add(pk);
  });

  // winter: a few plump opaque snowdrifts and two jolly snowmen on the snow blanket
  const snowMat = makeSnowMaterial();
  let drifts = 0;
  for (let i = 0; i < 46 && drifts < 9; i++) {
    const spot = pickDressingSpot(rnd, .72, RUG.r + 1.1, ISLAND_R - 1.9);
    if (!spot) continue;
    const drift = new THREE.Mesh(new THREE.SphereGeometry(.55, 16, 12), snowMat);
    const sc = .72 + rnd() * .58;
    drift.scale.set(sc * 1.55, sc * .3, sc);
    drift.position.set(spot.x, groundHeightAtSafe(spot.x, spot.z) + .012, spot.z);
    drift.rotation.y = rnd() * 3.14;
    drift.castShadow = true; drift.receiveShadow = true;
    winter.add(drift); drifts++;
  }
  let snowmen = 0;
  for (let i = 0; i < 30 && snowmen < 2; i++) {
    const spot = pickDressingSpot(rnd, .85, RUG.r + 1.7, ISLAND_R - 2.2);
    if (!spot) continue;
    const sm = buildSnowman();
    sm.scale.setScalar(1.28);
    sm.position.set(spot.x, groundHeightAtSafe(spot.x, spot.z), spot.z);
    sm.rotation.y = Math.atan2(13.4 - spot.x, 15.4 - spot.z);
    winter.add(sm); snowmen++;
  }

  for (const g of [spring, summer, autumn, winter]) { g.visible = false; scene.add(g); }
  let season = 'spring';
  const applySeasonLook = (next) => {
    const winterNow = next === 'winter';
    const ground = W?.ground?.userData;
    if (ground) {
      if (ground.grassTop) ground.grassTop.visible = !winterNow;
      if (ground.grassLip) ground.grassLip.visible = !winterNow;
      if (ground.snowTop) ground.snowTop.visible = winterNow;
      if (ground.snowLip) ground.snowLip.visible = winterNow;
    }
    if (W?.groundGreens) for (const o of W.groundGreens) o.visible = !winterNow;
    for (const root of (W?.foliageRoots || [])) paintFoliage(root, next);
    for (const root of (W?.forageRoots || [])) paintForage(root, next);
    for (const g of (W?.freeGroup?.children || [])) {
      paintFoliage(g, next);
      if (g.userData?.forage) paintForage(g, next);
    }
  };
  const api = {
    groups, swayers,
    setSeason(next) {
      if (!groups[next]) next = 'spring';
      season = next;
      for (const k of Object.keys(groups)) groups[k].visible = k === season;
      applySeasonLook(season);
      return season;
    },
    paint(root) { paintFoliage(root, season); },
    getSeason() { return season; },
    counts() { return { spring: spring.children.length, summer: summer.children.length, autumn: autumn.children.length, winter: winter.children.length }; },
    update(time, dt) {
      if (season !== 'spring' && season !== 'summer') return;
      const active = groups[season];
      for (const s of active.children) {
        if (!s.isSprite) continue;
        const u = s.userData;
        s.position.y = u.baseY + Math.sin(time * 1.8 + u.ph) * .022;
        s.material.rotation = Math.sin(time * 1.25 + u.ph) * .1;
        s.scale.setScalar(u.baseS * (1 + Math.sin(time * 2.1 + u.ph) * .035));
      }
    },
  };
  api.setSeason('spring');
  return api;
}

function buildRainbow() {
  const g = new THREE.Group();
  const cols = [0xff8fab, 0xffb27c, 0xffe18a, 0x9fe3b2, 0x9bd5f6, 0xc4a9f6];
  cols.forEach((c, i) => {
    const geo = new THREE.TorusGeometry(5.9 - i * .3, .16, 8, 56, Math.PI);
    const mat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = -1.2; g.add(mesh);
  });
  g.position.set(-10.5, -0.8, -13.5);
  g.lookAt(13.9, 12.5, 16.0);
  g.visible = false;
  g.userData = { mats: g.children.map(m => m.material) };
  return g;
}

function buildPuddleRipples(scene) {
  const list = [];
  const spots = [[2.25, 3.2, 1.45, .78], [-4.6, 3.7, 1.15, .65], [3.4, -2.25, 1.0, .58], [-1.75, -4.0, 1.05, .6]];
  for (let i = 0; i < spots.length; i++) {
    const [cx, cz, sx, sz] = spots[i];
    for (let j = 0; j < 2; j++) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(.09, .125, 22),
        new THREE.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0, depthWrite: false, fog: false })
      );
      m.rotation.x = -Math.PI / 2; m.position.set(cx, .516, cz); m.renderOrder = 1.2;
      m.userData = { cx, cz, sx, sz, ph: j / 2 + i * .23, sp: .48 + i * .06 };
      scene.add(m); list.push(m);
    }
  }
  return list;
}

function buildCampSteam(scene) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 3, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(.55, 'rgba(240,246,255,.42)'); gr.addColorStop(1, 'rgba(240,246,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const list = [];
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false; s.renderOrder = 2.4; scene.add(s);
    s.userData = { ph: (i * .137) % 1, sp: .28 + (i % 3) * .05, ox: ((i % 3) - 1) * .14, oz: (((i + 1) % 3) - 1) * .12, wob: i * 1.3 };
    list.push(s);
  }
  return list;
}

// Called from boot() after the first loader frames: keeps the initial paint light and
// fills the remaining cozy details in stages (see boot() in main.js).
export function buildWorldExtras(scene, W) {
  if (!W || W._extrasBuilt) return W;
  W._extrasBuilt = true;
  W.seasonDressing = buildSeasonDressing(scene, W);
  W.rainbow = buildRainbow(); scene.add(W.rainbow);
  W.ripples = buildPuddleRipples(scene);
  W.campSteam = buildCampSteam(scene);
  return W;
}

// ---------- assemble world ----------
export function buildWorld(scene){
  const W={flowers:[],lanterns:[],balloons:[],lights:null,wheel:null,smoke:null,house:null,blobs:[],clouds:[],pond:null,puddles:[],drift:null,doors:{},friends:{},decorLanterns:[],decorFlowerbeds:[],freeGroup:null,freeLanterns:[],forageNodes:[],forageRoots:[],winGlows:[],_party:false,_ending:false,_rainy:false,hammyPos:null,
    ground:null,groundGreens:[],foliageRoots:[],seasonDressing:null,rainbow:null,ripples:[],campSteam:null,_rainbow:false,_rainbowK:0,_steamK:0,_rainK:0,_rippleK:0,_extrasBuilt:false};
  W.ground = buildGround(); scene.add(W.ground);

  // ---- houses (classic + strawberry, switchable) ----
  W.houseClassic=buildHouse();
  W.houseClassic.position.set(HOUSE.x,GROUND_Y,HOUSE.z); W.houseClassic.rotation.y=HOUSE.rot;
  scene.add(W.houseClassic);
  W.houseStrawberry=buildStrawberryHouse();
  W.houseStrawberry.position.set(HOUSE.x,GROUND_Y,HOUSE.z); W.houseStrawberry.rotation.y=HOUSE.rot; W.houseStrawberry.visible=false;
  scene.add(W.houseStrawberry);
  W.house=W.houseClassic; W.houses={classic:W.houseClassic,strawberry:W.houseStrawberry};
  W.winGlows=[W.houseClassic.userData.winGlow,W.houseStrawberry.userData.winGlow];
  // chimney world position per house (used by the smoke puffs)
  W.chimneyWorld = { classic: null, strawberry: null };
  for (const key of ['classic','strawberry']) {
    const h = W.houses[key], local = h.userData.chimneyLocal;
    if (local) { h.updateMatrixWorld(true); W.chimneyWorld[key] = local.clone().applyMatrix4(h.matrixWorld); }
  }

  // ---- trees around the meadow (bigger, Animal-Crossing-ish canopies) ----
  const treeScale = t => (t.scale || 1) * 1.16;
  for(const t of TREES){
    const tr=buildTree(t.variant); const s=treeScale(t);
    tr.position.set(t.x,GROUND_Y,t.z); tr.scale.setScalar(s); tr.rotation.y=t.id.length*1.3; scene.add(tr); W.foliageRoots.push(tr);
  }
  const EXTRA_TREES = [
    { x: -11.2, z:  6.2, scale: .62, variant: 'round' },
    { x:  -2.8, z: 11.4, scale: .62, variant: 'blossom' },
    { x:  -1.6, z: -11.4, scale: .82, variant: 'round' },
    { x:   4.4, z: -11.0, scale: .88, variant: 'blossom' },
    { x:  10.0, z:  6.6, scale: .72, variant: 'round' },
    { x:   5.8, z: 10.2, scale: .66, variant: 'blossom' },
    { x:  -5.0, z: -11.6, scale: .68, variant: 'round' },
  ];
  for (let i = 0; i < EXTRA_TREES.length; i++) {
    const t = EXTRA_TREES[i];
    const tr = buildTree(t.variant); const s = treeScale(t);
    tr.position.set(t.x, GROUND_Y, t.z); tr.scale.setScalar(s); tr.rotation.y = i * 1.7 + .4; scene.add(tr); W.foliageRoots.push(tr);
  }
  // lush shrubs and boulders that frame the meadow
  const BUSHES = [
    [-10.8, -4.8, 1.0, false], [-9.4, -7.8, .85, true],
    [-8.0, 9.8, .65, false], [-12.0, 3.2, .72, false],
    [-5.4, 11.6, .6, true], [-1.0, 12.7, .55, true], [3.2, 12.4, .55, false], [7.8, 11.0, .68, false],
    [9.6, 8.2, .62, true], [12.3, 4.2, .68, true], [12.0, -2.2, .72, false], [8.6, -8.6, .95, true],
    [2.6, -12.4, .88, false], [-3.2, -12.2, .9, true], [-11.8, -1.2, .82, true], [6.8, 9.8, .5, false],
  ];
  for (let i = 0; i < BUSHES.length; i++) {
    const [x, z, s, blossom] = BUSHES[i];
    const bush = buildBush(s, blossom); bush.position.set(x, groundHeightAtSafe(x, z), z); bush.rotation.y = i * 1.3; scene.add(bush); W.foliageRoots.push(bush);
  }
  const ROCKS = [
    [-9.8, 0.0, .8], [10.2, -1.4, .7], [6.6, 2.4, .6], [-7.2, 10.0, .7], [-1.6, -9.6, .75], [5.8, 5.4, .55], [1.0, 10.2, .55], [-2.0, -7.0, .6],
  ];
  for (let i = 0; i < ROCKS.length; i++) {
    const [x, z, s] = ROCKS[i];
    const rock = buildRock(s); rock.position.set(x, groundHeightAtSafe(x, z), z); rock.rotation.y = i * .9; scene.add(rock);
  }

  // ---- zones ----
  W.wheel=buildWheel();W.wheel.position.set(WHEEL.x,GROUND_Y,WHEEL.z);W.wheel.rotation.y=WHEEL.rot;W.wheel.scale.setScalar(1.38);scene.add(W.wheel);
  W.campfire=buildCampfire();W.campfire.position.set(CAMPFIRE.x,GROUND_Y,CAMPFIRE.z);scene.add(W.campfire);
  W.lights=buildStringLights();scene.add(W.lights);
  scene.add(buildFence());

  // soft contact shadows under the bigger props (lilac blobs, AC-style grounding)
  const blobY=(x,z)=>groundHeightAtSafe(x,z)+.008;
  const groundBlob=(x,z,w,d,op=.3,rot=0)=>{const b=makeBlobShadow(w,d,op);b.position.set(x,blobY(x,z),z);b.rotation.z=rot;scene.add(b);W.blobs.push(b);return b;};
  groundBlob(HOUSE.x,HOUSE.z,4.2,4.2,.34);
  for(const t of TREES) groundBlob(t.x,t.z,2.5*treeScale(t),2.5*treeScale(t),.24);
  for(const t of EXTRA_TREES) groundBlob(t.x,t.z,2.5*treeScale(t),2.5*treeScale(t),.22);
  groundBlob(WHEEL.x,WHEEL.z,2.1,1.5,.3,WHEEL.rot);
  groundBlob(CAMPFIRE.x,CAMPFIRE.z,4.8,4.8,.26);
  groundBlob(TABLE.x,TABLE.z,3.0,3.0,.28);
  groundBlob(GIFTS.x,GIFTS.z,1.7,1.5,.26);
  groundBlob(MAILBOX.x,MAILBOX.z,.95,.8,.3);
  groundBlob(GARDEN.x,GARDEN.z,3.7,2.8,.24);

  // garden (keeps its own 3×2 beds)
  W.garden=buildGarden(); W.garden.position.set(GARDEN.x,GROUND_Y,GARDEN.z); scene.add(W.garden);

  // pond + bridge on the right meadow + sky clouds + ground dressing + rain puddles
  W.pond=buildPond();W.pond.position.set(POND.x,GROUND_Y,POND.z);W.pond.scale.setScalar(1.45);scene.add(W.pond);
  W.clouds=buildClouds(scene);
  W.drift=new SeasonDrift(scene);
  W.puddles=buildPuddles(scene);

  // mailbox beside the cottage approach
  W.mailbox=buildMailbox();W.mailbox.position.set(MAILBOX.x,GROUND_Y,MAILBOX.z);W.mailbox.rotation.y=MAILBOX.rot;W.mailbox.scale.setScalar(1.15);scene.add(W.mailbox);

  // critters
  W.butterflies=buildButterflies(scene);
  W.fireflies=buildFireflies(scene);
  W._night=0;

  // flowers + tufts + mushrooms from the deterministic layout dressing
  const deco=generateDecor();
  const flCols=[PAL.pink,PAL.yellow,PAL.lav,PAL.mint,0xffc3d6];
  deco.flowers.forEach((f,i)=>{
    const fl=buildFlower(flCols[f.color%flCols.length]);
    fl.position.set(f.x,groundHeightAtSafe(f.x,f.z),f.z); fl.rotation.y=f.rot; fl.scale.setScalar(f.scale); fl.userData.sway=f.sway;
    scene.add(fl); W.flowers.push(fl); W.groundGreens.push(fl);
  });
  const tuftMat=M(0x86cc7d,{rough:1}), tuftMat2=M(0x9adc8c,{rough:1});
  for(const t of deco.tufts){
    for(let k=0;k<t.n;k++){
      const blade=new THREE.Mesh(new THREE.ConeGeometry(.035,.16+.03*k,5),t.tone%2?tuftMat:tuftMat2);
      blade.position.set(t.x+(k-(t.n-1)/2)*.06,groundHeightAtSafe(t.x,t.z)+.075,t.z+((k*3)%2)*.03); blade.rotation.z=((k%3)-1)*.22; scene.add(blade); W.groundGreens.push(blade);
    }
  }
  const capCols=[0xff9db8,0xf7a8a0,0xffb3c6];
  deco.mushrooms.forEach((m,i)=>{
    const mg=new THREE.Group();
    const stem=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.035,.05,.16,10),M(0xfff2e2,{rough:.9}))); stem.position.y=.08; mg.add(stem);
    const cap=shadow(new THREE.Mesh(new THREE.SphereGeometry(.115,14,10,0,Math.PI*2,0,Math.PI*.55),M(capCols[i%3],{rough:.7}))); cap.position.y=.15; cap.scale.y=.85; mg.add(cap);
    for(const [dx,dz] of [[.04,.06],[-.05,.03],[.01,-.06]]){const d=new THREE.Mesh(new THREE.SphereGeometry(.018,6,5),M(0xfffaf2,{rough:.8}));d.position.set(dx,.222,dz);mg.add(d);}
    mg.position.set(m.x,groundHeightAtSafe(m.x,m.z),m.z); mg.scale.setScalar(m.scale); scene.add(mg); W.groundGreens.push(mg);
  });

  // wild forageables (berry bushes, clover patches, mushroom clusters) — clickable on the island
  for(const sp of FORAGE_SPOTS){
    const node=buildForageNode(sp.item);
    const size=(sp.scale??1)*(sp.item==='clover'?1.45:sp.item==='mushroom'?1.25:1.08);
    node.position.set(sp.x,groundHeightAtSafe(sp.x,sp.z),sp.z); node.rotation.y=sp.rot||0; node.scale.setScalar(size);
    node.userData={...(node.userData||{}),forageId:sp.id,item:sp.item,baseScale:size,phase:(sp.x*1.7+sp.z*2.3)%6.283,hover:false};
    scene.add(node); W.forageNodes.push(node); W.forageRoots.push(node);
  }

  // lanterns (built-in) — tall enough to read next to the chibi characters
  for(const p of LANTERNS){
    const l=buildLantern(); l.position.set(p.x,GROUND_Y,p.z); l.rotation.y=p.x*.7+p.z*.3; l.scale.setScalar(1.5); scene.add(l); W.lanterns.push(l);
  }
  // extra lanterns / flowerbeds bought in the decor panel (revealed by syncWorld)
  DECOR_LANTERNS.forEach((p,i)=>{
    const l=buildLantern(); l.position.set(p.x,GROUND_Y,p.z); l.rotation.y=i*1.3; l.scale.setScalar(1.5); l.visible=false; scene.add(l); W.decorLanterns.push(l);
  });
  DECOR_FLOWERBEDS.forEach((p,i)=>{
    const fb=buildFlowerbed(); fb.position.set(p.x,GROUND_Y,p.z); fb.rotation.y=i*.8; fb.visible=false; scene.add(fb); W.decorFlowerbeds.push(fb);
  });

  // free-mode editable props (rebuilt by main.js from the save; kept in their own group for picking)
  W.freeGroup=new THREE.Group(); W.freeGroup.name='freeProps'; scene.add(W.freeGroup);
  W.freeLanterns=[];

  // meadow friends (hidden until met in the story)
  // Assign campfire stools in home-angle order so everyone walks to the closest side of the fire.
  const fireOrder=Object.keys(FRIEND_SPOTS).sort((a,b)=>
    Math.atan2(FRIEND_SPOTS[a].z-CAMPFIRE.z,FRIEND_SPOTS[a].x-CAMPFIRE.x)-
    Math.atan2(FRIEND_SPOTS[b].z-CAMPFIRE.z,FRIEND_SPOTS[b].x-CAMPFIRE.x));
  for(const [name,spot] of Object.entries(FRIEND_SPOTS)){
    const f=buildFriend(name);
    f.position.set(spot.x,spot.y,spot.z); f.rotation.y=spot.rot; f.visible=false;
    f.userData.baseY=spot.y; f.userData.name=name;
    const seat=CAMPFIRE_SEATS[Math.max(0,fireOrder.indexOf(name))%CAMPFIRE_SEATS.length];
    initFriendAI(scene,f,spot,name,seat);
    scene.add(f); W.friends[name]=f;
  }

  // gifts cluster near the table
  W.gifts=[];
  const gc=[[PAL.lav,PAL.pink],[PAL.mint,PAL.yellow],[PAL.yellow,PAL.pinkDeep],[PAL.pink,PAL.milk]];
  for(let i=0;i<4;i++){const g=buildGift(gc[i][0],gc[i][1]);
    g.position.set(GIFTS.x+(i%2)*.52-.25,GROUND_Y,GIFTS.z+Math.floor(i/2)*.5-.2);g.rotation.y=i*1.4;scene.add(g);W.gifts.push(g);}

  // table + cake (cake hidden until celebration)
  const table=buildTable();table.position.set(TABLE.x,GROUND_Y,TABLE.z);scene.add(table);
  W.table=table;
  W.cake=buildCake();W.cake.position.set(TABLE.x,CAKE_Y,TABLE.z);W.cake.scale.setScalar(.0001);W.cake.visible=false;scene.add(W.cake);

  // balloons cluster (appear during celebration)
  W.balloonCluster=new THREE.Group();
  for(let i=0;i<7;i++){const b=buildBalloon([PAL.pink,PAL.lav,PAL.mint,PAL.yellow,0xffd9c0][i%5]);
    const bx=TABLE.x+(Math.random()-.5)*2.6, bz=TABLE.z+(Math.random()-.5)*1.9+.4;
    b.position.set(bx,GROUND_Y+.1,bz);b.scale.setScalar(.0001);
    b.userData.baseY=GROUND_Y+.1;
    W.balloonCluster.add(b);W.balloons.push(b);}
  scene.add(W.balloonCluster);

  // smoke puffs for the chimney of the active house
  const ch0 = W.chimneyWorld.classic || new THREE.Vector3(HOUSE.x, GROUND_Y + 3, HOUSE.z);
  const smokeTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
    const g=x.createRadialGradient(32,32,4,32,32,30);g.addColorStop(0,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
  W.smoke=[];for(let i=0;i<8;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:0}));
    s.position.set(ch0.x,ch0.y,ch0.z);s.userData={t:i/8};W.smoke.push(s);scene.add(s);}

  return W;
}

export function updateWorld(W,time,dt){
  const nf=W._night||0;
  for(const f of W.flowers)f.rotation.z=Math.sin(time*1.6+f.userData.sway)*.09;
  if(W.forageNodes)for(const n of W.forageNodes){
    if(!n.visible)continue;
    const u=n.userData, k=u.baseScale*(1+Math.sin(time*1.9+u.phase)*.025+(u.hover?.09:0));
    n.scale.setScalar(k); n.rotation.z=Math.sin(time*1.5+u.phase)*.035;
  }
  for(const l of [...W.lanterns, ...(W.decorLanterns||[]), ...(W.freeLanterns||[])]){
    if(!l.visible)continue;
    const k=.75+Math.sin(time*3+l.userData.ph)*.25;
    l.userData.light.intensity=(.72+nf*.95)*k;
    if(l.userData.halo)l.userData.halo.material.opacity=(.10+nf*.52)*k;}
  if(W.friends)for(const f of Object.values(W.friends)){
    if(!f.visible){ if(f.userData.emote&&f.userData.emote.visible){f.userData.emote.visible=false;f.userData.emote.material.opacity=0;} if(f.userData.ai){f.userData.ai.mode='idle';f.userData.ai.timer=.5;f.userData.ai.x=f.userData.ai.homeX;f.userData.ai.z=f.userData.ai.homeZ;} continue; }
    friendTick(W,f,f.userData,time,dt);
  }
  if(W.lights){
    for(const b of W.lights.userData.bulbs)b.m.color.offsetHSL(0,0,Math.sin(time*4+b.ph)*.02);
    for(const h of (W.lights.userData.glows||[]))h.material.opacity=(.07+nf*.36)*(.82+.18*Math.sin(time*3.2+(h.position.x+1)*2));
  }
  if(W.house&&W.house.userData.winGlow)W.house.userData.winGlow.material.opacity=.05+nf*.5;
  if(W.house&&W.house.userData.extraGlows)for(const gl of W.house.userData.extraGlows)gl.material.opacity=.22+nf*.45;
  if(W.cake&&W.cake.userData.candles){
    const cs=W.cake.userData.candles;
    for(let i=0;i<cs.length;i++){const c=cs[i],h=c.userData.halo;
      if(h){h.material.opacity=c.userData.glow.intensity*(.75+.2*Math.sin(time*12+i*1.7));h.scale.setScalar(.62+.05*Math.sin(time*9+i));}}
  }
  if(W.wheel)W.wheel.userData.wheel.rotation.z-=dt*.6;
  // campfire: flickering flames, warm light, rising sparks
  if(W.campfire){
    const u=W.campfire.userData, t=time;
    const fl=.86+.12*Math.sin(t*13.2)+.06*Math.sin(t*23.4);
    for(let i=0;i<u.flames.length;i++){
      const f=u.flames[i], wob=Math.sin(t*(10+i*1.7)+i*1.9);
      f.scale.set(1+wob*.08, fl*(1+.1*Math.sin(t*8.3+i*2.1)), 1+wob*.06);
      if(i>=3) f.position.x=(i===3?.15:-.14)+wob*.02;
    }
    u.light.intensity=(.65+nf*1.35)*fl;
    if(u.halo){ u.halo.material.opacity=(.16+nf*.42)*fl; u.halo.scale.setScalar(1.35*(.94+.1*fl)); }
    if(u.groundGlow) u.groundGlow.material.opacity=.07+nf*.2;
    for(const sp of u.sparks){
      const k=(t*sp.userData.sp+sp.userData.ph)%1, ph=sp.userData.ph;
      sp.position.set(Math.sin(k*7+ph*6)*.16*k, .32+k*1.1, Math.cos(k*5+ph*4)*.14*k);
      sp.scale.setScalar(.1+k*.14);
      sp.material.opacity=(1-k)*(k<.15?k/.15:1)*(.2+.55*nf);
    }
  }
  for(const b of W.balloons){b.position.y=b.userData.baseY+Math.sin(time*1.2+b.userData.ph)*.08;b.rotation.z=Math.sin(time*.9+b.userData.ph)*.05;}
  // pond ripples + drifting clouds
  if(W.pond&&W.pond.userData.waterMat)W.pond.userData.waterMat.uniforms.uTime.value=time;
  if(W.clouds)for(const c of W.clouds){const u=c.userData;c.position.x=u.x0+Math.sin(time*u.sp+u.x0)*3.2;}
  // slowly falling seasonal petals / fluff / leaves
  if(W.drift)W.drift.update(dt,time);
  // seasonal dressing (spring flowers, summer sunflowers, autumn leaves/pumpkins, winter snow/snowmen)
  if(W.seasonDressing)W.seasonDressing.update(time,dt);
  // pastel rainbow fades in on a clear day right after rain
  if(W.rainbow){
    const target=(W._rainbow&&nf<.35)?1:0;
    W._rainbowK+=(target-W._rainbowK)*Math.min(1,dt*1.25);
    W.rainbow.visible=W._rainbowK>.015;
    if(W.rainbow.visible)for(let i=0;i<(W.rainbow.userData.mats||[]).length;i++){
      const m=W.rainbow.userData.mats[i];
      m.opacity=W._rainbowK*(.34+.06*Math.sin(time*1.4+i*.7));
    }
  }
  // rain puddles + expanding ripple rings
  if(W.puddles)for(const p of W.puddles){const target=(W._rainy?1:0)*.64;p.material.opacity+=(target-p.material.opacity)*Math.min(1,dt*1.8);p.visible=p.material.opacity>.01;}
  if(W.ripples&&W.ripples.length){
    W._rippleK=(W._rippleK||0)+((W._rainy?1:0)-W._rippleK)*Math.min(1,dt*2);
    for(const m of W.ripples){
      if(W._rippleK<.02){m.visible=false;continue;}
      const u=m.userData,k=(time*u.sp+u.ph)%1;m.visible=true;
      m.position.set(u.cx+Math.sin(k*6.283+u.ph)*u.sx*.42,.518,u.cz+Math.cos(k*6.283+u.ph)*u.sz*.36);
      const sc=.32+k*1.3;m.scale.set(sc*u.sx,sc*u.sz,1);
      m.material.opacity=(1-k)*.72*W._rippleK;
    }
  }
  // cosy campfire steam in the rain
  if(W.campSteam&&W.campSteam.length){
    W._steamK=(W._steamK||0)+((W._rainy?1:0)-W._steamK)*Math.min(1,dt*1.6);
    const show=W._steamK>.02;
    for(let i=0;i<W.campSteam.length;i++){
      const s=W.campSteam[i],u=s.userData;
      if(!show){s.visible=false;continue;}
      const k=(time*u.sp+u.ph)%1;s.visible=true;
      s.position.set(CAMPFIRE.x+u.ox*(1+k*.9)+Math.sin(time*1.3+u.wob)*.07*k,CAMPFIRE.y+.58+k*1.75,CAMPFIRE.z+u.oz*(1+k*.9)+Math.cos(time*1.1+u.wob)*.07*k);
      const sc=.2+k*.86;s.scale.set(sc,sc*.92,1);
      s.material.opacity=Math.min(1,k*3)*(1-k)*.55*W._steamK*(.72+.28*Math.sin(time*3+i*1.3));
    }
  }
  // chimney smoke loop (follows the chimney of the active house; strawberry house has none)
  {
    const key = W.house === W.houseStrawberry ? 'strawberry' : 'classic';
    const ch = W.chimneyWorld ? W.chimneyWorld[key] : null;
    for(const s of W.smoke){const u=s.userData; if(!ch){s.material.opacity=0;continue;} u.t+=dt*.22;if(u.t>1)u.t-=1;
      const k=u.t;s.position.y=ch.y+k*1.45+Math.sin(k*8)*.06;s.position.x=ch.x+Math.sin(k*5)*.2+Math.sin(k*2.3)*.1;s.position.z=ch.z+Math.cos(k*4)*.14;
      s.scale.setScalar(.26+k*.72);s.material.opacity=Math.max(0,(1-k)*.5)*k*4*(k<.25?k*4:1);}
  }
  // garden plants sway
  if(W.garden){for(const p of W.garden.userData.plots){const plant=p.plant.children[0];
    if(plant){plant.rotation.z=Math.sin(time*1.8+(plant.userData.sway||0))*.06;}}}
  // mailbox: flag + bobbing letter hint
  if(W.mailbox){const u=W.mailbox.userData;
    const target=u.hasLetter?0:-1.35;u.flagPivot.rotation.z+=(target-u.flagPivot.rotation.z)*Math.min(1,dt*6);
    const show=u.hasLetter?1:0;u.hint.material.opacity+=(show-u.hint.material.opacity)*Math.min(1,dt*5);
    u.hint.position.y=1.3+Math.sin(time*2.4)*.06;u.hint.scale.setScalar(u.hasLetter?.36+.035*Math.sin(time*5):.01);}
  // butterflies flutter by day
  if(W.butterflies){const vis=(W._night<.5&&!W._rainy)?1:0;
    for(const b of W.butterflies){const d=b.userData,t=time*d.speed+d.ph;
      b.position.set(d.cx+Math.cos(t)*d.rx+Math.sin(t*2.3)*.3,d.y+Math.sin(t*3.1)*.28+Math.sin(time*9+d.ph)*.03,d.cz+Math.sin(t*1.3)*d.rz);
      b.material.opacity+=(vis*(.95)-b.material.opacity)*.06;
      b.material.rotation=Math.sin(time*16+d.ph)*.25;}}
  // fireflies at night
  if(W.fireflies){W.fireflies.material.opacity+=(W._night*.95-W.fireflies.material.opacity)*.05;
    if(W.fireflies.material.opacity>.02){const pos=W.fireflies.geometry.attributes.position,seeds=W.fireflies.userData.seeds;
      for(let i=0;i<seeds.length;i++){const s=seeds[i];
        pos.setXYZ(i,s.x+Math.sin(time*s.sp+s.ph)*.7,s.y+Math.sin(time*s.sp*1.7+s.ph*2)*.35,s.z+Math.cos(time*s.sp*.8+s.ph)*.7);}
      pos.needsUpdate=true;}}
}
