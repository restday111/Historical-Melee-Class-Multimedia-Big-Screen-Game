/**
 * 基于单调时钟 (performance.now) 的高精度倒计时器
 * 彻底消除原版 setInterval(-0.1) 的浮点漂移以及低帧率/软件渲染下计时变慢的问题。
 */

export class RoundTimer {
  constructor({ onTick, onTimeout }) {
    this._onTick = onTick;
    this._onTimeout = onTimeout;
    this._handle = null;
    this._running = false;
    this._remaining = 0;
    this._duration = 20;
    this._lastTs = 0;
  }

  get remaining() {
    if (!this._running) return this._remaining;
    const dt = Math.max(0, (performance.now() - this._lastTs) / 1000);
    return Math.max(0, this._remaining - dt);
  }

  get duration() {
    return this._duration;
  }

  get running() {
    return this._running;
  }

  set(durationSec, remainingSec = durationSec) {
    this._duration = Math.max(1, Number(durationSec) || 20);
    this._remaining = Math.max(0, Math.min(this._duration, Number(remainingSec)));
    if (this._onTick) this._onTick(this._remaining, this._duration);
  }

  start(durationSec, keepRemaining = false) {
    this.stop();
    if (!keepRemaining) {
      this._duration = Math.max(1, Number(durationSec) || 20);
      this._remaining = this._duration;
    } else if (durationSec) {
      this._duration = Math.max(1, Number(durationSec) || this._duration);
    }
    this._running = true;
    this._lastTs = performance.now();
    if (this._onTick) this._onTick(this._remaining, this._duration);

    this._handle = setInterval(() => {
      if (!this._running) return;
      const now = performance.now();
      const dt = Math.max(0, (now - this._lastTs) / 1000);
      this._lastTs = now;
      this._remaining = Math.max(0, this._remaining - dt);
      if (this._onTick) this._onTick(this._remaining, this._duration);
      if (this._remaining <= 0) {
        this.stop();
        if (this._onTimeout) this._onTimeout();
      }
    }, 80);
  }

  pause() {
    if (!this._running) return;
    const now = performance.now();
    const dt = Math.max(0, (now - this._lastTs) / 1000);
    this._remaining = Math.max(0, this._remaining - dt);
    this.stop();
  }

  resume() {
    if (this._running || this._remaining <= 0) return;
    this.start(this._duration, true);
  }

  stop() {
    this._running = false;
    if (this._handle !== null) {
      clearInterval(this._handle);
      this._handle = null;
    }
  }
}
