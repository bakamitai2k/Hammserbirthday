// ============ Chibi portrait renderer (3D rigs -> round VN avatars) ============
// Renders a head-and-shoulders portrait of every character once at boot into a
// small PNG data URL, so the visual-novel window shows the actual chibi
// characters instead of emoji. Reuses the main WebGL renderer (no second GL
// context): it draws into a 256px corner of the canvas and crops it out.

import * as THREE from 'three';

export function renderPortraits({ renderer, chars, env = null, size = 256, bg = 0xfff2f7 } = {}) {
  if (!renderer || !renderer.domElement || typeof document === 'undefined') return {};
  const ps = new THREE.Scene();
  ps.background = new THREE.Color(bg);
  if (env) ps.environment = env;
  ps.add(new THREE.HemisphereLight(0xfff4e0, 0xf7cfe0, 1.0));
  const key = new THREE.DirectionalLight(0xffe6b8, 2.25); key.position.set(2.4, 4.2, 5); ps.add(key);
  const fill = new THREE.DirectionalLight(0xcfe4ff, .6); fill.position.set(-4, 2.2, 3); ps.add(fill);
  const rim = new THREE.DirectionalLight(0xffd9ea, .6); rim.position.set(-3, 3.2, -4); ps.add(rim);

  const cam = new THREE.PerspectiveCamera(26, 1, .1, 30);
  cam.position.set(.52, 1.6, 2.95);
  cam.lookAt(0, 1.2, 0);

  const canvas = renderer.domElement;
  const vp = Math.max(64, Math.min(size, canvas.width, canvas.height));
  const pr = typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : 1;
  const css = vp / (pr || 1);
  const prevVp = new THREE.Vector4(), prevSc = new THREE.Vector4();
  let hadViewport = false, prevScTest = false, prevAutoClear = true;
  const prevClear = new THREE.Color(); let prevAlpha = 1;
  try {
    renderer.getViewport(prevVp); renderer.getScissor(prevSc);
    hadViewport = true;
    prevScTest = renderer.getScissorTest();
    prevAutoClear = renderer.autoClear;
    renderer.getClearColor(prevClear); prevAlpha = renderer.getClearAlpha();
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, css, css);
    renderer.setScissor(0, 0, css, css);
  } catch (e) {}

  const c2 = document.createElement('canvas');
  c2.width = vp; c2.height = vp;
  const ctx = c2.getContext('2d');
  const out = {};
  const box = new THREE.Box3();
  try {
    for (const [name, obj] of Object.entries(chars || {})) {
      if (!obj) continue;
      try {
        const wrap = new THREE.Group();
        const clone = obj.clone(true);
        clone.visible = true;
        clone.position.set(0, 0, 0);
        clone.rotation.set(0, 0, 0);
        // hide helper sprites (sleep ZZZ etc.) and force eyes open
        clone.traverse(o => {
          if (o.isSprite) o.visible = false;
          if (o.userData && o.userData.isEye) o.scale.y = 1;
        });
        wrap.add(clone);
        box.setFromObject(clone);
        const h = Math.max(.01, box.max.y - box.min.y);
        wrap.scale.setScalar(1.9 / h);
        clone.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        ps.add(wrap);
        renderer.render(ps, cam);
        if (ctx) {
          ctx.clearRect(0, 0, vp, vp);
          ctx.drawImage(canvas, 0, canvas.height - vp, vp, vp, 0, 0, vp, vp);
          out[name] = c2.toDataURL('image/png');
        }
        ps.remove(wrap);
      } catch (e) { /* skip this portrait */ }
    }
  } finally {
    try {
      renderer.setScissorTest(prevScTest);
      if (hadViewport) { renderer.setViewport(prevVp); renderer.setScissor(prevSc); }
      renderer.autoClear = prevAutoClear;
      renderer.setClearColor(prevClear, prevAlpha);
    } catch (e) {}
  }
  return out;
}
