/**
 * 统一对局调度器（MatchScheduler）
 * 彻底解决原版 53 处裸 setTimeout 导致的串局、幽灵伤害与结算弹窗错乱问题。
 * 每次开新局 / 回首页 / 切换模式调用 reset()，旧令牌下的所有待执行回调立即失效并清理。
 */

export class MatchScheduler {
  constructor() {
    this._epoch = 0;
    this._timers = new Map();
    this._nextId = 1;
    this._named = new Map();
  }

  get epoch() {
    return this._epoch;
  }

  /**
   * 在当前对局周期内调度延迟回调
   * @param {Function} fn
   * @param {number} delayMs
   * @param {string} [tag] 若指定相同 tag，会自动取消前一个同名定时任务
   */
  schedule(fn, delayMs, tag) {
    if (tag) this.cancelTag(tag);
    const epoch = this._epoch;
    const id = this._nextId++;
    const handle = setTimeout(() => {
      this._timers.delete(id);
      if (tag && this._named.get(tag) === id) this._named.delete(tag);
      if (epoch !== this._epoch) return;
      fn();
    }, Math.max(0, delayMs | 0));
    this._timers.set(id, handle);
    if (tag) this._named.set(tag, id);
    return id;
  }

  cancel(id) {
    const handle = this._timers.get(id);
    if (handle !== undefined) {
      clearTimeout(handle);
      this._timers.delete(id);
    }
  }

  cancelTag(tag) {
    const id = this._named.get(tag);
    if (id !== undefined) {
      this.cancel(id);
      this._named.delete(tag);
    }
  }

  /** 作废当前所有定时任务并递增周期令牌 */
  reset() {
    this._epoch++;
    for (const handle of this._timers.values()) {
      clearTimeout(handle);
    }
    this._timers.clear();
    this._named.clear();
  }

  get pendingCount() {
    return this._timers.size;
  }
}
