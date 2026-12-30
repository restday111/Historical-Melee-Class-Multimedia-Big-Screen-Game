/**
 * 统一存储适配层
 * 运行环境自动检测优先级：
 *   1. Electron 安全外壳 (window.portableAPI via contextBridge)
 *   2. 轻量本地服务外壳 (/api/store/*)
 *   3. 纯浏览器 localStorage 降级
 *
 * 内存镜像支持同步 get()，写入走异步持久化和错误回调，彻底摆脱 sendSync 阻塞与静默吞错。
 */

export class StorageAdapter {
  constructor(options = {}) {
    this._mem = new Map();
    this._mode = options.mode || 'auto';
    this._onError = options.onError || null;
    this._apiBase = options.apiBase || '/api/store';
    this._pending = new Map();
    this._flushTimer = null;
    this._driver = null;
  }

  get mode() {
    return this._driver || this._mode;
  }

  async init() {
    if (this._mode === 'memory') {
      this._driver = 'memory';
      return;
    }

    // 1. Electron contextBridge API
    if (typeof window !== 'undefined' && window.portableAPI && typeof window.portableAPI.loadStore === 'function') {
      this._driver = 'electron';
      try {
        const all = await window.portableAPI.loadStore();
        if (all && typeof all === 'object') {
          for (const [k, v] of Object.entries(all)) {
            this._mem.set(k, String(v));
          }
        }
      } catch (e) {
        this._reportError('读取存档失败', e);
      }
      return;
    }

    // 2. 轻量本地 HTTP 服务（仅在 http/https 且探测到 /api/store/all 时启用）
    if (typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)) {
      try {
        const res = await fetch(`${this._apiBase}/all`, { cache: 'no-store' });
        if (res.ok) {
          const all = await res.json();
          this._driver = 'http';
          if (all && typeof all === 'object') {
            for (const [k, v] of Object.entries(all)) {
              this._mem.set(k, typeof v === 'string' ? v : JSON.stringify(v));
            }
          }
          return;
        }
      } catch {
        // 非轻量本地服务，降级到 localStorage
      }
    }

    // 3. 浏览器原生 localStorage 降级
    this._driver = 'browser';
    if (typeof localStorage !== 'undefined') {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k) this._mem.set(k, localStorage.getItem(k));
        }
      } catch (e) {
        this._reportError('读取浏览器存储失败', e);
      }
    }
  }

  getRaw(key) {
    return this._mem.has(key) ? this._mem.get(key) : null;
  }

  getJson(key, fallback = null) {
    const raw = this.getRaw(key);
    if (raw === null || raw === '') return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  setRaw(key, value) {
    const str = String(value);
    this._mem.set(key, str);
    this._queuePersist(key, str);
  }

  setJson(key, obj) {
    this.setRaw(key, JSON.stringify(obj));
  }

  remove(key) {
    this._mem.delete(key);
    this._queuePersist(key, null);
  }

  keys() {
    return Array.from(this._mem.keys());
  }

  _queuePersist(key, val) {
    if (this._driver === 'memory') return;

    if (this._driver === 'browser') {
      try {
        if (val === null) localStorage.removeItem(key);
        else localStorage.setItem(key, val);
      } catch (e) {
        this._reportError('浏览器存储空间不足或被禁用，部分修改未能落盘', e);
      }
      return;
    }

    this._pending.set(key, val);
    if (this._flushTimer) clearTimeout(this._flushTimer);
    this._flushTimer = setTimeout(() => {
      this.flush();
    }, 150);
  }

  async flush() {
    if (this._flushTimer) {
      clearTimeout(this._flushTimer);
      this._flushTimer = null;
    }
    if (!this._pending.size || this._driver === 'memory' || this._driver === 'browser') return;

    const batch = Array.from(this._pending.entries());
    this._pending.clear();

    if (this._driver === 'electron') {
      for (const [k, v] of batch) {
        try {
          if (v === null) await window.portableAPI.removeStore(k);
          else await window.portableAPI.setStore(k, v);
        } catch (e) {
          this._reportError(`存档写入失败 (${k})`, e);
        }
      }
      return;
    }

    if (this._driver === 'http') {
      try {
        const payload = Object.fromEntries(batch);
        const res = await fetch(`${this._apiBase}/batch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (e) {
        this._reportError('写入本地存档失败，请检查文件夹写权限', e);
      }
    }
  }

  /** 页面关闭前的尽力同步刷盘（Electron 走 flushBatchSync，http 走 sendBeacon） */
  flushOnUnload() {
    if (!this._pending.size) return;
    if (this._driver === 'electron' && typeof window !== 'undefined' && window.portableAPI && typeof window.portableAPI.flushBatchSync === 'function') {
      const batch = Array.from(this._pending.entries());
      this._pending.clear();
      try { window.portableAPI.flushBatchSync(batch); } catch {}
      return;
    }
    if (this._driver === 'http' && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const payload = Object.fromEntries(this._pending.entries());
      this._pending.clear();
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      navigator.sendBeacon(`${this._apiBase}/batch`, blob);
      return;
    }
    this.flush();
  }

  _reportError(msg, err) {
    if (this._onError) this._onError(msg, err);
    else if (typeof console !== 'undefined') console.error('[Storage]', msg, err);
  }
}
