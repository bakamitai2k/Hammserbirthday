// ============ Cozy diorama world (three.js) ============
// Miniature island: house, bed, wheel, table+cake, plants, lanterns, rug, gifts, balloons.

import * as THREE from 'three';

export const PAL={cream:0xfff6e8,milk:0xfffdf7,pink:0xffb6c9,pinkDeep:0xff8fab,peach:0xffd9c0,lav:0xcdb4f6,mint:0xbde5d3,yellow:0xffe9a8,wood:0xd9a066,woodDark:0xb97f4a,leaf:0x8fd08a,leafDark:0x6cb86f};

function M(color,{rough=.9,metal=0,flat=false,transparent=false,opacity=1,emissive=0x000000,emissiveIntensity=0}={}){
  return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,flatShading:flat,transparent,opacity,emissive,emissiveIntensity});
}
const shadow=(m)=>{m.castShadow=true;m.receiveShadow=true;return m;};

// ---------- builders ----------
function buildGround(){
  const g=new THREE.Group();
  // rounded diorama island (cylinder w/ soft top)
  const base=shadow(new THREE.Mesh(new THREE.CylinderGeometry(6.4,5.9,1.5,48),M(0xe8b98a,{rough:1})));
  base.position.y=-.75; g.add(base);
  const grass=shadow(new THREE.Mesh(new THREE.CylinderGeometry(6.4,6.4,.5,48),M(0xa9dc9a,{rough:1})));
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
    cg.position.set(Math.cos(a)*.16,.5,Math.sin(a)*.16);
    cg.userData={flame,glow,on:false};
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
  const b=shadow(new THREE.Mesh(new THREE.SphereGeometry(.3,20,16),new THREE.MeshStandardMaterial({color,roughness:.35,metalness:.15})));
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
  const light=new THREE.PointLight(0xffd98a,.7,2.6);light.position.y=0;lampG.add(light);
  lampG.position.set(.36,.98,0); g.add(lampG);
  g.userData={lamp:lampG,light,ph:Math.random()*6.28};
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
      g.userData.bulbs=g.userData.bulbs||[];g.userData.bulbs.push({m:b.material,ph:i*.7+s*2});}
  }
  return g;
}

function buildFence(){
  const g=new THREE.Group();
  for(let i=0;i<14;i++){const a=Math.PI*.55+i/13*Math.PI*.95;
    const p=new THREE.Group();
    const post=shadow(new THREE.Mesh(new THREE.CapsuleGeometry(.05,.42,4,8),M(PAL.milk,{rough:.9})));
    post.position.y=.75;p.add(post);
    p.position.set(Math.cos(a)*6.05,.28,Math.sin(a)*6.05);p.lookAt(0,.75,0);g.add(p);}
  // rails
  const rail=new THREE.Mesh(new THREE.TorusGeometry(6.02,.03,6,48,Math.PI*.95),M(PAL.milk,{rough:.9}));
  rail.rotation.x=Math.PI/2;rail.rotation.z=Math.PI*.55+.1;rail.position.y=.85;g.add(rail);
  const rail2=rail.clone();rail2.position.y=.62;g.add(rail2);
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
    this.texs={heart:mk('💗'),star:mk('⭐'),note:mk('🎵'),spark:mk('✨')};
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

// ---------- assemble world ----------
export function buildWorld(scene){
  const W={flowers:[],lanterns:[],balloons:[],lights:null,wheel:null,smoke:null};
  scene.add(buildGround());
  const house=buildHouse();house.position.set(-2.6,-.35,-1.8);scene.add(house);
  const tree=buildTree();tree.position.set(3.9,.5,-2.6);scene.add(tree);
  const tree2=buildTree();tree2.scale.setScalar(.75);tree2.position.set(-4.6,.5,1.6);scene.add(tree2);
  W.wheel=buildWheel();W.wheel.position.set(3.4,.5,.9);W.wheel.rotation.y=-.5;scene.add(W.wheel);
  const bed=buildBed();bed.position.set(-4.3,.26,-.1);bed.rotation.y=.9;scene.add(bed);
  W.lights=buildStringLights();scene.add(W.lights);
  scene.add(buildFence());

  // flowers scattered
  for(let i=0;i<26;i++){const a=Math.random()*6.28,r=3+Math.random()*2.9;
    const f=buildFlower([PAL.pink,PAL.yellow,PAL.lav,PAL.mint][i%4]);
    f.position.set(Math.cos(a)*r,.5,Math.sin(a)*r);f.scale.setScalar(.7+Math.random()*.6);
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
  for(const f of W.flowers)f.rotation.z=Math.sin(time*1.6+f.userData.sway)*.09;
  for(const l of W.lanterns){const k=.75+Math.sin(time*3+l.userData.ph)*.25;l.userData.light.intensity=.7*k;}
  if(W.lights)for(const b of W.lights.userData.bulbs)b.m.color.offsetHSL(0,0,Math.sin(time*4+b.ph)*.02);
  if(W.wheel)W.wheel.userData.wheel.rotation.z-=dt*.6;
  for(const b of W.balloons){b.position.y=b.userData.baseY+Math.sin(time*1.2+b.userData.ph)*.08;b.rotation.z=Math.sin(time*.9+b.userData.ph)*.05;}
  // chimney smoke loop
  for(const s of W.smoke){const u=s.userData;u.t+=dt*.22;if(u.t>1)u.t-=1;
    const k=u.t;s.position.y=3.15+k*1.4+Math.sin(k*8)*.06;s.position.x=-2.05+Math.sin(k*5)*.18;s.position.z=-2.2+Math.cos(k*4)*.12;
    s.scale.setScalar(.25+k*.7);s.material.opacity=Math.max(0,(1-k)*.5)*k*4*(k<.25?k*4:1);}
}
