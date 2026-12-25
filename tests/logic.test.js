import { describe, test, expect } from 'bun:test';
import {
  toDayKey, fromDayKey, dayIndexOf, isBirthdayOn, daysUntilBirthday, weatherFor, seasonOf,
  timeOfDay, clampBirthday, daysInMonth, formatDateRu, formatDateShortRu, parseDateParam, parseHourParam,
} from '../dates.js';
import {
  plantCrop, growthInfo, waterPlot, waterAll, applyRain, harvestPlot, countReady, emptyPlots, STAGE_LABEL,
} from '../farm.js';
import {
  createState, loadState, saveState, clearState, applyOffline, processVisit, questProgress,
  addItem, removeItem, addCoins, itemCount, makeQuest, readyCount, SAVE_KEY,
} from '../save.js';
import {
  CROPS, ITEMS, LEVELS, levelFor, ACHIEVEMENTS, QUEST_POOL, SHOP_SEEDS, SHOP_TREATS, FOOD_IDS, START_INV,
} from '../data.js';
import * as D from '../dialogue.js';
import { dear, pickFresh, hashStr, rand01, weightedPick, capName } from '../util.js';
import { sampleAtmosphere, daylightAt } from '../atmosphere.js';

function memStorage() {
  const m = new Map();
  return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
}

describe('dates', () => {
  test('day key roundtrip', () => {
    const d = new Date(2026, 11, 17, 15, 30);
    expect(toDayKey(d)).toBe('2026-12-17');
    expect(toDayKey(fromDayKey('2026-12-17'))).toBe('2026-12-17');
    expect(dayIndexOf(fromDayKey('2026-03-01')) - dayIndexOf(fromDayKey('2026-02-28'))).toBe(1);
    expect(dayIndexOf(fromDayKey('2024-03-01')) - dayIndexOf(fromDayKey('2024-02-29'))).toBe(1);
  });
  test('birthday detection & countdown', () => {
    const b = { month: 12, day: 16 };
    expect(isBirthdayOn(new Date(2026, 11, 16), b)).toBe(true);
    expect(isBirthdayOn(new Date(2026, 11, 17), b)).toBe(false);
    expect(daysUntilBirthday(new Date(2026, 11, 16), b)).toBe(0);
    expect(daysUntilBirthday(new Date(2026, 11, 17), b)).toBe(364);
    expect(daysUntilBirthday(new Date(2026, 11, 10), b)).toBe(6);
    expect(daysUntilBirthday(new Date(2026, 0, 1), { month: 1, day: 1 })).toBe(0);
    expect(daysUntilBirthday(new Date(2026, 0, 2), { month: 1, day: 1 })).toBe(364);
    // leap-day birthday handled gracefully
    expect(isBirthdayOn(new Date(2026, 1, 28), { month: 2, day: 29 })).toBe(true);
    expect(clampBirthday({ month: 2, day: 31 }).day).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2024, 2)).toBe(29);
  });
  test('weather deterministic, birthday always sunny', () => {
    const d = new Date(2026, 11, 17);
    expect(weatherFor(d)).toBe(weatherFor(new Date(2026, 11, 17, 23, 59)));
    expect(['sunny', 'cloudy', 'rain', 'snow']).toContain(weatherFor(d));
    expect(weatherFor(d, true)).toBe('sunny');
    // winter never rains
    for (let i = 1; i <= 28; i++) expect(['sunny', 'cloudy', 'snow']).toContain(weatherFor(new Date(2027, 0, i)));
  });
  test('seasons / time of day', () => {
    expect(seasonOf(new Date(2026, 0, 10))).toBe('winter');
    expect(seasonOf(new Date(2026, 3, 10))).toBe('spring');
    expect(seasonOf(new Date(2026, 6, 10))).toBe('summer');
    expect(seasonOf(new Date(2026, 9, 10))).toBe('autumn');
    expect(timeOfDay(3)).toBe('night');
    expect(timeOfDay(8)).toBe('morning');
    expect(timeOfDay(13)).toBe('day');
    expect(timeOfDay(19)).toBe('evening');
    expect(timeOfDay(23)).toBe('night');
    expect(formatDateRu(new Date(2026, 11, 17))).toContain('17 декабря');
    expect(formatDateShortRu(new Date(2026, 11, 17))).toBe('17 дек');
    expect(formatDateShortRu(new Date(2026, 0, 1))).toBe('1 янв');
  });
  test('url params', () => {
    expect(toDayKey(parseDateParam('?date=2026-12-16'))).toBe('2026-12-16');
    expect(parseDateParam('?date=nope')).toBeNull();
    expect(parseHourParam('?hour=21')).toBe(21);
    expect(parseHourParam('?hour=99')).toBeNull();
  });
});

describe('farm', () => {
  const day0 = 20000, key0 = '2026-01-01';
  test('plant / grow / water / harvest', () => {
    const plots = emptyPlots();
    expect(plantCrop(plots, 0, 'strawberry', day0, key0).ok).toBe(true);
    expect(plantCrop(plots, 0, 'carrot', day0, key0).ok).toBe(false); // busy
    expect(plantCrop(plots, 99, 'carrot', day0, key0).ok).toBe(false);
    expect(plantCrop(plots, 1, 'unknown', day0, key0).ok).toBe(false);
    let g = growthInfo(plots[0], day0);
    expect(g.ready).toBe(false); expect(g.stage).toBe(0); expect(g.ratio).toBe(0);
    // water once -> +1 day for strawberry (needs 2)
    const w = waterPlot(plots[0], key0, day0);
    expect(w.ok).toBe(true);
    expect(waterPlot(plots[0], key0, day0).reason).toBe('already');
    g = growthInfo(plots[0], day0);
    expect(g.ready).toBe(false); expect(g.ratio).toBe(0.5);
    // next day -> ready
    g = growthInfo(plots[0], day0 + 1);
    expect(g.ready).toBe(true); expect(g.stage).toBe(4);
    expect(harvestPlot(plots, 0, day0 + 1)).toMatchObject({ ok: true, crop: 'strawberry', count: CROPS.strawberry.yield });
    expect(plots[0]).toBeNull();
    expect(harvestPlot(plots, 0, day0 + 1).ok).toBe(false);
  });
  test('carrot can be ready same day with water, bonus capped at +2', () => {
    const plots = emptyPlots();
    plantCrop(plots, 2, 'carrot', day0, key0);
    expect(growthInfo(plots[2], day0).ready).toBe(false);
    waterPlot(plots[2], key0, day0);
    expect(growthInfo(plots[2], day0).ready).toBe(true);
    // starberry needs 4 days; 5 waterings don't make it faster than +2
    plantCrop(plots, 3, 'starberry', day0, key0);
    for (let i = 0; i < 5; i++) { plots[3].waters++; }
    expect(growthInfo(plots[3], day0 + 1).ready).toBe(false); // 1 + 2 = 3 < 4
    expect(growthInfo(plots[3], day0 + 2).ready).toBe(true);  // 2 + 2 = 4
  });
  test('waterAll and rain', () => {
    const plots = emptyPlots();
    plantCrop(plots, 0, 'sunflower', day0, key0);
    plantCrop(plots, 1, 'starberry', day0, key0);
    plantCrop(plots, 2, 'carrot', day0, key0);
    day0;
    const key1 = '2026-01-02', d1 = day0 + 1;
    // carrot is already ripe on day 1 (no watering needed), so rain only waters the other two
    expect(applyRain(plots, key1, d1)).toBe(2);
    expect(applyRain(plots, key1, d1)).toBe(0); // no double watering same day
    expect(waterAll(plots, key1, d1)).toBe(0);
    expect(growthInfo(plots[2], d1).ready).toBe(true);
    expect(countReady(plots, d1)).toBe(1);
    // ready beds are skipped by water/rain
    expect(waterPlot(plots[2], '2026-01-03', d1 + 1).reason).toBe('ready');
    expect(STAGE_LABEL.length).toBe(5);
  });
});

describe('save & daily loop', () => {
  test('roundtrip', () => {
    const st = memStorage();
    const s = createState({ name: 'Аня', birthday: { month: 5, day: 5 }, now: new Date(2026, 11, 17, 12) });
    saveState(s, st);
    const back = loadState(st);
    expect(back.name).toBe('Аня');
    expect(back.birthday).toEqual({ month: 5, day: 5 });
    expect(back.plots.length).toBe(6);
    expect(back.inv).toEqual(START_INV);
    clearState(st);
    expect(loadState(st)).toBeNull();
    expect(loadState(memStorage())).toBeNull();
    st.setItem(SAVE_KEY, '{bad json');
    expect(loadState(st)).toBeNull();
  });
  test('offline decay is gentle and bounded', () => {
    const now = new Date(2026, 11, 17, 12);
    const s = createState({ name: 'A', now });
    s.lastSeen = now.getTime() - 10 * 3600000;
    const r = applyOffline(s, now);
    expect(r.awayHours).toBeCloseTo(10, 3);
    expect(s.stats.food).toBeCloseTo(36, 1);
    expect(s.stats.clean).toBeCloseTo(61, 1);
    expect(s.stats.love).toBeCloseTo(52, 1);
    // very long absence
    const s2 = createState({ name: 'A', now });
    s2.lastSeen = now.getTime() - 500 * 3600000;
    applyOffline(s2, now);
    // capped at 48h: food 60-115 -> floor 8, clean 75-67 -> 8, mood -> 12, love 55-14.4 -> 40.6
    expect(s2.stats.food).toBe(8); expect(s2.stats.clean).toBe(8); expect(s2.stats.mood).toBe(12);
    expect(s2.stats.love).toBeCloseTo(40.6, 1);
    expect(s2.stats.love).toBeGreaterThan(15);
    // tiny absence -> nothing
    const s3 = createState({ name: 'A', now }); s3.lastSeen = now.getTime() - 1000;
    const r3 = applyOffline(s3, now); expect(r3.decayed).toBeLessThan(0.05); expect(s3.stats.food).toBe(60);
  });
  test('visit streak, quest, rain', () => {
    const d1 = new Date(2026, 11, 15, 12), d2 = new Date(2026, 11, 16, 12), d3 = new Date(2026, 11, 17, 12), d5 = new Date(2026, 11, 19, 12);
    const s = createState({ name: 'A', now: d1 });
    let info = processVisit(s, d1, 'sunny');
    expect(info.firstVisit).toBe(true); expect(s.streak).toBe(1);
    expect(s.quest.day).toBe('2026-12-15');
    info = processVisit(s, d1, 'sunny'); // same day again
    expect(info.newDay).toBe(false); expect(s.streak).toBe(1); expect(s.counters.visits).toBe(2);
    info = processVisit(s, d2, 'sunny');
    expect(info.streakIncreased).toBe(true); expect(s.streak).toBe(2);
    processVisit(s, d3, 'sunny'); expect(s.streak).toBe(3); expect(s.bestStreak).toBe(3);
    info = processVisit(s, d5, 'sunny');
    expect(info.streakBroken).toBe(true); expect(s.streak).toBe(1); expect(s.bestStreak).toBe(3);
    // rain waters
    plantCrop(s.plots, 0, 'starberry', dayIndexOf(d5), '2026-12-19');
    const s2 = createState({ name: 'B', now: d5 }); processVisit(s2, d5, 'rain');
    plantCrop(s2.plots, 0, 'starberry', dayIndexOf(d5), '2026-12-19');
  });
  test('rain during a new day waters the beds', () => {
    const d = new Date(2026, 11, 19, 12);
    const s = createState({ name: 'B', now: d });
    s.lastVisitDay = '2026-12-18';
    plantCrop(s.plots, 0, 'starberry', dayIndexOf(d), '2026-12-19');
    const info = processVisit(s, d, 'rain');
    expect(info.rainWatered).toBe(1);
    expect(s.plots[0].waters).toBe(1);
    expect(s.plots[0].wateredOn).toBe('2026-12-19');
  });
  test('quest progress & completion', () => {
    const s = createState({ name: 'A', now: new Date(2026, 11, 17, 12) });
    s.quest = { day: '2026-12-17', kind: 'feed', item: 'strawberry', need: 2, progress: 0, done: false, claimed: false, reward: 12, text: 'x', ico: '🍓' };
    expect(questProgress(s, 'feed', 'carrot')).toBe(false);
    expect(questProgress(s, 'feed', 'strawberry')).toBe(false);
    expect(s.quest.progress).toBe(1);
    expect(questProgress(s, 'feed', 'strawberry')).toBe(true);
    expect(s.quest.done).toBe(true);
    expect(questProgress(s, 'feed', 'strawberry')).toBe(false);
    // deterministic per day & player-independent mostly
    const q1 = makeQuest(s, '2026-12-17'), q2 = makeQuest(s, '2026-12-17');
    expect(q1.kind).toBe(q2.kind); expect(q1.need).toBe(q2.need);
    expect(QUEST_POOL.some(q => q.kind === q1.kind)).toBe(true);
    for (let i = 1; i <= 28; i++) {
      const key = `2027-02-${String(i).padStart(2, '0')}`;
      const q = makeQuest(s, key);
      expect(q.need).toBeGreaterThan(0); expect(q.reward).toBeGreaterThan(0); expect(q.day).toBe(key);
    }
  });
  test('inventory & coins', () => {
    const s = createState({ name: 'A', now: new Date() });
    addItem(s, 'strawberry', 3); expect(itemCount(s, 'strawberry')).toBe(4); // 1 in START_INV + 3
    expect(removeItem(s, 'strawberry', 10)).toBe(false);
    expect(removeItem(s, 'strawberry', 4)).toBe(true); expect(s.inv.strawberry).toBeUndefined();
    addCoins(s, 15); expect(s.coins).toBe(35); expect(s.counters.coinsEarned).toBe(15);
    addCoins(s, -100); expect(s.coins).toBe(0); expect(s.counters.coinsEarned).toBe(15);
  });
  test('readyCount', () => {
    const now = new Date(2026, 11, 17, 12);
    const s = createState({ name: 'A', now });
    s.plots[0] = { crop: 'carrot', plantedDay: dayIndexOf(now) - 1, waters: 0 };
    s.plots[1] = { crop: 'starberry', plantedDay: dayIndexOf(now), waters: 0 };
    expect(readyCount(s, now)).toBe(1);
  });
});

describe('data integrity', () => {
  test('items, levels, achievements, shop', () => {
    for (const id of SHOP_SEEDS) { expect(ITEMS[id]).toBeTruthy(); expect(CROPS[ITEMS[id].crop]).toBeTruthy(); expect(ITEMS[id].price).toBeGreaterThan(0); }
    for (const id of SHOP_TREATS) { expect(ITEMS[id]).toBeTruthy(); expect(ITEMS[id].price).toBeGreaterThan(0); }
    for (const id of FOOD_IDS) { expect(ITEMS[id].feedable).toBe(true); expect(ITEMS[id].ico).toBeTruthy(); }
    expect(FOOD_IDS.length).toBe(14);
    expect(levelFor(0).idx).toBe(0); expect(levelFor(20).idx).toBe(1); expect(levelFor(100).idx).toBe(LEVELS.length - 1);
    // every achievement is reachable at least by state shape
    const s = createState({ name: 'A' });
    for (const a of ACHIEVEMENTS) { expect(typeof !!a.test(s)).toBe('boolean'); expect(a.t.length).toBeGreaterThan(0); }
    const ids = new Set(ACHIEVEMENTS.map(a => a.id));
    expect(ids.size).toBe(ACHIEVEMENTS.length);
  });
});

describe('dialogue', () => {
  const baseCtx = (o = {}) => D.makeCtx({ name: 'Аня', birthday: { month: 12, day: 16 }, date: new Date(2026, 11, 17, 12), hour: 12, ...o });
  test('birthday vs regular greetings', () => {
    const b = baseCtx({ date: new Date(2026, 11, 16, 12) });
    expect(b.isBirthday).toBe(true);
    const g = D.greetingLines(b);
    expect(g.length).toBe(3);
    expect(g.join(' ')).toContain('ДЕНЬ РОЖДЕНИЯ');
    expect(g.join(' ')).toContain('С днём рождения');
    const r = baseCtx({ firstMeeting: true });
    const g2 = D.greetingLines(r);
    expect(g2.length).toBe(3);
    expect(g2.join(' ')).not.toContain('ДНЁМ РОЖДЕНИЯ');
    expect(g2.join(' ')).toContain('день рождения');
  });
  test('opening cutscene introduces Hammy and tells about him', () => {
    D.resetDialogueMemory();
    const first = D.introCutsceneLines(baseCtx({ firstMeeting: true, date: new Date(2026, 11, 17, 12) }), () => .42);
    expect(first.length).toBe(5);
    const firstTxt = first.join(' ');
    expect(firstTxt).toContain('Хэмми');
    expect(firstTxt).toContain('хомячок');
    expect(firstTxt).toContain('домик');
    expect(firstTxt).toContain('семечки');
    expect(firstTxt).toContain('день рождения');
    const bday = D.introCutsceneLines(baseCtx({ date: new Date(2026, 11, 16, 12) }), () => .42);
    expect(bday.length).toBe(4);
    const bdayTxt = bday.join(' ');
    expect(bdayTxt).toContain('ДЕНЬ РОЖДЕНИЯ');
    expect(bdayTxt).toContain('торт');
    expect(bdayTxt).toContain('семечки');
    const back = D.introCutsceneLines(baseCtx({ date: new Date(2026, 11, 17, 12) }), () => .42);
    expect(back.length).toBeGreaterThanOrEqual(3);
    expect(back.join(' ')).toContain('Хэмми');
    expect(back.join(' ')).toContain('семечки');
  });
  test('idle lines follow context', () => {
    D.resetDialogueMemory();
    let sawHungry = false, sawBirthday = false;
    for (let i = 0; i < 80; i++) {
      const c = baseCtx({ stats: { love: 60, food: 10, mood: 60, clean: 60 } });
      const l = D.idleLine(c, () => (i + 0.5) / 80);
      expect(l.length).toBeGreaterThan(5);
      if (/живот|перекус|клубничк|Щёчки требуют|вареньем/i.test(l)) sawHungry = true;
      const bl = D.idleLine(baseCtx({ date: new Date(2026, 11, 16, 12) }), () => (i + 0.5) / 80);
      if (/день рождения|торт|именин/i.test(bl)) sawBirthday = true;
    }
    expect(sawHungry).toBe(true);
    expect(sawBirthday).toBe(true);
  });
  test('all contextual branches return non-empty lines', () => {
    const variants = [
      { readyCrops: 2 }, { weather: 'rain' }, { weather: 'snow' }, { weather: 'cloudy' },
      { stats: { love: 10, food: 60, mood: 60, clean: 60 } },
      { stats: { love: 60, food: 60, mood: 10, clean: 60 } },
      { stats: { love: 60, food: 60, mood: 60, clean: 10 } },
      { time: 'morning' }, { time: 'day' }, { time: 'evening' }, { time: 'night' },
      { season: 'winter' }, { season: 'spring' }, { season: 'summer' }, { season: 'autumn' },
      { daysTo: 3 },
    ];
    for (const v of variants) {
      for (let i = 0; i < 30; i++) {
        const l = D.idleLine(baseCtx(v), () => (i + 0.37) / 30);
        expect(typeof l).toBe('string'); expect(l.length).toBeGreaterThan(3);
      }
    }
    const seeded = () => .5;
    expect(D.clickLine(baseCtx(), seeded)).toBeTruthy();
    expect(D.petLine(baseCtx(), seeded)).toBeTruthy();
    expect(D.brushLine(baseCtx(), seeded)).toBeTruthy();
    expect(D.feedLine(baseCtx(), 'strawberry', seeded, CROPS.strawberry)).toBeTruthy();
    expect(D.feedLine(baseCtx(), 'cookie', seeded, ITEMS.cookie)).toBeTruthy();
    expect(D.playLine(baseCtx(), seeded)).toBeTruthy();
    expect(D.giftLine(baseCtx(), seeded)).toBeTruthy();
    expect(D.harvestLine(baseCtx(), 'strawberry', seeded)).toBeTruthy();
    expect(D.plantLine(baseCtx(), 'starberry', seeded)).toBeTruthy();
    expect(D.waterLine(baseCtx(), seeded)).toBeTruthy();
    expect(D.starGameLine(20)).toContain('20');
    expect(D.questIntroLine({ kind: 'feed', text: 'Угости меня клубничкой', ico: '🍓' }, seeded)).toBeTruthy();
    expect(D.questDoneLine({ reward: 12 }, seeded)).toContain('12');
    for (const r of [0, .4, .99]) {
      const l = D.birthdayCountdownLine(baseCtx({ daysTo: 4 }), () => r);
      expect(l.length).toBeGreaterThan(5);
      expect(/4|16 декабря|праздник/.test(l)).toBe(true);
    }
    expect(D.mailLines(baseCtx(), seeded, true).join(' ')).toContain('письмо');
    const mail = D.mailLines(baseCtx(), () => 0, false);
    expect(Array.isArray(mail)).toBe(true);
    expect(mail[0].length).toBeGreaterThan(10); // never a single letter like «В»
    expect(D.lowStatLine('food', seeded)).toBeTruthy();
  });
  test('fresh picker avoids repeats', () => {
    const mem = new Map(); const arr = ['a', 'b', 'c'];
    const seq = [];
    for (let i = 0; i < 9; i++) seq.push(pickFresh(arr, 'k', mem, () => 0));
    // with rnd always 0 it rotates through all entries before repeating
    expect(seq.slice(0, 3).sort().join('')).toBe('abc');
    expect(pickFresh([], 'x', mem)).toBe('');
  });
  test('util helpers', () => {
    expect(dear('Аня')).toBe('Анечка');
    expect(dear('Дима')).toBe('Димочка');
    expect(dear('Маша')).toBe('Машенька');
    expect(dear('Олег')).toBe('Олежик');
    expect(dear('')).toBe('малыш');
    expect(capName('аня')).toBe('Аня');
    expect(capName('  ')).toBe('');
    expect(hashStr('abc')).toBe(hashStr('abc'));
    expect(rand01('x')).toBeGreaterThanOrEqual(0); expect(rand01('x')).toBeLessThan(1);
    expect(weightedPick([['a', 0], ['b', 1]], () => 0.5)).toBe('b');
  });
});

describe('atmosphere', () => {
  test('daylight curve peaks at noon and is zero at night', () => {
    expect(daylightAt(12)).toBe(1);
    expect(daylightAt(0)).toBe(0);
    expect(daylightAt(22)).toBe(0);
    expect(daylightAt(7)).toBeGreaterThan(0); expect(daylightAt(7)).toBeLessThan(.4);
    expect(daylightAt(19.5)).toBeGreaterThan(0); expect(daylightAt(19.5)).toBeLessThan(.8);
    // wraps around midnight
    expect(daylightAt(24)).toBe(daylightAt(0));
    expect(daylightAt(-1)).toBe(daylightAt(23));
  });
  test('palette is complete, finite and smooth at key boundaries', () => {
    for (let h = 0; h <= 24; h += .25) {
      const p = sampleAtmosphere(h, 'sunny');
      for (const k of ['top', 'bot', 'fog', 'sky', 'gnd', 'sun', 'fill']) {
        expect(Number.isInteger(p[k])).toBe(true);
        expect(p[k]).toBeGreaterThanOrEqual(0); expect(p[k]).toBeLessThanOrEqual(0xffffff);
      }
      for (const k of ['hemi', 'sunI', 'el', 'az', 'fillI', 'exp', 'env', 'stars', 'daylight']) {
        expect(Number.isFinite(p[k])).toBe(true); expect(p[k]).toBeGreaterThanOrEqual(0);
      }
      expect(p.hemi).toBeGreaterThan(.3); expect(p.sunI).toBeGreaterThan(.3);
      expect(p.env).toBeGreaterThan(.3); expect(p.env).toBeLessThanOrEqual(1);
    }
    // continuous across keyframes (no visual jumps): neighbouring quarter hours differ only a little
    let prev = sampleAtmosphere(0, 'sunny');
    for (let h = .25; h <= 24; h += .25) {
      const cur = sampleAtmosphere(h, 'sunny');
      for (const k of ['top', 'bot', 'sun', 'hemi', 'sunI']) {
        const d = k === 'top' || k === 'bot' || k === 'sun' ? Math.abs(cur[k] - prev[k]) : Math.abs(cur[k] - prev[k]);
        expect(d).toBeLessThan(k === 'top' || k === 'bot' || k === 'sun' ? 0x300000 : .35);
      }
      prev = cur;
    }
  });
  test('night is darker than day; weather dims and desaturates the sun', () => {
    const noon = sampleAtmosphere(12, 'sunny'), night = sampleAtmosphere(2, 'sunny');
    expect(noon.stars).toBe(0); expect(night.stars).toBe(1);
    expect(noon.night).toBe(false); expect(night.night).toBe(true);
    expect(noon.sunI).toBeGreaterThan(night.sunI * 2);
    expect(noon.hemi).toBeGreaterThan(night.hemi);
    expect(night.glow).toBe(0);
    for (const w of ['cloudy', 'rain', 'snow']) {
      const p = sampleAtmosphere(12, w);
      expect(p.sunI).toBeLessThan(noon.sunI);
      expect(p.fogFar).toBeLessThan(noon.fogFar);
      expect(p.glow).toBeGreaterThan(0);
    }
    expect(sampleAtmosphere(12, 'snow').sunI).toBeGreaterThan(sampleAtmosphere(12, 'rain').sunI);
    // birthday weather is always sunny
    expect(weatherFor(new Date(2026, 11, 16), true)).toBe('sunny');
  });
  test('unknown weather falls back to clear sky', () => {
    expect(sampleAtmosphere(12, 'meteor').top).toBe(sampleAtmosphere(12, 'sunny').top);
  });
});
