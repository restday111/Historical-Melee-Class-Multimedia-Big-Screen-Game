/**
 * 出题热度与 Efraimidis–Spirakis 加权洗牌模块
 * 独立封装，彻底根治原版顶层调用 applySelection() 时访问未初始化 HEAT 的 TDZ 崩溃。
 */

import { STORAGE_KEYS } from './constants.js';

const RECENT_MAX = 48;
const HEAT_MAX_KEYS = 2400;
const DECAY_INTERVAL_MS = 6 * 3600 * 1000;

export function heatKeyOf(item) {
  if (!item) return '';
  if (item.qid) return String(item.qid);
  return item.q ? String(item.q).slice(0, 30) : '';
}

export class HeatTracker {
  constructor(storage) {
    this._storage = storage;
    const rawHeat = storage.getJson(STORAGE_KEYS.HEAT, null);
    this.heat = (rawHeat && typeof rawHeat === 'object') ? { ...rawHeat } : {};
    const rawRecent = storage.getJson(STORAGE_KEYS.RECENT, null);
    this.recent = Array.isArray(rawRecent) ? rawRecent.slice(-RECENT_MAX) : [];
  }

  heatOf(item) {
    const k = heatKeyOf(item);
    if (!k) return 0;
    // 兼容旧版以题干前30字为键的热度记录
    if (typeof this.heat[k] === 'number') return this.heat[k];
    const legacy = item && item.q ? String(item.q).slice(0, 30) : '';
    return (legacy && typeof this.heat[legacy] === 'number') ? this.heat[legacy] : 0;
  }

  hit(item) {
    const k = heatKeyOf(item);
    if (!k) return;
    this.heat[k] = Math.min(6, (this.heat[k] || 0) + 1.2);
    const i = this.recent.indexOf(k);
    if (i >= 0) this.recent.splice(i, 1);
    this.recent.push(k);
    while (this.recent.length > RECENT_MAX) this.recent.shift();
    this.save();
  }

  decay(now = Date.now()) {
    const last = Number(this.heat.__t || 0);
    if (!last) {
      this.heat.__t = now;
      this.saveHeat();
      return;
    }
    const steps = Math.min(4, Math.floor((now - last) / DECAY_INTERVAL_MS));
    if (steps <= 0) return;

    const factor = Math.pow(0.62, steps);
    for (const k of Object.keys(this.heat)) {
      if (k === '__t' || k === '__dirty') continue;
      this.heat[k] *= factor;
      if (this.heat[k] < 0.1) delete this.heat[k];
    }

    const keys = Object.keys(this.heat).filter((k) => k !== '__t' && k !== '__dirty');
    if (keys.length > HEAT_MAX_KEYS) {
      keys.sort((a, b) => (this.heat[a] || 0) - (this.heat[b] || 0));
      for (const k of keys.slice(0, keys.length - HEAT_MAX_KEYS)) {
        delete this.heat[k];
      }
    }
    this.heat.__t = now;
    this.saveHeat();
  }

  saveHeat() {
    const copy = { ...this.heat };
    delete copy.__dirty;
    this._storage.setJson(STORAGE_KEYS.HEAT, copy);
  }

  save() {
    this.saveHeat();
    this._storage.setJson(STORAGE_KEYS.RECENT, this.recent);
  }

  /**
   * 加权洗牌（近期出过的题排到队尾分档洗牌）
   */
  buildOrder(items, shuffleEnabled = true, rng = Math.random) {
    const idx = items.map((_, i) => i);
    if (!shuffleEnabled) return idx;

    const wOf = (it) => Math.max(0.02, Math.pow(0.4, this.heatOf(it)));
    const keyed = (arr) => arr
      .map((i) => ({ i, r: Math.pow(Math.max(1e-9, rng()), 1 / wOf(items[i])) }))
      .sort((a, b) => b.r - a.r)
      .map((x) => x.i);

    const win = Math.min(RECENT_MAX, Math.max(1, Math.round(items.length * 0.6)));
    const recentTail = this.recent.slice(Math.max(0, this.recent.length - win));
    const hot = new Set(recentTail);

    const fresh = [];
    const stale = [];
    for (const i of idx) {
      const k = heatKeyOf(items[i]);
      const legacy = items[i] && items[i].q ? String(items[i].q).slice(0, 30) : '';
      if ((k && hot.has(k)) || (legacy && hot.has(legacy))) stale.push(i);
      else fresh.push(i);
    }

    const posIn = (it) => {
      const k = heatKeyOf(it);
      let q = this.recent.indexOf(k);
      if (q < 0 && it && it.q) q = this.recent.indexOf(String(it.q).slice(0, 30));
      return q;
    };

    const bandSize = Math.max(1, Math.ceil(win / 3));
    const bands = new Map();
    for (const i of stale) {
      const q = posIn(items[i]);
      const band = q < 0 ? 0 : Math.floor(q / bandSize);
      if (!bands.has(band)) bands.set(band, []);
      bands.get(band).push(i);
    }

    const tail = [];
    for (const k of Array.from(bands.keys()).sort((a, b) => a - b)) {
      tail.push(...keyed(bands.get(k)));
    }
    return keyed(fresh).concat(tail);
  }

  pickTop(items, n, shuffleEnabled = true, rng = Math.random) {
    const take = Math.max(0, Math.min(Math.round(n) || 0, items.length));
    if (!shuffleEnabled) return items.slice(0, take);
    return this.buildOrder(items, true, rng).slice(0, take).map((i) => items[i]);
  }
}
