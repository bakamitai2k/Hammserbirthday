// ============ Save data, daily processing, quests, inventory helpers (pure) ============

import { SAVE_VERSION, START_INV, START_COINS, PLOT_COUNT, QUEST_POOL, ITEMS, CROPS } from './data.js';
import { toDayKey, dayIndexOf, clampBirthday, daysUntilBirthday } from './dates.js';
import { clamp, rand01 } from './util.js';
import { emptyPlots, applyRain, growthInfo } from './farm.js';

export const SAVE_KEY = 'hammy-birthday-world-v3';

export function createState({ name = 'Друг', birthday = { month: 12, day: 16 }, now = new Date() } = {}) {
  const ts = now.getTime(), key = toDayKey(now);
  return {
    v: SAVE_VERSION,
    name,
    birthday: clampBirthday(birthday),
    createdAt: ts,
    lastSeen: ts,
    firstPlayedDay: key,
    lastVisitDay: null,
    celebratedOn: null,
    stats: { love: 55, food: 60, mood: 70, clean: 75 },
    coins: START_COINS,
    inv: { ...START_INV },
    plots: emptyPlots(),
    counters: {
      pet: 0, feed: 0, play: 0, gift: 0, clicks: 0, brush: 0, harvest: 0, planted: 0,
      watered: 0, stars: 0, quests: 0, photo: 0, letters: 0, coinsEarned: 0, visits: 0,
    },
    streak: 0,
    bestStreak: 0,
    ach: {},
    quest: null,
    mailDay: null,
    flags: {},
    settings: { muted: false },
    journal: [],
  };
}

function mergeDefaults(state) {
  const base = createState({ name: state.name || 'Друг', birthday: state.birthday, now: new Date(state.createdAt || Date.now()) });
  const out = { ...base, ...state };
  out.stats = { ...base.stats, ...(state.stats || {}) };
  out.counters = { ...base.counters, ...(state.counters || {}) };
  out.settings = { ...base.settings, ...(state.settings || {}) };
  out.flags = { ...(state.flags || {}) };
  out.ach = { ...(state.ach || {}) };
  out.inv = { ...(state.inv || {}) };
  out.birthday = clampBirthday(state.birthday || base.birthday);
  out.plots = Array.isArray(state.plots) ? state.plots.slice(0, PLOT_COUNT) : [];
  while (out.plots.length < PLOT_COUNT) out.plots.push(null);
  out.journal = Array.isArray(state.journal) ? state.journal : [];
  out.v = SAVE_VERSION;
  return out;
}

export function loadState(storage, now = new Date()) {
  try {
    if (!storage) return null;
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !data.name) return null;
    return mergeDefaults(data);
  } catch (e) { return null; }
}

export function saveState(state, storage, nowMs = Date.now()) {
  try {
    if (!storage) return false;
    state.lastSeen = nowMs;
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch (e) { return false; }
}

export function clearState(storage) {
  try { if (storage) storage.removeItem(SAVE_KEY); } catch (e) {}
}

// ---------- inventory / coins ----------
export function itemCount(state, id) { return Math.max(0, state.inv[id] || 0); }
export function addItem(state, id, n = 1) {
  state.inv[id] = Math.max(0, (state.inv[id] || 0) + n);
  if (state.inv[id] === 0) delete state.inv[id];
  return state.inv[id] || 0;
}
export function removeItem(state, id, n = 1) {
  const have = state.inv[id] || 0;
  if (have < n) return false;
  state.inv[id] = have - n;
  if (state.inv[id] <= 0) delete state.inv[id];
  return true;
}
export function addCoins(state, n) {
  state.coins = Math.max(0, (state.coins || 0) + n);
  if (n > 0) state.counters.coinsEarned = (state.counters.coinsEarned || 0) + n;
  return state.coins;
}

export function journalAdd(state, { ico = '📖', text, day = null }) {
  const entry = { day: day || toDayKey(), ico, text };
  state.journal.unshift(entry);
  if (state.journal.length > 40) state.journal.length = 40;
  return entry;
}

// ---------- offline decay ----------
export function applyOffline(state, now = new Date(), { maxHours = 48 } = {}) {
  const elapsedMs = Math.max(0, now.getTime() - (state.lastSeen || now.getTime()));
  const hours = Math.min(maxHours, elapsedMs / 3600000);
  const res = { awayHours: elapsedMs / 3600000, decayed: hours, food: 0, clean: 0, mood: 0, love: 0 };
  if (hours < 0.05) return res;
  const s = state.stats;
  const before = { ...s };
  s.food = clamp(s.food - 2.4 * hours, 8, 100);
  s.clean = clamp(s.clean - 1.4 * hours, 8, 100);
  let moodLoss = 1.0 * hours;
  if (s.food < 30) moodLoss += 0.5 * hours;
  if (s.clean < 25) moodLoss += 0.3 * hours;
  s.mood = clamp(s.mood - moodLoss, 12, 100);
  s.love = clamp(s.love - 0.3 * hours, 15, 100);
  for (const k of ['food', 'clean', 'mood', 'love']) res[k] = before[k] - s[k];
  return res;
}

// ---------- quests ----------
export function makeQuest(state, todayKey) {
  const r = rand01(todayKey + ':quest:' + (state.name || ''));
  const c = state.counters;
  const early = (c.harvest || 0) < 1 && (c.planted || 0) < 1;
  let pool = QUEST_POOL;
  if (early) pool = QUEST_POOL.filter(q => ['feed', 'play', 'pet'].includes(q.kind) && (!q.item || ['strawberry', 'carrot', 'cookie', 'nuts'].includes(q.item)));
  const idx = Math.floor(r * pool.length) % pool.length;
  const t = pool[idx];
  // srand a different number from the same seed to vary the amount slightly
  const extra = early ? 0 : (Math.floor(rand01(todayKey + ':qextra') * 3) === 0 ? 1 : 0);
  const need = t.kind === 'feed' ? t.need : Math.min(5, t.need + extra);
  const reward = t.reward + extra * 4;
  return { day: todayKey, kind: t.kind, item: t.item || null, need, progress: 0, done: false, claimed: false, reward, text: t.text, ico: t.ico };
}

export function questProgress(state, kind, itemId = null, amount = 1) {
  const q = state.quest;
  if (!q || q.done) return false;
  if (q.kind !== kind) return false;
  if (kind === 'feed' && q.item !== itemId) return false;
  q.progress = Math.min(q.need, q.progress + amount);
  if (q.progress >= q.need) { q.done = true; return true; }
  return false;
}

// ---------- visit / new day processing ----------
export function processVisit(state, now = new Date(), weather = 'sunny') {
  const key = toDayKey(now), todayIdx = dayIndexOf(now);
  const info = { newDay: false, firstVisit: false, streakIncreased: false, streakBroken: false, rainWatered: 0, newQuest: false, birthday: false };
  state.counters.visits = (state.counters.visits || 0) + 1;
  if (!state.lastVisitDay) {
    state.lastVisitDay = key;
    state.streak = 1;
    state.bestStreak = Math.max(state.bestStreak || 0, 1);
    info.firstVisit = true;
  } else if (state.lastVisitDay !== key) {
    info.newDay = true;
    const diff = todayIdx - dayIndexOf(new Date(state.lastVisitDay + 'T12:00:00'));
    if (diff === 1) { state.streak = (state.streak || 0) + 1; info.streakIncreased = true; }
    else { state.streak = 1; info.streakBroken = diff > 1; }
    state.bestStreak = Math.max(state.bestStreak || 0, state.streak);
    state.lastVisitDay = key;
  }
  // daily quest
  if (!state.quest || state.quest.day !== key) {
    state.quest = makeQuest(state, key);
    info.newQuest = true;
  }
  // rain waters dry beds
  if (weather === 'rain') {
    info.rainWatered = applyRain(state.plots, key, todayIdx);
  }
  return info;
}

export function daysUntil(state, now = new Date()) {
  return daysUntilBirthday(now, state.birthday);
}

// pending "ready to harvest" count
export function readyCount(state, now = new Date()) {
  const idx = dayIndexOf(now);
  let n = 0;
  for (const p of state.plots) { const g = p && growthInfo(p, idx); if (g && g.ready) n++; }
  return n;
}

export function xpToNext(love) {
  for (const l of [{ min: 20 }, { min: 40 }, { min: 60 }, { min: 80 }, { min: 100 }]) if (love < l.min) return l.min - love;
  return 0;
}

export const ALL_ITEMS = ITEMS;
export const CROP_LIST = Object.values(CROPS);
