// ============ Hammy's Birthday World — orchestration ============
import * as THREE from 'three';
import { buildHamster } from './hamster.js';
import { buildWorld, updateWorld, buildParticles, Confetti, EmojiRain, WeatherFX, setPlotVisual, makeBlobShadow } from './world.js';
import { sampleAtmosphere } from './atmosphere.js';
import { AudioKit } from './audio.js';
import { CONFIG } from './config.js';
import { clamp, lerp, ease, capName, rand01, dear } from './util.js';
import {
  toDayKey, dayIndexOf, isBirthdayOn, daysUntilBirthday, weatherFor, seasonOf,
  formatDateRu, formatBirthday, parseDateParam, parseHourParam, daysInMonth, clampBirthday,
  MONTHS_NOM, MONTHS_GEN, SEASON_RU, WEATHER_ICO, WEATHER_RU,
} from './dates.js';
import {
  CROPS, ITEMS, ACHIEVEMENTS, PLOT_COUNT, MOODLETS, SHOP_SEEDS, SHOP_TREATS, FOOD_IDS,
  seedIdFor, levelFor, item,
} from './data.js';
import {
  growthInfo, plantCrop, waterPlot, waterAll, harvestPlot, countReady, isWateredOn,
  STAGE_LABEL, randomSeed,
} from './farm.js';
import {
  createState, loadState, saveState, clearState, applyOffline, processVisit, questProgress,
  addItem, removeItem, itemCount, addCoins, journalAdd, readyCount,
} from './save.js';
import {
  makeCtx, greetingLines, idleLine, clickLine, petLine, brushLine, feedLine, feedBirthdayLine,
  hungryRefuseLine, playLine, giftLine, harvestLine, plantLine, waterLine, rainWaterLine,
  questIntroLine, questDoneLine, levelUpLine, mailLines, starGameLine, sleepLine, wakeLine,
  nightClickLine, lowStatLine, letterText, birthdayCountdownLine, resetDialogueMemory,
} from './dialogue.js';

// ---------- tiny helpers ----------
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const wait = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isMobile = () => matchMedia('(pointer: coarse)').matches || innerWidth < 640;

// ---------- storage ----------
const STORAGE = (() => { try { const k = '__hammy_test__'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { return null; } })();

// ---------- DOM refs ----------
const canvas = $('#scene'), loaderEl = $('#loader'), startEl = $('#start'), hudEl = $('#hud');
const bubbleEl = $('#bubble'), bubbleTxt = $('#bubble-text'), toastEl = $('#toast');
const finaleEl = $('#finale'), finaleTxt = $('#finale-text');
const vignetteEl = $('#vignette');

// ---------- URL params (previews & tests) ----------
const PARAMS = new URLSearchParams(location.search);
const DATE_OVERRIDE = parseDateParam(location.search);
const HOUR_OVERRIDE = parseHourParam(location.search);
const DEBUG = PARAMS.has('debug');
const LITE = PARAMS.has('lite'); // lighter renderer for slow software-GL previews / e2e tests
const NO_RENDER = PARAMS.has('norender'); // logic-only mode for automated tests on software GL
const TRACE = PARAMS.has('trace');
const trace = (...a) => { if (TRACE) console.log('[trace]', ...a, Math.round(performance.now())); };
if (PARAMS.has('reset') && STORAGE) clearState(STORAGE);

// ---------- runtime state ----------
const G = {
  phase: 'boot',                 // boot | intro | celebrate | free
  state: null,
  date: null, todayKey: '', todayIdx: 0, isBirthday: false, daysTo: 0,
  weather: 'sunny', season: 'winter', dayT: 8, night: false,
  actionLock: 0, busy: false, modal: null,
  awayHours: 0, firstMeeting: false, visitInfo: null,
  becameNight: false, partyManual: false,
  chatTimer: 22, hudTimer: 0, rolloverAt: 0, decayAcc: 0,
  lastLevelIdx: 0, wizardPlot: -1, setQ: null,
  hasLetter: false, letterReward: null,
  sg: { running: false, score: 0, coins: 0, caught: 0, timeLeft: 20, spawnT: 0, stars: [], combo: 0, startedAt: 0 },
};
const HOME = new THREE.Vector3(0, .16, .7);
const BEDSPOT = new THREE.Vector3(-3.55, .16, -.05);

// ---------- speech bubble anchored to hamster head ----------
let bubbleTimer = null, bubbleHideT = null;
function say(text, dur = 3400) {
  if (!text) return;
  clearTimeout(bubbleTimer); clearTimeout(bubbleHideT);
  bubbleTxt.textContent = text;
  bubbleEl.classList.remove('hidden');
  requestAnimationFrame(() => bubbleEl.classList.add('show'));
  bubbleTimer = setTimeout(hideBubble, Math.max(dur, 2200));
}
function hideBubble() {
  bubbleEl.classList.remove('show');
  bubbleHideT = setTimeout(() => bubbleEl.classList.add('hidden'), 360);
}
let toastTimer = null, toastHideT = null;
function toast(text, dur = 2600) {
  clearTimeout(toastTimer); clearTimeout(toastHideT);
  toastEl.textContent = text;
  toastEl.classList.remove('hidden');
  requestAnimationFrame(() => toastEl.classList.add('show'));
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
    toastHideT = setTimeout(() => toastEl.classList.add('hidden'), 460);
  }, dur);
}

// ---------- sound ----------
const audio = new AudioKit();

// ---------- three.js core ----------
const renderer = NO_RENDER ? {
  // null renderer for headless logic tests on software GL (no WebGL context is created)
  domElement: canvas, shadowMap: { enabled: false, type: 0 },
  setPixelRatio() {}, setSize() {}, render() {}, getPixelRatio() { return 1; }, getSize(v) { v.set(innerWidth, innerHeight); return v; },
  outputColorSpace: 0, toneMapping: 0, toneMappingExposure: 1,
} : new THREE.WebGLRenderer({ canvas, antialias: !LITE, alpha: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(LITE ? 1 : Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = !LITE && !NO_RENDER; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;

// ---------- soft pastel environment map (PMREM) for glossy highlights ----------
// Built procedurally from a gradient dome + two soft "light cards" — no external assets.
// Skipped in ?lite / ?norender (software-GL previews & e2e) to keep them fast.
let envDay = null, envNight = null, envMode = null;
if (!NO_RENDER && !LITE) {
  try {
    const pm = new THREE.PMREMGenerator(renderer);
    const mkEnv = (top, bottom, warm, cool) => {
      const s = new THREE.Scene();
      const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { uTop: { value: new THREE.Color(top) }, uBot: { value: new THREE.Color(bottom) } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 vP; uniform vec3 uTop; uniform vec3 uBot; void main(){ float k = smoothstep(-0.6, 0.7, normalize(vP).y); gl_FragColor = vec4(mix(uBot, uTop, k), 1.0); }',
      });
      s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), mat));
      const card = (color, mul, pos, size) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(mul), side: THREE.DoubleSide }));
        m.position.set(pos[0], pos[1], pos[2]); m.lookAt(0, 0, 0); s.add(m);
      };
      card(warm, 3.0, [5, 6, 4], 4.5);
      card(cool, 1.3, [-6, 3, -3], 3.5);
      card(0xffffff, 2.0, [2, 9, -2], 3);
      const rt = pm.fromScene(s, .03);
      s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
      return rt.texture;
    };
    envDay = mkEnv(0xbfe4ff, 0xfff1e6, 0xfff0d0, 0xd9ecff);
    envNight = mkEnv(0x2c3a78, 0x5a5f9a, 0xbfd0ff, 0x9a8fe0);
    pm.dispose();
  } catch (e) { envDay = envNight = null; }
}

const scene = new THREE.Scene();
scene.environment = envDay;
scene.background = new THREE.Color(0xffe9f2);
scene.fog = new THREE.Fog(0xffe9f2, 24, 48);

const camera = new THREE.PerspectiveCamera(38, 1, .1, 100);
const CAM = { base: new THREE.Vector3(5.7, 5.4, 5.95), look: new THREE.Vector3(0, 1.05, .15), zoom: 1, zoomTarget: 1, mouseX: 0, mouseY: 0 };
camera.position.copy(CAM.base);

// lights: warm sun + soft fill
const hemi = new THREE.HemisphereLight(0xfff4e0, 0xf7cfe0, .85); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe6b8, 2.1); sun.position.set(6, 10, 4);
sun.castShadow = !LITE; sun.shadow.mapSize.set(LITE ? 512 : 2048, LITE ? 512 : 2048);
sun.shadow.camera.left = -10; sun.shadow.camera.right = 10; sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 40; sun.shadow.bias = -.0005; sun.shadow.normalBias = .02; sun.shadow.radius = 4;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xcfe4ff, .5); fill.position.set(-6, 5, -4); scene.add(fill);
// pastel rim light from behind: separates hammy and props from the background
const rim = new THREE.DirectionalLight(0xffd9ea, .42); rim.position.set(-7, 5, -6); scene.add(rim);
// soft sun shaft plane
(() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, 'rgba(255,240,200,.32)'); g.addColorStop(.5, 'rgba(255,230,190,.1)'); g.addColorStop(1, 'rgba(255,230,190,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: .35 }));
  m.position.set(4, 8, -3); m.rotation.set(-1.1, .5, .3); m.renderOrder = -1; scene.add(m);
})();

// world + hamster + fx
const W = buildWorld(scene);
const hammy = buildHamster(); hammy.root.position.copy(HOME); hammy.root.scale.setScalar(.8); hammy.root.rotation.y = .4; scene.add(hammy.root);
const particles = buildParticles(150); scene.add(particles);
const confetti = new Confetti(scene, 340);
const emojis = new EmojiRain(scene);
const weatherFX = new WeatherFX(scene);
// soft contact shadow under hammy (follows him over rug/grass)
const hammyBlob = makeBlobShadow(1.6, 1.35, .38);
hammyBlob.position.set(HOME.x, .585, HOME.z); scene.add(hammyBlob);

// ---------- gradient sky dome + stars + moon ----------
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uTop: { value: new THREE.Color(0x9ed3ff) }, uBottom: { value: new THREE.Color(0xffeef6) } },
  vertexShader: 'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.0);vP=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: 'varying vec3 vP;uniform vec3 uTop;uniform vec3 uBottom;void main(){float k=smoothstep(-0.5,0.3,normalize(vP).y);gl_FragColor=vec4(mix(uBottom,uTop,k),1.0);}',
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 18), skyMat); skyDome.renderOrder = -2; scene.add(skyDome);
const starTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,250,240,.8)'); g.addColorStop(1, 'rgba(255,250,240,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const stars = (() => {
  const N = 280, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.random() * 0.50 - 0.46;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * 52; pos[i * 3 + 1] = Math.sin(e) * 52; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 52;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: starTex, size: 1.15, transparent: true, opacity: 0, depthWrite: false, fog: false, sizeAttenuation: true, blending: THREE.AdditiveBlending }));
  pts.renderOrder = -1; scene.add(pts); return pts;
})();
const moonTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  let g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(255,250,225,.85)'); g.addColorStop(.5, 'rgba(255,244,214,.28)'); g.addColorStop(1, 'rgba(255,244,214,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); g = x.createRadialGradient(56, 56, 4, 64, 64, 32); g.addColorStop(0, '#fffbe8'); g.addColorStop(.85, '#f5e9c4'); g.addColorStop(1, 'rgba(245,233,196,0)');
  x.fillStyle = g; x.beginPath(); x.arc(64, 64, 32, 0, 7); x.fill(); return new THREE.CanvasTexture(c);
})();
const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, opacity: 0, depthWrite: false, fog: false }));
moon.scale.setScalar(4); moon.position.set(-9, -.2, -17); scene.add(moon);

// ---------- holdable props ----------
function makeStrawberry() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.ConeGeometry(.12, .26, 12), new THREE.MeshStandardMaterial({ color: 0xff5d73, roughness: .6 }));
  b.rotation.x = Math.PI; b.position.y = .13; g.add(b);
  for (let i = 0; i < 4; i++) {
    const l = new THREE.Mesh(new THREE.ConeGeometry(.05, .09, 6), new THREE.MeshStandardMaterial({ color: 0x74c26f }));
    const a = i / 4 * 6.28; l.position.set(Math.cos(a) * .05, .27, Math.sin(a) * .05); l.rotation.z = Math.cos(a) * .5; l.rotation.x = -Math.sin(a) * .5; g.add(l);
  }
  return g;
}
function makeBall() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(.16, 20, 16), new THREE.MeshStandardMaterial({ color: 0x9ad0ff, roughness: .4 }));
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(.16, .02, 8, 24), new THREE.MeshStandardMaterial({ color: 0xffffff })); stripe.rotation.x = Math.PI / 2; m.add(stripe); return m;
}
function buildGiftMini() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(.3, .26, .3), new THREE.MeshStandardMaterial({ color: 0xffb6c9, roughness: .7 })); b.position.y = .13; g.add(b);
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(.34, .07, .08), new THREE.MeshStandardMaterial({ color: 0xa98ae8 })); r1.position.y = .26; g.add(r1);
  const r2 = r1.clone(); r2.rotation.y = Math.PI / 2; g.add(r2); return g;
}
const strawberry = makeStrawberry(); strawberry.visible = false; scene.add(strawberry);
const ball = makeBall(); ball.visible = false; scene.add(ball);
// collect standard materials once so we can dial their env-map sheen with the time of day
const envMats = [];
{
  const seen = new Set();
  scene.traverse(o => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) if (m && m.isMeshStandardMaterial && !seen.has(m)) {
      seen.add(m); envMats.push({ m, base: m.envMapIntensity != null ? m.envMapIntensity : 1 });
    }
  });
}

// tiny emoji sprite used for flying food / hearts
const emojiTexCache = {};
function emojiTexture(ch) {
  if (emojiTexCache[ch]) return emojiTexCache[ch];
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
  x.font = '70px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 48, 52);
  const t = new THREE.CanvasTexture(c); emojiTexCache[ch] = t; return t;
}
function flySprite(emoji, from, to, dur, size = .42) {
  return new Promise(res => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture(emoji), transparent: true, depthWrite: false }));
    s.scale.setScalar(size); s.position.copy(from); scene.add(s);
    tween(dur, t => {
      const e = ease(t);
      s.position.lerpVectors(from, to, e);
      s.position.y += Math.sin(e * Math.PI) * .45;
      s.material.opacity = t > .85 ? (1 - t) / .15 : 1;
    }).then(() => { scene.remove(s); s.material.dispose(); res(); });
  });
}

// ---------- resize ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  const portraitBoost = (h > w) ? 1.65 : 1;
  CAM.base.set(5.7, 5.4, 5.95).multiplyScalar((w < 640 ? 1.32 : 1) * portraitBoost);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- camera parallax + zoom ----------
addEventListener('pointermove', e => { CAM.mouseX = (e.clientX / innerWidth - .5) * 2; CAM.mouseY = (e.clientY / innerHeight - .5) * 2; });
const _camT = new THREE.Vector3();
function updateCamera(dt) {
  CAM.zoom = lerp(CAM.zoom, CAM.zoomTarget, 1 - Math.pow(.002, dt));
  // gentle idle "breathing" drift so the diorama never feels frozen
  const t = performance.now(), sway = Math.sin(t * .00042), sway2 = Math.cos(t * .00029);
  const px = CAM.base.x + CAM.mouseX * .8 + sway2 * .09, py = CAM.base.y - CAM.mouseY * .45 + sway * .07, pz = CAM.base.z + CAM.mouseX * .35 + sway * .06;
  _camT.set(px, py, pz).sub(CAM.look).multiplyScalar(1 / CAM.zoom).add(CAM.look);
  camera.position.lerp(_camT, 1 - Math.pow(.0001, dt));
  camera.lookAt(CAM.look);
}

// ---------- hamster screen position for bubble ----------
const _p = new THREE.Vector3();
function hamsterScreen() {
  hammy.head.getWorldPosition(_p); _p.y += .95; _p.project(camera);
  return { x: (_p.x * .5 + .5) * innerWidth, y: (-_p.y * .5 + .5) * innerHeight };
}

// ---------- tween util ----------
function tween(dur, fn) {
  return new Promise(res => {
    const t0 = performance.now();
    (function step() {
      const t = Math.min(1, (performance.now() - t0) / Math.max(1, dur * 1000)); fn(t);
      if (t < 1) requestAnimationFrame(step); else res();
    })();
  });
}

// =================== CALENDAR / STATE HELPERS ===================
function effectiveNow() {
  const real = new Date();
  if (!DATE_OVERRIDE) return real;
  const d = new Date(DATE_OVERRIDE.getFullYear(), DATE_OVERRIDE.getMonth(), DATE_OVERRIDE.getDate(),
    HOUR_OVERRIDE != null ? Math.floor(HOUR_OVERRIDE) : real.getHours(),
    HOUR_OVERRIDE != null ? Math.round((HOUR_OVERRIDE % 1) * 60) : real.getMinutes(), 0, 0);
  return d;
}
function refreshCalendar(now) {
  const d = DATE_OVERRIDE ? new Date(DATE_OVERRIDE.getTime()) : new Date(now.getTime());
  d.setHours(now.getHours(), now.getMinutes(), 0, 0);
  G.date = d;
  G.todayKey = toDayKey(d);
  G.todayIdx = dayIndexOf(d);
  const bday = G.state ? G.state.birthday : CONFIG.defaultBirthday;
  G.isBirthday = isBirthdayOn(d, bday);
  G.daysTo = daysUntilBirthday(d, bday);
  G.weather = weatherFor(d, G.isBirthday);
  G.season = seasonOf(d);
  W._rainy = G.weather === 'rain';
}
function initialHour(now) {
  if (HOUR_OVERRIDE != null) return HOUR_OVERRIDE;
  return now.getHours() + now.getMinutes() / 60;
}
function buildCtx() {
  const s = G.state;
  return makeCtx({
    now: G.date, date: G.date, name: s.name, birthday: s.birthday, stats: s.stats,
    hour: G.dayT, weather: G.weather, season: G.season, streak: s.streak, awayHours: G.awayHours,
    daysTogether: Math.max(1, G.todayIdx - dayIndexOf(new Date(s.createdAt || Date.now())) + 1),
    level: levelFor(s.stats.love), readyCrops: readyCount(s, G.date), quest: s.quest,
    firstMeeting: G.firstMeeting, isBirthday: G.isBirthday, daysTo: G.daysTo,
  });
}
function saveNow() { if (G.state) saveState(G.state, STORAGE, Date.now()); }

// =================== HUD ===================
function syncHUD() {
  const s = G.state; if (!s) return;
  $('#bar-love').style.width = clamp(s.stats.love, 0, 100) + '%';
  $('#bar-food').style.width = clamp(s.stats.food, 0, 100) + '%';
  $('#bar-mood').style.width = clamp(s.stats.mood, 0, 100) + '%';
  $('#bar-clean').style.width = clamp(s.stats.clean, 0, 100) + '%';
  const lv = levelFor(s.stats.love);
  $('#level-ico').textContent = lv.ico;
  $('#level-title').textContent = lv.title;
  const lvPct = lv.next ? clamp((s.stats.love - lv.min) / (lv.next.min - lv.min) * 100, 0, 100) : 100;
  $('#bar-level').style.width = lvPct + '%';
  // moodlets (bad first, then good)
  const bad = [], good = [];
  for (const m of Object.values(MOODLETS)) {
    if (!m.test(s.stats, { weather: G.weather })) continue;
    (m.tone === 'good' ? good : bad).push(`<span class="moodlet ${m.tone}">${m.ico} ${m.text}</span>`);
  }
  $('#moodlets').innerHTML = [...bad.slice(0, 3), ...good.slice(0, 2)].join('');
  // top info
  const seasonIco = { winter: '❄️', spring: '🌸', summer: '☀️', autumn: '🍂' }[G.season] || '🌿';
  $('#hud-season').textContent = `${seasonIco} ${capName(SEASON_RU[G.season] || '')}`;
  $('#hud-coins b').textContent = s.coins;
  $('#tb-date').textContent = formatDateRu(G.date);
  $('#tb-date').title = `${formatDateRu(G.date)}, ${String(Math.floor(G.dayT)).padStart(2, '0')}:${String(Math.floor((G.dayT % 1) * 60)).padStart(2, '0')}`;
  $('#tb-weather').textContent = WEATHER_ICO[G.weather] || '☀️';
  $('#tb-weather').title = WEATHER_RU[G.weather] || '';
  $('#tb-streak').textContent = '🔥 ' + (s.streak || 0);
  // menu tiles notes
  const ready = readyCount(s, G.date), planted = s.plots.filter(Boolean).length;
  $('#menu-garden-note').textContent = ready > 0 ? `созрело: ${ready} 🧺` : planted > 0 ? `растёт: ${planted} 🌿` : 'грядки и урожай';
  const bagN = Object.values(s.inv).reduce((a, b) => a + (b || 0), 0);
  $('#menu-bag-note').textContent = bagN > 0 ? `предметов: ${bagN}` : 'пока пусто';
  $('#menu-quest').innerHTML = questBannerHTML();
  if (G.phase === 'free') updateActionHints();
}
function questBannerHTML() {
  const q = G.state.quest;
  if (!q) return '';
  if (q.done) return `<span class="qi">${q.ico}</span><div class="qt"><b>${esc(q.text)}</b><small>Просьба выполнена — ты молодец!</small></div><span class="qr">✓ готово</span>`;
  return `<span class="qi">${q.ico}</span><div class="qt"><b>${esc(q.text)}</b><small>Просьба Хэмми на сегодня · ${q.progress}/${q.need}</small></div><span class="qr">+${q.reward} 🪙</span>`;
}
function updateActionHints() {
  const s = G.state;
  const low = s.stats.food < 30 && FOOD_IDS.some(id => itemCount(s, id) > 0);
  document.querySelector('[data-action="feed"]').classList.toggle('pulse', low && !G.night);
  document.querySelector('[data-action="brush"]').classList.toggle('pulse', s.stats.clean < 30 && !G.night);
}
function updateSoundIcon() {
  const btn = $('#sound-btn');
  const m = audio.muted || G.state?.settings?.muted;
  btn.textContent = m ? '🔇' : '🔊'; btn.classList.toggle('muted', !!m);
}
function syncWeather() {
  weatherFX.setWeather(G.weather);
  if (audio.ctx) audio.setRain(G.weather === 'rain' && !G.night);
  W._rainy = G.weather === 'rain';
}

// =================== WORLD SYNC ===================
function syncWorld() {
  const s = G.state; if (!s) return;
  const gPlots = W.garden.userData.plots;
  for (let i = 0; i < gPlots.length; i++) {
    const p = s.plots[i];
    if (p) {
      const gi = growthInfo(p, G.todayIdx);
      setPlotVisual(gPlots[i], p.crop, gi ? gi.stage : 0);
      gPlots[i].watered = isWateredOn(p, G.todayKey);
      gPlots[i].droplets.visible = !!gPlots[i].watered && !!p;
    } else {
      setPlotVisual(gPlots[i], null, -1);
      gPlots[i].watered = false;
      gPlots[i].droplets.visible = false;
    }
  }
  W.mailbox.userData.hasLetter = !!G.hasLetter;
  if (W.drift) W.drift.setSeason(G.season);
  hammy.setAccessory({ scarf: G.season === 'winter' || G.weather === 'snow', hat: G.isBirthday || G.phase === 'celebrate' });
  const party = G.phase === 'celebrate' || G.isBirthday;
  W.balloonCluster.visible = party;
  for (const b of W.balloons) b.scale.setScalar(party ? 1 : .0001);
}

// =================== ACHIEVEMENTS / LEVELS ===================
let achPending = 0;
function checkAch() {
  const s = G.state; if (!s) return;
  let n = 0;
  for (const a of ACHIEVEMENTS) {
    if (s.ach[a.id]) continue;
    if (a.test(s)) {
      s.ach[a.id] = true; n++;
      audio.bell();
      toast('🏅 Достижение: ' + a.t, 2800);
      emojis.pop('spark', new THREE.Vector3(0, 2.6, .5), 6);
    }
  }
  if (n > 0) {
    achPending += n;
    const b = $('#ach-badge'); b.textContent = achPending; b.classList.remove('hidden');
    saveNow();
  }
}
function renderAch() {
  const s = G.state;
  const unlocked = ACHIEVEMENTS.filter(a => s.ach[a.id]).length;
  $('#ach-progress').textContent = `Открыто ${unlocked} из ${ACHIEVEMENTS.length}`;
  $('#ach-list').innerHTML = ACHIEVEMENTS.map(a => {
    const on = !!s.ach[a.id];
    return `<div class="ach-item${on ? ' on' : ''}"><span class="ai">${a.ico}</span><div><b>${esc(a.t)}</b><small>${esc(a.d)}</small></div></div>`;
  }).join('');
}
function checkLevel() {
  const s = G.state, lv = levelFor(s.stats.love);
  if (lv.idx > G.lastLevelIdx) {
    G.lastLevelIdx = lv.idx;
    audio.levelUp();
    toast(`✨ Новый уровень дружбы: ${lv.title}!`, 3200);
    say(levelUpLine(lv), 3800);
    const pos = hammy.root.position.clone(); pos.y += 2.2;
    emojis.pop('star', pos, 10); emojis.pop('heart', pos, 6);
    journalAdd(s, { ico: '💞', text: `Наша дружба окрепла — теперь мы «${lv.title}»!` });
    saveNow();
  }
}
function addLove(n) { const s = G.state; s.stats.love = clamp(s.stats.love + n, 0, 100); checkLevel(); }
function addStat(stat, n) { const s = G.state; s.stats[stat] = clamp(s.stats[stat] + n, 0, 100); }

// =================== MODALS ===================
function openModal(id) {
  const el = $(id); if (!el) return;
  el.classList.remove('hidden');
  G.modal = id;
  audio.pop();
}
function closeModal(id) {
  const el = $(id); if (!el) return;
  el.classList.add('hidden');
  if (G.modal === id) G.modal = null;
  audio.pop();
}
function anyOverlayOpen() {
  return !!document.querySelector('.modal:not(.hidden), #finale:not(.hidden), #photo-card:not(.hidden), #stargame:not(.hidden)');
}

// =================== START SCREEN ===================
function fillMonthSelect(sel, value) {
  sel.innerHTML = MONTHS_NOM.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
  sel.value = String(value || 1);
}
function fillDaySelect(daySel, month, value) {
  const max = daysInMonth(2024, Number(month) || 1);
  const cur = Math.min(max, Math.max(1, Number(value) || 1));
  let html = '';
  for (let d = 1; d <= max; d++) html += `<option value="${d}">${d}</option>`;
  daySel.innerHTML = html; daySel.value = String(cur);
}
function setBdaySelects(daySel, monthSel, bday) {
  const b = clampBirthday(bday || CONFIG.defaultBirthday);
  fillMonthSelect(monthSel, b.month);
  fillDaySelect(daySel, b.month, b.day);
}
function initStartScreen() {
  const saved = !!G.state;
  const bday = saved ? G.state.birthday : CONFIG.defaultBirthday;
  setBdaySelects($('#bday-day'), $('#bday-month'), bday);
  $('#bday-month').addEventListener('change', () => fillDaySelect($('#bday-day'), $('#bday-month').value, $('#bday-day').value));
  if (G.state) {
    $('#name-input').value = G.state.name || '';
    $('#start-sub').innerHTML = `С возвращением! Хэмми уже заскучал…<br>Всё ещё <b>${esc(G.state.name || 'друг')}</b>? Можно поменять имя или дату рождения.`;
    $('#start-btn-text').textContent = 'Продолжить игру!';
  } else {
    $('#name-input').value = '';
  }
}

// =================== DAILY QUEST ===================
function questTick(kind, itemId = null, amount = 1) {
  const q = G.state.quest; if (!q || q.done) return;
  questProgress(G.state, kind, itemId, amount);
  if (G.state.quest.done) settleQuest();
}
function settleQuest() {
  const s = G.state, q = s.quest;
  if (!q || !q.done || q.claimed) return;
  q.claimed = true;
  addCoins(s, q.reward);
  s.counters.quests++;
  audio.coin();
  toast(`📜 Просьба выполнена! +${q.reward} 🪙`, 3000);
  setTimeout(() => say(questDoneLine(q), 3400), 1300);
  journalAdd(s, { ico: '📜', text: `Просьба выполнена: ${q.text.toLowerCase()} (+${q.reward} монеток)` });
  checkAch(); saveNow(); syncHUD();
}
function canAct() {
  if (G.phase !== 'free') return false;
  if (G.busy || performance.now() < G.actionLock) return false;
  return true;
}

// =================== INTERACTIONS ===================
function reactClick() {
  if (G.phase !== 'free') return;
  if (G.night) { say(nightClickLine(), 2200); return; }
  if (!canAct()) return;
  const s = G.state;
  G.actionLock = performance.now() + 850;
  s.counters.clicks++;
  audio.squeak();
  const acts = ['hop', 'wave', 'blush'];
  hammy.setAction(acts[Math.floor(Math.random() * acts.length)], 1.1);
  const ctx = buildCtx();
  if (G.daysTo > 0 && G.daysTo <= 7 && Math.random() < .22) say(birthdayCountdownLine(ctx), 3400);
  else say(clickLine(ctx), 2800);
  addLove(.6); addStat('mood', 1.5);
  emojis.pop('heart', hammy.root.position.clone().add(new THREE.Vector3(0, 2.1, 0)), 2);
  checkAch(); syncHUD(); saveNow();
}

async function doPet() {
  if (!canAct()) return;
  const s = G.state; G.busy = true; G.actionLock = performance.now() + 1500;
  s.counters.pet++;
  hammy.setAction('blush', 1.6, 'idle'); audio.giggle();
  say(petLine(buildCtx()), 3200);
  addLove(5); addStat('mood', 2);
  emojis.pop('heart', hammy.root.position.clone().add(new THREE.Vector3(0, 2.0, 0)), 4);
  questTick('pet');
  checkAch(); syncHUD(); saveNow();
  setTimeout(() => { G.busy = false; }, 900);
}

function openFeedPicker() {
  if (G.phase !== 'free') return;
  if (G.night) { toast('Тс-с… хомячок спит 🌙💤', 1800); return; }
  const s = G.state;
  const ids = FOOD_IDS.filter(id => itemCount(s, id) > 0);
  if (!ids.length) {
    audio.pop(); say('В сумочке пока нет угощений… Загляни в магазин 🛒', 3000);
    return;
  }
  $('#feed-list').innerHTML = ids.map(id => {
    const it = ITEMS[id], n = itemCount(s, id);
    return `<button class="choice-btn" data-feed="${id}">
      <span class="item-ico">${it.ico}</span>
      <span><b>${esc(it.name)}</b><small>+${it.food} сытость · +${it.love} 💗 · +${it.mood} 😊</small></span>
      <span class="choice-meta">×${n}</span></button>`;
  }).join('');
  $$('#feed-list .choice-btn').forEach(b => b.addEventListener('click', () => {
    closeModal('#feed-picker'); feedItem(b.dataset.feed);
  }));
  openModal('#feed-picker');
}

async function feedItem(id) {
  const s = G.state; if (!s) return;
  if (!canAct()) return;
  if (itemCount(s, id) < 1) return;
  const ctx = buildCtx();
  if (s.stats.food >= 98) {
    hammy.setAction('sad', 1.2, 'idle'); audio.pop();
    say(hungryRefuseLine(ctx), 3200); return;
  }
  const it = ITEMS[id]; if (!it) return;
  G.busy = true; G.actionLock = performance.now() + 2800;
  removeItem(s, id, 1);
  s.counters.feed++;
  audio.pop();
  say(`Ой! Это мне? ${it.ico}`, 1500);
  hammy.setAction('notice', .7, 'wave');
  await wait(720);
  const from = new THREE.Vector3(1.5, .95, 1.3);
  const to = new THREE.Vector3(); hammy.head.getWorldPosition(to); to.y -= .08; to.z += .35;
  if (id === 'strawberry') {
    strawberry.visible = true; strawberry.position.copy(from);
    await tween(.65, t => { strawberry.position.lerpVectors(from, to, ease(t)); strawberry.rotation.y = t * 8; });
    strawberry.visible = false;
  } else {
    await flySprite(it.ico, from, to, .65, .4);
  }
  hammy.setAction('eat', 2.0, 'wash'); audio.munch();
  addStat('food', it.food); addLove(it.love); addStat('mood', it.mood);
  await wait(480);
  const line = G.isBirthday ? feedBirthdayLine(ctx, id) : feedLine(ctx, id, Math.random, it);
  say(line, 3200);
  emojis.pop('heart', to.clone().add(new THREE.Vector3(0, .7, 0)), 4);
  questTick('feed', id);
  checkAch(); syncHUD(); saveNow();
  await wait(1300);
  G.busy = false;
}

async function doPlay() {
  if (!canAct()) return;
  const s = G.state; G.busy = true; G.actionLock = performance.now() + 2800;
  s.counters.play++;
  const ctx = buildCtx();
  ball.visible = true; ball.position.set(-1.8, .95, 1.6);
  audio.pop(); say('Урааа! Мячик!! ⭐', 1500);
  hammy.setAction('notice', .6, 'hop');
  await wait(600);
  const from = ball.position.clone(), to = new THREE.Vector3(); hammy.head.getWorldPosition(to); to.y += .55; to.z += .15;
  await tween(.7, t => { ball.position.lerpVectors(from, to, ease(t)); ball.rotation.x = t * 10; });
  hammy.setAction('dance', 2.4, 'wave'); audio.squeak();
  addStat('mood', 12); addLove(2);
  emojis.pop('star', to, 6);
  await wait(850);
  ball.visible = false;
  say(playLine(ctx), 3000);
  questTick('play');
  checkAch(); syncHUD(); saveNow();
  await wait(1100);
  G.busy = false;
}

async function doBrush() {
  if (!canAct()) return;
  const s = G.state; G.busy = true; G.actionLock = performance.now() + 2400;
  s.counters.brush++;
  hammy.setAction('groom', 2.3, 'idle'); audio.brush();
  const top = hammy.root.position.clone().add(new THREE.Vector3(0, 2.0, 0));
  emojis.pop('spark', top, 6);
  say(brushLine(buildCtx()), 3200);
  addStat('clean', 22); addStat('mood', 3); addLove(1);
  checkAch(); syncHUD(); saveNow();
  await wait(1300);
  G.busy = false;
}

async function doGift() {
  if (!canAct()) return;
  const s = G.state; G.busy = true; G.actionLock = performance.now() + 3200;
  s.counters.gift++;
  const g = buildGiftMini(); g.position.set(1.4, .7, 1.8); scene.add(g);
  audio.rustle(); say('Это мне?! 🥹', 1800);
  await wait(650);
  const from = g.position.clone(), to = hammy.root.position.clone(); to.z += .5; to.y += .22;
  await tween(.65, t => { g.position.lerpVectors(from, to, ease(t)); g.rotation.y = t * 3; });
  hammy.setAction('hug', 2.6, 'dance'); audio.giggle();
  addLove(8); addStat('mood', 6);
  emojis.pop('heart', to.clone().add(new THREE.Vector3(0, 1.3, 0)), 6);
  say(giftLine(buildCtx()), 3000);
  checkAch(); syncHUD(); saveNow();
  await wait(2400);
  scene.remove(g);
  G.busy = false;
}

async function doPhoto() {
  if (!canAct()) return;
  const s = G.state; G.actionLock = performance.now() + 99999;
  s.counters.photo++;
  audio.camera();
  $('#flash').classList.add('go'); await wait(140); $('#flash').classList.remove('go');
  const img = $('#photo-img'); img.src = renderer.domElement.toDataURL('image/png');
  $('.photo-cap').textContent = G.isBirthday ? 'С днём рождения! 🎂' : 'Наше уютное фото 📸';
  $('#photo-card').classList.remove('hidden');
  checkAch(); saveNow();
}

const ACTIONS = { pet: doPet, feed: openFeedPicker, play: doPlay, brush: doBrush, gift: doGift, photo: doPhoto };

// =================== DAILY LETTER ===================
function letterRewardForToday() {
  const s = G.state;
  const coins = G.isBirthday ? 30 : 10 + ((s.streak || 0) >= 3 ? 5 : 0);
  const ids = Object.keys(CROPS);
  const idx = Math.floor(rand01(G.todayKey + ':seed:' + s.name) * ids.length) % ids.length;
  return { coins, seedId: seedIdFor(ids[idx]) };
}
function openLetter() {
  if (G.phase !== 'free') return;
  if (G.busy) return;
  if (!G.hasLetter) {
    audio.pop(); say('Писем пока нет… Я напишу новое завтра! 💌', 2800);
    toast('📮 Новое письмо появится завтра', 2000); return;
  }
  const s = G.state, reward = letterRewardForToday(), ctx = buildCtx();
  const seed = ITEMS[reward.seedId];
  const seedName = CROPS[seed.crop]?.name || '';
  $('#letter-head').textContent = G.isBirthday ? '🎂 Поздравительное письмо от Хэмми' : '💌 Письмо от Хэмми';
  $('#letter-text').textContent = G.isBirthday
    ? letterText(ctx, Math.random, { birthday: true, seedName })
    : letterText(ctx, Math.random, { seedName });
  $('#letter-reward').innerHTML = `<span>🪙 +${reward.coins} монеток</span><span>${CROPS[seed.crop]?.ico || '🌱'} Семена: ${esc(seedName)}</span>`;
  G.letterReward = reward;
  openModal('#letter-modal'); audio.mail();
}
function claimLetter() {
  if (!G.hasLetter || !G.letterReward) { closeModal('#letter-modal'); return; }
  const s = G.state, r = G.letterReward;
  addCoins(s, r.coins); addItem(s, r.seedId, 1);
  s.counters.letters++;
  s.mailDay = G.todayKey;
  G.hasLetter = false; G.letterReward = null;
  journalAdd(s, { ico: G.isBirthday ? '🎂' : '💌', text: `Письмо из почтового ящика: +${r.coins} монеток и семечко (${ITEMS[r.seedId].short})` });
  audio.coin(); audio.sparkle();
  toast(`💌 +${r.coins} 🪙 и семечко в сумочке!`, 2800);
  emojis.pop('heart', new THREE.Vector3(0, 2, 0), 5);
  closeModal('#letter-modal');
  syncWorld(); syncHUD(); checkAch(); saveNow();
}

// =================== STAR MINI-GAME ===================
const SG = G.sg;
function sgClearStars() {
  for (const st of SG.stars) st.el && st.el.remove();
  SG.stars.length = 0;
}
function openStarGame() {
  if (G.phase !== 'free') return;
  closeModal('#menu');
  $('#stargame').classList.remove('hidden');
  $('#sg-overlay').classList.remove('hidden');
  $('#sg-text').textContent = 'Лови звёздочки, пока они не упали! Каждая — монетка, а золотая — целых три!';
  $('#sg-start').textContent = 'Ловить! ✨';
  SG.running = false; sgClearStars();
  $('#sg-score').textContent = '0'; $('#sg-time').textContent = '20';
  hideBubble(); audio.pop();
}
function startStarGame() {
  SG.running = true; SG.score = 0; SG.coins = 0; SG.caught = 0; SG.timeLeft = 20; SG.spawnT = .15; SG.combo = 0; SG.startedAt = performance.now();
  sgClearStars();
  $('#sg-overlay').classList.add('hidden');
  $('#sg-score').textContent = '0'; $('#sg-time').textContent = '20';
  hideBubble(); audio.sparkle();
}
function sgSpawn() {
  const area = $('#sg-area'); if (!area) return;
  const w = area.clientWidth || innerWidth, h = area.clientHeight || innerHeight;
  const gold = Math.random() < .12, size = gold ? 62 : 50;
  const x = 8 + Math.random() * Math.max(20, w - size - 16);
  const el = document.createElement('button');
  el.className = 'sg-star' + (gold ? ' gold' : ''); el.textContent = gold ? '🌟' : '⭐';
  el.style.left = x + 'px'; el.style.top = '-60px'; el.setAttribute('aria-label', 'звёздочка');
  const st = { el, x, y: -60, vy: 92 + Math.random() * 78 + (20 - SG.timeLeft) * 3.4, gold, dead: false, size };
  const onHit = ev => { if (ev) ev.preventDefault(); sgCatch(st); };
  el.addEventListener('pointerdown', onHit);
  el.addEventListener('click', onHit);
  area.appendChild(el); SG.stars.push(st);
}
function sgCatch(st) {
  if (!SG.running || st.dead) return;
  st.dead = true;
  const pts = st.gold ? 3 : 1;
  SG.score += pts; SG.coins += pts; SG.caught++; SG.combo++;
  audio.catchStar(SG.combo);
  st.el.classList.add('caught');
  const fl = document.createElement('div'); fl.className = 'sg-float'; fl.textContent = '+' + pts;
  fl.style.left = (st.x + 12) + 'px'; fl.style.top = Math.max(10, st.y) + 'px';
  $('#sg-area').appendChild(fl); setTimeout(() => fl.remove(), 720);
  setTimeout(() => { st.el && st.el.remove(); }, 280);
  const i = SG.stars.indexOf(st); if (i >= 0) SG.stars.splice(i, 1);
  $('#sg-score').textContent = String(SG.score);
}
function endStarGame() {
  if (!SG.running) return; SG.running = false;
  sgClearStars();
  const s = G.state, score = SG.score, coins = SG.coins;
  if (s) {
    if (coins > 0) addCoins(s, coins);
    s.counters.stars += SG.caught;
    if (score > 0) {
      journalAdd(s, { ico: '🌟', text: `«Звёздный дождь»: поймано ${SG.caught} звёздочек, заработано ${coins} монеток` });
    }
    checkAch(); saveNow(); syncHUD();
  }
  const line = starGameLine(score, Math.random);
  say(score > 0 ? line : 'Ничего-ничего! В следующий раз звёзды точно не уйдут! 🌟', 3400);
  if (score > 0) audio.bell();
  $('#sg-overlay').classList.remove('hidden');
  $('#sg-text').innerHTML = `${esc(line)}${coins > 0 ? `<br><b>Награда: +${coins} 🪙</b>` : ''}`;
  $('#sg-start').textContent = 'Ещё раз! ✨';
}
function closeStarGame() {
  SG.running = false; sgClearStars();
  $('#stargame').classList.add('hidden');
  audio.pop();
}
function updateStarGame(dt) {
  if (!SG.running) return;
  SG.timeLeft -= dt;
  if (SG.timeLeft <= 0) { SG.timeLeft = 0; $('#sg-time').textContent = '0'; endStarGame(); return; }
  $('#sg-time').textContent = String(Math.ceil(SG.timeLeft));
  SG.spawnT -= dt;
  if (SG.spawnT <= 0) {
    sgSpawn();
    SG.spawnT = Math.max(.24, .5 - (20 - SG.timeLeft) * .012) * (.75 + Math.random() * .5);
  }
  const area = $('#sg-area'), h = (area && area.clientHeight) || innerHeight;
  for (let i = SG.stars.length - 1; i >= 0; i--) {
    const st = SG.stars[i];
    if (st.dead) { SG.stars.splice(i, 1); continue; }
    st.y += st.vy * dt;
    st.el.style.top = st.y + 'px';
    if (st.y > h + 20) {
      st.el.remove(); SG.stars.splice(i, 1); SG.combo = 0;
      audio.missStar();
    }
  }
}

// =================== GARDEN UI ===================
function plural(n, forms) { const a = Math.abs(n) % 100, b = a % 10; if (a > 10 && a < 20) return forms[2]; if (b > 1 && b < 5) return forms[1]; if (b === 1) return forms[0]; return forms[2]; }
function renderGarden() {
  const s = G.state, wrap = $('#garden-plots');
  if (!wrap) return;
  let html = '';
  for (let i = 0; i < PLOT_COUNT; i++) {
    const p = s.plots[i];
    if (!p) {
      html += `<div class="plot-card empty" data-plot="${i}">
        <div class="plot-num">Грядка №${i + 1}</div>
        <div class="plot-emoji">🟫</div>
        <div class="plot-name">Пусто</div>
        <div class="plot-stage">Здесь можно посадить семечко</div>
        <div class="plot-actions"><button class="btn-mini" data-plant="${i}">🌱 Посадить</button></div></div>`;
      continue;
    }
    const gi = growthInfo(p, G.todayIdx); if (!gi) continue;
    const c = gi.crop, watered = isWateredOn(p, G.todayKey);
    const stageIco = gi.ready ? c.ico : ['🟤', '🌱', '🌿', c.ico, c.ico][gi.stage];
    let stageText = STAGE_LABEL[gi.stage];
    if (!gi.ready) stageText += ` · ${gi.daysLeft} ${plural(gi.daysLeft, ['день', 'дня', 'дней'])}`;
    html += `<div class="plot-card${gi.ready ? ' ready' : ''}" data-plot="${i}">
      <div class="plot-num">Грядка №${i + 1}</div>
      <div class="plot-emoji">${stageIco}</div>
      <div class="plot-name">${c.name}</div>
      <div class="plot-stage">${stageText}</div>
      <div class="bar"><div style="width:${Math.round(gi.ratio * 100)}%"></div></div>
      <div class="plot-actions">
        ${gi.ready
          ? `<button class="btn-mini" data-harvest="${i}">🧺 Собрать</button>`
          : watered
            ? `<button class="btn-mini ghost" disabled>💧 Полито ✓</button>`
            : `<button class="btn-mini ghost" data-water="${i}">💧 Полить</button>`}
      </div></div>`;
  }
  wrap.innerHTML = html;
  $$('#garden-plots [data-plant]').forEach(b => b.addEventListener('click', () => openSeedPicker(Number(b.dataset.plant))));
  $$('#garden-plots [data-harvest]').forEach(b => b.addEventListener('click', () => doHarvest(Number(b.dataset.harvest))));
  $$('#garden-plots [data-water]').forEach(b => b.addEventListener('click', () => doWater(Number(b.dataset.water))));
  // water-all availability
  let dry = 0;
  for (const p of s.plots) { if (!p) continue; const gi = growthInfo(p, G.todayIdx); if (gi && !gi.ready && !isWateredOn(p, G.todayKey)) dry++; }
  const wb = $('#water-all-btn');
  wb.disabled = dry === 0;
  wb.textContent = dry > 0 ? `💧 Полить всё (${dry})` : '💧 Всё полито';
}
function openGarden() {
  closeModal('#menu');
  renderGarden();
  openModal('#garden-panel');
}
function openSeedPicker(idx) {
  const s = G.state;
  G.wizardPlot = idx;
  const ids = Object.keys(CROPS).map(c => seedIdFor(c)).filter(id => itemCount(s, id) > 0);
  $('#seed-picker-sub').textContent = `Грядка №${idx + 1}: выбери семечко`;
  if (!ids.length) {
    $('#seed-list').innerHTML = `<div class="empty-note">Семян пока нет… Загляни в магазин 🛒 или проверь почтовый ящик 💌</div>
      <div class="modal-actions"><button class="btn-mini ghost" id="seed-go-shop">🛒 В магазин</button></div>`;
    const go = $('#seed-go-shop'); if (go) go.addEventListener('click', () => { closeModal('#seed-picker'); openShop(); });
  } else {
    $('#seed-list').innerHTML = ids.map(id => {
      const it = ITEMS[id], c = CROPS[it.crop];
      return `<button class="choice-btn" data-seed="${c.id}">
        <span class="item-ico">${c.ico}</span>
        <span><b>${esc(c.name)}</b><small>Растёт ${c.days} ${plural(c.days, ['день', 'дня', 'дней'])} · урожай ×${c.yield}</small></span>
        <span class="choice-meta">×${itemCount(s, id)}</span></button>`;
    }).join('');
    $$('#seed-list [data-seed]').forEach(b => b.addEventListener('click', () => chooseSeed(b.dataset.seed)));
  }
  openModal('#seed-picker');
}
function chooseSeed(cropId) {
  const s = G.state, idx = G.wizardPlot;
  if (idx < 0 || idx >= PLOT_COUNT) { closeModal('#seed-picker'); return; }
  const itemId = seedIdFor(cropId);
  if (itemCount(s, itemId) < 1) return;
  if (s.plots[idx]) { closeModal('#seed-picker'); return; }
  removeItem(s, itemId, 1);
  const res = plantCrop(s.plots, idx, cropId, G.todayIdx, G.todayKey);
  if (!res.ok) { addItem(s, itemId, 1); return; }
  s.counters.planted++;
  G.wizardPlot = -1;
  closeModal('#seed-picker');
  audio.plant();
  say(plantLine(buildCtx(), cropId), 3000);
  toast(`🌱 Посажено: ${CROPS[cropId].name}`, 2200);
  emojis.pop('spark', new THREE.Vector3(W.garden.position.x + W.garden.userData.plots[idx].x, 1.1, W.garden.position.z + W.garden.userData.plots[idx].z), 4);
  checkAch(); syncWorld(); syncHUD(); saveNow();
  if (!$('#garden-panel').classList.contains('hidden')) renderGarden();
}
function doWater(idx) {
  const s = G.state, p = s.plots[idx];
  if (!p) return;
  const res = waterPlot(p, G.todayKey, G.todayIdx);
  if (!res.ok) { toast(res.reason === 'already' ? 'Эта грядка уже полита сегодня 💧' : 'Растение уже созрело — пора собирать! 🧺', 1900); return; }
  s.counters.watered++;
  audio.water();
  say(waterLine(buildCtx()), 2600);
  questTick('water');
  checkAch(); syncWorld(); syncHUD(); saveNow();
  if (!$('#garden-panel').classList.contains('hidden')) renderGarden();
}
function doWaterAll() {
  const s = G.state;
  const n = waterAll(s.plots, G.todayKey, G.todayIdx);
  if (n <= 0) { toast('Все грядки уже политы 💧', 1800); return; }
  s.counters.watered += n;
  audio.water();
  toast(`💧 Полито грядок: ${n}`, 2000);
  say(waterLine(buildCtx()), 2600);
  questTick('water', null, n);
  checkAch(); syncWorld(); syncHUD(); saveNow();
  renderGarden();
}
function doHarvest(idx) {
  const s = G.state;
  const res = harvestPlot(s.plots, idx, G.todayIdx);
  if (!res.ok) return;
  addItem(s, res.item, res.count);
  s.counters.harvest++;
  audio.harvest();
  const c = CROPS[res.crop];
  say(harvestLine(buildCtx(), res.crop), 3000);
  toast(`${c.ico} ${c.name} ×${res.count} — в сумочку!`, 2600);
  addLove(2); addStat('mood', 2);
  emojis.pop('star', new THREE.Vector3(W.garden.position.x + W.garden.userData.plots[idx].x, 1.2, W.garden.position.z + W.garden.userData.plots[idx].z), 5);
  questTick('harvest');
  checkAch(); syncWorld(); syncHUD(); saveNow();
  if (!$('#garden-panel').classList.contains('hidden')) renderGarden();
}

// =================== SHOP / BAG ===================
function shopRowHTML(id) {
  const it = ITEMS[id], s = G.state, price = it.price, have = itemCount(s, id);
  const ico = it.kind === 'seed' ? `${it.ico}<span class="seed-badge">${it.badge}</span>` : it.ico;
  return `<div class="item-row">
    <span class="item-ico">${ico}</span>
    <div class="item-info"><b>${esc(it.name)}</b><small>${esc(it.desc)}</small></div>
    <div class="item-btns"><span class="item-count">у тебя: ${have}</span>
      <button class="btn-mini" data-buy="${id}" ${s.coins >= price ? '' : 'disabled'}>🪙 ${price}</button></div></div>`;
}
function renderShop() {
  const s = G.state;
  $('#shop-coins').innerHTML = `🪙 ${s.coins}`;
  $('#shop-seeds').innerHTML = SHOP_SEEDS.map(shopRowHTML).join('');
  $('#shop-treats').innerHTML = SHOP_TREATS.map(shopRowHTML).join('');
  $$('#shop-panel [data-buy]').forEach(b => b.addEventListener('click', () => buyItem(b.dataset.buy)));
}
function openShop() {
  closeModal('#menu'); closeModal('#garden-panel'); closeModal('#bag-panel');
  renderShop(); openModal('#shop-panel');
}
function buyItem(id) {
  const s = G.state, it = ITEMS[id]; if (!it) return;
  if (s.coins < it.price) { audio.pop(); toast('Не хватает монеток 🪙', 1800); return; }
  addCoins(s, -it.price); addItem(s, id, 1);
  audio.coin();
  toast(`Куплено: ${it.kind === 'seed' ? it.name : it.name} 🛍️`, 1900);
  syncHUD(); saveNow();
  if (!$('#shop-panel').classList.contains('hidden')) renderShop();
}
function bagRowHTML(id) {
  const it = ITEMS[id], s = G.state, n = itemCount(s, id);
  const ico = it.kind === 'seed' ? `${it.ico}<span class="seed-badge">${it.badge}</span>` : it.ico;
  const meta = it.kind === 'seed'
    ? `<small>Сажаются в садике 🌱</small>`
    : `<small>+${it.food || 0} 🍽 · +${it.love || 0} 💗 · +${it.mood || 0} 😊</small>`;
  const btns = it.kind === 'seed'
    ? `<span class="item-count">×${n}</span>`
    : `<span class="item-count">×${n}</span>
       <button class="btn-mini" data-bag-feed="${id}">😋 Покормить</button>
       <button class="btn-mini ghost" data-bag-sell="${id}">💰 +${it.sell} 🪙</button>`;
  return `<div class="item-row"><span class="item-ico">${ico}</span>
    <div class="item-info"><b>${esc(it.name)}</b>${meta}</div>
    <div class="item-btns">${btns}</div></div>`;
}
function renderBag() {
  const s = G.state;
  const food = FOOD_IDS.filter(id => itemCount(s, id) > 0);
  const seeds = SHOP_SEEDS.filter(id => itemCount(s, id) > 0);
  let html = '';
  if (!food.length && !seeds.length) {
    html = `<div class="empty-note">В сумочке пока пусто… Загляни в магазин 🛒 или собери урожай в садике 🌱</div>`;
  } else {
    if (food.length) html += `<div class="shop-section-title">🍓 Угощения и урожай</div><div class="item-list">${food.map(bagRowHTML).join('')}</div>`;
    if (seeds.length) html += `<div class="shop-section-title">🌱 Семена</div><div class="item-list">${seeds.map(bagRowHTML).join('')}</div>`;
  }
  $('#bag-list').innerHTML = html;
  const total = food.reduce((sum, id) => sum + itemCount(s, id) * (ITEMS[id].sell || 0), 0);
  const sellAll = $('#bag-sell-all');
  sellAll.disabled = total <= 0;
  sellAll.textContent = total > 0 ? `💰 Продать весь урожай (+${total} 🪙)` : '💰 Продавать пока нечего';
  $$('#bag-list [data-bag-feed]').forEach(b => b.addEventListener('click', () => { closeModal('#bag-panel'); feedItem(b.dataset.bagFeed); }));
  $$('#bag-list [data-bag-sell]').forEach(b => b.addEventListener('click', () => sellItem(b.dataset.bagSell)));
}
function openBag() { closeModal('#menu'); renderBag(); openModal('#bag-panel'); }
function sellItem(id) {
  const s = G.state, it = ITEMS[id]; if (!it || !it.sell) return;
  if (!removeItem(s, id, 1)) return;
  addCoins(s, it.sell); audio.coin();
  toast(`Продано: ${it.name} (+${it.sell} 🪙)`, 1900);
  renderBag(); syncHUD(); saveNow();
}
function sellAll() {
  const s = G.state; let total = 0, count = 0;
  for (const id of FOOD_IDS) {
    const n = itemCount(s, id), it = ITEMS[id];
    if (n > 0 && it.sell) { total += n * it.sell; count += n; removeItem(s, id, n); }
  }
  if (total <= 0) return;
  addCoins(s, total); audio.coin();
  toast(`💰 Продано ${count} шт. — в копилке +${total} 🪙`, 2600);
  renderBag(); syncHUD(); checkAch(); saveNow();
}

// =================== JOURNAL / SETTINGS ===================
function renderJournal() {
  const s = G.state, c = s.counters;
  const days = Math.max(1, G.todayIdx - dayIndexOf(new Date(s.createdAt || Date.now())) + 1);
  const stats = [
    ['📅', days, 'дней вместе'], ['🔥', s.streak || 0, 'серия дней'], ['🏆', s.bestStreak || 0, 'рекорд серии'],
    ['🌱', c.planted || 0, 'посажено'], ['🧺', c.harvest || 0, 'собрано'], ['📜', c.quests || 0, 'просьб выполнено'],
    ['💌', c.letters || 0, 'писем прочитано'], ['🌟', c.stars || 0, 'звёзд поймано'], ['🪙', c.coinsEarned || 0, 'монет заработано'],
  ];
  $('#journal-stats').innerHTML = stats.map(([ico, v, l]) => `<div class="jstat"><span class="jv">${ico} ${v}</span><span class="jl">${l}</span></div>`).join('');
  const rows = s.journal || [];
  $('#journal-list').innerHTML = rows.length
    ? rows.map(e => {
      let label = '';
      try { const [y, m, d] = e.day.split('-').map(Number); label = `${d} ${MONTHS_GEN[m - 1]}`; } catch (err) { label = e.day || ''; }
      return `<div class="jrow"><span class="ji">${e.ico || '📖'}</span><div><b>${esc(e.text)}</b><small>${label}</small></div></div>`;
    }).join('')
    : `<div class="empty-note">Здесь появятся наши маленькие события и воспоминания 📖</div>`;
}
function openJournal() { closeModal('#menu'); renderJournal(); openModal('#journal-panel'); }

function openSettings() {
  closeModal('#menu');
  const s = G.state;
  $('#set-name').value = s.name || '';
  setBdaySelects($('#set-day'), $('#set-month'), s.birthday);
  G.setQ = s.settings.quality || (LITE ? 'low' : 'high');
  $$('#set-quality [data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === G.setQ));
  openModal('#settings-panel');
}
// "Уютная" vs "Лёгкая" graphics: pixel ratio + dynamic shadows (applied when settings are saved)
function applyGraphics() {
  if (NO_RENDER || LITE || !G.state) return;
  const low = (G.state.settings.quality || 'high') === 'low';
  renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  const wantShadow = !low;
  if (sun.castShadow !== wantShadow) {
    sun.castShadow = wantShadow;
    renderer.shadowMap.needsUpdate = true;
    scene.traverse(o => {
      if (!o.material) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) if (m) m.needsUpdate = true;
    });
  }
  G.qLow = low;
}
function saveSettings() {
  const s = G.state;
  const name = capName($('#set-name').value) || s.name;
  const month = Number($('#set-month').value) || s.birthday.month;
  const day = Number($('#set-day').value) || s.birthday.day;
  s.name = name; s.birthday = clampBirthday({ month, day });
  s.settings.quality = G.setQ || s.settings.quality || 'high';
  applyGraphics();
  refreshCalendar(effectiveNow());
  saveNow(); syncHUD();
  closeModal('#settings-panel');
  audio.bell();
  if (G.isBirthday) toast(`🎂 Сегодня твой день рождения, ${dear(name)}! Загляни в «Праздник»!`, 3400);
  else toast('Настройки сохранены ✨', 2200);
}

// =================== MENU ===================
function openMenu() {
  if (G.phase !== 'free') return;
  syncHUD();
  openModal('#menu');
}

// =================== DAY / NIGHT ===================
const _sunDir = new THREE.Vector3();
let nightLightsOn = false, dayTween = null, vignetteLast = -1;

function enterNight(silent = false) {
  const s = G.state; if (!s) return;
  if (!s.flags.sawNight) { s.flags.sawNight = true; checkAch(); }
  if (!silent) { toast('🌙 Хомячок устал и идёт спать…', 3000); say(sleepLine(Math.random), 2600); }
  hammy.root.position.copy(BEDSPOT); hammy.root.rotation.y = 1.9;
  hammy.setSad(false); hammy.setAction('sleepy', 0);
  saveNow();
}
function enterMorning(silent = false) {
  if (!silent) { toast('☀️ Доброе утро! Хомячок проснулся! 🐹', 3000); say(wakeLine(Math.random), 2600); }
  hammy.root.position.copy(HOME); hammy.root.rotation.y = .4;
  hammy.setAction('idle', 0);
}
function enterFree() {
  G.phase = 'free'; G.busy = false; G.actionLock = 0;
  if (G.night) enterNight(false); else { hammy.setAction('idle', 0); }
  syncWorld(); syncHUD();
}

// Applies the soft pastel time-of-day palette (see atmosphere.js):
// sky / fog colours, tinted hemisphere + sun + fill lights, sun direction, exposure, env sheen.
function updateDayNight(dt) {
  if (dayTween) { dayTween.t += dt; const p = Math.min(1, dayTween.t / dayTween.dur); G.dayT = (dayTween.from + dayTween.delta * ease(p)) % 24; if (p >= 1) dayTween = null; }
  const P = sampleAtmosphere(G.dayT, G.weather);
  const day = P.daylight, nf = P.stars;

  // sky dome, background, fog
  skyMat.uniforms.uTop.value.setHex(P.top); skyMat.uniforms.uBottom.value.setHex(P.bot);
  scene.background.setHex(P.bot);
  scene.fog.color.setHex(P.fog); scene.fog.near = P.fogNear; scene.fog.far = P.fogFar;

  // lights: pastel hemisphere + warm sun with an arc across the sky + cool fill
  hemi.color.setHex(P.sky); hemi.groundColor.setHex(P.gnd); hemi.intensity = P.hemi * .86;
  sun.color.setHex(P.sun); sun.intensity = P.sunI * 1.05;
  const elev = lerp(.22, 1.12, P.el), hz = Math.cos(elev) * 15;
  _sunDir.set(Math.cos(P.az) * hz, Math.sin(elev) * 15 + 1.2, Math.sin(P.az) * hz);
  sun.position.copy(_sunDir);
  fill.color.setHex(P.fill); fill.intensity = P.fillI * .85;
  rim.intensity = .14 + .4 * day;
  renderer.toneMappingExposure = P.exp * .97;

  // environment sheen follows daylight (day map / night map + intensity)
  const envKey = P.night ? 'night' : 'day';
  if (envKey !== envMode && envDay && envNight) { envMode = envKey; scene.environment = P.night ? envNight : envDay; }
  // env sheen: authored base values are tuned for the bright day map, night is a bit dimmer
  const envK = P.env / .72;
  for (const { m, base } of envMats) m.envMapIntensity = base * envK;

  stars.material.opacity = nf * (.72 + .28 * Math.sin(performance.now() / 430));
  moon.material.opacity = nf * .95;
  particles.material.uniforms.uTint.value.setHex(day > .4 ? 0xfff3d6 : 0xbcc8ff);
  W._night = nf;
  // far clouds & pond pick up the same pastel mood (keeps shader/basic materials from glowing at night)
  if (W.clouds) {
    const cc = P.night ? 0x8a92c9 : (day > .55 ? 0xffffff : (day > .25 ? 0xffe6dc : 0xc4b8e4));
    const gloomy = G.weather === 'rain' || G.weather === 'cloudy' || G.weather === 'snow';
    for (const c of W.clouds) { c.material.color.setHex(cc); c.material.opacity = c.userData.op * (gloomy ? 1 : (P.night ? .55 : 1)); }
  }
  if (W.pond && W.pond.userData.waterMat) {
    const u = W.pond.userData.waterMat.uniforms, dm = .34 + .66 * day;
    u.uA.value.setHex(0xa9e7f4).multiplyScalar(dm); u.uB.value.setHex(0x82d1ee).multiplyScalar(dm);
    u.uHi.value.setHex(day > .35 ? 0xffffff : 0xbfc8ff).multiplyScalar(.2 + .8 * day);
  }
  if (W.drift) W.drift.setDay(day);
  for (const p of (W.puddles || [])) p.material.color.setHex(day > .35 ? 0xb9e2f6 : 0x6776b4);
  if (vignetteEl) { const v = Math.round((.55 + .4 * nf) * 20) / 20; if (v !== vignetteLast) { vignetteLast = v; vignetteEl.style.opacity = v; } }

  const wantNight = day < .35;
  if (wantNight !== nightLightsOn) {
    nightLightsOn = wantNight;
    if (audio.ctx) audio.setRain(G.weather === 'rain' && !wantNight);
  }
  if (wantNight !== G.night) {
    G.night = wantNight;
    document.body.classList.toggle('night', wantNight);
    $('#daynight-btn').textContent = wantNight ? '☀️' : '🌙';
    if (G.phase === 'free') { if (wantNight) enterNight(); else enterMorning(); }
  }
}
function setDayTarget(h, dur = 5) {
  const cur = G.dayT; let delta = ((h - cur) % 24 + 24) % 24; if (delta < .1) delta = 24;
  dayTween = { from: cur, delta, t: 0, dur };
}

// =================== WANDER ===================
const WAYPOINTS = [[1.8, .9], [-1.5, 1.6], [2.3, -1.2], [-2.2, -.9], [-.5, 2.15], [1.9, 1.9], [-2.6, 1.2]].map(p => new THREE.Vector3(p[0], HOME.y, p[1]));
let wpIdx = -1, wanderPause = 5;
function updateWander(dt) {
  if (G.phase !== 'free' || G.night || G.busy || hammy.action === 'walk' || hammy.action !== 'idle') return;
  if (anyOverlayOpen()) return;
  wanderPause -= dt;
  if (wanderPause > 0) return;
  let i; do { i = Math.floor(Math.random() * WAYPOINTS.length); } while (i === wpIdx && WAYPOINTS.length > 1);
  wpIdx = i;
  const tgt = WAYPOINTS[i], start = hammy.root.position.clone();
  const dist = start.distanceTo(tgt); if (dist < .4) { wanderPause = 3 + Math.random() * 4; return; }
  hammy.setAction('walk', dist / 1.05, 'idle');
  const dir2 = tgt.clone().sub(start); const yaw = Math.atan2(dir2.x, dir2.z);
  const yaw0 = hammy.root.rotation.y; let dy = yaw - yaw0; while (dy > Math.PI) dy -= 6.2832; while (dy < -Math.PI) dy += 6.2832;
  tween(dist / 1.05, t => {
    if (G.phase !== 'free') return;
    hammy.root.position.lerpVectors(start, tgt, ease(t));
    const k = t < .2 ? t / .2 : t > .85 ? (1 - t) / .15 : 1;
    hammy.root.rotation.y = yaw0 + dy * k;
  });
  if (Math.random() < .3) audio.squeak();
  wanderPause = 7 + Math.random() * 8;
}

// =================== IDLE CHATTER / LIVE STATS ===================
function liveStats(dt) {
  if (G.phase !== 'free' || !G.state) return;
  G.decayAcc += dt;
  if (G.decayAcc < 1) return;
  const k = G.decayAcc / 3600; G.decayAcc = 0;
  const s = G.state.stats, d = CONFIG.decay;
  s.food = clamp(s.food - d.food * k, 8, 100);
  s.clean = clamp(s.clean - d.clean * k, 8, 100);
  let moodLoss = d.mood * k; if (s.food < 30) moodLoss += .5 * k; if (s.clean < 25) moodLoss += .3 * k;
  s.mood = clamp(s.mood - moodLoss, 12, 100);
  s.love = clamp(s.love - d.love * k, 15, 100);
}
function updateIdle(dt) {
  if (G.phase !== 'free' || !G.state) return;
  if (anyOverlayOpen()) { G.chatTimer = Math.max(G.chatTimer, 10); return; }
  const st = G.state.stats;
  const low = Math.min(st.food, st.clean, st.mood, st.love);
  hammy.setSad(!G.night && low < 28 && hammy.action === 'idle');
  G.chatTimer -= dt;
  if (G.chatTimer <= 0) {
    G.chatTimer = 26 + Math.random() * 14;
    if (G.busy || hammy.action !== 'idle') return;
    if (G.night) { if (Math.random() < .35) say(sleepLine(Math.random), 3200); return; }
    const s = G.state.stats;
    const lowStat = s.food < 25 ? 'food' : s.clean < 25 ? 'clean' : s.love < 25 ? 'love' : s.mood < 25 ? 'mood' : null;
    const line = lowStat && Math.random() < .7 ? lowStatLine(lowStat, Math.random) : idleLine(buildCtx(), Math.random);
    if (line) { say(line, 3600); if (Math.random() < .5) hammy.setAction('notice', .9, 'idle'); }
  }
}

// =================== CELEBRATION ===================
function resetCakeVisual() {
  W.cake.visible = true; W.cake.scale.setScalar(.0001); W.cake.rotation.y = 0;
  for (const c of W.cake.userData.candles) { c.userData.on = false; c.userData.flame.scale.setScalar(.0001); c.userData.glow.intensity = 0; }
}
async function celebrate(manual = false) {
  if (G.phase === 'celebrate' || !G.state) return;
  closeAllModals();
  G.phase = 'celebrate'; G.partyManual = !!manual; G.busy = true; G.actionLock = performance.now() + 9e6;
  hideBubble(); syncWorld();
  resetCakeVisual();
  W.balloonCluster.visible = true;
  for (const b of W.balloons) b.scale.setScalar(1);
  document.querySelector('[data-action="gift"]').classList.add('pulse');
  toast(`Это всё для тебя, ${G.state.name}! 💝`, 3000); audio.sparkle();
  hammy.setSad(false); hammy.setAction('idle', 0);
  await wait(1400);
  hammy.root.position.set(0, .16, -1.4); hammy.root.rotation.y = 0; hammy.setAction('wave', 1.6, 'idle');
  // cake appears with a scale pop
  await tween(.9, t => { const s = ease(t); W.cake.scale.setScalar(Math.max(.0001, s)); W.cake.rotation.y = (1 - t) * 4; });
  audio.bell(); await wait(450);
  for (const c of W.cake.userData.candles) { c.userData.on = true; c.userData.flame.scale.setScalar(1); c.userData.glow.intensity = .9; audio.pop(); await wait(240); }
  confetti.burst(new THREE.Vector3(0, 2.4, -3.1), { n: 120, up: 6 }); audio.confetti();
  emojis.pop('star', new THREE.Vector3(0, 2, -3.1), 8); emojis.pop('heart', new THREE.Vector3(0, 2, -3.1), 5);
  say(`${G.state.name}, загадывай желание… 🥺✨`, 4200); await wait(2900);
  if (G.phase !== 'celebrate') return;
  toast(`${G.state.name}, задуй свечки! Нажми на экран ✨`, 4200);
  await new Promise(res => {
    let t = 0;
    const done = () => { clearTimeout(t); canvas.removeEventListener('pointerdown', done); res(); };
    t = setTimeout(done, 7000);
    canvas.addEventListener('pointerdown', done);
  });
  if (G.phase === 'celebrate') await blowCandles();
}
async function blowCandles() {
  const s = G.state; if (!s) return;
  audio.blow(); hideBubble();
  for (const c of W.cake.userData.candles) {
    if (!c.userData.on) continue; c.userData.on = false;
    await tween(.35, t => { c.userData.flame.scale.setScalar(Math.max(.0001, 1 - t)); c.userData.glow.intensity = .9 * (1 - t); });
  }
  for (const c of W.cake.userData.candles) { c.userData.on = false; c.userData.flame.scale.setScalar(.0001); c.userData.glow.intensity = 0; }
  emojis.pop('smoke', new THREE.Vector3(0, 2.25, -3.1), 6);
  confetti.burst(new THREE.Vector3(0, 2.6, -3.1), { n: 180, up: 7, spread: 5 }); audio.confetti(); audio.fanfare();
  emojis.pop('heart', new THREE.Vector3(0, 2.4, -3.1), 10); emojis.pop('star', new THREE.Vector3(0, 2.4, -3.1), 10);
  hammy.setAction('dance', 3.2, 'idle');
  addStat('mood', 15); addLove(8);
  s.flags.blewUp = true;
  if (G.isBirthday) s.flags.birthdayCelebrated = true;
  s.celebratedOn = G.todayKey;
  journalAdd(s, { ico: '🎂', text: G.isBirthday ? 'Отпраздновали настоящий день рождения! Свечки задуты, желание загадано ✨' : 'Устроили весёлый праздник просто так! Свечки задуты ✨', day: G.todayKey });
  toast('Желание загадано! ✨', 2400);
  checkAch(); syncHUD(); saveNow();
  await wait(1900);
  const g = buildGiftMini(); g.scale.setScalar(.0001); g.position.set(0, .75, -.9); scene.add(g);
  await tween(.8, t => { g.scale.setScalar(Math.max(.0001, ease(t))); g.rotation.y = t * 6; });
  hammy.setAction('hug', 2.8, 'wave'); audio.giggle();
  const bonus = G.isBirthday ? 25 : 10;
  say(G.isBirthday ? `Это тебе! С днём рождения, ${G.state.name}! 🎁💗` : `Это тебе! Спасибо, что ты рядом, ${G.state.name}! 🎁💗`, 4200);
  await wait(2500);
  scene.remove(g);
  addCoins(s, bonus);
  toast(`🎁 +${bonus} монеток в копилку!`, 2600); audio.coin();
  syncHUD(); saveNow();
  showFinale();
}
function showFinale() {
  const name = G.state.name;
  finaleTxt.textContent = G.isBirthday
    ? `С днём рождения, ${name}!\nПусть твой мир всегда будет наполнен маленькими чудесами ♡`
    : `${name}, спасибо, что ты рядом!\nПусть каждый день будет чуть-чуть праздником ♡`;
  finaleEl.classList.remove('hidden'); audio.fanfare();
  confetti.burst(new THREE.Vector3(0, 3, 0), { n: 200, up: 6.5, spread: 4 });
  emojis.pop('heart', new THREE.Vector3(0, 2.6, 0), 8);
}
function onFinaleClose() {
  finaleEl.classList.add('hidden'); audio.sparkle();
  document.querySelector('[data-action="gift"]').classList.remove('pulse');
  if (!G.isBirthday) W.cake.visible = false;
  hideBubble();
  G.partyManual = false;
  G.phase = 'free'; G.busy = false; G.actionLock = 0;
  syncWorld();
  toast(G.isBirthday ? 'Какой чудесный день рождения! Играем дальше? 🐹' : 'Теперь просто играй и балуй хомячка! 🐹', 2800);
  // return the hamster home from the party table
  if (!G.night) { hammy.root.position.copy(HOME); hammy.root.rotation.y = .4; }
  enterFree();
}

// =================== INTRO ===================
async function startGame() {
  if (G.phase !== 'boot') return;
  trace('startGame begin');
  G.phase = 'intro';
  G.firstMeeting = !G.state.flags.metIntro;
  loaderEl.classList.add('fade');
  setTimeout(() => loaderEl.classList.add('hidden'), 800);
  startEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  audio.init(); audio.resume(); audio.startMusic();
  audio.setMuted(!!G.state.settings.muted);
  updateSoundIcon();
  trace('audio ok');
  G.dayT = initialHour(effectiveNow());
  syncWeather(); trace('syncWeather'); syncHUD(); trace('syncHUD'); syncWorld(); trace('syncWorld');
  G.state.flags.metIntro = true;
  checkAch(); trace('checkAch');
  await wait(600);
  trace('after 600');
  let ctx = buildCtx();
  trace('ctx built');
  const lines = greetingLines(ctx, Math.random);
  CAM.zoomTarget = 1.4;
  trace('A1', lines[0]);
  hammy.setAction('notice', 1.2, 'wave'); trace('A2'); audio.squeak(); trace('A3');
  await wait(900);
  trace('A4');
  say(lines[0], 3000); await wait(2500);
  trace('A5');
  hammy.setAction('hop', 1.4, 'wave'); audio.squeak();
  if (G.isBirthday) { confetti.burst(new THREE.Vector3(0, 2.5, .9), { n: 90 }); audio.confetti(); }
  trace('A6');
  say(lines[1], 3200); await wait(2600);
  trace('A7');
  hammy.setAction('wave', 2.2, 'idle'); audio.bell();
  say(lines[2], 4200); await wait(3400);
  trace('A8');
  CAM.zoomTarget = 1;
  // helpful hints: mail / daily quest / rain
  const ctx2 = buildCtx();
  if (G.visitInfo && G.visitInfo.rainWatered > 0) {
    await wait(400); say(rainWaterLine(G.visitInfo.rainWatered), 3000); await wait(2600);
  }
  if (G.hasLetter) {
    await wait(400); say(mailLines(ctx2, Math.random, G.isBirthday)[0], 3200); await wait(2500);
  } else if (G.state.quest && !G.state.quest.done) {
    await wait(400); say(questIntroLine(G.state.quest, Math.random), 3400); await wait(1500);
  }
  saveNow();
  hideBubble();
  if (G.isBirthday && G.state.celebratedOn !== G.todayKey) {
    await wait(300);
    celebrate(false);
  } else {
    G.actionLock = 0;
    enterFree();
    if (G.visitInfo && G.visitInfo.streakIncreased && G.state.streak > 1) toast(`🔥 Серия дней: ${G.state.streak}!`, 2200);
    else if (!G.firstMeeting) toast(`С возвращением, ${dear(G.state.name)}! 🐹💗`, 2400);
  }
}

// =================== NEW DAY ROLLOVER ===================
function closeAllModals() {
  for (const el of $$('.modal')) el.classList.add('hidden');
  G.modal = null; G.wizardPlot = -1;
}
function checkRollover() {
  if (DATE_OVERRIDE || !G.state) return;
  const now = new Date(), key = toDayKey(now);
  if (key === G.todayKey) return;
  handleNewDay(now);
}
function handleNewDay(now) {
  refreshCalendar(now);
  const info = processVisit(G.state, G.date, G.weather);
  G.visitInfo = info;
  G.hasLetter = G.state.mailDay !== G.todayKey;
  if (info.rainWatered > 0) journalAdd(G.state, { ico: '🌧️', text: `Дождик полил ${info.rainWatered} ${plural(info.rainWatered, ['грядку', 'грядки', 'грядок'])} за нас!`, day: G.todayKey });
  syncWeather(); syncWorld(); syncHUD(); checkAch(); saveNow();
  if (G.phase === 'free' || G.phase === 'intro') {
    toast(G.isBirthday ? '🎂 Сегодня твой день рождения!' : `☀️ Новый день · ${formatDateRu(G.date)}`, 3200);
    if (G.phase === 'free') {
      if (info.rainWatered > 0) say(rainWaterLine(info.rainWatered), 3200);
      if (G.isBirthday && G.state.celebratedOn !== G.todayKey) {
        setTimeout(() => { if (G.phase === 'free') celebrate(false); }, 3200);
      } else if (info.newQuest && G.state.quest) {
        setTimeout(() => { if (G.phase === 'free' && !anyOverlayOpen()) say(questIntroLine(G.state.quest, Math.random), 3400); }, 1500);
      }
    }
  }
}

// =================== RAYCAST / CANVAS POINTER ===================
const ray = new THREE.Raycaster(), m2 = new THREE.Vector2();
function rayHits(obj, e) {
  m2.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(m2, camera);
  return ray.intersectObject(obj, true).length > 0;
}
canvas.addEventListener('pointerdown', e => {
  if (G.phase !== 'free' || anyOverlayOpen() || G.busy) return;
  if (rayHits(hammy.root, e)) { reactClick(); return; }
  if (W.mailbox && rayHits(W.mailbox, e)) { openLetter(); return; }
  if (W.garden && rayHits(W.garden, e)) { openGarden(); return; }
});
canvas.addEventListener('pointermove', e => {
  if (G.phase === 'free' && !G.night && rayHits(hammy.root, e)) {
    const s = hamsterScreen(); hammy.lookAt((e.clientX - s.x) / 160, (s.y - e.clientY) / 160);
  }
  // hover affordance: pointer cursor over everything clickable in the diorama
  if (G.phase === 'free' && !anyOverlayOpen() && !G.busy) {
    const hit = rayHits(hammy.root, e) || (W.mailbox && rayHits(W.mailbox, e)) || (W.garden && rayHits(W.garden, e));
    if (canvas.style.cursor !== (hit ? 'pointer' : '')) canvas.style.cursor = hit ? 'pointer' : '';
  } else if (canvas.style.cursor) canvas.style.cursor = '';
});

// =================== UI EVENT BINDINGS ===================
function initEvents() {
  // start screen
  $('#name-form').addEventListener('submit', e => {
    e.preventDefault();
    if (G.phase !== 'boot') return;
    const name = capName($('#name-input').value);
    if (!name) { $('#name-input').focus(); return; }
    const bday = clampBirthday({ month: Number($('#bday-month').value), day: Number($('#bday-day').value) });
    const now = effectiveNow();
    if (!G.state) {
      G.state = createState({ name, birthday: bday, now });
      G.awayHours = 0; G.lastLevelIdx = 0;
      refreshCalendar(now); G.dayT = initialHour(now);
      G.visitInfo = processVisit(G.state, G.date, G.weather);
      G.hasLetter = G.state.mailDay !== G.todayKey;
    } else {
      G.state.name = name; G.state.birthday = bday;
      refreshCalendar(now);
      if (HOUR_OVERRIDE == null) G.dayT = initialHour(now);
    }
    syncWeather();
    startGame();
  });

  // HUD action buttons
  $$('.action-btn').forEach(b => b.addEventListener('click', () => {
    if (G.phase !== 'free') return;
    if (G.night) { toast('Тс-с… хомячок спит 🌙💤', 1800); return; }
    if (G.busy || performance.now() < G.actionLock) return;
    const fn = ACTIONS[b.dataset.action]; if (fn) fn();
  }));

  // top-right buttons
  $('#menu-btn').addEventListener('click', openMenu);
  $('#achieve-btn').addEventListener('click', () => {
    if (G.phase !== 'free') return;
    renderAch(); openModal('#achieve');
    achPending = 0; $('#ach-badge').classList.add('hidden');
  });
  $('#ach-close').addEventListener('click', () => { closeModal('#achieve'); achPending = 0; $('#ach-badge').classList.add('hidden'); });
  $('#sound-btn').addEventListener('click', () => {
    if (!audio.ctx) { audio.init(); audio.resume(); audio.startMusic(); if (G.state) audio.setMuted(!!G.state.settings.muted); }
    const next = !audio.muted;
    audio.setMuted(next);
    if (G.state) { G.state.settings.muted = next; saveNow(); }
    updateSoundIcon(); audio.pop();
  });
  $('#daynight-btn').addEventListener('click', () => {
    if (G.phase !== 'free' || G.busy) return;
    setDayTarget(G.night ? 9.5 : 21.5, 6); audio.pop();
    toast(G.night ? '☀️ Разгоняем тучи — утро!' : '🌙 Вечереется…', 1800);
  });

  // menu tiles
  $$('#menu [data-menu]').forEach(b => b.addEventListener('click', () => {
    const m = b.dataset.menu;
    if (m === 'garden') openGarden();
    else if (m === 'shop') openShop();
    else if (m === 'bag') openBag();
    else if (m === 'journal') openJournal();
    else if (m === 'stargame') { closeModal('#menu'); openStarGame(); }
    else if (m === 'party') { closeModal('#menu'); celebrate(true); }
    else if (m === 'settings') openSettings();
  }));

  // close buttons + backdrop clicks
  $$('[data-close]').forEach(b => b.addEventListener('click', () => {
    const id = '#' + b.dataset.close;
    closeModal(id);
    if (b.dataset.close === 'achieve') { achPending = 0; $('#ach-badge').classList.add('hidden'); }
    if (b.dataset.close === 'seed-picker') G.wizardPlot = -1;
  }));
  $$('.modal').forEach(m => m.addEventListener('pointerdown', e => {
    if (e.target !== m) return;
    if (m.id === 'letter-modal' || m.id === 'stargame') return;
    closeModal('#' + m.id);
    if (m.id === 'achieve') { achPending = 0; $('#ach-badge').classList.add('hidden'); }
    if (m.id === 'seed-picker') G.wizardPlot = -1;
  }));

  // garden panel
  $('#water-all-btn').addEventListener('click', doWaterAll);
  $('#garden-shop-btn').addEventListener('click', () => { closeModal('#garden-panel'); openShop(); });

  // bag
  $('#bag-sell-all').addEventListener('click', sellAll);

  // letter
  $('#letter-close').addEventListener('click', claimLetter);

  // star mini-game
  $('#sg-start').addEventListener('click', startStarGame);
  $('#sg-close').addEventListener('click', closeStarGame);

  // photo
  $('#photo-close').addEventListener('click', () => { $('#photo-card').classList.add('hidden'); G.actionLock = 0; audio.pop(); });

  // finale
  $('#finale-btn').addEventListener('click', onFinaleClose);

  // settings
  $('#set-month').addEventListener('change', () => fillDaySelect($('#set-day'), $('#set-month').value, $('#set-day').value));
  $('#set-save').addEventListener('click', saveSettings);
  $$('#set-quality [data-q]').forEach(b => b.addEventListener('click', () => {
    G.setQ = b.dataset.q;
    $$('#set-quality [data-q]').forEach(x => x.classList.toggle('on', x.dataset.q === G.setQ));
    audio.pop();
  }));
  $('#set-reset').addEventListener('click', () => {
    if (confirm('Точно сбросить весь прогресс? Хэмми немного расстроится…')) { clearState(STORAGE); try { sessionStorage.removeItem('__hammy'); } catch (e) {} location.reload(); }
  });

  // keep progress when the page is hidden / closed
  addEventListener('pagehide', saveNow);
  addEventListener('beforeunload', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
}

// =================== ANIMATION LOOP ===================
const PROF = PARAMS.has('prof');
function prof(label, fn) {
  if (!PROF) return fn();
  const t = performance.now(), r = fn();
  const P = window.__prof || (window.__prof = {});
  const p = P[label] || (P[label] = { n: 0, sum: 0, max: 0 });
  const d = performance.now() - t; p.n++; p.sum += d; if (d > p.max) p.max = d;
  return r;
}
const clock = new THREE.Clock();
let running = false;
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), .05), time = clock.elapsedTime;
  if (!running) return;
  prof('tick', () => tickBody(dt, time));
}
let tickN = 0;
function tickBody(dt, time) {
  if (TRACE && (tickN < 6 || tickN % 5 === 0)) trace('tick', tickN, 'phase', G.phase, 't', Math.round(time * 10) / 10);
  tickN++;
  prof('hammy', () => hammy.update(dt, time));
  prof('world', () => updateWorld(W, time, dt));
  // lilac contact shadow follows hammy and softens when he hops up
  {
    const hx = hammy.root.position.x, hz = hammy.root.position.z;
    const onRug = Math.hypot(hx, hz) < 2.55;
    const hop = Math.max(0, hammy.bodyPivot.position.y) * .8;
    hammyBlob.position.set(hx, onRug ? .585 : .512, hz);
    const sc = 1 + hop * .5;
    hammyBlob.scale.set(sc, sc, 1);
    hammyBlob.material.opacity = .38 / (1 + hop * 3.2);
  }
  prof('weather', () => weatherFX.update(dt, time));
  particles.material.uniforms.uTime.value = time;
  prof('fx', () => { confetti.update(dt); emojis.update(dt); });
  prof('camera', () => updateCamera(dt));
  if (G.phase !== 'boot') {
    updateDayNight(dt);
    updateWander(dt);
    liveStats(dt);
    updateIdle(dt);
  }
  updateStarGame(dt);
  // periodic UI refresh
  G.hudTimer -= dt;
  if (G.hudTimer <= 0 && G.state) { G.hudTimer = .5; syncHUD(); }
  // midnight rollover
  G.rolloverAt -= dt;
  if (G.rolloverAt <= 0) { G.rolloverAt = 2; checkRollover(); }
  // autosave
  G.autosave -= dt;
  if (G.autosave <= 0) { G.autosave = CONFIG.autosaveMs / 1000; if (G.state && G.phase !== 'boot') saveNow(); }
  // speech bubble follows the hamster
  if (!bubbleEl.classList.contains('hidden')) {
    const s = hamsterScreen();
    bubbleEl.style.left = s.x + 'px'; bubbleEl.style.top = (s.y - 12) + 'px';
  }
  if (!NO_RENDER) renderer.render(scene, camera);
}

// =================== BOOT ===================
async function boot() {
  trace('boot start');
  resetDialogueMemory();
  const realNow = new Date();
  const loaded = loadState(STORAGE, realNow);
  if (loaded) {
    G.state = loaded;
    applyGraphics();
    const off = DATE_OVERRIDE ? { awayHours: 0 } : applyOffline(loaded, realNow);
    G.awayHours = off.awayHours;
    const now = effectiveNow();
    refreshCalendar(now);
    G.dayT = initialHour(now);
    G.visitInfo = processVisit(loaded, G.date, G.weather);
    G.hasLetter = loaded.mailDay !== G.todayKey;
    if (G.visitInfo.rainWatered > 0) {
      journalAdd(loaded, { ico: '🌧️', text: `Дождик полил ${G.visitInfo.rainWatered} ${plural(G.visitInfo.rainWatered, ['грядку', 'грядки', 'грядок'])} за нас!`, day: G.todayKey });
    }
    if (G.visitInfo.newDay && loaded.streak > 1 && !G.visitInfo.streakBroken) {
      journalAdd(loaded, { ico: '🔥', text: `Новый день вместе! Серия: ${loaded.streak} ${plural(loaded.streak, ['день', 'дня', 'дней'])} подряд`, day: G.todayKey });
    }
    G.lastLevelIdx = levelFor(loaded.stats.love).idx;
  } else {
    const now = effectiveNow();
    refreshCalendar(now);
    G.dayT = initialHour(now);
  }
  G.autosave = CONFIG.autosaveMs / 1000;
  syncWeather(); syncWorld();
  trace('pre-initStartScreen');
  initStartScreen();
  trace('pre-initEvents'); initEvents(); trace('post-initEvents');
  running = true; tick();
  trace('pre-loader-loop');
  for (let i = 0; i <= 100; i += 5) { const f = $('.loader-fill'); if (f) f.style.width = i + '%'; await wait(14); trace('loader', i); }
  await wait(120);
  trace('loader done');
  loaderEl.classList.add('fade');
  setTimeout(() => {
    loaderEl.classList.add('hidden');
    if (G.phase === 'boot') {
      startEl.classList.remove('hidden');
      if (G.state) $('#name-input').value = G.state.name;
      try { $('#name-input').focus({ preventScroll: true }); } catch (e) { $('#name-input').focus(); }
    }
  }, 650);
}

// =================== DEBUG / TEST HOOK (?debug) ===================
if (DEBUG) {
  window.__hammy = {
    G, W, hammy, audio, SG, camera, scene, renderer,
    get state() { return G.state; },
    saveNow, syncHUD, syncWorld, syncWeather, refreshCalendar, buildCtx, handleNewDay, checkRollover,
    openMenu, openGarden, openShop, openBag, openJournal, openSettings, saveSettings,
    celebrate, blowCandles, onFinaleClose, enterFree, openLetter, claimLetter,
    feedItem, doPet, doPlay, doGift, doBrush, doPhoto, doHarvest, doWater, doWaterAll,
    chooseSeed, openSeedPicker, buyItem, sellItem, sellAll, openStarGame, startStarGame, endStarGame, closeStarGame,
    checkAch, settleQuest, questTick, startGame, enterNight, enterMorning, setDayTarget,
    pickHamsterAt(x, y) { return rayHits(hammy.root, { clientX: x, clientY: y }); },
    renderFrame() { const t = performance.now(); renderer.render(scene, camera); return performance.now() - t; },
  };
}

boot();

