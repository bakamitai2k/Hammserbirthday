// ============ Meadow friends: postcards, affinity & daily small requests (pure) ============
// No DOM / three imports here so the whole friendship loop is unit-testable.
// Friend ids match FRIENDS / FRIEND_SPOTS in story.js & layout.js.

import { rand01 } from './util.js';

export const FRIEND_IDS = ['hryunik', 'misha', 'tisha', 'pryg', 'romashka', 'ulya'];

// ---------- friendship affinity ----------
export const AFFINITY_LEVELS = [
  { min: 0,  title: 'Знакомый',     ico: '🌱' },
  { min: 8,  title: 'Приятель',     ico: '🍀' },
  { min: 20, title: 'Друг',         ico: '💛' },
  { min: 36, title: 'Лучший друг',  ico: '💖' },
  { min: 56, title: 'Родная душа',  ico: '✨' },
];

export function affinityLevel(n) {
  const v = Math.max(0, Number(n) || 0);
  let idx = 0;
  for (let i = 0; i < AFFINITY_LEVELS.length; i++) if (v >= AFFINITY_LEVELS[i].min) idx = i;
  const cur = AFFINITY_LEVELS[idx], next = AFFINITY_LEVELS[idx + 1] || null;
  const pct = next ? Math.max(0, Math.min(100, (v - cur.min) / (next.min - cur.min) * 100)) : 100;
  return { idx, ...cur, next, pct };
}

export const AFFINITY_GREET_GAIN = 2;
export const AFFINITY_HUG_GAIN = 3;
export const AFFINITY_REQ_GAIN = 8;

// ---------- postcards from friends (12 collectible cards, 2 per friend) ----------
export const POSTCARDS = [
  { id: 'hryunik_1', from: 'hryunik', ico: '🐷', color: '#ffd3df', title: 'Привет с полянки!',
    text: 'Хрю-хрю! Я нарисовал тебе открытку жёлудем. Правда, он больше похож на кружочек… Но это самый сердечный кружочек на свете!' },
  { id: 'hryunik_2', from: 'hryunik', ico: '🍓', color: '#ffc2d3', title: 'Клубничный привет!',
    text: 'Собрал для тебя целую горсточку клубники. Честно-честно, почти всю донёс! Одну… ну, может, три — попробовал для качества.' },
  { id: 'misha_1', from: 'misha', ico: '🐻', color: '#ffe6b0', title: 'Из медвежьего уголка',
    text: 'Пишу тебе из-под старого дуба. Нашёл в дупле мёд — угощаю! Только не говори Хрюнику, он же сразу прибежит проверять.' },
  { id: 'misha_2', from: 'misha', ico: '🍯', color: '#ffe0a0', title: 'Тёплый пирог',
    text: 'Сегодня пёк пирог и думал о наших друзьях. Ты — как тёплый пирог: с тобой всегда уютно и хочется улыбаться!' },
  { id: 'tisha_1', from: 'tisha', ico: '🫏', color: '#ddd6f6', title: 'Звёздная открытка',
    text: 'Говорят, звёзды светят всем одинаково. Но мне кажется, что одна из них сегодня светит именно для тебя.' },
  { id: 'tisha_2', from: 'tisha', ico: '🌙', color: '#cfc8f5', title: 'Тихий вечер у пруда',
    text: 'Вечером у пруда так тихо, что слышно, как квакают лягушки. Я приберёг тебе местечко рядом на мостике.' },
  { id: 'pryg_1', from: 'pryg', ico: '🐰', color: '#d6f0dc', title: 'С огорода!',
    text: 'Прыг-скок! Наша морковка выросла ровной-ровной! Приходи поскорее, я покажу тебе самую гордую грядку на острове.' },
  { id: 'pryg_2', from: 'pryg', ico: '🥕', color: '#cdebd4', title: 'Прыг-скок!',
    text: 'Сегодня я перепрыгнул через три кочки! Через четвёртую, правда, не получилось. Но я старался — честно-честно!' },
  { id: 'romashka_1', from: 'romashka', ico: '🦉', color: '#f4e2c6', title: 'Совушка на ветке',
    text: 'Угу! Я нашла в книжке рецепт счастья: щепотка дружбы, ложка смеха и немножко солнышка. Присылаю тебе целую страничку.' },
  { id: 'romashka_2', from: 'romashka', ico: '📖', color: '#efdcc0', title: 'Сказка на ночь',
    text: 'Перед сном вспомни что-нибудь хорошее — например, наши посиделки у фонариков. Угу, так и засыпается теплее.' },
  { id: 'ulya_1', from: 'ulya', ico: '🐿️', color: '#ffdcc4', title: 'Нарисовано с любовью',
    text: 'Нарисовала нашу полянку акварелью: розовый закат, мятная травка и ты в самом центре. Пусть эта открытка греет!' },
  { id: 'ulya_2', from: 'ulya', ico: '🎨', color: '#ffd0b5', title: 'Радужный этюд',
    text: 'Смешала все краски сразу — получилась радуга! Оказывается, если добавить дружбы, любой цвет становится красивее.' },
];

export const POSTCARD_BY_ID = Object.fromEntries(POSTCARDS.map(c => [c.id, c]));

export function postcardsByFriend(friendId) {
  return POSTCARDS.filter(c => c.from === friendId);
}
export function postcardById(id) { return POSTCARD_BY_ID[id] || null; }

// next unowned postcard of this friend (null when the set is complete)
export function nextPostcard(state, friendId) {
  const owned = new Set(Array.isArray(state?.postcards) ? state.postcards : []);
  return postcardsByFriend(friendId).find(c => !owned.has(c.id)) || null;
}

// little P.S. notes friends tuck into Hammy's daily letter
export const FRIEND_PS = {
  hryunik: 'Хрю-хрю! Я передал Хэмми кусочек печенья — проверь, не съел ли он всё сам!',
  misha: 'Заглядывай в гости, у меня как раз есть свежий мёд и тёплый пирог.',
  tisha: 'Если вечером будет ясно, приходи к пруду — посмотрим на звёзды вместе.',
  pryg: 'Прыг-скок! Твои грядки выглядят отлично, я проверял!',
  romashka: 'Угу! Сегодня в моей книжке как раз глава про самых заботливых друзей.',
  ulya: 'Я нарисовала нашу полянку — получилось так же уютно, как у тебя!',
};

// ---------- daily small requests ----------
export const REQUEST_ICONS = {
  feed: '🍓', pet: '🤲', photo: '📸', play: '🎾', cook: '🍳',
  gather: '🫐', harvest: '🧺', brush: '🫧', watered: '💧', planted: '🌱', decor: '🏮',
};
const REQUEST_KINDS = Object.keys(REQUEST_ICONS);

export const FRIEND_REQUESTS = {
  hryunik: [
    { kind: 'feed', need: 2, text: 'Угости Хэмми 2 раза — я проверю, всё ли вкусно!' },
    { kind: 'pet', need: 4, text: 'Погладь Хэмми 4 раза, он так любит объятия!' },
    { kind: 'photo', need: 1, text: 'Сделай фото на память — я тоже хочу в кадр!' },
    { kind: 'play', need: 2, text: 'Поиграй с Хэмми 2 раза, мячик уже скучает!' },
  ],
  misha: [
    { kind: 'cook', need: 1, text: 'Приготовь что-нибудь вкусненькое, я подскажу рецепт!' },
    { kind: 'feed', need: 2, text: 'Угости Хэмми 2 раза — сытый хомячок добрее!' },
    { kind: 'gather', need: 2, text: 'Собери 2 лесных дара для пирога и варенья.' },
    { kind: 'harvest', need: 1, text: 'Собери урожай с грядки — свеженькое всегда вкуснее!' },
  ],
  tisha: [
    { kind: 'photo', need: 1, text: 'Сделай фото полянки — хочу сохранить этот момент.' },
    { kind: 'pet', need: 3, text: 'Погладь Хэмми 3 раза — пусть ему будет тепло.' },
    { kind: 'play', need: 2, text: 'Поиграй с Хэмми 2 раза и улыбнись облакам.' },
    { kind: 'brush', need: 1, text: 'Почисти Хэмми — пусть шубка блестит, как звёзды.' },
  ],
  pryg: [
    { kind: 'watered', need: 2, text: 'Полей грядки 2 раза — морковка скажет спасибо!' },
    { kind: 'harvest', need: 1, text: 'Собери урожай — интересно, что уже поспело?' },
    { kind: 'planted', need: 1, text: 'Посади одно семечко, и садик станет ещё зеленее!' },
    { kind: 'gather', need: 2, text: 'Собери 2 дара полянки, у меня как раз закончились припасы.' },
  ],
  romashka: [
    { kind: 'gather', need: 2, text: 'Собери 2 дара полянки — добавлю их в книгу рецептов.' },
    { kind: 'photo', need: 1, text: 'Сделай фото — я вклею его в наш семейный альбом.' },
    { kind: 'pet', need: 4, text: 'Погладь Хэмми 4 раза, угу! Забота — лучшая загадка.' },
    { kind: 'cook', need: 1, text: 'Приготовь угощение по старому рецепту из моей книжки.' },
  ],
  ulya: [
    { kind: 'photo', need: 1, text: 'Сделай снимок полянки — я буду с него рисовать!' },
    { kind: 'decor', need: 1, text: 'Укрась полянку — фонарики и клумбы вдохновляют!' },
    { kind: 'gather', need: 2, text: 'Собери 2 дара полянки для моих новых красок.' },
    { kind: 'play', need: 2, text: 'Поиграй с Хэмми 2 раза — движение — это тоже искусство!' },
  ],
};

export function makeFriendRequest(friendId, dayKey, name = '', counters = {}) {
  const list = FRIEND_REQUESTS[friendId];
  if (!list || !list.length) return null;
  const idx = Math.floor(rand01(`${dayKey}:${friendId}:${name || ''}:friend-req`) * list.length) % list.length;
  const t = list[idx];
  const base = Math.max(0, Number(counters?.[t.kind]) || 0);
  const reward = 12 + t.need * 3;
  return {
    day: dayKey, kind: t.kind, need: t.need, base, text: t.text,
    ico: REQUEST_ICONS[t.kind] || '💌', reward, claimed: false,
  };
}

function normalizeReq(r) {
  if (!r || typeof r !== 'object' || typeof r.day !== 'string') return null;
  if (!REQUEST_KINDS.includes(r.kind)) return null;
  const need = Math.max(1, Math.min(20, Math.floor(Number(r.need) || 1)));
  return {
    day: r.day, kind: r.kind, need,
    base: Math.max(0, Number(r.base) || 0),
    text: typeof r.text === 'string' ? r.text.slice(0, 140) : '',
    ico: REQUEST_ICONS[r.kind] || '💌',
    reward: Math.max(1, Math.floor(Number(r.reward) || 12)),
    claimed: !!r.claimed,
  };
}

export function normalizeFriendState(raw) {
  const out = {};
  for (const id of FRIEND_IDS) {
    const r = raw && typeof raw === 'object' && raw[id] && typeof raw[id] === 'object' ? raw[id] : {};
    out[id] = {
      affinity: Math.max(0, Math.floor(Number(r.affinity) || 0)),
      requests: Math.max(0, Math.floor(Number(r.requests) || 0)),
      greetedDay: typeof r.greetedDay === 'string' ? r.greetedDay : null,
      hugDay: typeof r.hugDay === 'string' ? r.hugDay : null,
      req: normalizeReq(r.req),
    };
  }
  return out;
}

export function normalizePostcards(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const id of list) if (POSTCARD_BY_ID[id] && !out.includes(id)) out.push(id);
  return out;
}

function friendRecord(state, friendId) {
  if (!FRIEND_IDS.includes(friendId)) return null;
  if (!state.friends || typeof state.friends !== 'object') state.friends = normalizeFriendState(null);
  if (!state.friends[friendId] || typeof state.friends[friendId] !== 'object') {
    state.friends[friendId] = normalizeFriendState(null)[friendId];
  }
  return state.friends[friendId];
}

export function ensureFriends(state) {
  if (!state) return null;
  state.friends = normalizeFriendState(state.friends);
  state.postcards = normalizePostcards(state.postcards);
  return state.friends;
}

// creates today's request for a friend if it has not been rolled yet
export function ensureFriendDay(state, friendId, dayKey) {
  const f = friendRecord(state, friendId);
  if (!f) return null;
  if (!f.req || f.req.day !== dayKey) {
    f.req = makeFriendRequest(friendId, dayKey, state.name || '', state.counters || {});
  }
  return f.req;
}

export function friendReqProgress(state, friendId, dayKey = null) {
  if (dayKey) ensureFriendDay(state, friendId, dayKey);
  const f = friendRecord(state, friendId);
  if (!f || !f.req) return null;
  const q = f.req;
  const cur = Math.max(0, Number(state.counters?.[q.kind]) || 0);
  const progress = q.claimed ? q.need : Math.max(0, Math.min(q.need, cur - q.base));
  const done = q.claimed || progress >= q.need;
  return { req: q, progress, need: q.need, done, claimed: q.claimed, pct: Math.round(progress / q.need * 100), ico: q.ico, reward: q.reward };
}

export function greetFriend(state, friendId, dayKey) {
  const f = friendRecord(state, friendId);
  if (!f) return null;
  const before = affinityLevel(f.affinity);
  if (f.greetedDay === dayKey) {
    return { already: true, gained: 0, leveledUp: false, level: before, friend: f };
  }
  f.greetedDay = dayKey;
  f.affinity += AFFINITY_GREET_GAIN;
  const after = affinityLevel(f.affinity);
  return { already: false, gained: AFFINITY_GREET_GAIN, leveledUp: after.idx > before.idx, level: after, friend: f };
}

// hugs once per game day: a small affinity boost + a happy reaction
export function hugFriend(state, friendId, dayKey) {
  const f = friendRecord(state, friendId);
  if (!f) return null;
  const before = affinityLevel(f.affinity);
  if (f.hugDay === dayKey) {
    return { already: true, gained: 0, leveledUp: false, level: before, friend: f };
  }
  f.hugDay = dayKey;
  f.affinity += AFFINITY_HUG_GAIN;
  if (state.counters) state.counters.friendHugs = (state.counters.friendHugs || 0) + 1;
  const after = affinityLevel(f.affinity);
  return { already: false, gained: AFFINITY_HUG_GAIN, leveledUp: after.idx > before.idx, level: after, friend: f };
}

export function claimFriendRequest(state, friendId) {
  const f = friendRecord(state, friendId);
  const prog = friendReqProgress(state, friendId);
  if (!f || !prog || !prog.done || prog.claimed) return null;
  f.req.claimed = true;
  const before = affinityLevel(f.affinity);
  f.affinity += AFFINITY_REQ_GAIN;
  f.requests = (f.requests || 0) + 1;
  const after = affinityLevel(f.affinity);
  const reward = f.req.reward;
  state.coins = Math.max(0, (state.coins || 0) + reward);
  const card = nextPostcard(state, friendId);
  if (card) state.postcards = normalizePostcards([...(state.postcards || []), card.id]);
  if (state.counters) {
    state.counters.friendReq = (state.counters.friendReq || 0) + 1;
    state.counters.coinsEarned = (state.counters.coinsEarned || 0) + reward;
    if (card) state.counters.postcards = (state.counters.postcards || 0) + 1;
  }
  return {
    reward, affinity: AFFINITY_REQ_GAIN, leveledUp: after.idx > before.idx,
    level: after, postcard: card, friend: f, requests: f.requests,
  };
}

export function friendStats(state, friendId = null) {
  ensureFriends(state);
  if (friendId) {
    const f = state.friends[friendId] || { affinity: 0, requests: 0 };
    return { affinity: f.affinity, level: affinityLevel(f.affinity), requests: f.requests, postcards: postcardsByFriend(friendId).filter(c => state.postcards.includes(c.id)) };
  }
  return {
    friends: FRIEND_IDS.length,
    postcards: state.postcards.length,
    affinityTotal: FRIEND_IDS.reduce((n, id) => n + (state.friends[id]?.affinity || 0), 0),
    requests: FRIEND_IDS.reduce((n, id) => n + (state.friends[id]?.requests || 0), 0),
  };
}
