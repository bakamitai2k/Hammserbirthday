// ============ Atmosphere: soft pastel time-of-day palette (Animal Crossing mood) ============
// Pure module (no DOM / three) so it can be unit-tested and reused.
// Colours are 0xRRGGBB ints; intensities are plain numbers.

// Smooth daylight curve: 0 at night, 0.5 around 7:15 and 19:45, 1 from ~8:00 to ~19:00.
export function daylightAt(hour) {
  const h = ((Number(hour) % 24) + 24) % 24;
  const rise = Math.max(0, Math.min(1, (h - 6.5) / 1.5));
  const fall = 1 - Math.max(0, Math.min(1, (h - 19) / 1.5));
  return rise * fall;
}

const NIGHT = {
  top: 0x202a56, bot: 0x525b8e, fog: 0x4c5687,
  sky: 0x9aa8e6, gnd: 0x6b6496, hemi: .52,
  sun: 0xc3cdff, sunI: .74, el: .60, az: .74,
  fill: 0x8b97e8, fillI: .34, exp: 1.04, env: .55,
};

// Keyframes (hour -> palette). Must stay sorted; last key closes the day at 24.
const KEYS = [
  { h: 0, ...NIGHT },
  { h: 4.6, ...NIGHT },
  // first blush of dawn
  { h: 6.1, top: 0x6e78bd, bot: 0xf0b6c6, fog: 0xdbaec6, sky: 0xd6c4ea, gnd: 0xb88fbd, hemi: .62, sun: 0xffbf9a, sunI: 1.0, el: .28, az: .55, fill: 0xb3a9ec, fillI: .34, exp: 1.05, env: .58 },
  // peach sunrise
  { h: 7.7, top: 0x9dccf4, bot: 0xffdfd0, fog: 0xffe0d5, sky: 0xffecd9, gnd: 0xf0c5d2, hemi: .74, sun: 0xffd6a6, sunI: 1.6, el: .45, az: .62, fill: 0xcbdfff, fillI: .40, exp: 1.06, env: .66 },
  // clear pastel morning / day
  { h: 10.0, top: 0x82ccff, bot: 0xe2f4ff, fog: 0xdff1fb, sky: 0xfff8ee, gnd: 0xf4d6e0, hemi: .82, sun: 0xfff0cf, sunI: 2.0, el: .82, az: .70, fill: 0xd2e8ff, fillI: .46, exp: 1.06, env: .72 },
  { h: 15.6, top: 0x82ccff, bot: 0xe2f4ff, fog: 0xdff1fb, sky: 0xfff8ee, gnd: 0xf4d6e0, hemi: .82, sun: 0xfff0cf, sunI: 2.0, el: .82, az: .70, fill: 0xd2e8ff, fillI: .46, exp: 1.06, env: .72 },
  // golden hour
  { h: 17.6, top: 0xf6b9c8, bot: 0xfff0da, fog: 0xffead6, sky: 0xfff0e0, gnd: 0xf3d0d8, hemi: .76, sun: 0xffc48c, sunI: 1.7, el: .50, az: .72, fill: 0xe6c4e8, fillI: .42, exp: 1.04, env: .68 },
  // sunset
  { h: 19.2, top: 0xae93d4, bot: 0xffcbbd, fog: 0xf5c2c0, sky: 0xf2c6dc, gnd: 0xc497bd, hemi: .68, sun: 0xffa585, sunI: 1.18, el: .32, az: .74, fill: 0xbaa2e8, fillI: .38, exp: 1.03, env: .62 },
  // violet dusk
  { h: 20.5, top: 0x4d5794, bot: 0x8a6fae, fog: 0x786aa2, sky: 0xa8a4e0, gnd: 0x87709f, hemi: .56, sun: 0xbfb9ff, sunI: .82, el: .42, az: .74, fill: 0x9090e2, fillI: .32, exp: 1.03, env: .56 },
  { h: 22.0, ...NIGHT },
  { h: 24, ...NIGHT },
];

const COLOR_KEYS = ['top', 'bot', 'fog', 'sky', 'gnd', 'sun', 'fill'];
const NUM_KEYS = ['hemi', 'sunI', 'el', 'az', 'fillI', 'exp', 'env'];

// Soft weather moods. Each has a day and a night sky pair, plus multipliers.
export const WEATHER_MOODS = {
  sunny: null,
  cloudy: { topDay: 0xb6c4de, botDay: 0xe4e0ea, topNight: 0x2b3458, botNight: 0x4a5379, sunMul: .62, hemiMul: .96, amount: .72, fogNear: 20, fogFar: 46, glow: .18 },
  rain: { topDay: 0x98a6c2, botDay: 0xc6cada, topNight: 0x252d50, botNight: 0x3d4668, sunMul: .42, hemiMul: .90, amount: .82, fogNear: 14, fogFar: 36, glow: .30 },
  snow: { topDay: 0xc7d6ea, botDay: 0xf2f0f6, topNight: 0x333e68, botNight: 0x596182, sunMul: .72, hemiMul: 1.02, amount: .78, fogNear: 16, fogFar: 40, glow: .24 },
};

function mixHex(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * t), g = Math.round(ag + (bg - ag) * t), bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}
const smooth = t => t * t * (3 - 2 * t);

export function sampleAtmosphere(hour, weather = 'sunny') {
  const h = Math.max(0, Math.min(24, ((Number(hour) % 24) + 24) % 24));
  let i = 0;
  while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const raw = (h - a.h) / Math.max(1e-6, b.h - a.h);
  const t = smooth(Math.max(0, Math.min(1, raw)));
  const out = { hour: h, weather };
  for (const k of COLOR_KEYS) out[k] = mixHex(a[k], b[k], t);
  for (const k of NUM_KEYS) out[k] = a[k] + (b[k] - a[k]) * t;

  const day = daylightAt(h);
  out.daylight = day;
  out.night = day < .35;
  out.stars = Math.max(0, Math.min(1, 1 - day * 1.7));
  out.fogNear = 26; out.fogFar = 52;
  out.glow = 0;

  const mood = WEATHER_MOODS[weather] || null;
  if (mood) {
    const k = mood.amount;
    // mix day/night weather sky by daylight so gloomy nights stay dark
    const wTop = mixHex(mood.topNight, mood.topDay, day);
    const wBot = mixHex(mood.botNight, mood.botDay, day);
    out.top = mixHex(out.top, wTop, k);
    out.bot = mixHex(out.bot, wBot, k);
    out.fog = mixHex(out.fog, mixHex(mood.botNight, mood.botDay, day), k);
    out.sunI *= mood.sunMul;
    out.hemi *= mood.hemiMul;
    out.fillI *= .85;
    out.fogNear = mood.fogNear; out.fogFar = mood.fogFar;
    out.glow = mood.glow;
  }
  return out;
}
