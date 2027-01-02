import { perfumeSides, drawPerfumeField } from './perfume-field.js';
/**
 * 60fps 战场背景动态层 (#battleBackdropCanvas) 与 常驻召唤/轨道演出层 (#stageOverlayCanvas)
 *
 * 严格坐标系与安全避让规范（1440×810 舞台）：
 *   - #qbox 题板占据 x∈[292,1148], y∈[108,340] (z-index:16)，所有常驻物件严格位于 y>=352 或左右人物侧翼，绝不被题板遮挡！
 *   - 角色视觉中心精确对齐 .fighter.f1(left:56,w:310 -> x=211) 与 .fighter.f2(right:56,w:310 -> x=1229)，底边 y=624。
 *   - 诅咒类特效（克娄巴特拉圣蛇/诅咒阵）锁定宿主本体肩侧与脚下；阵地物件（阿育王石柱/汉谟拉比法碑/汉尼拔备象）落于各自内侧地面槽，100% 零重叠。
 *   - 严格零重度 shadowBlur，所有贴图懒加载缓存，无活性元素时自动休眠零 CPU 占用。
 */

import { NEWTON_DEITY_SPRITES_READY } from './gold-skin-vfx.js';

function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeInQuad(t) { return t * t; }
function easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

const W = 1440;
const H = 810;

// 精确对齐 .fighter.f1 (left:56, w:310, bottom:186, h:340) & .fighter.f2
const FIGHTER_POS = {
  1: { x: 211, y: 468 },
  2: { x: 1229, y: 468 },
};

const SPRITE_PATHS = {
  huatuo_perfume_mist_bank: '../图片/特效/大招/huatuo_perfume_mist_bank.webp',
  huatuo_perfume_mist_burst: '../图片/特效/大招/huatuo_perfume_mist_burst.webp',
  huatuo_mist_bank: '../图片/特效/大招/huatuo_mist_bank.webp',
  huatuo_mist_burst: '../图片/特效/大招/huatuo_mist_burst.webp',
  octavian_encircle_wall: '../图片/特效/大招/octavian_encircle_wall.webp',
  octavian_legion_silhouette: '../图片/特效/大招/octavian_legion_silhouette.webp',
  octavian_flag: '../图片/特效/大招/octavian_flag.webp',
  octavian_arch: '../图片/特效/大招/octavian_arch.webp',
  hammurabi_stele: '../图片/特效/大招/hammurabi_stele.webp',
  hammurabi_chain: '../图片/特效/大招/hammurabi_chain.webp',
  newton_gravity_field: '../图片/特效/大招/newton_gravity_field.webp',
  newton_apple: '../图片/特效/大招/newton_apple.webp',
  newton_cosmic_apple: '../图片/特效/大招/newton_cosmic_apple.webp',
  newton_singularity_aura: '../图片/特效/大招/newton_singularity_aura.webp',
  newton_deity_field: '../图片/特效/大招/newton_deity_field.webp',
  newton_deity_apple: '../图片/特效/大招/newton_deity_apple.webp',
  newton_deity_halo: '../图片/特效/大招/newton_deity_halo.webp',
  newton_deity_godform: '../图片/特效/大招/newton_deity_godform.webp',
  cleopatra_coil_snake: '../图片/特效/大招/cleopatra_coil_snake.webp',
  cleopatra_curse_ring: '../图片/特效/大招/cleopatra_curse_ring.webp',
  cleopatra_bite: '../图片/特效/大招/cleopatra_bite.webp',
  ashoka_pillar: '../图片/特效/大招/ashoka_pillar.webp',
  ashoka_lotus: '../图片/特效/大招/ashoka_lotus.webp',
  ashoka_enlighten_halo: '../图片/特效/大招/ashoka_enlighten_halo.webp',
  hannibal_elephant: '../图片/特效/大招/hannibal_elephant.webp',
  hannibal_blizzard_stomp: '../图片/特效/大招/hannibal_blizzard_stomp.webp',
  joan_banner: '../图片/特效/大招/joan_banner.webp',
  xiaochuo_falcon: '../图片/特效/大招/xiaochuo_falcon.png',
};

export class BattleBackdropEngine {
  constructor(backdropCanvas, overlayCanvas) {
    this._bgCanvas = backdropCanvas;
    this._bgCtx = backdropCanvas ? backdropCanvas.getContext('2d') : null;
    this._ovCanvas = overlayCanvas;
    this._ovCtx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
    this._sprites = new Map();
    this._rafId = 0;
    this._running = false;
    this._lastTs = 0;
    this._time = 0;

    this._state = null;

    // 屋大维平滑包围进度 + 战旗插地光柱 + 凯旋爆发
    this._octSmooth = { 1: 0, 2: 0 };
    this._octFlagPulse = { 1: 0, 2: 0 };
    this._octTriumphPulse = { 1: 0, 2: 0 };

    // 华佗毒雾 & 牛顿引力场
    this._huatuoAlpha = 0;
    this._huatuoBurst = {1:0,2:0};
    this._newtonAlpha = 0;

    // 贞德生死决胜题大教堂圣火暗幕平滑过渡
    this._joanDuelAlpha = 0;

    // 萧绰海东青（完全避让 #qbox，在 y=376 开阔中空 3D 椭圆盘旋）
    this._falcon = {
      1: { angle: 0.4, dive: null, x: 560, y: 376, vx: 1 },
      2: { angle: 2.7, dive: null, x: 880, y: 376, vx: -1 },
    };

    // 克娄巴特拉毒蛇高弧猛扑转移与咬击
    this._snakeAnims = {
      1: { transfer: null, bite: null },
      2: { transfer: null, bite: null },
    };

    // 阿育王石柱逐座拔地动画（0..1）与皈依正法爆发脉冲
    this._pillarRise = { 1: [0, 0, 0], 2: [0, 0, 0] };
    this._ashokaEnlightenPulse = { 1: 0, 2: 0 };

    // 汉尼拔冲锋象潮队列 & 汉谟拉比法碑闪光
    this._eleWaves = [];
    this._steleFlash = { 1: 0, 2: 0 };
  }

  _getImg(key) {
    if (key && key.startsWith('newton_deity_') && !NEWTON_DEITY_SPRITES_READY) return null;
    let im = this._sprites.get(key);
    if (!im && SPRITE_PATHS[key]) {
      im = new Image();
      im.decoding = 'async';
      im.src = SPRITE_PATHS[key];
      this._sprites.set(key, im);
    }
    return (im && im.complete && im.naturalWidth > 0) ? im : null;
  }

  preloadKeys(keys) {
    for (const k of keys || []) this._getImg(k);
  }

  reset() {
    this._state = null;
    this._octSmooth = { 1: 0, 2: 0 };
    this._octFlagPulse = { 1: 0, 2: 0 };
    this._octTriumphPulse = { 1: 0, 2: 0 };
    this._huatuoAlpha = 0;
    this._huatuoBurst = {1:0,2:0};
    this._newtonAlpha = 0;
    this._joanDuelAlpha = 0;
    this._falcon[1].dive = null;
    this._falcon[2].dive = null;
    this._snakeAnims[1] = { transfer: null, bite: null };
    this._snakeAnims[2] = { transfer: null, bite: null };
    this._pillarRise = { 1: [0, 0, 0], 2: [0, 0, 0] };
    this._ashokaEnlightenPulse = { 1: 0, 2: 0 };
    this._eleWaves = [];
    this._steleFlash = { 1: 0, 2: 0 };
    this._stopAndClear();
  }

  _stopAndClear() {
    this._running = false;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
    if (this._bgCtx) this._bgCtx.clearRect(0, 0, W, H);
    if (this._ovCtx) this._ovCtx.clearRect(0, 0, W, H);
  }

  _ensureRunning() {
    if (this._running) return;
    this._running = true;
    this._lastTs = performance.now();
    this._rafId = requestAnimationFrame(this._loop);
  }

  syncFromEngine(engine, skins = null) {
    if (!engine || !engine.state || engine.state.phase === 'boot' || engine.state.phase === 'over') {
      if (this._state) this.reset();
      return;
    }
    const S = engine.state;
    const sk1 = (skins && skins[1]) || (this._state && this._state.skins && this._state.skins[1]) || 'default';
    const sk2 = (skins && skins[2]) || (this._state && this._state.skins && this._state.skins[2]) || 'default';
    const nwDeity1 = S.chars[1]?.id === 'newton' && sk1 === 'deity' && S.hp[1] > 0;
    const nwDeity2 = S.chars[2]?.id === 'newton' && sk2 === 'deity' && S.hp[2] > 0;
    const perfume=perfumeSides(S,{1:sk1,2:sk2});
    const snap = {
      perfume,
      otherField:[1,2].some(p=>S.fieldXishi?.[p]>0 && S.hp[p]>0),
      standardMist:[1,2].some(p=>S.fieldHuatuo[p]>0 && S.hp[p]>0 && !perfume.includes(p)),
      skins: { 1: sk1, 2: sk2 },
      hp: { 1: S.hp[1], 2: S.hp[2] },
      id: { 1: S.chars[1]?.id || '', 2: S.chars[2]?.id || '' },
      huatuoOn: ((S.fieldHuatuo[1] || 0) > 0 && S.hp[1] > 0) || ((S.fieldHuatuo[2] || 0) > 0 && S.hp[2] > 0),
      newtonOn: ((S.fieldNewton[1] || 0) > 0 && S.hp[1] > 0) || ((S.fieldNewton[2] || 0) > 0 && S.hp[2] > 0),
      newtonDeity: { 1: nwDeity1, 2: nwDeity2 },
      newtonDeityOn: ((S.fieldNewton[1] || 0) > 0 && nwDeity1) || ((S.fieldNewton[2] || 0) > 0 && nwDeity2),
      octavian: {
        1: S.chars[1]?.id === 'octavian' && S.hp[1] > 0 ? (S.eagleFlag[1] || 0) : -1,
        2: S.chars[2]?.id === 'octavian' && S.hp[2] > 0 ? (S.eagleFlag[2] || 0) : -1,
      },
      hammurabi: {
        1: S.chars[1]?.id === 'hammurabi' && S.hp[1] > 0 ? (S.codeDebt[1] || 0) : -1,
        2: S.chars[2]?.id === 'hammurabi' && S.hp[2] > 0 ? (S.codeDebt[2] || 0) : -1,
      },
      newtonMass: {
        1: S.chars[1]?.id === 'newton' && S.hp[1] > 0 ? (S.appleMass[1] || 0) : -1,
        2: S.chars[2]?.id === 'newton' && S.hp[2] > 0 ? (S.appleMass[2] || 0) : -1,
      },
      newtonMaxMass: {
        1: S.chars[1]?.pas?.newton?.maxMass || 50,
        2: S.chars[2]?.pas?.newton?.maxMass || 50,
      },
      cleopatra: {
        1: S.chars[1]?.id === 'cleopatra' && S.hp[1] > 0 && S.hp[2] > 0
          ? { host: S.snakeHost[1] || 2, timer: S.snakeTimer[1] || 3 }
          : null,
        2: S.chars[2]?.id === 'cleopatra' && S.hp[2] > 0 && S.hp[1] > 0
          ? { host: S.snakeHost[2] || 1, timer: S.snakeTimer[2] || 3 }
          : null,
      },
      ashoka: {
        1: S.chars[1]?.id === 'ashoka' && S.hp[1] > 0
          ? { pillars: S.ashokaPillars[1] || 0, enlightened: (S.ashokaEnlightened[1] || 0) > 0 }
          : null,
        2: S.chars[2]?.id === 'ashoka' && S.hp[2] > 0
          ? { pillars: S.ashokaPillars[2] || 0, enlightened: (S.ashokaEnlightened[2] || 0) > 0 }
          : null,
      },
      hannibal: {
        1: S.chars[1]?.id === 'hannibal' && S.hp[1] > 0
          ? { reserve: S.elephants[1] || 0, stampede: (S.stampede[1] || []).length }
          : null,
        2: S.chars[2]?.id === 'hannibal' && S.hp[2] > 0
          ? { reserve: S.elephants[2] || 0, stampede: (S.stampede[2] || []).length }
          : null,
      },
      xiaochuo: {
        1: S.chars[1]?.id === 'xiaochuo' && S.hp[1] > 0 && S.hp[2] > 0 ? (S.prey[2] || 0) : -1,
        2: S.chars[2]?.id === 'xiaochuo' && S.hp[2] > 0 && S.hp[1] > 0 ? (S.prey[1] || 0) : -1,
      },
      joanDuel: {
        1: S.hp[1] > 0 && (S.joanDuel[1] || 0) > 0,
        2: S.hp[2] > 0 && (S.joanDuel[2] || 0) > 0,
      },
    };

    if (perfume.length) this.preloadKeys(['huatuo_perfume_mist_bank','huatuo_perfume_mist_burst']);
    if (snap.standardMist) this.preloadKeys(['huatuo_mist_bank', 'huatuo_mist_burst']);
    if (snap.newtonOn) {
      this.preloadKeys(['newton_gravity_field', 'newton_apple', 'newton_cosmic_apple', 'newton_singularity_aura']);
      if (snap.newtonDeityOn && NEWTON_DEITY_SPRITES_READY) {
        this.preloadKeys(['newton_deity_field', 'newton_deity_apple', 'newton_deity_halo', 'newton_deity_godform']);
      }
    }
    if (snap.octavian[1] >= 0 || snap.octavian[2] >= 0) {
      this.preloadKeys(['octavian_encircle_wall', 'octavian_legion_silhouette', 'octavian_flag', 'octavian_arch']);
    }
    if (snap.hammurabi[1] >= 0 || snap.hammurabi[2] >= 0) this.preloadKeys(['hammurabi_stele', 'hammurabi_chain']);
    if (snap.cleopatra[1] || snap.cleopatra[2]) this.preloadKeys(['cleopatra_coil_snake', 'cleopatra_curse_ring', 'cleopatra_bite']);
    if (snap.ashoka[1] || snap.ashoka[2]) this.preloadKeys(['ashoka_pillar', 'ashoka_lotus', 'ashoka_enlighten_halo']);
    if (snap.hannibal[1] || snap.hannibal[2]) this.preloadKeys(['hannibal_elephant', 'hannibal_blizzard_stomp']);
    if (snap.xiaochuo[1] >= 0 || snap.xiaochuo[2] >= 0) this.preloadKeys(['xiaochuo_falcon']);
    if (snap.joanDuel[1] || snap.joanDuel[2]) this.preloadKeys(['joan_banner']);

    const anyActive = snap.huatuoOn || snap.newtonOn
      || snap.octavian[1] >= 0 || snap.octavian[2] >= 0
      || snap.hammurabi[1] >= 0 || snap.hammurabi[2] >= 0
      || snap.cleopatra[1] || snap.cleopatra[2]
      || snap.ashoka[1] || snap.ashoka[2]
      || snap.hannibal[1] || snap.hannibal[2]
      || snap.xiaochuo[1] >= 0 || snap.xiaochuo[2] >= 0
      || snap.joanDuel[1] || snap.joanDuel[2]
      || this._eleWaves.length > 0;

    this._state = snap;
    if (anyActive) this._ensureRunning();
    else this._stopAndClear();
  }

  /* ---------------- 外部事件触发接口 ---------------- */

  pulseHuatuoMist(victimSide = 2) {
    this._huatuoBurst[victimSide] = 1;
    if (!this._state?.perfume.includes(3-victimSide)) this.preloadKeys(['huatuo_mist_bank', 'huatuo_mist_burst']);
    this._ensureRunning();
  }

  pulseOctavianFlag(side) {
    this._octFlagPulse[side] = 1.0;
    this.preloadKeys(['octavian_encircle_wall', 'octavian_flag']);
    this._ensureRunning();
  }

  triggerOctavianTriumph(side) {
    this._octTriumphPulse[side] = 1.0;
    this._octSmooth[side] = Math.max(this._octSmooth[side], 3.0);
    this.preloadKeys(['octavian_encircle_wall', 'octavian_flag', 'octavian_arch']);
    this._ensureRunning();
  }

  pulseHammurabiStele(side) {
    this._steleFlash[side] = 1.0;
    this._ensureRunning();
  }

  triggerAshokaEnlighten(side) {
    this._ashokaEnlightenPulse[side] = 1.0;
    this.preloadKeys(['ashoka_pillar', 'ashoka_lotus', 'ashoka_enlighten_halo']);
    this._ensureRunning();
  }

  triggerFalconDive(ownerSide, targetSide) {
    const f = this._falcon[ownerSide];
    if (!f) return;
    const dst = FIGHTER_POS[targetSide];
    f.dive = {
      t: 0,
      dur: 0.62,
      sx: f.x,
      sy: f.y,
      tx: dst.x,
      ty: dst.y - 16,
    };
    this._ensureRunning();
  }

  triggerSnakeTransfer(ownerSide, fromSide, toSide) {
    const an = this._snakeAnims[ownerSide];
    if (!an) return;
    const a = this._snakeAnchor(fromSide, ownerSide, 2);
    const b = this._snakeAnchor(toSide, ownerSide, 2);
    an.transfer = {
      t: 0,
      dur: 0.56,
      sx: a.x,
      sy: a.y,
      tx: b.x,
      ty: b.y,
    };
    this.preloadKeys(['cleopatra_bite', 'cleopatra_coil_snake', 'cleopatra_curse_ring']);
    this._ensureRunning();
  }

  triggerSnakeBite(ownerSide, hostSide) {
    const an = this._snakeAnims[ownerSide];
    if (!an) return;
    an.bite = { t: 0, dur: 0.72, host: hostSide };
    this.preloadKeys(['cleopatra_bite']);
    this._ensureRunning();
  }

  triggerElephantWave(side, foe, count = 1) {
    const n = Math.max(1, Math.min(3, count));
    for (let i = 0; i < n; i++) {
      this._eleWaves.push({
        side,
        foe,
        t: -i * 0.16,
        dur: 0.82,
        laneY: 520 + (i - (n - 1) * 0.5) * 34,
      });
    }
    this.preloadKeys(['hannibal_elephant', 'hannibal_blizzard_stomp']);
    this._ensureRunning();
  }

  /**
   * 圣蛇悬伺坐标：锁定在宿主肩侧上方危险空域（y≈412，严格在 #qbox 下方、绝不与脚下石碑重叠！）
   * 随着 timer 3 -> 2 -> 1 一步步贴近宿主咽喉！
   */
  _snakeAnchor(hostSide, ownerSide, timer = 3) {
    const f = FIGHTER_POS[hostSide];
    const dir = hostSide === 1 ? 1 : -1;
    const closeIn = (3 - Math.max(1, Math.min(3, timer))) * 18;
    const offY = ownerSide === 2 ? -24 : 0;
    return {
      x: f.x + dir * (132 - closeIn),
      y: 416 + offY + (timer <= 1 ? 10 : 0),
    };
  }

  /* ---------------- 主循环 ---------------- */

  _loop = (ts) => {
    if (!this._running) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this._lastTs) / 1000));
    this._lastTs = ts;
    this._time += dt;

    this._update(dt);
    this._renderBackdrop();
    this._renderOverlay();

    this._rafId = requestAnimationFrame(this._loop);
  };

  _update(dt) {
    const st = this._state;
    if (!st) return;

    for (const s of [1, 2]) {
      const target = st.octavian[s] >= 0 ? st.octavian[s] : 0;
      this._octSmooth[s] += (target - this._octSmooth[s]) * Math.min(1, dt * 4.2);
      if (this._octFlagPulse[s] > 0) this._octFlagPulse[s] = Math.max(0, this._octFlagPulse[s] - dt * 1.15);
      if (this._octTriumphPulse[s] > 0) this._octTriumphPulse[s] = Math.max(0, this._octTriumphPulse[s] - dt * 0.58);
      if (this._steleFlash[s] > 0) this._steleFlash[s] = Math.max(0, this._steleFlash[s] - dt * 1.6);
      if (this._ashokaEnlightenPulse[s] > 0) this._ashokaEnlightenPulse[s] = Math.max(0, this._ashokaEnlightenPulse[s] - dt * 0.55);

      // 阿育王石柱逐根拔地升起插值
      const pCount = st.ashoka[s] ? st.ashoka[s].pillars : 0;
      for (let k = 0; k < 3; k++) {
        const tgt = k < pCount ? 1 : 0;
        this._pillarRise[s][k] += (tgt - this._pillarRise[s][k]) * Math.min(1, dt * 5.2);
      }
    }

    this._huatuoAlpha += ((st.huatuoOn ? 1 : 0) - this._huatuoAlpha) * Math.min(1, dt * 3.0);
    this._newtonAlpha += ((st.newtonOn ? 1 : 0) - this._newtonAlpha) * Math.min(1, dt * 3.0);
    const anyJoan = st.joanDuel[1] || st.joanDuel[2];
    this._joanDuelAlpha += ((anyJoan ? 1 : 0) - this._joanDuelAlpha) * Math.min(1, dt * 3.6);
    for(const side of [1,2]) this._huatuoBurst[side]=Math.max(0,this._huatuoBurst[side]-dt*.72);

    // 萧绰海东青：在 #qbox 下方开阔天域 (y = 376 ± 26) 高空 3D 椭圆盘旋巡弋，全程 100% 可见！
    for (const owner of [1, 2]) {
      if (st.xiaochuo[owner] < 0) continue;
      const f = this._falcon[owner];
      const prey = st.xiaochuo[owner] || 0;
      const speed = 1.28 + prey * 0.24;
      f.angle = (f.angle + dt * speed * (owner === 1 ? 1 : -1)) % (Math.PI * 2);
      const cx = owner === 1 ? 575 : 865;
      const cy = 376;
      const rx = 228;
      const ry = 26;
      const ox = cx + Math.cos(f.angle) * rx;
      const oy = cy + Math.sin(f.angle) * ry;
      const ovx = -Math.sin(f.angle) * rx * (owner === 1 ? 1 : -1);
      if (f.dive) {
        f.dive.t += dt / f.dive.dur;
        if (f.dive.t >= 1) {
          f.dive = null;
          f.x = ox;
          f.y = oy;
          f.vx = ovx;
        } else {
          const d = f.dive;
          if (d.t < 0.42) {
            const u = easeInQuad(d.t / 0.42);
            f.x = d.sx + (d.tx - d.sx) * u;
            f.y = d.sy + (d.ty - d.sy) * u;
            f.vx = d.tx - d.sx;
          } else {
            const u = easeOutCubic((d.t - 0.42) / 0.58);
            f.x = d.tx + (ox - d.tx) * u;
            f.y = d.ty + (oy - d.ty) * u - Math.sin(u * Math.PI) * 72;
            f.vx = ox - d.tx;
          }
        }
      } else {
        f.x = ox;
        f.y = oy;
        f.vx = ovx;
      }
    }

    for (const owner of [1, 2]) {
      const an = this._snakeAnims[owner];
      if (an.transfer) {
        an.transfer.t += dt / an.transfer.dur;
        if (an.transfer.t >= 1) an.transfer = null;
      }
      if (an.bite) {
        an.bite.t += dt / an.bite.dur;
        if (an.bite.t >= 1) an.bite = null;
      }
    }

    for (let i = this._eleWaves.length - 1; i >= 0; i--) {
      this._eleWaves[i].t += dt / this._eleWaves[i].dur;
      if (this._eleWaves[i].t >= 1) this._eleWaves.splice(i, 1);
    }
  }

  /* ---------------- 绘制层 1：背景之上、领域/人物之下 ---------------- */

  _renderBackdrop() {
    const ctx = this._bgCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    const st = this._state;
    if (!st) return;

    // A. 屋大维：窒息式罗马军团黑影铁幕围城 + 敌方明亮光区步步收紧！
    for (const side of [1, 2]) {
      if (st.octavian[side] < 0 && this._octTriumphPulse[side] <= 0.01) continue;
      const foe = side === 1 ? 2 : 1;
      const prog = Math.max(this._octSmooth[side], this._octTriumphPulse[side] * 3.15);
      const foePos = FIGHTER_POS[foe];
      const wallIm = this._getImg('octavian_encircle_wall') || this._getImg('octavian_legion_silhouette');
      const dir = side === 1 ? 1 : -1;

      // 1) 敌方周围明亮安全区高反差收缩：
      //    0/3: 远景暗红预警(0.24) | 1/3: 半场黑幕(0.62, r=235) | 2/3: 窒息孤岛聚光灯(0.86, r=145) | 3/3: 吞没(0.92, r=70)
      let darkAlpha, innerR, outerR;
      if (prog < 1) {
        const u = clamp01(prog);
        darkAlpha = 0.22 + u * 0.42;
        innerR = 460 - u * 225;
        outerR = 960 - u * 410;
      } else if (prog < 2) {
        const u = clamp01(prog - 1);
        darkAlpha = 0.64 + u * 0.23;
        innerR = 235 - u * 90;
        outerR = 550 - u * 195;
      } else {
        const u = clamp01(prog - 2);
        darkAlpha = 0.87 + u * 0.06;
        innerR = 145 - u * 75;
        outerR = 355 - u * 125;
      }

      const grad = ctx.createRadialGradient(
        foePos.x, foePos.y - 12, Math.max(40, innerR),
        foePos.x, foePos.y - 12, Math.max(190, outerR),
      );
      grad.addColorStop(0, 'rgba(8, 2, 4, 0)');
      grad.addColorStop(0.45, `rgba(24, 5, 8, ${(darkAlpha * 0.56).toFixed(3)})`);
      grad.addColorStop(0.76, `rgba(12, 2, 5, ${(darkAlpha * 0.88).toFixed(3)})`);
      grad.addColorStop(1, `rgba(5, 1, 3, ${darkAlpha.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // 进度 >= 1 时，敌方狭小光圈边缘泛起压迫感极强的暗红烽火暗环
      if (prog > 0.65) {
        const ringAl = clamp01((prog - 0.65) / 1.35) * (0.28 + Math.sin(this._time * 3.2) * 0.06);
        ctx.save();
        ctx.strokeStyle = `rgba(220, 38, 38, ${ringAl.toFixed(3)})`;
        ctx.lineWidth = 3 + clamp01(prog - 1) * 3;
        ctx.beginPath();
        ctx.arc(foePos.x, foePos.y - 12, innerR + 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 2) 高大漆黑的罗马盾墙长矛人墙多层次合围逼近！
      if (wallIm) {
        const ratio = clamp01(prog / 2.2);
        const aspect = wallIm.height / (wallIm.width || 1);
        const march = Math.sin(this._time * 2.8) * 3;

        // 0/3 远景低透预警剪影 -> 1/3 大军压境 -> 2/3 铁幕吞天
        const mainW = 720 + ratio * 220;
        const mainH = mainW * aspect;
        const aMain = 0.28 + ratio * 0.68;
        const mainX = dir > 0
          ? (-110 + ratio * 465)
          : (W + 110 - ratio * 465);
        this._drawImg(ctx, wallIm, mainX, 496 + march, mainW, mainH, {
          flipX: dir < 0,
          alpha: aMain,
        });

        // 敌方背后反包抄黑影人墙（进度 >= 0.45 即开始从敌后压入，2/3 时几乎贴到敌背！）
        if (prog > 0.35) {
          const backU = clamp01((prog - 0.35) / 1.65);
          const backW = 640 + backU * 200;
          const backH = backW * aspect;
          const backX = foe === 2
            ? (W + 280 - backU * 390)
            : (-280 + backU * 390);
          this._drawImg(ctx, wallIm, backX, 514 - march, backW, backH, {
            flipX: foe === 2,
            alpha: backU * 0.94,
          });
        }

        // 中路纵深压迫矛林（进度 >= 1.15 封锁整个舞台中央空档，形成密不透风的围城！）
        if (prog > 1.15) {
          const midU = clamp01((prog - 1.15) / 0.85);
          const midW = 840;
          const midH = midW * aspect;
          const midX = foePos.x - dir * (430 - midU * 145);
          this._drawImg(ctx, wallIm, midX, 540 + march * 0.6, midW, midH, {
            flipX: dir < 0,
            alpha: midU * 0.88,
          });
        }
      }

      // 3) 围城暗红烽火火星（进度 >= 0.8 越浓烈）
      if (prog > 0.6) {
        const emAl = clamp01((prog - 0.6) / 1.4);
        ctx.save();
        for (let i = 0; i < 24; i++) {
          const u = ((this._time * 0.32 + i * 0.083) % 1);
          const ex = ((i * 173 + u * 260 * dir) % W + W) % W;
          const ey = 660 - u * 440 + Math.sin(this._time * 2.4 + i) * 16;
          const pa = Math.sin(u * Math.PI) * emAl * 0.72;
          ctx.fillStyle = i % 3 === 0 ? `rgba(253, 186, 116, ${pa.toFixed(3)})` : `rgba(239, 68, 68, ${pa.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(ex, ey, i % 4 === 0 ? 3.2 : 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 4) 凯旋瞬间背后撕开天幕显圣金色凯旋门
      if (this._octTriumphPulse[side] > 0.02) {
        const archIm = this._getImg('octavian_arch');
        const p = this._octTriumphPulse[side];
        const a = Math.sin(clamp01(p) * Math.PI) * 0.94;
        if (archIm) {
          const aw = 700 * (0.92 + (1 - p) * 0.12);
          const ah = aw * (archIm.height / (archIm.width || 1));
          this._drawImg(ctx, archIm, W * 0.5, 448, aw, ah, { alpha: a });
        }
      }
    }

    // B. 阿育王：0 -> 1 -> 2 -> 3 座雄伟四狮金石柱在舞台地面拔地而起 + 皈依正法佛光大变身！
    for (const side of [1, 2]) {
      const aInfo = st.ashoka[side];
      if (!aInfo) continue;
      const pilIm = this._getImg('ashoka_pillar');
      const lotIm = this._getImg('ashoka_lotus');
      const haloIm = this._getImg('ashoka_enlighten_halo');
      const dir = side === 1 ? 1 : -1;

      // 皈依后背后常驻柔和金色佛光曼荼罗 + 触发瞬间的宏大圣光爆发！
      if (haloIm && (aInfo.enlightened || this._ashokaEnlightenPulse[side] > 0.01)) {
        const pulse = this._ashokaEnlightenPulse[side];
        const fPos = FIGHTER_POS[side];
        if (pulse > 0.01) {
          const bSz = 420 + easeOutCubic(1 - pulse) * 340;
          this._drawImg(ctx, haloIm, fPos.x, fPos.y - 26, bSz, bSz, {
            rot: this._time * 0.55 * dir,
            alpha: Math.sin(clamp01(pulse) * Math.PI) * 0.94,
            blend: 'screen',
          });
        }
        if (aInfo.enlightened) {
          const rSz = 315 + Math.sin(this._time * 1.8) * 10;
          this._drawImg(ctx, haloIm, fPos.x, fPos.y - 24, rSz, rSz, {
            rot: this._time * 0.18 * dir,
            alpha: 0.44,
            blend: 'screen',
          });
        }
      }

      // 1~3 座石柱错落矗立在阿育王内侧后方舞台地面（严格在 y=410..615，绝不触碰题板！）
      if (pilIm) {
        const slots = [
          { x: side === 1 ? 392 : 1048, baseY: 598, h: 178 },
          { x: side === 1 ? 470 : 970, baseY: 608, h: 202 },
          { x: side === 1 ? 548 : 892, baseY: 616, h: 222 },
        ];
        const pAspect = pilIm.width / (pilIm.height || 1);
        for (let k = 0; k < 3; k++) {
          const rise = this._pillarRise[side][k];
          if (rise <= 0.02) continue;
          const sl = slots[k];
          const ph = sl.h * (0.35 + 0.65 * easeOutBack(clamp01(rise)));
          const pw = ph * pAspect;
          const py = sl.baseY - ph * 0.5 + (1 - easeOutCubic(clamp01(rise))) * 68;
          this._drawImg(ctx, pilIm, sl.x, py, pw, ph, {
            alpha: clamp01(rise * 1.4) * 0.92,
          });
          // 皈依正法后，每座石柱底座绽放圣洁金白莲花！
          if (aInfo.enlightened && lotIm) {
            const lSz = 92 + k * 8 + Math.sin(this._time * 2.1 + k) * 4;
            this._drawImg(ctx, lotIm, sl.x, sl.baseY - 12, lSz, lSz * 0.72, { alpha: 0.86 });
          }
        }
      }
    }

    // C. 牛顿：原皮为古典蓝金星图引力漏斗；【神明与我】传说皮升级为象牙白金×星海青金莫比乌斯圣域法阵！
    if (this._newtonAlpha > 0.01) {
      const al = this._newtonAlpha;
      const pulse = 1 + Math.sin(this._time * 1.5) * 0.022;
      if (st.newtonDeityOn) {
        const dfIm = this._getImg('newton_deity_field');
        if (dfIm) {
          const gw = 1160 * pulse;
          const gh = gw * (dfIm.height / (dfIm.width || 1)) * 0.78;
          this._drawImg(ctx, dfIm, W * 0.5, 560, gw, gh, {
            alpha: al * 0.84,
            blend: 'screen',
          });
        } else {
          // 预制作神圣莫比乌斯圣域地面优雅兜底（水平透视双环 + 鎏金星盘）
          ctx.save();
          ctx.translate(W * 0.5, 586);
          ctx.scale(1, 0.28);
          const fg = ctx.createRadialGradient(0, 0, 40, 0, 0, 560);
          fg.addColorStop(0, `rgba(254, 240, 138, ${(al * 0.26).toFixed(3)})`);
          fg.addColorStop(0.50, `rgba(37, 99, 235, ${(al * 0.22).toFixed(3)})`);
          fg.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath(); ctx.arc(0, 0, 560, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(253, 224, 71, ${(al * 0.62).toFixed(3)})`;
          ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.arc(0, 0, 470 * pulse, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = `rgba(255, 251, 235, ${(al * 0.45).toFixed(3)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(0, 0, 345 * pulse, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        // 沿 8 字莫比乌斯星轨缓缓巡游上升的鎏金与圣白微粒
        ctx.save();
        for (let i = 0; i < 26; i++) {
          const t = this._time * 0.55 + i * 0.242;
          const denom = 1 + Math.sin(t) * Math.sin(t);
          const px = W * 0.5 + (510 * Math.cos(t)) / denom;
          const py = 572 + (175 * Math.sin(t) * Math.cos(t)) / denom - ((this._time * 24 + i * 19) % 135);
          const pa = Math.sin(((i * 0.19 + this._time * 0.4) % 1) * Math.PI) * al * 0.85;
          ctx.fillStyle = i % 3 === 0 ? `rgba(255, 251, 235, ${pa.toFixed(3)})` : (i % 3 === 1 ? `rgba(253, 224, 71, ${pa.toFixed(3)})` : `rgba(147, 197, 253, ${pa.toFixed(3)})`);
          ctx.beginPath();
          ctx.arc(px, py, i % 4 === 0 ? 3.4 : 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        const gfIm = this._getImg('newton_gravity_field');
        if (gfIm) {
          const gw = 1120 * pulse;
          const gh = gw * (gfIm.height / (gfIm.width || 1)) * 0.76;
          this._drawImg(ctx, gfIm, W * 0.5, 558, gw, gh, {
            alpha: al * 0.74,
            blend: 'screen',
          });
        }
        ctx.save();
        for (let i = 0; i < 22; i++) {
          const u = ((this._time * 0.24 + i * 0.137) % 1);
          const ang = i * 1.88 + this._time * 0.42;
          const rad = (1 - u) * 510 + 55;
          const px = W * 0.5 + Math.cos(ang) * rad;
          const py = 556 + Math.sin(ang) * rad * 0.30 - (1 - u) * 125;
          const pa = Math.sin(u * Math.PI) * al * 0.76;
          ctx.fillStyle = i % 3 === 0 ? `rgba(253, 224, 71, ${pa.toFixed(3)})` : `rgba(125, 211, 252, ${pa.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, i % 4 === 0 ? 3.2 : 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // D. 华佗 · 两种雾带共享下半场
    if (this._huatuoAlpha > .01 && st.perfume.length) {
      drawPerfumeField(ctx,this._time,this._huatuoAlpha*(st.standardMist ? .62 : 1),this._getImg('huatuo_perfume_mist_bank'));
    }
    if (this._huatuoAlpha > .01 && st.standardMist) {
      const mistIm = this._getImg('huatuo_mist_bank');
      const al = this._huatuoAlpha * (st.perfume.length ? .62 : 1);

      const fogGrad = ctx.createLinearGradient(0, 420, 0, H);
      fogGrad.addColorStop(0, 'rgba(16, 68, 44, 0)');
      fogGrad.addColorStop(0.55, `rgba(18, 62, 46, ${(al * 0.30).toFixed(3)})`);
      fogGrad.addColorStop(1, `rgba(28, 18, 48, ${(al * 0.54).toFixed(3)})`);
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, 420, W, H - 420);

      if (mistIm) {
        const mw = 860;
        const mh = mw * (mistIm.height / (mistIm.width || 1));
        const drift1 = (this._time * 26) % mw;
        const drift2 = (this._time * 42) % mw;
        for (let k = -1; k <= 2; k++) {
          this._drawImg(ctx, mistIm, k * mw * 0.78 + drift1, 610 + Math.sin(this._time * 1.1 + k) * 9, mw, mh, {
            alpha: al * 0.58,
          });
          this._drawImg(ctx, mistIm, W - (k * mw * 0.76 + drift2), 656 + Math.cos(this._time * 1.4 + k) * 11, mw * 1.08, mh * 0.96, {
            flipX: true, alpha: al * 0.72,
          });
        }
      }

      ctx.save();
      for (let i = 0; i < 22; i++) {
        const u = ((this._time * 0.28 + i * 0.091) % 1);
        const sx = 60 + ((i * 197) % (W - 120)) + Math.sin(this._time * 1.6 + i) * 24;
        const sy = 710 - u * 290;
        const pa = Math.sin(u * Math.PI) * al * 0.82;
        ctx.fillStyle = i % 3 === 0 ? `rgba(192, 132, 252, ${pa.toFixed(3)})` : `rgba(74, 222, 128, ${pa.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 4 === 0 ? 4.2 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

    }
    for (const victim of [1,2]) {
      const life=this._huatuoBurst[victim];
      if (life<=.02) continue;
      const scented=st.perfume.includes(3-victim);
      const im=this._getImg(scented?'huatuo_perfume_mist_burst':'huatuo_mist_burst');
      if (!im) continue;
      const p=1-life, pos=FIGHTER_POS[victim], size=240+easeOutCubic(p)*380;
      this._drawImg(ctx,im,pos.x,pos.y+18,size,size*im.height/im.width,{
        rot:p*(scented?-.94:1.4),alpha:Math.sin(p*Math.PI)*.92
      });
    }

    // E. 圣女贞德「生死决胜题」：中世纪大教堂庄严暗金天光 + 垂直神圣光柱 + 摇曳圣火余烬暗幕！
    if (this._joanDuelAlpha > 0.01) {
      const ja = this._joanDuelAlpha;
      // 暗金大教堂深邃边幕
      const vGrad = ctx.createRadialGradient(W * 0.5, 420, 210, W * 0.5, 420, 820);
      vGrad.addColorStop(0, `rgba(180, 83, 9, ${(ja * 0.10).toFixed(3)})`);
      vGrad.addColorStop(0.6, `rgba(38, 12, 8, ${(ja * 0.44).toFixed(3)})`);
      vGrad.addColorStop(1, `rgba(12, 4, 4, ${(ja * 0.72).toFixed(3)})`);
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, W, H);

      // 柔和羽化神圣天光锥笼罩绝境中的贞德（水平两端完全柔化透明，杜绝生硬矩形边）
      for (const s of [1, 2]) {
        if (!st.joanDuel[s]) continue;
        const jp = FIGHTER_POS[s];
        ctx.save();
        const softGrad = ctx.createRadialGradient(jp.x, 370, 24, jp.x, 420, 275);
        softGrad.addColorStop(0, `rgba(254, 240, 138, ${(ja * 0.34).toFixed(3)})`);
        softGrad.addColorStop(0.45, `rgba(249, 115, 22, ${(ja * 0.20).toFixed(3)})`);
        softGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = softGrad;
        ctx.beginPath();
        ctx.ellipse(jp.x, 415, 220, 310, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 全屏缓缓升腾的金色圣火余烬
      ctx.save();
      for (let i = 0; i < 32; i++) {
        const u = ((this._time * 0.26 + i * 0.067) % 1);
        const ex = 40 + ((i * 139) % (W - 80)) + Math.sin(this._time * 1.9 + i) * 26;
        const ey = 760 - u * 640;
        const pa = Math.sin(u * Math.PI) * ja * 0.85;
        ctx.fillStyle = i % 3 === 0 ? `rgba(254, 240, 138, ${pa.toFixed(3)})` : `rgba(251, 146, 60, ${pa.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, i % 4 === 0 ? 3.8 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /* ---------------- 绘制层 2：人物之上、题板(#qbox:16)与大招画布之下 ---------------- */

  _renderOverlay() {
    const ctx = this._ovCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    const st = this._state;
    if (!st) return;

    // 1. 屋大维：底部精致古罗马 3 枚铸金鹰徽进度刻度 + 推进瞬间战旗插地光柱（彻底取代重复小旗+丑胶囊）
    for (const side of [1, 2]) {
      if (st.octavian[side] < 0) continue;
      const dir = side === 1 ? 1 : -1;
      const flagVal = st.octavian[side];
      const baseX = side === 1 ? 470 : 970;
      const trackY = 602;
      // 精致暗金战线横槽 + 3 枚菱形铸金鹰徽刻度
      ctx.save();
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(baseX, trackY);
      ctx.lineTo(baseX + dir * 136, trackY);
      ctx.stroke();
      const progLen = (clamp01(this._octSmooth[side] / 3)) * 136;
      if (progLen > 1) {
        ctx.strokeStyle = flagVal >= 2 ? '#ef4444' : '#facc15';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(baseX, trackY);
        ctx.lineTo(baseX + dir * progLen, trackY);
        ctx.stroke();
      }
      for (let i = 1; i <= 3; i++) {
        const nx = baseX + dir * (i * 45);
        const lit = flagVal >= i;
        ctx.fillStyle = lit ? (flagVal >= 2 ? '#fbbf24' : '#fde047') : 'rgba(20, 12, 10, 0.85)';
        ctx.strokeStyle = lit ? '#fef08a' : 'rgba(234, 179, 8, 0.48)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(nx, trackY - 9);
        ctx.lineTo(nx + 9, trackY);
        ctx.lineTo(nx, trackY + 9);
        ctx.lineTo(nx - 9, trackY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // 推进鹰旗瞬间，在推进节点轰然闪现战旗插地光柱
      if (this._octFlagPulse[side] > 0.02) {
        const flagIm = this._getImg('octavian_flag');
        const fp = this._octFlagPulse[side];
        const fx = baseX + dir * (Math.max(1, flagVal) * 45);
        const fa = Math.sin(clamp01(fp) * Math.PI);
        if (flagIm) {
          const fh = 195 * (0.9 + (1 - fp) * 0.14);
          const fw = fh * (flagIm.width / (flagIm.height || 1));
          this._drawImg(ctx, flagIm, fx, 512 - fp * 24, fw, fh, { flipX: dir < 0, alpha: fa * 0.96 });
        }
      }
    }

    // 2. 汉谟拉比：仅在背负法典债务（debt > 0）或偿还闪光时浮现黑石碑虚影 + 燃金锁链（0 债不冗余占地！）
    for (const side of [1, 2]) {
      const debt = st.hammurabi[side];
      if (debt < 0) continue;
      const flash = this._steleFlash[side];
      if (debt <= 0 && flash <= 0.04) continue;
      const stIm = this._getImg('hammurabi_stele');
      const chIm = this._getImg('hammurabi_chain');
      const dir = side === 1 ? 1 : -1;
      const sx = FIGHTER_POS[side].x + dir * 165;
      const sy = 532;
      const al = debt > 0 ? 0.90 : clamp01(flash);
      if (stIm) {
        const sh = 156 * (1 + flash * 0.09);
        const sw = sh * (stIm.width / (stIm.height || 1));
        this._drawImg(ctx, stIm, sx, sy, sw, sh, { alpha: al * 0.88 });
      }
      if (chIm && debt > 0) {
        const cw = 134;
        const ch = cw * (chIm.height / (chIm.width || 1));
        this._drawImg(ctx, chIm, sx, sy + 6, cw, ch, { rot: 0.25 * dir, alpha: al * 0.92 });
      }
      if (debt > 0) {
        this._drawCrestBadge(ctx, sx, sy + 72, `债 ${debt}`, '#fde68a', 'rgba(23, 37, 84, 0.92)', '#60a5fa');
      }
    }

    // 3. 牛顿：引力苹果移至严格避开 #qbox 的安全侧翼 (y=432)；【神明与我】传说皮升级为天律金线垂悬红晶圣果 + 满质日轮星盘神环 & 倒悬神明虚影！
    for (const side of [1, 2]) {
      const mass = st.newtonMass[side];
      if (mass < 0) continue;
      const maxM = st.newtonMaxMass[side] || 30;
      const ratio = clamp01(mass / maxM);
      const isFull = mass >= maxM;
      const isDeity = !!(st.newtonDeity && st.newtonDeity[side]);
      const dir = side === 1 ? 1 : -1;
      const ax = FIGHTER_POS[side].x + dir * 162;
      const ay = 434 + Math.sin(this._time * (isFull ? 3.0 : 2.2) + side) * (isFull ? 6 : 8);

      if (isDeity) {
        const dApIm = this._getImg('newton_deity_apple');
        const dHaloIm = this._getImg('newton_deity_halo');
        const dGodIm = this._getImg('newton_deity_godform');
        const scale = isFull ? 1.28 : (0.68 + ratio * 0.44);
        const aw = 104 * scale;
        const ah = dApIm ? (aw * (dApIm.height / (dApIm.width || 1))) : aw;
        const pulse = 1 + Math.sin(this._time * 4.4) * 0.05;

        // 垂直天律金线（串联苍穹与创世红晶圣果，满质时向下延伸连接倒悬星穹神明！）
        ctx.save();
        const lineTop = 342;
        const lineBot = isFull ? 590 : (ay + ah * 0.45);
        const lg = ctx.createLinearGradient(ax, lineTop, ax, lineBot);
        lg.addColorStop(0, 'rgba(254, 240, 138, 0)');
        lg.addColorStop(0.28, 'rgba(253, 224, 71, 0.85)');
        lg.addColorStop(0.62, 'rgba(255, 251, 235, 0.96)');
        lg.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = isFull ? 3.0 : 2.0;
        ctx.beginPath(); ctx.moveTo(ax, lineTop); ctx.lineTo(ax, lineBot); ctx.stroke();
        ctx.restore();

        if (isFull) {
          const foe = side === 1 ? 2 : 1;
          const fp = FIGHTER_POS[foe];
          // 敌方脚下展开青金鎏金神律锁定星盘阵（与原皮暗紫压迫区彻底区分）
          ctx.save();
          const lockGrad = ctx.createRadialGradient(fp.x, fp.y + 112, 14, fp.x, fp.y + 112, 152);
          lockGrad.addColorStop(0, 'rgba(250, 204, 21, 0.36)');
          lockGrad.addColorStop(0.45, 'rgba(30, 58, 138, 0.42)');
          lockGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = lockGrad;
          ctx.beginPath(); ctx.ellipse(fp.x, fp.y + 112, 152, 44, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(254, 240, 138, ${(0.58 + Math.sin(this._time * 4.8) * 0.18).toFixed(3)})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.ellipse(fp.x, fp.y + 112, 122 * pulse, 30 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
          ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.ellipse(fp.x, fp.y + 112, 92 * pulse, 22 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          // 苹果正下方隐隐呼吸的倒悬星穹神明虚影（直接呼应立绘构图！）
          const godBob = Math.sin(this._time * 2.6 + side) * 4;
          if (dGodIm) {
            const gw = 128;
            const gh = gw * (dGodIm.height / (dGodIm.width || 1));
            this._drawImg(ctx, dGodIm, ax, ay + ah * 0.72 + 26 + godBob, gw, gh, {
              flipY: true, alpha: 0.62 + Math.sin(this._time * 3.2) * 0.14, blend: 'screen',
            });
          } else {
            ctx.save();
            const gg = ctx.createRadialGradient(ax, ay + 92 + godBob, 4, ax, ay + 92 + godBob, 56);
            gg.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
            gg.addColorStop(0.45, 'rgba(59, 130, 246, 0.42)');
            gg.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx.fillStyle = gg;
            ctx.beginPath(); ctx.arc(ax, ay + 92 + godBob, 56, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }

          // 日轮星盘神环双层反旋护持红晶圣果
          const hSz = aw * 1.96 * pulse;
          if (dHaloIm) {
            this._drawImg(ctx, dHaloIm, ax, ay, hSz, hSz, { rot: this._time * 0.72 * dir, alpha: 0.94 });
            this._drawImg(ctx, dHaloIm, ax, ay, hSz * 0.76, hSz * 0.76, { rot: -this._time * 1.25 * dir, alpha: 0.44, blend: 'screen' });
          } else {
            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(this._time * 0.72 * dir);
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.arc(0, 0, hSz * 0.36, 0, Math.PI * 2); ctx.stroke();
            for (let k = 0; k < 12; k++) {
              ctx.rotate(Math.PI / 6);
              ctx.fillStyle = k % 2 ? '#fde047' : '#fffbeb';
              ctx.beginPath();
              ctx.moveTo(0, -hSz * 0.48);
              ctx.lineTo(4, -hSz * 0.30);
              ctx.lineTo(-4, -hSz * 0.30);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }

          // 14 颗白金-星蓝圣尘螺旋汇聚
          ctx.save();
          for (let i = 0; i < 14; i++) {
            const u = ((this._time * 0.78 + i * 0.143) % 1);
            const ang = i * 1.7 + this._time * 2.0 + u * 2.6 * dir;
            const dist = (1 - easeInQuad(u)) * 124 + 18;
            const px = ax + Math.cos(ang) * dist;
            const py = ay + Math.sin(ang) * dist * 0.86;
            const pa = Math.sin(u * Math.PI) * 0.92;
            ctx.fillStyle = i % 3 === 0 ? `rgba(255, 251, 235, ${pa.toFixed(3)})` : (i % 3 === 1 ? `rgba(253, 224, 71, ${pa.toFixed(3)})` : `rgba(147, 197, 253, ${pa.toFixed(3)})`);
            ctx.beginPath(); ctx.arc(px, py, i % 3 === 0 ? 3.2 : 2.1, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }

        if (dApIm) {
          this._drawImg(ctx, dApIm, ax, ay, aw, ah, { rot: Math.sin(this._time * 2.0) * 0.06, alpha: 0.99 });
        } else {
          // 预制作红宝石晶切苹果占位渲染
          ctx.save();
          ctx.translate(ax, ay);
          const r = aw * 0.36;
          const ag = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 3, 0, 0, r * 1.15);
          ag.addColorStop(0, '#fffbeb');
          ag.addColorStop(0.32, '#fbbf24');
          ag.addColorStop(0.68, '#dc2626');
          ag.addColorStop(1, '#7f1d1d');
          ctx.fillStyle = ag;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.restore();
        }

        if (isFull) {
          ctx.save();
          ctx.font = 'italic 700 13px "Georgia", "Times New Roman", serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const fLines = [
            { txt: 'F = GMm/r² → ∞', x: ax, y: ay - ah * 0.62 - 12, col: '#fef08a' },
            { txt: 'DEUS ET EGO', x: ax + dir * 20, y: ay + ah * 0.50 + 36, col: '#e0f2fe' },
          ];
          for (const fl of fLines) {
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(11, 20, 48, 0.90)';
            ctx.strokeText(fl.txt, fl.x, fl.y);
            ctx.fillStyle = fl.col;
            ctx.fillText(fl.txt, fl.x, fl.y);
          }
          ctx.restore();
        }

        this._drawCrestBadge(
          ctx, ax, ay + ah * 0.50 + 13,
          isFull ? `神律满质 +${mass}` : `天律 +${mass}`,
          isFull ? '#fffbeb' : '#fef08a',
          isFull ? 'rgba(30, 41, 92, 0.96)' : 'rgba(15, 28, 66, 0.90)',
          isFull ? '#fde047' : '#eab308',
        );
        continue;
      }

      const apIm = (isFull && this._getImg('newton_cosmic_apple')) || this._getImg('newton_apple');
      if (!apIm) continue;
      const auraIm = isFull ? this._getImg('newton_singularity_aura') : null;
      const scale = isFull ? 1.32 : (0.64 + ratio * 0.48);
      const aw = 104 * scale;
      const ah = aw * (apIm.height / (apIm.width || 1));

      // 满质量 (+30) 专属压迫异象：
      if (isFull) {
        const foe = side === 1 ? 2 : 1;
        const fp = FIGHTER_POS[foe];
        const pulse = 1 + Math.sin(this._time * 4.8) * 0.055;

        // 3A. 敌方脚下提前浮现深紫引力压迫暗影 + 旋转重力锁定坐标圈，给对手强烈心理威慑！
        ctx.save();
        const lockGrad = ctx.createRadialGradient(fp.x, fp.y + 112, 14, fp.x, fp.y + 112, 148);
        lockGrad.addColorStop(0, 'rgba(88, 28, 135, 0.56)');
        lockGrad.addColorStop(0.55, 'rgba(30, 27, 75, 0.34)');
        lockGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = lockGrad;
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y + 112, 148, 42, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(250, 204, 21, ${(0.42 + Math.sin(this._time * 5.2) * 0.16).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y + 112, 118 * pulse, 28 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // 3B. 满质奇点苹果背后叠加高频炫目旋转的「黄金浑天仪 + 紫金黑洞奇点光环」贴图！
        if (auraIm) {
          const aSz = aw * 1.92 * pulse;
          this._drawImg(ctx, auraIm, ax, ay + 4, aSz, aSz, {
            rot: this._time * 0.85 * dir,
            alpha: 0.94,
          });
          // 二层柔和反旋棱镜星晕增强立体感
          this._drawImg(ctx, auraIm, ax, ay + 4, aSz * 0.78, aSz * 0.78, {
            rot: -this._time * 1.45 * dir,
            alpha: 0.44,
            blend: 'screen',
          });
        }

        // 3C. 星尘引力吸积粒子：14 颗金蓝光点呈螺旋持续向苹果核心倒吸！
        ctx.save();
        for (let i = 0; i < 14; i++) {
          const u = ((this._time * 0.82 + i * 0.143) % 1);
          const ang = i * 1.7 + this._time * 2.1 + u * 2.8 * dir;
          const dist = (1 - easeInQuad(u)) * 128 + 18;
          const px = ax + Math.cos(ang) * dist;
          const py = ay + Math.sin(ang) * dist * 0.86;
          const pa = Math.sin(u * Math.PI) * 0.92;
          ctx.fillStyle = i % 3 === 0 ? `rgba(253, 224, 71, ${pa.toFixed(3)})` : `rgba(125, 211, 252, ${pa.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, i % 3 === 0 ? 3.2 : 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      this._drawImg(ctx, apIm, ax, ay, aw, ah, {
        rot: Math.sin(this._time * (isFull ? 2.4 : 1.5)) * (isFull ? 0.08 : 0.12),
        alpha: 0.98,
      });

      // 满质量时在苹果四周浮现实时跳动的精致牛顿奇点微缩公式轨
      if (isFull) {
        ctx.save();
        ctx.font = 'italic 700 13px "Georgia", "Times New Roman", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fWave = Math.sin(this._time * 3.4);
        const fVal = (9.81 + Math.abs(fWave) * 0.18).toFixed(2);
        const fLines = [
          { txt: 'F = GMm/r² → ∞', x: ax, y: ay - ah * 0.62 - 12, col: '#fef08a' },
          { txt: `g = ${fVal}×10⁵`, x: ax + dir * 24, y: ay + ah * 0.50 + 36, col: '#7dd3fc' },
        ];
        for (const fl of fLines) {
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(10, 6, 28, 0.88)';
          ctx.strokeText(fl.txt, fl.x, fl.y);
          ctx.fillStyle = fl.col;
          ctx.fillText(fl.txt, fl.x, fl.y);
        }
        ctx.restore();
      }

      // 极克制微缩星轨质量铭标（无圆角大药丸）
      this._drawCrestBadge(
        ctx, ax, ay + ah * 0.50 + 13,
        isFull ? `奇点满质 +${mass}` : `M +${mass}`,
        isFull ? '#fef08a' : '#bae6fd',
        isFull ? 'rgba(76, 29, 149, 0.94)' : 'rgba(12, 34, 62, 0.88)',
        isFull ? '#facc15' : '#38bdf8',
      );
    }

    // 4. 克娄巴特拉七世：凶戾张口毒蛇悬伺死盯宿主咽喉 + 古埃及诅咒锁命法阵（100% 告别宠物感与重叠！）
    for (const owner of [1, 2]) {
      const info = st.cleopatra[owner];
      const an = this._snakeAnims[owner];
      if (!info && !an.bite) continue;
      const snIm = this._getImg('cleopatra_coil_snake');
      const ringIm = this._getImg('cleopatra_curse_ring');
      const btIm = this._getImg('cleopatra_bite');

      // 毒蛇撕咬爆发演出
      if (an.bite && btIm) {
        const p = clamp01(an.bite.t);
        const target = FIGHTER_POS[an.bite.host];
        const bdir = an.bite.host === 2 ? 1 : -1;
        const bx = target.x - bdir * (115 - easeOutCubic(Math.min(1, p * 1.45)) * 135);
        const by = target.y - 16;
        const bw = 390 * (0.86 + Math.sin(p * Math.PI) * 0.28);
        const bh = bw * (btIm.height / (btIm.width || 1));
        this._drawImg(ctx, btIm, bx, by, bw, bh, {
          flipX: bdir < 0,
          alpha: Math.sin(p * Math.PI) * 0.98,
        });
      }

      if (info && snIm) {
        const urgent = info.timer <= 1;
        const hostPos = FIGHTER_POS[info.host];

        // A) 宿主身上的古埃及诅咒锁命法阵（非转移期间套牢在宿主周身）
        if (!an.transfer && ringIm) {
          const rotSpeed = urgent ? 1.85 : (info.timer === 2 ? 0.95 : 0.48);
          const ringSz = urgent ? (248 + Math.sin(this._time * 8.5) * 10) : 226;
          this._drawImg(ctx, ringIm, hostPos.x, hostPos.y + 22, ringSz, ringSz, {
            rot: this._time * rotSpeed * (info.host === 1 ? -1 : 1),
            alpha: urgent ? 0.84 : 0.62,
          });
          if (urgent) {
            ctx.save();
            ctx.strokeStyle = `rgba(239, 68, 68, ${(0.55 + Math.sin(this._time * 10) * 0.25).toFixed(3)})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(hostPos.x, hostPos.y + 22, ringSz * 0.46, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        // B) 凶戾圣蛇本体（转移时用猛扑巨蛇拉出多重残影跨屏飞扑；常驻时张口獠牙死盯宿主咽喉！）
        if (an.transfer) {
          const u = easeInOutQuad(clamp01(an.transfer.t));
          const tr = an.transfer;
          const flyIm = btIm || snIm;
          const flipX = tr.tx < tr.sx;
          // 3 层优雅毒焰残影（绝不是廉价实心圆点！）
          for (let k = 3; k >= 0; k--) {
            const uu = Math.max(0, u - k * 0.055);
            const sx = tr.sx + (tr.tx - tr.sx) * uu;
            const sy = tr.sy + (tr.ty - tr.sy) * uu - Math.sin(uu * Math.PI) * 175 + Math.sin(uu * Math.PI * 2) * 26;
            const rot = (flipX ? -1 : 1) * Math.cos(uu * Math.PI) * -0.28;
            const sc = (1.0 + Math.sin(uu * Math.PI) * 0.34) * (1 - k * 0.08);
            const sw = (btIm ? 235 : 152) * sc;
            const sh = sw * (flyIm.height / (flyIm.width || 1));
            this._drawImg(ctx, flyIm, sx, sy, sw, sh, {
              flipX,
              rot,
              alpha: k === 0 ? 0.98 : (0.38 - k * 0.09),
            });
          }
        } else {
          const anc = this._snakeAnchor(info.host, owner, info.timer);
          const jitterX = urgent ? Math.sin(this._time * 24) * 3.5 : 0;
          const bobY = Math.sin(this._time * (urgent ? 6.5 : 3.2) + owner) * (urgent ? 5 : 8);
          // 关键方向修正：原图蛇头朝右！
          // 当锁定右侧 P2 时，蛇在 P2 左侧，不翻转 -> 蛇头朝右死死盯住 P2 咽喉！
          // 当锁定左侧 P1 时，蛇在 P1 右侧，水平翻转 -> 蛇头朝左死死盯住 P1 咽喉！
          const flipX = info.host === 1;
          const scaleByTimer = info.timer <= 1 ? 1.18 : (info.timer === 2 ? 1.02 : 0.88);
          const sw = 148 * scaleByTimer;
          const sh = sw * (snIm.height / (snIm.width || 1));
          this._drawImg(ctx, snIm, anc.x + jitterX, anc.y + bobY, sw, sh, {
            flipX,
            rot: (flipX ? 1 : -1) * (urgent ? 0.09 : 0.03),
            alpha: 0.98,
          });

          // 诅咒倒计时菱形神纹徽记（绝非丑绿色大药丸）
          this._drawCrestBadge(
            ctx, anc.x, anc.y + sh * 0.48 + 10,
            urgent ? '毒噬 1' : `毒咒 ${info.timer}`,
            urgent ? '#fecaca' : '#a7f3d0',
            urgent ? 'rgba(127, 29, 29, 0.94)' : 'rgba(6, 46, 38, 0.92)',
            urgent ? '#f87171' : '#34d399',
          );
        }
      }
    }

    // 5. 圣女贞德「生死决胜题」：濒死贞德身侧护持燃火百合圣旗！
    if (this._joanDuelAlpha > 0.02) {
      const banIm = this._getImg('joan_banner');
      if (banIm) {
        for (const side of [1, 2]) {
          if (!st.joanDuel[side]) continue;
          const dir = side === 1 ? 1 : -1;
          const fPos = FIGHTER_POS[side];
          const bh = 250;
          const bw = bh * (banIm.width / (banIm.height || 1));
          const sway = Math.sin(this._time * 3.4) * 0.04;
          this._drawImg(ctx, banIm, fPos.x + dir * 124, 494, bw, bh, {
            flipX: dir < 0,
            rot: 0.08 * dir + sway,
            alpha: this._joanDuelAlpha * 0.94,
          });
        }
      }
    }

    // 6. 汉尼拔储备战象清晰列阵于身前内侧开阔地面 + 奔腾象潮冲锋！
    for (const side of [1, 2]) {
      const hInfo = st.hannibal[side];
      if (!hInfo) continue;
      const eIm = this._getImg('hannibal_elephant');
      if (eIm && hInfo.reserve > 0) {
        const dir = side === 1 ? 1 : -1;
        for (let k = 0; k < hInfo.reserve; k++) {
          const ex = FIGHTER_POS[side].x + dir * (162 + k * 74);
          const ey = 562 + k * 10 + Math.sin(this._time * 2.5 + k) * 2.5;
          const ew = 108;
          const eh = ew * (eIm.height / (eIm.width || 1));
          this._drawImg(ctx, eIm, ex, ey, ew, eh, { flipX: dir < 0, alpha: 0.94 });
        }
      }
    }
    for (const wv of this._eleWaves) {
      if (wv.t < 0 || wv.t > 1) continue;
      const eIm = this._getImg('hannibal_elephant');
      const stompIm = this._getImg('hannibal_blizzard_stomp');
      const dir = wv.side === 1 ? 1 : -1;
      const sx = FIGHTER_POS[wv.side].x + dir * 60;
      const ex = FIGHTER_POS[wv.foe].x + dir * 160;
      const u = easeOutCubic(clamp01(wv.t / 0.78));
      const x = sx + (ex - sx) * u;
      const bounce = Math.abs(Math.sin(wv.t * Math.PI * 5)) * 12;
      const alpha = wv.t < 0.12 ? wv.t / 0.12 : (wv.t > 0.80 ? (1 - wv.t) / 0.20 : 1);
      if (eIm) {
        const ew = 265;
        const eh = ew * (eIm.height / (eIm.width || 1));
        this._drawImg(ctx, eIm, x, wv.laneY - bounce, ew, eh, { flipX: dir < 0, alpha: alpha * 0.96 });
      }
      if (stompIm && wv.t >= 0.42 && wv.t <= 0.92) {
        const bt = clamp01((wv.t - 0.42) / 0.50);
        const dst = FIGHTER_POS[wv.foe];
        const sw = 240 + easeOutCubic(bt) * 160;
        const sh = sw * (stompIm.height / (stompIm.width || 1));
        this._drawImg(ctx, stompIm, dst.x, dst.y + 62, sw, sh, { alpha: (1 - bt) * 0.90 });
      }
    }

    // 7. 萧绰海东青：在 #qbox 下方开阔天域 (y=376) 3D 椭圆盘旋巡弋 + 俯冲撕裂，全程 100% 清晰可见！
    for (const owner of [1, 2]) {
      if (st.xiaochuo[owner] < 0) continue;
      const falIm = this._getImg('xiaochuo_falcon');
      if (!falIm) continue;
      const f = this._falcon[owner];
      const prey = st.xiaochuo[owner] || 0;
      const depth = (Math.sin(f.angle) + 1) * 0.5;
      const scale = f.dive ? 1.18 : (0.68 + depth * 0.38);
      const fw = 148 * scale;
      const fh = fw * (falIm.height / (falIm.width || 1));
      const facingRight = f.vx >= 0;
      const bank = f.dive
        ? (facingRight ? 0.32 : -0.32)
        : (facingRight ? 0.08 : -0.08) * (depth - 0.5);
      if (prey > 0 || f.dive) {
        this._drawImg(ctx, falIm, f.x - (facingRight ? 26 : -26), f.y - (f.dive ? 18 : 2), fw * 0.94, fh * 0.94, {
          flipX: !facingRight,
          rot: bank,
          alpha: f.dive ? 0.40 : 0.24,
        });
      }
      this._drawImg(ctx, falIm, f.x, f.y, fw, fh, {
        flipX: !facingRight,
        rot: bank,
        alpha: f.dive ? 1.0 : (0.80 + depth * 0.20),
      });
    }
  }

  _drawImg(ctx, im, x, y, w, h, opts = {}) {
    ctx.save();
    if (opts.blend) ctx.globalCompositeOperation = opts.blend;
    ctx.globalAlpha = opts.alpha != null ? opts.alpha : 1;
    ctx.translate(x, y);
    if (opts.rot) ctx.rotate(opts.rot);
    ctx.scale(opts.flipX ? -1 : 1, opts.flipY ? -1 : 1);
    ctx.drawImage(im, -w * 0.5, -h * 0.5, w, h);
    ctx.restore();
  }

  /** 精致古纹双框斜切铭标（取代廉价微软雅黑圆角胶囊） */
  _drawCrestBadge(ctx, x, y, text, textCol, bgCol, borderCol) {
    ctx.save();
    ctx.font = '700 12px "Noto Serif SC", "Microsoft YaHei", serif';
    const tw = ctx.measureText(text).width;
    const pw = Math.max(54, tw + 22);
    const ph = 21;
    const hx = pw * 0.5;
    const hy = ph * 0.5;
    const cut = 6;
    ctx.beginPath();
    ctx.moveTo(x - hx + cut, y - hy);
    ctx.lineTo(x + hx - cut, y - hy);
    ctx.lineTo(x + hx, y);
    ctx.lineTo(x + hx - cut, y + hy);
    ctx.lineTo(x - hx + cut, y + hy);
    ctx.lineTo(x - hx, y);
    ctx.closePath();
    ctx.fillStyle = bgCol;
    ctx.fill();
    ctx.strokeStyle = borderCol || textCol;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = textCol;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }
}
