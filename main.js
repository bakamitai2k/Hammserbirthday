// ============ Hammy's Birthday World — orchestration ============
import * as THREE from 'three';
import { buildHamster } from './hamster.js';
import { renderPortraits } from './portraits.js';
import { buildWorld, updateWorld, buildWorldExtras, buildParticles, Confetti, EmojiRain, WeatherFX, setPlotVisual, makeBlobShadow, buildFreeProp } from './world.js';
import { sampleAtmosphere } from './atmosphere.js';
import {
  VIEW_DEFAULT, defaultView, wrapYaw, clampPitch, clampZoom, orbitOffset,
  dragView, zoomFromWheel, introCloseupPose, INTRO_SHOT,
} from './cameraRig.js';
import { AudioKit } from './audio.js';
import { CONFIG } from './config.js';
import { clamp, lerp, ease, capName, rand01, dear } from './util.js';
import {
  toDayKey, dayIndexOf, isBirthdayOn, daysUntilBirthday, weatherFor, seasonOf,
  formatDateRu, formatDateShortRu, formatBirthday, parseDateParam, parseHourParam, daysInMonth, clampBirthday,
  MONTHS_NOM, MONTHS_GEN, SEASON_RU, WEATHER_ICO, WEATHER_RU, rainbowAfterRain,
} from './dates.js';
import {
  FREE_TIME_PRESETS, FREE_WEATHERS, FREE_SEASONS, FREE_PROP_LIST, FREE_PROPS, FREE_MAX_OBJECTS,
  normalizeFreeState, canPlaceFreeObject, addFreeObject, moveFreeObject, rotateFreeObject, removeFreeObject,
  seedFreeObjects, menuWhenLabel, timePresetByMins, hudVibe, freeBuildHint, freeRotateHint, hudEnvChips,
} from './freeplay.js';
import {
  endingScene, endingFormation, ENDING_CARD_TITLE, ENDING_CARD_TEXT, ENDING_BUTTON, ENDING_CAMERA,
} from './ending.js';
import { clockPart } from './clock.js';
import {
  FRIEND_IDS, POSTCARDS, FRIEND_PS, postcardById, postcardsByFriend, affinityLevel, friendStats,
  ensureFriends, ensureFriendDay, friendReqProgress, hugFriend as hugFriendState,
  claimFriendRequest, AFFINITY_HUG_GAIN,
} from './friends.js';
import { collectHints, resolveQuality, shouldDowngrade } from './quality.js';
import {
  CROPS, ITEMS, ACHIEVEMENTS, PLOT_COUNT, MOODLETS, SHOP_SEEDS, SHOP_TREATS, FOOD_IDS,
  seedIdFor, levelFor, item, COOK_RECIPES, GATHER_SPOTS, DECOR_SHOP, HOUSE_SHOP,
} from './data.js';
import {
  advanceClock, advanceGameMinutes, sleepClock, clockHHMM, reachedMinute, gameDateFor, NIGHT_START, EVENING_MIN,
  MIN_PER_SEC, DAY_START, EVENING_MIN as EVENING, isSleepTime, START_MIN,
} from './clock.js';
import {
  HOME as LAYOUT_HOME, HOUSE as LAYOUT_HOUSE, TABLE as LAYOUT_TABLE, CAKE_Y, GARDEN as LAYOUT_GARDEN,
  groundHeightAt, WANDER_SPOTS, FORAGE_SPOTS, GROUND_Y,
} from './layout.js';
import {
  CHAPTERS, FRIENDS, chapterForDay, isStoryDay, sceneFor, sceneKey, chapterQuest, storyOverview,
  realBirthdayScene, sandboxScene, applyEffect, STORY_DAYS,
} from './story.js';
import { createVN } from './vn.js';
import {
  growthInfo, plantCrop, waterPlot, waterAll, harvestPlot, countReady, isWateredOn,
  STAGE_LABEL, randomSeed,
} from './farm.js';
import {
  createState, loadState, saveState, clearState, applyOffline, processVisit, questProgress,
  addItem, removeItem, itemCount, addCoins, journalAdd, readyCount,
  ensureForageDay, isForageTaken, takeForage, forageRemaining,
  giftReward, partyReward, starCoinReward, STAR_DAILY_COIN_CAP, normalizeHudMode,
} from './save.js';
import {
  makeCtx, introCutsceneLines, idleLine, clickLine, petLine, brushLine, feedLine, feedBirthdayLine,
  hungryRefuseLine, playLine, giftLine, harvestLine, plantLine, waterLine, rainWaterLine,
  questIntroLine, questDoneLine, levelUpLine, mailLines, starGameLine, sleepLine, wakeLine,
  nightClickLine, lowStatLine, letterText, birthdayCountdownLine, resetDialogueMemory,
  friendGreetingLine, friendTalkLine, friendHugLine, friendThanksLine,
} from './dialogue.js';

// ---------- tiny helpers ----------
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const wait = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isMobile = () => matchMedia('(pointer: coarse)').matches || innerWidth < 640;
const REDUCED_MOTION = !!(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

// ---------- storage ----------
const STORAGE = (() => { try { const k = '__hammy_test__'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { return null; } })();

// ---------- DOM refs ----------
const canvas = $('#scene'), loaderEl = $('#loader'), startEl = $('#start'), hudEl = $('#hud');
const bubbleEl = $('#bubble'), bubbleTxt = $('#bubble-text'), toastEl = $('#toast');
const introCineEl = $('#intro-cine'), introSkipBtn = $('#intro-skip');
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
  state: null, clock: null,
  date: null, todayKey: '', todayIdx: 0, isBirthday: false, isRealBirthday: false,
  realKey: '', gameIsBirthday: false, daysTo: 0,
  weather: 'sunny', prevWeather: 'sunny', season: 'winter', dayT: 8, night: false, dark: false,
  asleep: false, autosave: 0, decayAccMin: 0, realWatch: 2,
  actionLock: 0, busy: false, modal: null, vnOpen: false, storyBusy: false,
  awayHours: 0, firstMeeting: false, visitInfo: null,
  becameNight: false, partyManual: false,
  chatTimer: 22, hudTimer: 0,
  lastLevelIdx: 0, wizardPlot: -1, setQ: null,
  hasLetter: false, letterReward: null,
  sg: { running: false, score: 0, coins: 0, caught: 0, timeLeft: 20, spawnT: 0, stars: [], combo: 0, startedAt: 0 },
  fish: { running: false, t: 0, dir: 1, zoneA: .38, zoneB: .62, tries: 0, timer: null },
  lastStepDay: 0, pendingRealBday: false, showAllFriends: false,
  letterBody: '', letterPS: null, friendId: null, frozen: false,
  qLow: false, qAutoLow: false, effectiveQuality: 'auto', qWin: { frames: 0, total: 0 },
  loadStages: [],
  // ending cutscene + island builder (free mode)
  endingActive: false, endingCardOpen: false,
  introCine: null,
  freeEdit: { active: false, tool: 'move', addType: null, addRot: 0, selectedId: null, drag: null, undo: [], ghostPos: null, ghostOk: false, ghostReason: '' },
};
const HOME = new THREE.Vector3(LAYOUT_HOME.x, LAYOUT_HOME.y, LAYOUT_HOME.z);
// world-space spot just in front of the cottage door (house is scaled 1.12 and rotated LAYOUT_HOUSE.rot)
const HOMEDOOR = (() => {
  const s = 1.12, rot = LAYOUT_HOUSE.rot, lx = -.33 * s, lz = 1.06 * s;
  const x = LAYOUT_HOUSE.x + lx * Math.cos(rot) + lz * Math.sin(rot);
  const z = LAYOUT_HOUSE.z - lx * Math.sin(rot) + lz * Math.cos(rot);
  return new THREE.Vector3(x, GROUND_Y, z);
})();
const TABLE = new THREE.Vector3(LAYOUT_TABLE.x, LAYOUT_TABLE.y, LAYOUT_TABLE.z);
const houseGround = (x, z) => groundHeightAt(x, z);
const cakeTop = () => new THREE.Vector3(TABLE.x, CAKE_Y + 1.25, TABLE.z);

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
function showFatalFallback(msg) {
  try {
    const el = document.querySelector('#webgl-fallback');
    if (msg) { const t = document.querySelector('#fallback-text'); if (t) t.textContent = msg; }
    if (el) el.classList.remove('hidden');
    for (const sel of ['#loader', '#start', '#hud']) document.querySelector(sel)?.classList.add('hidden');
  } catch (e) { /* best-effort fallback UI */ }
}
const fallbackRenderer = {
  domElement: canvas, shadowMap: { enabled: false, type: 0 },
  setPixelRatio() {}, setSize() {}, render() {}, getPixelRatio() { return 1; },
  getSize(v) { v.set(innerWidth, innerHeight); return v; },
  getContext() { return null; },
  outputColorSpace: 0, toneMapping: 0, toneMappingExposure: 1,
};
let renderer, glFailed = false;
if (NO_RENDER) {
  renderer = fallbackRenderer;
} else {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !LITE, alpha: false, preserveDrawingBuffer: true });
  } catch (e) {
    console.warn('WebGL is unavailable', e);
    renderer = fallbackRenderer; glFailed = true;
  }
}
document.querySelector('#fallback-retry')?.addEventListener('click', () => location.reload());
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  showFatalFallback('Графический контекст потерялся. Нажми «Попробовать снова» — прогресс сохранён.');
}, false);
canvas.addEventListener('webglcontextrestored', () => { try { location.reload(); } catch (e) {} }, false);
if (glFailed) setTimeout(() => showFatalFallback(), 0);
renderer.setPixelRatio(LITE ? 1 : Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = !LITE && !NO_RENDER; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;

// adaptive graphics: device hints + renderer name feed the 'auto' preset
function glRendererName() {
  try {
    const gl = renderer.getContext?.(); if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
  } catch (e) { return ''; }
}
const QUALITY_HINTS = collectHints({
  env: {
    navigator: (typeof navigator !== 'undefined' ? navigator : {}),
    devicePixelRatio: (typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1),
    mobile: isMobile(), lite: LITE || NO_RENDER,
  },
  webglRenderer: glRendererName(),
});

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

const camera = new THREE.PerspectiveCamera(36, 1, .1, 160);
// orbit camera state (see cameraRig.js): yaw/pitch/dist around CAM.look + user zoom
const CAM = {
  ...defaultView(),
  look: new THREE.Vector3(0.4, 0.5, 0.6),
  zoom: 1, zoomTarget: 1, userZoom: 1, distScale: 1,
  mouseX: 0, mouseY: 0,
  dragging: false, yawVel: 0, pitchVel: 0, resetting: false,
};
{
  const o = orbitOffset(CAM, 1, 1);
  camera.position.set(CAM.look.x + o.x, CAM.look.y + o.y, CAM.look.z + o.z);
  camera.lookAt(CAM.look);
}

// lights: warm sun + soft fill
const hemi = new THREE.HemisphereLight(0xfff4e0, 0xf7cfe0, .85); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe6b8, 2.1); sun.position.set(6, 10, 4);
sun.castShadow = !LITE; sun.shadow.mapSize.set(LITE ? 512 : 2048, LITE ? 512 : 2048);
sun.shadow.camera.left = -18.5; sun.shadow.camera.right = 18.5; sun.shadow.camera.top = 18.5; sun.shadow.camera.bottom = -18.5;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 58; sun.shadow.bias = -.0005; sun.shadow.normalBias = .02; sun.shadow.radius = 4;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xcfe4ff, .5); fill.position.set(-6, 5, -4); scene.add(fill);
// pastel rim light from behind: separates hammy and props from the background
const rim = new THREE.DirectionalLight(0xffd9ea, .42); rim.position.set(-7, 5, -6); scene.add(rim);
// world + hamster + fx
const W = buildWorld(scene);
const hammy = buildHamster(); hammy.root.position.copy(HOME); hammy.root.scale.setScalar(.8); hammy.root.rotation.y = .4; scene.add(hammy.root);
const particles = buildParticles(150); scene.add(particles);
const confetti = new Confetti(scene, 340);
const emojis = new EmojiRain(scene);
const weatherFX = new WeatherFX(scene);
// honour the OS "reduce motion" setting inside the 3D scene too
confetti.reduced = REDUCED_MOTION;
emojis.reduced = REDUCED_MOTION;
weatherFX.reduced = REDUCED_MOTION;
// soft contact shadow under hammy (follows him over rug/grass)
const hammyBlob = makeBlobShadow(1.6, 1.35, .38);
hammyBlob.position.set(HOME.x, groundHeightAt(HOME.x, HOME.z) + .012, HOME.z); scene.add(hammyBlob);

// ---------- visual-novel dialogue player ----------
let activeSceneId = null;
const vn = createVN($('#vn'), {
  instant: NO_RENDER || PARAMS.has('instant') || PARAMS.has('fastvn'),
  onChoice: choice => {
    const s = G.state; if (!s) return;
    const id = activeSceneId || vn.scene?.id;
    if (id) s.story.choices[id] = choice.id;
    const eff = choice.effect;
    if (!eff) return;
    const summary = applyEffect(s, eff);
    const parts = [];
    if (summary.coins) parts.push(`+${summary.coins} 🪙`);
    if (summary.love) parts.push(`+${summary.love} 💗`);
    if (summary.mood) parts.push(`+${summary.mood} 😊`);
    for (const { id: iid, n } of summary.items) {
      const it = ITEMS[iid];
      parts.push(`${it?.ico || '🎁'} ${it?.name || iid}${n > 1 ? ' ×' + n : ''}`);
    }
    if (summary.house === 'strawberry') parts.push('🍓 клубничный домик!');
    if (parts.length) toast('✨ ' + parts.join(' · '), 2800);
    if (summary.house) { audio.bell(); }
    if (summary.coins) audio.coin();
    checkLevel(); checkAch();
    syncWorld(); syncHUD(); saveNow();
  },
});



// ---------- layered pastel sky dome: gradient + horizon haze + sun/moon halo + drifting clouds + stars ----------
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    uTop: { value: new THREE.Color(0x9ed3ff) },
    uBot: { value: new THREE.Color(0xffeef6) },
    uHorizon: { value: new THREE.Color(0xfff0dc) },
    uSunDir: { value: new THREE.Vector3(.42, .6, .68).normalize() },
    uSunCol: { value: new THREE.Color(0xfff0cf) },
    uCloudCol: { value: new THREE.Color(0xffffff) },
    uCloudShade: { value: new THREE.Color(0xcfe0f4) },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uCloud: { value: .46 },
    uDay: { value: 1 },
  },
  vertexShader: `varying vec3 vDir;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.0);
      vDir = w.xyz - cameraPosition;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    varying vec3 vDir;
    uniform vec3 uTop, uBot, uHorizon, uSunDir, uSunCol, uCloudCol, uCloudShade;
    uniform float uTime, uNight, uCloud, uDay;

    float hash21(vec2 p){
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p){
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm4(vec2 p){
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * vnoise(p);
        p = mat2(0.80, -0.60, 0.60, 0.80) * p * 2.03 + vec2(13.7, 7.1);
        a *= 0.5;
      }
      return v;
    }
    float fbm2(vec2 p){
      return vnoise(p) * 0.6667 + vnoise(mat2(0.80, -0.60, 0.60, 0.80) * p * 2.03 + vec2(4.1, 9.2)) * 0.3333;
    }
    float hash31(vec3 p){
      p = fract(p * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    void main(){
      vec3 d = normalize(vDir);
      // The diorama camera looks down at the island, so remap the dome into a "virtual sky":
      // its horizon hugs the island rim, while the top of the frame reaches the zenith.
      vec3 sdir = normalize(vec3(d.x, d.y + 0.62, d.z));
      float vy = sdir.y;
      float day = 1.0 - uNight;
      // vertical pastel gradient: pale glow at the rim -> deeper sky toward the top
      float k = smoothstep(-0.08, 0.55, vy);
      vec3 col = mix(uBot, uTop, k);
      // soft horizon haze band hugging the island silhouette
      col = mix(col, uHorizon, exp(-max(vy, 0.0) * 6.5) * 0.5 * smoothstep(-0.25, 0.02, vy));
      // sun by day / moon by night along the virtual sky direction
      float sd = max(dot(sdir, normalize(uSunDir)), 0.0);
      col += uSunCol * (pow(sd, 7.0) * 0.26 + pow(sd, 42.0) * 0.34) * day * smoothstep(-0.1, 0.15, vy);
      col = mix(col, vec3(1.0, 0.975, 0.9), smoothstep(0.9990, 0.99955, sd) * day);
      // moon: soft cool halo + pale disc
      col += vec3(0.68, 0.76, 1.0) * (pow(sd, 8.0) * 0.22 + pow(sd, 60.0) * 0.36) * uNight * smoothstep(-0.05, 0.2, vy);
      col = mix(col, vec3(1.0, 0.97, 0.87), smoothstep(0.99915, 0.9996, sd) * uNight);
      // faint twinkling procedural dust near the zenith
      if (uNight > 0.01) {
        vec3 sp = sdir * 150.0;
        vec3 cell = floor(sp), fp = fract(sp) - 0.5;
        float rnd = hash31(cell);
        float star = smoothstep(0.9945, 1.0, rnd) * smoothstep(0.5, 0.04, length(fp));
        float tw = 0.65 + 0.35 * sin(uTime * 2.6 + rnd * 60.0);
        col += vec3(1.0, 0.96, 0.9) * star * tw * uNight * 1.3 * smoothstep(0.04, 0.28, vy);
      }
      // soft drifting pastel clouds, lit by the sun (moonlit blue at night)
      if (vy > 0.015) {
        vec2 p = sdir.xz / (vy + 0.16) * 0.62;
        p += vec2(uTime * 0.0095, uTime * 0.004);
        float dens = fbm4(p) * 0.74 + fbm2(p * 2.15 + vec2(5.2, 1.3) - vec2(uTime * 0.014, uTime * 0.005)) * 0.26;
        float th = 1.0 - uCloud;
        float c = smoothstep(th, th + 0.11, dens);
        c *= smoothstep(0.015, 0.14, vy) * (1.0 - smoothstep(0.86, 1.0, vy) * 0.45);
        float lit = clamp(0.34 + 0.5 * smoothstep(0.3, 0.95, dens) + 0.3 * pow(sd, 1.5), 0.0, 1.0);
        vec3 cc = mix(uCloudShade, uCloudCol, lit);
        cc += uSunCol * pow(sd, 3.0) * 0.18 * day;
        cc = mix(cc, vec3(0.58, 0.64, 0.9), uNight * 0.6);
        col = mix(col, cc, c * 0.9);
      }
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(70, 40, 24), skyMat);
skyDome.renderOrder = -3; skyDome.frustumCulled = false; scene.add(skyDome);
const starTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,250,240,.8)'); g.addColorStop(1, 'rgba(255,250,240,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const stars = (() => {
  const N = 280, R = 50, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    // spread over the virtual sky band that is visible around the island (and up when tilting)
    const a = Math.random() * Math.PI * 2, e = Math.random() * 0.98 - 0.60;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * R; pos[i * 3 + 1] = Math.sin(e) * R; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * R;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: starTex, size: 1.05, transparent: true, opacity: 0, depthWrite: false, fog: false, sizeAttenuation: true, blending: THREE.AdditiveBlending }));
  pts.renderOrder = -1; pts.frustumCulled = false; scene.add(pts); return pts;
})();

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
  // narrow screens need a little more distance; portrait phones frame the central play area
  // (not the whole far edge) so the island stays big and readable between HUD and action dock
  const aspect = w / Math.max(1, h);
  const portrait = h > w;
  CAM.distScale = portrait
    ? clamp(1.28 + (0.62 - aspect) * 1.05, 1.28, 1.85)
    : (w < 640 ? 1.18 : 1);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// chibi 3D portraits for the visual-novel window (rendered once at boot; emoji fallback in lite/norender)
if (!NO_RENDER && !LITE) {
  try {
    const chars = { hammy: hammy.root, ...W.friends };
    const _t = performance.now();
    const _ports = renderPortraits({ renderer, chars, env: envDay });
    vn.setPortraits(_ports);
    if (DEBUG) { window.__portraits = _ports; window.__portraitMs = Math.round(performance.now() - _t); }
  } catch (e) { console.warn('portraits skipped', e); }
}

// ---------- orbit camera: drag to rotate, wheel / pinch to zoom, gentle idle drift ----------
function resetView(instant = false) {
  CAM.yawVel = 0; CAM.pitchVel = 0; CAM.zoomTarget = 1;
  if (instant) {
    CAM.yaw = VIEW_DEFAULT.yaw; CAM.pitch = VIEW_DEFAULT.pitch; CAM.dist = VIEW_DEFAULT.dist;
    CAM.userZoom = 1; CAM.resetting = false;
  } else if (Math.abs(wrapYaw(VIEW_DEFAULT.yaw - CAM.yaw)) > .002 || Math.abs(CAM.pitch - VIEW_DEFAULT.pitch) > .002 || Math.abs(CAM.userZoom - 1) > .003 || CAM.zoomTarget !== 1) {
    CAM.resetting = true; audio.pop();
  }
}
const _camT = new THREE.Vector3();
let camResetShown = false;
function camIsDefault() {
  return Math.abs(wrapYaw(VIEW_DEFAULT.yaw - CAM.yaw)) < .025 && Math.abs(CAM.pitch - VIEW_DEFAULT.pitch) < .025
    && Math.abs((CAM.userZoom || 1) - 1) < .04 && Math.abs((CAM.zoomTarget || 1) - 1) < .04 && !CAM.resetting;
}
function syncCamResetVis() {
  // contextual control: the reset-view button only appears while the diorama is turned or zoomed
  const el = document.querySelector('#cam-reset')?.closest('.hud-cam'); if (!el) return;
  const show = G.phase === 'free' && !camIsDefault();
  if (show === camResetShown) return;
  camResetShown = show; el.classList.toggle('hidden', !show);
}
function snapCamera() {
  // place the camera exactly at the current orbit state (used by reset(instant) and QA helpers)
  CAM.zoom = CAM.userZoom;
  const o = orbitOffset(CAM, CAM.zoom, CAM.distScale);
  camera.position.set(CAM.look.x + o.x, CAM.look.y + o.y, CAM.look.z + o.z);
  camera.lookAt(CAM.look);
}
function setView(v = {}, instant = true) {
  if (Number.isFinite(v.yaw)) CAM.yaw = wrapYaw(v.yaw);
  if (Number.isFinite(v.pitch)) CAM.pitch = clampPitch(v.pitch);
  if (Number.isFinite(v.dist)) CAM.dist = Math.max(6.5, v.dist);
  if (Number.isFinite(v.zoom)) { CAM.userZoom = clampZoom(v.zoom); CAM.zoomTarget = v.zoom; }
  CAM.yawVel = CAM.pitchVel = 0; CAM.resetting = false;
  if (instant) snapCamera();
}

// ---------- opening cutscene: camera close-up controller ----------
const _introHead = new THREE.Vector3(), _introPose = new THREE.Vector3(), _introLook = new THREE.Vector3(), _introLook2 = new THREE.Vector3();
let introCineHiddenT = null;
function introCamDistance() {
  // portrait phones pull the close-up back a little, otherwise his ears would leave the frame
  const ds = CAM.distScale || 1;
  return INTRO_SHOT.dist * (ds > 1.28 ? 1.28 + (ds - 1.28) * .5 : 1);
}
function startIntroCutscene() {
  if (G.introCine) return;
  if (introCineHiddenT) { clearTimeout(introCineHiddenT); introCineHiddenT = null; }
  const cam = {
    phase: 'in', t: 0, phaseStart: performance.now(),
    inDur: REDUCED_MOTION ? .55 : 1.45, outDur: REDUCED_MOTION ? .4 : 1.15,
    dist: introCamDistance(), follow: null,
    startPos: camera.position.clone(), startLook: CAM.look.clone(),
    fromPos: new THREE.Vector3(), fromLook: new THREE.Vector3(),
    outWalkFrom: new THREE.Vector3(), outYawFrom: hammy.root.rotation.y,
    curLook: CAM.look.clone(),
    walkFrom: hammy.root.position.clone(), walkTo: null,
    walkYaw0: hammy.root.rotation.y, walkYaw1: wrapYaw(CAM.yaw), walkDY: 0, walkDur: .8,
    skipped: false, cancelWait: null,
  };
  // he takes a couple of steps toward the camera before the lens comes right up to his face
  const dir = new THREE.Vector3(camera.position.x - cam.walkFrom.x, 0, camera.position.z - cam.walkFrom.z);
  if (dir.lengthSq() < 1e-4) dir.set(Math.sin(CAM.yaw), 0, Math.cos(CAM.yaw));
  dir.normalize();
  cam.walkTo = cam.walkFrom.clone().addScaledVector(dir, .8);
  cam.walkTo.y = groundHeightAt(cam.walkTo.x, cam.walkTo.z);
  cam.walkDur = cam.inDur * .8;
  let dy = cam.walkYaw1 - cam.walkYaw0; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
  cam.walkDY = dy;
  G.introCine = cam;
  bubbleEl.classList.add('cine');
  introCineEl.classList.remove('hidden');
  requestAnimationFrame(() => { if (G.introCine) introCineEl.classList.add('show'); });
  document.body.classList.add('intro-on');
  audio.squeak();
  hammy.setAction('walk', cam.walkDur, 'idle');
  syncHUD();
}
function introSleep(ms) {
  return new Promise(resolve => {
    const ic = G.introCine;
    if (!ic || ic.skipped || ic.phase === 'out') return resolve(false);
    let done = false;
    const finish = ok => {
      if (done) return; done = true; clearTimeout(to);
      if (ic.cancelWait === finish) ic.cancelWait = null;
      resolve(!!ok && !!G.introCine && !G.introCine.skipped);
    };
    const to = setTimeout(() => finish(true), Math.max(0, ms));
    ic.cancelWait = finish;
  });
}
function beginIntroFarewell(short = false) {
  const ic = G.introCine;
  if (!ic || ic.phase === 'out') return;
  ic.phase = 'out'; ic.t = 0; ic.phaseStart = performance.now();
  if (short) ic.outDur = REDUCED_MOTION ? .25 : .5;
  ic.fromPos.copy(camera.position);
  ic.fromLook.copy(ic.curLook);
  ic.outWalkFrom.copy(hammy.root.position);
  ic.outYawFrom = hammy.root.rotation.y;
}
function skipIntroCutscene() {
  const ic = G.introCine;
  if (!ic || ic.phase === 'out') return false;
  ic.skipped = true;
  const cancel = ic.cancelWait;
  if (cancel) cancel(false);
  beginIntroFarewell(true);
  return true;
}
function finishIntroCutscene() {
  if (!G.introCine) return;
  G.introCine = null;
  hammy.root.position.copy(HOME); hammy.root.rotation.y = .4;
  hammy.setAction('idle', 0);
  CAM.zoomTarget = 1; CAM.zoom = 1; CAM.userZoom = 1; CAM.resetting = false; CAM.yawVel = 0; CAM.pitchVel = 0;
  snapCamera();
  // cutscene captions never outlive the cutscene (skip can land mid-line)
  if (bubbleEl.classList.contains('cine')) { clearTimeout(bubbleTimer); hideBubble(); }
  bubbleEl.classList.remove('cine');
  document.body.classList.remove('intro-on');
  introCineEl.classList.remove('show');
  if (introCineHiddenT) clearTimeout(introCineHiddenT);
  introCineHiddenT = setTimeout(() => { if (!G.introCine) introCineEl.classList.add('hidden'); introCineHiddenT = null; }, REDUCED_MOTION ? 0 : 560);
  syncHUD();
}
function waitIntroOut() {
  return new Promise(resolve => {
    const t0 = performance.now();
    (function check() {
      if (!G.introCine) return resolve();
      if (performance.now() - t0 > 5000) { finishIntroCutscene(); return resolve(); }
      setTimeout(check, 40);
    })();
  });
}

// Plays the opening close-up cutscene: approach -> wave & introduce -> glide back.
async function playIntroCutscene(lines) {
  startIntroCutscene();
  let alive = await introSleep(Math.max(0, Math.round((G.introCine?.inDur || 1) * 1000 - 140)));
  const acts = ['wave', 'hop', 'notice', 'blush', 'wave', 'cheer'];
  for (let i = 0; alive && i < lines.length; i++) {
    const ic = G.introCine;
    if (!ic || ic.skipped || ic.phase === 'out' || ic.paused) break;
    const text = lines[i];
    hammy.setAction(acts[i % acts.length], 2.1, 'idle');
    if (i === 0 || i === lines.length - 1) audio.squeak(); else audio.pop();
    if (G.isBirthday && i === Math.min(1, lines.length - 1)) {
      confetti.burst(new THREE.Vector3(0, 2.5, .9), { n: 90 }); audio.confetti();
    }
    const dur = clamp(2100 + text.length * 18, 2600, 3900);
    say(text, dur);
    alive = await introSleep(dur - 300);
  }
  if (G.introCine?.paused) return;
  hideBubble();
  if (G.introCine && G.introCine.phase !== 'out') beginIntroFarewell(!!G.introCine.skipped);
  await waitIntroOut();
}

// Debug helper (?debug): freeze the opening cutscene on its close-up hold pose so it can be inspected.
function previewIntroHold() {
  if (!G.introCine) startIntroCutscene();
  const ic = G.introCine;
  if (!ic) return null;
  ic.paused = true;
  const cancel = ic.cancelWait;
  if (cancel) { ic.cancelWait = null; cancel(false); }
  ic.phase = 'hold'; ic.t = 0; ic.phaseStart = performance.now();
  hammy.root.position.copy(ic.walkTo);
  hammy.root.rotation.y = ic.walkYaw1;
  hammy.setAction('wave', 2.4, 'idle');
  hammy.update(.112, performance.now() / 1000);
  hammy.head.getWorldPosition(_introHead);
  ic.follow = _introHead.clone();
  const pose = introCloseupPose(ic.follow, CAM, ic.dist);
  camera.position.set(pose.pos.x, pose.pos.y, pose.pos.z);
  ic.curLook.set(pose.look.x, pose.look.y, pose.look.z);
  camera.lookAt(ic.curLook);
  const lines = introCutsceneLines(buildCtx(), Math.random);
  say(lines[Math.min(1, lines.length - 1)], 60000);
  syncHUD();
  return { head: _introHead.toArray(), cam: camera.position.toArray(), dist: ic.dist };
}

function updateCamera(dt) {
  // ending cutscene: cinematic sweep around the gathering in front of the cottage
  if (G.endingActive) {
    const C = ENDING_CAMERA, tt = performance.now() / 1000;
    const k = clamp((performance.now() - (G.endingStartT || 0)) / 1700, 0, 1), e = ease(k);
    const az = C.az + (REDUCED_MOTION ? 0 : Math.sin(tt * C.speed) * C.sway * (.35 + e * .65));
    const rad = C.radius - e * C.push;
    _camT.set(
      C.fx + Math.sin(az) * rad,
      C.height + (REDUCED_MOTION ? 0 : Math.sin(tt * C.speed * 1.3) * .09) - e * .3,
      C.fz + Math.cos(az) * rad,
    );
    const damp = 1 - Math.pow(.012, dt);
    camera.position.lerp(_camT, k < 1 ? Math.max(damp, .08) : damp);
    camera.lookAt(C.fx, C.fy, C.fz);
    skyDome.position.copy(camera.position);
    stars.position.copy(camera.position);
    return;
  }
  // opening cutscene: dolly in to a tight close-up of Hammy's face, hold, then glide back out
  if (G.introCine) {
    const ic = G.introCine, tt = performance.now() / 1000;
    ic.t = Math.max(0, (performance.now() - ic.phaseStart) / 1000);
    hammy.head.getWorldPosition(_introHead);
    if (!ic.follow) ic.follow = _introHead.clone();
    else ic.follow.lerp(_introHead, 1 - Math.pow(.0025, dt));
    const pose = introCloseupPose(ic.follow, CAM, ic.dist);
    _introPose.set(pose.pos.x, pose.pos.y, pose.pos.z);
    _introLook.set(pose.look.x, pose.look.y, pose.look.z);
    if (ic.phase === 'in') {
      const k = clamp(ic.t / ic.inDur, 0, 1), e = ease(k);
      camera.position.lerpVectors(ic.startPos, _introPose, e);
      _introLook2.lerpVectors(ic.startLook, _introLook, e);
      camera.lookAt(_introLook2);
      ic.curLook.copy(_introLook2);
      const wk = clamp(ic.t / ic.walkDur, 0, 1);
      if (wk < 1) {
        // walk toward the lens while turning to face it
        hammy.root.position.lerpVectors(ic.walkFrom, ic.walkTo, ease(wk));
        const turn = ease(clamp(wk / .42, 0, 1));
        hammy.root.rotation.y = ic.walkYaw0 + ic.walkDY * turn;
      }
      if (ic.t >= ic.inDur) {
        ic.phase = 'hold'; ic.t = 0; ic.phaseStart = performance.now();
        hammy.root.position.copy(ic.walkTo); hammy.root.rotation.y = ic.walkYaw1;
      }
    } else if (ic.phase === 'hold') {
      _introLook2.copy(_introLook);
      if (!REDUCED_MOTION) {
        // barely-there handheld drift keeps the close-up alive without jitter
        _introPose.x += Math.sin(tt * .9) * .025;
        _introPose.y += Math.sin(tt * 1.25) * .015;
        _introPose.z += Math.cos(tt * .75) * .02;
        _introLook2.y += Math.sin(tt * .8) * .008;
      }
      camera.position.copy(_introPose);
      camera.lookAt(_introLook2);
      ic.curLook.copy(_introLook2);
    } else {
      const k = clamp(ic.t / ic.outDur, 0, 1), e = ease(k);
      const off = orbitOffset(CAM, 1, CAM.distScale);
      _introPose.set(CAM.look.x + off.x, CAM.look.y + off.y, CAM.look.z + off.z);
      camera.position.lerpVectors(ic.fromPos, _introPose, e);
      _introLook2.lerpVectors(ic.fromLook, CAM.look, e);
      camera.lookAt(_introLook2);
      ic.curLook.copy(_introLook2);
      const wk = clamp(ic.t / Math.max(.08, ic.outDur * .82), 0, 1), we = ease(wk);
      hammy.root.position.lerpVectors(ic.outWalkFrom, HOME, we);
      hammy.root.rotation.y = ic.outYawFrom + wrapYaw(.4 - ic.outYawFrom) * we;
      if (k >= 1) finishIntroCutscene();
    }
    skyDome.position.copy(camera.position);
    stars.position.copy(camera.position);
    return;
  }
  // orbit inertia after a flick (decays quickly so the view settles)
  if (!CAM.dragging && !CAM.resetting && (CAM.yawVel || CAM.pitchVel)) {
    CAM.yaw = wrapYaw(CAM.yaw + CAM.yawVel * dt);
    CAM.pitch = clampPitch(CAM.pitch + CAM.pitchVel * dt);
    const damp = Math.pow(.015, dt);
    CAM.yawVel *= damp; CAM.pitchVel *= damp;
    if (Math.abs(CAM.yawVel) < .002) CAM.yawVel = 0;
    if (Math.abs(CAM.pitchVel) < .002) CAM.pitchVel = 0;
  }
  // smooth glide back to the default framing (camera reset button)
  if (CAM.resetting) {
    const k = 1 - Math.pow(.0002, dt);
    const dy = wrapYaw(VIEW_DEFAULT.yaw - CAM.yaw);
    CAM.yaw = wrapYaw(CAM.yaw + dy * k);
    CAM.pitch += (VIEW_DEFAULT.pitch - CAM.pitch) * k;
    CAM.userZoom += (1 - CAM.userZoom) * k;
    if (Math.abs(dy) < .002 && Math.abs(CAM.pitch - VIEW_DEFAULT.pitch) < .002 && Math.abs(CAM.userZoom - 1) < .003) {
      CAM.yaw = VIEW_DEFAULT.yaw; CAM.pitch = VIEW_DEFAULT.pitch; CAM.userZoom = 1; CAM.resetting = false;
    }
  }
  CAM.zoom = lerp(CAM.zoom, CAM.zoomTarget * CAM.userZoom, 1 - Math.pow(.002, dt));
  // gentle idle "breathing" drift + subtle parallax so the diorama never feels frozen
  // (disabled when the OS prefers reduced motion)
  const t = REDUCED_MOTION ? 0 : performance.now();
  const sway = REDUCED_MOTION ? 0 : Math.sin(t * .00042), sway2 = REDUCED_MOTION ? 0 : Math.cos(t * .00029);
  const par = REDUCED_MOTION ? 0 : (CAM.dragging ? .2 : 1);
  const off = orbitOffset(CAM, CAM.zoom, CAM.distScale);
  _camT.set(
    CAM.look.x + off.x + CAM.mouseX * .3 * par + sway2 * .08,
    CAM.look.y + off.y - CAM.mouseY * .18 * par + sway * .06,
    CAM.look.z + off.z + CAM.mouseX * .12 * par + sway * .05,
  );
  camera.position.lerp(_camT, 1 - Math.pow(.0001, dt));
  camera.lookAt(CAM.look);
  // keep the sky dome and star shell centred on the camera while orbiting
  skyDome.position.copy(camera.position);
  stars.position.copy(camera.position);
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
// =================== FREE MODE HELPERS ===================
// Free mode ("Свободный режим") unlocks after the ending cutscene. While its sandbox toggle is on,
// time of day / weather / season come from save.free (the day counter still advances on sleep).
function freeOn() {
  const s = G.state;
  return !!(s && s.flags?.freeModeUnlocked && s.free?.enabled);
}
function freeUnlocked() { return !!(G.state && G.state.flags?.freeModeUnlocked); }
function freeHourMins() {
  const s = G.state;
  if (!s) return 8 * 60;
  return (freeOn() && Number.isFinite(s.free?.hour)) ? s.free.hour : s.clock.mins;
}
function freeEffClock() {
  const s = G.state;
  if (!s) return { day: 1, mins: 8 * 60 };
  return { day: s.clock.day, mins: freeHourMins() };
}
function refreshCalendar() {
  const s = G.state;
  const rn = effectiveNow();
  G.realNow = rn; G.realKey = toDayKey(rn);
  const bday = s ? s.birthday : CONFIG.defaultBirthday;
  G.isRealBirthday = isBirthdayOn(rn, bday);
  const useFree = freeOn();
  let gd;
  if (s) {
    const base = s.baseDate || toDayKey(new Date(s.createdAt || Date.now()));
    gd = gameDateFor(useFree ? { day: s.clock.day, mins: s.free.hour } : s.clock, base);
    G.clock = s.clock;
    G.dayT = (useFree ? s.free.hour : s.clock.mins) / 60;
  } else {
    gd = new Date(rn.getTime());
    G.clock = null;
    G.dayT = gd.getHours() + gd.getMinutes() / 60;
  }
  G.date = gd;
  G.todayKey = toDayKey(gd);
  G.todayIdx = dayIndexOf(gd);
  G.isBirthday = G.isRealBirthday;          // the real-life birthday is THE key celebration
  G.gameIsBirthday = isBirthdayOn(gd, bday); // in-game calendar match (decorative)
  G.daysTo = daysUntilBirthday(rn, bday);
  const naturalWeather = weatherFor(gd, G.isRealBirthday || G.gameIsBirthday);
  G.weather = (useFree && s.free.weather) ? s.free.weather : naturalWeather;
  const yday = new Date(gd.getFullYear(), gd.getMonth(), gd.getDate() - 1, 12);
  G.prevWeather = weatherFor(yday, false);
  G.season = (useFree && s.free.season) ? s.free.season : seasonOf(gd);
  W._rainy = G.weather === 'rain';
  W._rainbow = rainbowAfterRain(G.weather, G.prevWeather);
  if (W.seasonDressing) W.seasonDressing.setSeason(G.season);
}
// debug/test URL params that fast-forward the game clock
function applyClockOverrides() {
  const s = G.state; if (!s) return;
  if (HOUR_OVERRIDE != null) s.clock.mins = clamp(Math.floor(HOUR_OVERRIDE * 60), 0, 1439);
  const dp = PARAMS.get('day');
  if (dp) s.clock.day = Math.max(1, Math.min(999, parseInt(dp, 10) || 1));
  if (isSleepTime(s.clock)) s.clock.mins = DAY_START; // debug hour 22+ starts at morning
}
function ensureStoryQuest() {
  const s = G.state; if (!s) return;
  const day = s.clock.day;
  if (!isStoryDay(day)) return;
  const ch = chapterForDay(day);
  if (!ch || !ch.task) return;
  if (s.quest && s.quest.story && s.quest.chapter === day && s.quest.day === G.todayKey) return;
  s.quest = chapterQuest(ch, G.todayKey);
}
function buildCtx() {
  const s = G.state;
  return makeCtx({
    now: G.date, date: G.date, name: s.name, birthday: s.birthday, stats: s.stats,
    hour: G.dayT, weather: G.weather, season: G.season, streak: s.streak, awayHours: G.awayHours,
    daysTogether: Math.max(1, s.clock?.day || 1),
    level: levelFor(s.stats.love), readyCrops: readyCount(s, G.date), quest: s.quest,
    firstMeeting: G.firstMeeting, isBirthday: G.isBirthday, daysTo: G.daysTo,
  });
}
let resettingNow = false; // blocks any save after "Сбросить прогресс" until the page reloads
function saveNow() { if (G.state && !resettingNow) saveState(G.state, STORAGE, Date.now()); }

// =================== HUD ===================
function storyBannerHTML(ov) {
  if (!ov) return '';
  if (ov.stage === 'free') {
    return `<span class="sb-ico">✨</span><div class="sb-copy"><b>История пройдена — свободный режим открыт!</b><small>${esc(ov.goal)}</small><small class="sb-hint">${esc(ov.hint)}</small></div><button class="sb-btn" type="button" data-story-action="free">🕰️ Открыть</button>`;
  }
  if (ov.stage === 'ending-ready') {
    return `<span class="sb-ico">🌅</span><div class="sb-copy"><b>Финал готов!</b><small>${esc(ov.goal)}</small><small class="sb-hint">${esc(ov.hint)}</small></div><button class="sb-btn" type="button" data-story-action="ending">▶ Смотреть финал</button>`;
  }
  if (ov.stage === 'finale-pending') {
    return `<span class="sb-ico">🎉</span><div class="sb-copy"><b>${esc(ov.label)} — финальный праздник ещё впереди!</b><small>${esc(ov.goal)}</small><small class="sb-hint">${esc(ov.hint)}</small></div><button class="sb-btn" type="button" data-story-action="finale">🎉 Начать финал</button>`;
  }
  const pct = Math.round(ov.chapterNo / ov.total * 100);
  return `<span class="sb-ico">📖</span><div class="sb-copy"><b>${esc(ov.label)}${ov.title ? ` · «${esc(ov.title)}»` : ''}</b><small>${esc(ov.goal)}</small><small class="sb-hint">${esc(ov.hint)}</small><div class="sb-progress"><div style="width:${pct}%"></div></div></div><span class="sb-step">${ov.chapterNo}/${ov.total}</span>`;
}
function hudMode() { return normalizeHudMode(G.state?.settings?.hudMode); }
function applyHudMode() {
  const mode = hudMode(), compact = mode === 'compact';
  if (hudEl) hudEl.classList.toggle('hud-compact', compact);
  const btn = $('#hud-mode-btn');
  if (btn) {
    btn.textContent = compact ? '▾' : '▴';
    const label = compact ? 'Показать подробный HUD' : 'Свернуть HUD до компактного';
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('aria-expanded', String(!compact));
  }
  $$('#set-hud [data-hud]').forEach(b => b.classList.toggle('on', b.dataset.hud === mode));
}
function setHudMode(mode, opts = {}) {
  const next = normalizeHudMode(mode);
  if (G.state) {
    G.state.settings.hudMode = next;
    if (opts.save !== false) saveNow();
  }
  G.setHud = next;
  applyHudMode();
  if (opts.sound !== false) audio.pop();
  return next;
}
function syncHUD() {
  const s = G.state; if (!s) return;
  applyHudMode();
  // the HUD belongs to free play only: keep it out of the ending cutscene / card and finale dialog
  if (hudEl) {
    const finaleOpen = !!finaleEl && !finaleEl.classList.contains('hidden');
    hudEl.classList.toggle('hidden', !!G.endingActive || finaleOpen || !!G.introCine);
  }
  $('#bar-love').style.width = clamp(s.stats.love, 0, 100) + '%';
  $('#bar-food').style.width = clamp(s.stats.food, 0, 100) + '%';
  $('#bar-mood').style.width = clamp(s.stats.mood, 0, 100) + '%';
  $('#bar-clean').style.width = clamp(s.stats.clean, 0, 100) + '%';
  const lv = levelFor(s.stats.love);
  $('#level-ico').textContent = lv.ico;
  $('#level-title').textContent = lv.title;
  const lvlRow = document.querySelector('#hud .hud-level');
  if (lvlRow) lvlRow.title = `Уровень дружбы: ${lv.title}`;
  const lvPct = lv.next ? clamp((s.stats.love - lv.min) / (lv.next.min - lv.min) * 100, 0, 100) : 100;
  $('#bar-level').style.width = lvPct + '%';
  // moodlets (bad first, then good)
  const bad = [], good = [];
  for (const m of Object.values(MOODLETS)) {
    if (!m.test(s.stats, { weather: G.weather })) continue;
    (m.tone === 'good' ? good : bad).push(`<span class="moodlet ${m.tone}">${m.ico} ${m.text}</span>`);
  }
  $('#moodlets').innerHTML = [...bad.slice(0, 3), ...good.slice(0, 2)].join('');
  // top info: a caring vibe line instead of game clock/date, plus labelled weather & season chips
  const sandbox = freeOn();
  const env = hudEnvChips({ weather: G.weather, season: G.season, freeWeather: sandbox && !!s.free.weather, freeSeason: sandbox && !!s.free.season });
  $('#hud-season').textContent = `${env.season.ico} ${env.season.text}`;
  $('#hud-coins b').textContent = s.coins;
  const nightish = G.night || (sandbox && (s.free.hour >= 21 * 60 || s.free.hour < 5 * 60));
  const vibe = hudVibe({ stats: s.stats, night: nightish, freeActive: sandbox });
  const vIco = $('#tb-vibe-ico'), vTxt = $('#tb-vibe');
  if (vIco) vIco.textContent = vibe.ico;
  if (vTxt) { vTxt.textContent = vibe.text; vTxt.title = vibe.text; }
  const wEl = $('#tb-weather');
  if (wEl) { wEl.textContent = env.weather.label; wEl.title = env.weather.title; }
  const sIcoEl = $('#tb-season-ico');
  if (sIcoEl) { sIcoEl.textContent = env.season.label; sIcoEl.title = env.season.title; }
  $('#tb-streak').textContent = '🔥 ' + (s.streak || 0);
  // story progress: HUD chip + menu banner + story tile note
  const ov = storyOverview(s);
  const hudStory = $('#hud-story'), hudStoryTxt = $('#hud-story-text');
  if (hudStoryTxt) hudStoryTxt.textContent = ov.short;
  if (hudStory) {
    hudStory.classList.toggle('final', ov.stage === 'finale-pending' || ov.stage === 'ending-ready');
    hudStory.classList.toggle('free', ov.stage === 'free');
    hudStory.title = `${ov.label}${ov.title ? ` · «${ov.title}»` : ''} — ${ov.goal} ${ov.hint}`;
  }
  const sb = $('#story-banner');
  if (sb) {
    const st = ov.stage;
    sb.innerHTML = storyBannerHTML(ov);
    sb.dataset.stage = st;
    sb.classList.toggle('final', st === 'finale-pending' || st === 'ending-ready');
    sb.classList.toggle('free', st === 'free');
  }
  // menu tiles notes
  const ready = readyCount(s, G.date), planted = s.plots.filter(Boolean).length;
  $('#menu-garden-note').textContent = ready > 0 ? `созрело: ${ready} 🧺` : planted > 0 ? `растёт: ${planted} 🌿` : 'грядки и урожай';
  const bagN = Object.values(s.inv).reduce((a, b) => a + (b || 0), 0);
  $('#menu-bag-note').textContent = bagN > 0 ? `предметов: ${bagN}` : 'пока пусто';
  const storyNote = $('#menu-story-note');
  if (storyNote) storyNote.textContent = ov.stage === 'free' ? 'история пройдена ✓' : (ov.stage === 'chapter' ? `глава ${ov.chapterNo}/${ov.total}` : 'финал ждёт');
  const menuClock = $('#menu-clock');
  if (menuClock) {
    const part = { morning: 'утро', day: 'день', evening: 'вечер', night: 'ночь' }[clockPart(freeEffClock())] || 'день';
    menuClock.textContent = sandbox ? `Свободный режим · ${part}` : menuWhenLabel(s.clock);
  }
  const freeNote = $('#menu-free-note');
  if (freeNote) freeNote.textContent = s.flags?.freeModeUnlocked
    ? (sandbox ? 'время, погода и остров' : 'выбрать время и погоду')
    : ((ov.stage === 'finale-pending' || ov.stage === 'ending-ready') ? 'финал ждёт — нажми выше' : 'откроется после финала');
  const freeTile = $('#menu-free-tile');
  if (freeTile) freeTile.classList.toggle('locked', !s.flags?.freeModeUnlocked);
  const houseNote = $('#menu-house-note');
  if (houseNote) houseNote.textContent = (s.house === 'strawberry' && s.houseOwned?.strawberry) ? 'сейчас: клубничный 🍓' : (s.houseOwned?.strawberry ? 'классический (есть 🍓)' : 'классический домик');
  const decorNote = $('#menu-decor-note');
  if (decorNote) decorNote.textContent = `${s.decor?.lanterns || 0}/4 🏮 · ${s.decor?.flowerbeds || 0}/4 🌷`;
  const albumNote = $('#menu-album-note');
  if (albumNote) albumNote.textContent = (s.album?.length || 0) > 0 ? `снимков: ${s.album.length}` : 'пока нет фото';
  const collNote = $('#menu-collection-note');
  if (collNote) collNote.textContent = `открыток: ${(s.postcards?.length || 0)}/${POSTCARDS.length} · писем: ${(s.mailLog?.length || 0)}`;
  const kitchenNote = $('#menu-kitchen-note');
  if (kitchenNote) kitchenNote.textContent = `${s.counters.cook || 0} приготовлено`;
  const gatherNote = $('#menu-gather-note');
  if (gatherNote) {
    const left = forageRemaining(s, G.todayKey, FORAGE_SPOTS);
    gatherNote.textContent = left > 0 ? `на острове: ${left} 🌿` : 'на сегодня собрано ✓';
  }
  const fishNote = $('#menu-fish-note');
  if (fishNote) fishNote.textContent = `${s.counters.fish || 0} рыбок поймано`;
  const achNote = $('#menu-ach-note');
  if (achNote) achNote.textContent = `${ACHIEVEMENTS.filter(a => s.ach[a.id]).length} из ${ACHIEVEMENTS.length} 🏅`;
  const sleepNote = $('#menu-sleep-note');
  if (sleepNote) sleepNote.textContent = G.night ? 'утро уже скоро 💤' : `до утра · день ${s.clock.day + 1}`;
  // on story days the story banner already carries the bonus-task line, so show only one quest line
  const qEl = $('#menu-quest');
  if (qEl) {
    const single = s.quest && !(s.quest.story && ov.stage === 'chapter');
    qEl.innerHTML = single ? questBannerHTML() : '';
    qEl.classList.toggle('hidden', !single);
  }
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
  // sound lives in Settings now (a system option, not a HUD action)
  const m = !!(audio.ctx ? audio.muted : G.state?.settings?.muted);
  $$('#set-sound [data-snd]').forEach(b => b.classList.toggle('on', (b.dataset.snd === 'off') === m));
}
function setSoundMuted(next) {
  if (!audio.ctx) { audio.init(); audio.resume(); audio.startMusic(); }
  audio.setMuted(next);
  if (G.state) { G.state.settings.muted = next; saveNow(); }
  updateSoundIcon();
}
function syncWeather() {
  weatherFX.setWeather(G.weather, G.season);
  if (audio.ctx) audio.setRain(G.weather === 'rain' && !G.night);
  W._rainy = G.weather === 'rain';
  W._rainbow = rainbowAfterRain(G.weather, G.prevWeather);
}

// =================== WORLD SYNC ===================
function decorCount(s, id) {
  if (!s || !s.decor) return 0;
  return id === 'lantern' ? (s.decor.lanterns || 0) : (s.decor.flowerbeds || 0);
}
const ACTIVE_HOUSE = s => (s && s.house === 'strawberry' && s.houseOwned?.strawberry) ? 'strawberry' : 'classic';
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
  if (W.seasonDressing) W.seasonDressing.setSeason(G.season);
  // active house (classic cottage or strawberry reward house)
  const hk = ACTIVE_HOUSE(s);
  if (W.houses) {
    W.houseClassic.visible = hk === 'classic';
    W.houseStrawberry.visible = hk === 'strawberry';
    W.house = W.houses[hk];
  }
  // meadow friends unlocked by story progress
  if (W.friends) for (const [name, f] of Object.entries(W.friends)) {
    const met = !!s.story?.met?.[name];
    const always = name === 'hryunik' && (s.clock?.day || 1) >= 1;
    f.visible = !!(G.showAllFriends || met || (always && G.phase === 'free'));
  }
  // wild forageables: hidden once picked today, back every morning
  if (W.forageNodes) for (const n of W.forageNodes) {
    n.visible = !isForageTaken(s, G.todayKey, n.userData.forageId);
    if (!n.visible) n.userData.hover = false;
  }
  // purchased decor
  if (W.decorLanterns) W.decorLanterns.forEach((l, i) => { l.visible = i < (s.decor?.lanterns || 0); });
  if (W.decorFlowerbeds) W.decorFlowerbeds.forEach((fb, i) => { fb.visible = i < (s.decor?.flowerbeds || 0); });
  hammy.setAccessory({ scarf: G.season === 'winter' || G.weather === 'snow', hat: (G.isBirthday && !G.endingActive) || G.phase === 'celebrate' });
  const ending = !!G.endingActive;
  const party = (G.phase === 'celebrate' || G.isBirthday) && !ending;
  W._ending = ending;
  W._party = party;
  W.balloonCluster.visible = party;
  for (const b of W.balloons) b.scale.setScalar(party ? 1 : .0001);
  syncFreeProps();
}

// =================== FREE MODE: SANDBOX + ISLAND BUILDER ===================
let freeRing = null, freeGhost = null, freeGhostType = null;
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND_Y);
const _groundHit = new THREE.Vector3();

function ensureFreeHelpers() {
  if (freeRing) return;
  freeRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, .055, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .92, depthWrite: false, depthTest: false }),
  );
  freeRing.rotation.x = -Math.PI / 2;
  freeRing.renderOrder = 6;
  freeRing.visible = false;
  scene.add(freeRing);
}
function clearFreeGhost() {
  if (G.freeEdit) G.freeEdit.ghostPos = null;
  if (!freeGhost) { freeGhostType = null; return; }
  scene.remove(freeGhost);
  freeGhost.traverse(o => {
    if (o.isMesh) {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material.dispose) o.material.dispose();
    }
  });
  freeGhost = null; freeGhostType = null;
}
function setFreeGhost(type) {
  if (freeGhostType === type) return;
  clearFreeGhost();
  if (!type || !FREE_PROPS[type]) return;
  freeGhostType = type;
  freeGhost = buildFreeProp(type);
  freeGhost.traverse(o => {
    if (o.isMesh) {
      o.castShadow = false; o.receiveShadow = false;
      o.material = o.material.clone();
      o.material.transparent = true; o.material.opacity = .62; o.material.depthWrite = false;
    }
    if (o.isLight) o.intensity = 0;
  });
  freeGhost.visible = false;
  scene.add(freeGhost);
}

// rebuilds the editable 3D props from save.free.objects (cheap signature check avoids per-frame work)
function syncFreeProps() {
  const s = G.state; if (!s || !W.freeGroup) return;
  ensureFreeHelpers();
  const list = s.free && Array.isArray(s.free.objects) ? s.free.objects : [];
  const sig = JSON.stringify(list);
  if (W._freeSig === sig) return;
  W._freeSig = sig;
  W.freeGroup.clear();
  W.freeLanterns = [];
  for (const o of list) {
    if (!FREE_PROPS[o.type]) continue;
    const g = buildFreeProp(o.type);
    W.seasonDressing?.paint(g);
    g.position.set(o.x, groundHeightAt(o.x, o.z), o.z);
    g.rotation.y = o.rot || 0;
    g.userData.freeId = o.id;
    g.userData.propType = o.type;
    W.freeGroup.add(g);
    if (o.type === 'lantern') W.freeLanterns.push(g);
  }
  updateFreeRing();
}

function pointerNdc(e) {
  const r = canvas.getBoundingClientRect();
  return m2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
}
function groundPointAt(e) {
  ray.setFromCamera(pointerNdc(e), camera);
  if (!ray.ray.intersectPlane(_groundPlane, _groundHit)) return null;
  return { x: _groundHit.x, z: _groundHit.z };
}
function pickFreePropAt(e) {
  if (!W.freeGroup || !W.freeGroup.children.length) return null;
  ray.setFromCamera(pointerNdc(e), camera);
  const hits = ray.intersectObjects(W.freeGroup.children, true);
  for (const h of hits) {
    let o = h.object;
    while (o && !o.userData.freeId) o = o.parent;
    if (o && o.userData.freeId) return { id: o.userData.freeId, mesh: o, propType: o.userData.propType };
  }
  return null;
}

function isBuildMode() { return !!(G.state && G.freeEdit?.active && G.state.flags?.freeModeUnlocked); }
function buildHintFor() {
  const fe = G.freeEdit;
  if (fe.tool === 'add') return `${freeBuildHint('add', fe.addType)} · ↻/R — повернуть`;
  if (fe.tool === 'delete') return freeBuildHint('delete');
  return fe.selectedId
    ? 'Тяни, чтобы передвинуть · ↻/R — повернуть выбранный'
    : 'Тяни предмет, чтобы передвинуть его по полянке · нажми, чтобы выбрать';
}
function syncBuildRotate() {
  const b = $('#build-rotate'); if (!b) return;
  const fe = G.freeEdit, s = G.state;
  const canAdd = !!fe && fe.tool === 'add' && !!FREE_PROPS[fe.addType];
  const canMove = !!fe && fe.tool === 'move' && !!(fe.selectedId && s?.free?.objects?.some(o => o.id === fe.selectedId));
  b.disabled = !(canAdd || canMove);
  b.title = freeRotateHint(fe?.tool, canMove) || 'Повернуть предмет';
}
function rotateBuild() {
  const fe = G.freeEdit, s = G.state; if (!fe?.active || !s) return false;
  const step = Math.PI / 8;
  if (fe.tool === 'add') {
    fe.addRot = ((((fe.addRot || 0) + step) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (freeGhost) freeGhost.rotation.y = fe.addRot;
    syncBuildRotate();
    audio.pop();
    return true;
  }
  if (fe.tool === 'move' && fe.selectedId) {
    const obj = s.free?.objects?.find(o => o.id === fe.selectedId);
    if (!obj) { syncBuildRotate(); return false; }
    pushFreeUndo();
    const res = rotateFreeObject(s.free, obj.id, step);
    if (!res.ok) { fe.undo.pop(); syncBuildUndo(); return false; }
    afterFreeEdit();
    const prop = FREE_PROPS[obj.type];
    const hint = $('#build-hint');
    if (hint) hint.textContent = `↻ ${prop?.ico || ''} ${prop?.name || 'Предмет'} повёрнут · R — ещё`;
    audio.pop();
    return true;
  }
  toast('Выбери предмет, чтобы его повернуть', 1600);
  return false;
}
function updateFreeRing() {
  ensureFreeHelpers();
  const fe = G.freeEdit, s = G.state, ring = freeRing;
  syncBuildRotate();
  if (!ring) return;
  if (!fe?.active || !s) { ring.visible = false; return; }
  if (fe.tool === 'add' && freeGhost && freeGhost.visible && fe.ghostPos) {
    const r = FREE_PROPS[fe.addType]?.r || .7;
    ring.visible = true;
    ring.position.set(fe.ghostPos.x, groundHeightAt(fe.ghostPos.x, fe.ghostPos.z) + .05, fe.ghostPos.z);
    ring.scale.setScalar(r);
    ring.material.color.setHex(fe.ghostOk ? 0x7be0a3 : 0xff7b8a);
    return;
  }
  if (fe.drag && fe.drag.moved) {
    const r = FREE_PROPS[fe.drag.type]?.r || .7;
    ring.visible = true;
    ring.position.set(fe.drag.px, groundHeightAt(fe.drag.px, fe.drag.pz) + .06, fe.drag.pz);
    ring.scale.setScalar(r);
    ring.material.color.setHex(fe.drag.ok ? 0x7be0a3 : 0xff7b8a);
    return;
  }
  const obj = fe.selectedId ? s.free?.objects?.find(o => o.id === fe.selectedId) : null;
  if (obj) {
    const r = FREE_PROPS[obj.type]?.r || .7;
    ring.visible = true;
    ring.position.set(obj.x, groundHeightAt(obj.x, obj.z) + .05, obj.z);
    ring.scale.setScalar(r);
    ring.material.color.setHex(0xffb347);
  } else ring.visible = false;
}

function syncBuildUndo() {
  const b = $('#build-undo');
  if (b) b.disabled = !(G.freeEdit?.undo?.length > 0);
}
function pushFreeUndo() {
  const s = G.state, fe = G.freeEdit; if (!s || !fe) return;
  fe.undo.push({ objects: JSON.parse(JSON.stringify(s.free.objects || [])), nextId: s.free.nextId || 1 });
  if (fe.undo.length > 20) fe.undo.shift();
  syncBuildUndo();
}
function afterFreeEdit() {
  syncFreeProps();
  checkAch();
  syncHUD();
  saveNow();
  syncBuildUndo();
  updateFreeRing();
}
function undoFreeEdit() {
  const s = G.state, fe = G.freeEdit; if (!s || !fe?.undo?.length) return;
  const snap = fe.undo.pop();
  s.free.objects = snap.objects; s.free.nextId = snap.nextId;
  fe.selectedId = null; fe.drag = null;
  afterFreeEdit();
  const hint = $('#build-hint'); if (hint) hint.textContent = buildHintFor();
  audio.pop();
  toast('↩️ Отменили последнее изменение', 1500);
}
function commitFreePlace(type, x, z, rot = 0) {
  const s = G.state; if (!s || !FREE_PROPS[type]) return { ok: false, reason: 'Неизвестный предмет' };
  const chk = canPlaceFreeObject(s.free.objects, type, x, z);
  if (!chk.ok) { toast('🚫 ' + chk.reason, 1800); audio.pop(); return { ok: false, reason: chk.reason }; }
  pushFreeUndo();
  const res = addFreeObject(s.free, type, x, z, rot);
  if (res.ok) {
    s.counters.placements = (s.counters.placements || 0) + 1;
    afterFreeEdit();
    audio.bell();
  }
  return res;
}

function setBuildTool(tool) {
  const fe = G.freeEdit; if (!fe) return;
  if (!['move', 'add', 'delete'].includes(tool)) tool = 'move';
  fe.tool = tool; fe.selectedId = null; fe.drag = null;
  if (tool === 'add') {
    if (!fe.addType || !FREE_PROPS[fe.addType]) fe.addType = FREE_PROP_LIST[0].id;
    setFreeGhost(fe.addType);
    if (freeGhost) { freeGhost.visible = false; freeGhost.rotation.y = fe.addRot || 0; }
  } else clearFreeGhost();
  $$('#build-tools [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === tool));
  const cat = $('#build-catalog');
  if (cat) {
    cat.classList.toggle('hidden', tool !== 'add');
    if (tool === 'add') cat.innerHTML = FREE_PROP_LIST.map(p => `<button class="build-cat${p.id === fe.addType ? ' on' : ''}" data-prop="${p.id}" title="${esc(p.desc)}"><span>${p.ico}</span><b>${esc(p.name)}</b></button>`).join('');
  }
  const hint = $('#build-hint'); if (hint) hint.textContent = buildHintFor();
  updateFreeRing();
  syncBuildUndo();
}
function enterBuildMode(tool = 'move') {
  const s = G.state;
  if (!s || !s.flags?.freeModeUnlocked) { openFreePanel(); return; }
  if (G.endingActive) return;
  closeAllModals(); hideBubble(); hideForageTip();
  const fe = G.freeEdit;
  fe.active = true; fe.drag = null; fe.selectedId = null; fe.undo = []; fe.addRot = 0; fe.ghostPos = null;
  setBuildTool(tool || 'move');
  const bar = $('#build-bar'); if (bar) bar.classList.remove('hidden');
  const hud = $('#hud'); if (hud) hud.classList.add('building');
  audio.pop();
  toast('🛠️ Режим дизайнера: двигай, добавляй и убирай предметы на острове', 2800);
}
function exitBuildMode() {
  const fe = G.freeEdit; if (!fe) return;
  fe.active = false; fe.drag = null; fe.selectedId = null; fe.undo = [];
  clearFreeGhost();
  const bar = $('#build-bar'); if (bar) bar.classList.add('hidden');
  const hud = $('#hud'); if (hud) hud.classList.remove('building');
  updateFreeRing();
  if (canvas.style.cursor && canvas.style.cursor !== 'grabbing') canvas.style.cursor = '';
  audio.pop();
}
function tryStartBuildDrag(e) {
  const fe = G.freeEdit, s = G.state; if (!fe?.active || !s) return false;
  if (fe.tool !== 'move') return false;
  const hit = pickFreePropAt(e); if (!hit) return false;
  const obj = s.free.objects.find(o => o.id === hit.id); if (!obj) return false;
  const gp = groundPointAt(e);
  fe.selectedId = hit.id;
  fe.drag = {
    id: obj.id, type: obj.type,
    offX: gp ? obj.x - gp.x : 0, offZ: gp ? obj.z - gp.z : 0,
    sx: e.clientX, sy: e.clientY, moved: false,
    px: obj.x, pz: obj.z, ok: true, reason: '',
  };
  if (dragState) dragState.buildDrag = true;
  updateFreeRing();
  return true;
}
function updateBuildDrag(e) {
  const fe = G.freeEdit, s = G.state, d = fe?.drag; if (!d || !s) return;
  if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) d.moved = true;
  if (!d.moved) return;
  const p = groundPointAt(e); if (!p) return;
  const x = p.x + d.offX, z = p.z + d.offZ;
  d.px = x; d.pz = z;
  const chk = canPlaceFreeObject(s.free.objects, d.type, x, z, d.id);
  d.ok = chk.ok; d.reason = chk.reason;
  const mesh = W.freeGroup?.children.find(m => m.userData.freeId === d.id);
  if (mesh) { mesh.position.set(x, groundHeightAt(x, z) + .08, z); mesh.scale.setScalar(1.07); }
  const prop = FREE_PROPS[d.type];
  const hint = $('#build-hint');
  if (hint) hint.textContent = chk.ok ? `${prop.ico} ${prop.name} — отпусти, чтобы поставить здесь` : '🚫 ' + chk.reason;
  updateFreeRing();
}
function finishBuildDrag(cancelled) {
  const fe = G.freeEdit, s = G.state, d = fe?.drag;
  fe.drag = null;
  if (!d || !s) { updateFreeRing(); return; }
  if (!d.moved) {
    if (!cancelled) { fe.selectedId = d.id; audio.pop(); }
    syncFreeProps(); updateFreeRing();
    return;
  }
  const obj = s.free.objects.find(o => o.id === d.id);
  if (!cancelled && d.ok && obj) {
    const nx = Math.round(d.px * 100) / 100, nz = Math.round(d.pz * 100) / 100;
    if (Math.abs(obj.x - nx) > .009 || Math.abs(obj.z - nz) > .009) {
      pushFreeUndo();
      moveFreeObject(s.free, d.id, d.px, d.pz);
      s.counters.placements = (s.counters.placements || 0) + 1;
      afterFreeEdit();
      fe.selectedId = d.id;
      audio.pop();
    } else syncFreeProps();
  } else {
    if (!cancelled && d.reason) toast('🚫 ' + d.reason, 1800);
    syncFreeProps();
    audio.pop();
  }
  const hint = $('#build-hint'); if (hint) hint.textContent = buildHintFor();
  updateFreeRing();
}
function updateGhostAt(e) {
  const fe = G.freeEdit, s = G.state;
  if (!fe?.active || fe.tool !== 'add' || !s) return;
  if (freeGhostType !== fe.addType) setFreeGhost(fe.addType);
  if (!freeGhost) return;
  const p = groundPointAt(e);
  const hint = $('#build-hint');
  if (!p) {
    freeGhost.visible = false; fe.ghostPos = null; fe.ghostOk = false;
    if (hint) hint.textContent = buildHintFor();
    updateFreeRing(); return;
  }
  freeGhost.visible = true;
  freeGhost.position.set(p.x, groundHeightAt(p.x, p.z) + .04, p.z);
  freeGhost.rotation.y = fe.addRot || 0;
  fe.ghostPos = { x: p.x, z: p.z };
  const chk = canPlaceFreeObject(s.free.objects, fe.addType, p.x, p.z);
  fe.ghostOk = chk.ok; fe.ghostReason = chk.reason;
  if (hint) hint.textContent = chk.ok ? buildHintFor() : ('🚫 ' + chk.reason);
  updateFreeRing();
}
function handleBuildTap(e) {
  const fe = G.freeEdit, s = G.state; if (!fe || !s) return;
  if (fe.tool === 'delete') {
    const hit = pickFreePropAt(e);
    if (hit) {
      pushFreeUndo();
      removeFreeObject(s.free, hit.id);
      if (fe.selectedId === hit.id) fe.selectedId = null;
      s.counters.placements = (s.counters.placements || 0) + 1;
      afterFreeEdit();
      toast('🗑️ Предмет убран с острова — можно вернуть кнопкой «Отменить»', 1800);
      audio.pop();
    } else toast('Нажми на предмет, чтобы убрать его с острова', 1600);
    return;
  }
  if (fe.tool === 'add') {
    const p = groundPointAt(e); if (!p) return;
    const res = commitFreePlace(fe.addType, p.x, p.z, fe.addRot || 0);
    // after a successful placement hide the ghost (it would always overlap the fresh prop)
    // until the pointer moves again
    if (res && res.ok) {
      if (freeGhost) freeGhost.visible = false;
      fe.ghostPos = null; fe.ghostOk = false;
      const hint = $('#build-hint'); if (hint) hint.textContent = buildHintFor();
      updateFreeRing();
    } else updateGhostAt(e);
    return;
  }
  const hit = pickFreePropAt(e);
  fe.selectedId = hit ? hit.id : null;
  const hint = $('#build-hint');
  if (hint) {
    if (hit) {
      const obj = s.free.objects.find(o => o.id === hit.id);
      const prop = obj && FREE_PROPS[obj.type];
      hint.textContent = prop ? `${prop.ico} ${prop.name} выбран — тяни, чтобы передвинуть` : buildHintFor();
    } else hint.textContent = buildHintFor();
  }
  updateFreeRing();
}

// ----- free mode panel: time of day / weather / season -----
function renderFreePanel() {
  const s = G.state, f = s?.free; if (!f || !$('#free-panel')) return;
  const unlocked = !!s.flags?.freeModeUnlocked;
  $('#free-panel').classList.toggle('locked', !unlocked);
  const tg = $('#free-sandbox-toggle');
  if (tg) {
    tg.classList.toggle('on', !!f.enabled);
    tg.textContent = f.enabled ? '✨ Свободный режим включён' : '🕊️ Включить свободный режим';
    tg.disabled = !unlocked;
  }
  const curPreset = timePresetByMins(f.hour);
  const timeBox = $('#free-time-presets');
  if (timeBox) timeBox.innerHTML = FREE_TIME_PRESETS.map(p =>
    `<button class="free-chip${curPreset.id === p.id ? ' on' : ''}" data-free-time="${p.mins}"${unlocked ? '' : ' disabled'}><span>${p.ico}</span><b>${p.name}</b></button>`).join('');
  const range = $('#free-hour-range');
  if (range) { range.value = String(f.hour); range.disabled = !unlocked; }
  const lab = $('#free-hour-label');
  if (lab) lab.textContent = `${curPreset.ico} ${curPreset.name} · ${clockHHMM({ mins: f.hour })}`;
  const wBox = $('#free-weather-list');
  if (wBox) wBox.innerHTML =
    `<button class="free-chip${f.weather == null ? ' on' : ''}" data-free-weather=""${unlocked ? '' : ' disabled'}><span>🌿</span><b>Как в природе</b></button>` +
    FREE_WEATHERS.map(w => `<button class="free-chip${f.weather === w.id ? ' on' : ''}" data-free-weather="${w.id}"${unlocked ? '' : ' disabled'}><span>${w.ico}</span><b>${w.name}</b></button>`).join('');
  const sBox = $('#free-season-list');
  if (sBox) sBox.innerHTML =
    `<button class="free-chip${f.season == null ? ' on' : ''}" data-free-season=""${unlocked ? '' : ' disabled'}><span>🌿</span><b>Как в природе</b></button>` +
    FREE_SEASONS.map(v => `<button class="free-chip${f.season === v.id ? ' on' : ''}" data-free-season="${v.id}"${unlocked ? '' : ' disabled'}><span>${v.ico}</span><b>${v.name}</b></button>`).join('');
  const note = $('#free-note');
  if (note) note.textContent = unlocked
    ? `Предметов на острове: ${f.objects.length} из ${FREE_MAX_OBJECTS}. Время, погода и сезон применяются сразу; день идёт своим ходом, пока включён свободный режим.`
    : '🔒 Свободный режим откроется после финальной сцены истории.';
  const editBtn = $('#free-edit-btn');
  if (editBtn) editBtn.disabled = !unlocked;
}
function openFreePanel() {
  const s = G.state; if (!s || G.phase !== 'free') return;
  if (!s.flags?.freeModeUnlocked) {
    const ov = storyOverview(s);
    if (ov.stage === 'ending-ready') { closeModal('#menu'); runEndingCutscene(); return; }
    if (ov.stage === 'finale-pending') {
      toast('🎉 Финал ждёт! Нажми «🎉 Начать финал» в меню или на плашку истории слева — и свободный режим откроется.', 3600);
      audio.pop();
      return;
    }
    toast('🔒 Свободный режим откроется после финальной сцены 10-й главы ✨', 2800);
    audio.pop();
    return;
  }
  closeModal('#menu');
  renderFreePanel();
  openModal('#free-panel');
}
function applyFreeModeChange(opts = {}) {
  const s = G.state; if (!s) return;
  refreshCalendar();
  syncWeather();
  if (W.drift) W.drift.setSeason(G.season);
  if (W.seasonDressing) W.seasonDressing.setSeason(G.season);
  if (freeOn() && (G.night || hammyInside)) {
    G.night = false; nightLightsOn = false; document.body.classList.remove('night');
    if (hammyInside) wakeAtHome();
  }
  syncWorld();
  updateDayNight(0);
  syncHUD();
  saveNow();
  if (opts.panel !== false) renderFreePanel();
}
function setFreeEnabled(on) {
  const s = G.state; if (!s || !s.flags?.freeModeUnlocked) return;
  s.free.enabled = !!on;
  applyFreeModeChange();
  toast(s.free.enabled ? '✨ Свободный режим включён — время, погода и сезон твои!' : '🕊️ Вернули природный ход времени', 2400);
}
function setFreeHour(mins) {
  const s = G.state; if (!s || !s.flags?.freeModeUnlocked) return;
  s.free.hour = clamp(Math.round(Number(mins) || 0), 0, 1439);
  s.free.enabled = true;
  applyFreeModeChange();
}
function setFreeWeather(id) {
  const s = G.state; if (!s || !s.flags?.freeModeUnlocked) return;
  const next = FREE_WEATHERS.some(w => w.id === id) ? id : null;
  s.free.weather = next;
  // snow always comes with a winter island so it never falls on green grass and blossoms
  if (next === 'snow') s.free.season = 'winter';
  s.free.enabled = true;
  applyFreeModeChange();
}
function setFreeSeason(id) {
  const s = G.state; if (!s || !s.flags?.freeModeUnlocked) return;
  const next = FREE_SEASONS.some(v => v.id === id) ? id : null;
  s.free.season = next;
  if (s.free.weather === 'snow' && next !== 'winter') s.free.weather = next ? 'cloudy' : null;
  s.free.enabled = true;
  applyFreeModeChange();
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
function openAchieve() {
  if (G.phase !== 'free') return;
  closeModal('#menu');
  renderAch(); openModal('#achieve');
  achPending = 0; $('#ach-badge').classList.add('hidden');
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
    journalAdd(s, { ico: '💞', text: `Наша дружба окрепла — теперь мы «${lv.title}»!`, day: G.todayKey });
    saveNow();
  }
}
function addLove(n) { const s = G.state; s.stats.love = clamp(s.stats.love + n, 0, 100); checkLevel(); }
function addStat(stat, n) { const s = G.state; s.stats[stat] = clamp(s.stats[stat] + n, 0, 100); }

// =================== MODALS ===================
function openModal(id) {
  const el = $(id); if (!el) return;
  hideForageTip();
  if (G.modal && G.modal !== id) closeModal(G.modal);
  lastModalFocus = (document.activeElement && document.activeElement !== document.body) ? document.activeElement : null;
  el.classList.remove('hidden');
  G.modal = id;
  const card = el.querySelector('.modal-card');
  if (card) {
    if (!card.hasAttribute('role')) card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('tabindex', '-1');
    setTimeout(() => { if (G.modal !== id) return; focusFirstIn(el); }, 0);
  }
  audio.pop();
}
let lastModalFocus = null;
function focusableIn(root) {
  if (!root) return [];
  return Array.from(root.querySelectorAll('button:not([disabled]):not(.hidden), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
    .filter(el => el.offsetParent !== null || el === document.activeElement);
}
function focusFirstIn(root) {
  const list = focusableIn(root);
  const target = list.find(el => !el.classList.contains('modal-close')) || list[0] || root.querySelector('.modal-card');
  try { target?.focus({ preventScroll: true }); } catch (e) { target?.focus?.(); }
}
function trapFocus(e, root) {
  if (e.key !== 'Tab' || !root) return false;
  const list = focusableIn(root);
  if (!list.length) { e.preventDefault(); root.querySelector('.modal-card')?.focus?.(); return true; }
  const first = list[0], last = list[list.length - 1];
  const active = document.activeElement;
  if (!root.contains(active)) { e.preventDefault(); first.focus(); return true; }
  if (e.shiftKey && (active === first || active === root.querySelector('.modal-card'))) { e.preventDefault(); last.focus(); return true; }
  if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); return true; }
  return false;
}
function closeModal(id) {
  const el = $(id); if (!el) return;
  el.classList.add('hidden');
  if (id === '#fish-panel') stopFishing();
  const wasModal = G.modal === id;
  if (wasModal) G.modal = null;
  audio.pop();
  if (wasModal) {
    const back = lastModalFocus; lastModalFocus = null;
    if (back && back.isConnected && typeof back.focus === 'function') setTimeout(() => { if (!G.modal && !G.vnOpen) try { back.focus({ preventScroll: true }); } catch (e) {} }, 0);
  }
}
function anyOverlayOpen() {
  return !!document.querySelector('.modal:not(.hidden), #finale:not(.hidden), #ending:not(.hidden), #photo-card:not(.hidden), #stargame:not(.hidden)') || G.vnOpen;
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
  let extra = '';
  if (q.story) {
    const ch = chapterForDay(q.chapter || s.clock.day);
    const flag = 'chapterReward' + (ch?.day || q.chapter);
    if (ch && ch.reward && !s.flags[flag]) {
      s.flags[flag] = true;
      const r = ch.reward;
      if (r.coins) addCoins(s, r.coins);
      for (const [id, n] of (r.items || [])) addItem(s, id, n);
      const bits = [];
      if (r.coins) bits.push(`+${r.coins} 🪙`);
      for (const [id, n] of (r.items || [])) bits.push(`${ITEMS[id]?.ico || '🎁'} ${ITEMS[id]?.name || id}${n > 1 ? ' ×' + n : ''}`);
      extra = ` · Глава «${ch.title}» пройдена: ${bits.join(' · ')}`;
      if (r.done) {
        s.flags.storyDone = true;
        s.story.done = true;
        journalAdd(s, { ico: '🏆', text: 'История «Hammy\'s Birthday World» пройдена! Все 10 дней вместе с друзьями!', day: G.todayKey });
        audio.sparkle();
      }
    }
  }
  journalAdd(s, { ico: q.story ? '📖' : '📜', text: `Просьба выполнена: ${q.text.toLowerCase()} (+${q.reward} монеток)${extra}`, day: G.todayKey });
  if (q.story) journalAdd(s, { ico: '📖', text: `Глава ${q.chapter}: «${chapterForDay(q.chapter)?.title || ''}» — задача дня выполнена!`, day: G.todayKey });
  checkAch(); saveNow(); syncHUD();
}
function canAct() {
  if (G.phase !== 'free' || G.vnOpen || G.storyBusy) return false;
  if (G.busy || performance.now() < G.actionLock) return false;
  return true;
}

// =================== INTERACTIONS ===================
function reactClick() {
  if (G.phase !== 'free' || G.vnOpen || G.storyBusy) return;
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
  // first gift of the day is a full reward, extra gifts are a small treat (soft anti-grind cap)
  const reward = giftReward(s, G.todayKey);
  addLove(reward.love); addStat('mood', reward.mood);
  emojis.pop('heart', to.clone().add(new THREE.Vector3(0, 1.3, 0)), 6);
  say(giftLine(buildCtx()), 3000);
  if (!reward.full) toast('🎁 Хэмми уже рад подаркам сегодня — это маленький бонус 💗', 1800);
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
  const full = renderer.domElement.toDataURL('image/png');
  const img = $('#photo-img'); img.src = full;
  const cap = G.isBirthday ? 'С днём рождения! 🎂' : `День ${s.clock.day} на полянке`;
  $('.photo-cap').textContent = cap;
  // save a small thumbnail into the photo album (keeps localStorage tiny)
  try {
    const c = document.createElement('canvas'); c.width = 192; c.height = 120;
    const x = c.getContext('2d');
    const src = renderer.domElement, sw = src.width || 300, sh = src.height || 150;
    const sc = Math.max(192 / sw, 120 / sh), dw = sw * sc, dh = sh * sc;
    x.fillStyle = '#ffe9f2'; x.fillRect(0, 0, 192, 120);
    x.drawImage(src, (192 - dw) / 2, (120 - dh) / 2, dw, dh);
    s.album = Array.isArray(s.album) ? s.album : [];
    s.album.push({ day: G.todayKey, gameDay: s.clock.day, cap, src: c.toDataURL('image/jpeg', .58) });
    while (s.album.length > 6) s.album.shift();
  } catch (e) { /* thumbnail is best-effort */ }
  questTick('photo');
  $('#photo-card').classList.remove('hidden');
  checkAch(); syncHUD(); saveNow();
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
  ensureFriends(s);
  const seed = ITEMS[reward.seedId];
  const seedName = CROPS[seed.crop]?.name || '';
  const body = G.isBirthday
    ? letterText(ctx, Math.random, { birthday: true, seedName })
    : letterText(ctx, Math.random, { seedName });
  // a friend who has already been met may tuck a little P.S. into the letter
  const met = FRIEND_IDS.filter(id => s.story?.met?.[id] && FRIEND_PS[id]);
  let ps = null;
  if (met.length) {
    const fid = met[Math.floor(rand01(G.todayKey + ':ps:' + (s.name || '')) * met.length) % met.length];
    const def = FRIENDS[fid] || { name: fid, ico: '💌' };
    ps = { id: fid, name: def.name, ico: def.ico, text: FRIEND_PS[fid] };
  }
  G.letterBody = body; G.letterPS = ps;
  $('#letter-head').textContent = G.isBirthday ? '🎂 Поздравительное письмо от Хэмми' : '💌 Письмо от Хэмми';
  $('#letter-text').textContent = body;
  $('#letter-reward').innerHTML = `<span>🪙 +${reward.coins} монеток</span><span>${CROPS[seed.crop]?.ico || '🌱'} Семена: ${esc(seedName)}</span>`;
  const psEl = $('#letter-ps');
  if (psEl) {
    psEl.classList.toggle('hidden', !ps);
    psEl.innerHTML = ps ? `<b>P.S. от ${ps.ico} ${esc(ps.name)}:</b> ${esc(ps.text)}` : '';
  }
  G.letterReward = reward;
  openModal('#letter-modal'); audio.mail();
}
function claimLetter() {
  if (!G.hasLetter || !G.letterReward) { closeModal('#letter-modal'); return; }
  const s = G.state, r = G.letterReward;
  ensureFriends(s);
  addCoins(s, r.coins); addItem(s, r.seedId, 1);
  s.counters.letters++;
  s.mailDay = G.todayKey;
  // archive the letter so it can be re-read in the Collection panel
  const ps = G.letterPS;
  const entry = {
    day: G.todayKey, from: 'hammy',
    title: G.isBirthday ? 'Поздравительное письмо от Хэмми' : 'Письмо от Хэмми',
    text: (G.letterBody || '') + (ps ? `\n\nP.S. от ${ps.name}: ${ps.text}` : ''),
    coins: r.coins, seed: r.seedId, ico: G.isBirthday ? '🎂' : '💌',
  };
  s.mailLog = Array.isArray(s.mailLog) ? s.mailLog : [];
  s.mailLog.push(entry);
  while (s.mailLog.length > 12) s.mailLog.shift();
  G.hasLetter = false; G.letterReward = null; G.letterBody = ''; G.letterPS = null;
  journalAdd(s, { ico: G.isBirthday ? '🎂' : '💌', text: `Письмо из почтового ящика: +${r.coins} монеток и семечко (${ITEMS[r.seedId].short})${ps ? ` · P.S. от ${ps.name}` : ''}`, day: G.todayKey });
  audio.coin(); audio.sparkle();
  if (ps) {
    const f = W.friends?.[ps.id];
    if (f && f.visible) { f.userData.react?.(); emojis.pop('heart', f.position.clone().add(new THREE.Vector3(0, 1.7, 0)), 4); }
  }
  toast(`💌 +${r.coins} 🪙 и семечко в сумочке!`, 2800);
  emojis.pop('heart', new THREE.Vector3(0, 2, 0), 5);
  closeModal('#letter-modal');
  syncWorld(); syncHUD(); checkAch(); saveNow();
}

// =================== FRIENDS: click card, hugs, requests & postcards ===================
function friendDef(id) { return FRIENDS[id] || { name: id, ico: '🐾', color: '#ffe2ec', sub: 'друг с полянки' }; }
function syncFriendDays() {
  const s = G.state; if (!s) return;
  ensureFriends(s);
  for (const id of FRIEND_IDS) {
    const met = !!s.story?.met?.[id] || id === 'hryunik';
    if (met) ensureFriendDay(s, id, G.todayKey);
  }
}
function openFriend(id) {
  const s = G.state; if (!s || G.phase !== 'free' || G.vnOpen || G.storyBusy || !FRIEND_IDS.includes(id)) return;
  const f = W.friends?.[id];
  if (f && f.visible) f.userData.react?.();
  audio.pop();
  G.friendId = id;
  syncFriendDays();
  const line = friendGreetingLine(id, buildCtx(), Math.random);
  say(line, 2800);
  renderFriend(line);
  openModal('#friend-panel');
}
function renderFriendCards(id) {
  const s = G.state; if (!s) return;
  const wrap = $('#friend-cards'); if (!wrap) return;
  const cards = postcardsByFriend(id), owned = new Set(s.postcards || []);
  wrap.innerHTML = `<div class="friend-cards-title">🖼️ Открытки: ${cards.filter(c => owned.has(c.id)).length}/${cards.length}</div><div class="friend-cards-row">` +
    cards.map(c => {
      const has = owned.has(c.id);
      return `<button class="postcard-mini${has ? ' on' : ' locked'}" data-fcard="${c.id}" ${has ? '' : 'disabled'} title="${has ? esc(c.title) : 'Выполни просьбу друга'}"><span>${has ? c.ico : '🔒'}</span><small>${has ? esc(c.title) : 'секрет'}</small></button>`;
    }).join('') + `</div>`;
  $$('#friend-cards [data-fcard]').forEach(b => b.addEventListener('click', () => {
    const c = postcardById(b.dataset.fcard); if (!c) return;
    const lineEl = $('#friend-line'); if (lineEl) lineEl.textContent = `${c.ico} «${c.title}»: ${c.text}`;
    audio.pop();
  }));
}
function renderFriend(line = null) {
  const s = G.state, id = G.friendId; if (!s || !id) return;
  const def = friendDef(id);
  const st = friendStats(s, id);
  const prog = friendReqProgress(s, id, G.todayKey);
  const av = $('#friend-avatar'); if (av) { av.textContent = def.ico; av.style.background = def.color || '#ffe2ec'; }
  const nameEl = $('#friend-name'); if (nameEl) nameEl.textContent = def.name;
  const subEl = $('#friend-sub'); if (subEl) subEl.textContent = def.sub || 'друг с полянки';
  const lv = st.level;
  const lvEl = $('#friend-level'); if (lvEl) lvEl.textContent = `${lv.ico} ${lv.title}`;
  const av2 = $('#friend-aff-val'); if (av2) av2.textContent = `${st.affinity} ❤`;
  const bar = $('#friend-aff-bar'); if (bar) bar.style.width = Math.round(lv.pct) + '%';
  if (line != null) { const le = $('#friend-line'); if (le) le.textContent = line; }
  const req = $('#friend-req');
  if (req) {
    if (!prog) {
      req.innerHTML = `<div class="friend-req-empty">Познакомься с ${esc(def.name)} в истории, и здесь появится ежедневная просьба ✨</div>`;
    } else if (prog.claimed) {
      req.innerHTML = `<div class="friend-req-done">✓ Сегодняшняя просьба выполнена! <b>+${prog.reward} 🪙</b> и открытка уже твои. Заглядывай завтра за новой!</div>`;
    } else if (prog.done) {
      req.innerHTML = `<div class="friend-req-row"><span class="fr-ico">${prog.ico}</span><div class="fr-body"><b>${esc(prog.req.text)}</b><small>Готово! ${prog.need}/${prog.need} — забери награду</small><div class="bar bar-thin"><div style="width:100%"></div></div></div><button id="friend-claim" class="btn-mini">🎁 Забрать +${prog.reward} 🪙</button></div>`;
      const cb = $('#friend-claim'); if (cb) cb.addEventListener('click', claimFriendReward);
    } else {
      req.innerHTML = `<div class="friend-req-row"><span class="fr-ico">${prog.ico}</span><div class="fr-body"><b>${esc(prog.req.text)}</b><small>Прогресс: ${prog.progress}/${prog.need} · награда +${prog.reward} 🪙 и открытка</small><div class="bar bar-thin"><div style="width:${prog.pct}%"></div></div></div></div>`;
    }
  }
  const note = $('#friend-note');
  if (note) {
    const hugged = s.friends?.[id]?.hugDay === G.todayKey;
    note.textContent = hugged ? '🤗 Сегодня вы уже обнимались — завтра можно будет ещё раз!' : `💬 Нажми на друга на полянке, чтобы поболтать. Объятия раз в день: +${AFFINITY_HUG_GAIN} к дружбе.`;
  }
  renderFriendCards(id);
}
function talkToFriend() {
  const s = G.state, id = G.friendId; if (!s || !id) return;
  const line = friendTalkLine(id, buildCtx(), Math.random);
  const el = $('#friend-line'); if (el) el.textContent = line;
  say(line, 3000); audio.pop();
  const f = W.friends?.[id]; if (f && f.visible) f.userData.react?.();
}
function doFriendHug() {
  const s = G.state, id = G.friendId; if (!s || !id) return;
  const def = friendDef(id);
  const res = hugFriendState(s, id, G.todayKey);
  if (!res) return;
  const f = W.friends?.[id];
  if (f && f.visible) {
    f.userData.react?.();
    emojis.pop('heart', f.position.clone().add(new THREE.Vector3(0, 1.65, 0)), res.already ? 2 : 5);
  } else {
    emojis.pop('heart', hammy.root.position.clone().add(new THREE.Vector3(0, 2, 0)), 3);
  }
  const line = friendHugLine(id, buildCtx(), Math.random, res.already);
  const el = $('#friend-line'); if (el) el.textContent = line;
  say(line, 2800);
  if (!res.already) {
    audio.giggle();
    addStat('mood', 2);
    toast(res.leveledUp ? `💖 Дружба с ${esc(def.name)} крепнет: ${res.level.ico} ${esc(res.level.title)}!` : `🤗 Обнимашки с ${esc(def.name)}! +${res.gained} к дружбе`, 2600);
    journalAdd(s, { ico: '🤗', text: `Обнялись с ${def.name} — ${res.level.ico} ${res.level.title}`, day: G.todayKey });
    checkAch(); syncHUD(); saveNow();
  } else audio.pop();
  renderFriend(line);
}
function claimFriendReward() {
  const s = G.state, id = G.friendId; if (!s || !id) return;
  const res = claimFriendRequest(s, id);
  if (!res) { toast('Просьба ещё не выполнена', 1800); return; }
  const def = friendDef(id);
  audio.coin(); audio.sparkle();
  emojis.pop('heart', hammy.root.position.clone().add(new THREE.Vector3(0, 2, 0)), 6);
  const f = W.friends?.[id]; if (f && f.visible) f.userData.react?.();
  const line = friendThanksLine(id, Math.random);
  say(line, 3200);
  const bits = [`+${res.reward} 🪙`, `+${res.affinity} к дружбе`];
  if (res.postcard) bits.push(`открытка «${res.postcard.title}» 🖼️`);
  if (res.leveledUp) bits.push(`новый уровень: ${res.level.ico} ${res.level.title}`);
  toast(`📝 ${esc(def.name)} доволен: ${bits.join(' · ')}`, 3400);
  journalAdd(s, { ico: '📝', text: `Просьба ${def.name} выполнена: +${res.reward} монеток${res.postcard ? `, открытка «${res.postcard.title}»` : ''}`, day: G.todayKey });
  checkAch(); syncHUD(); syncWorld(); saveNow();
  renderFriend(line);
}

// =================== COLLECTION (postcards + archived letters) ===================
function renderCollection() {
  const s = G.state; if (!s) return;
  ensureFriends(s);
  const note = $('#collection-note');
  if (note) note.textContent = `Открыток: ${s.postcards.length}/${POSTCARDS.length} · писем в архиве: ${s.mailLog.length}`;
  const reader = $('#postcard-reader'); if (reader) { reader.classList.add('hidden'); reader.innerHTML = ''; }
  const grid = $('#postcard-grid');
  if (grid) {
    grid.innerHTML = POSTCARDS.map(c => {
      const owned = s.postcards.includes(c.id), def = friendDef(c.from);
      return owned
        ? `<button class="postcard on" data-card="${c.id}" style="--pc:${c.color}"><span class="pc-ico">${c.ico}</span><b>${esc(c.title)}</b><small>от ${esc(def.name)}</small></button>`
        : `<div class="postcard locked" style="--pc:#f3e6ee"><span class="pc-ico">🔒</span><b>Секретная открытка</b><small>от ${esc(def.name)} — выполни его просьбу</small></div>`;
    }).join('');
    $$('#postcard-grid [data-card]').forEach(b => b.addEventListener('click', () => {
      const c = postcardById(b.dataset.card); if (!c || !reader) return;
      const d = friendDef(c.from);
      reader.innerHTML = `<div class="reader-head"><span>${c.ico}</span><b>${esc(c.title)}</b><small>от ${esc(d.name)}</small></div><p>${esc(c.text)}</p>`;
      reader.classList.remove('hidden');
      try { reader.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
      audio.pop();
    }));
  }
  const logs = s.mailLog || [];
  const ml = $('#maillog-list');
  if (ml) {
    ml.innerHTML = logs.length ? logs.slice().reverse().map(m => {
      const seed = m.seed && ITEMS[m.seed];
      return `<details class="mail-item"><summary><span class="mail-ico">${m.ico || '💌'}</span><b>${esc(m.title)}</b><small>${esc(m.day || '')}</small></summary><p>${esc(m.text)}</p><small class="mail-reward">🪙 +${m.coins}${seed ? ` · ${seed.ico} ${esc(seed.name)}` : ''}</small></details>`;
    }).join('') : '<div class="empty-note">Писем пока нет… Загляни в почтовый ящик у домика!</div>';
  }
}
function openCollection() { closeModal('#menu'); renderCollection(); openModal('#collection-panel'); }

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
    // star coins pay out only up to the daily cap; extra runs still count as practice
    const payout = starCoinReward(s, G.todayKey, coins);
    const paid = payout.paid;
    if (paid > 0) addCoins(s, paid);
    s.counters.stars += SG.caught;
    if (score > 0) {
      journalAdd(s, { ico: '🌟', text: `«Звёздный дождь»: поймано ${SG.caught} звёздочек, заработано ${paid} монеток${payout.capped ? ` (дневной лимит ${payout.cap} 🪙)` : ''}`, day: G.todayKey });
    }
    checkAch(); saveNow(); syncHUD();
    SG.lastPayout = payout;
  }
  const line = starGameLine(score, Math.random);
  const payout = SG.lastPayout || { paid: 0, capped: false, cap: STAR_DAILY_COIN_CAP };
  say(score > 0 ? line : 'Ничего-ничего! В следующий раз звёзды точно не уйдут! 🌟', 3400);
  if (score > 0) audio.bell();
  $('#sg-overlay').classList.remove('hidden');
  const rewardNote = payout.paid > 0 ? `<br><b>Награда: +${payout.paid} 🪙</b>` : (coins > 0 ? '<br><b>Дневной лимит монеток за игру уже набран 🌙</b>' : '');
  $('#sg-text').innerHTML = `${esc(line)}${rewardNote}${payout.capped && payout.paid > 0 ? `<br><small>Дневной лимит: ${payout.cap} 🪙</small>` : ''}`;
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

// =================== KITCHEN (COOKING) ===================
function renderKitchen() {
  const s = G.state; if (!s) return;
  const wrap = $('#kitchen-list'); if (!wrap) return;
  const note = $('#kitchen-note');
  if (note) note.textContent = `Приготовлено угощений: ${s.counters.cook || 0}. Клубничку, морковку и подсолнух выращиваем на грядках, а лесные ягодки, клевер и грибочки собираем на полянке!`;
  wrap.innerHTML = COOK_RECIPES.map(r => {
    const parts = Object.entries(r.need).map(([id, n]) => {
      const have = itemCount(s, id), it = ITEMS[id];
      const ok = have >= n;
      return `<span class="ing${ok ? ' ok' : ''}">${it?.ico || '•'} ${have}/${n}</span>`;
    }).join('');
    const can = Object.entries(r.need).every(([id, n]) => itemCount(s, id) >= n);
    return `<div class="item-row recipe-row" data-recipe="${r.id}">
      <span class="item-ico">${r.ico}</span>
      <div class="item-info"><b>${esc(r.name)}</b><small>${esc(r.note)}</small><div class="ing-row">${parts}</div></div>
      <div class="item-btns"><span class="item-count">в сумке: ${itemCount(s, r.out)}</span>
        <button class="btn-mini" data-cook="${r.id}" ${can ? '' : 'disabled'}>Сготовить</button></div></div>`;
  }).join('');
  $$('#kitchen-list [data-cook]').forEach(b => b.addEventListener('click', () => doCook(b.dataset.cook)));
}
function openKitchen() { closeModal('#menu'); renderKitchen(); openModal('#kitchen-panel'); }
function doCook(recipeId) {
  const s = G.state; if (!s || G.phase !== 'free') return;
  const r = COOK_RECIPES.find(x => x.id === recipeId); if (!r) return;
  for (const [id, n] of Object.entries(r.need)) if (itemCount(s, id) < n) { toast('Не хватает ингредиентов…', 1900); audio.pop(); return; }
  for (const [id, n] of Object.entries(r.need)) removeItem(s, id, n);
  addItem(s, r.out, 1);
  s.counters.cook++;
  addStat('mood', 3); addLove(1);
  audio.bell(); audio.pop();
  const it = ITEMS[r.out];
  toast(`🍳 Готово: ${it?.name || r.name}! ${it?.ico || ''}`, 2600);
  say(`Ммм, ${it?.name?.toLowerCase() || r.name}! Пальчики оближешь! 😋`, 3000);
  emojis.pop('heart', hammy.root.position.clone().add(new THREE.Vector3(0, 2.0, 0)), 4);
  checkAch(); syncHUD();
  questTick('cook');
  saveNow();
  if (!$('#kitchen-panel').classList.contains('hidden')) renderKitchen();
}

// =================== GATHERING (wild plants & mushrooms on the island) ===================
function forageNodeFor(itemId) {
  return FORAGE_SPOTS.filter(sp => sp.item === itemId);
}
function renderGather() {
  const s = G.state; if (!s) return;
  ensureForageDay(s, G.todayKey);
  const taken = new Set(s.forageTaken);
  const leftAll = FORAGE_SPOTS.reduce((n, sp) => n + (taken.has(sp.id) ? 0 : 1), 0);
  const note = $('#gather-note');
  if (note) note.textContent = leftAll > 0
    ? 'Дары растут прямо на острове: найди ягодные кустики, клеверные лужайки и грибные семейки и нажми на них. Каждое утро они появляются снова!'
    : 'На сегодня всё собрано — приходи завтра! 🌿 Каждое утро на острове вырастают новые дары.';
  const wrap = $('#gather-list'); if (!wrap) return;
  wrap.innerHTML = GATHER_SPOTS.map(sp => {
    const have = itemCount(s, sp.item), it = ITEMS[sp.item];
    const nodes = forageNodeFor(sp.item);
    const left = nodes.reduce((n, node) => n + (taken.has(node.id) ? 0 : 1), 0);
    return `<div class="item-row gather-row" data-gather-row="${sp.id}">
      <span class="item-ico">${sp.ico}</span>
      <div class="item-info"><b>${esc(sp.name)}</b><small>${esc(sp.where)} · ${esc(it?.desc || '')}</small>
        <div class="ing-row"><span class="ing"><span class="g-ico">${sp.ico}</span> ${esc(it?.name || '')}</span><span class="ing${left ? ' ok' : ''}">${left ? `на острове: ${left}/${nodes.length}` : 'собрано до завтра ✓'}</span><span class="ing">в сумке: ${have}</span></div></div>
    </div>`;
  }).join('');
}
function openGather() { closeModal('#menu'); renderGather(); openModal('#gather-panel'); }

function collectForage(nodeId) {
  const s = G.state; if (!s || G.phase !== 'free' || G.busy || G.vnOpen) return false;
  const node = W.forageNodes?.find(n => n.userData.forageId === nodeId);
  if (!node) return false;
  if (G.night) { toast('Тс-с… ночью полянка спит 🌙', 1800); return false; }
  if (!node.visible || !takeForage(s, G.todayKey, nodeId)) {
    toast('Здесь уже собрано — загляни завтра 🌿', 1700);
    return false;
  }
  const it = ITEMS[node.userData.item];
  addItem(s, it.id, 1);
  s.gatherDay = G.todayKey;
  s.counters.gather = (s.counters.gather || 0) + 1;
  addStat('mood', 2); addLove(1);
  audio.rustle(); audio.pop();
  toast(`${it.ico} ${it.name} — в сумочку!`, 2300);
  say(`${it.ico} ${it.name}! Пригодится на кухне — или схрумкаю просто так!`, 2600);
  emojis.pop('star', node.position.clone().add(new THREE.Vector3(0, .7, 0)), 4);
  hideForageTip();
  syncWorld(); syncHUD(); checkAch();
  questTick('gather', null, 1);
  saveNow();
  if (!$('#gather-panel').classList.contains('hidden')) renderGather();
  return true;
}
// compatibility helper (used by tests): pick a node by id or by item kind
function doGather(spotId) {
  const s = G.state; if (!s || G.phase !== 'free') return;
  let node = W.forageNodes?.find(n => n.userData.forageId === spotId && n.visible);
  if (!node) {
    const sp = GATHER_SPOTS.find(x => x.id === spotId || x.item === spotId);
    if (sp) node = W.forageNodes?.find(n => n.userData.item === sp.item && n.visible);
  }
  if (!node) { toast('На сегодня эти дары уже собраны — приходи завтра 🌿', 1900); return; }
  return collectForage(node.userData.forageId);
}

// =================== FISHING MINI-GAME ===================
function openFish() {
  if (G.phase !== 'free') return;
  closeModal('#menu');
  openModal('#fish-panel');
  startFishRound();
}
function startFishRound() {
  const f = G.fish;
  f.running = true; f.t = 0; f.dir = 1; f.speed = .82 + Math.random() * .55;
  f.zoneA = Math.min(.14 + Math.random() * .52, .64); f.zoneB = f.zoneA + .26;
  f.tries = 0;
  const res = $('#fish-result'); if (res) res.textContent = 'Поплавок гуляет по водичке… Нажми «Подсечь!», когда он в зелёной зоне!';
  const btn = $('#fish-btn'); if (btn) btn.textContent = '🎣 Подсечь!';
  const zb = $('#fish-zone'); if (zb) { zb.style.left = (f.zoneA * 100) + '%'; zb.style.width = ((f.zoneB - f.zoneA) * 100) + '%'; }
  const stat = $('#fish-stat'); if (stat && G.state) stat.textContent = `Поймано рыбок: ${G.state.counters.fish || 0}`;
  const ind = $('#fish-indicator'); if (ind) ind.style.left = '0%';
}
function stopFishing() { G.fish.running = false; }
function updateFishGame(dt) {
  const f = G.fish; if (!f.running) return;
  f.t += f.dir * f.speed * dt;
  if (f.t >= 1) { f.t = 1; f.dir = -1; } else if (f.t <= 0) { f.t = 0; f.dir = 1; }
  const ind = $('#fish-indicator'); if (ind) ind.style.left = (f.t * 100) + '%';
}
function fishStrike() {
  const s = G.state, f = G.fish; if (!s || G.phase !== 'free') return;
  if (!f.running) { startFishRound(); return; }
  const inZone = f.t >= f.zoneA && f.t <= f.zoneB;
  if (!inZone) {
    f.tries++;
    audio.pop();
    const res = $('#fish-result'); if (res) res.textContent = 'Ой! Поплавок дёрнулся не вовремя — рыбка уплыла… Попробуй ещё! 🐟💨';
    f.zoneA = Math.min(.14 + Math.random() * .52, .64); f.zoneB = f.zoneA + .26;
    const zb = $('#fish-zone'); if (zb) { zb.style.left = (f.zoneA * 100) + '%'; zb.style.width = ((f.zoneB - f.zoneA) * 100) + '%'; }
    return;
  }
  const gold = Math.random() < .2;
  const id = gold ? 'goldfish' : 'fish';
  f.running = false; f.dir = 1;
  addItem(s, id, 1);
  s.counters.fish++;
  addStat('mood', 4); addLove(gold ? 3 : 2);
  audio.bell(); if (gold) audio.sparkle();
  const it = ITEMS[id];
  const res = $('#fish-result'); if (res) res.textContent = `${gold ? '✨ Золотая рыбка!' : '🐟 Клюнуло!'} ${it.name} — в сумочку!`;
  const btn = $('#fish-btn'); if (btn) btn.textContent = '🎣 Ещё раз!';
  const stat = $('#fish-stat'); if (stat) stat.textContent = `Поймано рыбок: ${s.counters.fish}`;
  toast(`${it.ico} Поймано: ${it.name}!`, 2400);
  say(gold ? 'Золотая рыбка!! Вот это удача! ✨🐠' : 'Рыбка! Настоящая, с пруда! 🐟', 3000);
  emojis.pop('star', new THREE.Vector3(4.25, 1.2, -1.25), 5);
  checkAch(); syncHUD();
  questTick('fish');
  saveNow();
}

// =================== HOUSE PICKER ===================
function renderHouse() {
  const s = G.state; if (!s) return;
  const cur = ACTIVE_HOUSE(s), owned = !!s.houseOwned?.strawberry;
  const wrap = $('#house-list'); if (!wrap) return;
  const card = (key, ico, name, desc, action) => `<div class="house-option${cur === key ? ' on' : ''}" data-house-card="${key}">
      <div class="house-emoji">${ico}</div>
      <div class="house-info"><b>${name}</b><small>${desc}</small></div>
      ${action}</div>`;
  let html = '';
  html += card('classic', '🏡', 'Классический домик', 'Уютная круглая избушка с розовой крышей. Любимая классика!',
    owned
      ? `<button class="btn-mini${cur === 'classic' ? ' ghost' : ''}" data-house="classic" ${cur === 'classic' ? 'disabled' : ''}>${cur === 'classic' ? 'Живёшь здесь ✓' : 'Переехать'}</button>`
      : `<span class="house-tag">${cur === 'classic' ? 'Сейчас здесь ✓' : 'Твой дом'}</span>`);
  html += card('strawberry', '🍓', HOUSE_SHOP.name, HOUSE_SHOP.desc,
    owned
      ? `<button class="btn-mini${cur === 'strawberry' ? ' ghost' : ''}" data-house="strawberry" ${cur === 'strawberry' ? 'disabled' : ''}>${cur === 'strawberry' ? 'Живёшь здесь ✓' : 'Переехать'}</button>`
      : `<button class="btn-mini" data-buy-house="1" ${s.coins >= HOUSE_SHOP.price ? '' : 'disabled'}>Купить за ${HOUSE_SHOP.price} 🪙</button>`);
  wrap.innerHTML = html;
  $$('#house-list [data-house]').forEach(b => b.addEventListener('click', () => setHouse(b.dataset.house)));
  $$('#house-list [data-buy-house]').forEach(b => b.addEventListener('click', buyHouse));
  const note = $('#house-note');
  if (note) note.textContent = `У тебя ${s.coins} 🪙 · ` + (owned ? 'Оба домика твои! Можно переезжать когда захочешь 🏡' : `Клубничный домик открывается и по сюжету, и за ${HOUSE_SHOP.price} 🪙 в любой день.`);
}
function openHouse() { closeModal('#menu'); renderHouse(); openModal('#house-panel'); }
function setHouse(key) {
  const s = G.state; if (!s) return;
  if (key === 'strawberry' && !s.houseOwned?.strawberry) return;
  if (key !== 'classic' && key !== 'strawberry') return;
  if (s.house === key) return;
  s.house = key;
  audio.pop();
  toast(key === 'strawberry' ? '🍓 Переехали в клубничный домик!' : '🏡 Вернулись в классический домик!', 2200);
  syncWorld(); syncHUD(); checkAch(); saveNow();
  renderHouse();
}
function buyHouse() {
  const s = G.state; if (!s) return;
  if (s.houseOwned?.strawberry) { setHouse('strawberry'); return; }
  if (s.coins < HOUSE_SHOP.price) { audio.pop(); toast('Не хватает монеток на клубничный домик 🪙', 2000); return; }
  addCoins(s, -HOUSE_SHOP.price);
  s.houseOwned = { classic: true, ...(s.houseOwned || {}), strawberry: true };
  s.house = 'strawberry';
  audio.coin(); audio.bell();
  journalAdd(s, { ico: '🍓', text: 'Купили клубничный домик за 80 монеток — теперь можно переезжать туда и обратно!', day: G.todayKey });
  toast('🍓 Клубничный домик теперь твой!', 3000);
  syncWorld(); syncHUD(); checkAch(); saveNow();
  renderHouse();
}

// =================== DECOR SHOP ===================
function renderDecor() {
  const s = G.state; if (!s) return;
  const wrap = $('#decor-list'); if (!wrap) return;
  wrap.innerHTML = DECOR_SHOP.map(d => {
    const count = decorCount(s, d.id), max = d.max || 4, full = count >= max;
    const afford = s.coins >= d.price;
    return `<div class="item-row">
      <span class="item-ico">${d.ico}</span>
      <div class="item-info"><b>${esc(d.name)}</b><small>${esc(d.desc)}</small></div>
      <div class="item-btns"><span class="item-count">${count}/${max}</span>
        <button class="btn-mini" data-decor="${d.id}" ${full || !afford ? 'disabled' : ''}>${full ? 'Максимум ✓' : `Купить за ${d.price} 🪙`}</button></div></div>`;
  }).join('');
  $$('#decor-list [data-decor]').forEach(b => b.addEventListener('click', () => buyDecor(b.dataset.decor)));
  const note = $('#decor-note');
  if (note) note.textContent = `У тебя ${s.coins} 🪙 · фонарики светятся ночью, а клумбы цветут в любое время!`;
}
function openDecor() { closeModal('#menu'); renderDecor(); openModal('#decor-panel'); }
function buyDecor(id) {
  const s = G.state; if (!s) return;
  const d = DECOR_SHOP.find(x => x.id === id); if (!d) return;
  const count = decorCount(s, id), max = d.max || 4;
  if (count >= max) { toast('Уже куплено по максимуму ✨', 1800); return; }
  if (s.coins < d.price) { audio.pop(); toast('Не хватает монеток 🪙', 1800); return; }
  addCoins(s, -d.price);
  s.decor = { lanterns: 0, flowerbeds: 0, ...(s.decor || {}) };
  if (id === 'lantern') s.decor.lanterns = count + 1; else s.decor.flowerbeds = count + 1;
  s.counters.decor++;
  audio.coin(); audio.bell();
  toast(`🎀 Украшено: ${d.ico} ${d.name} (${count + 1}/${max})`, 2400);
  say(id === 'lantern' ? 'Какой уютный фонарик! Теперь вечером будет ещё светлее 🏮' : 'Какая красивая клумба! Полянка прямо расцвела 🌷', 2800);
  emojis.pop('heart', hammy.root.position.clone().add(new THREE.Vector3(0, 2.0, 0)), 4);
  syncWorld(); syncHUD();
  checkAch();
  questTick('decor');
  saveNow();
  if (!$('#decor-panel').classList.contains('hidden')) renderDecor();
}

// =================== PHOTO ALBUM ===================
function renderAlbum() {
  const s = G.state; if (!s) return;
  const wrap = $('#album-list'); if (!wrap) return;
  const a = s.album || [];
  wrap.innerHTML = a.length ? a.slice().reverse().map(p => `<figure class="album-item">
      <img src="${p.src}" alt="${esc(p.cap || 'фото')}">
      <figcaption><b>${esc(p.cap || 'Наше фото')}</b><small>День ${p.gameDay || '—'} · ${esc(p.day || '')}</small></figcaption>
    </figure>`).join('')
    : `<div class="empty-note">В альбоме пока пусто… Сделай фото кнопкой 📸 «Фото» — оно сохранится здесь!</div>`;
  const note = $('#album-note'); if (note) note.textContent = `Снимков в альбоме: ${a.length}/6 (хранятся последние 6)`;
}
function openAlbum() { closeModal('#menu'); renderAlbum(); openModal('#album-panel'); }

// =================== JOURNAL / SETTINGS ===================
function renderJournal() {
  const s = G.state, c = s.counters;
  const days = Math.max(1, s.clock?.day || 1);
  const stats = [
    ['📅', days, 'игровых дней'], ['🔥', s.streak || 0, 'серия дней'], ['🏆', s.bestStreak || 0, 'рекорд серии'],
    ['🌱', c.planted || 0, 'посажено'], ['🧺', c.harvest || 0, 'собрано'], ['📜', c.quests || 0, 'просьб выполнено'],
    ['💌', c.letters || 0, 'писем прочитано'], ['🌟', c.stars || 0, 'звёзд поймано'], ['🪙', c.coinsEarned || 0, 'монет заработано'],
    ['📖', c.chapters || 0, 'сцен истории'], ['🍳', c.cook || 0, 'приготовлено'], ['🎣', c.fish || 0, 'рыбок поймано'],
    ['🧺', c.gather || 0, 'даров собрано'],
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
  G.setQ = s.settings.quality || 'auto';
  $$('#set-quality [data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === G.setQ));
  G.setHud = hudMode();
  applyHudMode();
  updateSoundIcon();
  openModal('#settings-panel');
}
function effectiveQualityFor(s) {
  if (!s) return 'high';
  if (LITE || NO_RENDER) return 'low';
  const pref = s.settings.quality || 'auto';
  if (pref === 'auto' && G.qAutoLow) return 'low';
  return resolveQuality(pref, QUALITY_HINTS);
}
// "Авто" picks by device hints + live FPS; "Уютная" / "Лёгкая" force pixel ratio + shadows
function applyGraphics() {
  if (!G.state) return;
  const eff = effectiveQualityFor(G.state);
  G.effectiveQuality = eff;
  const low = eff === 'low';
  G.qLow = low;
  if (NO_RENDER) return;
  if (LITE) { renderer.setPixelRatio(1); return; }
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
}
function saveSettings() {
  const s = G.state;
  const name = capName($('#set-name').value) || s.name;
  const month = Number($('#set-month').value) || s.birthday.month;
  const day = Number($('#set-day').value) || s.birthday.day;
  s.name = name; s.birthday = clampBirthday({ month, day });
  s.settings.quality = G.setQ || s.settings.quality || 'auto';
  s.settings.hudMode = normalizeHudMode(G.setHud || s.settings.hudMode);
  applyHudMode();
  G.qAutoLow = false;
  applyGraphics();
  refreshCalendar();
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

// =================== DAY / NIGHT (game clock, no real time) ===================
const _sunDir = new THREE.Vector3(), _skySun = new THREE.Vector3();
const _skyC1 = new THREE.Color(), _skyC2 = new THREE.Color(), _skyWhite = new THREE.Color(0xffffff);
let nightLightsOn = false, vignetteLast = -1;
const NIGHT_FALL_HOUR = 20.5; // the 20:00 story scene plays in sunset light; twilight falls at 20:30

// ---------- house sleep: the hamster goes inside the cottage at night and comes out in the morning ----------
let sleepToken = 0, hammyInside = false;
function enterHouseNow() {
  hammyInside = true;
  hammy.root.position.copy(HOMEDOOR);
  hammy.root.visible = false;
  hammyBlob.visible = false;
  hammy.setSad(false); hammy.setAction('idle', 0);
}
function wakeAtHome() {
  sleepToken++;
  hammyInside = false;
  hammy.root.visible = true; hammyBlob.visible = true;
  hammy.root.position.copy(HOME); hammy.root.rotation.y = .4;
  hammy.setSad(false); hammy.setAction('idle', 0);
}
function sleepInsideHouse(fast = false) {
  if (hammyInside) return Promise.resolve();
  const token = ++sleepToken;
  const start = hammy.root.position.clone();
  const dist = Math.hypot(HOMEDOOR.x - start.x, HOMEDOOR.z - start.z);
  if (fast || dist < .12) { enterHouseNow(); return Promise.resolve(); }
  const dur = clamp(dist / 3.4, .35, .95);
  const yaw = Math.atan2(HOMEDOOR.x - start.x, HOMEDOOR.z - start.z);
  const yaw0 = hammy.root.rotation.y;
  let dy = yaw - yaw0; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
  hammy.setSad(false); hammy.setAction('walk', dur, 'idle');
  return tween(dur, t => {
    if (token !== sleepToken) return;
    hammy.root.position.lerpVectors(start, HOMEDOOR, ease(t));
    hammy.root.rotation.y = yaw0 + dy * Math.min(1, t / .35);
  }).then(() => { if (token === sleepToken) enterHouseNow(); });
}
function leaveHouse(fast = false) {
  const token = ++sleepToken;
  hammyInside = false;
  hammy.root.visible = true; hammyBlob.visible = true;
  hammy.setSad(false);
  if (fast) { hammy.root.position.copy(HOME); hammy.root.rotation.y = .4; hammy.setAction('idle', 0); return Promise.resolve(); }
  const start = HOMEDOOR.clone();
  hammy.root.position.copy(start);
  hammy.root.rotation.y = Math.atan2(HOME.x - start.x, HOME.z - start.z);
  const dist = start.distanceTo(HOME);
  const dur = clamp(dist / 3.0, .5, 1.0);
  hammy.setAction('walk', dur, 'idle');
  return tween(dur, t => {
    if (token !== sleepToken) return;
    hammy.root.position.lerpVectors(start, HOME, ease(t));
  }).then(() => {
    if (token !== sleepToken) return;
    hammy.root.position.copy(HOME); hammy.root.rotation.y = .4; hammy.setAction('idle', 0);
  });
}
function enterNight(silent = false) {
  const s = G.state; if (!s) return;
  if (!s.flags.sawNight) { s.flags.sawNight = true; checkAch(); }
  if (!silent) { toast('🌙 Вечереет… Хомячок идёт спать в домик 💤', 2800); say(sleepLine(Math.random), 2600); }
  sleepInsideHouse();
  saveNow();
  syncHUD();
}
function enterMorning(silent = false) {
  if (!silent) { toast('☀️ Доброе утро! Хомячок вышел из домика! 🐹', 3000); say(wakeLine(Math.random), 2600); }
  leaveHouse();
  syncHUD();
}
function enterFree() {
  G.phase = 'free'; G.busy = false; G.actionLock = 0;
  syncWorld();
  if (G.night) enterNight(true); else wakeAtHome();
  syncHUD();
}

// =================== STORY / VISUAL NOVEL ===================
function openVNScene(scene) {
  if (!scene || vn.isOpen()) return Promise.resolve(null);
  hideBubble(); closeAllModals();
  G.vnOpen = true; activeSceneId = scene.id;
  audio.pop();
  return vn.play(scene).then(res => {
    G.vnOpen = false; activeSceneId = null;
    hammy.setAction('idle', 0);
    syncWorld(); syncHUD(); saveNow();
    return res;
  }, err => { G.vnOpen = false; activeSceneId = null; throw err; });
}
function realBdayPending() {
  const s = G.state;
  return !!(s && G.isRealBirthday && s.realBdayGreeted !== G.realKey);
}
// the key gift moment: friends greet Veronika on her real birthday, then the party
async function realBdayFlow() {
  const s = G.state; if (!s || !realBdayPending() || G.phase !== 'free' || G.vnOpen || G.storyBusy) return;
  G.storyBusy = true; G.busy = true; G.actionLock = performance.now() + 6e5; hideBubble();
  G.showAllFriends = true; syncWorld();
  const res = await openVNScene(realBirthdayScene(s.name));
  if (res) {
    s.realBdayGreeted = G.realKey;
    journalAdd(s, { ico: '🎂', text: 'Хэмми и все друзья поздравили меня с настоящим днём рождения!', day: G.todayKey });
    checkAch(); saveNow();
  } else { G.showAllFriends = false; syncWorld(); }
  G.storyBusy = false; G.busy = false; G.actionLock = 0;
  syncHUD();
  if (res && G.phase === 'free' && !G.vnOpen) {
    if (G.isBirthday && s.celebratedOn !== G.todayKey) { await wait(250); celebrate(false); }
    else runPendingSlotsOnStart();
  }
}
const SLOT_START_HOUR = 12, SLOT_EVENING_HOUR = EVENING_MIN / 60;
function slotForHour(h) { if (h < SLOT_START_HOUR) return 'morning'; if (h < SLOT_EVENING_HOUR) return 'noon'; return 'evening'; }
async function runStorySlot(slot, opts = {}) {
  const s = G.state; if (!s || G.phase !== 'free' || G.vnOpen || G.storyBusy) return null;
  if (realBdayPending() && !opts.noBday) { realBdayFlow(); return null; }
  if (freeOn() && s.story.done) return null; // free sandbox: no automatic story scenes
  const day = s.clock.day, key = sceneKey(day, slot);
  if (s.story.played[key] && !opts.force) return null;
  let scene = null, ch = null;
  if (isStoryDay(day)) {
    ch = chapterForDay(day);
    scene = sceneFor(day, slot);
    if (!scene) return null;
  } else {
    if (slot === 'noon') return null;
    scene = sandboxScene(day, slot, s.name);
    if (!scene) return null;
  }
  if (ch?.met) for (const n of ch.met) s.story.met[n] = true;
  syncFriendDays();
  G.storyBusy = true; G.busy = true; G.actionLock = performance.now() + 6e5; hideBubble();
  syncWorld();
  if (ch) {
    toast(`${ch.ico || '📖'} Глава ${day}: «${ch.title}»`, 2600);
    await wait(480);
  }
  const res = await openVNScene(scene);
  s.story.played[key] = true;
  s.counters.chapters = (s.counters.chapters || 0) + 1;
  s.counters.storyDays = new Set(Object.keys(s.story.played).map(k => String(k).split(':')[0])).size;
  G.storyBusy = false; G.busy = false; G.actionLock = 0;
  syncWorld(); syncHUD(); checkAch(); saveNow();
  // day 10 evening: the big meadow party with the cake
  if (day === 10 && slot === 'evening' && !s.flags.finalPartyShown) {
    s.flags.finalPartyShown = true; s.flags.finalParty = true;
    await wait(600);
    if (G.phase === 'free' && !G.vnOpen && G.state === s) await celebrate(false);
  }
  return res;
}
function runPendingSlotsOnStart() {
  const s = G.state; if (!s || G.phase !== 'free' || G.vnOpen || G.storyBusy || G.endingActive) return;
  if (realBdayPending()) { realBdayFlow(); return; }
  if (s.flags.finalParty && !s.flags.endingSeen) { runEndingCutscene(); return; }
  // catch-up for saves past chapter 10 whose day-10 evening celebration was missed
  if (finaleMissed(s) && ((s.clock.day || 1) > 10 || s.story.played?.['10:evening'])) { startFinale(); return; }
  if (freeOn() && s.story.done) return;
  runStorySlot(slotForHour(G.dayT));
}

// Applies the soft pastel time-of-day palette (see atmosphere.js):
// sky / fog colours, tinted hemisphere + sun + fill lights, sun direction, exposure, env sheen.
function updateDayNight(dt) {
  const P = sampleAtmosphere(G.dayT, G.weather);
  const day = P.daylight, nf = P.stars;
  // the ending cutscene keeps the sunset palette until it finishes
  // (free sandbox night presets keep the hamster awake: sandbox never sends them to bed)

  // sky dome, background, fog
  const su = skyMat.uniforms;
  su.uTop.value.setHex(P.top); su.uBot.value.setHex(P.bot);
  su.uDay.value = day; su.uNight.value = nf;
  su.uTime.value = performance.now() / 1000;
  _skyC1.setHex(P.bot); _skyC2.setHex(P.sun);
  su.uHorizon.value.copy(_skyC1).lerp(_skyC2, .32 + .12 * day);
  _skyC1.setHex(P.sun); su.uSunCol.value.copy(_skyC1);
  _skyC1.setHex(P.sun).lerp(_skyWhite, .26 + .42 * day);
  su.uCloudCol.value.copy(_skyC1);
  _skyC1.setHex(P.top).lerp(_skyC2.setHex(P.bot), .45).multiplyScalar(.82 + .1 * day);
  su.uCloudShade.value.copy(_skyC1);
  su.uCloud.value = .52 + (P.glow || 0) * 1.0;
  skyDome.position.copy(camera.position);
  stars.position.copy(camera.position);
  scene.background.setHex(P.bot);
  scene.fog.color.setHex(P.fog); scene.fog.near = P.fogNear; scene.fog.far = P.fogFar;

  // lights: pastel hemisphere + warm sun with an arc across the sky + cool fill
  hemi.color.setHex(P.sky); hemi.groundColor.setHex(P.gnd); hemi.intensity = P.hemi * .86;
  sun.color.setHex(P.sun); sun.intensity = P.sunI * 1.05;
  const elev = lerp(.22, 1.12, P.el), hz = Math.cos(elev) * 22;
  _sunDir.set(Math.cos(P.az) * hz, Math.sin(elev) * 22 + 1.2, Math.sin(P.az) * hz);
  sun.position.copy(_sunDir);
  // virtual sky sun / moon: place it on the far side of the island so it shows in the default view
  const skyAz = P.az + Math.PI, skyEl = lerp(.30, .42, clamp((P.el - .22) / .9, 0, 1));
  _skySun.set(Math.cos(skyAz) * Math.cos(skyEl), skyEl, Math.sin(skyAz) * Math.cos(skyEl)).normalize();
  su.uSunDir.value.copy(_skySun);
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

  const wantNight = P.night && G.dayT >= NIGHT_FALL_HOUR && !freeOn() && !G.endingActive;
  if (wantNight !== nightLightsOn) {
    nightLightsOn = wantNight;
    if (audio.ctx) audio.setRain(G.weather === 'rain' && !wantNight);
  }
  if (wantNight !== G.night) {
    G.night = wantNight;
    document.body.classList.toggle('night', wantNight);
    if (G.phase === 'free') {
      // while a visual-novel scene is open, keep the change silent (the hamster goes to bed / wakes quietly)
      if (wantNight) enterNight(G.vnOpen || G.storyBusy); else enterMorning(G.vnOpen || G.storyBusy);
    }
  }
}
// debug/test helper: jump the game clock to an hour of the current day
function setDayTarget(h) {
  const s = G.state; if (!s) return;
  s.clock.mins = clamp(Math.round((((Number(h) || 0) % 24) + 24) % 24 * 60), 0, 1439);
  G.dayT = s.clock.mins / 60;
  updateDayNight(0);
}

// =================== GAME CLOCK (no real time) ===================
// One real second = MIN_PER_SEC game minutes. The clock only runs in the free
// sandbox with no panel / visual-novel open. 12:00 / 20:00 trigger story scenes,
// 22:00 sends the hamster to bed (next game day at 07:00).
function updateGameClock(dt) {
  const s = G.state; if (!s || G.phase !== 'free' || G.vnOpen || G.storyBusy) return;
  if (freeOn() || G.endingActive) return; // free sandbox uses the chosen time of day (clock paused)
  if (anyOverlayOpen()) return;
  const clk = s.clock, prev = clk.mins, prevDay = clk.day;
  advanceClock(clk, dt);
  processClockStep(prev, prevDay);
}
function processClockStep(prevMins, prevDay) {
  const s = G.state; if (!s) return;
  const clk = s.clock;
  G.dayT = clk.mins / 60;
  if (clk.day !== prevDay) { doSleep(true); return; }
  if (reachedMinute(prevMins, clk.mins, 12 * 60) && isStoryDay(clk.day) && sceneFor(clk.day, 'noon')) {
    runStorySlot('noon');
  }
  if (reachedMinute(prevMins, clk.mins, EVENING_MIN)) {
    runStorySlot('evening');
  }
  if (isSleepTime(clk)) doSleep(true);
}

// =================== WANDER ===================
const WAYPOINTS = WANDER_SPOTS.map(p => new THREE.Vector3(p.x, groundHeightAt(p.x, p.z), p.z));
let wpIdx = -1, wanderPause = 5;
function updateWander(dt) {
  if (G.phase !== 'free' || G.night || G.busy || G.vnOpen || G.storyBusy || hammy.action !== 'idle') return;
  if (anyOverlayOpen() || isBuildMode() || G.endingActive || freeOn()) return; // free mode: hamster stays put while decorating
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
  if (G.phase !== 'free' || !G.state || G.vnOpen || G.storyBusy || anyOverlayOpen()) return;
  // needs decay by *game* minutes (never by real time)
  G.decayAccMin = (G.decayAccMin || 0) + dt * MIN_PER_SEC;
  if (G.decayAccMin < 1) return;
  const mins = G.decayAccMin; G.decayAccMin = 0;
  const k = mins / 60; // game hours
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
  G.showAllFriends = true;
  hideBubble(); syncWorld();
  resetCakeVisual();
  W.balloonCluster.visible = true;
  for (const b of W.balloons) b.scale.setScalar(1);
  document.querySelector('[data-action="gift"]').classList.add('pulse');
  toast(`Это всё для тебя, ${G.state.name}! 💝`, 3000); audio.sparkle();
  hammy.setSad(false); hammy.setAction('idle', 0);
  await wait(1400);
  const px = 0.2, pz = -1.35, py = groundHeightAt(px, pz);
  hammy.root.position.set(px, py, pz); hammy.root.rotation.y = -.15; hammy.setAction('wave', 1.6, 'idle');
  // cake appears with a scale pop
  await tween(.9, t => { const s = ease(t); W.cake.scale.setScalar(Math.max(.0001, s)); W.cake.rotation.y = (1 - t) * 4; });
  audio.bell(); await wait(450);
  for (const c of W.cake.userData.candles) { c.userData.on = true; c.userData.flame.scale.setScalar(1); c.userData.glow.intensity = .9; audio.pop(); await wait(240); }
  const top = cakeTop();
  confetti.burst(top, { n: 120, up: 6 }); audio.confetti();
  emojis.pop('star', top, 8); emojis.pop('heart', top, 5);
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
  const s = G.state; if (!s || G.blowing) return; G.blowing = true;
  audio.blow(); hideBubble();
  for (const c of W.cake.userData.candles) {
    if (!c.userData.on) continue; c.userData.on = false;
    await tween(.35, t => { c.userData.flame.scale.setScalar(Math.max(.0001, 1 - t)); c.userData.glow.intensity = .9 * (1 - t); });
  }
  for (const c of W.cake.userData.candles) { c.userData.on = false; c.userData.flame.scale.setScalar(.0001); c.userData.glow.intensity = 0; }
  const top = cakeTop();
  emojis.pop('smoke', top, 6);
  confetti.burst(new THREE.Vector3(top.x, top.y + .35, top.z), { n: 180, up: 7, spread: 5 }); audio.confetti(); audio.fanfare();
  emojis.pop('heart', top, 10); emojis.pop('star', top, 10);
  hammy.setAction('dance', 3.2, 'idle');
  // one full party reward per game day; repeat parties are just for fun
  const reward = partyReward(s, G.todayKey, G.isBirthday);
  if (reward.love) addLove(reward.love);
  if (reward.mood) addStat('mood', reward.mood);
  s.flags.blewUp = true;
  if (G.isBirthday) s.flags.birthdayCelebrated = true;
  s.celebratedOn = G.todayKey;
  journalAdd(s, { ico: '🎂', text: G.isBirthday ? 'Отпраздновали настоящий день рождения! Свечки задуты, желание загадано ✨' : 'Устроили весёлый праздник просто так! Свечки задуты ✨', day: G.todayKey });
  toast(reward.full ? 'Желание загадано! ✨' : '🎉 Праздник уже был сегодня — но весело всё равно!', 2400);
  checkAch(); syncHUD(); saveNow();
  await wait(1900);
  const g = buildGiftMini(); g.scale.setScalar(.0001);
  g.position.set(hammy.root.position.x, hammy.root.position.y + .75, hammy.root.position.z + .55); scene.add(g);
  await tween(.8, t => { g.scale.setScalar(Math.max(.0001, ease(t))); g.rotation.y = t * 6; });
  hammy.setAction('hug', 2.8, 'wave'); audio.giggle();
  const bonus = reward.coins;
  say(G.isBirthday ? `Это тебе! С днём рождения, ${G.state.name}! 🎁💗` : `Это тебе! Спасибо, что ты рядом, ${G.state.name}! 🎁💗`, 4200);
  await wait(2500);
  scene.remove(g);
  if (bonus > 0) {
    addCoins(s, bonus);
    toast(`🎁 +${bonus} монеток в копилку!`, 2600); audio.coin();
  }
  syncHUD(); saveNow();
  G.blowing = false;
  showFinale();
}
function showFinale() {
  const s = G.state;
  // the day-10 finale party leads into the full ending cutscene + free mode unlock
  if (s.flags.finalParty && !s.flags.endingSeen) {
    document.querySelector('[data-action="gift"]')?.classList.remove('pulse');
    G.blowing = false;
    runEndingCutscene();
    return;
  }
  const name = s.name;
  finaleTxt.textContent = G.isBirthday
    ? `С днём рождения, ${name}!\nПусть твой мир всегда будет наполнен маленькими чудесами ♡`
    : (G.state.flags.finalParty
      ? `Праздник на полянке получился самым тёплым на свете!\n${name}, спасибо, что ты рядом ♡`
      : `${name}, спасибо, что ты рядом!\nПусть каждый день будет чуть-чуть праздником ♡`);
  finaleEl.classList.remove('hidden'); audio.fanfare();
  syncHUD();
  confetti.burst(new THREE.Vector3(0, 3, 0), { n: 200, up: 6.5, spread: 4 });
  emojis.pop('heart', new THREE.Vector3(0, 2.6, 0), 8);
}
function onFinaleClose() {
  finaleEl.classList.add('hidden'); audio.sparkle();
  document.querySelector('[data-action="gift"]').classList.remove('pulse');
  if (!G.isBirthday) W.cake.visible = false;
  hideBubble();
  G.partyManual = false; G.showAllFriends = false;
  G.phase = 'free'; G.busy = false; G.actionLock = 0;
  syncWorld();
  toast(G.isBirthday ? 'Какой чудесный день рождения! Играем дальше? 🐹' : 'Теперь просто играй и балуй хомячка! 🐹', 2800);
  // return the hamster home from the party table
  if (!G.night) { hammy.root.position.copy(HOME); hammy.root.rotation.y = .4; }
  enterFree();
  // if a real-birthday or story scene is still pending today, run it now
  runPendingSlotsOnStart();
}

// =================== ENDING CUTSCENE ===================
// A save that reached day 10+ but never got the meadow finale (e.g. slept through the
// day-10 evening) still deserves the ending: the menu/HUD offer a one-click finale and
// the catch-up below runs it automatically on the next morning / reload.
function finaleMissed(s) {
  return !!s && !s.flags.finalParty && !s.flags.endingSeen && (s.clock.day || 1) >= 10;
}
async function startFinale() {
  const s = G.state;
  if (!s || G.vnOpen || G.storyBusy || G.endingActive || G.phase === 'celebrate' || sleeping) return false;
  if (s.flags.endingSeen) return false;
  if (s.flags.finalParty) { runEndingCutscene(); return true; }
  if (G.freeEdit?.active) exitBuildMode();
  closeAllModals(); hideBubble(); hideForageTip();
  G.phase = 'free'; G.busy = true; G.storyBusy = true; G.actionLock = performance.now() + 9e5;
  // show the chapter-10 evening scene once if it was missed
  const evScene = sceneFor(10, 'evening');
  if (evScene && !s.story.played['10:evening']) {
    s.story.played['10:evening'] = true;
    s.counters.chapters = (s.counters.chapters || 0) + 1;
    syncFriendDays(); syncWorld();
    try { await openVNScene(evScene); } catch (e) {}
    if (!G.state || G.state !== s) return false;
  }
  if (s.flags.endingSeen) return false;
  G.phase = 'free'; G.storyBusy = false; G.busy = false; G.actionLock = 0;
  s.flags.finalPartyShown = true; s.flags.finalParty = true;
  syncHUD(); saveNow();
  await wait(400);
  if (!s.flags.finalParty) return true;
  await celebrate(false);
  return true;
}
// All six friends gather in front of the camera, wave, say goodbye in a VN scene and the
// farewell card leads straight into free mode (time/weather/season + island builder).
function setupEndingFormation() {
  const F = endingFormation();
  for (const fr of F.friends) {
    const f = W.friends?.[fr.who]; if (!f) continue;
    const u = f.userData, ai = u.ai; if (!ai) continue;
    ai.x = fr.x; ai.z = fr.z; ai.tx = fr.x; ai.tz = fr.z;
    ai.heading = fr.rot; ai.targetHeading = fr.rot;
    ai.mode = 'wave'; ai.actionT = ai.actionDur = 1.8; ai.timer = 99;
    ai.nightMode = false; ai.travelKind = null; u.endingHeading = fr.rot;
    f.visible = true;
    f.position.set(fr.x, groundHeightAt(fr.x, fr.z), fr.z);
    f.rotation.y = fr.rot; f.rotation.z = 0; f.scale.set(1, 1, 1);
  }
  return F;
}
async function runEndingCutscene() {
  const s = G.state;
  if (!s || G.endingActive || G.vnOpen) return;
  if (!(s.flags.finalParty && !s.flags.endingSeen)) return;
  closeAllModals(); hideBubble(); hideForageTip();
  G.phase = 'free';
  G.endingActive = true; G.endingCardOpen = false; G.endingStartT = performance.now();
  G.storyBusy = true; G.busy = true; G.actionLock = performance.now() + 9e6;
  G.partyManual = false; G.showAllFriends = true;
  for (const id of FRIEND_IDS) s.story.met[id] = true;
  $('#ending')?.classList.add('hidden');
  W.balloonCluster.visible = false;
  for (const b of W.balloons) b.scale.setScalar(.0001);
  W._party = false; W._ending = true;
  const F = setupEndingFormation();
  // hammy hops onto the little stage in front of the friends
  hammy.root.visible = true; hammyBlob.visible = true; hammyInside = false;
  hammy.root.position.set(F.hammy.x, groundHeightAt(F.hammy.x, F.hammy.z), F.hammy.z);
  hammy.root.rotation.y = F.hammy.rot;
  hammy.setSad(false); hammy.setAction('wave', 0);
  syncWorld(); syncHUD();
  audio.sparkle();
  await wait(900);
  if (!G.endingActive) return;
  // friends wave behind the visual-novel farewell lines (no blur, dialogue at the bottom
  // so the whole gathered company stays visible during the goodbye)
  const vnEl = document.querySelector('#vn');
  vnEl?.classList.add('ending-vn');
  try { await openVNScene(endingScene(s.name)); } catch (e) {} finally { vnEl?.classList.remove('ending-vn'); }
  if (!G.endingActive) return;
  hammy.setAction('wave', 0);
  // remember the ending + unlock free mode right away (so a reload can't trigger it twice)
  s.flags.endingSeen = true; s.flags.freeModeUnlocked = true;
  if (!s.free.seeded) { s.free.hour = 19 * 60 + 30; seedFreeObjects(s.free); }
  syncFreeProps();
  journalAdd(s, { ico: '🌅', text: 'Наша история подошла к концу — друзья собрались, помахали и открыли свободный режим!', day: G.todayKey });
  checkAch(); saveNow();
  G.storyBusy = false; G.endingCardOpen = true;
  const titleEl = $('#ending-title'), textEl = $('#ending-text'), btnEl = $('#ending-btn');
  if (titleEl) titleEl.textContent = ENDING_CARD_TITLE;
  if (textEl) textEl.textContent = ENDING_CARD_TEXT.replace('{name}', s.name);
  if (btnEl) btnEl.textContent = ENDING_BUTTON;
  $('#ending')?.classList.remove('hidden');
  audio.fanfare();
  confetti.burst(new THREE.Vector3(F.hammy.x, 3.2, 1.4), { n: 170, up: 6, spread: 4 });
  emojis.pop('heart', new THREE.Vector3(F.hammy.x, 2.8, 0.4), 10);
  emojis.pop('star', new THREE.Vector3(F.hammy.x, 3.0, 0.2), 8);
  syncHUD();
}
function finishEnding() {
  const s = G.state; if (!s || !G.endingActive) return;
  $('#ending')?.classList.add('hidden');
  G.endingActive = false; G.endingCardOpen = false; G.endingStartT = 0;
  G.storyBusy = false; G.busy = false; G.actionLock = 0;
  W._ending = false; G.showAllFriends = false;
  for (const f of Object.values(W.friends || {})) {
    const u = f.userData; if (!u) continue;
    u.endingHeading = null;
    if (u.ai) {
      u.ai.mode = 'idle'; u.ai.timer = .5 + Math.random() * 1.2;
      u.ai.targetHeading = u.ai.homeHeading; u.ai.nightMode = false; u.ai.travelKind = null; u.ai._emoteT = null;
    }
  }
  hammy.setAction('idle', 0);
  document.querySelector('[data-action="gift"]')?.classList.remove('pulse');
  s.free.enabled = true;
  if (!s.free.seeded) { s.free.hour = 19 * 60 + 30; seedFreeObjects(s.free); }
  resetView(false);
  applyFreeModeChange({ panel: false });
  syncWorld(); updateDayNight(0); syncHUD(); saveNow();
  toast('✨ Свободный режим открыт! Меняй время суток, погоду и сезон, украшай остров 🛠️', 3600);
  openFreePanel();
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
  audio.init(); audio.resume(); audio.startMusic();
  audio.setMuted(!!G.state.settings.muted);
  updateSoundIcon();
  trace('audio ok');
  refreshCalendar();
  syncWeather(); trace('syncWeather'); syncWorld(); trace('syncWorld');
  G.state.flags.metIntro = true;
  checkAch(); trace('checkAch');
  await wait(180);
  trace('ctx built');
  const lines = introCutsceneLines(buildCtx(), Math.random);
  await playIntroCutscene(lines);
  trace('intro cutscene done');
  CAM.zoomTarget = 1;
  syncHUD();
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
  G.actionLock = 0;
  enterFree();
  const s = G.state;
  if (realBdayPending()) {
    // real-life birthday: friends' greeting scene first, then the party with the cake
    await wait(300); await realBdayFlow();
  } else if (G.isBirthday && s.celebratedOn !== G.todayKey) {
    await wait(300); celebrate(false);
  } else {
    if (G.visitInfo && G.visitInfo.streakIncreased && s.streak > 1) toast(`🔥 Серия дней: ${s.streak}!`, 2200);
    else if (!G.firstMeeting) toast(`С возвращением, ${dear(s.name)}! 🐹💗`, 2400);
    runPendingSlotsOnStart();
  }
}

// =================== NEW GAME DAY / SLEEP ===================
function closeAllModals() {
  for (const el of $$('.modal')) el.classList.add('hidden');
  G.modal = null; G.wizardPlot = -1;
}
// advances the save to the next in-game day (the clock has already been moved by sleepClock)
function handleNewDay() {
  const s = G.state; if (!s) return null;
  refreshCalendar();
  const info = processVisit(s, G.date, G.weather);
  G.visitInfo = info;
  G.hasLetter = s.mailDay !== G.todayKey;
  if (info.rainWatered > 0) journalAdd(s, { ico: '🌧️', text: `Дождик полил ${info.rainWatered} ${plural(info.rainWatered, ['грядку', 'грядки', 'грядок'])} за нас!`, day: G.todayKey });
  // the story chapter task replaces the random daily quest on story days
  ensureStoryQuest();
  syncFriendDays();
  syncWeather(); syncWorld();
  if (info.newDay && s.streak > 1) journalAdd(s, { ico: '🔥', text: `Новый день вместе! Серия: ${s.streak} ${plural(s.streak, ['день', 'дня', 'дней'])} подряд`, day: G.todayKey });
  checkAch(); syncHUD(); saveNow();
  return info;
}
let sleeping = false;
// what would be lost by sleeping right now (unplayed scenes of today + optional chapter bonus task)
function sleepRisk(s) {
  if (!s || s.flags?.endingSeen) return null;
  const day = s.clock.day || 1;
  const missed = [];
  if (isStoryDay(day)) {
    for (const slot of ['morning', 'noon', 'evening']) {
      const sc = sceneFor(day, slot); if (!sc) continue;
      if (!s.story?.played?.[sceneKey(day, slot)]) missed.push({ slot, title: sc.title || '' });
    }
  }
  const q = s.quest;
  const taskPending = !!(q && !q.done && q.story);
  if (!missed.length && !taskPending) return null;
  return { day, missed, taskPending, questText: taskPending ? q.text : '' };
}
function openSleepConfirm(risk) {
  const txt = $('#sleep-confirm-text');
  if (txt) {
    const slotsRu = { morning: 'утренняя сцена', noon: 'дневная сцена', evening: 'вечерняя сцена' };
    const lines = [];
    if (risk.missed.length) lines.push(`Сегодня ещё не сыграны: ${risk.missed.map(m => slotsRu[m.slot] || m.slot).join(', ')}. После сна они останутся позади.`);
    if (risk.taskPending) lines.push(`Бонусное задание дня «${risk.questText}» тоже сгорит — но это необязательно.`);
    lines.push('Точно уснуть до утра?');
    txt.innerHTML = lines.map(esc).join('<br>');
  }
  openModal('#sleep-confirm');
}
function requestSleep() {
  const s = G.state; if (!s || sleeping || G.endingActive) return;
  if (G.phase !== 'free' || G.busy || G.vnOpen || G.storyBusy) return;
  doSleep(false);
}
async function doSleep(forced = false, skipConfirm = false) {
  const s = G.state;
  if (!s || sleeping || G.endingActive) return;
  if (forced) { if (G.phase !== 'free' || G.vnOpen || G.storyBusy) return; }
  else if (G.phase !== 'free' || G.vnOpen || G.storyBusy) return;
  if (!forced && !skipConfirm) {
    const risk = sleepRisk(s);
    if (risk) { openSleepConfirm(risk); return; }
  }
  if (G.freeEdit?.active) exitBuildMode();
  sleeping = true;
  closeAllModals(); hideBubble();
  G.storyBusy = true; G.busy = true; G.actionLock = performance.now() + 6e5;
  // the hamster heads into the cottage to sleep inside
  if (!s.flags.sawNight) { s.flags.sawNight = true; checkAch(); }
  toast(forced ? '💤 Хэмми идёт спать в домик…' : '💤 Спокойной ночи…', 1800);
  audio.pop();
  if (!hammyInside) await sleepInsideHouse(false);
  await wait(forced ? 450 : 650);
  sleepClock(s.clock);
  s.counters.sleeps = (s.counters.sleeps || 0) + 1;
  G.dayT = s.clock.mins / 60;
  // leaving night state silently (updateDayNight will not re-enter morning twice)
  G.night = false; nightLightsOn = false; document.body.classList.remove('night');
  handleNewDay();
  // morning: the hamster comes out of the cottage
  G.storyBusy = false; G.busy = false; G.actionLock = 0;
  updateDayNight(0);
  audio.bell();
  toast(`☀️ Доброе утро! Хэмми снова рядом 🐹`, 2600);
  say(wakeLine(Math.random), 2400);
  await leaveHouse(false);
  if (G.visitInfo && G.visitInfo.rainWatered > 0) setTimeout(() => say(rainWaterLine(G.visitInfo.rainWatered), 3000), 2600);
  syncHUD(); syncWorld();
  sleeping = false;
  if (realBdayPending()) { await realBdayFlow(); return; }
  if (G.isBirthday && s.celebratedOn !== G.todayKey) { await wait(300); celebrate(false); return; }
  if (finaleMissed(s) && s.clock.day > 10) { await wait(350); startFinale(); return; }
  if (freeOn() && s.story.done) { runPendingSlotsOnStart(); return; }
  await runStorySlot('morning');
}

// =================== RAYCAST / CANVAS POINTER ===================
const ray = new THREE.Raycaster(), m2 = new THREE.Vector2();
function rayHits(obj, e) {
  m2.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(m2, camera);
  return ray.intersectObject(obj, true).length > 0;
}
// ---------- diorama input: tap to interact, drag to orbit, wheel / pinch to zoom ----------
const ptrs = new Map();
let dragState = null, pinchState = null;
let forageHoverNode = null;
function hideForageTip() {
  if (forageHoverNode) { forageHoverNode.userData.hover = false; forageHoverNode = null; }
  const tip = $('#forage-tip'); if (tip && !tip.classList.contains('hidden')) tip.classList.add('hidden');
}
function showForageTip(node, x, y) {
  if (forageHoverNode && forageHoverNode !== node) forageHoverNode.userData.hover = false;
  forageHoverNode = node; node.userData.hover = true;
  const tip = $('#forage-tip'); if (!tip) return;
  const it = ITEMS[node.userData.item];
  tip.innerHTML = `${it?.ico || '🌿'} <b>${esc(it?.name || 'Дар полянки')}</b> · нажми, чтобы собрать`;
  tip.classList.remove('hidden');
  const half = (tip.offsetWidth || 190) / 2;
  tip.style.left = Math.max(half + 8, Math.min(innerWidth - half - 8, x)) + 'px';
  tip.style.top = Math.max(44, y) + 'px';
}
let camHintShown = false, camHintTimer = null;
function hideCamHint() {
  const h = $('#cam-hint'); if (h && !h.classList.contains('hidden')) h.classList.add('hidden');
}
function showCamHint() {
  if (camHintShown) return;
  const h = $('#cam-hint'); if (!h) return;
  camHintShown = true;
  const t = h.querySelector('b');
  if (t) t.textContent = isMobile() ? 'Проведи по полянке — повернуть' : 'Тяни по полянке — повернуть · колесо — ближе';
  h.classList.remove('hidden');
  requestAnimationFrame(() => h.classList.add('show'));
  clearTimeout(camHintTimer);
  camHintTimer = setTimeout(hideCamHint, 8500);
}
function handleCanvasTap(e) {
  if (G.phase !== 'free' || anyOverlayOpen() || G.busy || G.endingActive) return;
  hideForageTip();
  if (isBuildMode()) { handleBuildTap(e); return; }
  if (rayHits(hammy.root, e)) { reactClick(); return; }
  if (W.friends) for (const f of Object.values(W.friends)) if (f.visible && rayHits(f, e)) { openFriend(f.userData.name); return; }
  if (W.forageNodes) for (const n of W.forageNodes) if (n.visible && rayHits(n, e)) { collectForage(n.userData.forageId); return; }
  if (W.mailbox && rayHits(W.mailbox, e)) { openLetter(); return; }
  if (W.garden && rayHits(W.garden, e)) { openGarden(); return; }
}
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (G.phase !== 'free' || G.endingActive) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  if (ptrs.size === 1) {
    dragState = { id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, tm: performance.now(), t: performance.now(), moved: false };
    pinchState = null;
    CAM.yawVel = 0; CAM.pitchVel = 0; CAM.resetting = false;
    if (isBuildMode()) tryStartBuildDrag(e);
  } else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    pinchState = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom: CAM.userZoom };
    if (dragState) dragState.moved = true;
    CAM.dragging = true; CAM.yawVel = 0; CAM.pitchVel = 0;
    hideCamHint();
  }
});
canvas.addEventListener('pointermove', e => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinchState && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    CAM.userZoom = clampZoom(pinchState.zoom * Math.hypot(a.x - b.x, a.y - b.y) / pinchState.d);
    CAM.resetting = false;
    return;
  }
  // island builder: dragging a prop moves it across the meadow instead of rotating the camera
  if (dragState && dragState.buildDrag && e.pointerId === dragState.id) {
    updateBuildDrag(e);
    return;
  }
  if (dragState && e.pointerId === dragState.id) {
    const now = performance.now();
    const dx = e.clientX - dragState.lx, dy = e.clientY - dragState.ly;
    dragState.lx = e.clientX; dragState.ly = e.clientY;
    if (!dragState.moved && Math.hypot(e.clientX - dragState.sx, e.clientY - dragState.sy) > 6) {
      dragState.moved = true; CAM.dragging = true; hideCamHint(); hideForageTip();
      canvas.style.cursor = 'grabbing';
    }
    if (dragState.moved) {
      const dtm = Math.max(8, now - dragState.tm) / 1000;
      const next = dragView(CAM, dx, dy);
      CAM.yaw = next.yaw; CAM.pitch = next.pitch;
      // flick velocity for a little after-drag glide
      CAM.yawVel = clamp(CAM.yawVel * .55 + (-dx * .0062 / dtm) * .45, -4.5, 4.5);
      CAM.pitchVel = clamp(CAM.pitchVel * .55 + (dy * .0042 / dtm) * .45, -2.5, 2.5);
      dragState.tm = now;
      CAM.resetting = false;
      return;
    }
  }
  if (e.pointerType === 'touch') return;
  // build mode hover: placement ghost / highlight + cursor hints
  if (isBuildMode() && !anyOverlayOpen() && !G.busy) {
    const fe = G.freeEdit;
    if (fe.tool === 'add') {
      updateGhostAt(e);
      if (canvas.style.cursor !== 'crosshair') canvas.style.cursor = 'crosshair';
    } else {
      const hit = pickFreePropAt(e);
      const want = hit ? 'pointer' : 'grab';
      if (canvas.style.cursor !== want) canvas.style.cursor = want;
      if (fe.tool === 'move' && hit && !fe.drag) {
        const prop = FREE_PROPS[hit.propType];
        const hint = $('#build-hint');
        if (hint && prop) hint.textContent = `${prop.ico} ${prop.name} — тяни, чтобы передвинуть`;
      }
    }
    return;
  }
  // hover: hamster follows the pointer + pointer cursor over clickable things
  if (G.phase === 'free' && !anyOverlayOpen() && !G.busy && !G.endingActive) {
    if (!G.night && rayHits(hammy.root, e)) {
      const s = hamsterScreen(); hammy.lookAt((e.clientX - s.x) / 160, (s.y - e.clientY) / 160);
    }
    const friendsHit = W.friends && Object.values(W.friends).some(f => f.visible && rayHits(f, e));
    const forageNode = !G.night && W.forageNodes && W.forageNodes.find(n => n.visible && rayHits(n, e));
    if (forageNode) showForageTip(forageNode, e.clientX, e.clientY);
    else hideForageTip();
    const hit = rayHits(hammy.root, e) || !!forageNode || (W.mailbox && rayHits(W.mailbox, e)) || (W.garden && rayHits(W.garden, e)) || friendsHit;
    const want = hit ? 'pointer' : 'grab';
    if (canvas.style.cursor !== want) canvas.style.cursor = want;
  } else {
    hideForageTip();
    if (canvas.style.cursor && canvas.style.cursor !== 'grabbing') canvas.style.cursor = '';
  }
});
canvas.addEventListener('pointerleave', () => {
  hideForageTip();
  if (G.freeEdit?.active && freeGhost) { freeGhost.visible = false; G.freeEdit.ghostPos = null; updateFreeRing(); }
});
function endPointer(e, cancelled) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
  if (ptrs.size < 2) pinchState = null;
  if (dragState && e.pointerId === dragState.id) {
    const ds = dragState; dragState = null; CAM.dragging = false;
    if (ds.buildDrag) finishBuildDrag(cancelled);
    else if (!cancelled && !ds.moved && performance.now() - ds.t < 650) handleCanvasTap(e);
    else if (performance.now() - ds.tm > 90) { CAM.yawVel = 0; CAM.pitchVel = 0; }
  }
  if (ptrs.size === 1) {
    // keep rotating with the remaining finger after a pinch
    const [[id, p]] = [...ptrs.entries()];
    dragState = { id, sx: p.x, sy: p.y, lx: p.x, ly: p.y, tm: performance.now(), t: performance.now(), moved: true };
  }
  if (canvas.style.cursor === 'grabbing') canvas.style.cursor = ptrs.size ? 'grabbing' : '';
}
canvas.addEventListener('pointerup', e => endPointer(e, false));
canvas.addEventListener('pointercancel', e => endPointer(e, true));
// never leave a stale finger/pointer captured when the tab loses focus
addEventListener('blur', () => {
  ptrs.clear(); pinchState = null; dragState = null; CAM.dragging = false;
  if (G.freeEdit?.drag) finishBuildDrag(true);
  if (canvas.style.cursor === 'grabbing') canvas.style.cursor = '';
});
canvas.addEventListener('wheel', e => {
  if (G.phase !== 'free' || anyOverlayOpen() || G.endingActive) return;
  e.preventDefault();
  const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  CAM.userZoom = zoomFromWheel(CAM.userZoom, dy);
  CAM.resetting = false; hideCamHint();
}, { passive: false });

addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') { CAM.mouseX = 0; CAM.mouseY = 0; return; }
  CAM.mouseX = (e.clientX / innerWidth - .5) * 2; CAM.mouseY = (e.clientY / innerHeight - .5) * 2;
});

// =================== UI EVENT BINDINGS ===================
function initEvents() {
  // selecting/dragging game UI text is always accidental here; only real inputs keep native selection
  addEventListener('selectstart', e => {
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
  });
  addEventListener('dragstart', e => {
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
  });
  if (introSkipBtn) introSkipBtn.addEventListener('click', e => { e.stopPropagation(); skipIntroCutscene(); });
  // start screen
  $('#name-form').addEventListener('submit', e => {
    e.preventDefault();
    if (G.phase !== 'boot') return;
    const name = capName($('#name-input').value);
    if (!name) { $('#name-input').focus(); return; }
    const bday = clampBirthday({ month: Number($('#bday-month').value), day: Number($('#bday-day').value) });
    const now = effectiveNow();
    if (!G.state) {
      G.state = createState({ name, birthday: bday, now, baseDate: toDayKey(now) });
      G.awayHours = 0; G.lastLevelIdx = 0;
      applyClockOverrides();
      refreshCalendar();
      G.visitInfo = processVisit(G.state, G.date, G.weather);
      G.hasLetter = G.state.mailDay !== G.todayKey;
      ensureStoryQuest();
      syncFriendDays();
    } else {
      G.state.name = name; G.state.birthday = bday;
      applyClockOverrides();
      refreshCalendar();
      ensureStoryQuest();
      syncFriendDays();
    }
    applyGraphics();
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

  // top-right buttons (sleep + menu; sound lives in Settings, achievements in Menu)
  $('#menu-btn').addEventListener('click', openMenu);
  $('#ach-close').addEventListener('click', () => { closeModal('#achieve'); achPending = 0; $('#ach-badge').classList.add('hidden'); });
  $('#sleep-btn').addEventListener('click', () => requestSleep());
  const sleepGo = $('#sleep-confirm-go');
  if (sleepGo) sleepGo.addEventListener('click', () => { closeModal('#sleep-confirm'); doSleep(false, true); });
  const sleepCancel = $('#sleep-cancel');
  if (sleepCancel) sleepCancel.addEventListener('click', () => closeModal('#sleep-confirm'));
  const camResetBtn = $('#cam-reset');
  if (camResetBtn) camResetBtn.addEventListener('click', () => {
    if (G.phase !== 'free' || anyOverlayOpen()) return;
    resetView(false); hideCamHint();
  });
  // Escape closes the topmost panel or leaves the island builder; R rotates the placement ghost
  addEventListener('keydown', e => {
    if (G.introCine) {
      if (e.key === 'Escape') { skipIntroCutscene(); e.preventDefault(); }
      return;
    }
    if (e.key === 'Tab' && !G.vnOpen) {
      const open = document.querySelector('.modal:not(.hidden)');
      if (open && trapFocus(e, open)) return;
    }
    if (e.key === 'Escape' && !G.vnOpen) {
      if (G.endingActive) return;
      const open = document.querySelector('.modal:not(.hidden), #photo-card:not(.hidden)');
      if (open) {
        if (open.id === 'letter-modal' || open.id === 'photo-card') return;
        closeModal('#' + open.id);
        if (open.id === 'achieve') { achPending = 0; $('#ach-badge').classList.add('hidden'); }
        if (open.id === 'seed-picker') G.wizardPlot = -1;
        return;
      }
      if (isBuildMode()) exitBuildMode();
      return;
    }
    if ((e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') && !anyOverlayOpen() && isBuildMode()
      && (G.freeEdit.tool === 'add' || (G.freeEdit.tool === 'move' && G.freeEdit.selectedId))) {
      rotateBuild();
      e.preventDefault();
    }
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
    else if (m === 'kitchen') openKitchen();
    else if (m === 'gather') openGather();
    else if (m === 'fish') openFish();
    else if (m === 'house') openHouse();
    else if (m === 'decor') openDecor();
    else if (m === 'album') openAlbum();
    else if (m === 'collection') openCollection();
    else if (m === 'achieve') openAchieve();
    else if (m === 'free') openFreePanel();
    else if (m === 'sleep') { closeModal('#menu'); requestSleep(); }
  }));

  // ----- free mode panel: sandbox time / weather / season -----
  const freeToggle = $('#free-sandbox-toggle');
  if (freeToggle) freeToggle.addEventListener('click', () => {
    const s = G.state; if (!s || !s.flags?.freeModeUnlocked) return;
    setFreeEnabled(!s.free.enabled);
    audio.pop();
  });
  const freeTimeBox = $('#free-time-presets');
  if (freeTimeBox) freeTimeBox.addEventListener('click', e => {
    const b = e.target.closest('[data-free-time]'); if (!b || b.disabled) return;
    setFreeHour(Number(b.dataset.freeTime)); audio.pop();
  });
  const freeRange = $('#free-hour-range');
  if (freeRange) freeRange.addEventListener('input', () => {
    setFreeHour(Number(freeRange.value));
  });
  const freeWeatherBox = $('#free-weather-list');
  if (freeWeatherBox) freeWeatherBox.addEventListener('click', e => {
    const b = e.target.closest('[data-free-weather]'); if (!b || b.disabled) return;
    setFreeWeather(b.dataset.freeWeather || null); audio.pop();
  });
  const freeSeasonBox = $('#free-season-list');
  if (freeSeasonBox) freeSeasonBox.addEventListener('click', e => {
    const b = e.target.closest('[data-free-season]'); if (!b || b.disabled) return;
    setFreeSeason(b.dataset.freeSeason || null); audio.pop();
  });
  const freeEditBtn = $('#free-edit-btn');
  if (freeEditBtn) freeEditBtn.addEventListener('click', () => { enterBuildMode('move'); });

  // island builder bar
  const buildBar = $('#build-bar');
  if (buildBar) buildBar.addEventListener('click', e => {
    const b = e.target.closest('[data-tool]'); if (!b) return;
    if (b.dataset.tool === 'exit') exitBuildMode();
    else setBuildTool(b.dataset.tool);
    audio.pop();
  });
  const buildCatalog = $('#build-catalog');
  if (buildCatalog) buildCatalog.addEventListener('click', e => {
    const b = e.target.closest('[data-prop]'); if (!b) return;
    const fe = G.freeEdit; if (!fe) return;
    fe.addType = b.dataset.prop;
    setFreeGhost(fe.addType);
    if (freeGhost) { freeGhost.visible = false; freeGhost.rotation.y = fe.addRot || 0; }
    $$('#build-catalog [data-prop]').forEach(x => x.classList.toggle('on', x.dataset.prop === fe.addType));
    const hint = $('#build-hint'); if (hint) hint.textContent = buildHintFor();
    audio.pop();
  });
  const buildUndo = $('#build-undo');
  if (buildUndo) buildUndo.addEventListener('click', undoFreeEdit);
  const buildRotate = $('#build-rotate');
  if (buildRotate) buildRotate.addEventListener('click', rotateBuild);
  // fishing mini-game
  const fishBtn = $('#fish-btn'); if (fishBtn) fishBtn.addEventListener('click', fishStrike);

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

  // friend card
  $('#friend-talk').addEventListener('click', talkToFriend);
  $('#friend-hug').addEventListener('click', doFriendHug);

  // star mini-game
  $('#sg-start').addEventListener('click', startStarGame);
  $('#sg-close').addEventListener('click', closeStarGame);

  // photo
  $('#photo-close').addEventListener('click', () => { $('#photo-card').classList.add('hidden'); G.actionLock = 0; audio.pop(); });

  // finale / ending cutscene
  $('#finale-btn').addEventListener('click', onFinaleClose);
  const endingBtn = $('#ending-btn');
  if (endingBtn) endingBtn.addEventListener('click', finishEnding);

  // story progress: menu banner action button + clickable HUD story chip
  const storyBanner = $('#story-banner');
  if (storyBanner) storyBanner.addEventListener('click', e => {
    const b = e.target.closest('[data-story-action]'); if (!b) return;
    const act = b.dataset.storyAction;
    if (G.busy || G.vnOpen || G.storyBusy || G.endingActive) return;
    audio.pop();
    if (act === 'free') openFreePanel();
    else if (act === 'ending') { closeModal('#menu'); runEndingCutscene(); }
    else if (act === 'finale') { closeModal('#menu'); startFinale(); }
  });
  const hudStory = $('#hud-story');
  if (hudStory) hudStory.addEventListener('click', () => {
    const s = G.state; if (!s || G.phase !== 'free' || G.busy || G.vnOpen || G.storyBusy || G.endingActive) return;
    const ov = storyOverview(s);
    audio.pop();
    if (ov.stage === 'ending-ready') { runEndingCutscene(); return; }
    if (ov.stage === 'finale-pending') {
      if ((s.clock.day || 1) > 10 || s.story.played?.['10:evening']) { startFinale(); return; }
      openMenu(); return;
    }
    if (ov.stage === 'free') { openFreePanel(); return; }
    openMenu();
  });

  // settings
  $('#set-month').addEventListener('change', () => fillDaySelect($('#set-day'), $('#set-month').value, $('#set-day').value));
  $('#set-save').addEventListener('click', saveSettings);
  $('#set-sound').addEventListener('click', e => {
    const b = e.target.closest('[data-snd]'); if (!b) return;
    setSoundMuted(b.dataset.snd === 'off');
    audio.pop();
  });
  $$('#set-quality [data-q]').forEach(b => b.addEventListener('click', () => {
    G.setQ = b.dataset.q;
    $$('#set-quality [data-q]').forEach(x => x.classList.toggle('on', x.dataset.q === G.setQ));
    audio.pop();
  }));
  $('#set-hud').addEventListener('click', e => {
    const b = e.target.closest('[data-hud]'); if (!b) return;
    setHudMode(b.dataset.hud);
  });
  const hudModeBtn = $('#hud-mode-btn');
  if (hudModeBtn) hudModeBtn.addEventListener('click', () => {
    setHudMode(hudMode() === 'compact' ? 'detailed' : 'compact');
  });
  $('#set-reset').addEventListener('click', () => {
    if (!confirm('Точно сбросить весь прогресс? Хэмми немного расстроится…')) return;
    // stop every autosave path (tick, visibilitychange, pagehide, beforeunload) from writing the old state back
    resettingNow = true;
    G.state = null;
    clearState(STORAGE);
    try { sessionStorage.removeItem('__hammy'); } catch (e) {}
    location.reload();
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
  // deterministic freeze for visual regression: stop all simulation, render only when manually stepped
  if (G.frozen) {
    if (G._renderDirty) { G._renderDirty = false; if (!NO_RENDER) renderer.render(scene, camera); }
    return;
  }
  prof('hammy', () => hammy.update(dt, time));
  W.hammyPos = hammy.root.position;
  const worldTime = REDUCED_MOTION ? 0 : time;
  prof('world', () => updateWorld(W, worldTime, dt));
  // lilac contact shadow follows hammy over rug / lawn / grass
  {
    const hx = hammy.root.position.x, hz = hammy.root.position.z;
    const hop = Math.max(0, hammy.bodyPivot.position.y) * .8;
    hammyBlob.position.set(hx, groundHeightAt(hx, hz) + .012, hz);
    const sc = 1 + hop * .5;
    hammyBlob.scale.set(sc, sc, 1);
    hammyBlob.material.opacity = .38 / (1 + hop * 3.2);
  }
  prof('weather', () => weatherFX.update(dt, REDUCED_MOTION ? 0 : time));
  particles.material.uniforms.uTime.value = REDUCED_MOTION ? 0 : time;
  prof('fx', () => { confetti.update(dt); emojis.update(dt); });
  prof('camera', () => updateCamera(dt));
  syncCamResetVis();
  if (G.phase !== 'boot') {
    if (G.endingActive && !hammyInside && hammy.action !== 'wave') hammy.setAction('wave', 0);
    updateDayNight(dt);
    updateGameClock(dt);
    updateWander(dt);
    liveStats(dt);
    updateIdle(dt);
  }
  updateStarGame(dt);
  updateFishGame(dt);
  // adaptive quality: 'auto' steps down to the light preset if the frame rate stays low
  if (running && G.state && !document.hidden) {
    const qw = G.qWin; qw.frames++; qw.total += dt;
    if (qw.total >= 2.5) {
      if ((G.state.settings.quality || 'auto') === 'auto' && !G.qAutoLow && G.effectiveQuality === 'high') {
        if (shouldDowngrade({ frames: qw.frames, totalDt: qw.total, minFps: 24, windowFrames: 40, windowSec: 2.5 })) {
          G.qAutoLow = true;
          applyGraphics();
          if (G.phase === 'free') toast('🍃 Включили лёгкую графику для плавности', 2600);
        }
      }
      G.qWin = { frames: 0, total: 0 };
    }
  }
  // one-time camera hint once the player can actually play freely
  if (G.phase === 'free' && !G.vnOpen && !G.storyBusy && !G.busy && G.state && !camHintShown) showCamHint();
  // periodic UI refresh
  G.hudTimer -= dt;
  if (G.hudTimer <= 0 && G.state) { G.hudTimer = .5; syncHUD(); }
  // autosave
  G.autosave -= dt;
  if (G.autosave <= 0) { G.autosave = CONFIG.autosaveMs / 1000; if (G.state && G.phase !== 'boot') saveNow(); }
  // speech bubble follows the hamster (cutscene captions stay centered above the letterbox)
  if (!bubbleEl.classList.contains('hidden') && !bubbleEl.classList.contains('cine')) {
    const s = hamsterScreen();
    bubbleEl.style.left = s.x + 'px'; bubbleEl.style.top = (s.y - 12) + 'px';
  }
  if (!NO_RENDER) renderer.render(scene, camera);
}

// =================== BOOT ===================
async function boot() {
  trace('boot start');
  G.loadStages = [];
  const stage = (name) => { G.loadStages.push(name); trace('stage', name); };
  stage('boot');
  resetDialogueMemory();
  const realNow = new Date();
  const loaded = loadState(STORAGE, realNow);
  if (loaded) {
    G.state = loaded;
    applyGraphics();
    G.awayHours = 0; // no real-time offline decay: the game clock is independent from the wall clock
    if (loaded.flags.migratedV3) loaded.baseDate = toDayKey(effectiveNow());
    applyClockOverrides();
    refreshCalendar();
    G.visitInfo = processVisit(loaded, G.date, G.weather);
    G.hasLetter = loaded.mailDay !== G.todayKey;
    if (G.visitInfo.rainWatered > 0) {
      journalAdd(loaded, { ico: '🌧️', text: `Дождик полил ${G.visitInfo.rainWatered} ${plural(G.visitInfo.rainWatered, ['грядку', 'грядки', 'грядок'])} за нас!`, day: G.todayKey });
    }
    ensureStoryQuest();
    syncFriendDays();
    G.lastLevelIdx = levelFor(loaded.stats.love).idx;
  } else {
    refreshCalendar();
  }
  G.autosave = CONFIG.autosaveMs / 1000;
  syncWeather(); syncWorld(); stage('world');
  trace('pre-initStartScreen');
  initStartScreen();
  trace('pre-initEvents'); initEvents(); trace('post-initEvents'); stage('events');
  running = true; tick();
  trace('pre-loader-loop');
  for (let i = 0; i <= 100; i += 5) {
    const f = $('.loader-fill'); if (f) f.style.width = i + '%';
    const note = $('.loader-note');
    if (i === 40 && note) note.textContent = 'Собираем цветы, листья и снежинки…';
    // progressive loading: seasonal dressing, rainbow, ripples & camp steam are built mid-loader
    if (i >= 40 && !W._extrasBuilt) {
      buildWorldExtras(scene, W);
      if (W.drift) W.drift.reduced = REDUCED_MOTION;
      if (W.seasonDressing) W.seasonDressing.setSeason(G.season);
      syncWeather(); stage('extras');
      if (note) note.textContent = 'Зажигаем фонарики…';
    }
    if (i === 100) { if (note) note.textContent = 'Готово!'; stage('ready'); }
    await wait(14); trace('loader', i);
  }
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
  const debugAdvance = mins => {
    const s = G.state; if (!s) return null;
    const c = s.clock, prev = c.mins, prevDay = c.day;
    advanceGameMinutes(c, mins);
    G.dayT = c.mins / 60;
    processClockStep(prev, prevDay);
    updateDayNight(0); syncHUD();
    return { ...c };
  };
  window.__hammy = {
    G, W, hammy, audio, SG, camera, scene, renderer, vn, CAM,
    get state() { return G.state; },
    get clock() { return G.state ? G.state.clock : null; },
    get phase() { return G.phase; },
    get storyState() { return G.state ? G.state.story : null; },
    saveNow, syncHUD, syncWorld, syncWeather, refreshCalendar, buildCtx, handleNewDay, doSleep, requestSleep, sleepRisk, hudMode, setHudMode, applyHudMode,
    advanceGameMinutes: debugAdvance, updateGameClock, processClockStep, applyClockOverrides,
    openVNScene, runStorySlot, runPendingSlotsOnStart, realBdayFlow,
    async showScene(scene) { G.storyBusy = true; try { return await openVNScene(scene); } finally { G.storyBusy = false; } },
    async runSlot(slot, opts) { return runStorySlot(slot, opts); },
    openMenu, openAchieve, openGarden, openShop, openBag, openJournal, openSettings, saveSettings, setSoundMuted, syncCamResetVis,
    openKitchen, doCook, openGather, doGather, collectForage, openFish, startFishRound, fishStrike, stopFishing,
    openHouse, setHouse, buyHouse, openDecor, buyDecor, openAlbum, renderAlbum,
    openFriend, renderFriend, renderFriendCards, talkToFriend, doFriendHug, claimFriendReward, syncFriendDays,
    openCollection, renderCollection, hugFriendState, claimFriendRequest, friendReqProgress, ensureFriendDay,
    applyGraphics, QUALITY_HINTS, effectiveQualityFor,
    setQuality(q) { if (!G.state) return null; G.state.settings.quality = q; G.setQ = q; G.qAutoLow = false; applyGraphics(); syncHUD(); saveNow(); return G.effectiveQuality; },
    buildExtras() { const r = buildWorldExtras(scene, W); if (W.drift) W.drift.reduced = REDUCED_MOTION; if (W.seasonDressing) W.seasonDressing.setSeason(G.season); syncWeather(); return r; },
    celebrate, blowCandles, onFinaleClose, enterFree, openLetter, claimLetter,
    runEndingCutscene, finishEnding, endingFormation, seedFreeObjects, startFinale, finaleMissed, storyOverview,
    openFreePanel, renderFreePanel, setFreeEnabled, setFreeHour, setFreeWeather, setFreeSeason, applyFreeModeChange, freeOn, freeUnlocked,
    enterBuildMode, exitBuildMode, setBuildTool, undoFreeEdit, rotateBuild, syncFreeProps, pickFreePropAt, groundPointAt, commitFreePlace,
    canPlaceFreeObject, FREE_PROPS,
    feedItem, doPet, doPlay, doGift, doBrush, doPhoto, doHarvest, doWater, doWaterAll,
    chooseSeed, openSeedPicker, buyItem, sellItem, sellAll, openStarGame, startStarGame, endStarGame, closeStarGame,
    checkAch, settleQuest, questTick, startGame, skipIntroCutscene, enterNight, enterMorning, setDayTarget, updateDayNight,
    playIntro: () => playIntroCutscene(introCutsceneLines(buildCtx(), Math.random)),
    previewIntroHold,
    pickHamsterAt(x, y) { return rayHits(hammy.root, { clientX: x, clientY: y }); },
    resetView, showCamHint, hideCamHint, setView, snapCamera,
    wx: weatherFX, freeze(v = true) { G.frozen = !!v; G._renderDirty = true; },
    stepWorld(dt = .05, time = 0) { W.hammyPos = hammy.root.position; updateWorld(W, time, dt); G._renderDirty = true; },
    renderFrame() { const t = performance.now(); renderer.render(scene, camera); return performance.now() - t; },
  };
}

if (!glFailed) boot().catch(err => {
  console.error('boot failed', err);
  showFatalFallback('Не получилось загрузить полянку. Попробуй обновить страницу или открыть игру в другом браузере.');
});

