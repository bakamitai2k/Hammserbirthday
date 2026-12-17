// ============ Game data: crops, items, levels, achievements ============

export const PLOT_COUNT = 6;

// ---------- crops (grown in the garden) ----------
export const CROPS = {
  strawberry: {
    id: 'strawberry', name: 'Клубничка', ico: '🍓', days: 2, seedPrice: 8, sell: 4, yield: 2,
    food: 22, love: 4, mood: 5, color: 0xff5d73,
    desc: 'Сладкая и сочная. Хомячок обожает!',
    eatLines: ['Ммм, клубничка! Прямо с грядки — вкуснятина! 🍓', 'Клубничка! Моя любимая! Спасибо-спасибо! 💗'],
  },
  carrot: {
    id: 'carrot', name: 'Морковка', ico: '🥕', days: 1, seedPrice: 6, sell: 3, yield: 2,
    food: 18, love: 3, mood: 2, color: 0xff9a3c,
    desc: 'Хрустящая! Растёт быстрее всех.',
    eatLines: ['Хрум-хрум! Морковка! 💪', 'Хрустящая какая! Щёчки прямо радуются! 🥕'],
  },
  sunflower: {
    id: 'sunflower', name: 'Подсолнух', ico: '🌻', days: 3, seedPrice: 12, sell: 6, yield: 1,
    food: 14, love: 6, mood: 8, color: 0xffd23f,
    desc: 'Солнышко на грядке. Семечки — лучшее лакомство!',
    eatLines: ['Семечки! Лузгать семечки — это святое! 🌻', 'Целое солнышко! Как тепло… ☀️'],
  },
  starberry: {
    id: 'starberry', name: 'Звёздочка', ico: '🌟', days: 4, seedPrice: 18, sell: 10, yield: 1,
    food: 30, love: 9, mood: 14, color: 0x8fd0ff,
    desc: 'Волшебная ягода. Говорят, исполняет маленькие мечты.',
    eatLines: ['Звёздочка! Я загадал желание… кажется, оно уже сбылось! ✨', 'Она светится! Я тоже так хочу! 🌟'],
  },
};

export const CROP_IDS = Object.keys(CROPS);

// ---------- treats (bought in the shop) ----------
export const TREATS = {
  cookie: {
    id: 'cookie', name: 'Медовое печенье', ico: '🍪', price: 6, sell: 2, food: 16, love: 5, mood: 6,
    desc: 'Хрустящее угощение к чаю.',
    eatLines: ['Печеньице! *хрум* Ты меня балуешь! 🍪', 'Ммм, мёдом пахнет! Объедение!'],
  },
  nuts: {
    id: 'nuts', name: 'Орешки', ico: '🥜', price: 8, sell: 2, food: 14, love: 4, mood: 5,
    desc: 'Любимый хрум хомячка.',
    eatLines: ['Орешки! Прячу за щёчку… то есть в животик! 🥜', 'Хрум-хрум! Ни одного не осталось!'],
  },
};

export const TREAT_IDS = Object.keys(TREATS);

// ---------- unified item registry (crops + seeds + treats) ----------
export const ITEMS = {};
for (const c of Object.values(CROPS)) {
  ITEMS[c.id] = { ...c, kind: 'crop', sellable: true, feedable: true };
  ITEMS['seed_' + c.id] = {
    id: 'seed_' + c.id, kind: 'seed', crop: c.id, name: 'Семена: ' + c.name, short: c.name,
    ico: '🌱', badge: c.ico, color: c.color, price: c.seedPrice, desc: c.desc,
  };
}
for (const t of Object.values(TREATS)) {
  ITEMS[t.id] = { ...t, kind: 'treat', sellable: true, feedable: true };
}
export const SHOP_SEEDS = CROP_IDS.map(id => 'seed_' + id);
export const SHOP_TREATS = TREAT_IDS;
export const FOOD_IDS = [...CROP_IDS, ...TREAT_IDS];

export function item(id) { return ITEMS[id] || null; }
export function seedIdFor(cropId) { return 'seed_' + cropId; }

// ---------- friendship levels ----------
export const LEVELS = [
  { min: 0, title: 'Новое знакомство', ico: '🌱' },
  { min: 20, title: 'Приятели', ico: '🍀' },
  { min: 40, title: 'Друзья', ico: '💛' },
  { min: 60, title: 'Лучшие друзья', ico: '💖' },
  { min: 80, title: 'Родная душа', ico: '✨' },
  { min: 100, title: 'Хомячья половинка', ico: '👑' },
];
export function levelFor(love) {
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) if (love >= LEVELS[i].min) idx = i;
  return { idx, ...LEVELS[idx], next: LEVELS[idx + 1] || null };
}

// ---------- moodlets (Sims-style little status chips) ----------
export const MOODLETS = {
  hungry: { ico: '🍓', text: 'Голодный', tone: 'bad', test: s => s.food < 30 },
  messy: { ico: '🫧', text: 'Пора почиститься', tone: 'bad', test: s => s.clean < 30 },
  lonely: { ico: '💔', text: 'Соскучился', tone: 'bad', test: s => s.love < 25 },
  bored: { ico: '😐', text: 'Скучновато', tone: 'meh', test: s => s.mood < 30 },
  full: { ico: '😋', text: 'Сытый', tone: 'good', test: s => s.food >= 80 },
  clean: { ico: '✨', text: 'Чистюля', tone: 'good', test: s => s.clean >= 80 },
  happy: { ico: '😊', text: 'Счастливый', tone: 'good', test: s => s.mood >= 75 },
  loved: { ico: '🥰', text: 'Любимый', tone: 'good', test: s => s.love >= 75 },
  rainy: { ico: '☔', text: 'Дождик', tone: 'meh', test: (s, c) => c.weather === 'rain' },
  snowy: { ico: '❄️', text: 'Снежок', tone: 'meh', test: (s, c) => c.weather === 'snow' },
};

// ---------- achievements ----------
export const ACHIEVEMENTS = [
  { id: 'hello', ico: '👋', t: 'Первая встреча', d: 'Познакомиться с хомячком', test: s => s.flags.metIntro },
  { id: 'party', ico: '🎂', t: 'Праздник удался!', d: 'Задуть свечки на торте', test: s => s.flags.blewUp },
  { id: 'birthday', ico: '🎈', t: 'С днём рождения!', d: 'Отпраздновать настоящий день рождения', test: s => s.flags.birthdayCelebrated },
  { id: 'pet5', ico: '🤲', t: 'Нежные руки', d: 'Погладить хомячка 5 раз', test: s => s.counters.pet >= 5 },
  { id: 'feed3', ico: '🍓', t: 'Вкусно и точка', d: 'Покормить хомячка 3 раза', test: s => s.counters.feed >= 3 },
  { id: 'play3', ico: '🎾', t: 'Лучший друг', d: 'Поиграть с хомячком 3 раза', test: s => s.counters.play >= 3 },
  { id: 'gift2', ico: '🎁', t: 'Щедрое сердечко', d: 'Подарить 2 подарка', test: s => s.counters.gift >= 2 },
  { id: 'poke10', ico: '🐹', t: 'Любопытство', d: 'Пощекотать хомячка 10 раз (клик по нему)', test: s => s.counters.clicks >= 10 },
  { id: 'photo', ico: '📸', t: 'Фотограф', d: 'Сделать фото на память', test: s => s.counters.photo >= 1 },
  { id: 'night', ico: '🌙', t: 'Ночная сказка', d: 'Побывать в мире ночью', test: s => s.flags.sawNight },
  { id: 'plant1', ico: '🌱', t: 'Первая грядка', d: 'Посадить первое растение', test: s => s.counters.planted >= 1 },
  { id: 'plant5', ico: '🧑‍🌾', t: 'Юный садовод', d: 'Посадить 5 растений', test: s => s.counters.planted >= 5 },
  { id: 'harvest1', ico: '🧺', t: 'Первый урожай', d: 'Собрать первый урожай', test: s => s.counters.harvest >= 1 },
  { id: 'harvest10', ico: '🌾', t: 'Зелёный большой палец', d: 'Собрать 10 урожаев', test: s => s.counters.harvest >= 10 },
  { id: 'harvest30', ico: '🚜', t: 'Настоящий фермер', d: 'Собрать 30 урожаев', test: s => s.counters.harvest >= 30 },
  { id: 'water10', ico: '💧', t: 'Дождевая тучка', d: 'Полить грядки 10 раз', test: s => s.counters.watered >= 10 },
  { id: 'brush5', ico: '🧼', t: 'Сияющий хомячок', d: 'Почистить хомячка 5 раз', test: s => s.counters.brush >= 5 },
  { id: 'stars15', ico: '🌟', t: 'Звездолов', d: 'Поймать 15 звёздочек в игре «Звёздный дождь»', test: s => s.counters.stars >= 15 },
  { id: 'rich', ico: '🪙', t: 'Хомячья копилка', d: 'Заработать 100 монеток', test: s => s.counters.coinsEarned >= 100 },
  { id: 'streak3', ico: '🔥', t: 'Три дня подряд', d: 'Заходить в игру 3 дня подряд', test: s => s.bestStreak >= 3 },
  { id: 'streak7', ico: '🗓️', t: 'Целая неделя вместе', d: 'Заходить в игру 7 дней подряд', test: s => s.bestStreak >= 7 },
  { id: 'quest3', ico: '📜', t: 'Верный помощник', d: 'Выполнить 3 просьбы хомячка', test: s => s.counters.quests >= 3 },
  { id: 'mail5', ico: '📮', t: 'Читатель писем', d: 'Получить 5 писем из почтового ящика', test: s => s.counters.letters >= 5 },
  { id: 'soul', ico: '👑', t: 'Родная душа', d: 'Стать хомячку родной душой (любовь 80+)', test: s => s.stats.love >= 80 },
];

// ---------- daily quest templates ----------
// kind: 'feed' (item + need) | 'play' | 'pet' | 'water' | 'harvest'
export const QUEST_POOL = [
  { kind: 'feed', item: 'strawberry', need: 2, text: 'Угости меня клубничкой', ico: '🍓', reward: 12 },
  { kind: 'feed', item: 'carrot', need: 2, text: 'Хочу похрустеть морковкой', ico: '🥕', reward: 10 },
  { kind: 'feed', item: 'cookie', need: 1, text: 'Мечтаю о медовом печенье', ico: '🍪', reward: 8 },
  { kind: 'feed', item: 'nuts', need: 1, text: 'Орешки! Ну пожааалуйста', ico: '🥜', reward: 9 },
  { kind: 'feed', item: 'sunflower', need: 1, text: 'Хочется семечек подсолнуха', ico: '🌻', reward: 14 },
  { kind: 'feed', item: 'starberry', need: 1, text: 'Так хочется звёздочку…', ico: '🌟', reward: 18 },
  { kind: 'play', need: 3, text: 'Поиграй со мной 3 раза', ico: '🎾', reward: 12 },
  { kind: 'pet', need: 5, text: 'Погладь меня 5 раз', ico: '🤲', reward: 10 },
  { kind: 'water', need: 3, text: 'Полей грядки 3 раза', ico: '💧', reward: 10 },
  { kind: 'harvest', need: 2, text: 'Собери 2 урожая', ico: '🧺', reward: 14 },
];

// ---------- starting inventory / constants ----------
export const START_INV = { seed_strawberry: 2, seed_carrot: 1, strawberry: 1, cookie: 1 };
export const START_COINS = 20;
export const SAVE_VERSION = 3;
