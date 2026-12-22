import { describe, test, expect } from 'bun:test';
import {
  DAY_START, START_MIN, NIGHT_START, EVENING_MIN, DAY_MINUTES, MIN_PER_SEC,
  createClock, normMins, advanceClock, advanceGameMinutes, sleepClock, clockHour, clockHHMM,
  clockPart, clockTimeOfDay, reachedMinute, isSleepTime, gameDateFor, startDateKey, gameDayLabel,
} from '../clock.js';
import {
  FRIEND_SPOTS, WANDER_SPOTS, WALK_R, ISLAND_R, HOME, RUG, RUG_Y, GROUND_Y, CAKE_Y, TABLE,
  DECOR_LANTERNS, DECOR_FLOWERBEDS, FORAGE_SPOTS, LANTERNS, MAILBOX, HOUSE, SOLIDS,
  groundHeightAt, hitsSolid, validateLayout, pathStones,
} from '../layout.js';
import {
  BODY, HEAD, FEET, FEET_Y, EYES, MUZZLE, NOSE, MOUTH, CHEEKS, BLUSH, EARS, PAWS, TAIL,
  FEATURE_REACH, ellipsoidFrontZ, headSurfaceZ, bodySurfaceZ,
} from '../hamsterMath.js';
import {
  STORY_DAYS, CHAPTERS, FRIENDS, chapterForDay, isStoryDay, sceneFor, sceneKey, chapterQuest,
  realBirthdayScene, sandboxScene, findChoice, applyEffect, validateStory,
} from '../story.js';
import {
  createState, loadState, saveState, clearState, processVisit, questProgress,
  addItem, addCoins, itemCount, SAVE_KEY, LEGACY_KEYS,
  ensureForageDay, isForageTaken, takeForage, forageRemaining,
} from '../save.js';
import {
  ITEMS, CROPS, FOOD_IDS, COOK_RECIPES, GATHER_SPOTS, DECOR_SHOP, HOUSE_SHOP, SHOP_SEEDS,
  ACHIEVEMENTS, MOODLETS, PLOT_COUNT,
} from '../data.js';
import { toDayKey, fromDayKey, dayIndexOf } from '../dates.js';

function memStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
}

describe('clock (game time independent from real time)', () => {
  test('constants and fresh clock', () => {
    expect(DAY_START).toBe(420);
    expect(START_MIN).toBe(480);
    expect(NIGHT_START).toBe(1320);
    expect(EVENING_MIN).toBe(1200);
    expect(DAY_MINUTES).toBe(1440);
    expect(MIN_PER_SEC).toBe(3);
    const c = createClock();
    expect(c).toEqual({ day: 1, mins: 480 });
    expect(clockHour(c)).toBe(8);
    expect(clockHHMM(c)).toBe('08:00');
    expect(gameDayLabel({ clock: c })).toBe('День 1');
  });

  test('advanceClock converts real seconds at MIN_PER_SEC and wraps days', () => {
    const c = createClock();
    const r = advanceClock(c, 60); // 60 real seconds = 180 game minutes = 3 h
    expect(c.mins).toBe(480 + 180);
    expect(r.from).toBe(480);
    expect(r.to).toBe(660);
    expect(r.days).toBe(0);
    expect(r.wrapped).toBe(false);
    // wrap past midnight
    c.mins = 23 * 60;
    const r2 = advanceClock(c, 60); // +180 → 02:00 next day
    expect(c.day).toBe(2);
    expect(c.mins).toBe(120);
    expect(r2.days).toBe(1);
    expect(r2.wrapped).toBe(true);
    expect(normMins(-15)).toBe(1425);
  });

  test('advanceGameMinutes can jump to triggers', () => {
    const c = createClock();
    const r = advanceGameMinutes(c, 240); // 08:00 → 12:00
    expect(c.mins).toBe(720);
    expect(r.to).toBe(720);
    advanceGameMinutes(c, 480); // → 20:00
    expect(c.mins).toBe(1200);
    expect(isSleepTime(c)).toBe(false);
    advanceGameMinutes(c, 120); // → 22:00
    expect(c.mins).toBe(1320);
    expect(isSleepTime(c)).toBe(true);
  });

  test('reachedMinute detects crossing (and wrapping)', () => {
    expect(reachedMinute(700, 730, 720)).toBe(true);
    expect(reachedMinute(720, 740, 720)).toBe(false);
    expect(reachedMinute(710, 715, 720)).toBe(false);
    expect(reachedMinute(1190, 1210, 1200)).toBe(true);
    // wrapping over midnight: 23:50 → 00:30 crosses 00:05 but not 12:00
    expect(reachedMinute(1430, 30, 5)).toBe(true);
    expect(reachedMinute(1430, 30, 0)).toBe(true);
    expect(reachedMinute(1430, 30, 720)).toBe(false);
    expect(reachedMinute(100, 200, 720)).toBe(false);
  });

  test('sleepClock jumps to 07:00 of the next game day', () => {
    const c = { day: 1, mins: 1320 };
    const r = sleepClock(c);
    expect(c.day).toBe(2);
    expect(c.mins).toBe(DAY_START);
    expect(r.skippedMinutes).toBe((DAY_MINUTES - 1320) + DAY_START);
    // sleeping early also lands on 07:00 next day
    const c2 = { day: 4, mins: 600 };
    sleepClock(c2);
    expect(c2.day).toBe(5);
    expect(c2.mins).toBe(DAY_START);
  });

  test('gameDateFor anchors game day N on baseDate + (N-1)', () => {
    const c = { day: 1, mins: 480 };
    expect(toDayKey(gameDateFor(c, '2026-12-16'))).toBe('2026-12-16');
    c.day = 3;
    const d = gameDateFor(c, '2026-12-16');
    expect(toDayKey(d)).toBe('2026-12-18');
    expect(d.getHours()).toBe(8);
    // crosses month boundary
    c.day = 20;
    expect(toDayKey(gameDateFor(c, '2026-12-16'))).toBe('2027-01-04');
    // startDateKey
    expect(startDateKey(new Date(2026, 11, 17, 23, 50))).toBe('2026-12-17');
    // game clock never reads the real time
    const c3 = { day: 2, mins: 1250 };
    expect(toDayKey(gameDateFor(c3, '2026-12-16'))).toBe('2026-12-17');
    expect(clockHHMM(c3)).toBe('20:50');
    expect(clockPart(c3)).toBe('evening');
    expect(clockPart({ mins: 60 })).toBe('night');
    expect(clockTimeOfDay({ mins: 720 })).toBeDefined();
  });
});

describe('layout (spacious diorama without intersections)', () => {
  test('validateLayout reports no overlaps and valid placement', () => {
    const v = validateLayout();
    expect(v.ok).toBe(true);
    expect(v.overlaps).toEqual([]);
    expect(v.outside).toEqual([]);
    expect(v.blockedStones).toEqual([]);
    expect(v.friendBlocked).toEqual([]);
    expect(v.wanderBlocked).toEqual([]);
    expect(v.decorBad).toBe(0);
    expect(v.forageBad).toEqual([]);
    expect(v.forageDup).toBe(0);
  });

  test('ground heights: rug / rings / grass; cake sits on the table', () => {
    expect(RUG_Y).toBeGreaterThan(GROUND_Y);
    expect(groundHeightAt(0, 0)).toBe(RUG_Y);
    expect(groundHeightAt(0, 0)).toBe(HOME.y); // home is on the rug
    expect(groundHeightAt(2.0, 0)).toBe(0.564);
    expect(groundHeightAt(2.4, 0)).toBe(0.532);
    expect(groundHeightAt(6, 6)).toBe(GROUND_Y);
    // the rug's outer ring is still above the grass
    expect(groundHeightAt(RUG.r, 0)).toBeGreaterThan(GROUND_Y);
    // cake is no longer buried in the table: CAKE_Y above ground and table is a solid
    expect(CAKE_Y).toBeGreaterThan(GROUND_Y + .6);
    expect(hitsSolid(TABLE.x, TABLE.z, 0)).toBe(true);
  });

  test('friend spots: one per meadow friend, walkable, not on solids', () => {
    expect(Object.keys(FRIEND_SPOTS).sort()).toEqual(['hryunik', 'misha', 'pryg', 'romashka', 'tisha', 'ulya']);
    expect(Object.keys(FRIEND_SPOTS).every(k => !!FRIENDS[k])).toBe(true);
    for (const f of Object.values(FRIEND_SPOTS)) {
      expect(hitsSolid(f.x, f.z, 0.35)).toBe(false);
      expect(Math.hypot(f.x, f.z)).toBeLessThanOrEqual(WALK_R);
    }
    expect(FRIEND_SPOTS.hryunik).toBeTruthy(); // Хрюник lives in the meadow
  });

  test('wander spots and path stones clear solids', () => {
    expect(WANDER_SPOTS.length).toBeGreaterThan(6);
    for (const w of WANDER_SPOTS) {
      expect(hitsSolid(w.x, w.z, 0.2)).toBe(false);
      expect(Math.hypot(w.x, w.z)).toBeLessThan(WALK_R);
    }
    for (const p of pathStones()) expect(hitsSolid(p.x, p.z, 0)).toBe(false);
    expect(pathStones().length).toBeGreaterThan(20);
  });

  test('lanterns line the approaches without close pairs, mailbox is by the cottage', () => {
    expect(LANTERNS.length).toBe(6);
    for (let i = 0; i < LANTERNS.length; i++) {
      for (let j = i + 1; j < LANTERNS.length; j++) {
        expect(Math.hypot(LANTERNS[i].x - LANTERNS[j].x, LANTERNS[i].z - LANTERNS[j].z)).toBeGreaterThan(1.5);
      }
      expect(SOLIDS.some(s => s.kind !== 'lantern' && Math.hypot(s.x - LANTERNS[i].x, s.z - LANTERNS[i].z) < s.r)).toBe(false);
    }
    expect(Math.hypot(MAILBOX.x - HOUSE.x, MAILBOX.z - HOUSE.z)).toBeLessThan(4);
    expect(hitsSolid(MAILBOX.x, MAILBOX.z, 0)).toBe(true);
  });

  test('decor slots exist for the decor shop (4 + 4)', () => {
    expect(DECOR_LANTERNS.length).toBe(4);
    expect(DECOR_FLOWERBEDS.length).toBe(4);
    for (const d of [...DECOR_LANTERNS, ...DECOR_FLOWERBEDS]) {
      expect(Math.hypot(d.x, d.z)).toBeLessThan(ISLAND_R);
      expect(hitsSolid(d.x, d.z, 0)).toBe(false);
    }
  });
});

describe('hamster rig math (feet on ground, features not buried)', () => {
  test('body / head / feet invariants', () => {
    expect(BODY.ry * 2).toBeCloseTo(0.84, 3); // chibi v4 proportions
    const bottom = BODY.y - BODY.ry, top = BODY.y + BODY.ry;
    expect(bottom).toBeGreaterThan(0);
    expect(top).toBeLessThan(HEAD.y); // head overlaps body a bit
    expect(HEAD.y + HEAD.ry).toBeGreaterThan(HEAD.y);
    // feet: bottom touches exactly y = 0
    expect(FEET_Y - 0.075).toBeCloseTo(0, 6);
    expect(FEET.every(f => f.y === FEET_Y)).toBe(true);
    // tail behind the body: its back end sticks out past the body's back
    expect(TAIL.z).toBeLessThan(0);
    expect(TAIL.z - FEATURE_REACH.tailBack).toBeLessThan(-BODY.rz);
  });

  test('eyes, muzzle, nose, mouth, blush sit proud of the head surface', () => {
    for (const e of EYES) {
      const surf = headSurfaceZ(e.x, e.y);
      expect(e.z + FEATURE_REACH.eyeFront).toBeGreaterThan(surf * 0.55);
      expect(e.z).toBeGreaterThan(0.3);
      expect(e.z).toBeLessThanOrEqual(surf + 0.05);
    }
    // muzzle / nose / mouth are in front of the head center plane
    const mz = headSurfaceZ(MUZZLE.x, MUZZLE.y);
    expect(MUZZLE.z).toBeGreaterThan(0.3);
    expect(mz).toBeGreaterThan(0.3);
    expect(NOSE.z).toBeGreaterThan(MUZZLE.z);
    expect(MOUTH.z).toBeGreaterThan(headSurfaceZ(MOUTH.x, MOUTH.y));
    expect(MOUTH.y).toBeLessThan(NOSE.y);
    expect(NOSE.z - FEATURE_REACH.noseFront).toBeGreaterThan(0.3);
    for (const c of CHEEKS) expect(c.z).toBeGreaterThan(0.2);
    for (const b of BLUSH) expect(b.z).toBeGreaterThan(0.25);
    // ellipsoid surface helpers
    expect(ellipsoidFrontZ(HEAD, 0, 0)).toBeCloseTo(HEAD.rz, 5);
    expect(headSurfaceZ(0, 0)).toBeCloseTo(HEAD.rz, 5);
    expect(bodySurfaceZ(0, BODY.y)).toBeCloseTo(BODY.rz, 5);
    expect(headSurfaceZ(HEAD.rx + 1, 0)).toBe(0);
  });

  test('paws and tail are outside the body volume (not sunk inside)', () => {
    for (const p of PAWS) {
      const inside = Math.pow(p.x / BODY.rx, 2) + Math.pow((p.y - BODY.y) / BODY.ry, 2) + Math.pow(p.z / BODY.rz, 2);
      // paw center may graze the body but its front half sticks out
      expect(inside).toBeGreaterThan(0.55);
      expect(p.z).toBeGreaterThan(0.25);
    }
    expect(TAIL.z).toBeLessThan(-0.5);
    // ears on top of the head
    for (const e of EARS) {
      expect(e.y).toBeGreaterThan(0.3);
      expect(headSurfaceZ(e.x, e.y)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('story: 10 cozy days with visual-novel scenes and Хрюник', () => {
  test('structure validates, longer than 6 days', () => {
    const v = validateStory();
    expect(v.errors).toEqual([]);
    expect(v.ok).toBe(true);
    expect(STORY_DAYS).toBe(10);
    expect(CHAPTERS.length).toBe(10);
    expect(CHAPTERS.length).toBeGreaterThan(6);
    expect(FRIENDS.hryunik.name).toBe('Хрюник');
    expect(FRIENDS.hryunik.ico).toBe('🐷');
    for (const name of ['misha', 'tisha', 'pryg', 'romashka', 'ulya']) expect(FRIENDS[name]).toBeTruthy();
  });

  test('every day has a task and each chapter has a friend or slots', () => {
    for (let d = 1; d <= STORY_DAYS; d++) {
      const ch = chapterForDay(d);
      expect(ch.day).toBe(d);
      expect(ch.title.length).toBeGreaterThan(2);
      expect(ch.task.kind).toBeTruthy();
      expect(ch.task.need).toBeGreaterThan(0);
      expect(ch.reward.coins).toBeGreaterThan(0);
      expect(isStoryDay(d)).toBe(true);
      const slots = ['morning', 'noon', 'evening'].filter(sl => ch[sl]);
      expect(slots.length).toBeGreaterThanOrEqual(2);
      expect(ch.evening).toBeTruthy();
      expect(ch.morning || ch.noon).toBeTruthy();
      for (const met of ch.met || []) expect(FRIEND_SPOTS[met]).toBeTruthy();
    }
    expect(isStoryDay(0)).toBe(false);
    expect(isStoryDay(11)).toBe(false);
    expect(chapterForDay(11).day).toBe(10);
    expect(sceneFor(11, 'morning')).toBeNull();
    expect(sceneFor(0, 'morning')).toBeNull();
    // every chapter must meet at least one friend
    for (const ch of CHAPTERS) expect((ch.met || []).length).toBeGreaterThan(0);
  });

  test('Хрюник appears on day 1 and the whole story', () => {
    const withHryunik = CHAPTERS.filter(ch => (ch.met || []).includes('hryunik') || ['morning', 'noon', 'evening'].some(sl => (ch[sl]?.lines || []).some(l => l.who === 'hryunik') || (ch[sl]?.choices || []).some(c => c.reply.some(l => l.who === 'hryunik'))));
    expect(withHryunik.length).toBeGreaterThanOrEqual(8);
    expect(CHAPTERS[0].morning.lines.some(l => l.who === 'hryunik')).toBe(true);
  });

  test('choices: day 7 lets the player pick the house', () => {
    const ch7 = chapterForDay(7);
    const sc = ch7.morning;
    expect(sc.choices.map(c => c.id)).toEqual(['strawberry', 'classic']);
    const s = createState({ name: 'A' });
    const before = s.coins;
    applyEffect(s, findChoice(sc, 'classic').effect);
    expect(s.coins).toBe(before + 60);
    expect(s.houseOwned.strawberry).toBe(false);
    expect(s.flags.classicLover).toBe(true);
    // strawberry choice owns & moves into the strawberry house
    const s2 = createState({ name: 'B' });
    applyEffect(s2, findChoice(sc, 'strawberry').effect);
    expect(s2.house).toBe('strawberry');
    expect(s2.houseOwned.strawberry).toBe(true);
    expect(s2.stats.love).toBeGreaterThan(55);
  });

  test('applyEffect: coins, love, mood, items, flags', () => {
    const s = createState({ name: 'A' });
    const sum = applyEffect(s, { coins: 15, love: 4, mood: 6, items: [['seed_carrot', 2]], flag: { testFlag: true } });
    expect(sum.coins).toBe(15);
    expect(s.coins).toBe(35);
    expect(s.stats.love).toBe(59);
    expect(s.stats.mood).toBe(76);
    expect(itemCount(s, 'seed_carrot')).toBe(3); // 1 starter + 2
    expect(s.flags.testFlag).toBe(true);
    // love clamps at 100
    applyEffect(s, { love: 999 });
    expect(s.stats.love).toBe(100);
    // empty effect is safe
    expect(applyEffect(null, { coins: 5 }).coins).toBe(0);
  });

  test('chapterQuest / scenes / real birthday / sandbox helpers', () => {
    const ch1 = chapterForDay(1);
    const q = chapterQuest(ch1, '2026-12-16');
    expect(q).toMatchObject({ day: '2026-12-16', kind: ch1.task.kind, need: ch1.task.need, done: false, claimed: false, story: true, chapter: 1 });
    expect(q.reward).toBe(ch1.task.reward);
    expect(chapterQuest(null, 'x')).toBeNull();
    // keys are unique per day/slot
    expect(sceneKey(3, 'noon')).toBe('3:noon');
    const rb = realBirthdayScene('Вероника');
    expect(rb.id).toBe('real-birthday');
    expect(rb.lines.some(l => l.text.includes('Вероника'))).toBe(true);
    expect(rb.lines[rb.lines.length - 1].text).toContain('С днём рождения');
    expect(rb.choices).toBeUndefined();
    const sm = sandboxScene(11, 'morning', 'Вероника');
    const se = sandboxScene(11, 'evening', 'Вероника');
    expect(sm.lines.length).toBeGreaterThan(1);
    expect(se.lines.length).toBeGreaterThan(1);
    expect(sandboxScene(11, 'noon', 'Вероника')).toBeNull();
  });
});

describe('save v4: clock, story, house, decor, album + legacy migration', () => {
  test('fresh state shape', () => {
    const now = new Date(2026, 11, 17, 14, 30);
    const s = createState({ name: 'Вероника', birthday: { month: 12, day: 16 }, now });
    expect(s.v).toBe(4);
    expect(s.baseDate).toBe('2026-12-17');
    expect(s.clock).toEqual({ day: 1, mins: 480 });
    expect(s.story).toEqual({ played: {}, met: {}, done: false, choices: {} });
    expect(s.house).toBe('classic');
    expect(s.houseOwned).toEqual({ classic: true, strawberry: false });
    expect(s.decor).toEqual({ lanterns: 0, flowerbeds: 0 });
    expect(s.album).toEqual([]);
    expect(s.gatherDay).toBeNull();
    expect(s.forageDay).toBeNull();
    expect(s.forageTaken).toEqual([]);
    expect(s.realBdayGreeted).toBeNull();
    for (const k of ['cook', 'fish', 'gather', 'decor', 'chapters', 'sleeps', 'storyDays']) expect(s.counters[k]).toBe(0);
    // explicit baseDate wins
    const s2 = createState({ name: 'A', now, baseDate: '2026-12-16' });
    expect(s2.baseDate).toBe('2026-12-16');
    expect(s2.clock.day).toBe(1);
  });

  test('roundtrip keeps game clock and story fields', () => {
    const st = memStorage();
    const s = createState({ name: 'A', now: new Date(2026, 11, 17, 12) });
    s.clock = { day: 4, mins: 1100 };
    s.story.played['1:morning'] = true;
    s.story.met.hryunik = true;
    s.story.choices['d2-morning'] = 'a';
    s.house = 'strawberry';
    s.houseOwned.strawberry = true;
    s.decor.lanterns = 2; s.decor.flowerbeds = 1;
    s.album.push({ day: '2026-12-20', gameDay: 4, cap: 'тест', src: 'data:image/jpeg;base64,xx' });
    s.gatherDay = '2026-12-20';
    s.counters.cook = 3;
    expect(saveState(s, st, 12345)).toBe(true);
    const l = loadState(st);
    expect(l.clock).toEqual({ day: 4, mins: 1100 });
    expect(l.story.played['1:morning']).toBe(true);
    expect(l.story.met.hryunik).toBe(true);
    expect(l.story.choices['d2-morning']).toBe('a');
    expect(l.house).toBe('strawberry');
    expect(l.decor).toEqual({ lanterns: 2, flowerbeds: 1 });
    expect(l.album.length).toBe(1);
    expect(l.gatherDay).toBe('2026-12-20');
    expect(l.counters.cook).toBe(3);
    expect(SAVE_KEY).toBe('hammy-birthday-world-v4');
  });

  test('legacy v3 save migrates (flags, fresh clock, story defaults)', () => {
    const st = memStorage();
    const v3 = {
      v: 3, name: 'Старый', birthday: { month: 12, day: 16 }, createdAt: Date.now(),
      stats: { love: 70, food: 50, mood: 60, clean: 65 }, coins: 123, inv: { strawberry: 3 },
      plots: [null, null, null, null, null, null], counters: { pet: 7, harvest: 2 }, flags: { metIntro: true },
    };
    st.setItem(LEGACY_KEYS[0], JSON.stringify(v3));
    const l = loadState(st, new Date(2026, 11, 17, 12));
    expect(l).toBeTruthy();
    expect(l.v).toBe(4);
    expect(l.name).toBe('Старый');
    expect(l.coins).toBe(123);
    expect(l.flags.migratedV3).toBe(true);
    expect(l.flags.metIntro).toBe(true);
    expect(l.clock).toEqual({ day: 1, mins: 480 }); // fresh game clock on day 1
    expect(l.story).toEqual({ played: {}, met: {}, done: false, choices: {} });
    expect(l.house).toBe('classic');
    expect(l.counters.pet).toBe(7);
    expect(l.counters.cook).toBe(0);
    // saving writes under the v4 key
    saveState(l, st);
    expect(st.getItem(SAVE_KEY)).toBeTruthy();
    // clearState removes v4 AND legacy v3 saves (full reset, nothing resurrects after reload)
    clearState(st);
    expect(st.getItem(SAVE_KEY)).toBeNull();
    expect(st.getItem(LEGACY_KEYS[0])).toBeNull();
    expect(loadState(st, new Date(2026, 11, 17, 12))).toBeNull();
  });

  test('story quest feed with item vs any food', () => {
    const s = createState({ name: 'A' });
    s.quest = { day: '2026-12-17', kind: 'feed', item: 'strawberry', need: 2, progress: 0, done: false, claimed: false, reward: 10 };
    expect(questProgress(s, 'feed', 'cookie')).toBe(false);
    expect(s.quest.progress).toBe(0);
    expect(questProgress(s, 'feed', 'strawberry')).toBe(false);
    expect(s.quest.progress).toBe(1);
    expect(questProgress(s, 'feed', 'strawberry')).toBe(true);
    expect(s.quest.done).toBe(true);
    expect(questProgress(s, 'feed', 'strawberry')).toBe(false);
    // story quest with item: null accepts any food
    s.quest = { day: '2026-12-17', kind: 'feed', item: null, need: 1, progress: 0, done: false, claimed: false, reward: 10 };
    expect(questProgress(s, 'feed', 'cookie')).toBe(true);
  });

  test('processVisit works off the game date and refreshes streaks/quests', () => {
    const s = createState({ name: 'A', now: new Date(2026, 11, 16, 10) });
    const i1 = processVisit(s, new Date(2026, 11, 16, 10), 'sunny');
    expect(i1.firstVisit).toBe(true);
    expect(s.streak).toBe(1);
    expect(s.quest.day).toBe('2026-12-16');
    const i2 = processVisit(s, new Date(2026, 11, 17, 10), 'sunny');
    expect(i2.newDay).toBe(true);
    expect(i2.streakIncreased).toBe(true);
    expect(s.streak).toBe(2);
    expect(i2.newQuest).toBe(true);
    expect(s.quest.day).toBe('2026-12-17');
    // same day again: no new day, quest kept
    s.quest = { day: '2026-12-17', kind: 'cook', item: null, need: 1, progress: 0, done: false, claimed: false, reward: 10 };
    const i3 = processVisit(s, new Date(2026, 11, 17, 18), 'sunny');
    expect(i3.newDay).toBe(false);
    expect(i3.newQuest).toBe(false);
    expect(s.quest.kind).toBe('cook');
  });
});

describe('v4 content: extras, recipes, gather, decor, house', () => {
  test('items and food ids include the new extras', () => {
    for (const id of ['fish', 'goldfish', 'berry', 'mushroom', 'clover', 'jam', 'salad', 'pie']) {
      expect(ITEMS[id]).toBeTruthy();
      expect(ITEMS[id].feedable).toBe(true);
      expect(FOOD_IDS).toContain(id);
    }
    expect(FOOD_IDS.length).toBe(14);
    for (const id of FOOD_IDS) { expect(ITEMS[id].ico).toBeTruthy(); expect(ITEMS[id].food).toBeGreaterThanOrEqual(0); expect(typeof ITEMS[id].eatLines?.length).toBe('number'); }
    expect(SHOP_SEEDS.length).toBe(Object.keys(CROPS).length);
    for (const id of SHOP_SEEDS) expect(ITEMS[id]?.kind).toBe('seed');
  });

  test('cooking recipes use real ingredients and produce food', () => {
    expect(COOK_RECIPES.length).toBeGreaterThanOrEqual(3);
    for (const r of COOK_RECIPES) {
      expect(ITEMS[r.out]).toBeTruthy();
      expect(ITEMS[r.out].feedable).toBe(true);
      expect(Object.keys(r.need).length).toBeGreaterThan(0);
      for (const [id, n] of Object.entries(r.need)) {
        expect(ITEMS[id]).toBeTruthy();
        expect(n).toBeGreaterThan(0);
        expect(FOOD_IDS).toContain(id);
      }
    }
    // every day-9 style "cook ×2" needs at least the pie / jam reachable from farm + gather
    const ids = new Set(COOK_RECIPES.map(r => r.out));
    expect(ids.has('jam')).toBe(true);
    expect(ids.has('pie')).toBe(true);
  });

  test('gather spots, decor shop, house shop are valid', () => {
    expect(GATHER_SPOTS.length).toBeGreaterThanOrEqual(3);
    for (const sp of GATHER_SPOTS) {
      expect(ITEMS[sp.item]).toBeTruthy();
      expect(FOOD_IDS).toContain(sp.item);
      expect(sp.max).toBeGreaterThanOrEqual(1);
      expect(sp.max).toBeLessThanOrEqual(2);
      expect(sp.nodes).toBe(FORAGE_SPOTS.filter(f => f.item === sp.item).length);
      expect(sp.where).toBeTruthy();
    }
    expect(FORAGE_SPOTS.length).toBe(GATHER_SPOTS.reduce((n, sp) => n + sp.nodes, 0));
    for (const d of DECOR_SHOP) { expect(d.price).toBeGreaterThan(0); expect(d.max).toBe(4); expect(d.name).toBeTruthy(); }
    expect(DECOR_SHOP.map(d => d.id).sort()).toEqual(['flowerbed', 'lantern']);
    expect(HOUSE_SHOP.price).toBe(80);
    expect(HOUSE_SHOP.id).toBe('house_strawberry');
    // achievements + moodlets still reference existing items/ids
    for (const a of ACHIEVEMENTS) expect(!!a.test(createState({ name: 'A' }))).toBe(false);
    for (const m of Object.values(MOODLETS)) expect(m.ico).toBeTruthy();
    expect(PLOT_COUNT).toBe(6);
  });
});

describe('v4 wild forageables: island plants & mushrooms for cooking', () => {
  test('forage spots are valid, unique and grow every ingredient recipes need', () => {
    const ids = new Set();
    for (const f of FORAGE_SPOTS) {
      expect(ids.has(f.id)).toBe(false); ids.add(f.id);
      expect(['berry', 'clover', 'mushroom']).toContain(f.item);
      expect(ITEMS[f.item].kind).toBe('gather');
      expect(Math.hypot(f.x, f.z)).toBeLessThanOrEqual(WALK_R);
      expect(hitsSolid(f.x, f.z, 0)).toBe(false);
    }
    // every recipe ingredient is obtainable: farm crops, shop treats, or forageable with enough nodes per day
    for (const r of COOK_RECIPES) {
      for (const [id, n] of Object.entries(r.need)) {
        const it = ITEMS[id];
        if (CROPS[id] || it.kind === 'treat') continue;
        expect(it.kind).toBe('gather');
        const nodes = FORAGE_SPOTS.filter(f => f.item === id).length;
        expect(nodes).toBeGreaterThanOrEqual(n);
      }
    }
    // all three forageables actually feed recipes
    const used = new Set(COOK_RECIPES.flatMap(r => Object.keys(r.need)));
    for (const id of ['berry', 'clover', 'mushroom']) expect(used.has(id)).toBe(true);
  });

  test('forage lifecycle: pick once, blocked again same day, regrows next morning', () => {
    const st = memStorage();
    const s = createState({ name: 'A', now: new Date(2026, 11, 17, 10) });
    const day = '2026-12-17';
    expect(forageRemaining(s, day, FORAGE_SPOTS)).toBe(FORAGE_SPOTS.length);
    expect(isForageTaken(s, day, 'berry_0')).toBe(false);
    expect(takeForage(s, day, 'berry_0')).toBe(true);
    expect(isForageTaken(s, day, 'berry_0')).toBe(true);
    expect(takeForage(s, day, 'berry_0')).toBe(false); // already picked today
    expect(forageRemaining(s, day, FORAGE_SPOTS)).toBe(FORAGE_SPOTS.length - 1);
    expect(s.forageDay).toBe(day);
    // the next game day resets the wild harvest (even if less was picked)
    expect(forageRemaining(s, '2026-12-18', FORAGE_SPOTS)).toBe(FORAGE_SPOTS.length);
    expect(s.forageDay).toBe('2026-12-18');
    expect(s.forageTaken).toEqual([]);
    expect(isForageTaken(s, '2026-12-18', 'berry_0')).toBe(false);
    // persistence keeps today's picks
    expect(takeForage(s, '2026-12-18', 'mushroom_2')).toBe(true);
    expect(saveState(s, st, 1000)).toBe(true);
    const l = loadState(st);
    expect(l.forageDay).toBe('2026-12-18');
    expect(l.forageTaken).toEqual(['mushroom_2']);
    expect(isForageTaken(l, '2026-12-18', 'mushroom_2')).toBe(true);
  });

  test('old saves without forage fields normalize to a fresh morning', () => {
    const st = memStorage();
    const old = { name: 'B', birthday: { month: 12, day: 16 }, createdAt: Date.now(), baseDate: '2026-12-17' };
    st.setItem(SAVE_KEY, JSON.stringify(old));
    const l = loadState(st);
    expect(l.forageDay).toBeNull();
    expect(l.forageTaken).toEqual([]);
    expect(ensureForageDay(l, '2026-12-17')).toBe(true);
    expect(l.forageDay).toBe('2026-12-17');
    expect(ensureForageDay(l, '2026-12-17')).toBe(false);
  });
});
