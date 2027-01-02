import { goldScore } from '../vfx/legend-scenes.js';
import { hasCinemaGoldVideo, setGoldVideoMuted, stopAllGoldVideos } from '../vfx/gold-skin-vfx.js';
/** Web Audio 混音，按角色预加载实录与独立拟音。 */

import { ULT_OFFSET_MS, ULT_MUSIC, ATK_REAL_LAYERS, BGM_URLS, GOLD_ATK_LAYERS, GOLD_ULT_LAYERS, SFX_TRIM, SFX_URLS, ULT_REAL_LAYERS } from './sfx-config.js';
import { normalizeCharId } from '../data/id-migration.js';

const rand = (a, b) => a + Math.random() * (b - a);
const BGM_BASE_VOL = 0.28;
const BGM_DUCK_VOL = 0.11;

export class AudioEngine {
  constructor() {
    this._ctx = null;
    this._ultBus = null;
    this._scoreBus = null;
    this._ultSeq = 0;
    this._master = null;
    this._punchBus = null;
    this._muted = false;

    this._bufCache = new Map();
    this._loadPromises = new Map();

    // 实录 BGM 播放器状态
    this._bgmEl = null;
    this._bgmId = null;
    this._bgmTrackIdx = 0;
    this._duckTimer = null;
    this._bgmFadeTimer = null;
    this._bgmTargetVol = BGM_BASE_VOL;

    this._lastHealMs = 0;
    this._lastDotMs = 0;
  }

  get muted() {
    return this._muted;
  }

  setMuted(flag) {
    this._muted = !!flag;
    setGoldVideoMuted(this._muted);
    if(flag)this.stopUltAudio();
    if (this._master) {
      this._master.gain.value = this._muted ? 0 : 0.94;
    }
    if (this._bgmEl) {
      if (this._muted) {
        this._clearBgmFade();
        this._bgmEl.pause();
      } else if (this._bgmId) {
        this._bgmEl.volume = this._bgmTargetVol;
        this._bgmEl.play().catch(() => {});
      }
    }
  }

  _ac() {
    if (typeof window === 'undefined') return null;
    if (!this._ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      try {
        this._ctx = new Ctx();
      } catch {
        return null;
      }
    }
    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    return this._ctx;
  }

  _ok() {
    if (this._muted) return null;
    return this._ac();
  }

  _getMaster(c) {
    if (this._master && this._master.context === c) return this._master;
    const master = c.createGain();
    master.gain.value = this._muted ? 0 : 0.94;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 16;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.002;
    comp.release.value = 0.14;
    master.connect(comp);
    comp.connect(c.destination);
    this._master = master;
    return master;
  }

  _getPunchBus(c) {
    if (this._punchBus && this._punchBus.context === c) return this._punchBus;
    const inp = c.createGain();
    inp.gain.value = 1.25;
    const low = c.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 115;
    low.gain.value = 4.2;
    const hi = c.createBiquadFilter();
    hi.type = 'peaking';
    hi.frequency.value = 3400;
    hi.Q.value = 1.0;
    hi.gain.value = 2.6;
    inp.connect(low);
    low.connect(hi);
    hi.connect(this._getMaster(c));
    this._punchBus = inp;
    return inp;
  }

  /* ---------------- 分层按需预加载（启动零卡顿 + 对战零延迟） ---------------- */

  preloadUiSfx() {
    ['ui_click', 'ui_bell', 'ui_chime', 'wood_hit'].forEach((k) => this._loadKey(k));
  }

  preloadCoreSfx() {
    this.preloadUiSfx();
    const commonBattle = [
      'sword_strike', 'deep_impact', 'bass_hit', 'epic_explosion', 'gong_hit',
      'crowd_win', 'shield_clang', 'arrow_hit', 'snake_venom', 'metal_explosion', 'wind_swoosh',
    ];
    // 分批低优先级解码通用战斗音效，避免冷启动瞬间并发解码几十条音轨挤占主线程
    const schedule = typeof requestIdleCallback === 'function'
      ? (fn) => requestIdleCallback(fn, { timeout: 1200 })
      : (fn) => setTimeout(fn, 180);
    let idx = 0;
    const pump = () => {
      const end = Math.min(idx + 3, commonBattle.length);
      for (; idx < end; idx++) this._loadKey(commonBattle[idx]);
      if (idx < commonBattle.length) schedule(pump);
    };
    schedule(pump);
  }

  preloadForChars(charIds, skinIds = null) {
    const list = charIds || [];
    for (let i = 0; i < list.length; i++) {
      const id = normalizeCharId(list[i]);
      const skinId = Array.isArray(skinIds) ? skinIds[i] : '';
      const goldKey = (skinId && skinId !== 'default') ? `${id}_${skinId}` : '';
      const atk = (goldKey && GOLD_ATK_LAYERS[goldKey]) || ATK_REAL_LAYERS[id];
      if (atk) atk.forEach(([k]) => this._loadKey(k));
      const ult = (goldKey && GOLD_ULT_LAYERS[goldKey]) || ULT_REAL_LAYERS[id];
      if (ult) ult.forEach(([k]) => this._loadKey(k));
      if (ULT_MUSIC[goldKey]) this._loadKey('music_'+goldKey);
      if (goldKey === 'songyingxing_toy') ['fx_toy_stitch','fx_toy_pop'].forEach(k=>this._loadKey(k));
      if (goldKey === 'goujian_ruin') ['fx_ruin_lock','fx_ruin_break'].forEach(k=>this._loadKey(k));
      if (goldKey === 'wangxizhi_fold') this._loadKey('fx_fold_snap');
      if (goldKey === 'pingyang_gala') {
        this._loadKey('fx_gala_shot');
        this._loadKey('fx_gala_final');
      }
      if (goldKey === 'newton_deity') this._loadKey('fx_newton_deity_full');
      if (goldKey === 'yinlihua_seraph') {
        this._loadKey('fx_yinlihua_seraph_open');
        this._loadKey('ylh_seraph_beam');
        this._loadKey('ylh_seraph_pillar');
      
      }
    }
  }

  _loadKey(key) {
    const url = SFX_URLS[key];
    if (!url) return Promise.resolve(null);
    if (this._bufCache.has(key)) return Promise.resolve(this._bufCache.get(key));
    if (this._loadPromises.has(key)) return this._loadPromises.get(key);
    const c = this._ac();
    if (!c || typeof fetch !== 'function') return Promise.resolve(null);
    const p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab ? c.decodeAudioData(ab) : null))
      .then((buf) => {
        if (buf) this._bufCache.set(key, buf);
        return buf;
      })
      .catch(() => null)
      .finally(() => {
        this._loadPromises.delete(key);
      });
    this._loadPromises.set(key, p);
    return p;
  }

  _playBuffer(buf, { vol = 1, rate = 1, trim = 0, maxDurMs = 0, fadeMs = 0, bus = null, startAt = 0 } = {}) {
    const c = this._ok();
    if (!c || !buf) return false;
    try {
      const src = c.createBufferSource();
      src.buffer = buf;
      const safeRate = Math.max(0.4, Math.min(2.5, rate || 1));
      src.playbackRate.value = safeRate;

      const g = c.createGain();
      const now = Math.max(startAt, c.currentTime);
      const gainVal = Math.max(0.05, Math.min(2.0, vol));
      const startOff = Math.min(Math.max(0, trim || 0), Math.max(0, buf.duration - 0.12));
      const attackSec = startOff > 0.05 ? 0.014 : 0.005;
      const naturalWallSec = Math.max(0.08, (buf.duration - startOff) / safeRate);

      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(gainVal, now + attackSec);

      const reqSec = maxDurMs > 0 ? maxDurMs / 1000 : 0;
      const shouldTruncate = reqSec > 0 && reqSec < naturalWallSec - 0.08;

      src.connect(g);
      g.connect(bus || this._getPunchBus(c));
      src.onended = () => {
        try { src.disconnect(); g.disconnect(); } catch {}
      };

      // 注意：绝不向 src.start() 传入第 3 参数 duration（该参数按 buffer 时间而非播放时间计算，
      // 当 playbackRate > 1 时会在淡出完成前硬断流造成声音突然终止）。
      src.start(now, startOff);

      if (shouldTruncate) {
        const playSec = Math.max(0.18, reqSec);
        const targetFade = fadeMs > 0
          ? fadeMs / 1000
          : Math.min(1.35, Math.max(0.55, playSec * 0.42));
        const fadeSec = Math.min(playSec - attackSec - 0.02, targetFade);
        const fadeAt = Math.max(attackSec + 0.01, playSec - Math.max(0.12, fadeSec));
        g.gain.setValueAtTime(gainVal, now + fadeAt);
        g.gain.exponentialRampToValueAtTime(0.0005, now + playSec);
        g.gain.linearRampToValueAtTime(0.0001, now + playSec + 0.02);
        src.stop(now + playSec + 0.06);
      } else {
        // 完整自然播放到底，仅在素材极末尾做 30ms 防爆音收尾，绝不截断余韵
        const tailEnd = now + naturalWallSec;
        const declickAt = Math.max(now + attackSec + 0.01, tailEnd - 0.032);
        if (tailEnd > declickAt + 0.002) {
          g.gain.setValueAtTime(gainVal, declickAt);
          g.gain.linearRampToValueAtTime(0.0001, tailEnd);
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  _playKey(key, vol = 1, rate = 1, maxDurMs = 0, bus = null, fadeMs = 0) {
    if (this._muted) return;
    const buf = this._bufCache.get(key);
    if (buf) {
      this._playBuffer(buf, { vol, rate, trim: SFX_TRIM[key] || 0, maxDurMs, fadeMs, bus });
      return;
    }
    this._loadKey(key).then((decoded) => {
      if (decoded && !this._muted) {
        this._playBuffer(decoded, { vol, rate, trim: SFX_TRIM[key] || 0, maxDurMs, fadeMs, bus });
      }
    });
  }

  _scheduleLayers(layers, rateJitter = false) {
    if (!layers || !layers.length || this._muted) return;
    const allReady = layers.every(([k]) => this._bufCache.has(k));
    const fire = () => {
      if (this._muted) return;
      for (const item of layers) {
        const [key, delay, vol, rate, maxDur = 0, fadeMs = 0] = item;
        const run = () => {
          if (!this._muted) {
            const r = rateJitter ? rate * rand(0.97, 1.03) : rate;
            this._playKey(key, vol, r, maxDur, null, fadeMs);
          }
        };
        if (delay > 0) setTimeout(run, delay);
        else run();
      }
    };
    if (allReady) {
      fire();
      return;
    }
    Promise.all(layers.map(([k]) => this._loadKey(k))).then(() => {
      if (!this._muted) fire();
    });
  }

  _clearBgmFade() {
    if (this._bgmFadeTimer) {
      clearInterval(this._bgmFadeTimer);
      this._bgmFadeTimer = null;
    }
  }

  _rampBgmVol(targetVol, durationMs = 260, onDone = null) {
    if (!this._bgmEl) {
      if (onDone) onDone();
      return;
    }
    this._clearBgmFade();
    const startVol = this._bgmEl.volume;
    const endVol = Math.max(0, Math.min(1, targetVol));
    if (durationMs <= 20 || Math.abs(startVol - endVol) < 0.005) {
      this._bgmEl.volume = endVol;
      if (onDone) onDone();
      return;
    }
    const startAt = Date.now();
    this._bgmFadeTimer = setInterval(() => {
      if (!this._bgmEl) {
        this._clearBgmFade();
        return;
      }
      const t = Math.min(1, (Date.now() - startAt) / durationMs);
      this._bgmEl.volume = Math.max(0, Math.min(1, startVol + (endVol - startVol) * t));
      if (t >= 1) {
        this._clearBgmFade();
        if (onDone) onDone();
      }
    }, 25);
  }

  /** 大招/KO 期间柔和压低背景音乐，突出爆发音效 */
  _duckBgm(ms = 2100, instrumental = false) {
    if (!this._bgmEl || this._muted || !this._bgmId) return;
    this._bgmTargetVol = instrumental ? .025 : BGM_DUCK_VOL;
    this._rampBgmVol(this._bgmTargetVol, instrumental ? 75 : 180);
    if (this._duckTimer) clearTimeout(this._duckTimer);
    this._duckTimer = setTimeout(() => {
      this._duckTimer = null;
      this._bgmTargetVol = BGM_BASE_VOL;
      if (this._bgmEl && !this._muted && this._bgmId) {
        this._rampBgmVol(BGM_BASE_VOL, 500);
      }
    }, ms);
  }

  /* ---------------- 角色普攻、大招与战斗/界面实录音效 ---------------- */

  play(name) {
    const fn = this[name];
    if (typeof fn === 'function') fn.call(this);
  }

  playSfxKey(key, vol = 1.25, rate = 1) {
    if (!key || this._muted) return;
    this._playKey(key, vol, rate, 0, null, 0);
  }

  playAttack(rawCharId, skinId = 'default') {
    if (this._muted) return;
    const id = normalizeCharId(rawCharId);
    const goldKey = (skinId && skinId !== 'default') ? `${id}_${skinId}` : '';
    const layers = (goldKey && GOLD_ATK_LAYERS[goldKey]) || ATK_REAL_LAYERS[id];
    if (layers && layers.length) {
      this._scheduleLayers(layers, !GOLD_ATK_LAYERS[goldKey]);
      return;
    }
    this.hit();
  }

  stopUltAudio() {
    this._ultSeq++;
    stopAllGoldVideos();
    const buses = [this._ultBus,this._scoreBus];
    this._ultBus = this._scoreBus = null;
    for (const bus of buses) {
      if (!bus) continue;
      bus.gain.setTargetAtTime(0, bus.context.currentTime, .009);
      setTimeout(()=>bus.disconnect(), 75);
    }
  }

  _legendAudio(layers) {
    const c = this._ok();
    if (!c) return;
    const seq = this._ultSeq, start = c.currentTime;
    const bus = c.createGain();
    this._ultBus = bus;
    const scoreBus = layers.some(([k])=>k.startsWith('music_')) ? c.createGain() : null;
    this._scoreBus = scoreBus;
    scoreBus?.connect(this._getMaster(c));
    bus.connect(this._getPunchBus(c));
    for (const [key, delay, vol, rate, maxDurMs, fadeMs] of layers) {
      this._loadKey(key).then(buf=>{
        if (!buf || this._muted || seq !== this._ultSeq) return;
        const startAt = start + delay/1000;
        const late = Math.max(0, c.currentTime-startAt);
        const trim = (SFX_TRIM[key] || 0) + (late>.09 ? late*rate : 0);
        // Keep music out of the impact EQ. Route both buses through the master mute.
        if (trim < buf.duration) this._playBuffer(buf,{vol,rate,trim,maxDurMs,fadeMs,bus:key.startsWith('music_')?scoreBus:bus,startAt});
      });
    }
  }

  playUlt(rawCharId, skinId = 'default', opts = null) {
    if (this._muted) return;
    const id = normalizeCharId(rawCharId);
    const goldKey = (skinId && skinId !== 'default') ? `${id}_${skinId}` : '';
    const useFullGold = !!(goldKey === 'newton_deity' && opts && opts.fullMass && GOLD_ULT_LAYERS.newton_deity_full);
    this.stopUltAudio();
    const score=goldScore(goldKey, opts?.hits);
    // Original musical phrases may continue after the combat animation.
    const musicalTail = {caocao_santa: 3870, xiedaoyun_bluerose: 3740, xishi_modern: 3670, liuxiu_agent: 2880};
    const cue = ULT_MUSIC[goldKey];
    const cueRate = cue && goldKey==='pingyang_gala'
      ? Math.max(.93,Math.min(1.10,goldScore(goldKey).ms/score.ms)) : 1;
    const duckMs = useFullGold ? 3150 : Math.max(score ? opts?.battleMs || 0 : 0, score?.ms || 0,
      (musicalTail[goldKey] || 0) + (ULT_OFFSET_MS[goldKey] || 0)) || 2450;
    if (!useFullGold && hasCinemaGoldVideo(goldKey)) {
      // 5s 原生剧场版视频自带帧级同步配乐与动作拟音，仅柔和压低 BGM，避免与旧静态贴图音轨重叠割裂
      this._duckBgm(Math.max(duckMs, 5050), true);
      return;
    }
    this._duckBgm(cue ? Math.max(duckMs, cue.ms/cueRate) : duckMs,
      !!cue || !!musicalTail[goldKey] || useFullGold);
    if (GOLD_ULT_LAYERS[goldKey]) {
      const mix = [...GOLD_ULT_LAYERS[useFullGold ? 'newton_deity_full' : goldKey]];
      const offset = ULT_OFFSET_MS[goldKey];
      if (offset) mix[0]=[mix[0][0],offset,...mix[0].slice(2)];
      if (goldKey==='yinlihua_seraph' && opts?.battleMs) {
        // The battle controller already plays each real drone shot. No phantom salvos.
        mix[0]=['fx_yinlihua_seraph_open',0,1,1];
        if(opts.firePillar) mix.push(['ylh_seraph_pillar', Math.round(opts.battleMs*.616),1.04,1]);
      }
      if (goldKey==='wangxizhi_fold') {
        for(let i=0;i<score.n;i++){
          mix.push(['fx_fold_snap',score.first+i*score.step-34,i===score.n-1?1:.54,1.16-i*.038,0]);
        }
      }
      if (goldKey==='pingyang_gala') {
        for(let i=0;i<score.n;i++){
          const end=i===score.n-1;
          mix.push([end?'fx_gala_final':'fx_gala_shot',score.first+i*score.step-56,end?1.02:.76,end?1:1+(i%3)*.025]);
        }
      }
      if (cue) {
        mix.push(['music_'+goldKey,0,cue.gain,cueRate]);
      }
      this._legendAudio(mix);
      return;
    }
    const layers = ULT_REAL_LAYERS[id];
    if (layers && layers.length) {
      this._scheduleLayers(layers, false);
      return;
    }
    this._scheduleLayers([
      ['wind_swoosh', 0, 1.15, 1.0, 0],
      ['epic_explosion', 240, 1.35, 0.94, 0],
      ['gong_hit', 300, 1.45, 0.96, 0],
    ], false);
  }

  hit() {
    this._playKey('sword_strike', 1.15, rand(0.95, 1.08), 0);
  }

  crit() {
    this._scheduleLayers([
      ['sword_strike', 0, 1.32, 0.88, 0],
      ['deep_impact', 20, 1.25, 1.05, 0],
    ], false);
  }

  self() {
    this._scheduleLayers([
      ['wood_hit', 0, 1.15, 0.86, 0],
      ['bass_hit', 20, 1.05, 0.82, 0],
    ], false);
  }

  ko() {
    this.stopBgm(900);
    this._scheduleLayers([
      ['epic_explosion', 0, 1.42, 0.88, 0],
      ['gong_hit', 90, 1.80, 0.90, 0],
    ], false);
  }

  pick() {
    const c = this._ok();
    this._playKey('ui_click', 0.82, rand(0.96, 1.06), 0, c ? this._getMaster(c) : null);
  }

  round() {
    const c = this._ok();
    this._playKey('ui_chime', 0.95, 1.04, 0, c ? this._getMaster(c) : null);
  }

  win() {
    this.stopBgm(900);
    this._scheduleLayers([
      ['gong_hit', 0, 1.80, 0.98, 0],
      ['crowd_win', 180, 1.05, 1.00, 4600, 1600],
    ], false);
  }

  right() {
    const c = this._ok();
    this._playKey('ui_bell', 0.88, 1.06, 0, c ? this._getMaster(c) : null);
  }

  wrong() {
    const c = this._ok();
    this._playKey('wood_hit', 1.05, 0.84, 0, c ? this._getMaster(c) : null);
  }

  shield() {
    this._playKey('shield_clang', 1.25, 1.06, 0);
  }

  immune() {
    this._playKey('shield_clang', 1.20, 1.18, 0);
  }

  thorns() {
    this._playKey('arrow_hit', 1.12, 1.12, 0);
  }

  heal() {
    const now = Date.now();
    if (now - this._lastHealMs < 160) return;
    this._lastHealMs = now;
    const c = this._ok();
    this._playKey('ui_chime', 1.05, 1.10, 0, c ? this._getMaster(c) : null);
  }

  charge() {
    const c = this._ok();
    this._playKey('ui_bell', 0.96, 1.18, 0, c ? this._getMaster(c) : null);
  }

  exec() {
    this._duckBgm(2400);
    this._scheduleLayers([
      ['metal_explosion', 0, 1.42, 0.86, 0],
      ['gong_hit', 50, 1.55, 0.88, 0],
    ], false);
  }

  dot() {
    const now = Date.now();
    if (now - this._lastDotMs < 160) return;
    this._lastDotMs = now;
    this._playKey('snake_venom', 0.92, rand(0.95, 1.08), 0);
  }

  freeze() {
    this._scheduleLayers([
      ['wind_swoosh', 0, 0.92, 1.48, 900, 420],
      ['ui_chime', 30, 1.38, 1.46, 0],
      ['sword_strike', 65, 0.90, 1.52, 0],
    ], false);
  }

  /* ---------------- 实录史诗战鼓 BGM 播放器 ---------------- */

  startBgm(id) {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const key = id || 'vs';
    this._clearBgmFade();
    if (this._duckTimer) {
      clearTimeout(this._duckTimer);
      this._duckTimer = null;
    }
    if (this._bgmId === key && this._bgmEl && !this._bgmEl.paused) {
      this._bgmTargetVol = BGM_BASE_VOL;
      this._rampBgmVol(BGM_BASE_VOL, 240);
      return;
    }
    this._bgmId = key;
    if (!this._bgmEl) {
      this._bgmEl = new Audio();
      this._bgmEl.loop = true;
      this._bgmEl.preload = 'auto';
    }
    const url = BGM_URLS[this._bgmTrackIdx % BGM_URLS.length];
    this._bgmTrackIdx = (this._bgmTrackIdx + 1) % BGM_URLS.length;
    if (this._bgmEl.dataset.track !== url) {
      this._bgmEl.src = url;
      this._bgmEl.dataset.track = url;
    }
    this._bgmTargetVol = BGM_BASE_VOL;
    this._bgmEl.volume = 0.02;
    this._bgmEl.currentTime = 0.8; // 跳过极短前导静音直接进入战鼓节拍
    if (!this._muted) {
      this._bgmEl.play().then(() => {
        if (this._bgmId === key && !this._muted) {
          this._rampBgmVol(BGM_BASE_VOL, 450);
        }
      }).catch(() => {});
    }
  }

  stopBgm(fadeMs = 450) {
    this._bgmId = null;
    if (this._duckTimer) {
      clearTimeout(this._duckTimer);
      this._duckTimer = null;
    }
    if (!this._bgmEl) return;
    if (this._bgmEl.paused || fadeMs <= 0) {
      this._clearBgmFade();
      this._bgmEl.pause();
      this._bgmEl.currentTime = 0;
      return;
    }
    this._rampBgmVol(0, fadeMs, () => {
      if (!this._bgmId && this._bgmEl) {
        this._bgmEl.pause();
        this._bgmEl.currentTime = 0;
      }
    });
  }

  bgmForState(state) {
    return state ? 'vs' : 'vs';
  }

  syncBattleBgm(state) {
    if (!state || state.phase === 'boot' || state.phase === 'over') {
      this.stopBgm();
      return;
    }
    this.startBgm(this.bgmForState(state));
  }
}
