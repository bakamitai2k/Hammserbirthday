// ============ In-game clock (pure, independent from real time) ============
// A waking game day runs 07:00 → 22:00. One game day ≈ 5 real minutes of active play
// (1 real second = 3 game minutes). The real wall clock is never used for growth,
// weather, seasons or needs. Sleeping (button or 22:00) jumps to 07:00 next day.

import { addDays, fromDayKey, toDayKey, pad2, timeOfDay } from './dates.js';

export const DAY_START = 7 * 60;    // 07:00 — Хэмми просыпается
export const START_MIN = 8 * 60;    // 08:00 — старт новой игры
export const NIGHT_START = 22 * 60; // 22:00 — пора спать
export const MIN_PER_SEC = 3;       // 1 real second = 3 game minutes (1440 / 3 = 8 min full cycle)
export const EVENING_MIN = 20 * 60; // 20:00 — вечерние сценки
export const DAY_MINUTES = 1440;

export function createClock() {
  return { day: 1, mins: START_MIN };
}

export function normMins(m) {
  const x = Number(m) || 0;
  return ((x % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
}

// advance by real seconds; returns { from, to, days, wrapped }
export function advanceClock(clock, dtSec) {
  const from = clock.mins;
  let total = from + Math.max(0, Number(dtSec) || 0) * MIN_PER_SEC;
  let days = 0;
  while (total >= DAY_MINUTES) { total -= DAY_MINUTES; clock.day++; days++; }
  clock.mins = total;
  return { from, to: total, days, wrapped: days > 0 || total < from };
}

// advance by exact game minutes (useful for triggers/tests)
export function advanceGameMinutes(clock, minutes) {
  const from = clock.mins;
  let total = from + Math.max(0, Number(minutes) || 0);
  let days = 0;
  while (total >= DAY_MINUTES) { total -= DAY_MINUTES; clock.day++; days++; }
  clock.mins = total;
  return { from, to: total, days, wrapped: days > 0 || total < from };
}

// go to sleep: skip to 07:00 of the next game day
export function sleepClock(clock) {
  const skipped = Math.max(0, DAY_MINUTES - clock.mins) + DAY_START;
  clock.day++;
  clock.mins = DAY_START;
  return { skippedMinutes: skipped };
}

export function clockHour(clock) { return clock.mins / 60; }
export function clockHHMM(clock) {
  const h = Math.floor(clock.mins / 60) % 24, m = Math.floor(clock.mins % 60);
  return `${pad2(h)}:${pad2(m)}`;
}
export function clockPart(clock) {
  const h = clockHour(clock);
  if (h < 5) return 'night';
  if (h < 11) return 'morning';
  if (h < 17) return 'day';
  if (h < 22) return 'evening';
  return 'night';
}
export function clockTimeOfDay(clock) { return timeOfDay(clockHour(clock)); }

// has the clock reached (or passed) a minute-of-day mark during this step?
export function reachedMinute(prevMins, nowMins, target) {
  if (nowMins >= prevMins) return prevMins < target && nowMins >= target;
  return prevMins < target || nowMins >= target;
}

export function isSleepTime(clock) { return clock.mins >= NIGHT_START; }

// game calendar date for a given clock, anchored on the day the story began
export function gameDateFor(clock, baseDate) {
  const base = typeof baseDate === 'string' ? fromDayKey(baseDate) : new Date(baseDate || Date.now());
  const d = addDays(new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12), (clock.day || 1) - 1);
  d.setHours(Math.floor(clock.mins / 60), Math.floor(clock.mins % 60), 0, 0);
  return d;
}

// start date key for a fresh save
export function startDateKey(now = new Date()) {
  return toDayKey(now);
}

export function gameDayLabel(state) {
  return `День ${state?.clock?.day || 1}`;
}
