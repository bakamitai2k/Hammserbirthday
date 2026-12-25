import { describe, test, expect } from 'bun:test';
import {
  VIEW_DEFAULT, VIEW_LIMITS, defaultView, wrapYaw, clampPitch, clampZoom,
  orbitOffset, dragView, zoomFromWheel, blendToDefault, DRAG_YAW_PER_PX, DRAG_PITCH_PER_PX,
  introCloseupPose, INTRO_SHOT,
} from '../cameraRig.js';

describe('cameraRig: orbit camera', () => {
  test('default view keeps the original framing (positive yaw, looking down)', () => {
    const v = defaultView();
    expect(v).toEqual({ yaw: VIEW_DEFAULT.yaw, pitch: VIEW_DEFAULT.pitch, dist: VIEW_DEFAULT.dist });
    const o = orbitOffset(v, 1, 1);
    expect(Math.hypot(o.x, o.y, o.z)).toBeCloseTo(v.dist, 5);
    expect(o.x).toBeGreaterThan(0); expect(o.z).toBeGreaterThan(0); expect(o.y).toBeGreaterThan(0);
    expect(o.y).toBeCloseTo(12.54, 1);
  });

  test('yaw wraps into (-PI, PI]', () => {
    expect(wrapYaw(0)).toBe(0);
    expect(wrapYaw(Math.PI * 2)).toBeCloseTo(0, 6);
    expect(wrapYaw(Math.PI)).toBeCloseTo(Math.PI, 6);
    expect(wrapYaw(Math.PI + .1)).toBeCloseTo(-Math.PI + .1, 6);
    expect(wrapYaw(-Math.PI * 3 - .5)).toBeCloseTo(Math.PI - .5, 6);
    expect(wrapYaw(NaN)).toBe(0);
  });

  test('pitch and zoom clamp to safe limits', () => {
    expect(clampPitch(-5)).toBe(VIEW_LIMITS.minPitch);
    expect(clampPitch(99)).toBe(VIEW_LIMITS.maxPitch);
    expect(clampPitch(NaN)).toBe(VIEW_DEFAULT.pitch);
    expect(clampZoom(.01)).toBe(VIEW_LIMITS.minZoom);
    expect(clampZoom(99)).toBe(VIEW_LIMITS.maxZoom);
    expect(clampZoom(NaN)).toBe(1);
  });

  test('zoom and distScale scale the orbit radius', () => {
    const v = defaultView();
    const base = orbitOffset(v, 1, 1), near = orbitOffset(v, 1.3, 1), far = orbitOffset(v, 1, 1.5);
    expect(Math.hypot(near.x, near.y, near.z)).toBeCloseTo(VIEW_DEFAULT.dist / 1.3, 5);
    expect(Math.hypot(far.x, far.y, far.z)).toBeCloseTo(VIEW_DEFAULT.dist * 1.5, 5);
    // zoom alone never changes the pitch angle
    expect(Math.atan2(near.y, Math.hypot(near.x, near.z))).toBeCloseTo(v.pitch, 6);
  });

  test('dragging right spins yaw negative; dragging down tilts up (clamped)', () => {
    const v = defaultView();
    const r = dragView(v, 40, 0);
    expect(r.yaw).toBeCloseTo(v.yaw - 40 * DRAG_YAW_PER_PX, 6);
    expect(r.pitch).toBe(v.pitch);
    const d = dragView(v, 0, 30);
    expect(d.pitch).toBeCloseTo(v.pitch + 30 * DRAG_PITCH_PER_PX, 6);
    expect(dragView(v, 0, 100000).pitch).toBe(VIEW_LIMITS.maxPitch);
    expect(dragView(v, 0, -100000).pitch).toBe(VIEW_LIMITS.minPitch);
    // yaw wraps cleanly after a big horizontal drag
    const big = dragView(v, 100000, 0);
    expect(big.yaw).toBeGreaterThanOrEqual(-Math.PI); expect(big.yaw).toBeLessThanOrEqual(Math.PI);
  });

  test('wheel zooms in on negative delta and clamps', () => {
    expect(zoomFromWheel(1, -120)).toBeGreaterThan(1);
    expect(zoomFromWheel(1, 120)).toBeLessThan(1);
    expect(zoomFromWheel(1, -100000)).toBe(VIEW_LIMITS.maxZoom);
    expect(zoomFromWheel(1, 100000)).toBe(VIEW_LIMITS.minZoom);
    // roundtrip is symmetric
    expect(zoomFromWheel(zoomFromWheel(1, -250), 250)).toBeCloseTo(1, 6);
    expect(zoomFromWheel(1, 0)).toBe(1);
  });

  test('blendToDefault eases back to the default view', () => {
    const v = { yaw: 2.4, pitch: .2, dist: 12 };
    expect(blendToDefault(v, 0)).toEqual(v);
    const mid = blendToDefault(v, .5);
    expect(mid.yaw).toBeCloseTo((v.yaw + VIEW_DEFAULT.yaw) / 2, 6);
    expect(mid.pitch).toBeCloseTo((v.pitch + VIEW_DEFAULT.pitch) / 2, 6);
    expect(mid.dist).toBeCloseTo((v.dist + VIEW_DEFAULT.dist) / 2, 6);
    expect(blendToDefault(v, 1)).toEqual(defaultView());
    expect(blendToDefault(v, 9)).toEqual(defaultView());
  });

  test('intro close-up sits right in front of the hamster face at eye level', () => {
    const head = { x: .55, y: 1.62, z: 1.35 };
    const view = { yaw: VIEW_DEFAULT.yaw, pitch: 1.0, dist: 24 };
    const p = introCloseupPose(head, view, INTRO_SHOT.dist);
    expect(p.look).toEqual(head);
    const dx = p.pos.x - head.x, dy = p.pos.y - head.y, dz = p.pos.z - head.z;
    expect(Math.hypot(dx, dy, dz)).toBeCloseTo(INTRO_SHOT.dist, 5);
    // camera sits along the hamster's facing yaw (the hamster turns to face the lens)
    expect(dx).toBeCloseTo(Math.sin(view.yaw) * Math.cos(INTRO_SHOT.pitch) * INTRO_SHOT.dist, 5);
    expect(dz).toBeCloseTo(Math.cos(view.yaw) * Math.cos(INTRO_SHOT.pitch) * INTRO_SHOT.dist, 5);
    expect(dy).toBeCloseTo(Math.sin(INTRO_SHOT.pitch) * INTRO_SHOT.dist, 5);
    // always eye-level and clamped, even with odd inputs or a portrait pull-back
    const q = introCloseupPose(head, { yaw: view.yaw, pitch: .2 }, 3.2);
    expect(Math.hypot(q.pos.x - head.x, q.pos.y - head.y, q.pos.z - head.z)).toBeCloseTo(3.2, 5);
    expect(introCloseupPose(head, view, .1).dist).toBe(1.4);
    expect(introCloseupPose(head, view, 99).dist).toBe(6);
    expect(introCloseupPose(undefined, undefined).look).toEqual({ x: 0, y: 1.5, z: 0 });
  });

  test('orbitOffset tolerates missing fields', () => {
    const o = orbitOffset(undefined, 1, 1);
    expect(Math.hypot(o.x, o.y, o.z)).toBeCloseTo(VIEW_DEFAULT.dist, 5);
    const bad = orbitOffset({ yaw: 'x', pitch: 'y', dist: 'z' }, NaN, NaN);
    expect(Number.isFinite(bad.x) && Number.isFinite(bad.y) && Number.isFinite(bad.z)).toBe(true);
  });
});
