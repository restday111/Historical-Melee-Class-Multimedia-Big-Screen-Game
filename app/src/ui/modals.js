/**
 * 弹窗、非阻塞确认框、Toast 与键盘焦点隔离管理
 */

import { dockPanelScroll } from './viewport.js';

let _toastTimer = null;
let _confirmCb = null;
let _cancelCb = null;
let _onSettingsToggle = null;

export function setSettingsToggleHook(fn) {
  _onSettingsToggle = fn;
}

export function toast(msg, kind = '') {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.className = `show ${kind}`;
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => { el.className = ''; }, 2400);
}

export function appConfirm(msg, onOk, onCancel = null) {
  const mask = document.getElementById('appConfirmMask');
  const msgEl = document.getElementById('appConfirmMsg');
  if (!mask || !msgEl) {
    if (onOk) onOk();
    return;
  }
  msgEl.textContent = msg || '确认操作？';
  _confirmCb = onOk || null;
  _cancelCb = onCancel || null;
  mask.classList.add('show');
}

export function initConfirmDialog() {
  const mask = document.getElementById('appConfirmMask');
  const yes = document.getElementById('appConfirmYes');
  const no = document.getElementById('appConfirmNo');
  if (no) {
    no.addEventListener('click', () => {
      const cb = _cancelCb;
      _confirmCb = null;
      _cancelCb = null;
      if (mask) mask.classList.remove('show');
      if (cb) cb();
    });
  }
  if (yes) {
    yes.addEventListener('click', () => {
      const cb = _confirmCb;
      _confirmCb = null;
      _cancelCb = null;
      if (mask) mask.classList.remove('show');
      if (cb) cb();
    });
  }
}

export function toggleOverlay(id, on) {
  const o = document.getElementById(id);
  if (!o) return;
  const was = o.classList.contains('show');
  const next = on === undefined ? !was : !!on;
  o.classList.toggle('show', next);
  if (next) {
    dockPanelScroll(o);
    requestAnimationFrame(() => dockPanelScroll(o));
  }
  if (id === 'settings' && was !== next && _onSettingsToggle) {
    _onSettingsToggle(next);
  }
}

/** 是否有任一模态弹窗处于打开状态（用于彻底拦截键盘穿透） */
export function isAnyModalOpen() {
  const ids = ['settings', 'dex', 'qedit', 'paste', 'quit', 'resume', 'vfxPreviewModal', 'updateModal'];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && el.classList.contains('show')) return true;
  }
  const cfm = document.getElementById('appConfirmMask');
  return !!(cfm && cfm.classList.contains('show'));
}

/** 当前焦点是否在文本输入控件上 */
export function isTypingTarget(target) {
  if (!target || !target.tagName) return false;
  const tag = target.tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}
