// ============ Adaptive graphics quality (pure resolution helpers) ============
// The setting can be 'auto' (pick for the device), 'high' (cozy: shadows, high DPR)
// or 'low' (light: DPR 1, no dynamic shadows). main.js feeds real device hints in.

export const QUALITY_MODES = ['auto', 'high', 'low'];

export function isSoftwareRenderer(name = '') {
  return /swiftshader|llvmpipe|software|basic render|softpipe/i.test(String(name || ''));
}

// Gather the hints main.js knows about the device (pure, easy to test).
export function collectHints({ env = {}, webglRenderer = '' } = {}) {
  const nav = env.navigator || {};
  return {
    cores: Number(nav.hardwareConcurrency) || 0,
    memory: Number(nav.deviceMemory) || 0,
    dpr: Number(env.devicePixelRatio) || Number(nav.devicePixelRatio) || 1,
    mobile: !!env.mobile,
    lite: !!env.lite,
    saveData: !!(nav.connection && nav.connection.saveData),
    software: isSoftwareRenderer(webglRenderer),
  };
}

// Decide whether a device should get the light preset for 'auto'.
export function recommendQuality(hints = {}) {
  const h = hints || {};
  if (h.lite || h.software || h.saveData) return 'low';
  if (h.cores && h.cores <= 2) return 'low';
  if (h.memory && h.memory <= 2) return 'low';
  if (h.mobile && h.dpr >= 3 && h.cores && h.cores <= 4) return 'low';
  return 'high';
}

// Explicit user choices always win; 'auto' (or unknown) falls back to the device hint.
export function resolveQuality(pref, hints = {}) {
  if (pref === 'low' || pref === 'high') return pref;
  return recommendQuality(hints);
}

// Runtime FPS guard: after a window of frames, low FPS asks for a light downgrade.
export function shouldDowngrade({ frames = 0, totalDt = 0, minFps = 24, windowFrames = 120, windowSec = 3 } = {}) {
  if (frames < windowFrames || totalDt < windowSec) return false;
  return frames / totalDt < minFps;
}
