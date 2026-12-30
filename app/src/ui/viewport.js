/**
 * 视口缩放、智能设备探测与全屏控制
 * 修复原版 Bug：Windows 触控本/希沃白板 (maxTouchPoints=10, pointer:fine) 不再被误判为纯手机，
 * 避免鼠标首击强行拉全屏、窗口拉窄被强制顺时针旋转 90° 以及键盘快捷键提示消失。
 */

export const HAS_FINE_POINTER = typeof matchMedia === 'function'
  && matchMedia('(pointer: fine)').matches;

export const IS_PURE_TOUCH = typeof matchMedia === 'function'
  && matchMedia('(hover: none) and (pointer: coarse)').matches
  && !HAS_FINE_POINTER;

export const HAPTIC_OK = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

export function padLabel(p, name) {
  return `P${p} · ${name}${IS_PURE_TOUCH ? '' : `　${p === 1 ? '1 2 3 4' : '7 8 9 0'}`}`;
}

export function haptic(pat, enabled = true) {
  if (!enabled || !IS_PURE_TOUCH || !HAPTIC_OK) return;
  try { navigator.vibrate(pat); } catch {}
}

function cssPx(k) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(k).trim();
  return parseFloat(v) || 0;
}

export function dockPanelScroll(panel) {
  if (!panel) return;
  const card = panel.querySelector('.set-card') || panel.querySelector('.result');
  const body = card && card.querySelector('.set-body');
  if (!body) return;
  const head = card.querySelector('.set-head');
  const foot = card.querySelector('.set-foot');
  const h = card.clientHeight
    - (head ? head.offsetHeight : 0)
    - (foot ? foot.offsetHeight : 0);
  if (h > 0) body.style.maxHeight = `${Math.max(140, h)}px`;
}

export function dockAllScroll() {
  document.querySelectorAll('.overlay.show').forEach((o) => {
    if (o.querySelector('.set-body')) dockPanelScroll(o);
  });
}

export function initViewport() {
  const stage = document.getElementById('stage');
  const vp = document.getElementById('viewport');
  if (IS_PURE_TOUCH) document.body.classList.add('touch');

  function syncPhoneTier() {
    if (!IS_PURE_TOUCH) return;
    const short = Math.min(window.innerWidth, window.innerHeight);
    document.body.classList.toggle('phone', short > 0 && short < 520);
  }

  function fit() {
    syncPhoneTier();
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    // 只有纯触屏手机/平板在竖屏时才旋转 90°，桌面触控电脑窗口保持原样
    const rot = IS_PURE_TOUCH && vh > vw;
    document.body.classList.toggle('rot', rot);
    if (vp) {
      if (rot) {
        vp.style.width = `${vh}px`;
        vp.style.height = `${vw}px`;
      } else {
        vp.style.width = '';
        vp.style.height = '';
      }
    }
    const t = cssPx('--sat');
    const b = cssPx('--sab');
    const l = cssPx('--sal');
    const r = cssPx('--sar');
    const aw = Math.max(240, (rot ? vh : vw) - (rot ? t + b : l + r));
    const ah = Math.max(135, (rot ? vw : vh) - (rot ? l + r : t + b));
    if (stage) stage.style.setProperty('--s', String(Math.min(aw / 1440, ah / 810)));
  }

  function refit() {
    fit();
    dockAllScroll();
  }

  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', () => setTimeout(refit, 120));
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', refit);
    window.visualViewport.addEventListener('scroll', refit);
  }
  window.addEventListener('pageshow', () => setTimeout(fit, 60));

  // 仅纯触屏手机/平板启用长按屏蔽与沉浸全屏
  if (IS_PURE_TOUCH) {
    document.addEventListener('contextmenu', (e) => {
      if (e.target && e.target.closest && e.target.closest('#stage')) e.preventDefault();
    });
    let immersiveDone = false;
    const goImmersive = () => {
      if (immersiveDone) return;
      immersiveDone = true;
      const de = document.documentElement;
      const req = de.requestFullscreen || de.webkitRequestFullscreen;
      if (req) {
        try {
          const p = req.call(de, { navigationUI: 'hide' });
          if (p && p.then) p.then(() => setTimeout(fit, 220)).catch(() => {});
        } catch {}
      }
    };
    document.addEventListener('touchstart', goImmersive, { once: true, passive: true });
  }

  fit();
  setTimeout(fit, 120);
  return { fit, refit };
}

export function toggleFullscreen(fitFn) {
  const d = document.documentElement;
  if (!document.fullscreenElement) {
    const req = d.requestFullscreen || d.webkitRequestFullscreen;
    if (req) req.call(d).catch?.(() => {});
  } else {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) exit.call(document).catch?.(() => {});
  }
  if (fitFn) setTimeout(fitFn, 220);
}
