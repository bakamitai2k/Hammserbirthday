// ============ Cozy diorama world (three.js) ============
// Miniature island: house, bed, wheel, table+cake, plants, lanterns, rug, gifts, balloons.

import * as THREE from 'three';
import {
  ISLAND_R, GROUND_Y, RUG_Y, RUG, HOUSE, TABLE, CAKE_Y, WHEEL, BED, MAILBOX, GIFTS, GARDEN, POND,
  TREES, LANTERNS, DECOR_LANTERNS, DECOR_FLOWERBEDS, FRIEND_SPOTS, PATH_CURVES, WALK_R,
  hitsSolid, pathStones, generateDecor,
} from './layout.js';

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
const PATH_EXTENDS = { house: [-3.4, -2.62], garden: [-2.7, 2.36], table: [1.25, -2.2], wheel: [4.72, 1.92], bed: [-5.0, 1.95] };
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
  const grassTop = groundDisc(1.0, GROUND_Y + 0.004, new THREE.MeshStandardMaterial({ map: grassTexture(), color: 0xffffff, roughness: 1, envMapIntensity: .3 }));
  g.add(grassTop);
  // rounded grass lip
  g.add(blobBand(GROUND_Y + 0.004, GROUND_Y - 0.40, 1.0, M(0x5eb552, { rough: 1 }), { bulge: 1.012, rows: 4 }));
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
  const cap = shadow(new THREE.Mesh(new THREE.BoxGeometry(.46, .09, .46), M(0xcbb49d, { rough: .9 }))); cap.position.set(.56, 2.64, -.36); g.add(cap);
  const flue = new THREE.Mesh(new THREE.BoxGeometry(.2, .05, .2), M(0x5b4236, { rough: 1 })); flue.position.set(.56, 2.69, -.36); g.add(flue);
  g.userData.chimneyLocal = new THREE.Vector3(.56, 2.72, -.36);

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
    for(let i=0;i<4;i++){
      const cone=shadow(new THREE.Mesh(new THREE.ConeGeometry(.78-i*.16,1.02,14),M(cols[i],{rough:1})));
      cone.position.y=1.0+i*.52; g.add(cone);
    }
    return g;
  }
  const blossom=variant==='blossom';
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
  }
  // sunlit highlights on the upper-left of the canopy
  for(const [x,y,z,r] of [[-.22,2.12,.06,.24],[.18,1.72,.5,.2],[-.32,1.66,.34,.18]]){
    const hi=new THREE.Mesh(new THREE.SphereGeometry(r,12,10),M(blossom?0xffe3ee:0xa9e98c,{rough:.9}));
    hi.position.set(x,y,z); g.add(hi);
  }
  // blossom petals / little fruit dots
  const dotCols=blossom?[0xffe6f0,0xffffff,0xffd1e2]:[0xfff0c2,0xffc3d6,0xffe3a0];
  for(let i=0;i<10;i++){
    const a=i/10*6.28+((i*3)%5)*.3, el=((i*7)%10)/10*1.4-.2;
    const d=new THREE.Mesh(new THREE.SphereGeometry(.055+((i*5)%3)*.018,8,6),M(dotCols[i%3],{rough:.8,env:.8}));
    d.position.set(Math.cos(a)*Math.cos(el)*.68, 1.48+Math.sin(el)*.62, Math.sin(a)*Math.cos(el)*.62);
    g.add(d);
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

// ---------- lush shrubs & boulders (island dressing) ----------
function buildBush(scale = 1, blossom = false) {
  const g = new THREE.Group();
  const cols = blossom ? [0xffc2d8, 0xffd5e4, 0xf7adc8] : [0x66c255, 0x7bd266, 0x55b349];
  const blobs = [[0, .3, 0, .38], [.3, .24, .1, .26], [-.28, .25, -.08, .27], [.05, .5, .04, .28], [-.12, .36, .24, .22]];
  blobs.forEach(([x, y, z, r], i) => {
    const b = shadow(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 11), M(cols[i % 3], { rough: 1 })));
    b.scale.y = .82; b.position.set(x, y, z); g.add(b);
  });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + .4;
    const f = buildFlower(blossom ? [0xffffff, 0xffe3ee, 0xfff0c2][i % 3] : [PAL.pink, PAL.yellow, 0xffffff][i % 3]);
    f.position.set(Math.cos(a) * .34, .42 + (i % 2) * .1, Math.sin(a) * .3); f.scale.setScalar(.9); g.add(f);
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

// ---------- meadow friends (pastel, Pooh-inspired original characters) ----------
function buildFriend(key){
  const g=new THREE.Group();
  const blob=(x,y,z,sx,sy,sz,color,rough=.92)=>{
    const m=shadow(new THREE.Mesh(new THREE.SphereGeometry(1,20,16),M(color,{rough})));
    m.scale.set(sx,sy,sz); m.position.set(x,y,z); g.add(m); return m;
  };
  const eyes=(y,z,gap=.17,r=.035)=>{
    for(const s of[-1,1]){
      const e=new THREE.Mesh(new THREE.SphereGeometry(r,10,8),new THREE.MeshBasicMaterial({color:0x3a2c2a}));
      e.position.set(s*gap,y,z); g.add(e);
      const h=new THREE.Mesh(new THREE.SphereGeometry(r*.32,8,6),new THREE.MeshBasicMaterial({color:0xffffff}));
      h.position.set(s*gap-r*.3,y+r*.35,z+r*.72); g.add(h);
    }
  };
  const cheek=(x,y,z,color=0xffb3c6)=>{
    for(const s of[-1,1]){
      const c=new THREE.Mesh(new THREE.SphereGeometry(.1,10,8),M(color,{rough:1,transparent:true,opacity:.72}));
      c.scale.set(1.1,.7,.4); c.position.set(s*x,y,z); g.add(c);
    }
  };
  if(key==='hryunik'){ // piglet — soft pink, round, little ears + snout
    blob(0,.56,0,.42,.44,.42,0xffc2d3); // body
    blob(0,.48,.3,.26,.3,.22,0xffe2ea); // belly
    const head=blob(0,1.05,.1,.38,.36,.36,0xffcbd9);
    for(const s of[-1,1]){
      const ear=new THREE.Mesh(new THREE.ConeGeometry(.12,.22,10),M(0xffa9c0,{rough:.9}));
      ear.position.set(s*.25,1.35,.06); ear.rotation.z=s*.35; ear.castShadow=true; g.add(ear);
    }
    const snout=blob(0,1.0,.43,.15,.11,.1,0xff9fb8);
    for(const s of[-1,1]){const n=new THREE.Mesh(new THREE.SphereGeometry(.022,8,6),M(0xe27a97));n.position.set(s*.05,1.0,.52);g.add(n);}
    eyes(1.13,.43,.15,.036);
    cheek(.25,.98,.38);
    // tiny arms + hooves
    for(const s of[-1,1]){const a=blob(s*.39,.62,.12,.1,.2,.1,0xffc2d3);a.rotation.z=s*.3;
      const foot=blob(s*.2,.07,.08,.13,.08,.16,0xf09bb4);}
    // curly tail
    const tail=new THREE.Mesh(new THREE.TorusGeometry(.07,.025,6,12,Math.PI*1.4),M(0xffa9c0,{rough:.9}));
    tail.position.set(0,.6,-.42); tail.rotation.y=Math.PI/2; g.add(tail);
    // little green scarf
    const scarf=new THREE.Mesh(new THREE.TorusGeometry(.2,.05,8,18),M(0xa8e2cf,{rough:.9})); scarf.rotation.x=Math.PI/2; scarf.position.set(0,.82,.06); g.add(scarf);
  } else if(key==='misha'){ // honey bear
    blob(0,.66,0,.5,.52,.46,0xe8b878);
    blob(0,.56,.32,.32,.36,.24,0xffe6bd);
    blob(0,1.28,.08,.42,.4,.39,0xeec287);
    for(const s of[-1,1]){
      const ear=blob(s*.3,1.6,.02,.14,.14,.1,0xe2ab6a);
      const inn=blob(s*.3,1.6,.1,.075,.075,.05,0xffd9b0);
    }
    blob(0,1.2,.42,.15,.12,.11,0xffe6bd);
    const nose=blob(0,1.24,.52,.055,.045,.04,0x5a4034); eyes(1.34,.45,.17,.038);
    cheek(.27,1.18,.36,0xffc4a8);
    for(const s of[-1,1]){blob(s*.48,.72,.12,.12,.24,.12,0xe8b878); blob(s*.24,.08,.08,.16,.09,.2,0xd9a261);}
    // honey pot in one paw
    const pot=new THREE.Mesh(new THREE.CylinderGeometry(.1,.13,.18,12),M(0xffd27a,{rough:.5})); pot.position.set(.55,.42,.22); g.add(pot);
    const potRim=new THREE.Mesh(new THREE.TorusGeometry(.1,.025,6,14),M(0xfff1d6,{rough:.8})); potRim.rotation.x=Math.PI/2; potRim.position.set(.55,.52,.22); g.add(potRim);
    // red-ish tunic
    const tee=new THREE.Mesh(new THREE.CylinderGeometry(.48,.52,.34,18),M(0xff9f8a,{rough:.9})); tee.position.y=.82; g.add(tee);
  } else if(key==='tisha'){ // donkey
    blob(0,.62,0,.4,.42,.44,0xbfc3dc);
    blob(0,1.08,.08,.34,.34,.34,0xc9cce4);
    for(const s of[-1,1]){
      const ear=blob(s*.18,1.5,.02,.09,.26,.07,0xb4b8d2); ear.rotation.z=s*.22;
      const inn=blob(s*.18,1.48,.085,.045,.16,.03,0xe9b8cb); inn.rotation.z=s*.22;
    }
    blob(0,1.02,.38,.17,.14,.12,0xe4d6e6);
    for(const s of[-1,1]){const n=new THREE.Mesh(new THREE.SphereGeometry(.022,8,6),M(0x5a5068));n.position.set(s*.055,1.05,.49);g.add(n);}
    eyes(1.18,.4,.16,.036);
    // floppy mane
    for(let i=0;i<4;i++){const m=blob(0,1.3-i*.12,-.12-i*.02,.07,.12,.1,0x8f93b8);}
    for(const s of[-1,1]){blob(s*.38,.6,.12,.09,.2,.09,0xbfc3dc); blob(s*.2,.07,.06,.12,.08,.15,0x8f93b8);}
    // tail with tuft
    const tl=new THREE.Mesh(new THREE.CylinderGeometry(.025,.03,.45,6),M(0xbfc3dc)); tl.position.set(0,.62,-.46); tl.rotation.x=.5; g.add(tl);
    blob(0,.4,-.58,.09,.12,.09,0x8f93b8);
    // little bow / daisy
    const star=makeGlow(0xfff0b0,.5,.5); star.position.set(0,1.36,.06); g.add(star);
  } else if(key==='pryg'){ // rabbit
    blob(0,.58,0,.4,.42,.4,0xfff2e4);
    blob(0,1.1,.08,.34,.33,.33,0xfff6ec);
    for(const s of[-1,1]){
      const ear=blob(s*.15,1.68,-.02,.09,.36,.08,0xfff2e4); ear.rotation.z=s*.16;
      const inn=blob(s*.15,1.68,.055,.045,.27,.03,0xffb8cc); inn.rotation.z=s*.16;
    }
    eyes(1.16,.4,.15,.038);
    const nose=blob(0,1.06,.42,.045,.035,.035,0xff9bb6);
    cheek(.23,1.02,.36);
    for(const s of[-1,1]){blob(s*.36,.58,.14,.09,.2,.09,0xfff2e4); blob(s*.24,.1,.14,.16,.1,.24,0xead6c2);}
    blob(0,.52,-.42,.15,.15,.15,0xffffff);
    // little carrot badge
    const c=new THREE.Mesh(new THREE.ConeGeometry(.045,.15,8),M(0xff9a3c)); c.position.set(.36,.75,.24); c.rotation.z=-.5; g.add(c);
  } else if(key==='romashka'){ // owl
    blob(0,.68,0,.4,.48,.36,0xe6cfa8);
    blob(0,.64,.28,.27,.34,.16,0xfff1d8);
    blob(0,1.22,.06,.36,.32,.32,0xe6cfa8);
    for(const s of[-1,1]){
      const tuft=blob(s*.26,1.5,.02,.08,.18,.08,0xd6b98c); tuft.rotation.z=s*.35;
      const disc=blob(s*.17,1.24,.3,.16,.16,.06,0xfff6e6);
      const eye=new THREE.Mesh(new THREE.SphereGeometry(.085,12,10),new THREE.MeshBasicMaterial({color:0x4a3630})); eye.position.set(s*.17,1.24,.36); g.add(eye);
      const hi=new THREE.Mesh(new THREE.SphereGeometry(.03,8,6),new THREE.MeshBasicMaterial({color:0xffffff})); hi.position.set(s*.17-.03,1.27,.42); g.add(hi);
    }
    const beak=new THREE.Mesh(new THREE.ConeGeometry(.07,.14,8),M(0xffb84d)); beak.rotation.x=Math.PI/2; beak.position.set(0,1.12,.44); g.add(beak);
    // wings
    for(const s of[-1,1]){const w=blob(s*.42,.7,.02,.1,.26,.16,0xd6b98c); w.rotation.z=s*.2;}
    // little spectacles
    for(const s of[-1,1]){const r=new THREE.Mesh(new THREE.TorusGeometry(.1,.014,6,16),M(0xb08a62)); r.position.set(s*.17,1.24,.4); g.add(r);}
    for(const s of[-1,1])blob(s*.14,.08,.08,.1,.06,.14,0xffc84d);
    // book
    const bk=new THREE.Mesh(new THREE.BoxGeometry(.24,.03,.32),M(0x9bb8e8)); bk.position.set(.42,.56,.24); bk.rotation.y=.4; g.add(bk);
  } else if(key==='ulya'){ // squirrel
    blob(0,.58,0,.34,.38,.34,0xf2ab72);
    blob(0,.54,.24,.22,.28,.16,0xffe6c8);
    blob(0,1.02,.08,.32,.3,.3,0xf2ab72);
    for(const s of[-1,1]){
      const ear=blob(s*.22,1.28,.02,.08,.16,.07,0xe8995e); ear.rotation.z=s*.25;
      const inn=blob(s*.22,1.28,.08,.04,.09,.03,0xffd0b0);
    }
    eyes(1.08,.38,.14,.038);
    const nose=blob(0,.98,.4,.04,.03,.03,0xb86a4c);
    cheek(.22,.94,.34,0xffb8a8);
    blob(0,.06,.1,.13,.07,.18,0xe8995e);
    for(const s of[-1,1])blob(s*.16,.07,.12,.11,.07,.17,0xe8995e);
    // big fluffy tail curling up behind
    const tail1=blob(.05,.7,-.42,.26,.36,.22,0xe8995e); tail1.rotation.x=-.35;
    blob(.02,1.18,-.5,.2,.22,.18,0xf6b888);
    // paintbrush
    const br=new THREE.Mesh(new THREE.CylinderGeometry(.022,.028,.5,6),M(0xc9a27a)); br.position.set(.4,.52,.28); br.rotation.z=-.5; g.add(br);
    const tip=blob(.54,.72,.32,.07,.09,.05,0xff9db8); tip.rotation.z=-.5;
    // paint palette
    const pal=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.025,14,1,false,0,Math.PI*1.7),M(0xfff2de)); pal.position.set(-.36,.52,.24); pal.rotation.x=Math.PI/2; pal.rotation.z=.5; g.add(pal);
    [[PAL.pink,-.4,.56], [PAL.yellow,-.33,.58], [0xa8e2cf,-.37,.49]].forEach(([c,x,y])=>{const d=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),M(c,{rough:.6})); d.position.set(x,y,.28); g.add(d);});
  }
  g.traverse(o=>{ if(o.isMesh && !o.material?.isMeshBasicMaterial){ o.castShadow=true; o.receiveShadow=true; } });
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
function initFriendAI(scene, f, spot, name) {
  const u = f.userData;
  u.ph = name.length * 1.7;
  u.ai = {
    homeX: spot.x, homeZ: spot.z, x: spot.x, z: spot.z,
    heading: spot.rot, targetHeading: spot.rot,
    mode: 'idle', timer: .6 + Math.random() * 2.2,
    tx: spot.x, tz: spot.z, walkPhase: Math.random() * 6.28,
    speed: .42 + Math.random() * .26, actionT: 0, actionDur: 1,
  };
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoteTex('♥'), transparent: true, depthWrite: false, opacity: 0, fog: false }));
  sp.scale.setScalar(.001); sp.visible = false; sp.renderOrder = 3; scene.add(sp);
  u.emote = sp; u.emoteT = 0;
  u.react = () => { u.ai.mode = 'dance'; u.ai.actionT = u.ai.actionDur = 1.7; showFriendEmote(f, pickOne(['♥', '♪', '✨'])); };
}
function friendTick(W, f, u, time, dt) {
  const ai = u.ai;
  ai.timer -= dt;
  // face the hamster when partying, otherwise follow the walk direction
  if (W._party) {
    if (ai.mode !== 'dance') { ai.mode = 'dance'; ai.actionT = ai.actionDur = 1.6; }
    ai.targetHeading = Math.atan2((W.hammyPos?.x || 0) - ai.x, (W.hammyPos?.z || 0) - ai.z);
  }
  if (ai.mode === 'idle') {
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
  if (ai.mode === 'walk') { bob = Math.abs(Math.sin(ai.walkPhase)) * .085; rotZ = Math.sin(ai.walkPhase) * .055; }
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
  // floating emote bubble
  if (u.emote) {
    if (u.emoteT > 0) {
      u.emoteT -= dt;
      const k = 1 - Math.max(0, u.emoteT) / 1.7;
      u.emote.visible = true;
      u.emote.position.set(ai.x, f.position.y + 1.5 + k * .5, ai.z);
      u.emote.scale.setScalar(.34 + Math.sin(Math.min(1, k * 2.5) * Math.PI * .5) * .07);
      u.emote.material.opacity = Math.min(1, Math.max(0, u.emoteT) * 2.2);
    } else if (u.emote.visible) { u.emote.visible = false; u.emote.material.opacity = 0; }
  }
}

function buildWheel(){
  const g=new THREE.Group();
  // stand
  const legMat=M(PAL.woodDark,{rough:.85});
  for(const s of[-1,1]){
    const leg=shadow(new THREE.Mesh(new THREE.CapsuleGeometry(.06,1.05,6,10),legMat));
    leg.position.set(s*.5,.66,0); leg.rotation.z=s*.32; g.add(leg);
  }
  // wheel: torus + spokes + rungs
  const wheel=new THREE.Group();
  const rim=shadow(new THREE.Mesh(new THREE.TorusGeometry(.62,.07,12,40),M(PAL.pink,{rough:.7})));
  wheel.add(rim);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.34,14),M(PAL.wood,{rough:.8}));
  hub.rotation.x=Math.PI/2; wheel.add(hub);
  for(let i=0;i<8;i++){
    const sp=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.6,6),M(PAL.milk,{rough:.8}));
    sp.rotation.z=i/8*Math.PI*2; wheel.add(sp);
  }
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2;
    const rung=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.3,8),M(PAL.wood,{rough:.9}));
    rung.rotation.x=Math.PI/2; rung.position.set(Math.cos(a)*.56,Math.sin(a)*.56,0); wheel.add(rung);
  }
  wheel.position.y=1.05; g.add(wheel);
  g.userData.wheel=wheel;
  return g;
}

function buildBed(){
  // base at local y = 0; mattress top = local y .5
  const g=new THREE.Group();
  const bbase=shadow(new THREE.Mesh(new THREE.BoxGeometry(1.06,.16,1.56),M(0xb79adf,{rough:.95})));
  bbase.position.y=.08; g.add(bbase);
  const frame=shadow(new THREE.Mesh(new THREE.BoxGeometry(1.0,.3,1.5),M(PAL.lav,{rough:.9})));
  frame.position.y=.22; g.add(frame);
  const mattress=shadow(new THREE.Mesh(new THREE.BoxGeometry(.88,.16,1.38),M(PAL.milk,{rough:1})));
  mattress.position.y=.42; g.add(mattress);
  const blanket=new THREE.Mesh(new THREE.BoxGeometry(.9,.14,.9),M(PAL.pink,{rough:1}));
  blanket.position.set(0,.48,-.2); g.add(blanket);
  const pillow=shadow(new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),M(PAL.yellow,{rough:1})));
  pillow.scale.set(1.5,.5,1); pillow.position.set(0,.54,.45); g.add(pillow);
  const hb=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.9,14,1,false,0,Math.PI),M(PAL.lav,{rough:.9}));
  hb.rotation.set(0,Math.PI/2,0); hb.position.set(0,.55,.78); g.add(hb);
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
  const pole=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,1.15,8),M(PAL.woodDark,{rough:.9})));
  pole.position.y=.57; g.add(pole);
  const arm=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.4,6),M(PAL.woodDark,{rough:.9}));
  arm.rotation.z=Math.PI/2; arm.position.set(.18,1.12,0); g.add(arm);
  const lampG=new THREE.Group();
  const shade=new THREE.Mesh(new THREE.ConeGeometry(.14,.14,12),M(PAL.pinkDeep,{rough:.8}));shade.position.y=.1;lampG.add(shade);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.09,12,10),new THREE.MeshBasicMaterial({color:0xffe9a8}));
  lampG.add(bulb);
  const halo=makeGlow(0xffd88a,1.0,.14); lampG.add(halo);
  const light=new THREE.PointLight(0xffd98a,.7,2.6);light.position.y=0;lampG.add(light);
  lampG.position.set(.36,.98,0); g.add(lampG);
  g.userData={lamp:lampG,light,halo,ph:Math.random()*6.28};
  return g;
}

function buildStringLights(){
  const g=new THREE.Group();
  // soft garlands over the party table
  const anchors=[[TABLE.x-1.75,2.15,TABLE.z+.55],[TABLE.x,1.75,TABLE.z-.85],[TABLE.x+1.75,2.15,TABLE.z+.55]];
  // wooden posts holding the garland above the birthday table
  for(const[x,z]of[[TABLE.x-1.75,TABLE.z+.55],[TABLE.x+1.75,TABLE.z+.55]]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,2.35,8),M(0xb97f4a,{rough:.9}));
    pole.position.set(x,GROUND_Y+1.17,z);pole.castShadow=true;g.add(pole);}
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
  const R=ISLAND_R-.35, a0=Math.PI*.56, a1=Math.PI*1.63, n=34;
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
    const geo=new THREE.TorusGeometry(R-.055,.032,6,96,a1-a0);
    geo.rotateX(Math.PI/2); geo.rotateY(-a0);
    const rail=shadow(new THREE.Mesh(geo,railMat)); rail.position.y=GROUND_Y+(yy-.515); g.add(rail);
  }
  return g;
}

// ---------- particles: dust motes + sparkles (shared shader) ----------
export function buildParticles(count=140){
  const geo=new THREE.BufferGeometry();
  const pos=new Float32Array(count*3),seed=new Float32Array(count);
  for(let i=0;i<count;i++){const a=Math.random()*6.28,r=Math.sqrt(Math.random())*5.6;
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
  pop(type,pos,count=6){for(let i=0;i<count;i++){
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:this.texs[type],transparent:true,depthWrite:false}));
    s.position.copy(pos).add(new THREE.Vector3((Math.random()-.5)*.8,(Math.random())*.4,(Math.random()-.5)*.8));
    s.userData={vy:.9+Math.random()*.8,vx:(Math.random()-.5)*.6,life:1.6+Math.random(),s0:.4+Math.random()*.35};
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
  const post = shadow(new THREE.Mesh(new THREE.CylinderGeometry(.05, .065, .78, 10), M(PAL.woodDark, { rough: .9 })));
  post.position.y = .39; g.add(post);
  const boxG = new THREE.Group(); boxG.position.y = .88; g.add(boxG);
  const body = shadow(new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .46, 16, 1, false, 0, Math.PI), M(0xff7ba1, { rough: .6 })));
  body.rotation.z = Math.PI / 2; body.rotation.y = Math.PI / 2; body.position.y = .1; boxG.add(body);
  const sideL = new THREE.Mesh(new THREE.CircleGeometry(.17, 16, 0, Math.PI), M(0xff9db8, { rough: .7 }));
  sideL.rotation.y = -Math.PI / 2; sideL.position.set(-.23, .1, 0); sideL.rotation.z = -Math.PI / 2; boxG.add(sideL);
  const base = new THREE.Mesh(new THREE.BoxGeometry(.46, .05, .34), M(PAL.milk, { rough: .8 }));
  base.position.y = .0; boxG.add(base);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(.3, .025, .03), M(0x7a4758, { rough: .8 }));
  slot.position.set(0, .1, .17); boxG.add(slot);
  // flag
  const flagPivot = new THREE.Group(); flagPivot.position.set(.24, .12, .02);
  const fp = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .3, 6), M(0xffe9a8, { rough: .5 }));
  fp.position.y = .1; flagPivot.add(fp);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(.13, .09, .022), M(0xffd166, { rough: .5 }));
  fl.position.set(.065, .2, 0); flagPivot.add(fl);
  boxG.add(flagPivot);
  // floating letter hint
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
    x.font = '68px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('💌', 48, 52);
    return new THREE.CanvasTexture(c);
  })();
  const hint = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
  hint.position.set(0, 1.3, 0); hint.scale.setScalar(.36); g.add(hint);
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
    { emoji: '🦋', cx: 2.6, cz: 2.0, rx: 2.2, rz: 1.8, y: 1.7, speed: .55, ph: 0 },
    { emoji: '🦋', cx: -2.4, cz: 2.2, rx: 1.7, rz: 1.5, y: 1.4, speed: .42, ph: 2.1 },
    { emoji: '🐝', cx: -1.6, cz: -1.2, rx: 1.5, rz: 1.3, y: 1.3, speed: .7, ph: 4.0 },
  ];
  for (const d of defs) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(d.emoji), transparent: true, depthWrite: false }));
    s.scale.setScalar(.3); s.userData = d; scene.add(s); list.push(s);
  }
  return list;
}

function buildFireflies(scene) {
  const N = 22, pos = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) {
    const a = Math.random() * 6.28, r = 3.2 + Math.random() * 2.8;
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
      const mat = new THREE.PointsMaterial({ size, color, map, transparent: true, opacity, depthWrite: false });
      const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
      return { pts, pos, spd, count, target: 0, opacity };
    };
    this.rain = mk(680, .075, 0xd6ebff, null, 0);
    this.snow = mk(420, .17, 0xffffff, (() => {
      const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
      const g = x.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.6, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
    })(), 0);
    this.rain.pts.material.blending = THREE.NormalBlending;
  }
  setWeather(type) {
    this.type = type;
    this.rain.target = type === 'rain' ? .68 : 0;
    this.snow.target = type === 'snow' ? 1 : 0;
  }
  update(dt, time) {
    for (const sys of [this.rain, this.snow]) {
      const on = sys.target > 0;
      sys.pts.material.opacity += (sys.target - sys.pts.material.opacity) * Math.min(1, dt * 2.5);
      if (sys.pts.material.opacity < .01) continue;
      const isRain = sys === this.rain;
      const p = sys.pos;
      for (let i = 0; i < sys.count; i++) {
        const k = i * 3, s = sys.spd[i];
        if (isRain) {
          p[k + 1] -= dt * 13 * s; p[k] -= dt * 2.2; p[k + 2] += dt * .6;
          if (p[k + 1] < .35) { p[k + 1] = 9 + Math.random() * 2; p[k] = (Math.random() - .5) * 15 + 3; p[k + 2] = (Math.random() - .5) * 15; }
        } else {
          p[k + 1] -= dt * 1.15 * s; p[k] += Math.sin(time * 1.3 + i) * dt * .5; p[k + 2] += Math.cos(time * 1.1 + i * 1.7) * dt * .35;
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
  // gentle animated water shader
  const waterMat=new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{uTime:{value:0},uA:{value:new THREE.Color(0xa9e7f4)},uB:{value:new THREE.Color(0x82d1ee)},uHi:{value:new THREE.Color(0xffffff)}},
    vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:`varying vec2 vUv; uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uHi;
      void main(){ vec2 p=vUv*2.-1.; float r=length(p);
        float w=sin(p.x*8.5+uTime*1.25+sin(p.y*5.+uTime*.7))*.5+.5;
        float w2=sin((p.x*.8+p.y)*12.-uTime*1.05)*.5+.5;
        vec3 col=mix(uA,uB,clamp(w*.55+w2*.45,0.,1.));
        float shore=smoothstep(.72,.98,r);
        col=mix(col, vec3(.96,.99,1.), shore*.42);
        float sp=smoothstep(.93,.995,sin(p.x*19.+uTime*2.)*sin(p.y*15.-uTime*1.5)*.5+.5);
        col+=uHi*sp*.22*(1.-shore);
        gl_FragColor=vec4(col, smoothstep(1.0,.93,r));
      }`
  });
  const water=new THREE.Mesh(new THREE.CircleGeometry(1.07,40),waterMat);
  water.rotation.x=-Math.PI/2; water.scale.set(1.14,.84,1); water.position.y=.022; water.renderOrder=1; g.add(water);
  // lily pads + little lotus
  const padMat=M(0x86cf86,{rough:.8}), padDark=M(0x6cbb73,{rough:.8});
  for(const [px,pz,s,mat] of [[-.32,-.12,.17,padMat],[.28,.2,.13,padDark],[.05,-.34,.1,padMat]]){
    const pad=shadow(new THREE.Mesh(new THREE.CylinderGeometry(1,1,.022,18,1,false,0,Math.PI*1.86),mat));
    pad.scale.set(s,s*.92,1); pad.position.set(px,.05,pz); pad.rotation.y=px*3; g.add(pad);
  }
  const lotus=new THREE.Group(); lotus.position.set(-.32,.075,-.12); g.add(lotus);
  for(let i=0;i<6;i++){
    const a=i/6*Math.PI*2, p=new THREE.Mesh(new THREE.SphereGeometry(.045,8,6),M(0xffc3d6,{rough:.7}));
    p.scale.set(.7,.6,1.3); p.position.set(Math.cos(a)*.055,.02,Math.sin(a)*.055); p.rotation.y=-a+Math.PI/2; lotus.add(p);
  }
  const lotusC=new THREE.Mesh(new THREE.SphereGeometry(.028,8,6),M(0xffe08a,{rough:.6})); lotusC.position.y=.038; lotus.add(lotusC);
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
  const defs=[[-15,7.5,-20,11,5.4,.88],[9,9,-24,13,6,.8],[19,7.2,-14,9,4.4,.72],[-22,6.6,-8,10,4.8,.75],[-5,10.5,-28,14,6.2,.6]];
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
    if (Math.hypot(x-2.52,z-.28)<0.75) continue;                     // mailbox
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
  for(const [x,z,sx,sz,rot] of [[1.55,2.2,1.05,.55,.5],[-3.2,2.55,.8,.45,-.6],[2.35,-1.55,.7,.4,.25],[-1.2,-2.75,.75,.4,-.3]]){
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
        x0: (Math.random() - .5) * 12.5, z0: -4.2 + Math.random() * 9.2,
        y: .7 + Math.random() * 5.2, vy: .7 + Math.random() * .6, sw: .6 + Math.random() * .9,
        ph: Math.random() * 6.28, size: .17 + Math.random() * .12, variant: i % 3, k: Math.random(),
      };
      s.scale.setScalar(.01); scene.add(s); this.items.push(s);
    }
  }
  setSeason(season) { if (this.cfg[season]) this.season = season; }
  setDay(d) { this.day = Math.max(.22, d); }
  update(dt, time) {
    const cfg = this.cfg[this.season] || this.cfg.spring;
    this.k += (cfg.op - this.k) * Math.min(1, dt * 1.5);
    for (const s of this.items) {
      const u = s.userData, vis = this.k * this.day;
      if (vis < .01) { if (s.visible) s.visible = false; continue; }
      s.visible = true;
      const want = this.tex[cfg.keys[u.variant]];
      if (s.material.map !== want) { s.material.map = want; s.material.needsUpdate = true; }
      u.y -= dt * u.vy * cfg.vy;
      if (u.y < .5) { u.y = 5.4 + Math.random() * .9; u.x0 = (Math.random() - .5) * 12.5; u.z0 = -4.2 + Math.random() * 9.2; }
      const sw = time * u.sw * cfg.sw + u.ph;
      s.position.set(u.x0 + Math.sin(sw) * .8, u.y, u.z0 + Math.cos(sw * .7) * .55);
      s.material.rotation = Math.sin(sw) * .9 + Math.sin(time * 2.3 + u.ph) * .3;
      s.material.opacity = Math.min(1, vis * (.65 + .35 * Math.sin(time * 2 + u.ph * 3)));
      s.scale.setScalar(u.size);
    }
  }
}

// ---------- assemble world ----------
export function buildWorld(scene){
  const W={flowers:[],lanterns:[],balloons:[],lights:null,wheel:null,smoke:null,house:null,blobs:[],clouds:[],pond:null,puddles:[],drift:null,doors:{},friends:{},decorLanterns:[],decorFlowerbeds:[],winGlows:[],_party:false,_rainy:false,hammyPos:null};
  scene.add(buildGround());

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
    tr.position.set(t.x,GROUND_Y,t.z); tr.scale.setScalar(s); tr.rotation.y=t.id.length*1.3; scene.add(tr);
  }
  const EXTRA_TREES = [
    { x: -8.0, z: -2.4, scale: .92, variant: 'round' },
    { x: -6.3, z:  6.1, scale: .66, variant: 'round' },
    { x: -2.8, z: -7.7, scale: .9,  variant: 'blossom' },
    { x:  5.4, z: -6.4, scale: .88, variant: 'blossom' },
    { x:  7.5, z:  3.2, scale: .72, variant: 'round' },
    { x:  0.2, z: -8.5, scale: .82, variant: 'round' },
    { x:  4.4, z:  7.7, scale: .62, variant: 'blossom' },
  ];
  for (let i = 0; i < EXTRA_TREES.length; i++) {
    const t = EXTRA_TREES[i];
    const tr = buildTree(t.variant); const s = treeScale(t);
    tr.position.set(t.x, GROUND_Y, t.z); tr.scale.setScalar(s); tr.rotation.y = i * 1.7 + .4; scene.add(tr);
  }
  // lush shrubs and boulders that frame the meadow
  const BUSHES = [
    [-6.9, -3.9, 1.0, false], [-7.7, -4.8, .85, true],
    [-7.9, 3.2, .75, false], [-7.8, 5.2, .6, true],
    [-3.4, 8.1, .6, false], [.2, 8.7, .55, true], [2.9, 8.1, .55, false], [7.9, 5.6, .72, false],
    [8.2, 2.2, .68, true], [8.4, -.8, .72, false], [7.2, -4.6, .95, true], [3.8, -6.4, .88, false],
    [-.8, -6.5, .9, true], [-3.2, -5.6, .8, false], [-6.0, -2.0, .82, true], [5.9, 4.1, .62, false],
  ];
  for (let i = 0; i < BUSHES.length; i++) {
    const [x, z, s, blossom] = BUSHES[i];
    const bush = buildBush(s, blossom); bush.position.set(x, groundHeightAtSafe(x, z), z); bush.rotation.y = i * 1.3; scene.add(bush);
  }
  const ROCKS = [
    [-5.2, 4.2, .8], [6.4, -2.7, .7], [6.4, 1.0, .6], [-3.4, 5.4, .7], [2.0, -5.2, .75], [-7.1, 2.9, .65], [7.3, 4.3, .55], [.2, 4.9, .6],
  ];
  for (let i = 0; i < ROCKS.length; i++) {
    const [x, z, s] = ROCKS[i];
    const rock = buildRock(s); rock.position.set(x, groundHeightAtSafe(x, z), z); rock.rotation.y = i * .9; scene.add(rock);
  }

  // ---- zones ----
  W.wheel=buildWheel();W.wheel.position.set(WHEEL.x,GROUND_Y,WHEEL.z);W.wheel.rotation.y=WHEEL.rot;scene.add(W.wheel);
  W.bed=buildBed();W.bed.position.set(BED.x,GROUND_Y,BED.z);W.bed.rotation.y=BED.rot;scene.add(W.bed);
  W.lights=buildStringLights();scene.add(W.lights);
  scene.add(buildFence());

  // soft contact shadows under the bigger props (lilac blobs, AC-style grounding)
  const blobY=(x,z)=>groundHeightAtSafe(x,z)+.008;
  const groundBlob=(x,z,w,d,op=.3,rot=0)=>{const b=makeBlobShadow(w,d,op);b.position.set(x,blobY(x,z),z);b.rotation.z=rot;scene.add(b);W.blobs.push(b);return b;};
  groundBlob(HOUSE.x,HOUSE.z,4.2,4.2,.34);
  for(const t of TREES) groundBlob(t.x,t.z,2.5*treeScale(t),2.5*treeScale(t),.24);
  for(const t of EXTRA_TREES) groundBlob(t.x,t.z,2.5*treeScale(t),2.5*treeScale(t),.22);
  groundBlob(WHEEL.x,WHEEL.z,2.1,1.5,.3,WHEEL.rot);
  groundBlob(BED.x,BED.z,2.2,2.5,.26,BED.rot);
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

  // mailbox by the rug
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
    scene.add(fl); W.flowers.push(fl);
  });
  const tuftMat=M(0x86cc7d,{rough:1}), tuftMat2=M(0x9adc8c,{rough:1});
  for(const t of deco.tufts){
    for(let k=0;k<t.n;k++){
      const blade=new THREE.Mesh(new THREE.ConeGeometry(.035,.16+.03*k,5),t.tone%2?tuftMat:tuftMat2);
      blade.position.set(t.x+(k-(t.n-1)/2)*.06,groundHeightAtSafe(t.x,t.z)+.075,t.z+((k*3)%2)*.03); blade.rotation.z=((k%3)-1)*.22; scene.add(blade);
    }
  }
  const capCols=[0xff9db8,0xf7a8a0,0xffb3c6];
  deco.mushrooms.forEach((m,i)=>{
    const mg=new THREE.Group();
    const stem=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.035,.05,.16,10),M(0xfff2e2,{rough:.9}))); stem.position.y=.08; mg.add(stem);
    const cap=shadow(new THREE.Mesh(new THREE.SphereGeometry(.115,14,10,0,Math.PI*2,0,Math.PI*.55),M(capCols[i%3],{rough:.7}))); cap.position.y=.15; cap.scale.y=.85; mg.add(cap);
    for(const [dx,dz] of [[.04,.06],[-.05,.03],[.01,-.06]]){const d=new THREE.Mesh(new THREE.SphereGeometry(.018,6,5),M(0xfffaf2,{rough:.8}));d.position.set(dx,.222,dz);mg.add(d);}
    mg.position.set(m.x,groundHeightAtSafe(m.x,m.z),m.z); mg.scale.setScalar(m.scale); scene.add(mg);
  });

  // lanterns (built-in)
  for(const p of LANTERNS){
    const l=buildLantern(); l.position.set(p.x,GROUND_Y,p.z); l.rotation.y=p.x*.7+p.z*.3; scene.add(l); W.lanterns.push(l);
  }
  // extra lanterns / flowerbeds bought in the decor panel (revealed by syncWorld)
  DECOR_LANTERNS.forEach((p,i)=>{
    const l=buildLantern(); l.position.set(p.x,GROUND_Y,p.z); l.rotation.y=i*1.3; l.visible=false; scene.add(l); W.decorLanterns.push(l);
  });
  DECOR_FLOWERBEDS.forEach((p,i)=>{
    const fb=buildFlowerbed(); fb.position.set(p.x,GROUND_Y,p.z); fb.rotation.y=i*.8; fb.visible=false; scene.add(fb); W.decorFlowerbeds.push(fb);
  });

  // meadow friends (hidden until met in the story)
  for(const [name,spot] of Object.entries(FRIEND_SPOTS)){
    const f=buildFriend(name);
    f.position.set(spot.x,spot.y,spot.z); f.rotation.y=spot.rot; f.visible=false;
    f.userData.baseY=spot.y; f.userData.name=name;
    initFriendAI(scene,f,spot,name);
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
  for(const l of [...W.lanterns, ...(W.decorLanterns||[])]){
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
  for(const b of W.balloons){b.position.y=b.userData.baseY+Math.sin(time*1.2+b.userData.ph)*.08;b.rotation.z=Math.sin(time*.9+b.userData.ph)*.05;}
  // pond ripples + drifting clouds
  if(W.pond&&W.pond.userData.waterMat)W.pond.userData.waterMat.uniforms.uTime.value=time;
  if(W.clouds)for(const c of W.clouds){const u=c.userData;c.position.x=u.x0+Math.sin(time*u.sp+u.x0)*3.2;}
  // slowly falling seasonal petals / fluff / leaves
  if(W.drift)W.drift.update(dt,time);
  // rain puddles fade in on wet days
  if(W.puddles)for(const p of W.puddles){const target=(W._rainy?1:0)*.42;p.material.opacity+=(target-p.material.opacity)*Math.min(1,dt*1.8);p.visible=p.material.opacity>.01;}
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
