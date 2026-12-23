// ============ Calendar, seasons & weather (pure) ============

import { hashStr } from './util.js';

export const MONTHS_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
export const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const MONTHS_PREP = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
export const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

export const DAY_MS = 86400000;

export function pad2(n) { return String(n).padStart(2, '0'); }

export function toDayKey(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function fromDayKey(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

// integer day number in local calendar (DST-safe)
export function dayIndexOf(d = new Date()) {
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}

export function dayIndexFromKey(key) { return dayIndexOf(fromDayKey(key)); }

export function addDays(d, n) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds());
  return x;
}

export function daysInMonth(year, month /* 1..12 */) {
  return new Date(year, month, 0).getDate();
}

export function clampBirthday(b) {
  const month = Math.max(1, Math.min(12, Number(b?.month) || 1));
  const day = Math.max(1, Math.min(daysInMonth(2024, month), Number(b?.day) || 1));
  return { month, day };
}

export function isBirthdayOn(date, bday) {
  if (!bday) return false;
  const b = clampBirthday(bday);
  const effDay = Math.min(b.day, daysInMonth(date.getFullYear(), b.month));
  return date.getMonth() + 1 === b.month && date.getDate() === effDay;
}

// days until the next birthday (0 = today)
export function daysUntilBirthday(date, bday) {
  if (!bday) return 0;
  const b = clampBirthday(bday);
  if (isBirthdayOn(date, b)) return 0;
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayIn = y => Math.min(b.day, daysInMonth(y, b.month));
  let target = new Date(date.getFullYear(), b.month - 1, dayIn(date.getFullYear()));
  if (target <= start) target = new Date(date.getFullYear() + 1, b.month - 1, dayIn(date.getFullYear() + 1));
  return Math.round((target - start) / DAY_MS);
}

export function formatBirthday(bday) {
  const b = clampBirthday(bday);
  return `${b.day} ${MONTHS_GEN[b.month - 1]}`;
}

export function seasonOf(date) {
  const m = date.getMonth() + 1;
  if (m === 12 || m <= 2) return 'winter';
  if (m <= 5) return 'spring';
  if (m <= 8) return 'summer';
  return 'autumn';
}

export const SEASON_RU = { winter: 'зима', spring: 'весна', summer: 'лето', autumn: 'осень' };

export function timeOfDay(hour) {
  if (hour < 5) return 'night';
  if (hour < 11) return 'morning';
  if (hour < 17) return 'day';
  if (hour < 22) return 'evening';
  return 'night';
}

export function formatClock(date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function formatDateRu(date) {
  return `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}, ${WEEKDAYS[date.getDay()]}`;
}

export function formatDateShortRu(date) {
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

// deterministic daily weather; birthday is always sunny
export function weatherFor(date, isBirthday = false) {
  if (isBirthday) return 'sunny';
  const season = seasonOf(date);
  const r = (hashStr(toDayKey(date) + ':weather') % 1000) / 1000;
  if (season === 'winter') {
    if (r < 0.42) return 'snow';
    if (r < 0.74) return 'cloudy';
    return 'sunny';
  }
  if (season === 'spring') {
    if (r < 0.48) return 'sunny';
    if (r < 0.72) return 'cloudy';
    return 'rain';
  }
  if (season === 'summer') {
    if (r < 0.66) return 'sunny';
    if (r < 0.82) return 'cloudy';
    return 'rain';
  }
  // autumn
  if (r < 0.34) return 'sunny';
  if (r < 0.62) return 'cloudy';
  return 'rain';
}

// a pastel rainbow only appears on a clear day right after a rainy one
export function rainbowAfterRain(weather, prevWeather) {
  return weather === 'sunny' && prevWeather === 'rain';
}

export const WEATHER_RU = { sunny: 'солнечно', cloudy: 'облачно', rain: 'дождик', snow: 'снежок' };
export const WEATHER_ICO = { sunny: '☀️', cloudy: '☁️', rain: '🌧️', snow: '❄️' };

// parse ?date=YYYY-MM-DD override (for previews and tests)
export function parseDateParam(search) {
  try {
    const p = new URLSearchParams(search || '');
    const v = p.get('date');
    if (!v) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
    if (isNaN(d.getTime())) return null;
    return d;
  } catch { return null; }
}

// URL override for time of day too, e.g. ?hour=21
export function parseHourParam(search) {
  try {
    const v = new URLSearchParams(search || '').get('hour');
    if (v === null) return null;
    const h = Number(v);
    if (!isFinite(h) || h < 0 || h >= 24) return null;
    return h;
  } catch { return null; }
}
