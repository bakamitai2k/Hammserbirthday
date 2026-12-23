// ============ Save data, daily processing, quests, inventory helpers (pure) ============

import { SAVE_VERSION, START_INV, START_COINS, PLOT_COUNT, QUEST_POOL, ITEMS, CROPS } from './data.js';
import { toDayKey, dayIndexOf, clampBirthday, daysUntilBirthday } from './dates.js';
import { clamp, rand01 } from './util.js';
import { emptyPlots, applyRain, growthInfo } from './farm.js';
import { createClock, START_MIN } from './clock.js';
import { normalizeFriendState, normalizePostcards } from './friends.js';
import { normalizeFreeState } from './freeplay.js';

export const SAVE_KEY = 'hammy-birthday-world-v4';
export const LEGACY_KEYS = ['hammy-birthday-world-v3'];
// HUD density: compact is the light default, detailed shows labels and the friendship level text
export const HUD_MODES = ['compact', 'detailed'];
export function normalizeHudMode(v) { return v === 'detailed' ? 'detailed' : 'compact'; }

// ---------- repeatable reward limits (daily soft caps against grinding) ----------
export const STAR_DAILY_COIN_CAP = 30;
export const GIFT_REWARD_FULL = { love: 8, mood: 6 };
export const GIFT_REWARD_AGAIN = { love: 2, mood: 1 };
export const PARTY_REWARD = { love: 8, mood: 15, coins: 10 };
export const PARTY_BIRTHDAY_COINS = 25;

export function normalizeDaily(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const day = v => (typeof v === 'string' && v) ? v : null;
  return {
    giftDay: day(d.giftDay), giftCount: Math.max(0, Math.floor(Number(d.giftCount) || 0)),
    partyDay: day(d.partyDay), partyCount: Math.max(0, Math.floor(Number(d.partyCount) || 0)),
    starDay: day(d.starDay), starCoins: Math.max(0, Math.floor(Number(d.starCoins) || 0)),
  };
}
const _dailyNorm = new WeakSet();
function dailyBucket(state) {
  if (!state || typeof state !== 'object') return normalizeDaily(null);
  if (!state.daily || typeof state.daily !== 'object') state.daily = normalizeDaily(null);
  const d = state.daily;
  if (!_dailyNorm.has(d)) { Object.assign(d, normalizeDaily(d)); _dailyNorm.add(d); }
  return d;
}
// first gift of the day is full, repeats are a small treat
export function giftReward(state, dayKey) {
  const d = dailyBucket(state);
  if (d.giftDay !== dayKey) { d.giftDay = dayKey; d.giftCount = 0; }
  const full = d.giftCount === 0;
  d.giftCount++;
  return full ? { ...GIFT_REWARD_FULL, full: true } : { ...GIFT_REWARD_AGAIN, full: false };
}
// one full party bonus per game day; extra parties are just for fun
export function partyReward(state, dayKey, isBirthday = false) {
  const d = dailyBucket(state);
  if (d.partyDay !== dayKey) {
    d.partyDay = dayKey; d.partyCount = 1;
    return { full: true, love: PARTY_REWARD.love, mood: PARTY_REWARD.mood, coins: isBirthday ? PARTY_BIRTHDAY_COINS : PARTY_REWARD.coins };
  }
  d.partyCount++;
  return { full: false, love: 0, mood: 0, coins: 0 };
}
// star mini-game pays coins only up to a daily cap
export function starCoinReward(state, dayKey, coins) {
  const d = dailyBucket(state);
  if (d.starDay !== dayKey) { d.starDay = dayKey; d.starCoins = 0; }
  const left = Math.max(0, STAR_DAILY_COIN_CAP - d.starCoins);
  const paid = Math.min(Math.max(0, Math.floor(Number(coins) || 0)), left);
  d.starCoins += paid;
  return { paid, capped: paid < coins, left: Math.max(0, left - paid), cap: STAR_DAILY_COIN_CAP };
}

export function createState({ name = 'Друг', birthday = { month: 12, day: 16 }, now = new Date(), baseDate = null } = {}) {
  const ts = now.getTime(), key = baseDate || toDayKey(now);
  return {
    v: SAVE_VERSION,
    name,
    birthday: clampBirthday(birthday),
    createdAt: ts,
    lastSeen: ts,
    baseDate: key,
    clock: createClock(),
    firstPlayedDay: key,
    lastVisitDay: null,
    celebratedOn: null,
    realBdayGreeted: null,
    stats: { love: 55, food: 60, mood: 70, clean: 75 },
    coins: START_COINS,
    inv: { ...START_INV },
    plots: emptyPlots(),
    counters: {
      pet: 0, feed: 0, play: 0, gift: 0, clicks: 0, brush: 0, harvest: 0, planted: 0,
      watered: 0, stars: 0, quests: 0, photo: 0, letters: 0, coinsEarned: 0, visits: 0,
      cook: 0, fish: 0, gather: 0, decor: 0, chapters: 0, sleeps: 0, storyDays: 0,
      friendHugs: 0, friendReq: 0, postcards: 0, placements: 0,
    },
    streak: 0,
    bestStreak: 0,
    ach: {},
    quest: null,
    mailDay: null,
    flags: {},
    settings: { muted: false, quality: 'auto', hudMode: 'compact' },
    journal: [],
    story: { played: {}, met: {}, done: false, choices: {} },
    house: 'classic',
    houseOwned: { classic: true, strawberry: false },
    decor: { lanterns: 0, flowerbeds: 0 },
    // free mode (unlocked after the ending cutscene): sandbox time/weather/season + editable island props
    free: normalizeFreeState(null),
    gatherDay: null,
    forageDay: null,
    forageTaken: [],
    daily: normalizeDaily(null),
    album: [],
    friends: normalizeFriendState(null),
    postcards: [],
    mailLog: [],
  };
}

function mergeDefaults(state) {
  const base = createState({ name: state.name || 'Друг', birthday: state.birthday, now: new Date(state.createdAt || Date.now()), baseDate: state.baseDate || null });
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
  // clock & story (v4 fields); migrating v3 saves starts a fresh game clock on day 1
  const clk = state.clock && typeof state.clock === 'object' ? state.clock : null;
  out.clock = { day: Math.max(1, Math.floor(Number(clk?.day) || 1)), mins: Number.isFinite(Number(clk?.mins)) ? ((Number(clk.mins) % 1440) + 1440) % 1440 : START_MIN };
  if (!out.baseDate) out.baseDate = toDayKey(new Date(out.createdAt));
  const st = state.story && typeof state.story === 'object' ? state.story : {};
  out.story = { played: { ...(st.played || {}) }, met: { ...(st.met || {}) }, done: !!st.done, choices: { ...(st.choices || {}) } };
  out.houseOwned = { classic: true, strawberry: false, ...(state.houseOwned || {}) };
  out.house = out.houseOwned[state.house] ? state.house : 'classic';
  out.decor = { lanterns: 0, flowerbeds: 0, ...(state.decor || {}) };
  out.free = normalizeFreeState(state.free);
  // old saves from before free mode: a finished story / final party unlocks it (ending is replayed once by main.js)
  if (out.flags.finalParty && out.flags.endingSeen === undefined) out.flags.endingSeen = false;
  if ((out.flags.freeModeUnlocked || out.flags.finalParty) && !out.flags.freeModeUnlocked) out.flags.freeModeUnlocked = true;
  if (!out.flags.freeModeUnlocked) out.free.enabled = false;
  out.forageDay = typeof state.forageDay === 'string' ? state.forageDay : null;
  out.forageTaken = Array.isArray(state.forageTaken) ? state.forageTaken.filter(x => typeof x === 'string').slice(0, 64) : [];
  out.daily = normalizeDaily(state.daily);
  out.album = Array.isArray(state.album) ? state.album.slice(-6) : [];
  out.friends = normalizeFriendState(state.friends);
  out.postcards = normalizePostcards(state.postcards);
  out.mailLog = Array.isArray(state.mailLog)
    ? state.mailLog.filter(m => m && typeof m === 'object' && typeof m.text === 'string')
      .slice(-12).map(m => ({
        day: typeof m.day === 'string' ? m.day : '',
        from: typeof m.from === 'string' ? m.from : 'hammy',
        title: typeof m.title === 'string' ? m.title : 'Письмо от Хэмми',
        text: m.text,
        coins: Math.max(0, Number(m.coins) || 0),
        seed: typeof m.seed === 'string' ? m.seed : '',
        ico: typeof m.ico === 'string' ? m.ico : '💌',
      }))
    : [];
  if (!out.settings.quality) out.settings.quality = 'auto';
  out.settings.hudMode = normalizeHudMode(out.settings.hudMode);
  out.v = SAVE_VERSION;
  return out;
}

export function loadState(storage, now = new Date()) {
  try {
    if (!storage) return null;
    let raw = storage.getItem(SAVE_KEY), legacy = false;
    if (!raw) {
      for (const k of LEGACY_KEYS) { raw = storage.getItem(k); if (raw) { legacy = true; break; } }
    }
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !data.name) return null;
    const out = mergeDefaults(data);
    if (legacy) {
      out.flags.migratedV3 = true;
      out.baseDate = out.baseDate || toDayKey(now);
      out.clock = { day: 1, mins: START_MIN };
    }
    return out;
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
  try {
    if (!storage) return;
    storage.removeItem(SAVE_KEY);
    for (const k of LEGACY_KEYS) storage.removeItem(k);
  } catch (e) {}
}

// ---------- wild forageables (grow around the island, regrow each game day) ----------
export function ensureForageDay(state, dayKey) {
  if (!state) return false;
  if (state.forageDay !== dayKey || !Array.isArray(state.forageTaken)) {
    state.forageDay = dayKey;
    state.forageTaken = [];
    return true;
  }
  return false;
}
export function isForageTaken(state, dayKey, nodeId) {
  if (!state) return false;
  ensureForageDay(state, dayKey);
  return state.forageTaken.includes(nodeId);
}
// marks a node as picked today; returns false if it was already taken
export function takeForage(state, dayKey, nodeId) {
  if (!state || !nodeId) return false;
  ensureForageDay(state, dayKey);
  if (state.forageTaken.includes(nodeId)) return false;
  state.forageTaken.push(nodeId);
  return true;
}
export function forageRemaining(state, dayKey, nodes = []) {
  if (!state) return 0;
  ensureForageDay(state, dayKey);
  const taken = new Set(state.forageTaken);
  return nodes.reduce((n, node) => n + (taken.has(node.id) ? 0 : 1), 0);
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
  if (kind === 'feed' && q.item && q.item !== itemId) return false;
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
