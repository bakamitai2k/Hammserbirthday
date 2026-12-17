// ============ Shared small utilities (pure, no DOM) ============

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

export function pick(arr, rnd = Math.random) {
  return arr[Math.floor(rnd() * arr.length) % arr.length];
}

// pick that avoids recently used entries (keeps a small memory per pool key)
export function pickFresh(arr, key, memory = new Map(), rnd = Math.random) {
  if (!Array.isArray(arr) || !arr.length) return '';
  let used = memory.get(key);
  if (!used) { used = []; memory.set(key, used); }
  let pool = arr.map((_, i) => i).filter(i => !used.includes(i));
  if (!pool.length) { used.length = 0; pool = arr.map((_, i) => i); }
  const i = pool[Math.floor(rnd() * pool.length) % pool.length];
  used.push(i);
  const keep = Math.max(1, Math.ceil(arr.length * 0.6));
  while (used.length > keep) used.shift();
  return arr[i];
}

export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// deterministic 0..1 from a string + salt
export function rand01(seed) {
  const h = hashStr(String(seed));
  return ((h % 100000) / 100000);
}

export function weightedPick(entries, rnd = Math.random) {
  // entries: [[value, weight], ...]
  const total = entries.reduce((s, e) => s + Math.max(0, e[1]), 0);
  if (total <= 0) return entries[0]?.[0];
  let r = rnd() * total;
  for (const [v, w] of entries) { r -= Math.max(0, w); if (r <= 0) return v; }
  return entries[entries.length - 1][0];
}

// Russian name → affectionate form (lookup + soft heuristic)
export function dear(n) {
  const m = String(n || '').trim(); if (!m) return 'малыш';
  const low = m.toLowerCase().replace(/ё/g, 'е');
  const map = {
    'анна': 'Анечка', 'аня': 'Анечка', 'мария': 'Машенька', 'маша': 'Машенька', 'екатерина': 'Катюша',
    'катя': 'Катюша', 'александра': 'Сашенька', 'саша': 'Сашенька', 'алексей': 'Алёша', 'алеша': 'Алёша',
    'дмитрий': 'Димочка', 'дима': 'Димочка', 'елена': 'Леночка', 'лена': 'Леночка', 'ольга': 'Олечка', 'оля': 'Олечка',
    'наталья': 'Наточка', 'наташа': 'Наточка', 'наталия': 'Наточка', 'игорь': 'Игорёк', 'татьяна': 'Танюша', 'таня': 'Танюша',
    'юлия': 'Юлечка', 'юля': 'Юлечка', 'виктор': 'Витенька', 'витя': 'Витенька', 'артем': 'Тёмочка', 'тема': 'Тёмочка',
    'иван': 'Ванечка', 'ваня': 'Ванечка', 'софья': 'Сонечка', 'софия': 'Сонечка', 'михаил': 'Мишенька', 'миша': 'Мишенька',
    'анастасия': 'Настенька', 'настя': 'Настенька', 'вера': 'Верочка', 'любовь': 'Любочка', 'дарья': 'Дашенька',
    'даша': 'Дашенька', 'полина': 'Полечка', 'тимур': 'Тимочка', 'руслан': 'Русланчик', 'марина': 'Мариночка',
    'карина': 'Каринка', 'диана': 'Дианочка', 'алина': 'Алинка', 'ксиния': 'Ксюшенька', 'ксения': 'Ксюшенька',
    'роман': 'Ромочка', 'рома': 'Ромочка', 'сергей': 'Серёжа', 'павел': 'Пашенька', 'паша': 'Пашенька',
    'андрей': 'Андрюша', 'юрий': 'Юрочка', 'константин': 'Косточка', 'костя': 'Косточка', 'евгения': 'Женечка',
    'евгений': 'Женечка', 'жена': 'Женечка', 'никита': 'Никитушка', 'владимир': 'Вовочка', 'вова': 'Вовочка',
    'ольга': 'Олечка', 'максим': 'Максимка', 'кирилл': 'Кирюша', 'арсений': 'Сеня', 'матвей': 'Матвейка',
    'варвара': 'Варенька', 'варя': 'Варенька', 'милана': 'Миланочка', 'алиса': 'Алисочка', 'соня': 'Сонечка',
    'олег': 'Олежик', 'егор': 'Егорушка', 'семен': 'Сёмушка', 'семён': 'Сёмушка', 'лев': 'Лёвушка',
  };
  if (map[low]) return map[low];
  // feminine -а/-я: stem + очка/енька (soften velars & sibilants)
  if (/[аеия]$/.test(low) && m.length > 3) {
    const stem = m.slice(0, -1);
    if (/[гкхджцшчщ]$/i.test(stem)) return stem + 'енька';
    return stem + 'очка';
  }
  // masculine consonant: diminutive suffixes
  if (/[бвгджзийклмнпрстфхцчшщ]$/.test(low.slice(-1))) {
    if (/[дтсз]$/.test(low.slice(-1))) return m.slice(0, -1) + 'юша';
    return m + 'ик';
  }
  return m;
}

export function capName(v) {
  const s = String(v || '').trim().slice(0, 18);
  if (!s) return '';
  return s.length > 1 ? s.charAt(0).toUpperCase() + s.slice(1) : s.toUpperCase();
}
