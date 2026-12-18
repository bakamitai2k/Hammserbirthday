// ============ Procedural cozy hamster rig (three.js) ============
// Code-built for full animation control: breathing, blink, hop, wave, eat, dance, hug.
// Soft blobby toy proportions; fluffy fur via shell + fur-tuft sprites.

import * as THREE from 'three';

const C = {
  fur:0xf6c98f, furDark:0xeab173, cream:0xfff4e2, pink:0xffb3c6, pinkDeep:0xff8fab,
  earIn:0xf7a8bb, nose:0xe87f9d, eye:0x4a3230, cheek:0xffc9d4, white:0xffffff,
};

function mat(color,{rough=.85,metal=0,flatShading=false,transparent=false,opacity=1}={}){
  return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,flatShading,transparent,opacity,envMapIntensity:rough<.55?1.15:.62});
}

// squish a geometry to toy proportions
function squish(g,sx,sy,sz){ g.scale(sx,sy,sz); return g; }

export function buildHamster(){
  const root=new THREE.Group();          // world placement + hop/lean live here
  const bodyPivot=new THREE.Group();     // breathing / bounce squash
  root.add(bodyPivot);

  // ---------- BODY: plump teardrop ----------
  const bodyGeo=squish(new THREE.SphereGeometry(.62,40,34),1,.98,1.06);
  const body=new THREE.Mesh(bodyGeo,mat(C.fur,{rough:.9}));
  body.position.y=.6; body.castShadow=true;
  bodyPivot.add(body);

  // cream belly
  const belly=new THREE.Mesh(squish(new THREE.SphereGeometry(.44,32,28),1,1.05,.72),mat(C.cream,{rough:.95}));
  belly.position.set(0,.5,.36); bodyPivot.add(belly);

  // ---------- HEAD: merged into upper body but separate pivot for tilt ----------
    // neck so the head never sinks into the body
  const neck=new THREE.Mesh(squish(new THREE.CylinderGeometry(.3,.46,.66,24),1,1,1),mat(C.fur,{rough:.9}));
  neck.position.set(0,1.0,-.02);neck.castShadow=true;bodyPivot.add(neck);
  const head=new THREE.Group(); head.position.set(0,1.46,0); bodyPivot.add(head);

  const headGeo=squish(new THREE.SphereGeometry(.5,40,34),1.04,.96,1);
  const headM=new THREE.Mesh(headGeo,mat(C.fur,{rough:.9})); headM.castShadow=true; head.add(headM);

  // chubby cheeks
  const cheekGeo=squish(new THREE.SphereGeometry(.2,24,20),1.05,.95,1);
  const cheekMat=mat(0xf9d3a4,{rough:.92});
  const cheekL=new THREE.Mesh(cheekGeo,cheekMat); cheekL.position.set(-.3,-.02,.31); head.add(cheekL);
  const cheekR=cheekL.clone(); cheekR.position.x=.3; head.add(cheekR);

  // blush patches (slightly protruding pink)
  const blushGeo=squish(new THREE.SphereGeometry(.1,16,12),1,.75,.4);
  const blushMat=mat(C.pink,{rough:1,transparent:true,opacity:.75});
  const blushL=new THREE.Mesh(blushGeo,blushMat); blushL.position.set(-.33,.05,.37); head.add(blushL);
  const blushR=blushL.clone(); blushR.position.x=.33; head.add(blushR);

  // muzzle
  const muzzle=new THREE.Mesh(squish(new THREE.SphereGeometry(.13,20,16),1.2,.9,.85),mat(C.cream,{rough:.9}));
  muzzle.position.set(0,-.12,.42); head.add(muzzle);

  // nose
  const nose=new THREE.Mesh(squish(new THREE.SphereGeometry(.045,16,12),1.3,1,.9),mat(C.nose,{rough:.5}));
  nose.position.set(0,-.06,.52); head.add(nose);

  // mouth: small torus arc
  const mouth=new THREE.Mesh(new THREE.TorusGeometry(.055,.014,10,20,Math.PI),mat(0xb96a7f,{rough:.6}));
  mouth.rotation.x=Math.PI; mouth.rotation.z=Math.PI; mouth.position.set(0,-.135,.5); head.add(mouth);

  // ---------- EYES with pupils + highlight (blink via lid scale) ----------
  function makeEye(x){
    const g=new THREE.Group();
    const white=new THREE.Mesh(squish(new THREE.SphereGeometry(.105,24,20),1,1.1,.7),mat(C.white,{rough:.3}));
    const pupil=new THREE.Mesh(squish(new THREE.SphereGeometry(.068,20,16),1,1.15,.6),mat(C.eye,{rough:.25}));
    pupil.position.set(0,0,.055);
    const hi=new THREE.Mesh(new THREE.SphereGeometry(.024,12,10),new THREE.MeshBasicMaterial({color:0xffffff}));
    hi.position.set(-.022,.03,.09);
    const hi2=new THREE.Mesh(new THREE.SphereGeometry(.012,10,8),new THREE.MeshBasicMaterial({color:0xffffff}));
    hi2.position.set(.03,-.02,.09);
    g.add(white,pupil,hi,hi2);
    g.position.set(x,.05,.4);
    return g;
  }
  const eyeL=makeEye(-.17),eyeR=makeEye(.17); head.add(eyeL,eyeR);

  // ---------- EARS ----------
  function makeEar(x){
    const g=new THREE.Group();
    const outer=new THREE.Mesh(squish(new THREE.SphereGeometry(.14,20,16),1,.95,.55),mat(C.furDark,{rough:.9}));
    const inner=new THREE.Mesh(squish(new THREE.SphereGeometry(.085,16,12),1,.95,.5),mat(C.earIn,{rough:.95}));
    inner.position.z=.05; g.add(outer,inner);
    g.position.set(x,.44,-.02); g.rotation.z=x>0?-.35:.35; g.rotation.y=x>0?-.25:.25;
    return g;
  }
  const earL=makeEar(-.26),earR=makeEar(.26); head.add(earL,earR);

  // ---------- PAWS ----------
  const pawMat=mat(C.furDark,{rough:.9});
  function makePaw(x,z){
    const g=new THREE.Group();
    const arm=new THREE.Mesh(squish(new THREE.CapsuleGeometry(.06,.14,8,12),1,1,1),pawMat);
    arm.castShadow=true;
    const hand=new THREE.Mesh(squish(new THREE.SphereGeometry(.075,16,12),1,.9,1.1),mat(C.cream,{rough:.9}));
    hand.position.y=-.13; g.add(arm,hand);
    g.position.set(x,.5,z); return g;
  }
  const pawL=makePaw(-.42,.28),pawR=makePaw(.42,.28); bodyPivot.add(pawL,pawR);

  // feet
  function makeFoot(x){
    const f=new THREE.Mesh(squish(new THREE.SphereGeometry(.13,18,14),1.1,.6,1.4),mat(C.furDark,{rough:.9}));
    f.position.set(x,.07,.28); f.castShadow=true; return f;
  }
  const footL=makeFoot(-.22),footR=makeFoot(.22); bodyPivot.add(footL,footR);

  // ---------- TAIL pom-pom ----------
  const tail=new THREE.Mesh(squish(new THREE.SphereGeometry(.115,16,12),1,1,1),mat(C.cream,{rough:.95}));
  tail.position.set(0,.42,-.6); tail.castShadow=true; bodyPivot.add(tail);

  // ---------- ACCESSORIES (toggled by season / birthday) ----------
  // cozy knitted scarf
  const scarf=new THREE.Group(); scarf.visible=false; bodyPivot.add(scarf);
  const scarfMat=mat(0xf27f90,{rough:.92});
  const scarfWrap=new THREE.Mesh(new THREE.TorusGeometry(.39,.095,12,28),scarfMat);
  scarfWrap.rotation.x=Math.PI/2; scarfWrap.scale.set(1,1,.85); scarfWrap.position.set(0,1.12,0); scarfWrap.castShadow=true; scarf.add(scarfWrap);
  const scarfEnd=new THREE.Group(); scarfEnd.position.set(.22,1.07,.34); scarfEnd.rotation.set(.18,0,.14); scarf.add(scarfEnd);
  const flap=new THREE.Mesh(new THREE.BoxGeometry(.17,.36,.055),scarfMat); flap.position.y=-.18; flap.castShadow=true; scarfEnd.add(flap);
  const flapTip=new THREE.Mesh(new THREE.BoxGeometry(.18,.065,.06),mat(0xfff1e0,{rough:.95})); flapTip.position.y=-.36; scarfEnd.add(flapTip);
  const flapStripe=new THREE.Mesh(new THREE.BoxGeometry(.175,.035,.06),mat(0xfff1e0,{rough:.95})); flapStripe.position.y=-.16; scarfEnd.add(flapStripe);
  // pastel striped party hat
  const hat=new THREE.Group(); hat.visible=false; hat.position.set(0,.44,-.02); hat.rotation.set(-.06,0,.16); head.add(hat);
  const hatCone=new THREE.Mesh(new THREE.ConeGeometry(.25,.48,24),mat(0x8fd9d2,{rough:.7})); hatCone.position.y=.24; hatCone.castShadow=true; hat.add(hatCone);
  const hatBrim=new THREE.Mesh(new THREE.TorusGeometry(.25,.04,10,26),mat(0xfff1e0,{rough:.8})); hatBrim.rotation.x=Math.PI/2; hatBrim.position.y=.01; hat.add(hatBrim);
  const hatStr1=new THREE.Mesh(new THREE.TorusGeometry(.165,.03,10,24),mat(0xfff1e0,{rough:.8})); hatStr1.rotation.x=Math.PI/2; hatStr1.position.y=.14; hat.add(hatStr1);
  const hatStr2=new THREE.Mesh(new THREE.TorusGeometry(.095,.026,10,22),mat(0xffc3d4,{rough:.8})); hatStr2.rotation.x=Math.PI/2; hatStr2.position.y=.31; hat.add(hatStr2);
  const hatPom=new THREE.Mesh(new THREE.SphereGeometry(.075,14,12),mat(0xffd166,{rough:.8})); hatPom.position.y=.52; hatPom.castShadow=true; hat.add(hatPom);

  // ---------- FLUFF: shell + tufts ----------
  // fur-tuft sprite texture — small, soft, subtle (no big white blobs)
  const tuftTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
    const g=x.createRadialGradient(32,36,2,32,32,28);
    g.addColorStop(0,'rgba(238,190,138,.5)');g.addColorStop(.7,'rgba(238,190,138,.18)');g.addColorStop(1,'rgba(238,190,138,0)');
    x.fillStyle=g;x.beginPath();for(let i=0;i<9;i++){const a=-Math.PI/2+i/9*Math.PI*2;const r=i%2?16:27;x.lineTo(32+Math.cos(a)*r,36+Math.sin(a)*r*.9);}x.closePath();x.fill();
    const t=new THREE.CanvasTexture(c);return t;})();
  const tuftMat=new THREE.SpriteMaterial({map:tuftTex,transparent:true,depthWrite:false,opacity:.5});
  const fluff=new THREE.Group(); bodyPivot.add(fluff);
  for(let i=0;i<18;i++){
    const s=new THREE.Sprite(tuftMat.clone());
    const a=Math.random()*Math.PI*2, r=.44+Math.random()*.1, y=.3+Math.random()*.9;
    s.position.set(Math.cos(a)*r,y,Math.sin(a)*r*.9);
    const sc=.16+Math.random()*.1; s.scale.set(sc,sc,1);
    s.userData={a,r:r+.02,y,ph:Math.random()*6.28};
    fluff.add(s);
  }

  // ---------- animation state machine ----------
  const S={
    action:'idle', t:0, dur:0, next:'idle',
    blinkT:1.4+Math.random()*2, blink:0, lookX:0, lookY:0,
    breath:0, hopY:0, leanZ:0, leanX:0, squash:1, sad:false,
  };

  function setAction(name,dur,next='idle'){ S.action=name; S.t=0; S.dur=dur; S.next=next; }
  function setSad(v){ S.sad=!!v; }

  const _v=new THREE.Vector3();
  function update(dt,time){
    S.t+=dt; S.breath+=dt;
    // ---- blink scheduler
    S.blinkT-=dt;
    if(S.blinkT<=0){S.blink=.14;S.blinkT=1.6+Math.random()*2.8;}
    if(S.blink>0)S.blink=Math.max(0,S.blink-dt*7);
    let eyeClose=0;
    // ears return to their resting pose every frame (wash/sad/animation may tilt them)
    earL.rotation.x=0; earR.rotation.x=0;
    earL.rotation.z=.35; earR.rotation.z=-.35;

    // ---- action progress
    const p=S.dur?Math.min(1,S.t/S.dur):0;
    let hop=0,leanZ=0,leanX=0,squashY=1,squashXZ=1,headTiltX=0,headTiltZ=0;
    let pawLz=0,pawRz=0,pawLy=0,pawRy=0,pawLx=0,pawRx=0;

    switch(S.action){
      case 'idle':{
        if(S.sad){ // droopy little hamster when needs are low
          const b=Math.sin(time*1.2);
          squashY=1+b*.02-.04; squashXZ=1.02-b*.01;
          headTiltX=.2+b*.03; headTiltZ=Math.sin(time*.5)*.04;
          earL.rotation.z=.62; earR.rotation.z=-.62;
          pawLz=.3; pawRz=-.3;
        }else{
          const b=Math.sin(time*2.1);
          squashY=1+b*.028; squashXZ=1-b*.014;
          headTiltZ=Math.sin(time*.7)*.05; headTiltX=Math.sin(time*1.3)*.02;
          pawLz=.12+Math.sin(time*2.1)*.06; pawRz=-.12-Math.sin(time*2.1)*.06;
        }
        break;}
      case 'groom':{ // being brushed: blissful wiggle with closed eyes
        const w=Math.sin(S.t*7);
        eyeClose=.9;
        squashY=1+Math.sin(S.t*7)*.045; squashXZ=1-Math.sin(S.t*7)*.02;
        leanZ=w*.13; headTiltZ=Math.sin(S.t*4)*.2; headTiltX=.14;
        pawLz=-.95+w*.2; pawRz=-.95-w*.2; hop=Math.abs(w)*.045;
        break;}
      case 'love':{ // blissful sway, eyes closed, paws clasped
        const w=Math.sin(S.t*3.4);
        eyeClose=.85;
        leanZ=w*.15; headTiltZ=w*.26; squashY=1+Math.sin(S.t*6.8)*.025;
        pawLz=-1.15; pawRz=-1.15; hop=Math.abs(Math.sin(S.t*1.7))*.03;
        break;}
      case 'sad':{ // short droop used when something goes wrong
        const b=Math.sin(time*1.4);
        headTiltX=.24+b*.02; squashY=.96+b*.015; squashXZ=1.03;
        earL.rotation.z=.6; earR.rotation.z=-.6; pawLz=.3; pawRz=-.3;
        break;}
      case 'cheer':{ // big happy jump with both paws up
        const j=Math.abs(Math.sin(p*Math.PI*2));
        hop=j*.42; squashY=1+(1-j)*.08-(j*.06); squashXZ=1+(j*.04);
        pawLz=-2.4*j; pawRz=-2.4*j; headTiltX=-.18*j;
        break;}
      case 'notice':{ // spots the player: quick pop + look around
        const e=Math.sin(p*Math.PI);
        hop=e*.34; squashY=1+e*.18;squashXZ=1-e*.1;
        headTiltX=-.25*e; pawLz=-1.6*e; pawRz=-1.6*e;
        break;}
      case 'wave':{ // greet: wave one paw
        const w=Math.sin(S.t*14)*.9;
        pawRz=-2.3+w*.7; pawRy=.25; headTiltZ=.18*Math.sin(S.t*6);
        squashY=1+Math.sin(S.t*4)*.03;
        break;}
      case 'hop':{ // joyful little jumps
        const j=Math.abs(Math.sin(p*Math.PI*3));
        hop=j*.26; squashY=1+(p<.5?j:.99-j)*.1;squashXZ=1-(p<.5?j:.99-j)*.06;
        pawLz=-1.2*pawSign(p);pawRz=-1.2*pawSign(p);headTiltX=-.12*j;
        break;}
      case 'blush':{ // covers cheeks shyly
        const e=Math.sin(Math.min(1,p*1.4)*Math.PI*.5);
        pawLx=0;pawLy=.34*e;pawRy=.34*e;pawLz=-1.9*e;pawRz=-1.9*e;
        headTiltX=.28*e; leanZ=Math.sin(S.t*9)*.05*e; squashY=1-.05*e;
        break;}
      case 'eat':{ // sits, paws to mouth, cheeks puff
        const chew=Math.abs(Math.sin(S.t*10));
        pawLy=.5;pawRy=.5;pawLz=-2.1-chew*.25;pawRz=-2.1-chew*.25;
        headTiltX=.34; squashY=1+chew*.03;
        cheekL.scale.setScalar(1+chew*.28); cheekR.scale.setScalar(1+chew*.28);
        break;}
      case 'wash':{ // face-washing ceremony
        const w=Math.sin(S.t*9),w2=Math.cos(S.t*9);
        pawLy=.45;pawRy=.45;pawLz=-2.0+w*.5;pawRz=-2.0+w2*.5;
        headTiltX=.18+Math.sin(S.t*9)*.06; earL.rotation.x=Math.sin(S.t*9)*.2;earR.rotation.x=-Math.sin(S.t*9)*.2;
        break;}
      case 'dance':{ // happy wiggly dance
        const d=S.t*10;
        hop=Math.abs(Math.sin(d))*.2; leanZ=Math.sin(d)*.3; leanX=Math.cos(d*.5)*.12;
        pawLz=-2.2+Math.sin(d)*.7;pawRz=-2.2-Math.sin(d)*.7;
        headTiltZ=Math.sin(d)*.28;squashY=1+Math.abs(Math.sin(d))*.08;
        break;}
      case 'hug':{ // hugs a little gift
        const e=Math.sin(Math.min(1,p*1.3)*Math.PI*.5);
        pawLz=-1.25*e;pawRz=-1.25*e;pawLy=.18*e;pawRy=.18*e;
        headTiltX=.2*e; squashY=1-.04*e; hop=Math.sin(S.t*3)*.02;
        break;}
      case 'walk':{ // toddling waddle (main.js drives position/rotation)
        const w=S.t*11;
        hop=Math.abs(Math.sin(w))*.045; leanZ=Math.sin(w)*.09; leanX=Math.sin(w*.5)*.05;
        pawLz=.18+Math.sin(w)*.75; pawRz=-.18-Math.sin(w)*.75;
        headTiltZ=Math.sin(w)*.06; squashY=1+Math.abs(Math.sin(w))*.03;
        break;}
      case 'sleepy':{
        const b=Math.sin(time*1.1);squashY=1+b*.05;headTiltX=.28+b*.06;
        break;}
    }
    if(S.action!=='eat'){cheekL.scale.setScalar(1);cheekR.scale.setScalar(1);}

    // playful ear twitch when relaxing + pom-pom tail wiggle
    if(S.action==='idle'&&!S.sad){
      const tw=Math.pow(Math.max(0,Math.sin(time*1.13+.4)),14);
      earL.rotation.z-=.22*tw; earR.rotation.z+=.3*tw; earL.rotation.x=.16*tw;
    }
    tail.rotation.x=-.25+Math.sin(time*4.6)*.14;
    tail.position.y=.42+Math.sin(time*4.6)*.012;
    tail.rotation.z=Math.sin(time*2.3)*.1;

    // ---- finish action
    if(S.dur&&S.t>=S.dur){const n=S.next;setAction(n,0);}

    // eyes: blink or happy closed
    const lidY=1-Math.max(S.blink*.95,eyeClose);
    eyeL.scale.y=lidY; eyeR.scale.y=lidY;

    // ---- apply to rig
    bodyPivot.position.y=hop;
    bodyPivot.rotation.z=leanZ; bodyPivot.rotation.x=leanX;
    bodyPivot.scale.set(squashXZ,squashY,squashXZ);
    head.rotation.x=headTiltX; head.rotation.z=headTiltZ;
    // look-at target (player gaze)
    head.position.x=S.lookX*.06; head.position.y=1.46+S.lookY*.03;
    eyeL.position.x=-.17+S.lookX*.02; eyeR.position.x=.17+S.lookX*.02;
    pawL.rotation.z=pawLz;pawR.rotation.z=pawRz;
    pawL.position.y=.5+pawLy;pawR.position.y=.5+pawRy;
    pawL.rotation.x=pawLx;pawR.rotation.x=pawRx;
    // idle paw sway when neutral
    if(!['wave','blush','eat','wash','dance','hug','groom','love','cheer'].includes(S.action)){pawL.position.y=.5+Math.sin(time*2.1)*.01;}
    // fluff breathing
    fluff.children.forEach(s=>{const u=s.userData;const k=1+Math.sin(time*3+u.ph)*.06;
      s.position.set(Math.cos(u.a)*u.r*k,u.y,Math.sin(u.a)*u.r*.9*k);});
    // ZZZ loop while sleepy
    for(let i=0;i<zzz.length;i++){const sp=zzz[i];
      if(S.action==='sleepy'){
        const ph=(time*.5+i*.34)%1;
        sp.position.set(.42+ph*.3,1.95+ph*.9,-.1);
        sp.scale.setScalar(.16+ph*.3);
        sp.material.opacity=Math.sin(ph*Math.PI)*.85;
      }else if(sp.material.opacity>0){sp.material.opacity=0;sp.scale.setScalar(.01);}
    }
  }
  function pawSign(p){return p<.5?1:-1;}

  // gaze toward a normalized point (screen-ish)
  function lookAt(nx,ny){S.lookX+=(nx-S.lookX)*.2;S.lookY+=(ny-S.lookY)*.2;}

  // ---------- sleep ZZZ sprites ----------
  const zTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
    x.font='bold 44px Comfortaa, sans-serif';x.textAlign='center';x.textBaseline='middle';
    x.fillStyle='rgba(150,130,220,.9)';x.fillText('z',36,34);return new THREE.CanvasTexture(c);})();
  const zzz=[];for(let i=0;i<3;i++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:zTex,transparent:true,depthWrite:false,opacity:0}));sp.scale.setScalar(.01);root.add(sp);zzz.push(sp);}

  function setAccessory(a){
    if(!a)return;
    if(a.scarf!=null)scarf.visible=!!a.scarf;
    if(a.hat!=null)hat.visible=!!a.hat;
  }

  const api={root,bodyPivot,head,setAction,setSad,update,lookAt,setAccessory,state:S,sleeping:false,
    get action(){return S.action;}};
  return api;
}
