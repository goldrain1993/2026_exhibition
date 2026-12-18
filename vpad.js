/* 바이브 코딩 전시관 — 태블릿용 가상 조작 패드
   작품 HTML에 <script src="../vpad.js" data-vpad='{...}'></script> 로 넣으면 동작합니다.
   설정 키:
     stick   : "wasd" | "arrows"         → 왼쪽 아래 조이스틱 (누르는 동안 키 입력)
     buttons : [{label, key, code, kc, hold}] → 오른쪽 아래 버튼
     zoom    : true                      → 확대/축소 버튼 (마우스 휠 대신)
     zoomTarget : "css selector"          → 휠을 보낼 요소 (없으면 가장 큰 canvas)
     rclick  : true                      → "우클릭" 버튼: 누른 뒤 화면을 한 번 터치하면 우클릭
     drag    : true                      → 손가락 드래그를 마우스 드래그로 바꿔 줌
     pinch   : true                      → 두 손가락 벌리기/오므리기를 마우스 휠로 바꿔 줌
     open    : true | false              → 처음에 패드를 펼쳐 둘지
*/
(function () {
  const me = document.currentScript;
  let cfg = {};
  try { cfg = JSON.parse(me.getAttribute('data-vpad') || '{}'); } catch (e) {}

  const KEYMAP = {
    KeyW: ['w', 87], KeyA: ['a', 65], KeyS: ['s', 83], KeyD: ['d', 68], KeyE: ['e', 69],
    ArrowUp: ['ArrowUp', 38], ArrowDown: ['ArrowDown', 40], ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39],
    Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], ShiftLeft: ['Shift', 16],
    Digit1: ['1', 49], Digit2: ['2', 50], Digit3: ['3', 51], Digit4: ['4', 52], Digit5: ['5', 53]
  };
  function sendKey(type, code) {
    let m = KEYMAP[code];
    if (!m && /^Key[A-Z]$/.test(code)) m = [code[3].toLowerCase(), code.charCodeAt(3)];
    if (!m && code === 'ShiftRight') m = ['Shift', 16];
    m = m || [code, 0];
    const ev = new KeyboardEvent(type, { key: m[0], code, keyCode: m[1], which: m[1], bubbles: true, cancelable: true, shiftKey: code === 'ShiftLeft' && type === 'keydown' });
    try { Object.defineProperty(ev, 'keyCode', { get: () => m[1] }); Object.defineProperty(ev, 'which', { get: () => m[1] }); } catch (e) {}
    const a = document.activeElement;
    const tgt = (a && a !== document.body && !/INPUT|TEXTAREA|SELECT/.test(a.tagName)) ? a : document.body;
    tgt.dispatchEvent(ev);
  }

  /* ---------- 스타일 ---------- */
  const css = `
  #vp-root{position:fixed;inset:0;pointer-events:none;z-index:2147483000;font-family:system-ui,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;-webkit-user-select:none;user-select:none}
  #vp-root *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  #vp-toggle{position:absolute;right:10px;top:50%;transform:translateY(-50%);pointer-events:auto;touch-action:none;
    background:rgba(20,20,24,.78);color:#fff;border:2px solid rgba(255,255,255,.55);border-radius:28px;padding:10px 14px;font-size:15px;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.35)}
  #vp-toggle.on{background:rgba(217,119,87,.92);border-color:#fff}
  .vp-pad{position:absolute;bottom:18px;pointer-events:none;touch-action:none;display:none}
  .vp-pad>*,.vp-btn{pointer-events:auto}
  #vp-root.open .vp-pad{display:block}
  #vp-left{left:18px}
  #vp-right{right:18px;display:none;flex-wrap:wrap-reverse;justify-content:flex-end;gap:10px;max-width:300px}
  #vp-root.open #vp-right{display:flex}
  .vp-stick{width:150px;height:150px;border-radius:50%;background:rgba(20,20,24,.38);border:2px solid rgba(255,255,255,.6);position:relative;backdrop-filter:blur(2px)}
  .vp-knob{position:absolute;left:50%;top:50%;width:62px;height:62px;margin:-31px 0 0 -31px;border-radius:50%;background:rgba(255,255,255,.85);box-shadow:0 2px 8px rgba(0,0,0,.35)}
  .vp-lbl{position:absolute;color:#fff;font-weight:800;font-size:13px;text-shadow:0 1px 3px #000}
  .vp-btn{min-width:66px;height:66px;padding:0 12px;border-radius:33px;border:2px solid rgba(255,255,255,.7);background:rgba(20,20,24,.5);color:#fff;
    font-size:15px;font-weight:800;display:flex;align-items:center;justify-content:center;line-height:1.1;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.3)}
  .vp-btn.down,.vp-btn.armed{background:rgba(217,119,87,.95);border-color:#fff}
  #vp-tip{position:absolute;right:10px;top:calc(50% + 34px);max-width:220px;background:rgba(20,20,24,.85);color:#fff;font-size:13px;line-height:1.4;padding:8px 11px;border-radius:12px;pointer-events:none;transition:opacity .6s}
  `;
  const st = document.createElement('style'); st.textContent = css;

  function build() {
    document.head.appendChild(st);
    const root = document.createElement('div'); root.id = 'vp-root';
    if (cfg.open) root.classList.add('open');
    root.innerHTML = `<button id="vp-toggle" type="button">🎮 조작 패드</button>
      <div class="vp-pad" id="vp-left"></div><div class="vp-pad" id="vp-right"></div>
      <div id="vp-tip">PC 키보드·마우스로 만든 작품이에요. 🎮 버튼으로 터치용 조작 패드를 켜고 끌 수 있어요.</div>`;
    document.body.appendChild(root);
    const $ = s => root.querySelector(s);
    const toggle = $('#vp-toggle');
    const sync = () => toggle.classList.toggle('on', root.classList.contains('open'));
    sync();
    setTimeout(() => { const t = $('#vp-tip'); if (t) { t.style.opacity = 0; setTimeout(() => t.remove(), 700); } }, 6000);

    // 토글 버튼: 탭하면 열고 닫기, 끌면 위아래로 이동
    let ty0 = null, moved = false, top0 = 0;
    toggle.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ty0 = e.clientY; moved = false; top0 = toggle.getBoundingClientRect().top; try { toggle.setPointerCapture(e.pointerId); } catch (_) {} });
    toggle.addEventListener('pointermove', e => { if (ty0 === null) return; const dy = e.clientY - ty0; if (Math.abs(dy) > 8) moved = true; if (moved) { toggle.style.top = Math.max(8, Math.min(innerHeight - 56, top0 + dy)) + 'px'; toggle.style.transform = 'none'; } });
    toggle.addEventListener('pointerup', e => { e.stopPropagation(); if (!moved) { root.classList.toggle('open'); sync(); } ty0 = null; });

    // 패드 위의 터치는 작품으로 넘어가지 않게
    ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchmove', 'touchend', 'wheel', 'contextmenu'].forEach(t =>
      root.addEventListener(t, e => { if (e.target !== root) e.stopPropagation(); }, { passive: false }));

    /* ---------- 조이스틱 ---------- */
    if (cfg.stick) {
      const codes = cfg.stick === 'arrows' ? ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'] : ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
      const names = cfg.stick === 'arrows' ? ['▲', '◀', '▼', '▶'] : ['W', 'A', 'S', 'D'];
      const L = $('#vp-left');
      L.innerHTML = `<div class="vp-stick"><div class="vp-knob"></div>
        <span class="vp-lbl" style="left:50%;top:6px;transform:translateX(-50%)">${names[0]}</span>
        <span class="vp-lbl" style="left:9px;top:50%;transform:translateY(-50%)">${names[1]}</span>
        <span class="vp-lbl" style="left:50%;bottom:6px;transform:translateX(-50%)">${names[2]}</span>
        <span class="vp-lbl" style="right:9px;top:50%;transform:translateY(-50%)">${names[3]}</span></div>`;
      const pad = L.firstChild, knob = pad.querySelector('.vp-knob');
      const held = { 0: false, 1: false, 2: false, 3: false };
      const set = (i, on) => { if (held[i] !== on) { held[i] = on; sendKey(on ? 'keydown' : 'keyup', codes[i]); } };
      let pid = null;
      const move = e => {
        const r = pad.getBoundingClientRect(); let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
        const max = r.width / 2 - 20, d = Math.hypot(dx, dy); if (d > max) { dx = dx / d * max; dy = dy / d * max; }
        knob.style.transform = `translate(${dx}px,${dy}px)`;
        const t = max * 0.35;
        set(0, dy < -t); set(2, dy > t); set(1, dx < -t); set(3, dx > t);
      };
      const end = () => { pid = null; knob.style.transform = ''; for (let i = 0; i < 4; i++) set(i, false); };
      pad.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; try { pad.setPointerCapture(pid); } catch (_) {} move(e); });
      pad.addEventListener('pointermove', e => { if (e.pointerId === pid) move(e); });
      pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); pad.addEventListener('lostpointercapture', end);
      L.style.display = '';
    } else { $('#vp-left').remove(); }

    /* ---------- 버튼 ---------- */
    const R = $('#vp-right');
    const addBtn = (label, onDown, onUp) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'vp-btn'; b.innerHTML = label; R.appendChild(b);
      let pid = null;
      b.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; try { b.setPointerCapture(pid); } catch (_) {} b.classList.add('down'); onDown && onDown(b); });
      const up = () => { if (pid === null) return; pid = null; b.classList.remove('down'); onUp && onUp(b); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
      return b;
    };
    (cfg.buttons || []).forEach(k => {
      if (k.ctx) {   // 위치와 상관없는 우클릭 동작(예: 물건 들기)
        addBtn(k.label, () => {
          const x = innerWidth / 2, y = innerHeight / 2, el = document.elementFromPoint(x, y) || document.body;
          el.dispatchEvent(new MouseEvent('contextmenu', { clientX: x, clientY: y, button: 2, buttons: 2, bubbles: true, cancelable: true, view: window }));
        });
      } else addBtn(k.label, () => sendKey('keydown', k.code), () => sendKey('keyup', k.code));
    });

    /* ---------- 확대/축소 (휠) ---------- */
    const wheelTarget = () => {
      if (cfg.zoomTarget) { const z = document.querySelector(cfg.zoomTarget); if (z) return z; }
      let best = null, area = 0;
      document.querySelectorAll('canvas').forEach(c => { const r = c.getBoundingClientRect(); const a = r.width * r.height; if (a > area && r.width > 0) { area = a; best = c; } });
      return best || document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    };
    const wheel = (el, dy, x, y) => {
      if (!el) return;
      if (x === undefined) { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
      el.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, deltaMode: 0, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    };
    if (cfg.zoom) {
      let rep = null;
      const start = dy => { const t = wheelTarget(); wheel(t, dy); clearInterval(rep); rep = setInterval(() => wheel(t, dy), 90); };
      const stop = () => { clearInterval(rep); rep = null; };
      addBtn('＋<br><small>확대</small>', () => start(-100), stop);
      addBtn('－<br><small>축소</small>', () => start(100), stop);
    }

    /* ---------- 우클릭 모드 ---------- */
    if (cfg.rclick) {
      let armed = false, swallow = 0;
      const rb = addBtn('우클릭', () => { armed = !armed; rb.classList.toggle('armed', armed); });
      const isPad = e => root.contains(e.target);
      window.addEventListener('pointerdown', e => {
        if (!armed || isPad(e)) return;
        e.preventDefault(); e.stopImmediatePropagation();
        armed = false; rb.classList.remove('armed'); swallow = Date.now() + 700;
        const x = e.clientX, y = e.clientY, el = document.elementFromPoint(x, y) || document.body;
        const o = { clientX: x, clientY: y, screenX: x, screenY: y, button: 2, buttons: 2, bubbles: true, cancelable: true, view: window };
        setTimeout(() => {
          el.dispatchEvent(new PointerEvent('pointerdown', Object.assign({ pointerType: 'mouse', pointerId: 99 }, o)));
          el.dispatchEvent(new MouseEvent('mousedown', o));
          el.dispatchEvent(new PointerEvent('pointerup', Object.assign({ pointerType: 'mouse', pointerId: 99, buttons: 0 }, o)));
          el.dispatchEvent(new MouseEvent('mouseup', Object.assign({}, o, { buttons: 0 })));
          el.dispatchEvent(new MouseEvent('contextmenu', o));
        }, 0);
      }, true);
      ['pointerup', 'mousedown', 'mouseup', 'click', 'touchend'].forEach(t => window.addEventListener(t, e => {
        if (Date.now() < swallow && e.isTrusted && !isPad(e)) { e.preventDefault(); e.stopImmediatePropagation(); }
      }, true));
    }
    if (!R.children.length) R.remove();
    if (!cfg.stick && !R.isConnected) { toggle.remove(); const t = $('#vp-tip'); if (t) t.remove(); }
  }

  /* ---------- 터치 드래그 → 마우스 드래그 ---------- */
  if (cfg.drag) {
    let t0 = null, started = false, tgt = null;
    const mk = (type, t, btns) => new MouseEvent(type, { clientX: t.clientX, clientY: t.clientY, screenX: t.screenX, screenY: t.screenY, button: 0, buttons: btns, bubbles: true, cancelable: true, view: window });
    document.addEventListener('touchstart', e => {
      if (e.touches.length !== 1 || (e.target.closest && e.target.closest('#vp-root'))) { t0 = null; return; }
      const t = e.touches[0]; t0 = { x: t.clientX, y: t.clientY, screenX: t.screenX, screenY: t.screenY, clientX: t.clientX, clientY: t.clientY }; started = false; tgt = e.target;
    }, { passive: true, capture: true });
    document.addEventListener('touchmove', e => {
      if (!t0 || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (!started) { if (Math.hypot(t.clientX - t0.x, t.clientY - t0.y) < 6) return; started = true; tgt.dispatchEvent(mk('mousedown', t0, 1)); }
      (document.elementFromPoint(t.clientX, t.clientY) || tgt).dispatchEvent(mk('mousemove', t, 1));
    }, { passive: true, capture: true });
    document.addEventListener('touchend', e => {
      if (t0 && started) { const t = e.changedTouches[0]; (document.elementFromPoint(t.clientX, t.clientY) || tgt).dispatchEvent(mk('mouseup', t, 0)); if (e.cancelable) e.preventDefault(); }
      t0 = null; started = false;
    }, { passive: false, capture: true });
  }

  /* ---------- 두 손가락 핀치 → 마우스 휠 ---------- */
  if (cfg.pinch) {
    let d0 = 0;
    const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    document.addEventListener('touchstart', e => { if (e.touches.length === 2) d0 = dist(e); }, { passive: true, capture: true });
    document.addEventListener('touchmove', e => {
      if (e.touches.length !== 2 || !d0) return;
      const d = dist(e), diff = d - d0; if (Math.abs(diff) < 12) return;
      const x = (e.touches[0].clientX + e.touches[1].clientX) / 2, y = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const el = document.elementFromPoint(x, y);
      if (el) el.dispatchEvent(new WheelEvent('wheel', { deltaY: diff > 0 ? -100 : 100, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      d0 = d; if (e.cancelable) e.preventDefault();
    }, { passive: false, capture: true });
    document.addEventListener('touchend', e => { if (e.touches.length < 2) d0 = 0; }, { passive: true, capture: true });
  }

  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
