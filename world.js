// ============ Cozy diorama world (three.js) ============
// Miniature island: house, bed, wheel, table+cake, plants, lanterns, rug, gifts, balloons.

import * as THREE from 'three';
import {
  ISLAND_R, GROUND_Y, RUG_Y, RUG, HOUSE, TABLE, CAKE_Y, WHEEL, BED, MAILBOX, GIFTS, GARDEN, POND,
  TREES, LANTERNS, DECOR_LANTERNS, DECOR_FLOWERBEDS, FRIEND_SPOTS, pathStones, generateDecor,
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

// ---------- builders ----------
function buildGround(){
  const g=new THREE.Group();
  // ---- layered pastel diorama slice: grass top + soft soil strata ----
  const R=ISLAND_R;
  const grass=shadow(new THREE.Mesh(new THREE.CylinderGeometry(R,R,.5,64),M(0x9fdd90,{rough:.96})));
  grass.position.y=GROUND_Y-.25; g.add(grass);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(R-.03,.085,10,90),M(0x88cd82,{rough:1}));
  rim.rotation.x=Math.PI/2; rim.position.y=GROUND_Y-.035; g.add(rim);
  // strata (top of each layer meets the bottom of the previous one)
  const strata=[
    { r:R-.06, top:0,    h:.30, col:0xf6e2c8 }, // cream biscuit soil
    { r:R-.28, top:-.30, h:.34, col:0xf2c7aa }, // peach clay
    { r:R-.58, top:-.64, h:.40, col:0xd2bfec }, // lavender rock
    { r:R-1.05,top:-1.04,h:.28, col:0xb49cd8 }, // deep plum base
  ];
  for(const s of strata){
    const layer=shadow(new THREE.Mesh(new THREE.CylinderGeometry(s.r,s.r-.12,s.h,64),M(s.col,{rough:1})));
    layer.position.y=s.top-s.h/2; g.add(layer);
    const trim=new THREE.Mesh(new THREE.TorusGeometry(s.r-.02,.05,8,90),M(0xfffbf2,{rough:1}));
    trim.rotation.x=Math.PI/2; trim.position.y=s.top; g.add(trim);
  }

  // ---- layered round rug (top exactly RUG_Y) ----
  const rug=(radius,top,h,color)=>{
    const m=shadow(new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,h,48),M(color,{rough:1})));
    m.position.set(RUG.x,top-h/2,RUG.z); g.add(m); return m;
  };
  rug(2.6,.532,.032,PAL.cream);
  rug(2.16,.564,.032,PAL.pink);
  rug(1.6,RUG_Y,.032,PAL.milk);
  // little stitched ring on the rug
  const stitch=new THREE.Mesh(new THREE.TorusGeometry(1.86,.018,6,60),M(0xfff4f7,{rough:1}));
  stitch.rotation.x=Math.PI/2; stitch.position.set(RUG.x,RUG_Y+.002,RUG.z); g.add(stitch);

  // ---- stepping-stone paths connecting zones ----
  for(const p of pathStones()){
    const st=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.27*p.s/.3,.31*p.s/.3,.08,9),M(0xf4e7d4,{rough:1})));
    st.scale.x=1.25; st.position.set(p.x,groundHeightAtSafe(p.x,p.z)+.035,p.z); st.rotation.y=p.rot; g.add(st);
    const peb=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),M(0xe4d2ba,{rough:1}));
    peb.position.set(p.x+.36,p.y||groundHeightAtSafe(p.x,p.z)+.035,p.z+.24); peb.scale.y=.45; g.add(peb);
  }
  return g;
}
function groundHeightAtSafe(x,z){
  const d=Math.hypot(x-RUG.x,z-RUG.z);
  if(d<=1.6)return RUG_Y; if(d<=2.16)return .564; if(d<=2.6)return .532; return GROUND_Y;
}

function buildHouse(){
  // classic cozy cottage, base at local y = 0
  const g=new THREE.Group();
  const walls=shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.25,1.35,1.3,24),M(PAL.milk,{rough:.95})));
  walls.position.y=.65; g.add(walls);
  const roof=shadow(new THREE.Mesh(new THREE.ConeGeometry(1.75,1.35,24),M(PAL.pinkDeep,{rough:.85})));
  roof.position.y=1.98; g.add(roof);
  for(let i=0;i<3;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.55-i*.28,.06,8,28),M(PAL.pink,{rough:.9}));
    ring.rotation.x=Math.PI/2; ring.position.y=1.45+i*.4; g.add(ring);
  }
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.13,14,10),M(PAL.yellow,{rough:.6,emissive:PAL.yellow,emissiveIntensity:.25}));
  knob.position.y=2.68; g.add(knob);
  const door=new THREE.Mesh(new THREE.CapsuleGeometry(.28,.3,6,14),M(PAL.peach,{rough:.8}));
  door.scale.z=.35; door.position.set(0,.65,1.28); g.add(door);
  const knobD=new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),M(0xf7d774,{rough:.4,metal:.3}));
  knobD.position.set(.16,.72,1.44); g.add(knobD);
  const win=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.12,20),M(0xfff2c9,{rough:.4,emissive:0xffdf8e,emissiveIntensity:.9}));
  win.rotation.x=Math.PI/2; win.position.set(-.62,1.05,1.16); g.add(win);
  const winGlow=makeGlow(0xffe2a2,1.9,0); winGlow.position.set(-.62,1.05,1.42); g.add(winGlow);
  g.userData.winGlow=winGlow;
  const winFrame=new THREE.Mesh(new THREE.TorusGeometry(.3,.045,10,22),M(PAL.wood,{rough:.8}));
  winFrame.position.copy(win.position); winFrame.rotation.x=Math.PI/2; g.add(winFrame);
  const box=new THREE.Mesh(new THREE.BoxGeometry(.6,.14,.16),M(PAL.woodDark,{rough:.9}));
  box.position.set(-.62,.68,1.28); g.add(box);
  for(let i=0;i<3;i++){const f=buildFlower([PAL.pink,PAL.yellow,PAL.lav][i]);f.position.set(-.82+i*.2,.76,1.3);g.add(f);}
  const chim=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.16,.19,.55,12),M(PAL.peach,{rough:.9})));
  chim.position.set(.55,2.35,-.4); g.add(chim);
  const awn=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.16,12,1,false,0,Math.PI),M(PAL.mint,{rough:.9}));
  awn.rotation.set(Math.PI/2,0,0); awn.position.set(0,1.0,1.35); awn.scale.z=.5; g.add(awn);
  return g;
}

// strawberry house (reference 3): pastel sweet cottage with berry roof + leafy crown
function buildStrawberryHouse(){
  const g=new THREE.Group();
  const walls=shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.22,1.34,1.22,24),M(0xfff7ee,{rough:.95})));
  walls.position.y=.61; g.add(walls);
  // pink cream trims around the base
  const baseTrim=shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.38,1.42,.16,24),M(0xffd7e0,{rough:.9})));
  baseTrim.position.y=.08; g.add(baseTrim);
  // strawberry roof: big rounded berry cone
  const roof=shadow(new THREE.Mesh(new THREE.ConeGeometry(1.82,1.72,28),M(0xff7f9a,{rough:.68,env:1})));
  roof.position.y=2.02; g.add(roof);
  // cream scalloped rim under roof
  const roofRim=shadow(new THREE.Mesh(new THREE.TorusGeometry(1.46,.13,10,36),M(0xfff3e6,{rough:.9})));
  roofRim.rotation.x=Math.PI/2; roofRim.position.y=1.22; g.add(roofRim);
  // strawberry seeds on the roof surface
  const seedMat=M(0xffe38a,{rough:.7});
  for(let i=0;i<26;i++){
    const t=(i%9)/9, a=i*2.399;
    const y=1.34+((i*7)%13)/13*1.15, rad=1.82*(1-(y-1.16)/1.72);
    const seed=shadow(new THREE.Mesh(new THREE.SphereGeometry(.045,8,6),seedMat));
    seed.scale.set(1,.65,.55);
    seed.position.set(Math.cos(a)*rad*.97,y,Math.sin(a)*rad*.97);
    seed.lookAt(0,y+.6,0); g.add(seed);
  }
  // leafy crown
  const leafMat=M(0x7fcf8e,{rough:.85}), leafMat2=M(0x6cbd7d,{rough:.85});
  for(let i=0;i<7;i++){
    const a=i/7*Math.PI*2;
    const leaf=shadow(new THREE.Mesh(new THREE.SphereGeometry(.36,12,8),i%2?leafMat:leafMat2));
    leaf.scale.set(.75,.18,.42); leaf.position.set(Math.cos(a)*.34,2.86,Math.sin(a)*.34); leaf.rotation.y=-a; leaf.rotation.z=-.35; g.add(leaf);
  }
  const stem=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,.3,8),M(0x6cbd7d,{rough:.9})));
  stem.position.y=2.98; stem.rotation.z=.25; g.add(stem);
  // arched door + mint awning
  const door=shadow(new THREE.Mesh(new THREE.CapsuleGeometry(.3,.34,6,14),M(0xffe2c4,{rough:.8})));
  door.scale.z=.35; door.position.set(0,.66,1.26); g.add(door);
  const doorWin=new THREE.Mesh(new THREE.CircleGeometry(.12,16),M(0xfff2c9,{rough:.4,emissive:0xffdf8e,emissiveIntensity:.7}));
  doorWin.position.set(0,.82,1.37); g.add(doorWin);
  const knobD=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),M(0xf7d774,{rough:.4,metal:.3}));
  knobD.position.set(.17,.62,1.42); g.add(knobD);
  const awn=new THREE.Mesh(new THREE.CylinderGeometry(.52,.52,.16,12,1,false,0,Math.PI),M(0xa8e2cf,{rough:.9}));
  awn.rotation.set(Math.PI/2,0,0); awn.position.set(0,1.02,1.34); awn.scale.z=.5; g.add(awn);
  // round glowing window
  const win=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.12,20),M(0xfff2c9,{rough:.4,emissive:0xffdf8e,emissiveIntensity:.9}));
  win.rotation.x=Math.PI/2; win.position.set(-.66,1.0,1.12); g.add(win);
  const winFrame=new THREE.Mesh(new THREE.TorusGeometry(.28,.05,10,22),M(PAL.wood,{rough:.8}));
  winFrame.position.copy(win.position); winFrame.rotation.x=Math.PI/2; g.add(winFrame);
  const winGlow=makeGlow(0xffd9a0,2.0,0); winGlow.position.set(-.66,1.0,1.4); g.add(winGlow);
  g.userData.winGlow=winGlow;
  // flower box
  const box=new THREE.Mesh(new THREE.BoxGeometry(.6,.14,.16),M(PAL.woodDark,{rough:.9}));
  box.position.set(-.66,.66,1.28); g.add(box);
  for(let i=0;i<3;i++){const f=buildFlower([PAL.pink,PAL.mint,PAL.yellow][i]);f.position.set(-.86+i*.2,.74,1.3);g.add(f);}
  // little chimney as a short berry stem
  const chim=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,.5,12),M(0xffd9e2,{rough:.9})));
  chim.position.set(.5,2.42,-.42); g.add(chim);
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
  const trunk=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.14,.2,.7,10),M(PAL.wood,{rough:.95})));
  trunk.position.y=.35; g.add(trunk);
  const blobs=variant==='pine'
    ? [[0,.85,0,.5],[0,1.25,0,.4],[0,1.6,0,.3],[0,1.9,0,.2]]
    : [[0,.95,0,.5],[.3,1.1,.1,.36],[-.28,1.05,-.12,.34],[.05,1.35,.05,.3]];
  const baseCol=variant==='blossom'?0xffd9e6:(variant==='pine'?0x86cfa0:PAL.leaf);
  for(const[x,y,z,r]of blobs){
    const b=shadow(new THREE.Mesh(new THREE.SphereGeometry(r,16,12),M(y>1&&variant==='pine'?0x79c393:(Math.random()<.25?PAL.mint:baseCol),{rough:1})));
    b.position.set(x,y,z); g.add(b);
  }
  // pastel blossom dots on the canopy
  const bcol=[0xffc3d6,0xfff0c2,0xffe0ea,0xffd7a8];
  for(let i=0;i<8;i++){
    const a=i/8*6.28+Math.random()*.4, el=Math.random()*1.2-.25;
    const b=new THREE.Mesh(new THREE.SphereGeometry(.062+Math.random()*.028,8,6),M(bcol[i%4],{rough:.8,env:.8}));
    b.position.set(Math.cos(a)*Math.cos(el)*.56, 1.08+Math.sin(el)*.5, Math.sin(a)*Math.cos(el)*.5);
    g.add(b);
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
  g.userData={waterMat,bridge};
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
  const W={flowers:[],lanterns:[],balloons:[],lights:null,wheel:null,smoke:null,house:null,blobs:[],clouds:[],pond:null,puddles:[],drift:null,doors:{},friends:{},decorLanterns:[],decorFlowerbeds:[],winGlows:[]};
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

  // ---- trees around the meadow ----
  for(const t of TREES){
    const tr=buildTree(t.variant); tr.position.set(t.x,GROUND_Y,t.z); tr.scale.setScalar(t.scale); tr.rotation.y=t.id.length*1.3; scene.add(tr);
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
  for(const t of TREES) groundBlob(t.x,t.z,2.0*t.scale,2.0*t.scale,.26);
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
    f.userData.baseY=spot.y; f.userData.ph=name.length*1.7; f.userData.name=name;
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

  // smoke puffs for chimney (local chimney → world)
  const chx=HOUSE.x+(.5*Math.cos(HOUSE.rot)+(-.42)*Math.sin(HOUSE.rot));
  const chz=HOUSE.z+(-.5*Math.sin(HOUSE.rot)+(-.42)*Math.cos(HOUSE.rot));
  const smokeTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
    const g=x.createRadialGradient(32,32,4,32,32,30);g.addColorStop(0,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
  W.smoke=[];for(let i=0;i<8;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:0}));
    s.position.set(chx,GROUND_Y+2.3,chz);s.userData={t:i/8,x:chx,z:chz};W.smoke.push(s);scene.add(s);}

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
    if(!f.visible)continue;
    const base=f.userData.baseY||GROUND_Y;
    f.position.y=base+Math.sin(time*1.7+f.userData.ph)*.022;
    f.rotation.z=Math.sin(time*1.3+f.userData.ph)*.012;
  }
  if(W.lights){
    for(const b of W.lights.userData.bulbs)b.m.color.offsetHSL(0,0,Math.sin(time*4+b.ph)*.02);
    for(const h of (W.lights.userData.glows||[]))h.material.opacity=(.07+nf*.36)*(.82+.18*Math.sin(time*3.2+(h.position.x+1)*2));
  }
  if(W.house&&W.house.userData.winGlow)W.house.userData.winGlow.material.opacity=.05+nf*.5;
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
  // chimney smoke loop (follows the chimney of the active house)
  for(const s of W.smoke){const u=s.userData;u.t+=dt*.22;if(u.t>1)u.t-=1;
    const k=u.t;s.position.y=GROUND_Y+2.65+k*1.4+Math.sin(k*8)*.06;s.position.x=u.x+Math.sin(k*5)*.18;s.position.z=u.z+Math.cos(k*4)*.12;
    s.scale.setScalar(.25+k*.7);s.material.opacity=Math.max(0,(1-k)*.5)*k*4*(k<.25?k*4:1);}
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
