import { describe, test, expect } from 'bun:test';
import {
  FREE_SAVE_DEFAULT, FREE_TIME_PRESETS, FREE_WEATHERS, FREE_SEASONS, FREE_PROPS, FREE_PROP_LIST,
  FREE_MAX_OBJECTS, FREE_SEED, normalizeFreeState, timePresetFor, timePresetByMins, menuWhenLabel,
  hudVibe, canPlaceFreeObject, addFreeObject, moveFreeObject, rotateFreeObject, removeFreeObject, seedFreeObjects,
  freeBuildHint, hudEnvChips,
} from '../freeplay.js';
import {
  endingFormation, endingScene, ENDING_FAREWELL, ENDING_FRIEND_ORDER, ENDING_CAMERA, ENDING_BUTTON,
  ENDING_CARD_TITLE, ENDING_CARD_TEXT, ENDING_STAGE, ENDING_ARC,
} from '../ending.js';
import { createState, loadState, saveState, SAVE_KEY, normalizeDaily, giftReward, partyReward, starCoinReward,
  STAR_DAILY_COIN_CAP, GIFT_REWARD_FULL, GIFT_REWARD_AGAIN, PARTY_REWARD, PARTY_BIRTHDAY_COINS,
  HUD_MODES, normalizeHudMode } from '../save.js';
import { SOLIDS, ISLAND_R, RUG, groundHeightAt } from '../layout.js';
import { FRIENDS, storyOverview } from '../story.js';
import { ACHIEVEMENTS } from '../data.js';

function memStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
}
const fresh = () => createState({ name: 'Аня', now: new Date(2026, 5, 2, 12), baseDate: '2026-06-02' });

describe('free mode: defaults, presets & save normalization', () => {
  test('defaults: disabled, no overrides, no props, nextId 1', () => {
    expect(FREE_SAVE_DEFAULT()).toEqual({ enabled: false, seeded: false, hour: 540, weather: null, season: null, objects: [], nextId: 1 });
  });

  test('presets and catalog data are consistent', () => {
    expect(FREE_TIME_PRESETS.length).toBe(5);
    for (let i = 1; i < FREE_TIME_PRESETS.length; i++) expect(FREE_TIME_PRESETS[i].mins).toBeGreaterThan(FREE_TIME_PRESETS[i - 1].mins);
    expect(FREE_WEATHERS.map(w => w.id)).toEqual(['sunny', 'cloudy', 'rain', 'snow']);
    expect(FREE_SEASONS.map(s => s.id)).toEqual(['spring', 'summer', 'autumn', 'winter']);
    expect(FREE_PROP_LIST.length).toBe(Object.keys(FREE_PROPS).length);
    for (const p of FREE_PROP_LIST) {
      expect(p.r).toBeGreaterThan(0.2);
      expect(p.r).toBeLessThan(1.5);
      expect(p.name.length).toBeGreaterThan(1);
      expect(p.ico.length).toBeGreaterThan(1);
      expect(p.desc.length).toBeGreaterThan(3);
    }
    expect(FREE_MAX_OBJECTS).toBeGreaterThanOrEqual(FREE_SEED.length);
  });

  test('time presets resolve by hour and by minutes (wrap-safe)', () => {
    expect(timePresetFor(9.0).id).toBe('morning');
    expect(timePresetFor(14.2).id).toBe('day');
    expect(timePresetFor(19.4).id).toBe('sunset');
    expect(timePresetFor(23).id).toBe('night');
    expect(timePresetFor(5.5).id).toBe('dawn');
    expect(timePresetByMins(FREE_TIME_PRESETS[2].mins).id).toBe('day');
    expect(timePresetByMins(1435).id).toBe('night');
    expect(timePresetByMins(0).id).toBe('night');
    expect(timePresetByMins(365).id).toBe('dawn');
  });

  test('normalizeFreeState tolerates garbage and clamps every field', () => {
    expect(normalizeFreeState(null)).toEqual(FREE_SAVE_DEFAULT());
    expect(normalizeFreeState('oops')).toEqual(FREE_SAVE_DEFAULT());
    const f = normalizeFreeState({
      enabled: 1, seeded: 1, hour: 5000, weather: 'tornado', season: 'monsoon',
      objects: [
        null, 5, { type: 'nope', x: 0, z: 0 }, { type: 'lantern', x: 'bad', z: 1 },
        { type: 'lantern', x: 999, z: 0 },
        { id: 'dup', type: 'lantern', x: 2, z: 2, rot: 0.5 },
        { id: 'dup', type: 'bench', x: 3, z: 3 },
        { type: 'tree', x: 4, z: 4 },
      ],
    });
    expect(f.enabled).toBe(true);
    expect(f.seeded).toBe(true);
    expect(f.hour).toBe(1439);
    expect(f.weather).toBeNull();
    expect(f.season).toBeNull();
    expect(f.objects.length).toBe(3);
    expect(f.objects[0]).toMatchObject({ id: 'dup', type: 'lantern', x: 2, z: 2, rot: 0.5 });
    expect(f.objects[1].type).toBe('bench');
    expect(f.objects[1].id).not.toBe('dup');
    expect(f.objects[2].type).toBe('tree');
    expect(f.nextId).toBeGreaterThanOrEqual(3);
    const many = normalizeFreeState({ objects: Array.from({ length: 120 }, (_, i) => ({ type: 'rock', x: 0.5 + (i % 10) * 0.1, z: 0.5 })) });
    expect(many.objects.length).toBe(FREE_MAX_OBJECTS);
  });

  test('save roundtrip keeps free mode state; old saves stay locked until the finale', () => {
    const st = fresh();
    expect(st.free).toEqual(FREE_SAVE_DEFAULT());
    expect(st.flags.freeModeUnlocked).toBeUndefined();
    st.free.enabled = true; st.free.hour = 22 * 60 + 30; st.free.weather = 'snow'; st.free.season = 'winter';
    st.free.objects.push({ id: 'p1', type: 'lantern', x: 2, z: 3, rot: 0 });
    st.flags.freeModeUnlocked = true; st.flags.endingSeen = true;
    const mem = memStorage();
    expect(saveState(st, mem)).toBe(true);
    const loaded = loadState(mem);
    expect(loaded.free).toEqual(normalizeFreeState(st.free));
    expect(loaded.free.enabled).toBe(true);
    expect(loaded.free.hour).toBe(22 * 60 + 30);
    expect(loaded.free.weather).toBe('snow');
    expect(loaded.free.season).toBe('winter');
    expect(loaded.free.objects).toHaveLength(1);
    expect(loaded.free.nextId).toBeGreaterThanOrEqual(2);
    expect(loaded.flags.freeModeUnlocked).toBe(true);
    expect(loaded.flags.endingSeen).toBe(true);

    // old save from before free mode: final party done -> unlocked, ending still to be shown once
    const old = fresh();
    old.flags.finalParty = true;
    const mem2 = memStorage();
    saveState(old, mem2);
    const migrated = loadState(mem2);
    expect(migrated.flags.freeModeUnlocked).toBe(true);
    expect(migrated.flags.endingSeen).toBe(false);
    // even if the old blob had enabled sandbox, it is forced off until unlocked
    const hacked = { ...old, flags: {}, free: { enabled: true, hour: 100 } };
    const mem3 = memStorage(); mem3.setItem(SAVE_KEY, JSON.stringify(hacked));
    const locked = loadState(mem3);
    expect(locked.flags.freeModeUnlocked).toBeUndefined();
    expect(locked.free.enabled).toBe(false);
  });
});

describe('free mode: HUD rewrite helpers (no clock/date on the main screen)', () => {
  test('menu label is day + gentle day part, never HH:MM', () => {
    const label = menuWhenLabel({ day: 3, mins: 9 * 60 });
    expect(label).toBe('День 3 · утро');
    expect(label).not.toMatch(/\d{1,2}:\d{2}/);
    expect(menuWhenLabel({ day: 1, mins: 14 * 60 })).toBe('День 1 · день');
    expect(menuWhenLabel({ day: 2, mins: 19 * 60 })).toBe('День 2 · вечер');
    expect(menuWhenLabel({ day: 4, mins: 23 * 60 })).toBe('День 4 · ночь');
    expect(menuWhenLabel(null)).toContain('День 1');
  });

  test('hudVibe reacts to night, sandbox night and needs', () => {
    expect(hudVibe({ stats: { food: 90, clean: 90, mood: 90, love: 90 } }).ico).toBe('😊');
    expect(hudVibe({ stats: { food: 20, clean: 90, mood: 90, love: 90 } }).text).toContain('проголодался');
    expect(hudVibe({ stats: { food: 90, clean: 20, mood: 90, love: 90 } }).text).toContain('шубку');
    expect(hudVibe({ stats: { food: 90, clean: 90, mood: 20, love: 90 } }).text).toContain('грустит');
    expect(hudVibe({ stats: { food: 90, clean: 90, mood: 90, love: 20 } }).text).toContain('скучает');
    expect(hudVibe({ stats: { food: 60, clean: 60, mood: 60, love: 60 } }).text).toContain('бодрый');
    expect(hudVibe({ stats: { food: 40, clean: 40, mood: 40, love: 40 } }).ico).toBe('🐹');
    expect(hudVibe({ night: true, stats: {} }).text).toContain('спит');
    expect(hudVibe({ night: true, freeActive: true, stats: {} }).text).toBe('Ночная полянка');
  });

  test('freeBuildHint describes each build tool', () => {
    expect(freeBuildHint('add', 'lantern')).toContain('Фонарик');
    expect(freeBuildHint('add', 'missing')).toContain('Выбери предмет');
    expect(freeBuildHint('delete')).toContain('убрать');
    expect(freeBuildHint('move')).toContain('Тяни');
  });
});

describe('free mode: island placement rules & operations', () => {
  test('canPlaceFreeObject validates type, bounds, solids, rug and static obstacles', () => {
    expect(canPlaceFreeObject([], 'ufo', 0, 0).ok).toBe(false);
    expect(canPlaceFreeObject([], 'rock', NaN, 0).ok).toBe(false);
    const edge = ISLAND_R - 0.2;
    expect(canPlaceFreeObject([], 'rock', edge, 0).ok).toBe(false);
    expect(canPlaceFreeObject([], 'rock', RUG.x, RUG.z).ok).toBe(false);
    const s0 = SOLIDS[0];
    expect(canPlaceFreeObject([], 'tree', s0.x, s0.z).ok).toBe(false);
    // an open meadow spot verified below: find one deterministically for each prop
    for (const p of FREE_PROP_LIST) {
      let spot = null;
      for (let r = 2; r < ISLAND_R - 2 && !spot; r += 0.5) {
        for (let a = 0; a < 6.28; a += 0.4) {
          const x = Math.cos(a) * r, z = Math.sin(a) * r;
          if (canPlaceFreeObject([], p.id, x, z).ok) { spot = { x, z }; break; }
        }
      }
      expect(spot).not.toBeNull();
      // inside island, not on a solid and on valid ground height
      expect(Math.hypot(spot.x, spot.z)).toBeLessThan(ISLAND_R);
      expect(Number.isFinite(groundHeightAt(spot.x, spot.z))).toBe(true);
    }
  });

  test('add / move / remove keep ids, bounds, overlaps and the object cap', () => {
    const free = FREE_SAVE_DEFAULT();
    const res = addFreeObject(free, 'lantern', 4.2, 4.0, 0.3);
    expect(res.ok).toBe(true);
    expect(res.object.id).toBe('p1');
    expect(free.nextId).toBe(2);
    // overlap with the just placed lantern is rejected
    expect(addFreeObject(free, 'bush', 4.2, 4.0).ok).toBe(false);
    // unknown type / out of bounds rejected
    expect(addFreeObject(free, 'castle', 0, 0).ok).toBe(false);
    expect(addFreeObject(free, 'rock', 999, 0).ok).toBe(false);
    // moving onto itself is allowed (ignored id), moving onto a solid is not
    expect(moveFreeObject(free, 'p1', 4.25, 4.05).ok).toBe(true);
    expect(free.objects[0].x).toBe(4.25);
    expect(moveFreeObject(free, 'p1', SOLIDS[0].x, SOLIDS[0].z).ok).toBe(false);
    expect(moveFreeObject(free, 'nope', 1, 1).ok).toBe(false);
    // remove + second add uses a fresh id
    expect(removeFreeObject(free, 'p1')).toBe(true);
    expect(removeFreeObject(free, 'p1')).toBe(false);
    const res2 = addFreeObject(free, 'bench', 4.2, 4.0);
    expect(res2.ok).toBe(true);
    expect(res2.object.id).toBe('p2');
    // cap
    const full = FREE_SAVE_DEFAULT();
    for (let i = 0; i < FREE_MAX_OBJECTS; i++) full.objects.push({ id: 'x' + i, type: 'rock', x: 1, z: 1, rot: 0 });
    expect(canPlaceFreeObject(full.objects, 'rock', 4, 4).ok).toBe(false);
    expect(canPlaceFreeObject(full.objects, 'rock', 4, 4, 'x0').ok).toBe(true);
  });

  test('seedFreeObjects places the starter props once, all clear of obstacles', () => {
    const free = FREE_SAVE_DEFAULT();
    const n = seedFreeObjects(free);
    expect(n).toBe(FREE_SEED.length);
    expect(free.seeded).toBe(true);
    expect(free.objects.length).toBe(FREE_SEED.length);
    for (const o of free.objects) expect(canPlaceFreeObject(free.objects, o.type, o.x, o.z, o.id).ok).toBe(true);
    // idempotent
    expect(seedFreeObjects(free)).toBe(0);
    expect(free.objects.length).toBe(FREE_SEED.length);
    // every seeded prop type exists in the catalog
    for (const s of FREE_SEED) expect(FREE_PROPS[s.type]).toBeTruthy();
  });
});

describe('ending cutscene: formation, script & unlock rewards', () => {
  test('formation gathers all six friends in an arc inside the walkable meadow, clear of obstacles', () => {
    const F = endingFormation();
    expect(F.friends.map(f => f.who)).toEqual(ENDING_FRIEND_ORDER);
    expect(new Set(F.friends.map(f => f.who)).size).toBe(6);
    for (const fr of F.friends) {
      expect(FRIENDS[fr.who]).toBeTruthy();
      expect(Math.hypot(fr.x, fr.z)).toBeLessThan(ISLAND_R - 1.5);
      expect(Number.isFinite(fr.rot)).toBe(true);
      expect(fr.x).toBeCloseTo(ENDING_ARC.cx + Math.cos(ENDING_ARC.degs[ENDING_FRIEND_ORDER.indexOf(fr.who)] * Math.PI / 180) * ENDING_ARC.radius, 1);
      // nobody is standing inside a solid
      expect(SOLIDS.some(s => Math.hypot(fr.x - s.x, fr.z - s.z) < s.r)).toBe(false);
    }
    // friends face the camera side (+z, where the audience/camera sits)
    for (const fr of F.friends) expect(Math.cos(fr.rot)).toBeGreaterThan(0.4);
    expect(F.hammy).toEqual(ENDING_STAGE.hammy);
    expect(ENDING_CAMERA.radius).toBeGreaterThan(6);
    expect(ENDING_CAMERA.height).toBeGreaterThan(2);
  });

  test('farewell script mentions the end of adventures, friendship and free mode', () => {
    const sc = endingScene('Аня');
    expect(sc.title).toContain('финал');
    expect(sc.lines[sc.lines.length - 1].text).toBe(ENDING_FAREWELL);
    // closing dialogue keeps the farewell; the ending card continues with new info, without repeating it
    expect(ENDING_FAREWELL).toContain('Полянка остаётся твоей');
    expect(sc.lines.filter(l => l.text.includes('Подходит к концу')) .length + sc.lines.filter(l => l.text.includes('подходит к концу')).length).toBeGreaterThanOrEqual(1);
    expect(sc.lines.some(l => l.who === 'hammy' && l.text.includes('Аня'))).toBe(true);
    // every speaker is a known character
    for (const l of sc.lines) expect(l.who === 'narrator' || l.who === 'hammy' || FRIENDS[l.who]).toBeTruthy();
    // all six friends get a line in the goodbye scene
    for (const who of ENDING_FRIEND_ORDER) expect(sc.lines.some(l => l.who === who)).toBe(true);
    expect(endingScene('').lines.some(l => l.who === 'hammy' && l.text.includes('друг'))).toBe(true);
    expect(ENDING_BUTTON).toContain('свободный режим');
    expect(ENDING_CARD_TITLE.length).toBeGreaterThan(5);
    expect(ENDING_CARD_TEXT).toContain('{name}');
    expect(ENDING_CARD_TEXT).toContain('остров');
    expect(ENDING_CARD_TEXT.length).toBeGreaterThan(40);
    // no duplicated copy between the last dialogue line and the card beneath it
    expect(ENDING_CARD_TEXT).not.toContain('приключения подходят к концу');
    expect(sc.lines.filter(l => l.text === ENDING_CARD_TEXT.replace('{name}', 'Аня')).length).toBe(0);
    expect(new Set(sc.lines.map(l => l.text)).size).toBe(sc.lines.length);
  });

  test('achievements: ending and island designer are gated on the new flags/counters', () => {
    const st = fresh();
    const endingAch = ACHIEVEMENTS.find(a => a.id === 'ending');
    const designerAch = ACHIEVEMENTS.find(a => a.id === 'designer');
    expect(endingAch).toBeTruthy();
    expect(designerAch).toBeTruthy();
    expect(endingAch.test(st)).toBe(false);
    expect(designerAch.test(st)).toBe(false);
    st.flags.endingSeen = true;
    expect(endingAch.test(st)).toBe(true);
    st.counters.placements = 1;
    expect(designerAch.test(st)).toBe(true);
  });
});

describe('HUD clarity: labelled weather/season chips & story progress overview', () => {
  test('weather and season chips never look like two identical snowflakes', () => {
    const w = hudEnvChips({ weather: 'snow', season: 'winter' });
    expect(w.weather.ico).not.toBe(w.season.ico);
    expect(w.weather.text).toBe('Снег');
    expect(w.season.text).toBe('Зима');
    expect(w.weather.label).toContain('Снег');
    expect(w.season.label).toContain('Зима');
    expect(w.weather.title).toBe('Погода: снег');
    expect(w.season.title).toBe('Сезон: зима');
    const all = ['sunny', 'cloudy', 'rain', 'snow'].map(x => hudEnvChips({ weather: x, season: 'spring' }).weather);
    for (const it of all) expect(it.label.length).toBeGreaterThan(3);
    expect(new Set(all.map(x => x.ico)).size).toBe(4);
    for (const s of ['winter', 'spring', 'summer', 'autumn']) {
      const c = hudEnvChips({ weather: 'sunny', season: s }).season;
      expect(c.text.length).toBeGreaterThan(2);
      expect(c.label).toContain(c.text);
    }
    const wy = hudEnvChips({ weather: 'rain', season: 'autumn', freeWeather: true, freeSeason: true });
    expect(wy.weather.title).toContain('выбрано в свободном режиме');
    expect(wy.season.title).toContain('выбрано в свободном режиме');
  });

  test('storyOverview tells the chapter, current goal and how to reach the ending/free mode', () => {
    const st = fresh();
    let ov = storyOverview(st);
    expect(ov.stage).toBe('chapter');
    expect(ov.total).toBe(10);
    expect(ov.chapterNo).toBe(1);
    expect(ov.short).toContain('Глава 1/10');
    expect(ov.title.length).toBeGreaterThan(2);
    expect(ov.goal.length).toBeGreaterThan(10);
    expect(ov.hint).toContain('необязательный');
    expect(ov.hint).toContain('Спать можно');
    // with an active story quest the goal names the exact task + progress
    st.quest = { story: true, done: false, text: 'Собери клубнику', progress: 1, need: 3 };
    ov = storyOverview(st);
    expect(ov.goal).toContain('Бонусное задание главы');
    expect(ov.goal).toContain('Собери клубнику');
    expect(ov.goal).toContain('1/3');
    // day 10 without the party yet: clear "finale pending" call to action
    st.clock.day = 10;
    st.quest = null;
    ov = storyOverview(st);
    expect(ov.stage).toBe('finale-pending');
    expect(ov.chapterNo).toBe(10);
    expect(ov.cta).toBe('finale');
    expect(ov.label).toContain('10 из 10');
    expect(ov.goal).toContain('Финальная глава');
    expect(ov.hint).toContain('свободный режим');
    // party happened but ending scene not watched yet
    st.flags.finalParty = true;
    ov = storyOverview(st);
    expect(ov.stage).toBe('ending-ready');
    expect(ov.cta).toBe('ending');
    expect(ov.hint).toContain('свободный режим');
    // ending watched: free mode unlocked and clearly announced
    st.flags.endingSeen = true;
    st.flags.freeModeUnlocked = true;
    ov = storyOverview(st);
    expect(ov.stage).toBe('free');
    expect(ov.cta).toBe('free');
    expect(ov.label).toBe('История пройдена');
    expect(ov.short).toContain('История пройдена');
    expect(ov.goal).toContain('свободный режим');
    expect(ov.hint).toContain('остров');
  });
});

describe('polish round: builder rotation & daily reward caps', () => {
  test('rotateFreeObject turns a selected prop by 22.5° and wraps cleanly', () => {
    const st = fresh();
    const r = addFreeObject(st.free, 'bench', 4.2, 4.0, 0);
    expect(r.ok).toBe(true);
    const id = r.object?.id || st.free.objects[0].id;
    const a = rotateFreeObject(st.free, id, Math.PI / 8);
    expect(a.ok).toBe(true);
    expect(a.rot).toBeCloseTo(Math.PI / 8, 2);
    const o = st.free.objects.find(v => v.id === id);
    expect(o.rot).toBeCloseTo(Math.PI / 8, 2);
    // full turn returns to zero and never goes negative
    for (let i = 0; i < 15; i++) rotateFreeObject(st.free, id, Math.PI / 8);
    expect(st.free.objects.find(v => v.id === id).rot).toBeCloseTo(0, 1);
    expect(rotateFreeObject(st.free, 'missing', Math.PI / 8).ok).toBe(false);
  });

  test('daily caps: first gift and party pay full, repeats are small or free, star coins cap at 30', () => {
    const st = fresh();
    const day = '2026-06-02', next = '2026-06-03';
    expect(giftReward(st, day)).toEqual({ ...GIFT_REWARD_FULL, full: true });
    expect(giftReward(st, day)).toEqual({ ...GIFT_REWARD_AGAIN, full: false });
    expect(giftReward(st, next)).toEqual({ ...GIFT_REWARD_FULL, full: true });

    expect(partyReward(st, day, false)).toEqual({ full: true, love: PARTY_REWARD.love, mood: PARTY_REWARD.mood, coins: PARTY_REWARD.coins });
    expect(partyReward(st, day, false)).toEqual({ full: false, love: 0, mood: 0, coins: 0 });
    expect(partyReward(st, next, true)).toEqual({ full: true, love: PARTY_REWARD.love, mood: PARTY_REWARD.mood, coins: PARTY_BIRTHDAY_COINS });

    expect(starCoinReward(st, day, 20)).toEqual({ paid: 20, capped: false, left: 10, cap: STAR_DAILY_COIN_CAP });
    expect(starCoinReward(st, day, 25)).toEqual({ paid: 10, capped: true, left: 0, cap: STAR_DAILY_COIN_CAP });
    expect(starCoinReward(st, day, 5)).toEqual({ paid: 0, capped: true, left: 0, cap: STAR_DAILY_COIN_CAP });
    expect(starCoinReward(st, next, 12)).toEqual({ paid: 12, capped: false, left: 18, cap: STAR_DAILY_COIN_CAP });
  });

  test('old saves normalize daily counters and rotation stays valid', () => {
    const st = fresh();
    delete st.daily;
    st.free.objects = [{ id: 1, type: 'lantern', x: 2, z: 2, rot: 'oops' }];
    st.settings = { muted: true, quality: 'high' }; // pre-HUD-mode save
    const storage = memStorage();
    saveState(st, storage, Date.now());
    const loaded = loadState(storage, new Date(2026, 5, 2, 12));
    expect(loaded.daily).toEqual({ giftDay: null, giftCount: 0, partyDay: null, partyCount: 0, starDay: null, starCoins: 0 });
    expect(normalizeDaily({ giftCount: -3, starCoins: '12.9' })).toMatchObject({ giftCount: 0, starCoins: 12 });
    expect(loaded.free.objects[0].rot).toBe(0);
    expect(rotateFreeObject(loaded.free, loaded.free.objects[0].id).ok).toBe(true);
    expect(loaded.settings.hudMode).toBe('compact');
  });

  test('HUD density setting defaults to compact, supports detailed and normalizes bad values', () => {
    expect(HUD_MODES).toEqual(['compact', 'detailed']);
    expect(normalizeHudMode(undefined)).toBe('compact');
    expect(normalizeHudMode('compact')).toBe('compact');
    expect(normalizeHudMode('detailed')).toBe('detailed');
    expect(normalizeHudMode('huge')).toBe('compact');
    expect(fresh().settings.hudMode).toBe('compact');
  });
});
