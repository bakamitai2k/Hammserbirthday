// ============ Orbit camera rig (pure math, no DOM / three) ============
// Spherical orbit around the diorama centre: drag to spin/tilt, wheel or pinch to zoom.
// The default view reproduces the original cozy Animal-Crossing-style framing,
// pulled back for the enlarged island: camera at look + (13.4, 12.5, 15.4).

export const VIEW_DEFAULT = Object.freeze({ yaw: 0.7157, pitch: 0.5496, dist: 24.0 });
export const VIEW_LIMITS = Object.freeze({ minPitch: 0.16, maxPitch: 1.22, minZoom: 0.72, maxZoom: 1.38 });

const TAU = Math.PI * 2;
const num = (v, fallback) => (Number.isFinite(+v) ? +v : fallback);

export function defaultView() {
  return { yaw: VIEW_DEFAULT.yaw, pitch: VIEW_DEFAULT.pitch, dist: VIEW_DEFAULT.dist };
}

// keep yaw in (-PI, PI] so it never drifts off to huge floats after many spins
export function wrapYaw(y) {
  let v = num(y, 0) % TAU;
  if (v > Math.PI) v -= TAU;
  if (v <= -Math.PI) v += TAU;
  return v;
}

export function clampPitch(p) {
  return Math.max(VIEW_LIMITS.minPitch, Math.min(VIEW_LIMITS.maxPitch, num(p, VIEW_DEFAULT.pitch)));
}

export function clampZoom(z) {
  return Math.max(VIEW_LIMITS.minZoom, Math.min(VIEW_LIMITS.maxZoom, num(z, 1)));
}

// Camera offset from the look-at point.
// `zoom` > 1 moves closer, `distScale` adapts the framing for narrow / portrait screens.
export function orbitOffset(view, zoom = 1, distScale = 1) {
  const yaw = num(view?.yaw, VIEW_DEFAULT.yaw);
  const pitch = clampPitch(view?.pitch);
  const dist = Math.max(6.5, num(view?.dist, VIEW_DEFAULT.dist));
  const r = dist * Math.max(.2, num(distScale, 1)) / clampZoom(zoom);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return { x: Math.sin(yaw) * cp * r, y: sp * r, z: Math.cos(yaw) * cp * r };
}

// Pointer drag (in CSS pixels) -> next yaw / pitch.
// Dragging right pushes the island to the right; dragging down tilts the camera up.
export const DRAG_YAW_PER_PX = 0.0062;
export const DRAG_PITCH_PER_PX = 0.0042;
export function dragView(view, dx, dy) {
  return {
    yaw: wrapYaw(num(view?.yaw, VIEW_DEFAULT.yaw) - num(dx, 0) * DRAG_YAW_PER_PX),
    pitch: clampPitch(num(view?.pitch, VIEW_DEFAULT.pitch) + num(dy, 0) * DRAG_PITCH_PER_PX),
  };
}

// Wheel / pinch zoom factor: wheel up (negative deltaY) zooms in.
export function zoomFromWheel(current, deltaY) {
  return clampZoom(num(current, 1) * Math.exp(-num(deltaY, 0) * 0.0011));
}

// Opening cutscene close-up: a tiny cinematic camera right in front of Hammy's face.
// The hamster faces the camera along its yaw, so the lens sits at that same azimuth
// with a low, eye-level pitch; the head fills most of the frame like a portrait close-up.
export const INTRO_SHOT = Object.freeze({ pitch: 0.11, dist: 2.35, lookLift: 0 });
export function introCloseupPose(head, view, dist = INTRO_SHOT.dist) {
  const yaw = wrapYaw(num(view?.yaw, VIEW_DEFAULT.yaw));
  const pitch = INTRO_SHOT.pitch;
  const d = Math.max(1.4, Math.min(6, num(dist, INTRO_SHOT.dist)));
  const look = {
    x: num(head?.x, 0),
    y: num(head?.y, 1.5) + INTRO_SHOT.lookLift,
    z: num(head?.z, 0),
  };
  const cp = Math.cos(pitch);
  return {
    yaw,
    pitch,
    dist: d,
    look,
    pos: {
      x: look.x + Math.sin(yaw) * cp * d,
      y: look.y + Math.sin(pitch) * d,
      z: look.z + Math.cos(yaw) * cp * d,
    },
  };
}

// Blend a view toward the default framing (used by the reset button); t in [0, 1].
export function blendToDefault(view, t) {
  const k = Math.max(0, Math.min(1, num(t, 0)));
  const d = VIEW_DEFAULT;
  return {
    yaw: view.yaw + (d.yaw - view.yaw) * k,
    pitch: view.pitch + (d.pitch - view.pitch) * k,
    dist: view.dist + (d.dist - view.dist) * k,
  };
}
