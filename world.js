// ============ Cozy diorama world (three.js) ============
// Miniature island: house, bed, wheel, table+cake, plants, lanterns, rug, gifts, balloons.

import * as THREE from 'three';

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
  // rounded diorama island (cylinder w/ soft top)
  const base=shadow(new THREE.Mesh(new THREE.CylinderGeometry(6.4,5.9,1.5,48),M(0xe8b98a,{rough:1})));
  base.position.y=-.75; g.add(base);
  const grass=shadow(new THREE.Mesh(new THREE.CylinderGeometry(6.4,6.4,.5,48),M(0x9fdd90,{rough:.96})));
  grass.position.y=.25; g.add(grass);
  // dirt rim accent
  const rim=new THREE.Mesh(new THREE.TorusGeometry(6.4,.12,10,64),M(0x8fc983,{rough:1}));
  rim.rotation.x=Math.PI/2; rim.position.y=.5; g.add(rim);

  // pastel rug (round, layered)
  const rug=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,.06,40),M(PAL.cream,{rough:1}));
  rug.position.set(0,.53,0); shadow(rug); g.add(rug);
  const rug2=new THREE.Mesh(new THREE.CylinderGeometry(2.1,2.1,.07,40),M(PAL.pink,{rough:1}));
  rug2.position.set(0,.535,0); g.add(rug2);
  const rug3=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.5,.08,40),M(PAL.milk,{rough:1}));
  rug3.position.set(0,.54,0); g.add(rug3);

  // stepping stones path to table
  for(let i=0;i<6;i++){
    const s=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.34,.38,.1,7),M(0xf2e3cf,{rough:1})));
    s.position.set(Math.sin(i*.9)*.5,.55,-1.6-i*.75); s.rotation.y=i; g.add(s);
  }
  return g;
}

function buildHouse(){
  const g=new THREE.Group();
  // walls: rounded box-ish (cylinder squashed)
  const walls=shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.25,1.35,1.3,24),M(PAL.milk,{rough:.95})));
  walls.position.y=1.4; g.add(walls);
  // roof: cone w/ shingle rings
  const roof=shadow(new THREE.Mesh(new THREE.ConeGeometry(1.75,1.35,24),M(PAL.pinkDeep,{rough:.85})));
  roof.position.y=2.72; g.add(roof);
  for(let i=0;i<3;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.55-i*.28,.06,8,28),M(PAL.pink,{rough:.9}));
    ring.rotation.x=Math.PI/2; ring.position.y=2.2+i*.4; g.add(ring);
  }
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.13,14,10),M(PAL.yellow,{rough:.6,emissive:PAL.yellow,emissiveIntensity:.25}));
  knob.position.y=3.42; g.add(knob);
  // door (arched)
  const door=new THREE.Mesh(new THREE.CapsuleGeometry(.28,.3,6,14),M(PAL.peach,{rough:.8}));
  door.scale.z=.35; door.position.set(0,1.15,1.28); g.add(door);
  const knobD=new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),M(0xf7d774,{rough:.4,metal:.3}));
  knobD.position.set(.16,1.1,1.5); g.add(knobD);
  // round window w/ glow
  const win=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.12,20),M(0xfff2c9,{rough:.4,emissive:0xffdf8e,emissiveIntensity:.9}));
  win.rotation.x=Math.PI/2; win.position.set(-.62,1.75,1.16); g.add(win);
  // soft window halo (billboard, fades in at dusk)
  const winGlow=makeGlow(0xffe2a2,1.9,0); winGlow.position.set(-.62,1.75,1.42); g.add(winGlow);
  g.userData.winGlow=winGlow;
  const winFrame=new THREE.Mesh(new THREE.TorusGeometry(.3,.045,10,22),M(PAL.wood,{rough:.8}));
  winFrame.position.copy(win.position); winFrame.rotation.x=Math.PI/2; g.add(winFrame);
  // flower box under window
  const box=new THREE.Mesh(new THREE.BoxGeometry(.6,.14,.16),M(PAL.woodDark,{rough:.9}));
  box.position.set(-.62,1.36,1.28); g.add(box);
  for(let i=0;i<3;i++){const f=buildFlower([PAL.pink,PAL.yellow,PAL.lav][i]);f.position.set(-.82+i*.2,1.44,1.3);g.add(f);}
  // chimney w/ smoke anchor
  const chim=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.16,.19,.55,12),M(PAL.peach,{rough:.9})));
  chim.position.set(.55,3.05,-.4); g.add(chim);
  // awning stripes over door
  const awn=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.16,12,1,false,0,Math.PI),M(PAL.mint,{rough:.9}));
  awn.rotation.set(Math.PI/2,0,0); awn.position.set(0,1.72,1.35); awn.scale.z=.5; g.add(awn);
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

function buildTree(){
  const g=new THREE.Group();
  const trunk=shadow(new THREE.Mesh(new THREE.CylinderGeometry(.14,.2,.7,10),M(PAL.wood,{rough:.95})));
  trunk.position.y=.35; g.add(trunk);
  const blobs=[[0,.95,0,.5],[.3,1.1,.1,.36],[-.28,1.05,-.12,.34],[.05,1.35,.05,.3]];
  for(const[x,y,z,r]of blobs){
    const b=shadow(new THREE.Mesh(new THREE.SphereGeometry(r,16,12),M(Math.random()<.3?PAL.mint:PAL.leaf,{rough:1})));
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

function buildWheel(){
  const g=new THREE.Group();
  // stand
  const legMat=M(PAL.woodDark,{rough:.85});
  for(const s of[-1,1]){
    const leg=shadow(new THREE.Mesh(new THREE.CapsuleGeometry(.06,1.05,6,10),legMat));
    leg.position.set(s*.5,.82,0); leg.rotation.z=s*.32; g.add(leg);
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
  const g=new THREE.Group();
  const bbase=shadow(new THREE.Mesh(new THREE.BoxGeometry(1.06,.16,1.56),M(0xb79adf,{rough:.95})));
  bbase.position.y=.28; g.add(bbase);
  const frame=shadow(new THREE.Mesh(new THREE.BoxGeometry(1.0,.3,1.5),M(PAL.lav,{rough:.9})));
  frame.position.y=.42; g.add(frame);
  const mattress=shadow(new THREE.Mesh(new THREE.BoxGeometry(.88,.16,1.38),M(PAL.milk,{rough:1})));
  mattress.position.y=.62; g.add(mattress);
  const blanket=new THREE.Mesh(new THREE.BoxGeometry(.9,.14,.9),M(PAL.pink,{rough:1}));
  blanket.position.set(0,.68,-.2); g.add(blanket);
  const pillow=shadow(new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),M(PAL.yellow,{rough:1})));
  pillow.scale.set(1.5,.5,1); pillow.position.set(0,.74,.45); g.add(pillow);
  // headboard arch
  const hb=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.9,14,1,false,0,Math.PI),M(PAL.lav,{rough:.9}));
  hb.rotation.set(0,Math.PI/2,0); hb.position.set(0,.75,.78); g.add(hb);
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
  // two short garlands between the lamp posts — cozy, not a wire across the scene
  const anchors=[[-1.6,2.3,-3.0],[.1,1.9,-4.1],[1.7,2.3,-2.9]];
  // wooden posts holding the garland above the birthday table
  for(const[x,z]of[[-1.6,-3.0],[1.7,-2.9]]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,2.35,8),M(0xb97f4a,{rough:.9}));
    pole.position.set(x,1.62,z);pole.castShadow=true;g.add(pole);}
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
  const R=6.2, a0=Math.PI*.56, a1=Math.PI*1.63, n=30;
  const picketGeo=new THREE.BoxGeometry(.115,.5,.05);
  const tipGeo=new THREE.ConeGeometry(.074,.14,4);
  for(let i=0;i<=n;i++){
    const a=a0+(a1-a0)*i/n;
    const p=new THREE.Group();
    const h=.94+(i%3===0?.05:0)+(i%4===1?-.035:0);
    const body=shadow(new THREE.Mesh(picketGeo,picketMat));
    body.scale.y=h; body.position.y=.25*h; p.add(body);
    const tip=new THREE.Mesh(tipGeo,picketMat); tip.rotation.y=Math.PI/4; tip.position.y=.5*h+.065; p.add(tip);
    p.position.set(Math.cos(a)*R,.515,Math.sin(a)*R);
    p.rotation.y=Math.PI/2-a;
    g.add(p);
  }
  for(const yy of [.70,.88]){
    const geo=new THREE.TorusGeometry(R-.055,.032,6,72,a1-a0);
    geo.rotateX(Math.PI/2); geo.rotateY(-a0);
    const rail=shadow(new THREE.Mesh(geo,railMat)); rail.position.y=yy; g.add(rail);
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
export const GARDEN_POS = { x: -1.0, y: 0.5, z: 3.05 };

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
  g.userData={waterMat};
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
  const W={flowers:[],lanterns:[],balloons:[],lights:null,wheel:null,smoke:null,house:null,blobs:[],clouds:[],pond:null,puddles:[],drift:null};
  scene.add(buildGround());
  const house=buildHouse();house.position.set(-2.6,-.35,-1.8);scene.add(house);W.house=house;
  const tree=buildTree();tree.position.set(3.9,.5,-2.6);scene.add(tree);
  const tree2=buildTree();tree2.scale.setScalar(.75);tree2.position.set(-4.6,.5,1.6);scene.add(tree2);
  W.wheel=buildWheel();W.wheel.position.set(3.4,.5,.9);W.wheel.rotation.y=-.5;scene.add(W.wheel);
  const bed=buildBed();bed.position.set(-4.3,.26,-.1);bed.rotation.y=.9;scene.add(bed);
  W.lights=buildStringLights();scene.add(W.lights);
  scene.add(buildFence());

  // soft contact shadows under the bigger props (lilac blobs, AC-style grounding)
  const groundBlob=(x,z,w,d,op=.3,rot=0)=>{const b=makeBlobShadow(w,d,op);b.position.set(x,.507,z);b.rotation.z=rot;scene.add(b);W.blobs.push(b);return b;};
  groundBlob(-2.6,-1.8,4.1,4.1,.34);
  groundBlob(3.9,-2.6,2.1,2.1,.3);
  groundBlob(-4.6,1.6,1.9,1.9,.26);
  groundBlob(3.4,.9,2.0,1.35,.3,-.5);
  groundBlob(-4.3,-.1,2.0,2.25,.26,.9);
  groundBlob(0,-3.1,3.0,3.0,.28);
  groundBlob(2.55,2.55,1.7,1.55,.26);

  // garden
  W.garden=buildGarden();scene.add(W.garden);

  // pond on the right meadow + sky clouds + ground dressing + rain puddles
  W.pond=buildPond();W.pond.position.set(4.0,.5,-1.05);scene.add(W.pond);
  W.clouds=buildClouds(scene);
  W.drift=new SeasonDrift(scene);
  scene.add(buildGroundDeco());
  W.puddles=buildPuddles(scene);
  groundBlob(4.0,-1.05,3.3,2.5,.2);

  // mailbox near the house path (slightly bigger & clearer)
  W.mailbox=buildMailbox();W.mailbox.position.set(2.52,.5,.28);W.mailbox.rotation.y=-.72;W.mailbox.scale.setScalar(1.15);scene.add(W.mailbox);

  // critters
  W.butterflies=buildButterflies(scene);
  W.fireflies=buildFireflies(scene);
  W._night=0;

  // flowers scattered
  for(let i=0;i<34;i++){const a=Math.random()*6.28,r=3+Math.random()*2.95;const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if((Math.abs(x+1.0)<2.0&&Math.abs(z-3.05)<1.45)||Math.hypot(x-4.0,z+1.05)<1.75||Math.hypot(x,z+3.1)<1.5||Math.hypot(x-3.4,z-.9)<1.0||Math.hypot(x-2.55,z-2.55)<.9||Math.hypot(x-2.52,z-.28)<.65)continue;
    const f=buildFlower([PAL.pink,PAL.yellow,PAL.lav,PAL.mint][i%4]);
    f.position.set(x,.5,z);f.scale.setScalar(.7+Math.random()*.6);
    scene.add(f);W.flowers.push(f);}

  // lanterns
  for(const[x,z]of[[1.9,-2.6],[4.2,-1.4],[-1.8,3.4],[-3.6,2.6]]){const l=buildLantern();l.position.set(x,.5,z);scene.add(l);W.lanterns.push(l);}

  // gifts cluster near table
  W.gifts=[];
  const gc=[[PAL.lav,PAL.pink],[PAL.mint,PAL.yellow],[PAL.yellow,PAL.pinkDeep],[PAL.pink,PAL.milk]];
  for(let i=0;i<4;i++){const g=buildGift(gc[i][0],gc[i][1]);
    g.position.set(2.6+ (i%2)*.5 - .2,.5,2.3+Math.floor(i/2)*.5);g.rotation.y=Math.random();scene.add(g);W.gifts.push(g);}

  // table + cake (cake hidden until celebration)
  const table=buildTable();table.position.set(0,.5,-3.1);scene.add(table);
  W.table=table;
  W.cake=buildCake();W.cake.position.set(0,1.2,-3.1);W.cake.scale.setScalar(.0001);W.cake.visible=false;scene.add(W.cake);

  // balloons cluster (appear during celebration)
  W.balloonCluster=new THREE.Group();
  for(let i=0;i<7;i++){const b=buildBalloon([PAL.pink,PAL.lav,PAL.mint,PAL.yellow,0xffd9c0][i%5]);
    b.position.set(1.2+(Math.random()-.5)*1.4,.6,-3.4+(Math.random()-.5)*1.2);b.scale.setScalar(.0001);
    b.userData.baseY=.6;
    W.balloonCluster.add(b);W.balloons.push(b);}
  scene.add(W.balloonCluster);

  // smoke puffs for chimney (simple sprites pool)
  const smokeTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
    const g=x.createRadialGradient(32,32,4,32,32,30);g.addColorStop(0,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
  W.smoke=[];for(let i=0;i<8;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:0}));
    s.position.set(-2.05,3.15,-2.2);s.userData={t:i/8};W.smoke.push(s);scene.add(s);}

  return W;
}

export function updateWorld(W,time,dt){
  const nf=W._night||0;
  for(const f of W.flowers)f.rotation.z=Math.sin(time*1.6+f.userData.sway)*.09;
  for(const l of W.lanterns){const k=.75+Math.sin(time*3+l.userData.ph)*.25;
    l.userData.light.intensity=(.72+nf*.95)*k;
    if(l.userData.halo)l.userData.halo.material.opacity=(.10+nf*.52)*k;}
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
  // chimney smoke loop
  for(const s of W.smoke){const u=s.userData;u.t+=dt*.22;if(u.t>1)u.t-=1;
    const k=u.t;s.position.y=3.15+k*1.4+Math.sin(k*8)*.06;s.position.x=-2.05+Math.sin(k*5)*.18;s.position.z=-2.2+Math.cos(k*4)*.12;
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
