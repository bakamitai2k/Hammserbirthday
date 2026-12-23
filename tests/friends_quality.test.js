import { describe, test, expect } from 'bun:test';
import {
  FRIEND_IDS, POSTCARDS, POSTCARD_BY_ID, FRIEND_PS, FRIEND_REQUESTS, REQUEST_ICONS,
  AFFINITY_LEVELS, AFFINITY_HUG_GAIN, affinityLevel, postcardsByFriend, nextPostcard,
  makeFriendRequest, normalizeFriendState, normalizePostcards, ensureFriends, ensureFriendDay,
  friendReqProgress, hugFriend, claimFriendRequest, friendStats,
} from '../friends.js';
import { collectHints, recommendQuality, resolveQuality, shouldDowngrade, isSoftwareRenderer, QUALITY_MODES } from '../quality.js';
import { rainbowAfterRain, toDayKey, weatherFor, seasonOf } from '../dates.js';
import { createState, loadState, saveState, SAVE_KEY } from '../save.js';
import { FRIENDS } from '../story.js';
import * as D from '../dialogue.js';

function memStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
}
const fresh = (name = 'Аня') => createState({ name, now: new Date(2026, 0, 1, 12), baseDate: '2026-01-01' });

describe('friends: postcards, affinity & daily requests', () => {
  test('data integrity: 12 postcards, 2 per friend, all ids valid', () => {
    expect(POSTCARDS.length).toBe(12);
    expect(Object.keys(POSTCARD_BY_ID).length).toBe(12);
    for (const id of FRIEND_IDS) {
      expect(FRIENDS[id]).toBeTruthy();
      expect(postcardsByFriend(id).length).toBe(2);
      expect(typeof FRIEND_PS[id]).toBe('string');
      expect(FRIEND_PS[id].length).toBeGreaterThan(10);
      expect(FRIEND_REQUESTS[id].length).toBeGreaterThanOrEqual(3);
      for (const r of FRIEND_REQUESTS[id]) {
        expect(REQUEST_ICONS[r.kind]).toBeTruthy();
        expect(r.need).toBeGreaterThanOrEqual(1);
        expect(r.text.length).toBeGreaterThan(5);
      }
    }
    const ids = new Set(POSTCARDS.map(c => c.id));
    expect(ids.size).toBe(12);
    for (const c of POSTCARDS) {
      expect(FRIEND_IDS).toContain(c.from);
      expect(c.title.length).toBeGreaterThan(2);
      expect(c.text.length).toBeGreaterThan(20);
    }
  });

  test('affinity levels are ordered and cap at 100%', () => {
    let prev = -1;
    for (const l of AFFINITY_LEVELS) { expect(l.min).toBeGreaterThan(prev); prev = l.min; expect(l.title.length).toBeGreaterThan(2); }
    expect(affinityLevel(0).title).toBe('Знакомый');
    expect(affinityLevel(-5).idx).toBe(0);
    expect(affinityLevel(1000).pct).toBe(100);
    const mid = affinityLevel(14);
    expect(mid.idx).toBe(1); expect(mid.pct).toBe(50);
  });

  test('normalization tolerates garbage and dedupes postcards', () => {
    const f = normalizeFriendState({ hryunik: { affinity: -3, requests: '2', req: { day: 'x', kind: 'feed', need: 2, base: 1, reward: 0 } }, bogus: {} });
    expect(Object.keys(f).sort()).toEqual([...FRIEND_IDS].sort());
    expect(f.hryunik.affinity).toBe(0);
    expect(f.hryunik.requests).toBe(2);
    expect(f.hryunik.req.kind).toBe('feed');
    expect(f.hryunik.req.need).toBe(2);
    expect(f.hryunik.req.reward).toBe(12);
    expect(f.misha.req).toBe(null);
    expect(normalizePostcards(['hryunik_1', 'hryunik_1', 'nope', null, 'misha_2'])).toEqual(['hryunik_1', 'misha_2']);
    expect(normalizePostcards('oops')).toEqual([]);
  });

  test('daily request is deterministic, tracked against a base, and claimable once', () => {
    const a = makeFriendRequest('hryunik', '2026-01-01', 'Аня', { feed: 2 });
    const b = makeFriendRequest('hryunik', '2026-01-01', 'Аня', { feed: 2 });
    expect(a.kind).toBe(b.kind); expect(a.need).toBe(b.need); expect(a.reward).toBe(b.reward);
    expect(a.base).toBeGreaterThanOrEqual(0);
    expect(a.reward).toBe(12 + a.need * 3);
    // some day/name combos roll different templates but always valid
    for (let d = 1; d <= 20; d++) {
      const r = makeFriendRequest('romashka', `2026-02-${String(d).padStart(2, '0')}`, 'Аня', {});
      expect(FRIEND_REQUESTS.romashka.some(t => t.kind === r.kind && t.need === r.need)).toBe(true);
      expect(r.day).toBe(`2026-02-${String(d).padStart(2, '0')}`);
    }
  });

  test('request lifecycle: progress, reward, affinity, postcard per friend (max 2)', () => {
    const s = fresh();
    const req1 = ensureFriendDay(s, 'hryunik', '2026-01-01');
    expect(req1.kind).toBeTruthy();
    expect(friendReqProgress(s, 'hryunik').done).toBe(false);
    s.counters[req1.kind] += req1.need;
    const prog = friendReqProgress(s, 'hryunik');
    expect(prog.done).toBe(true); expect(prog.progress).toBe(req1.need); expect(prog.pct).toBe(100);
    const coins0 = s.coins;
    const res = claimFriendRequest(s, 'hryunik');
    expect(res.reward).toBe(req1.reward);
    expect(s.coins).toBe(coins0 + req1.reward);
    expect(res.affinity).toBeGreaterThan(0);
    expect(res.postcard?.id).toBe('hryunik_1');
    expect(s.postcards).toEqual(['hryunik_1']);
    expect(s.friends.hryunik.requests).toBe(1);
    expect(s.counters.friendReq).toBe(1);
    expect(s.counters.postcards).toBe(1);
    // cannot claim twice
    expect(claimFriendRequest(s, 'hryunik')).toBe(null);
    expect(s.postcards.length).toBe(1);
    // next day: second postcard, then no more
    const req2 = ensureFriendDay(s, 'hryunik', '2026-01-02');
    expect(req2.day).toBe('2026-01-02');
    s.counters[req2.kind] += req2.need;
    const res2 = claimFriendRequest(s, 'hryunik');
    expect(res2.postcard?.id).toBe('hryunik_2');
    expect(s.postcards).toEqual(['hryunik_1', 'hryunik_2']);
    const req3 = ensureFriendDay(s, 'hryunik', '2026-01-03');
    s.counters[req3.kind] += req3.need;
    const res3 = claimFriendRequest(s, 'hryunik');
    expect(res3).toBeTruthy(); expect(res3.postcard).toBe(null);
    expect(s.postcards.length).toBe(2);
    expect(nextPostcard(s, 'hryunik')).toBe(null);
    expect(nextPostcard(s, 'misha').id).toBe('misha_1');
    expect(friendStats(s, 'hryunik').postcards.length).toBe(2);
    expect(friendStats(s).postcards).toBe(2);
  });

  test('progress respects the roll-time baseline (actions before the request do not count)', () => {
    const s = fresh();
    s.counters.feed = 5;
    const req = makeFriendRequest('pryg', '2026-01-01', s.name, s.counters);
    s.friends.pryg.req = req;
    if (req.kind === 'feed') {
      expect(friendReqProgress(s, 'pryg', '2026-01-01').progress).toBe(0);
      s.counters.feed += req.need;
      expect(friendReqProgress(s, 'pryg').done).toBe(true);
    } else {
      expect(friendReqProgress(s, 'pryg', '2026-01-01').progress).toBe(0);
    }
  });

  test('hugFriend works once per day and boosts affinity/level', () => {
    const s = fresh();
    const r1 = hugFriend(s, 'misha', '2026-01-01');
    expect(r1.already).toBe(false); expect(r1.gained).toBe(AFFINITY_HUG_GAIN);
    expect(s.friends.misha.affinity).toBe(AFFINITY_HUG_GAIN);
    expect(s.counters.friendHugs).toBe(1);
    const r2 = hugFriend(s, 'misha', '2026-01-01');
    expect(r2.already).toBe(true); expect(r2.gained).toBe(0);
    expect(s.friends.misha.affinity).toBe(AFFINITY_HUG_GAIN);
    expect(hugFriend(s, 'misha', '2026-01-02').already).toBe(false);
    expect(s.friends.misha.affinity).toBe(AFFINITY_HUG_GAIN * 2);
    // push over the first affinity threshold
    s.friends.misha.affinity = 7;
    const lvl = hugFriend(s, 'misha', '2026-01-03');
    expect(lvl.leveledUp).toBe(true);
    expect(lvl.level.title).toBe('Приятель');
  });

  test('save v4 roundtrip keeps friends, postcards, mail log & quality; old saves normalize', () => {
    const st = memStorage();
    const s = fresh();
    ensureFriends(s);
    hugFriend(s, 'ulya', '2026-01-01');
    const rq = ensureFriendDay(s, 'ulya', '2026-01-01');
    s.counters[rq.kind] += rq.need;
    claimFriendRequest(s, 'ulya');
    s.mailLog.push({ day: '2026-01-01', from: 'hammy', title: 'Письмо', text: 'Привет!', coins: 10, seed: 'seed_carrot', ico: '💌' });
    s.settings.quality = 'auto';
    saveState(s, st, 1000);
    const l = loadState(st, new Date(2026, 0, 2, 12));
    expect(l.postcards).toEqual(['ulya_1']);
    expect(l.friends.ulya.affinity).toBeGreaterThan(0);
    expect(l.friends.ulya.requests).toBe(1);
    expect(l.friends.ulya.req.claimed).toBe(true);
    expect(l.mailLog.length).toBe(1);
    expect(l.mailLog[0].text).toBe('Привет!');
    expect(l.mailLog[0].seed).toBe('seed_carrot');
    expect(l.settings.quality).toBe('auto');
    // old save without new fields
    const old = fresh();
    delete old.friends; delete old.postcards; delete old.mailLog; delete old.settings.quality;
    st.setItem(SAVE_KEY, JSON.stringify(old));
    const lo = loadState(st, new Date(2026, 0, 2, 12));
    expect(Object.keys(lo.friends).length).toBe(6);
    expect(lo.postcards).toEqual([]);
    expect(lo.mailLog).toEqual([]);
    expect(lo.settings.quality).toBe('auto');
    // corrupt mail log entries are filtered
    old.mailLog = [{ text: 'ok', coins: 5, day: '2026-01-01' }, { nope: 1 }, null];
    st.setItem(SAVE_KEY, JSON.stringify(old));
    const lc = loadState(st, new Date(2026, 0, 2, 12));
    expect(lc.mailLog.length).toBe(1);
    expect(lc.mailLog[0].text).toBe('ok');
  });
});

describe('friend dialogue voices', () => {
  test('every friend has greeting / talk / hug / again / thanks lines', () => {
    expect(D.friendVoiceIds().sort()).toEqual([...FRIEND_IDS].sort());
    for (const id of FRIEND_IDS) {
      for (const fn of [
        () => D.friendGreetingLine(id, {}, Math.random),
        () => D.friendTalkLine(id, {}, Math.random),
        () => D.friendHugLine(id, {}, Math.random, false),
        () => D.friendHugLine(id, {}, Math.random, true),
        () => D.friendThanksLine(id, Math.random),
      ]) {
        for (let i = 0; i < 4; i++) {
          const line = fn();
          expect(typeof line).toBe('string');
          expect(line.length).toBeGreaterThan(4);
          expect(line).not.toContain('undefined');
        }
      }
    }
    // fallback for unknown friend id stays safe
    expect(D.friendGreetingLine('nobody', {}, Math.random)).toBe('Привет!');
    expect(D.friendTalkLine('nobody', {}, Math.random)).toBeTruthy();
  });
});

describe('adaptive graphics quality helpers', () => {
  test('software renderer detection & hints', () => {
    expect(isSoftwareRenderer('Google SwiftShader')).toBe(true);
    expect(isSoftwareRenderer('llvmpipe (LLVM)')).toBe(true);
    expect(isSoftwareRenderer('Apple M1')).toBe(false);
    const h = collectHints({ env: { navigator: { hardwareConcurrency: 8, deviceMemory: 8 }, devicePixelRatio: 2, mobile: false }, webglRenderer: 'Apple M1' });
    expect(h.cores).toBe(8); expect(h.dpr).toBe(2); expect(h.software).toBe(false);
    expect(collectHints({ env: { navigator: { connection: { saveData: true } } } }).saveData).toBe(true);
  });

  test('recommendQuality maps device hints', () => {
    expect(recommendQuality({ lite: true, cores: 16 })).toBe('low');
    expect(recommendQuality({ software: true, cores: 16 })).toBe('low');
    expect(recommendQuality({ saveData: true, cores: 8 })).toBe('low');
    expect(recommendQuality({ cores: 2, memory: 8 })).toBe('low');
    expect(recommendQuality({ cores: 8, memory: 2 })).toBe('low');
    expect(recommendQuality({ mobile: true, dpr: 3, cores: 4 })).toBe('low');
    expect(recommendQuality({ mobile: true, dpr: 2, cores: 4 })).toBe('high');
    expect(recommendQuality({ cores: 8, memory: 8, dpr: 1 })).toBe('high');
    expect(recommendQuality({})).toBe('high');
  });

  test('resolveQuality: explicit choices win, auto uses hints', () => {
    expect(QUALITY_MODES).toEqual(['auto', 'high', 'low']);
    expect(resolveQuality('high', { software: true })).toBe('high');
    expect(resolveQuality('low', { cores: 16 })).toBe('low');
    expect(resolveQuality('auto', { software: true })).toBe('low');
    expect(resolveQuality('auto', { cores: 16 })).toBe('high');
    expect(resolveQuality(undefined, { lite: true })).toBe('low');
  });

  test('FPS guard only downgrades after a slow window', () => {
    expect(shouldDowngrade({ frames: 30, totalDt: 3, windowFrames: 120, windowSec: 3 })).toBe(false); // not enough frames
    expect(shouldDowngrade({ frames: 120, totalDt: 1, windowFrames: 120, windowSec: 3 })).toBe(false); // window too short
    expect(shouldDowngrade({ frames: 120, totalDt: 6, windowFrames: 120, windowSec: 3 })).toBe(true); // ~20 fps
    expect(shouldDowngrade({ frames: 240, totalDt: 5, windowFrames: 120, windowSec: 3 })).toBe(false); // 48 fps
  });
});

describe('weather detail helpers', () => {
  test('rainbowAfterRain only on sunny days right after rain', () => {
    expect(rainbowAfterRain('sunny', 'rain')).toBe(true);
    expect(rainbowAfterRain('sunny', 'cloudy')).toBe(false);
    expect(rainbowAfterRain('rain', 'rain')).toBe(false);
    expect(rainbowAfterRain('snow', 'rain')).toBe(false);
    expect(rainbowAfterRain(undefined, undefined)).toBe(false);
  });
  test('there are dates with a rainbow after rain and all four seasons have weather', () => {
    const found = {};
    let rainbow = false;
    for (let m = 0; m < 12; m++) {
      for (let d = 1; d <= 28; d++) {
        const dt = new Date(2026, m, d, 12), prev = new Date(2026, m, d - 1, 12);
        if (rainbowAfterRain(weatherFor(dt), weatherFor(prev))) rainbow = toDayKey(dt);
        const key = seasonOf(dt) + '|' + weatherFor(dt);
        if (!found[key]) found[key] = toDayKey(dt);
      }
    }
    expect(rainbow).toBeTruthy();
    expect(found['winter|snow']).toBeTruthy();
    expect(found['spring|rain']).toBeTruthy();
    expect(found['autumn|sunny']).toBeTruthy();
  });
});
