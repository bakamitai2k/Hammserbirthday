// ============ Free mode ("Свободный режим") — pure data + placement rules ============
// Unlocked after the ending cutscene. Lets the player pick time of day, weather and season,
// and decorate the island in a cozy "move / add / delete" build mode.
// No DOM / three imports here so everything can be unit-tested with plain data.

import {
  ISLAND_R, SOLIDS, ZONES, FORAGE_SPOTS, FRIEND_SPOTS, CAMPFIRE_SEATS, RUG, GROUND_Y,
  hitsSolid, groundHeightAt, inRug,
} from './layout.js';
import { clockPart } from './clock.js';

export const FREE_SAVE_DEFAULT = () => ({
  enabled: false,        // sandbox overrides (time / weather / season) are active
  seeded: false,         // starter props were added when free mode unlocked
  hour: 9 * 60,          // minutes of day used while enabled
  weather: null,         // null = natural weather, otherwise sunny | cloudy | rain | snow
  season: null,          // null = natural season, otherwise spring | summer | autumn | winter
  objects: [],           // placeable props: [{ id, type, x, z, rot }]
  nextId: 1,
});

export const FREE_TIME_PRESETS = [
  { id: 'dawn',    name: 'Рассвет', ico: '🌅', mins: 6 * 60 + 20 },
  { id: 'morning', name: 'Утро',    ico: '☀️', mins: 9 * 60 },
  { id: 'day',     name: 'День',    ico: '🌤️', mins: 14 * 60 },
  { id: 'sunset',  name: 'Закат',   ico: '🌇', mins: 19 * 60 + 30 },
  { id: 'night',   name: 'Ночь',    ico: '🌙', mins: 22 * 60 + 30 },
];

export const FREE_WEATHERS = [
  { id: 'sunny',  name: 'Ясно',     ico: '☀️' },
  { id: 'cloudy', name: 'Облачно',  ico: '☁️' },
  { id: 'rain',   name: 'Дождик',   ico: '🌧️' },
  { id: 'snow',   name: 'Снежок',   ico: '❄️' },
];

export const FREE_SEASONS = [
  { id: 'spring', name: 'Весна', ico: '🌸' },
  { id: 'summer', name: 'Лето',  ico: '☀️' },
  { id: 'autumn', name: 'Осень', ico: '🍂' },
  { id: 'winter', name: 'Зима',  ico: '❄️' },
];

// placeable island props: footprint radius (r) + emoji + description
export const FREE_PROPS = {
  lantern:    { id: 'lantern',    name: 'Фонарик',  ico: '🏮', r: 0.42, desc: 'Светится ночью и согревает вечером' },
  flowerbed:  { id: 'flowerbed',  name: 'Клумба',   ico: '🌷', r: 0.95, desc: 'Яркие цветы в любое время года' },
  tree:       { id: 'tree',       name: 'Деревце',  ico: '🌳', r: 1.0,  desc: 'Пушистое дерево для уюта' },
  bush:       { id: 'bush',       name: 'Кустик',   ico: '🌿', r: 0.75, desc: 'Мягкий кустик с цветочками' },
  rock:       { id: 'rock',       name: 'Камешек',  ico: '🪨', r: 0.65, desc: 'Уютный камень для полянки' },
  bench:      { id: 'bench',      name: 'Скамейка', ico: '🪑', r: 0.9,  desc: 'Место, чтобы посидеть и помечтать' },
};
export const FREE_PROP_LIST = Object.values(FREE_PROPS);
export const FREE_MAX_OBJECTS = 48;

// starter props placed on the island when free mode first unlocks (all verified clear spots)
export const FREE_SEED = [
  { type: 'lantern',   x: -0.9, z: 4.4, rot: 0.4 },
  { type: 'flowerbed', x: 5.0,  z: 5.4, rot: 0.3 },
  { type: 'bush',      x: 8.0,  z: 4.9, rot: 1.1 },
];

const clampNum = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- save normalization (tolerant to old / broken saves) ----------
export function normalizeFreeState(raw) {
  const base = FREE_SAVE_DEFAULT();
  const f = raw && typeof raw === 'object' ? raw : {};
  const hour = Number.isFinite(Number(f.hour)) ? clampNum(Math.round(Number(f.hour)), 0, 1439) : base.hour;
  const weather = FREE_WEATHERS.some(w => w.id === f.weather) ? f.weather : null;
  const season = FREE_SEASONS.some(s => s.id === f.season) ? f.season : null;
  const objects = [];
  const usedIds = new Set();
  let maxId = 0;
  if (Array.isArray(f.objects)) {
    for (const o of f.objects) {
      if (!o || typeof o !== 'object') continue;
      if (!FREE_PROPS[o.type]) continue;
      const x = Number(o.x), z = Number(o.z);
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      if (Math.hypot(x, z) > ISLAND_R - 0.2) continue;
      let id = typeof o.id === 'string' && o.id ? o.id.slice(0, 16) : '';
      if (!id || usedIds.has(id)) id = 'p' + (maxId + objects.length + 1);
      let n = 1;
      let baseId = id;
      while (usedIds.has(id)) id = baseId + '_' + (n++);
      usedIds.add(id);
      const m = /^p(\d+)$/.exec(id);
      if (m) maxId = Math.max(maxId, Number(m[1]));
      objects.push({
        id, type: o.type,
        x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100,
        rot: Number.isFinite(Number(o.rot)) ? Number(o.rot) : 0,
      });
      if (objects.length >= FREE_MAX_OBJECTS) break;
    }
  }
  const rawNext = Number(f.nextId);
  const nextId = Math.max(1, Number.isFinite(rawNext) ? Math.floor(rawNext) : 1, maxId + 1);
  return {
    enabled: !!f.enabled,
    seeded: !!f.seeded,
    hour, weather, season, objects, nextId,
  };
}

// ---------- presets / labels ----------
export function timePresetByMins(mins) {
  const m = ((Math.round(Number(mins) || 0) % 1440) + 1440) % 1440;
  let best = FREE_TIME_PRESETS[0], dist = 1e9;
  for (const p of FREE_TIME_PRESETS) {
    const d = Math.min(Math.abs(p.mins - m), 1440 - Math.abs(p.mins - m));
    if (d < dist) { dist = d; best = p; }
  }
  return best;
}
export function timePresetFor(hour) {
  return timePresetByMins((Number(hour) || 0) * 60);
}

// menu header label: shows the game day + a gentle word for the time of day (no numeric clock)
const PART_RU = { morning: 'утро', day: 'день', evening: 'вечер', night: 'ночь' };
export function menuWhenLabel(clock) {
  const day = Math.max(1, Math.floor(Number(clock?.day) || 1));
  const part = PART_RU[clockPart(clock || { mins: 8 * 60 })] || 'день';
  return `День ${day} · ${part}`;
}

// distinct HUD icons + labels so weather and season never look like "two snowflakes"
export const SEASON_ICONS = { winter: '⛄', spring: '🌸', summer: '🌻', autumn: '🍂' };
export const SEASON_NAMES = { winter: 'Зима', spring: 'Весна', summer: 'Лето', autumn: 'Осень' };
export const WEATHER_ICONS = { sunny: '☀️', cloudy: '☁️', rain: '🌧️', snow: '❄️' };
export const WEATHER_NAMES = { sunny: 'Ясно', cloudy: 'Облачно', rain: 'Дождь', snow: 'Снег' };
export function hudEnvChips({ weather, season, freeWeather = false, freeSeason = false } = {}) {
  const wIco = WEATHER_ICONS[weather] || '☀️';
  const wName = WEATHER_NAMES[weather] || 'Ясно';
  const sIco = SEASON_ICONS[season] || '🌿';
  const sName = SEASON_NAMES[season] || 'Полянка';
  return {
    weather: {
      ico: wIco, text: wName, label: `${wIco} ${wName}`,
      title: `Погода: ${wName.toLowerCase()}${freeWeather ? ' · выбрано в свободном режиме' : ''}`,
    },
    season: {
      ico: sIco, text: sName, label: `${sIco} ${sName}`,
      title: `Сезон: ${sName.toLowerCase()}${freeSeason ? ' · выбрано в свободном режиме' : ''}`,
    },
  };
}

// main HUD replacement for the old clock/date: a caring, human status line (no numbers, no dates)
export function hudVibe({ stats, night, freeActive } = {}) {
  const st = stats || {};
  if (night) {
    if (freeActive) return { ico: '🌙', text: 'Ночная полянка' };
    return { ico: '🌙', text: 'Хэмми спит в домике' };
  }
  if ((st.food ?? 100) < 30) return { ico: '🍓', text: 'Хэмми проголодался' };
  if ((st.clean ?? 100) < 30) return { ico: '🫧', text: 'Пора почистить шубку' };
  if ((st.mood ?? 100) < 30) return { ico: '🌧️', text: 'Хэмми грустит' };
  if ((st.love ?? 100) < 30) return { ico: '💌', text: 'Хэмми скучает' };
  const low = Math.min(st.food ?? 100, st.clean ?? 100, st.mood ?? 100, st.love ?? 100);
  if (low >= 70) return { ico: '😊', text: 'Хэмми счастлив!' };
  if (low >= 45) return { ico: '🙂', text: 'Хэмми бодрый' };
  return { ico: '🐹', text: 'Хэмми рядом с тобой' };
}

// ---------- placement rules (Sims-style build mode) ----------
// obstacles that should stay free for gameplay: landmarks, trees/lanterns, forage, friends & stools
const STATIC_OBSTACLES = (() => {
  const list = [];
  for (const s of SOLIDS) list.push({ x: s.x, z: s.z, r: s.r });
  for (const z of ZONES) if (z.kind === 'garden') list.push({ x: z.x, z: z.z, r: 1.95 });
  for (const f of FORAGE_SPOTS) list.push({ x: f.x, z: f.z, r: 0.5 });
  for (const f of Object.values(FRIEND_SPOTS)) list.push({ x: f.x, z: f.z, r: 0.62 });
  for (const c of CAMPFIRE_SEATS) list.push({ x: c.x, z: c.z, r: 0.35 });
  return list;
})();

// returns { ok, reason } — pure, deterministic check used by both UI and unit tests
export function canPlaceFreeObject(objects, type, x, z, ignoreId = null) {
  const prop = FREE_PROPS[type];
  if (!prop) return { ok: false, reason: 'Неизвестный предмет' };
  if (!Number.isFinite(Number(x)) || !Number.isFinite(Number(z))) return { ok: false, reason: 'Некуда ставить' };
  x = Number(x); z = Number(z);
  const list = Array.isArray(objects) ? objects : [];
  if (!ignoreId && list.length >= FREE_MAX_OBJECTS) return { ok: false, reason: 'На полянке уже слишком много предметов' };
  const rad = Math.hypot(x, z);
  if (rad + prop.r > ISLAND_R - 0.55) return { ok: false, reason: 'Слишком близко к краю острова' };
  if (Math.hypot(x - RUG.x, z - RUG.z) < RUG.r + prop.r * 0.55 + 0.25) return { ok: false, reason: 'Это место нужно Хэмми' };
  // clear paths used by the game (solid landmarks, wild treats, friends & campfire stools)
  for (const ob of STATIC_OBSTACLES) {
    if (Math.hypot(x - ob.x, z - ob.z) < ob.r + prop.r * 0.75 + 0.08) return { ok: false, reason: 'Здесь уже что-то стоит' };
  }
  for (const o of list) {
    if (!o || o.id === ignoreId) continue;
    const other = FREE_PROPS[o.type]; if (!other) continue;
    if (Math.hypot(x - o.x, z - o.z) < (prop.r + other.r) * 0.78 + 0.12) return { ok: false, reason: 'Слишком близко к другому предмету' };
  }
  return { ok: true, reason: '' };
}

export function addFreeObject(free, type, x, z, rot = 0) {
  if (!free || !FREE_PROPS[type]) return { ok: false, reason: 'Неизвестный предмет', object: null };
  const check = canPlaceFreeObject(free.objects, type, x, z);
  if (!check.ok) return { ok: false, reason: check.reason, object: null };
  let id;
  do { id = 'p' + ((free.nextId = (free.nextId || 1) + 1) - 1); } while (free.objects.some(o => o.id === id));
  const object = { id, type, x: Math.round(Number(x) * 100) / 100, z: Math.round(Number(z) * 100) / 100, rot: Number.isFinite(Number(rot)) ? Number(rot) : 0 };
  free.objects.push(object);
  return { ok: true, reason: '', object };
}

export function moveFreeObject(free, id, x, z) {
  const o = free?.objects?.find(v => v.id === id);
  if (!o) return { ok: false, reason: 'Предмет не найден' };
  const check = canPlaceFreeObject(free.objects, o.type, x, z, id);
  if (!check.ok) return { ok: false, reason: check.reason };
  o.x = Math.round(Number(x) * 100) / 100; o.z = Math.round(Number(z) * 100) / 100;
  return { ok: true, reason: '' };
}

export function rotateFreeObject(free, id, step = Math.PI / 8) {
  const o = free?.objects?.find(v => v.id === id);
  if (!o) return { ok: false, reason: 'Предмет не найден' };
  const cur = Number.isFinite(Number(o.rot)) ? Number(o.rot) : 0;
  const tau = Math.PI * 2;
  o.rot = Math.round((((cur + step) % tau) + tau) % tau * 1000) / 1000;
  return { ok: true, rot: o.rot };
}

export function removeFreeObject(free, id) {
  const i = free?.objects?.findIndex(v => v.id === id);
  if (i == null || i < 0) return false;
  free.objects.splice(i, 1);
  return true;
}

// seeds the editable props once, when the ending unlocks free mode
export function seedFreeObjects(free) {
  if (!free || free.seeded) return 0;
  free.seeded = true;
  if (!Array.isArray(free.objects)) free.objects = [];
  let added = 0;
  for (const s of FREE_SEED) {
    if (!FREE_PROPS[s.type]) continue;
    if (!canPlaceFreeObject(free.objects, s.type, s.x, s.z).ok) continue;
    const res = addFreeObject(free, s.type, s.x, s.z, s.rot || 0);
    if (res.ok) added++;
  }
  return added;
}

export function freeBuildHint(tool, type = null) {
  if (tool === 'add') {
    const p = FREE_PROPS[type];
    return p ? `Нажми на свободное место, чтобы поставить: ${p.ico} ${p.name}` : 'Выбери предмет внизу, чтобы добавить его на полянку';
  }
  if (tool === 'delete') return 'Нажми на предмет, чтобы убрать его с острова';
  return 'Тяни предмет, чтобы передвинуть его по полянке';
}
// hint for the rotate button / R key: shown only when there is something to rotate
export function freeRotateHint(tool, hasSelection = false) {
  if (tool === 'add') return '↻ Повернуть — крутит предмет перед установкой';
  if (tool === 'move') return hasSelection ? '↻ Повернуть — крутит выбранный предмет' : 'Выбери предмет, чтобы его повернуть';
  return '';
}

export { GROUND_Y, groundHeightAt, hitsSolid, inRug };
