// ============ Procedural cozy chibi hamster rig v4 (three.js) ============
// Japanese kawaii clay-figurine style: oversized round head, big glossy eyes
// with catch-lights, soft blush, tiny "w" mouth, compact body and stubby limbs.
// Feet rest at local y = 0 (root.position.y = ground height); every facial
// feature, paw, foot and tail sits ON / proud of the surface (see hamsterMath.js).

import * as THREE from 'three';
import {
  HEAD, BODY, FEET, EYES, MUZZLE, NOSE, MOUTH, CHEEKS, BLUSH, EARS, PAWS, TAIL, RIG_SCALE,
} from './hamsterMath.js';
import {
  clay, ell, chibiEye, chibiBlush, chibiNose, chibiMouth, chibiArm, chibiFoot, roundEar,
} from './chibi.js';

export { RIG_SCALE };

const C = {
  fur: 0xee9f55, furDark: 0xe28a40, cream: 0xfff6e8, pink: 0xffb3c6, pinkDeep: 0xff8fab,
  earIn: 0xffb3c2, nose: 0xe06e8c, eye: 0x2a1d1c, cheek: 0xff8fa6, white: 0xffffff,
};

export function buildHamster() {
  const root = new THREE.Group();          // world placement + hop/lean live here
  const bodyPivot = new THREE.Group();     // breathing / bounce squash
  root.add(bodyPivot);

  // ---------- BODY: compact pear (bottom just kisses the ground) ----------
  const body = ell(bodyPivot, 0, BODY.y, 0, BODY.rx, BODY.ry, BODY.rz, C.fur, { rough: .88 });
  body.receiveShadow = true;
  // cream belly patch (proud of the body front)
  ell(bodyPivot, 0, BODY.y - .07, .31, .25, .26, .16, C.cream, { rough: .92, cast: false });

  // ---------- HEAD: big round chibi head ----------
  const head = new THREE.Group(); head.position.set(0, HEAD.y, 0); bodyPivot.add(head);
  const headM = ell(head, 0, 0, 0, HEAD.rx, HEAD.ry, HEAD.rz, C.fur, { rough: .88 });
  headM.receiveShadow = true;

  // chubby cream cheek puffs (also used for chewing squash in the 'eat' action)
  const cheekL = ell(head, CHEEKS[0].x, CHEEKS[0].y, CHEEKS[0].z, .14, .11, .10, C.cream, { rough: .9 });
  const cheekR = ell(head, CHEEKS[1].x, CHEEKS[1].y, CHEEKS[1].z, .14, .11, .10, C.cream, { rough: .9 });

  // soft blush patches on the cheeks
  const blushL = chibiBlush(head, BLUSH[0].x, BLUSH[0].y, BLUSH[0].z, { rx: .095, ry: .06, color: C.cheek, opacity: .62 });
  const blushR = chibiBlush(head, BLUSH[1].x, BLUSH[1].y, BLUSH[1].z, { rx: .095, ry: .06, color: C.cheek, opacity: .62 });

  // muzzle + tiny nose + "w" mouth
  ell(head, MUZZLE.x, MUZZLE.y, MUZZLE.z, .20, .14, .12, C.cream, { rough: .9 });
  chibiNose(head, NOSE.x, NOSE.y, NOSE.z, { color: C.nose, s: .044 });
  const mouth = chibiMouth(head, MOUTH.x, MOUTH.y, MOUTH.z, { s: .05, color: 0x9c5560, style: 'w' });

  // tiny whiskers (two per side)
  const whiskerMat = clay(0xb07a55, { rough: .8 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const w = new THREE.Mesh(new THREE.CapsuleGeometry(.006, .13, 4, 6), whiskerMat);
      w.position.set(s * (.47 + i * .012), -.09 + (i ? -.035 : .025), .43 - i * .035);
      w.rotation.z = s * (Math.PI / 2 - (i ? -.22 : .16));
      w.rotation.y = s * -.35;
      head.add(w);
    }
  }

  // ---------- BIG GLOSSY CHIBI EYES ----------
  const eyeL = chibiEye(head, EYES[0].x, EYES[0].y, EYES[0].z, { r: .12, color: C.eye });
  const eyeR = chibiEye(head, EYES[1].x, EYES[1].y, EYES[1].z, { r: .12, color: C.eye });

  // ---------- ROUND EARS on top of the head ----------
  const earL = roundEar(head, EARS[0].x, EARS[0].y, EARS[0].z, { color: C.furDark, inner: C.earIn, r: .15, depth: .075 });
  const earR = roundEar(head, EARS[1].x, EARS[1].y, EARS[1].z, { color: C.furDark, inner: C.earIn, r: .15, depth: .075 });

  // ---------- TINY ARMS ----------
  const pawL = chibiArm(bodyPivot, PAWS[0].x, PAWS[0].y, PAWS[0].z, { color: C.furDark, hand: C.cream, armR: .05, armLen: .1, handR: .065 });
  const pawR = chibiArm(bodyPivot, PAWS[1].x, PAWS[1].y, PAWS[1].z, { color: C.furDark, hand: C.cream, armR: .05, armLen: .1, handR: .065 });

  // ---------- TINY FEET: bottom exactly at local y = 0 ----------
  const footL = chibiFoot(bodyPivot, FEET[0].x, FEET[0].y, FEET[0].z, { color: C.furDark, rx: .13, ry: .075, rz: .16 });
  const footR = chibiFoot(bodyPivot, FEET[1].x, FEET[1].y, FEET[1].z, { color: C.furDark, rx: .13, ry: .075, rz: .16 });

  // ---------- TAIL pom-pom (sticking out behind) ----------
  const tail = ell(bodyPivot, TAIL.x, TAIL.y, TAIL.z, .095, .095, .095, C.cream, { rough: .95 });

  // ---------- ACCESSORIES (toggled by season / birthday) ----------
  const scarf = new THREE.Group(); scarf.visible = false; bodyPivot.add(scarf);
  const scarfMat = clay(0xf27f90, { rough: .9 });
  const scarfWrap = new THREE.Mesh(new THREE.TorusGeometry(.42, .075, 12, 28), scarfMat);
  scarfWrap.rotation.x = Math.PI / 2; scarfWrap.scale.set(1, 1, .95); scarfWrap.position.set(0, .70, .02); scarfWrap.castShadow = true; scarf.add(scarfWrap);
  const scarfEnd = new THREE.Group(); scarfEnd.position.set(.22, .67, .38); scarfEnd.rotation.set(.14, 0, .14); scarf.add(scarfEnd);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(.15, .3, .05), scarfMat); flap.position.y = -.15; flap.castShadow = true; scarfEnd.add(flap);
  const flapTip = new THREE.Mesh(new THREE.BoxGeometry(.16, .06, .055), clay(0xfff1e0, { rough: .95 })); flapTip.position.y = -.30; scarfEnd.add(flapTip);
  const flapStripe = new THREE.Mesh(new THREE.BoxGeometry(.155, .032, .055), clay(0xfff1e0, { rough: .95 })); flapStripe.position.y = -.13; scarfEnd.add(flapStripe);
  // pastel striped party hat
  const hat = new THREE.Group(); hat.visible = false; hat.position.set(0, .54, -.02); hat.rotation.set(-.06, 0, .14); head.add(hat);
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(.21, .42, 24), clay(0x8fd9d2, { rough: .7 })); hatCone.position.y = .21; hatCone.castShadow = true; hat.add(hatCone);
  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(.21, .036, 10, 26), clay(0xfff1e0, { rough: .8 })); hatBrim.rotation.x = Math.PI / 2; hatBrim.position.y = .01; hat.add(hatBrim);
  const hatStr1 = new THREE.Mesh(new THREE.TorusGeometry(.14, .026, 10, 24), clay(0xfff1e0, { rough: .8 })); hatStr1.rotation.x = Math.PI / 2; hatStr1.position.y = .125; hat.add(hatStr1);
  const hatStr2 = new THREE.Mesh(new THREE.TorusGeometry(.08, .023, 10, 22), clay(0xffc3d4, { rough: .8 })); hatStr2.rotation.x = Math.PI / 2; hatStr2.position.y = .275; hat.add(hatStr2);
  const hatPom = new THREE.Mesh(new THREE.SphereGeometry(.065, 14, 12), clay(0xffd166, { rough: .8 })); hatPom.position.y = .46; hatPom.castShadow = true; hat.add(hatPom);

  // ---------- animation state machine ----------
  const S = {
    action: 'idle', t: 0, dur: 0, next: 'idle',
    blinkT: 1.4 + Math.random() * 2, blink: 0, lookX: 0, lookY: 0,
    breath: 0, hopY: 0, leanZ: 0, leanX: 0, squash: 1, sad: false,
  };
  function setAction(name, dur, next = 'idle') { S.action = name; S.t = 0; S.dur = dur; S.next = next; }
  function setSad(v) { S.sad = !!v; }
  function pawSign(p) { return p < .5 ? 1 : -1; }

  function update(dt, time) {
    S.t += dt; S.breath += dt;
    S.blinkT -= dt;
    if (S.blinkT <= 0) { S.blink = .14; S.blinkT = 1.6 + Math.random() * 2.8; }
    if (S.blink > 0) S.blink = Math.max(0, S.blink - dt * 7);
    let eyeClose = 0;
    earL.rotation.x = 0; earR.rotation.x = 0;
    earL.rotation.z = .35; earR.rotation.z = -.35;

    const p = S.dur ? Math.min(1, S.t / S.dur) : 0;
    let hop = 0, leanZ = 0, leanX = 0, squashY = 1, squashXZ = 1, headTiltX = 0, headTiltZ = 0;
    let pawLz = 0, pawRz = 0, pawLy = 0, pawRy = 0, pawLx = 0, pawRx = 0;

    switch (S.action) {
      case 'idle': {
        if (S.sad) {
          const b = Math.sin(time * 1.2);
          squashY = 1 + b * .02 - .04; squashXZ = 1.02 - b * .01;
          headTiltX = .2 + b * .03; headTiltZ = Math.sin(time * .5) * .04;
          earL.rotation.z = .62; earR.rotation.z = -.62; pawLz = .3; pawRz = -.3;
        } else {
          const b = Math.sin(time * 2.1);
          squashY = 1 + b * .028; squashXZ = 1 - b * .014;
          headTiltZ = Math.sin(time * .7) * .05; headTiltX = Math.sin(time * 1.3) * .02;
          pawLz = .12 + Math.sin(time * 2.1) * .06; pawRz = -.12 - Math.sin(time * 2.1) * .06;
        }
        break;
      }
      case 'groom': {
        const w = Math.sin(S.t * 7); eyeClose = .9;
        squashY = 1 + Math.sin(S.t * 7) * .045; squashXZ = 1 - Math.sin(S.t * 7) * .02;
        leanZ = w * .13; headTiltZ = Math.sin(S.t * 4) * .2; headTiltX = .14;
        pawLz = -.95 + w * .2; pawRz = -.95 - w * .2; hop = Math.abs(w) * .045;
        break;
      }
      case 'love': {
        const w = Math.sin(S.t * 3.4); eyeClose = .85;
        leanZ = w * .15; headTiltZ = w * .26; squashY = 1 + Math.sin(S.t * 6.8) * .025;
        pawLz = -1.15; pawRz = -1.15; hop = Math.abs(Math.sin(S.t * 1.7)) * .03;
        break;
      }
      case 'sad': {
        const b = Math.sin(time * 1.4);
        headTiltX = .24 + b * .02; squashY = .96 + b * .015; squashXZ = 1.03;
        earL.rotation.z = .6; earR.rotation.z = -.6; pawLz = .3; pawRz = -.3;
        break;
      }
      case 'cheer': {
        const j = Math.abs(Math.sin(p * Math.PI * 2));
        hop = j * .42; squashY = 1 + (1 - j) * .08 - (j * .06); squashXZ = 1 + (j * .04);
        pawLz = -2.4 * j; pawRz = -2.4 * j; headTiltX = -.18 * j;
        break;
      }
      case 'notice': {
        const e = Math.sin(p * Math.PI);
        hop = e * .34; squashY = 1 + e * .18; squashXZ = 1 - e * .1;
        headTiltX = -.25 * e; pawLz = -1.6 * e; pawRz = -1.6 * e;
        break;
      }
      case 'wave': {
        const w = Math.sin(S.t * 14) * .9;
        pawRz = -2.3 + w * .7; pawRy = .25; headTiltZ = .18 * Math.sin(S.t * 6);
        squashY = 1 + Math.sin(S.t * 4) * .03;
        break;
      }
      case 'hop': {
        const j = Math.abs(Math.sin(p * Math.PI * 3));
        hop = j * .26; squashY = 1 + (p < .5 ? j : .99 - j) * .1; squashXZ = 1 - (p < .5 ? j : .99 - j) * .06;
        pawLz = -1.2 * pawSign(p); pawRz = -1.2 * pawSign(p); headTiltX = -.12 * j;
        break;
      }
      case 'blush': {
        const e = Math.sin(Math.min(1, p * 1.4) * Math.PI * .5);
        pawLx = 0; pawLy = .34 * e; pawRy = .34 * e; pawLz = -1.9 * e; pawRz = -1.9 * e;
        headTiltX = .28 * e; leanZ = Math.sin(S.t * 9) * .05 * e; squashY = 1 - .05 * e;
        break;
      }
      case 'eat': {
        const chew = Math.abs(Math.sin(S.t * 10));
        pawLy = .5; pawRy = .5; pawLz = -2.1 - chew * .25; pawRz = -2.1 - chew * .25;
        headTiltX = .34; squashY = 1 + chew * .03;
        cheekL.scale.set(.14 * (1 + chew * .28), .11 * (1 + chew * .28), .10 * (1 + chew * .28));
        cheekR.scale.set(.14 * (1 + chew * .28), .11 * (1 + chew * .28), .10 * (1 + chew * .28));
        break;
      }
      case 'wash': {
        const w = Math.sin(S.t * 9), w2 = Math.cos(S.t * 9);
        pawLy = .45; pawRy = .45; pawLz = -2.0 + w * .5; pawRz = -2.0 + w2 * .5;
        headTiltX = .18 + Math.sin(S.t * 9) * .06; earL.rotation.x = Math.sin(S.t * 9) * .2; earR.rotation.x = -Math.sin(S.t * 9) * .2;
        break;
      }
      case 'dance': {
        const d = S.t * 10;
        hop = Math.abs(Math.sin(d)) * .2; leanZ = Math.sin(d) * .3; leanX = Math.cos(d * .5) * .12;
        pawLz = -2.2 + Math.sin(d) * .7; pawRz = -2.2 - Math.sin(d) * .7;
        headTiltZ = Math.sin(d) * .28; squashY = 1 + Math.abs(Math.sin(d)) * .08;
        break;
      }
      case 'hug': {
        const e = Math.sin(Math.min(1, p * 1.3) * Math.PI * .5);
        pawLz = -1.25 * e; pawRz = -1.25 * e; pawLy = .18 * e; pawRy = .18 * e;
        headTiltX = .2 * e; squashY = 1 - .04 * e; hop = Math.sin(S.t * 3) * .02;
        break;
      }
      case 'walk': {
        const w = S.t * 11;
        hop = Math.abs(Math.sin(w)) * .045; leanZ = Math.sin(w) * .09; leanX = Math.sin(w * .5) * .05;
        pawLz = .18 + Math.sin(w) * .75; pawRz = -.18 - Math.sin(w) * .75;
        headTiltZ = Math.sin(w) * .06; squashY = 1 + Math.abs(Math.sin(w)) * .03;
        break;
      }
      case 'sleepy': {
        const b = Math.sin(time * 1.1); squashY = 1 + b * .05; headTiltX = .28 + b * .06;
        break;
      }
    }
    if (S.action !== 'eat') {
      cheekL.scale.set(.14, .11, .10);
      cheekR.scale.set(.14, .11, .10);
    }

    if (S.action === 'idle' && !S.sad) {
      const tw = Math.pow(Math.max(0, Math.sin(time * 1.13 + .4)), 14);
      earL.rotation.z -= .22 * tw; earR.rotation.z += .3 * tw; earL.rotation.x = .16 * tw;
    }
    tail.rotation.x = -.25 + Math.sin(time * 4.6) * .14;
    tail.position.y = TAIL.y + Math.sin(time * 4.6) * .012;
    tail.rotation.z = Math.sin(time * 2.3) * .1;
    mouth.scale.y = 1 + (S.action === 'eat' ? Math.abs(Math.sin(S.t * 10)) * .35 : 0);

    if (S.dur && S.t >= S.dur) { const n = S.next; setAction(n, 0); }

    const lidY = 1 - Math.max(S.blink * .95, eyeClose);
    eyeL.scale.y = lidY; eyeR.scale.y = lidY;

    // apply to rig
    bodyPivot.position.y = hop;
    bodyPivot.rotation.z = leanZ; bodyPivot.rotation.x = leanX;
    bodyPivot.scale.set(squashXZ, squashY, squashXZ);
    head.rotation.x = headTiltX; head.rotation.z = headTiltZ;
    head.position.x = S.lookX * .06; head.position.y = HEAD.y + S.lookY * .03;
    eyeL.position.x = EYES[0].x + S.lookX * .02; eyeR.position.x = EYES[1].x + S.lookX * .02;
    pawL.rotation.z = pawLz; pawR.rotation.z = pawRz;
    pawL.position.y = PAWS[0].y + pawLy; pawR.position.y = PAWS[1].y + pawRy;
    pawL.rotation.x = pawLx; pawR.rotation.x = pawRx;
    if (!['wave', 'blush', 'eat', 'wash', 'dance', 'hug', 'groom', 'love', 'cheer'].includes(S.action)) {
      pawL.position.y = PAWS[0].y + Math.sin(time * 2.1) * .01;
    }
    for (let i = 0; i < zzz.length; i++) {
      const sp = zzz[i];
      if (S.action === 'sleepy') {
        const ph = (time * .5 + i * .34) % 1;
        sp.position.set(.38 + ph * .28, 1.8 + ph * .85, -.05);
        sp.scale.setScalar(.16 + ph * .3);
        sp.material.opacity = Math.sin(ph * Math.PI) * .85;
      } else if (sp.material.opacity > 0) { sp.material.opacity = 0; sp.scale.setScalar(.01); }
    }
  }

  function lookAt(nx, ny) { S.lookX += (nx - S.lookX) * .2; S.lookY += (ny - S.lookY) * .2; }

  // ---------- sleep ZZZ sprites ----------
  const zTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.font = 'bold 44px Comfortaa, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(150,130,220,.9)'; x.fillText('z', 36, 34); return new THREE.CanvasTexture(c);
  })();
  const zzz = [];
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false, opacity: 0 }));
    sp.scale.setScalar(.01); root.add(sp); zzz.push(sp);
  }

  function setAccessory(a) {
    if (!a) return;
    if (a.scarf != null) scarf.visible = !!a.scarf;
    if (a.hat != null) hat.visible = !!a.hat;
  }

  const api = { root, bodyPivot, head, setAction, setSad, update, lookAt, setAccessory, state: S, sleeping: false, get action() { return S.action; } };
  return api;
}
