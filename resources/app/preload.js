'use strict';
/**
 * 现代安全版 Electron Preload
 * 严格运行在 contextIsolation: true 下：
 *   - 正常业务零同步读盘阻塞
 *   - 不再魔改 window.localStorage / window.fetch
 *   - 仅通过 contextBridge 暴露最小化、明确的 API
 */

const { contextBridge, ipcRenderer } = require('electron');

const flags = ipcRenderer.sendSync('app:flags') || {};
let bootSent = false;

contextBridge.exposeInMainWorld('portableAPI', Object.freeze({
  mode: 'electron',
  safe: !!flags.safe,
  safeReason: flags.reason || '',
  env: flags.env || {},

  loadStore: () => ipcRenderer.invoke('store:load'),
  setStore: (key, value) => ipcRenderer.invoke('store:set', String(key), String(value)),
  removeStore: (key) => ipcRenderer.invoke('store:remove', String(key)),
  flushBatchSync: (entries) => ipcRenderer.sendSync('store:flush-batch', entries),
  clearStore: () => ipcRenderer.invoke('store:clear'),

  openFolder: (which) => ipcRenderer.invoke('app:open-folder', which),
  info: () => ipcRenderer.invoke('app:info'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  applyUpdate: (opts) => ipcRenderer.invoke('update:apply', opts || null),
  cancelUpdate: () => ipcRenderer.invoke('update:cancel'),
  relaunch: () => ipcRenderer.invoke('app:relaunch'),
  onUpdateProgress: (handler) => {
    if (typeof handler !== 'function') return () => {};
    const listener = (_ev, payload) => {
      try { handler(payload); } catch {}
    };
    ipcRenderer.on('update:progress', listener);
    return () => ipcRenderer.removeListener('update:progress', listener);
  },
  bootOk: (detail) => {
    if (bootSent) return;
    bootSent = true;
    ipcRenderer.send('app:boot-ok', detail || null);
  },
}));

window.addEventListener('error', (ev) => {
  const t = ev && ev.target;
  if (t && t !== window && t.tagName) {
    ipcRenderer.send('app:page-error', {
      kind: 'res',
      message: `资源加载失败：<${String(t.tagName).toLowerCase()}> ${t.src || t.href || ''}`,
      where: '',
    });
    return;
  }
  const msg = (ev && ev.message) || (ev && ev.error && ev.error.message) || '未知错误';
  const where = ev && ev.filename ? `${String(ev.filename).split(/[\\/]/).pop()}:${ev.lineno}` : '';
  ipcRenderer.send('app:page-error', { kind: 'js', message: msg, where });
}, true);

window.addEventListener('unhandledrejection', (ev) => {
  const r = ev && ev.reason;
  ipcRenderer.send('app:page-error', {
    kind: 'js',
    message: `Promise 未处理：${(r && r.message) || r}`,
    where: '',
  });
});
