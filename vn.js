// ============ Visual-novel dialogue player (DOM, no external deps) ============
import { FRIENDS } from './story.js';

export function createVN(root, opts = {}) {
  root.innerHTML = `
    <div class="vn-backdrop"></div>
    <div class="vn-stage" role="dialog" aria-modal="true" aria-label="Диалог">
      <div class="vn-top">
        <span class="vn-title" id="vn-title"></span>
        <button class="vn-skip" id="vn-skip" type="button" title="Пропустить сцену">Пропустить ⏭</button>
      </div>
      <div class="vn-portrait" id="vn-portrait"><span id="vn-emoji">🐹</span></div>
      <div class="vn-box" id="vn-box">
        <div class="vn-head"><span class="vn-name" id="vn-name"></span><span class="vn-sub" id="vn-sub"></span></div>
        <div class="vn-text" id="vn-text"></div>
        <div class="vn-choices" id="vn-choices"></div>
        <div class="vn-foot">
          <span class="vn-hint" id="vn-hint">Нажми, чтобы продолжить ▸</span>
          <button class="vn-next" id="vn-next" type="button" aria-label="Далее">▸</button>
        </div>
      </div>
    </div>`;
  const el = {
    title: root.querySelector('#vn-title'), portrait: root.querySelector('#vn-portrait'),
    emoji: root.querySelector('#vn-emoji'), name: root.querySelector('#vn-name'), sub: root.querySelector('#vn-sub'),
    text: root.querySelector('#vn-text'), choices: root.querySelector('#vn-choices'), hint: root.querySelector('#vn-hint'),
    next: root.querySelector('#vn-next'), skip: root.querySelector('#vn-skip'), box: root.querySelector('#vn-box'),
  };

  let cur = null; // { scene, lines, i, chars, timer, resolve, phase: 'typing'|'wait'|'choice' }
  let portraits = opts.portraits || {};
  let prevFocus = null;
  root.setAttribute('tabindex', '-1');

  function setSpeaker(who) {
    const f = FRIENDS[who] || FRIENDS.narrator;
    el.name.textContent = f.name || '';
    el.sub.textContent = f.sub || '';
    const url = portraits[who];
    el.emoji.classList.toggle('img', !!url);
    if (url) {
      if (el.emoji.dataset.who !== who) { el.emoji.innerHTML = `<img class="vn-portrait-img" alt="" src="${url}">`; el.emoji.dataset.who = who; }
    } else { el.emoji.textContent = f.ico || '✨'; el.emoji.dataset.who = ''; }
    el.portrait.style.setProperty('--vn-color', f.color || '#fff4e2');
    el.portrait.classList.toggle('narrator', who === 'narrator');
    el.portrait.classList.toggle('player', who === 'player');
    root.dataset.who = who;
  }

  function stopTyping() { if (cur && cur.timer) { clearInterval(cur.timer); cur.timer = null; } }

  function showLine() {
    if (!cur) return;
    const line = cur.lines[cur.i];
    if (!line) { toChoicesOrEnd(); return; }
    setSpeaker(line.who);
    const text = line.text || '';
    cur.phase = 'typing'; cur.chars = 0;
    el.text.textContent = '';
    el.choices.innerHTML = '';
    el.hint.style.visibility = 'hidden';
    el.box.classList.remove('choice-time');
    stopTyping();
    if (opts.instant) { cur.chars = text.length; el.text.textContent = text; finishTyping(); return; }
    cur.timer = setInterval(() => {
      cur.chars = Math.min(text.length, cur.chars + 2);
      el.text.textContent = text.slice(0, cur.chars);
      if (cur.chars >= text.length) finishTyping();
    }, 16);
    if (line.who !== 'narrator' && opts.onLine) { try { opts.onLine(line.who); } catch (e) {} }
  }

  function finishTyping() {
    if (!cur) return;
    stopTyping();
    const line = cur.lines[cur.i];
    el.text.textContent = line ? line.text : '';
    cur.phase = cur.i >= cur.lines.length - 1 && cur.scene.choices && cur.scene.choices.length ? 'wait-last' : 'wait';
    el.hint.style.visibility = 'visible';
    el.hint.textContent = cur.i >= cur.lines.length - 1 && cur.scene.choices && cur.scene.choices.length
      ? 'Выбери ответ ▸' : 'Нажми, чтобы продолжить ▸';
  }

  function toChoicesOrEnd() {
    if (!cur) return;
    stopTyping();
    const scene = cur.scene;
    if (scene.choices && scene.choices.length && !cur.choiceDone) {
      cur.phase = 'choice';
      el.hint.style.visibility = 'hidden';
      el.box.classList.add('choice-time');
      el.choices.innerHTML = scene.choices.map(c =>
        `<button class="vn-choice" type="button" data-choice="${c.id}">${escapeHTML(c.text)}</button>`).join('');
      el.choices.querySelectorAll('.vn-choice').forEach(b => b.addEventListener('click', ev => {
        ev.stopPropagation(); choose(b.dataset.choice);
      }));
      return;
    }
    end(cur.lastChoice || null);
  }

  function choose(choiceId) {
    if (!cur || cur.phase === 'choice-done') return;
    const c = (cur.scene.choices || []).find(x => x.id === choiceId);
    if (!c) return;
    cur.choiceDone = true; cur.lastChoice = c;
    el.choices.innerHTML = '';
    el.box.classList.remove('choice-time');
    // replay reply lines, then finish
    cur.lines = c.reply || [];
    cur.i = 0;
    cur.phase = 'wait';
    if (opts.onChoice) { try { opts.onChoice(c); } catch (e) {} }
    if (cur.lines.length) showLine(); else end(c);
  }

  function end(choice) {
    if (!cur) return;
    stopTyping();
    const resolve = cur.resolve;
    cur = null;
    root.classList.remove('show');
    setTimeout(() => { if (!cur) root.classList.add('hidden'); }, 280);
    const back = prevFocus; prevFocus = null;
    if (back && back.isConnected) setTimeout(() => { if (!cur) try { back.focus({ preventScroll: true }); } catch (e) {} }, 0);
    if (resolve) resolve(choice ? { choiceId: choice.id, choice } : { choiceId: null, choice: null });
  }

  function advance() {
    if (!cur) return;
    if (cur.phase === 'typing') { cur.chars = 1e9; finishTyping(); return; }
    if (cur.phase === 'choice' || cur.phase === 'choice-done') return;
    if (cur.phase === 'wait-last') { toChoicesOrEnd(); return; }
    cur.i++;
    if (cur.i < cur.lines.length) showLine(); else toChoicesOrEnd();
  }

  el.next.addEventListener('click', ev => { ev.stopPropagation(); advance(); });
  el.box.addEventListener('click', ev => {
    if (ev.target.closest('.vn-choice')) return;
    if (cur && cur.phase !== 'choice') advance();
  });
  el.skip.addEventListener('click', ev => {
    ev.stopPropagation();
    if (!cur) return;
    if (cur.scene.choices && cur.scene.choices.length && !cur.choiceDone) {
      // cannot skip a choice: jump to the choices
      stopTyping(); el.text.textContent = cur.lines[cur.lines.length - 1]?.text || '';
      toChoicesOrEnd(); return;
    }
    end(cur.lastChoice || null);
  });
  root.addEventListener('keydown', e => {
    if (!cur) return;
    if (e.key === 'Tab') {
      // keep keyboard focus inside the dialogue overlay
      const list = Array.from(root.querySelectorAll('button:not([disabled])')).filter(el => el.offsetParent !== null);
      if (!list.length) { e.preventDefault(); root.focus(); return; }
      const first = list[0], last = list[list.length - 1], a = document.activeElement;
      if (a === root) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
      if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); return; }
      if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); return; }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      if (e.target && e.target.closest && e.target.closest('.vn-skip')) return;
      e.preventDefault(); advance();
    }
  });

  function play(scene, playOpts = {}) {
    if (cur) end(null);
    return new Promise(resolve => {
      cur = { scene, lines: scene.lines || [], i: 0, timer: null, resolve, phase: 'wait', lastChoice: null, choiceDone: false };
      const a = document.activeElement;
      prevFocus = (a && a !== document.body && !root.contains(a)) ? a : null;
      el.title.textContent = scene.title || '';
      el.choices.innerHTML = '';
      root.classList.remove('hidden');
      // focus immediately (not only in rAF) so keyboard users and screen readers land in the scene
      try { root.focus({ preventScroll: true }); } catch (e) { root.focus(); }
      requestAnimationFrame(() => { root.classList.add('show'); if (!root.contains(document.activeElement)) { try { root.focus({ preventScroll: true }); } catch (e) {} } });
      showLine();
    });
  }

  return {
    play,
    setPortraits(map) { portraits = map || {}; },
    isOpen: () => !!cur,
    advance,
    skip: () => el.skip.click(),
    close: () => end(null),
    choose: id => choose(id),
    get scene() { return cur ? cur.scene : null; },
  };
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
