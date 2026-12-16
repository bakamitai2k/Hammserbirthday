// ============ Hammy's Birthday World — orchestration ============
import * as THREE from 'three';
import { buildHamster } from './hamster.js';
import { buildWorld, updateWorld, buildParticles, Confetti, EmojiRain } from './world.js';
import { AudioKit } from './audio.js';

// ---------- tiny helpers ----------
const $=s=>document.querySelector(s);
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;

// Russian name → affectionate form (lookup + soft heuristic)
function dear(n){
  const m=n.trim();if(!m)return'малыш';
  const low=m.toLowerCase().replace(/ё/g,'е');
  const map={'анна':'Анечка','аня':'Анечка','мария':'Машенька','маша':'Машенька','екатерина':'Катюша',
    'катя':'Катюша','александра':'Сашенька','саша':'Сашенька','алексей':'Алёша','алеша':'Алёша',
    'дмитрий':'Димочка','дима':'Димочка','елена':'Леночка','лена':'Леночка','ольга':'Олечка','оля':'Олечка',
    'наталья':'Наточка','наташа':'Наточка','игорь':'Игорёк','татьяна':'Танюша','таня':'Танюша',
    'юлия':'Юлечка','юля':'Юлечка','виктор':'Витенька','витя':'Витенька','артем':'Тёмочка','тема':'Тёмочка',
    'иван':'Ванечка','ваня':'Ванечка','софья':'Сонечка','софия':'Сонечка','михаил':'Мишенька','миша':'Мишенька',
    'анастасия':'Настенька','настя':'Настенька','вера':'Верочка','любовь':'Любочка','дарья':'Дашенька',
    'даша':'Дашенька','полина':'Полечка','тимур':'Тимочка','руслан':'Русланчик','марина':'Мариночка',
    'карina':'Каринка','диана':'Дианочка','алина':'Алинка',
    'роман':'Ромочка','рома':'Ромочка','сергей':'Серёжа','павел':'Пашенька','паша':'Пашенька',
    'андрей':'Андрюша','юрий':'Юрочка','константин':'Косточка','костя':'Косточка'};
  if(map[low])return map[low];
  // feminine -а/-я: stem + очка/енька (soften velars & sibilants)
  if(/[аеия]$/.test(low)&&m.length>3){
    const stem=m.slice(0,-1);
    if(/[гкхджцшчщ]$/i.test(stem))return stem+'енька';
    return stem+'очка';
  }
  // masculine consonant: diminutive suffixes
  if(/[бвгджзийклмнпрстфхцчшшь]$/.test(low)){
    if(/[дтсз]$/.test(low.slice(-1)))return m.slice(0,-1)+'юша';
    return m+'ик';
  }
  return m;
}
function greeting(n){const d=dear(n);return[
  `${d}! Ты здесь!! 🥹💗`,
  `С ДНЁМ РОЖДЕНИЯ!!!`,
  `Я так долго ждал этого дня! Сегодня всё самое волшебное — специально для тебя!`];}

const LINES={
  pet:['Хихи! Щекотно! 💗','Ммм… как приятно…','Ещё-ещё! Ты лучший(ая) в мире!'],
  feed:['Ням-ням… Можно ещё кусочек? 🍓','Вкуснотища!! *виляет щёчками*','Спасибо! Я тебя обожаю!'],
  play:['Урааа! Люблю играть! ⭐','Поймал! …то есть это я упал.','Ещё разок, ну пожааалууста!'],
  gift:['Это мне?! 🥹💝','Ты самый лучший(ая)!!','Ой, спасибо-спасибо! *обнимает*'],
  click:['Хихи!','Привет-привет!','Ты меня погладишь?','Я тут живу и жду тебя!','Ммм? Что-то вкусное?'],
};

// ---------- DOM refs ----------
const canvas=$('#scene'),loaderEl=$('#loader'),startEl=$('#start'),hudEl=$('#hud');
const bubbleEl=$('#bubble'),bubbleTxt=$('#bubble-text'),toastEl=$('#toast');
const finaleEl=$('#finale'),finaleTxt=$('#finale-text');

// ---------- state ----------
const G={name:'',phase:'boot',love:62,food:55,mood:70,actionLock:0,counters:{pet:0,feed:0,play:0,gift:0,clicks:0},night:false,dayT:8,wanderPause:4};
const HOME=new THREE.Vector3(0,.16,.7);

function setBars(){ $('#bar-love').style.width=clamp(G.love,0,100)+'%';
  $('#bar-food').style.width=clamp(G.food,0,100)+'%';
  $('#bar-mood').style.width=clamp(G.mood,0,100)+'%'; }

// ---------- speech bubble anchored to hamster head ----------
let bubbleTimer=null;
function say(text,dur=3200){
  bubbleTxt.textContent=text;bubbleEl.classList.remove('hidden');
  requestAnimationFrame(()=>bubbleEl.classList.add('show'));
  clearTimeout(bubbleTimer);bubbleTimer=setTimeout(hideBubble,Math.max(dur,1800));
}
function hideBubble(){bubbleEl.classList.remove('show');setTimeout(()=>bubbleEl.classList.add('hidden'),350);}
let toastTimer=null;
function toast(text,dur=2600){toastEl.textContent=text;toastEl.classList.remove('hidden');
  requestAnimationFrame(()=>toastEl.classList.add('show'));clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{toastEl.classList.remove('show');setTimeout(()=>toastEl.classList.add('hidden'),450);},dur);}

// ---------- three.js core ----------
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;

const scene=new THREE.Scene();
scene.background=new THREE.Color(0xffe9f2);
scene.fog=new THREE.Fog(0xffe9f2,22,46);

const camera=new THREE.PerspectiveCamera(38,1,.1,100);
// isometric-ish fixed rig
const CAM={base:new THREE.Vector3(5.6,5.2,5.6),look:new THREE.Vector3(0,1.15,-.15),zoom:1,zoomTarget:1,mouseX:0,mouseY:0};
camera.position.copy(CAM.base);

// lights: warm sun + soft fill
const hemi=new THREE.HemisphereLight(0xfff4e0,0xf7cfe0,.85);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe6b8,2.1);sun.position.set(6,10,4);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-9;sun.shadow.camera.right=9;sun.shadow.camera.top=9;sun.shadow.camera.bottom=-9;
sun.shadow.camera.near=1;sun.shadow.camera.far=30;sun.shadow.bias=-.0006;sun.shadow.radius=5;
scene.add(sun);
const fill=new THREE.DirectionalLight(0xcfe4ff,.5);fill.position.set(-6,5,-4);scene.add(fill);
// sun shafts: soft additive plane
(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,256,256);g.addColorStop(0,'rgba(255,240,200,.32)');g.addColorStop(.5,'rgba(255,230,190,.1)');g.addColorStop(1,'rgba(255,230,190,0)');
  x.fillStyle=g;x.fillRect(0,0,256,256);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(26,26),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending,opacity:.35}));
  m.position.set(4,8,-3);m.rotation.set(-1.1,.5,.3);m.renderOrder=-1;scene.add(m);})();

// world + hamster + fx
const W=buildWorld(scene);
const hammy=buildHamster();hammy.root.position.set(0,.16,.7);hammy.root.scale.setScalar(.8);hammy.root.rotation.y=.4;scene.add(hammy.root);
const particles=buildParticles(150);scene.add(particles);
const confetti=new Confetti(scene,340);
const emojis=new EmojiRain(scene);

// ---------- gradient sky dome + stars + moon ----------
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{uTop:{value:new THREE.Color(0x9ed3ff)},uBottom:{value:new THREE.Color(0xffeef6)}},
  vertexShader:'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.0);vP=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'varying vec3 vP;uniform vec3 uTop;uniform vec3 uBottom;void main(){float k=smoothstep(-0.5,0.3,normalize(vP).y);gl_FragColor=vec4(mix(uBottom,uTop,k),1.0);}'});
const skyDome=new THREE.Mesh(new THREE.SphereGeometry(60,32,18),skyMat);skyDome.renderOrder=-2;scene.add(skyDome);
const starTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
  const g=x.createRadialGradient(32,32,1,32,32,30);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,250,240,.8)');g.addColorStop(1,'rgba(255,250,240,0)');
  x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
{const N=280,pos=new Float32Array(N*3);
  for(let i=0;i<N;i++){const a=Math.random()*Math.PI*2,e=Math.random()*0.50-0.46;
    pos[i*3]=Math.cos(a)*Math.cos(e)*52;pos[i*3+1]=Math.sin(e)*52;pos[i*3+2]=Math.sin(a)*Math.cos(e)*52;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  var stars=new THREE.Points(geo,new THREE.PointsMaterial({map:starTex,size:1.15,transparent:true,opacity:0,depthWrite:false,fog:false,sizeAttenuation:true,blending:THREE.AdditiveBlending}));
  stars.renderOrder=-1;scene.add(stars);}
const moonTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  let g=x.createRadialGradient(64,64,8,64,64,64);g.addColorStop(0,'rgba(255,250,225,.85)');g.addColorStop(.5,'rgba(255,244,214,.28)');g.addColorStop(1,'rgba(255,244,214,0)');
  x.fillStyle=g;x.fillRect(0,0,128,128);g=x.createRadialGradient(56,56,4,64,64,32);g.addColorStop(0,'#fffbe8');g.addColorStop(.85,'#f5e9c4');g.addColorStop(1,'rgba(245,233,196,0)');
  x.fillStyle=g;x.beginPath();x.arc(64,64,32,0,7);x.fill();return new THREE.CanvasTexture(c);})();
const moon=new THREE.Sprite(new THREE.SpriteMaterial({map:moonTex,transparent:true,opacity:0,depthWrite:false,fog:false}));
moon.scale.setScalar(4);moon.position.set(-9,-.2,-17);scene.add(moon);

// holdable props
function makeStrawberry(){const g=new THREE.Group();
  const b=new THREE.Mesh(new THREE.ConeGeometry(.12,.26,12),new THREE.MeshStandardMaterial({color:0xff5d73,roughness:.6}));
  b.rotation.x=Math.PI;b.position.y=.13;g.add(b);
  for(let i=0;i<4;i++){const l=new THREE.Mesh(new THREE.ConeGeometry(.05,.09,6),new THREE.MeshStandardMaterial({color:0x74c26f}));
    const a=i/4*6.28;l.position.set(Math.cos(a)*.05,.27,Math.sin(a)*.05);l.rotation.z=Math.cos(a)*.5;l.rotation.x=-Math.sin(a)*.5;g.add(l);}return g;}
function makeBall(){const m=new THREE.Mesh(new THREE.SphereGeometry(.16,20,16),new THREE.MeshStandardMaterial({color:0x9ad0ff,roughness:.4}));
  const stripe=new THREE.Mesh(new THREE.TorusGeometry(.16,.02,8,24),new THREE.MeshStandardMaterial({color:0xffffff}));stripe.rotation.x=Math.PI/2;m.add(stripe);return m;}
const strawberry=makeStrawberry();strawberry.visible=false;scene.add(strawberry);
const ball=makeBall();ball.visible=false;scene.add(ball);

// ---------- resize ----------
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;
  // keep diorama framed on portrait phones
  const portraitBoost=(h>w)?1.75:1;
  CAM.base.set(5.6,5.2,5.6).multiplyScalar((w<640?1.42:1)*portraitBoost);camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

// ---------- camera parallax + zoom ----------
addEventListener('pointermove',e=>{CAM.mouseX=(e.clientX/innerWidth-.5)*2;CAM.mouseY=(e.clientY/innerHeight-.5)*2;});
function updateCamera(dt){
  CAM.zoom=lerp(CAM.zoom,CAM.zoomTarget,1-Math.pow(.001,dt));
  const px=CAM.base.x+CAM.mouseX*.9,py=CAM.base.y-CAM.mouseY*.5,pz=CAM.base.z+CAM.mouseX*.4;
  const t=new THREE.Vector3(px,py,pz).sub(CAM.look).multiplyScalar(1/CAM.zoom).add(CAM.look);
  camera.position.lerp(t,1-Math.pow(.0001,dt));
  camera.lookAt(CAM.look);
}

// ---------- hamster screen position for bubble ----------
const _p=new THREE.Vector3();
function hamsterScreen(){hammy.head.getWorldPosition(_p);_p.y+=.92;_p.project(camera);
  return{x:(_p.x*.5+.5)*innerWidth,y:(-_p.y*.5+.5)*innerHeight};}

// ---------- animation loop ----------
const clock=new THREE.Clock();
let running=false;
function tick(){requestAnimationFrame(tick);
  const dt=Math.min(clock.getDelta(),.05),time=clock.elapsedTime;
  if(!running)return;
  hammy.update(dt,time);
  updateWorld(W,time,dt);
  particles.material.uniforms.uTime.value=time;
  confetti.update(dt);emojis.update(dt);
  updateCamera(dt);
  if(G.phase!=='boot'){updateDayNight(dt);updateWander(dt);}
  // bubble follow
  if(!bubbleEl.classList.contains('hidden')){const s=hamsterScreen();
    bubbleEl.style.left=s.x+'px';bubbleEl.style.top=(s.y-14)+'px';}
  renderer.render(scene,camera);
}

// ---------- raycasting interactions ----------
const ray=new THREE.Raycaster(),m2=new THREE.Vector2();
function pickHamster(e){m2.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);
  ray.setFromCamera(m2,camera);return ray.intersectObject(hammy.root,true).length>0;}

canvas.addEventListener('pointerdown',e=>{
  if(G.phase!=='free')return;
  if(pickHamster(e)){reactRandom('click');}
});
// gaze follows pointer on hamster
canvas.addEventListener('pointermove',e=>{if(G.phase==='free'&&pickHamster(e)){
  const s=hamsterScreen();hammy.lookAt((e.clientX-s.x)/160,(s.y-e.clientY)/160);}});

function reactRandom(kind){
  if(G.actionLock>performance.now())return;G.actionLock=performance.now()+900;
  G.counters[kind==='click'?'clicks':kind]++;checkAch();
  const acts=['hop','wave','wash'];hammy.setAction(acts[Math.random()*acts.length|0],1.1);
  audio.squeak();const arr=LINES[kind];say(arr[Math.random()*arr.length|0]);
  bump('mood',4);
}

function bump(stat,delta){G[stat]=clamp(G[stat]+delta,0,100);setBars();}

// ---------- achievements ----------
const ACH=[
  {id:'hello',ico:'👋',t:'Первая встреча',d:'Познакомиться с хомячком',test:c=>c.metIntro},
  {id:'party',ico:'🎂',t:'Праздник удался!',d:'Задуть свечки на торте',test:c=>c.blewUp},
  {id:'pet5',ico:'🤲',t:'Нежные руки',d:'Погладить хомячка 5 раз',test:c=>c.counters.pet>=5},
  {id:'feed3',ico:'🍓',t:'Вкусно и точка',d:'Покормить 3 раза',test:c=>c.counters.feed>=3},
  {id:'play3',ico:'🎾',t:'Лучший друг',d:'Поиграть 3 раза',test:c=>c.counters.play>=3},
  {id:'gift2',ico:'🎁',t:'Щедрое сердечко',d:'Подарить 2 подарка',test:c=>c.counters.gift>=2},
  {id:'poke10',ico:'🐹',t:'Любопытство',d:'Погладить хомячка 10 раз (клик по нему)',test:c=>c.counters.clicks>=10},
  {id:'photo',ico:'📸',t:'Фотограф',d:'Сделать фото на память',test:c=>c.tookPhoto},
  {id:'night',ico:'🌙',t:'Ночная сказка',d:'Побывать в мире ночью',test:c=>c.sawNight},
];
const achUnlocked={};let achPending=0;
function checkAch(){
  for(const a of ACH){if(achUnlocked[a.id])continue;
    if(a.test(G)){achUnlocked[a.id]=true;achPending++;audio.bell();
      toast('🏅 Достижение: '+a.t,2800);
      emojis.pop('spark',new THREE.Vector3(0,2.6,.5),6);
      const b=$('#ach-badge');b.textContent=achPending;b.classList.remove('hidden');}}
}
function renderAch(){
  $('#ach-list').innerHTML=ACH.map(a=>{const on=!!achUnlocked[a.id];
    return '<div class="ach-item'+(on?' on':'')+'"><span class="ai">'+a.ico+'</span><div><b>'+a.t+'</b><small>'+a.d+'</small></div></div>';}).join('');
}
$('#achieve-btn').addEventListener('click',()=>{renderAch();$('#achieve').classList.remove('hidden');audio.pop();});
$('#ach-close').addEventListener('click',()=>{$('#achieve').classList.add('hidden');achPending=0;$('#ach-badge').classList.add('hidden');audio.pop();});

// ---------- HUD actions ----------
document.querySelectorAll('.action-btn').forEach(b=>b.addEventListener('click',()=>{
  if(G.phase!=='free')return;
  if(G.night){toast('Тс-с… хомячок спит 🌙💤',1800);return;}
  const a=b.dataset.action;
  if(a==='pet'){G.counters.pet++;checkAch();hammy.setAction('blush',1.6);audio.giggle();say(pick(LINES.pet));bump('love',5);emojis.pop('heart',_p.set(0,2,0).add(hammy.root.position),4);}
  if(a==='feed'){doFeed();}
  if(a==='play'){doPlay();}
  if(a==='gift'){doGift();}
  if(a==='photo'){doPhoto();}
}));
function pick(a){return a[Math.random()*a.length|0];}

async function doFeed(){
  G.counters.feed++;checkAch();strawberry.visible=true;strawberry.position.set(1.6,.8,1.6);
  hammy.setAction('notice',.7,'wave');audio.pop();say('Ой! Это мне? 🍓');await wait(900);
  // strawberry flies to mouth
  const from=strawberry.position.clone(),to=new THREE.Vector3();hammy.head.getWorldPosition(to);to.y-=.1;to.z+=.45;
  await tween(.6,t=>{strawberry.position.lerpVectors(from,to,ease(t));strawberry.rotation.y=t*8;});
  hammy.setAction('eat',2.2,'wash');audio.munch();bump('food',12);bump('love',3);
  await wait(500);strawberry.visible=false;say(pick(LINES.feed),2600);
}
async function doPlay(){
  G.counters.play++;checkAch();ball.visible=true;ball.position.set(-1.8,.7,1.8);audio.pop();say('Урааа! Мячик!! ⭐');
  hammy.setAction('notice',.6,'hop');await wait(700);
  const from=ball.position.clone(),to=new THREE.Vector3();hammy.head.getWorldPosition(to);to.y+=.5;
  await tween(.8,t=>{ball.position.lerpVectors(from,to,ease(t));ball.rotation.x=t*10;});
  hammy.setAction('dance',2.4,'wave');audio.squeak();bump('mood',12);
  emojis.pop('star',to,6);await wait(900);ball.visible=false;say(pick(LINES.play),2600);
}
async function doGift(){
  G.counters.gift++;checkAch();const g=new THREE.Group();const box=buildGiftMini();g.add(box);g.position.set(1.4,.6,1.8);scene.add(g);
  audio.rustle();say('Это мне?! 🥹');await wait(700);
  const to=new THREE.Vector3();hammy.root.getWorldPosition(to);to.z+=.5;
  await tween(.7,t=>{g.position.lerpVectors(new THREE.Vector3(1.4,.6,1.8),to,ease(t));});
  hammy.setAction('hug',2.6,'dance');audio.giggle();bump('love',8);emojis.pop('heart',to.clone().add(new THREE.Vector3(0,1.5,0)),6);
  say(pick(LINES.gift),2800);await wait(2600);scene.remove(g);
}
function buildGiftMini(){const g=new THREE.Group();
  const b=new THREE.Mesh(new THREE.BoxGeometry(.3,.26,.3),new THREE.MeshStandardMaterial({color:0xffb6c9,roughness:.7}));b.position.y=.13;g.add(b);
  const r1=new THREE.Mesh(new THREE.BoxGeometry(.34,.07,.08),new THREE.MeshStandardMaterial({color:0xa98ae8}));r1.position.y=.26;g.add(r1);
  const r2=r1.clone();r2.rotation.y=Math.PI/2;g.add(r2);return g;}

// ---------- photo mode ----------
async function doPhoto(){
  G.tookPhoto=true;checkAch();audio.camera();$('#flash').classList.add('go');await wait(140);$('#flash').classList.remove('go');
  const img=$('#photo-img');img.src=renderer.domElement.toDataURL('image/png');
  $('#photo-card').classList.remove('hidden');G.actionLock=performance.now()+99999;
}
$('#photo-close').addEventListener('click',()=>{$('#photo-card').classList.add('hidden');G.actionLock=0;audio.pop();});

// ---------- day / night cycle ----------
const SKY={day:new THREE.Color(0xffe9f2),dusk:new THREE.Color(0xf7c3b8),night:new THREE.Color(0x46517e)};
const FOGK={day:1,dusk:.55,night:.5};
const SKYT={day:new THREE.Color(0x9ed3ff),dusk:new THREE.Color(0xff9fb4),night:new THREE.Color(0x1c2650)};
let nightLightsOn=false,dayTween=null;
function updateDayNight(dt){
  if(dayTween){dayTween.t+=dt;const p=Math.min(1,dayTween.t/dayTween.dur);G.dayT=(dayTween.from+dayTween.delta*ease(p))%24;if(p>=1)dayTween=null;}
  const h=G.dayT;
  const day=clamp((h-6.5)/1.5,0,1)*(1-clamp((h-19)/1.5,0,1));
  hemi.intensity=.18+.7*day; sun.intensity=.25+1.9*day; fill.intensity=.14+.38*day;
  const hb=day>.5?SKY.dusk.clone().lerp(SKY.day,(day-.5)*2):SKY.night.clone().lerp(SKY.dusk,day*2);
  const ht=day>.5?SKYT.dusk.clone().lerp(SKYT.day,(day-.5)*2):SKYT.night.clone().lerp(SKYT.dusk,day*2);
  skyMat.uniforms.uTop.value.copy(ht);skyMat.uniforms.uBottom.value.copy(hb);
  scene.background.copy(hb);scene.fog.color.copy(hb);
  const nf=clamp(1-day*1.7,0,1);
  stars.material.opacity=nf*(.72+.28*Math.sin(performance.now()/430));
  moon.material.opacity=nf*.95;
  particles.material.uniforms.uTint.value.setHex(day>.4?0xfff3d6:0xbcc8ff);
  // lantern + garland glow at night
  const wantNight=day<.35;
  if(wantNight!==nightLightsOn){nightLightsOn=wantNight;
    for(const l of W.lanterns)l.userData.light.intensity=wantNight?1.6:.7;
    if(W.lights)for(const b of W.lights.userData.bulbs)b.m.color.setHex(wantNight?0xfff2c4:0xffffff);}
  // hammy sleeps at night, free by day
  const isNight=day<.35;
  if(isNight!==G.night){
    G.night=isNight;$('#daynight-btn').textContent=isNight?'☀️':'🌙';
    if(G.phase!=='free')return;
    if(isNight){G.sawNight=true;checkAch();
      toast('🌙 Хомячок устал и идёт спать…',3000);say('Ффф… спать охота… 💤',2600);
      hammy.root.position.set(-3.55,.16,-.05);hammy.root.rotation.y=1.9;
      hammy.setAction('sleepy',0);W.cake.visible&&null;}
    else{toast('☀️ Доброе утро! Хомячок проснулся! 🐹',3000);say('Доброе утречко! Как хорошо-о… ☀️',2600);
      hammy.root.position.copy(HOME);hammy.root.rotation.y=.4;hammy.setAction('idle',0);}
  }
}

// ---------- day/night toggle button ----------
function setDayTarget(h,dur=6){const cur=G.dayT;let delta=((h-cur)%24+24)%24;if(delta<.1)delta=24;dayTween={from:cur,delta,t:0,dur};}
$('#daynight-btn').addEventListener('click',()=>{
  if(G.phase!=='free')return;
  setDayTarget(G.night?9.5:21.5,6);audio.pop();
  toast(G.night?'☀️ Разгоняем тучи — утро!':'🌙 Вечереется…',1800);});

// ---------- wander (free mode, daytime) ----------
const WAYPOINTS=[[1.8,.9],[-1.6,1.7],[2.3,-1.2],[-2.2,-.9],[.6,2.4],[-.9,-1.9]].map(p=>new THREE.Vector3(p[0],HOME.y,p[1]));
let wpIdx=-1;
function updateWander(dt){
  if(G.phase!=='free'||G.night||hammy.action==='walk')return;
  G.wanderPause-=dt;
  if(G.wanderPause>0)return;
  let i;do{i=Math.random()*WAYPOINTS.length|0;}while(i===wpIdx&&WAYPOINTS.length>1);
  wpIdx=i;const tgt=WAYPOINTS[i];const start=hammy.root.position.clone();
  const dist=start.distanceTo(tgt);if(dist<.4){G.wanderPause=3+Math.random()*4;return;}
  hammy.setAction('walk',dist/1.05,'idle');
  const dir2=tgt.clone().sub(start);const yaw=Math.atan2(dir2.x,dir2.z);
  const yaw0=hammy.root.rotation.y;let dy=yaw-yaw0;while(dy>Math.PI)dy-=6.2832;while(dy<-Math.PI)dy+=6.2832;
  tween(dist/1.05,t=>{hammy.root.position.lerpVectors(start,tgt,ease(t));
    const k=t<.2?t/.2:t>.85?(1-t)/.15:1;   // turn toward target, straighten at end
    hammy.root.rotation.y=yaw0+dy*k;});
  if(Math.random()<.3)audio.squeak();
  G.wanderPause=6+Math.random()*8;
}

// ---------- tween util ----------
function tween(dur,fn){return new Promise(res=>{const t0=performance.now();
  (function step(){const t=Math.min(1,(performance.now()-t0)/(dur*1000));fn(t);
    if(t<1)requestAnimationFrame(step);else res();})();});}

// ---------- celebration sequence ----------
async function celebrate(){
  G.phase='celebrate';
  document.querySelector('[data-action="gift"]').classList.add('pulse');
  toast(`Это всё для тебя, ${G.name}! 💝`,3000);audio.sparkle();await wait(1800);
  // cake appears with scale pop
  W.cake.visible=true;
  await tween(.9,t=>{const s=ease(t);W.cake.scale.setScalar(Math.max(.0001,s));W.cake.rotation.y=(1-t)*4;});
  audio.bell();await wait(500);
  // light candles one by one
  for(const c of W.cake.userData.candles){c.userData.on=true;c.userData.flame.scale.setScalar(1);c.userData.glow.intensity=.9;audio.pop();await wait(260);}
  confetti.burst(new THREE.Vector3(0,2.4,-3.1),{n:120,up:6});audio.confetti();
  emojis.pop('star',new THREE.Vector3(0,2,-3.1),8);emojis.pop('heart',new THREE.Vector3(0,2,-3.1),5);
  hammy.root.position.set(0,.16,-1.4);hammy.root.rotation.y=0;
  hammy.setAction('wave',1.6);say(`${G.name}, загадывай желание… 🥺✨`,4200);await wait(3400);
  // blow out candles (user clicks anywhere / auto)
  const blowOut=()=>{clearTimeout(autoT);blowCandles();};
  canvas.addEventListener("pointerdown",blowOut,{once:true});
  toast(G.name+", задуй свечки! Нажми на экран ✨");
  const autoT=setTimeout(blowOut,9000);
  setTimeout(()=>{if(W.cake.userData.candles.some(c=>c.userData.on))blowOut();},7000);
}
let blewUp=false;
async function blowCandles(){
  if(blewUp)return; blewUp=true;G.blewUp=true;checkAch();
  audio.blow();
  for(const c of W.cake.userData.candles){if(!c.userData.on)continue;c.userData.on=false;
    await tween(.4,t=>{c.userData.flame.scale.setScalar(1-t);c.userData.glow.intensity=.9*(1-t);});}
  confetti.burst(new THREE.Vector3(0,2.6,-3.1),{n:180,up:7,spread:5});audio.confetti();
  emojis.pop('heart',new THREE.Vector3(0,2.4,-3.1),10);emojis.pop('star',new THREE.Vector3(0,2.4,-3.1),10);
  hammy.setAction('dance',3.2);audio.fanfare();bump('mood',15);bump('love',8);
  toast('Желание загадано! ✨',2600);await wait(2400);
  // gift from hammy
  const g=buildGiftMini();g.scale.setScalar(.0001);const gp=new THREE.Vector3(0,.75,-.9);g.position.copy(gp);scene.add(g);
  await tween(.8,t=>{g.scale.setScalar(ease(t));g.rotation.y=t*6;});
  hammy.setAction('hug',2.8,'wave');audio.giggle();say(`Это тебе! С днём рождения, ${G.name}! 🎁💗`,4200);await wait(3200);
  scene.remove(g);
  showFinale();
}
function showFinale(){
  finaleTxt.textContent=`С днём рождения, ${G.name}!\nПусть твой мир всегда будет наполнен маленькими чудесами ♡`;
  finaleEl.classList.remove('hidden');audio.fanfare();
  confetti.burst(new THREE.Vector3(0,3,0),{n:200,up:6.5,spread:4});
}
$('#finale-btn').addEventListener('click',()=>{finaleEl.classList.add('hidden');G.phase='free';audio.sparkle();
  toast('Теперь просто играй и балуй хомячка! 🐹',3000);});

// ---------- intro sequence (after name submit) ----------
async function intro(){
  G.phase='intro';loaderEl.classList.add('fade');startEl.classList.add('hidden');hudEl.classList.remove('hidden');setBars();
  await wait(900);
  G.metIntro=true;checkAch();hammy.setAction('notice',1.2,'wave');audio.squeak();
  CAM.zoomTarget=1.5;await wait(1100);
  const lines=greeting(G.name);
  say(lines[0],2600);await wait(2400);
  hammy.setAction('hop',1.4,'wave');audio.squeak();say(lines[1],2600);confetti.burst(new THREE.Vector3(0,2.5,.9),{n:80});audio.confetti();await wait(2500);
  say(lines[2],4200);hammy.setAction('wave',2.2);audio.bell();await wait(3600);
  CAM.zoomTarget=1;celebrate();
}

// ---------- boot ----------
async function boot(){
  running=true;tick();
  // fake-but-honest progress: world is procedural, just warm up a few frames
  for(let i=0;i<=100;i+=4){document.querySelector('.loader-fill').style.width=i+'%';await wait(16);}
  loaderEl.classList.add('fade');setTimeout(()=>{loaderEl.classList.add('hidden');if(G.phase==='boot'){startEl.classList.remove('hidden');$('#name-input').focus();}},700);
}

$('#name-form').addEventListener('submit',e=>{e.preventDefault();
  const v=$('#name-input').value.trim();if(!v)return;
  G.name=v.length>1? v.charAt(0).toUpperCase()+v.slice(1):v.toUpperCase();
  audio.init();audio.resume();audio.startMusic();
  intro();});

// sound toggle
const audio=new AudioKit();
$('#sound-btn').addEventListener('click',()=>{audio.setMuted(!audio.muted);
  $('#sound-btn').textContent=audio.muted?'🔇':'🔊';$('#sound-btn').classList.toggle('muted',audio.muted);});

// debug/test hooks removed for release

// gentle idle stat drift
setInterval(()=>{if(G.phase==='free'){G.food=Math.max(20,G.food-.6);G.mood=Math.max(25,G.mood-.4);setBars();}},9000);


boot();
