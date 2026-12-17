// ============ Garden logic (pure functions; no DOM / three.js) ============
// A plant grows with calendar days (real time) and gets up to +2 bonus days for watering.
// Rain waters every dry bed for free.

import { CROPS, PLOT_COUNT, seedIdFor } from './data.js';

export function emptyPlots() { return new Array(PLOT_COUNT).fill(null); }

export function plantCrop(plots, idx, cropId, todayIdx, todayKey) {
  if (idx < 0 || idx >= plots.length || plots[idx]) return { ok: false, reason: 'busy' };
  const crop = CROPS[cropId];
  if (!crop) return { ok: false, reason: 'unknown' };
  plots[idx] = { crop: cropId, plantedDay: todayIdx, plantedOn: todayKey || null, waters: 0, wateredOn: null };
  return { ok: true, plot: plots[idx] };
}

export function growthInfo(plot, todayIdx) {
  if (!plot) return null;
  const crop = CROPS[plot.crop];
  if (!crop) return null;
  const age = Math.max(0, todayIdx - (plot.plantedDay ?? todayIdx));
  const bonus = Math.min(2, plot.waters || 0);
  const progress = age + bonus;
  const ratio = Math.min(1, progress / crop.days);
  const ready = progress >= crop.days;
  let stage;
  if (ready) stage = 4;
  else if (progress <= 0) stage = 0;
  else if (ratio < 0.45) stage = 1;
  else if (ratio < 0.8) stage = 2;
  else stage = 3;
  return {
    ratio, progress, ready, stage, crop,
    daysLeft: Math.max(0, Math.ceil(crop.days - progress)),
    wateredToday: false,
  };
}

export function isWateredOn(plot, todayKey) {
  return !!plot && plot.wateredOn === todayKey;
}

export function waterPlot(plot, todayKey, todayIdx) {
  if (!plot) return { ok: false, reason: 'empty' };
  if (isWateredOn(plot, todayKey)) return { ok: false, reason: 'already' };
  const info = growthInfo(plot, todayIdx);
  if (info.ready) return { ok: false, reason: 'ready' };
  plot.waters = Math.min(2 + 10, (plot.waters || 0) + 1); // keep count, growth caps bonus at 2
  plot.wateredOn = todayKey;
  return { ok: true, info: growthInfo(plot, todayIdx) };
}

export function waterAll(plots, todayKey, todayIdx) {
  let n = 0;
  for (const plot of plots) {
    if (!plot) continue;
    const r = waterPlot(plot, todayKey, todayIdx);
    if (r.ok) n++;
  }
  return n;
}

// rain waters every bed that is not ready yet (called when a rainy day begins)
export function applyRain(plots, todayKey, todayIdx) {
  let n = 0;
  for (const plot of plots) {
    if (!plot) continue;
    const info = growthInfo(plot, todayIdx);
    if (!info || info.ready) continue;
    if (plot.wateredOn === todayKey) continue;
    plot.waters = (plot.waters || 0) + 1;
    plot.wateredOn = todayKey;
    n++;
  }
  return n;
}

export function harvestPlot(plots, idx, todayIdx) {
  const plot = plots[idx];
  if (!plot) return { ok: false, reason: 'empty' };
  const info = growthInfo(plot, todayIdx);
  if (!info || !info.ready) return { ok: false, reason: 'not-ready', info };
  const crop = CROPS[plot.crop];
  plots[idx] = null;
  return { ok: true, crop: crop.id, item: crop.id, count: crop.yield };
}

export function countReady(plots, todayIdx) {
  let n = 0;
  for (const p of plots) {
    if (!p) continue;
    const info = growthInfo(p, todayIdx);
    if (info && info.ready) n++;
  }
  return n;
}

export function countPlanted(plots) {
  return plots.reduce((n, p) => n + (p ? 1 : 0), 0);
}

export const STAGE_LABEL = ['Семечко в земле', 'Росточек', 'Подрастает', 'Созревает', 'Готово к сбору!'];

export function seedItemId(cropId) { return seedIdFor(cropId); }

// pick a random seed reward for daily mail
export function randomSeed(rnd = Math.random) {
  const ids = Object.keys(CROPS);
  return 'seed_' + ids[Math.floor(rnd() * ids.length) % ids.length];
}
