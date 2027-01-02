import { chapter } from '../vfx/legend-chapter.js';
import { goldScore } from '../vfx/legend-scenes.js';
/**
 * 战斗舞台 UI 控制器
 * 消费 BattleEngine 产出的纯事件流，并通过 MatchScheduler 严格编排所有延时动画，
 * 保证切局、回首页、暂停、续玩零串台、零幽灵回调。
 */

import {
  ENDLESS_RULES,
  RATES,
  SHIELD_CAP,
  clamp,
  escHtml,
} from '../core/constants.js';
import { BattleEngine } from '../core/battle-engine.js';
import { MatchScheduler } from '../core/scheduler.js';
import { RoundTimer } from '../core/timer.js';
import { heatKeyOf } from '../core/heat.js';
import {
  applySnapshotToEngine,
  clearEndlessSave,
  createEndlessSnapshot,
  restoreEndlessItems,
} from '../core/endless-save.js';
import { ACTIVE_HERO_MAP, HERO_MAP, HEROES, PREVIEW_HERO_MAP, getHeroSkins, resolveHeroSkin } from '../data/characters.js';
import { FOES } from '../data/foes.js';
import { ALL_SCENES, BOSS_SCENES, HOME_SCENE, SCENES } from '../data/scenes.js';
import { atkVfxImg, charBodyImg, ultVfxImg } from '../data/id-migration.js';
import { getGoldSkinKey, preloadGoldSkinSprites } from '../vfx/gold-skin-vfx.js';
import { RANDOM_HERO_ID, charImgHtml, portraitImgHtml } from './home-ui.js';
import { IS_PURE_TOUCH, haptic, padLabel } from './viewport.js';
import { appConfirm, toast, toggleOverlay } from './modals.js';

const DMG_OFFSETS = [
  [0, -18], [-54, -52], [54, -52], [-34, -88], [34, -88], [0, -118],
];

export function createBattleUI(ctx) {
  const scheduler = new MatchScheduler();
  let engine = null;
  let ultBusy = false;
  let legendUlt = false;
  let legendContact = false;
  let dmgLock = false;
  let panelHold = false;
  let curScene = HOME_SCENE;
  let lastBattleScene = null;
  let preBossScene = null;
  let matchSkins = { 1: null, 2: null };
  let readFreezeLeft = 0;
  let readFreezeEndTs = 0;
  let readFreezeHandle = null;
  const dmgLane = { 1: { i: 0, t: 0 }, 2: { i: 0, t: 0 } };

  const $ = (s) => document.querySelector(s);
  const el = {
    fill1: $('#fill1'), fill2: $('#fill2'), ghost1: $('#ghost1'), ghost2: $('#ghost2'),
    anni1: $('#anni1'), anni2: $('#anni2'), anniB: $('#anniB'),
    shield1: $('#shield1'), shield2: $('#shield2'), shieldB: $('#shieldB'),
    hp1num: $('#hp1num'), hp2num: $('#hp2num'),
    c1num: $('#c1num'), c2num: $('#c2num'), m1: $('#m1'), m2: $('#m2'),
    dots1: $('#dots1'), dots2: $('#dots2'),
    roundLabel: $('#roundLabel'), clock: $('#clock'), tbar: $('#tbar'), tbarFill: $('#tbarFill'),
    qbox: $('#qbox'), qFreezePill: $('#qFreezePill'),
    qtag: $('#qtag'), qtext: $('#qtext'), opts: $('#opts'),
    pad1: $('#pad1'), pad2: $('#pad2'),
    cpHint: $('#cpHint'), cpExp: $('#cpExp'), nextBtn: $('#nextBtn'),
    fx: $('#fx'), world: $('#world'), stage: $('#stage'), arena: $('#arena'),
    f1: $('#f1'), f2: $('#f2'), xishiField: $('#xishiField'), huatuoField: $('#huatuoField'),
    poise1: $('#poise1'), poise2: $('#poise2'),
    joanDuelFrame: $('#joanDuelFrame'), joanStandText: $('#joanStandText'),
    joanIntroBanner: $('#joanIntroBanner'), joanIntroKicker: $('#joanIntroKicker'),
    ult: $('#ult'), ultName: $('#ultName'), ultTag: $('#ultTag'), ultBtn: $('#ultBtn'),
    buff1: $('#buff1'), buff2: $('#buff2'), buffF: $('#buffF'),
    ready: $('#ready'), readyTxt: $('#readyTxt'), readySub: $('#readySub'),
    domainBanner: $('#domainBanner'), domainSub: $('#domainSub'),
    ko: $('#ko'), start: $('#start'), result: $('#result'),
  };

  const timer = new RoundTimer({
    onTick(rem, dur) {
      el.clock.textContent = String(Math.ceil(Math.max(0, rem)));
      el.tbarFill.style.width = `${clamp(rem / Math.max(1, dur) * 100, 0, 100)}%`;
      const warn = rem <= Math.min(6, dur * 0.3);
      el.clock.classList.toggle('warn', warn);
      el.tbar.classList.toggle('warn', warn);
    },
    onTimeout() {
      onTimeout();
    },
  });

  /* ---------------- 场景管理 ---------------- */

  function pickScene() {
    const prev = (curScene && !curScene.home && !curScene.boss) ? curScene : lastBattleScene;
    let s = SCENES[Math.floor(Math.random() * SCENES.length)];
    let guard = 0;
    while (SCENES.length > 1 && prev && s.id === prev.id && guard++ < 12) {
      s = SCENES[Math.floor(Math.random() * SCENES.length)];
    }
    return s;
  }

  function setScene(scene, instant = false) {
    const sc = scene || pickScene();
    curScene = sc;
    if (!sc.home && !sc.boss) lastBattleScene = sc;
    const layer = $('#bgLayer');
    const fade = $('#bgFade');
    const existing = layer.querySelector('img.bossbg');
    if (existing && existing.getAttribute('src') === sc.img) {
      fade.classList.remove('on');
      return sc;
    }
    const html = `<img class="bossbg" src="${sc.img}" alt="">`;
    if (instant) {
      layer.innerHTML = html;
      fade.classList.remove('on');
    } else {
      fade.classList.add('on');
      scheduler.schedule(() => {
        layer.innerHTML = html;
        fade.classList.remove('on');
      }, 70, 'bg-fade');
    }
    return sc;
  }

  function applyBattleScene(foe) {
    if (foe && foe.kind === 'boss' && BOSS_SCENES[foe.id]) {
      if (curScene && !curScene.boss && !curScene.home) preBossScene = curScene;
      setScene(BOSS_SCENES[foe.id]);
    } else if (curScene && (curScene.boss || curScene.home)) {
      setScene(ctx.cfg.stageRandom ? null : (preBossScene || lastBattleScene || SCENES[0]));
    } else if (ctx.cfg.stageRandom) {
      setScene(null);
    }
  }

  /* ---------------- 视觉特效 ---------------- */

  let previewOverride = null;
  let previewTimers = [];

  function schedulePreview(fn, delay) {
    const id = setTimeout(() => {
      previewTimers = previewTimers.filter((t) => t !== id);
      fn();
    }, delay);
    previewTimers.push(id);
    return id;
  }

  function clearPreviewTimers() {
    for (const id of previewTimers) clearTimeout(id);
    previewTimers = [];
  }

  function stopAttackPreview() {
    clearPreviewTimers();
    if (previewOverride) {
      previewOverride = null;
      if (el.fx) {
        el.fx.classList.remove('preview-mode');
        el.fx.innerHTML = '';
      }
      el.world?.classList.remove('shake-soft', 'shake-hard');
      if (!engine || engine.state.phase === 'boot') {
        scheduler.reset();
      }
    }
    ctx.goldFx?.clear();
    ctx.goldFx?.setPreviewMode(false);
  }

  function fighterCenter(p) {
    if (previewOverride && previewOverride.pos && previewOverride.pos[p]) {
      return previewOverride.pos[p];
    }
    const f = p === 1 ? el.f1 : el.f2;
    return {
      x: f.offsetLeft + f.offsetWidth * 0.50,
      y: f.offsetTop + f.offsetHeight * 0.42,
    };
  }

  function shake(kind) {
    el.world.classList.remove('shake-soft', 'shake-hard');
    void el.world.offsetWidth;
    el.world.classList.add(kind === 'hard' ? 'shake-hard' : 'shake-soft');
    scheduler.schedule(() => el.world.classList.remove('shake-soft', 'shake-hard'), 620, 'shake');
  }

  function spawnDmg(p, text, kind) {
    const pos = fighterCenter(p);
    const now = Date.now();
    const st = dmgLane[p];
    if (now - st.t > 520) st.i = 0;
    const off = DMG_OFFSETS[st.i % DMG_OFFSETS.length];
    st.i++;
    st.t = now;
    const healShift = (kind === 'heal' || kind === 'heal-full') ? (p === 1 ? -26 : 26) : 0;
    const d = document.createElement('div');
    d.className = `dmg ${kind || ''}`;
    d.textContent = text;
    d.style.left = `${pos.x + off[0] + healShift}px`;
    d.style.top = `${pos.y + off[1]}px`;
    el.fx.appendChild(d);
    setTimeout(() => d.remove(), 1350);
  }

  function activeSkinId(side, heroId) {
    if (previewOverride && side === previewOverride.side) {
      return previewOverride.skinId || 'default';
    }
    const hid = heroId || (engine && engine.state.chars && engine.state.chars[side] && engine.state.chars[side].id) || '';
    if (matchSkins[side]) return matchSkins[side];
    return (ctx.getSkin && hid) ? ctx.getSkin(side, hid) : 'default';
  }

  function activeGoldKey(side, heroId) {
    if (previewOverride && side === previewOverride.side) {
      const gk = getGoldSkinKey(heroId || previewOverride.charId, previewOverride.skinId || 'default');
      if (gk) preloadGoldSkinSprites(gk);
      return gk;
    }
    const hid = heroId || (engine && engine.state.chars && engine.state.chars[side] && engine.state.chars[side].id) || '';
    const gk = getGoldSkinKey(hid, activeSkinId(side, hid));
    if (gk) preloadGoldSkinSprites(gk);
    return gk;
  }

  function syncBackdrop() {
    if (!engine) {
      ctx.backdrop?.reset();
      return;
    }
    ctx.backdrop?.syncFromEngine(engine, {
      1: activeSkinId(1),
      2: activeSkinId(2),
    });
  }

  function spawnBurst(p, heavy = false, attackerSide = 0) {
    const srcSide = attackerSide || (p === 1 ? 2 : 1);
    const gk = (previewOverride || (engine && engine.state.mode === 'vs') || srcSide === 1) ? activeGoldKey(srcSide) : '';
    if (gk && ctx.goldFx) {
      if (chapter[gk]) return;
      ctx.goldFx.playBurst(gk, p, heavy, previewOverride ? { isPreview: true } : {});
    }
    const pos = fighterCenter(p);
    const b = document.createElement('div');
    b.className = `burst${heavy ? ' heavy' : ''}`;
    b.style.left = `${pos.x}px`;
    b.style.top = `${pos.y}px`;
    b.innerHTML = `<svg viewBox="-100 -100 200 200" style="width:100%;height:100%">
      <g stroke="${heavy ? '#ff9f43' : '#f6d27a'}" stroke-width="${heavy ? 6 : 5}" stroke-linecap="round" opacity=".78">
        <line x1="0" y1="-14" x2="0" y2="-84"/><line x1="0" y1="14" x2="0" y2="84"/>
        <line x1="-14" y1="0" x2="-84" y2="0"/><line x1="14" y1="0" x2="84" y2="0"/>
        <line x1="-11" y1="-11" x2="-60" y2="-60"/><line x1="11" y1="11" x2="60" y2="60"/>
        <line x1="-11" y1="11" x2="-60" y2="60"/><line x1="11" y1="-11" x2="60" y2="-60"/>
      </g>
      <circle r="22" fill="#fff2c2" opacity=".72"/>
      <circle r="48" fill="none" stroke="${heavy ? '#fb7185' : '#e5b44c'}" stroke-width="5" opacity=".60"/>
    </svg>`;
    el.fx.appendChild(b);

    // 剑气/枪芒斜斩弧光
    const slash = document.createElement('div');
    slash.className = `slash-arc${heavy ? ' heavy' : ''}`;
    const ang = (p === 1 ? -28 : 28) + (Math.random() * 26 - 13);
    slash.style.left = `${pos.x}px`;
    slash.style.top = `${pos.y}px`;
    slash.style.setProperty('--ang', `${ang}deg`);
    el.fx.appendChild(slash);

    const r = document.createElement('div');
    r.className = `ring${heavy ? ' heavy' : ''}`;
    r.style.left = `${pos.x}px`;
    r.style.top = `${pos.y}px`;
    el.fx.appendChild(r);

    // 四溅金红火花粒子
    const sparks = [];
    const nSparks = heavy ? 10 : 6;
    for (let i = 0; i < nSparks; i++) {
      const sp = document.createElement('div');
      sp.className = `spark${heavy ? ' heavy' : ''}`;
      const rad = (Math.PI * 2 * i) / nSparks + (Math.random() * 0.45 - 0.22);
      const dist = (heavy ? 95 : 68) + Math.random() * 55;
      sp.style.left = `${pos.x}px`;
      sp.style.top = `${pos.y}px`;
      sp.style.setProperty('--dx', `${Math.round(Math.cos(rad) * dist)}px`);
      sp.style.setProperty('--dy', `${Math.round(Math.sin(rad) * dist)}px`);
      el.fx.appendChild(sp);
      sparks.push(sp);
    }

    setTimeout(() => {
      b.remove();
      slash.remove();
      r.remove();
      sparks.forEach((sp) => sp.remove());
    }, 700);
  }

  function spawnDashTrail(p) {
    const pos = fighterCenter(p);
    const trail = document.createElement('div');
    trail.className = `dash-trail p${p}`;
    trail.style.left = `${pos.x + (p === 1 ? 40 : -40)}px`;
    trail.style.top = `${pos.y + 10}px`;
    el.fx.appendChild(trail);
    setTimeout(() => trail.remove(), 460);
  }

  function spawnShieldHit(p, broken = false) {
    const pos = fighterCenter(p);
    const ring = document.createElement('div');
    ring.className = `shield-impact${broken ? ' broken' : ''}`;
    ring.style.left = `${pos.x}px`;
    ring.style.top = `${pos.y}px`;
    el.fx.appendChild(ring);

    const nShards = broken ? 10 : 5;
    const shards = [];
    for (let i = 0; i < nShards; i++) {
      const sp = document.createElement('div');
      sp.className = `shield-shard${broken ? ' broken' : ''}`;
      const rad = (Math.PI * 2 * i) / nShards + (Math.random() * 0.4 - 0.2);
      const dist = (broken ? 110 : 72) + Math.random() * 48;
      sp.style.left = `${pos.x}px`;
      sp.style.top = `${pos.y}px`;
      sp.style.setProperty('--dx', `${Math.round(Math.cos(rad) * dist)}px`);
      sp.style.setProperty('--dy', `${Math.round(Math.sin(rad) * dist)}px`);
      el.fx.appendChild(sp);
      shards.push(sp);
    }
    setTimeout(() => {
      ring.remove();
      shards.forEach((s) => s.remove());
    }, 680);
  }

  function spawnAnniSlash(p) {
    const pos = fighterCenter(p || 2);
    const slash = document.createElement('div');
    slash.className = 'anni-slash';
    slash.style.left = `${pos.x}px`;
    slash.style.top = `${pos.y}px`;
    el.fx.appendChild(slash);

    const ring = document.createElement('div');
    ring.className = 'anni-exec-ring';
    ring.style.left = `${pos.x}px`;
    ring.style.top = `${pos.y}px`;
    el.fx.appendChild(ring);

    setTimeout(() => {
      slash.remove();
      ring.remove();
    }, 820);
  }

  function comboPop(p, n) {
    const pos = fighterCenter(p);
    const d = document.createElement('div');
    d.className = 'combo-pop';
    d.textContent = `${n} HIT!`;
    d.style.left = `${pos.x + (p === 1 ? -86 : 86)}px`;
    d.style.top = `${pos.y - 80}px`;
    el.fx.appendChild(d);
    setTimeout(() => d.remove(), 1100);
  }

  const HERO_ATK_STYLE = {
    hanxin: { anim: 'leap', dur: 780, impact: 340 },
    libai: { anim: 'blink', dur: 680, impact: 250 },
    pingyang: { anim: 'arrow', dur: 580, impact: 280, fx: 'pingyang', fxAt: 95 },
    wuzetian: { anim: 'cast', dur: 600, impact: 290, fx: 'wuzetian', fxAt: 95 },
    caocao: { anim: 'cast', dur: 600, impact: 290, fx: 'caocao', fxAt: 100 },
    liuxiu: { anim: 'cast', dur: 620, impact: 310, fx: 'liuxiu', fxAt: 85 },
    liqingzhao: { anim: 'cast', dur: 600, impact: 290, fx: 'liqingzhao', fxAt: 100 },
    lvzhi: { anim: 'cast', dur: 600, impact: 295, fx: 'lvzhi', fxAt: 100 },
    dugujialuo: { anim: 'cast', dur: 600, impact: 290, fx: 'dugujialuo', fxAt: 100 },
    zhugeliang: { anim: 'cast', dur: 600, impact: 295, fx: 'zhugeliang', fxAt: 95 },
    zhouyu: { anim: 'cast', dur: 600, impact: 290, fx: 'zhouyu', fxAt: 100 },
    zhangsun: { anim: 'cast', dur: 600, impact: 290, fx: 'zhangsun', fxAt: 100 },
    jifa: { anim: 'charge', dur: 720, impact: 280, fx: 'jifa', fxAt: 220 },
    xiedaoyun: { anim: 'backstab', dur: 760, impact: 310 },
    banzhao: { anim: 'cast', dur: 600, impact: 290, fx: 'banzhao', fxAt: 100 },
    mozi: { anim: 'cast', dur: 580, impact: 270, fx: 'mozi', fxAt: 90 },
    modu: { anim: 'arrow', dur: 580, impact: 270, fx: 'modu', fxAt: 95 },
    mengtian: { anim: 'leap', dur: 760, impact: 320, fx: 'mengtian', fxAt: 250 },
    goujian: { anim: 'vengeance', dur: 740, impact: 290, fx: 'goujian', fxAt: 225 },
    guanyu: { anim: 'dragblade', dur: 760, impact: 310, fx: 'guanyu', fxAt: 255 },
    qinliangyu: { anim: 'flurry', dur: 740, impact: 260, fx: 'qinliangyu', fxAt: 155 },
    huoqubing: { anim: 'raid', dur: 720, impact: 295, fx: 'huoqubing', fxAt: 230 },
    weiqing: { anim: 'shieldbash', dur: 720, impact: 300, fx: 'weiqing', fxAt: 245 },
    dengsui: { anim: 'cast', dur: 600, impact: 280, fx: 'dengsui', fxAt: 95 },
    // 新增 6 位英雄：全部采用谢道韫级专属本体空间位移 / 分身 / 高清特效图演出
    tuobahong: { anim: 'wolfdragon', dur: 800, impact: 280, fx: 'tuobahong', fxAt: 195 },
    guojia: { anim: 'raven', dur: 720, impact: 310, fx: 'guojia', fxAt: 120 },
    dayu: { anim: 'behemoth', dur: 740, impact: 335, fx: 'dayu', fxAt: 280 },
    mifei: { anim: 'mirror', dur: 680, impact: 290, fx: 'mifei', fxAt: 80 },
    shangguan: { anim: 'edict', dur: 760, impact: 300, fx: 'shangguan', fxAt: 150 },
    wangzhaojun: { anim: 'pipa', dur: 620, impact: 290, fx: 'wangzhaojun', fxAt: 110 },
    huamulan: { anim: 'backstab', dur: 740, impact: 295, fx: 'huamulan', fxAt: 175 },
    wangxizhi: { anim: 'cast', dur: 640, impact: 280 },
    wangmang: { anim: 'usurp', dur: 760, impact: 300, fx: 'wangmang', fxAt: 170 },
    moxi: { anim: 'cast', dur: 620, impact: 285, fx: 'moxi', fxAt: 105 },
    sushi: { anim: 'sushi', dur: 740, impact: 295, fx: 'sushi', fxAt: 215 },
    xishi: { anim: 'xishi', dur: 620, impact: 290, fx: 'xishi', fxAt: 95 },
    wanhu: { anim: 'cast', dur: 620, impact: 280, fx: 'wanhu', fxAt: 95 },
    huatuo: { anim: 'cast', dur: 600, impact: 270, fx: 'huatuo', fxAt: 95 },
    diaochan: { anim: 'xishi', dur: 620, impact: 280, fx: 'diaochan', fxAt: 95 },
    yangyuhuan: { anim: 'xishi', dur: 640, impact: 290, fx: 'yangyuhuan', fxAt: 95 },
    zhaoyun: { anim: 'zhaoyun', dur: 820, impact: 210, fx: 'zhaoyun', fxAt: 170 },
    liubei: { anim: 'liubei', dur: 800, impact: 230 },
    sunquan: { anim: 'sunquan', dur: 800, impact: 405, fx: 'sunquan', fxAt: 365 },
    yinlihua: { anim: 'yinlihua', dur: 720, impact: 280, fx: 'yinlihua', fxAt: 120 },
    songyingxing: { anim: 'songyingxing', dur: 660, impact: 260 },
    yuefei: { anim: 'yuefei', dur: 780, impact: 285, fx: 'yuefei', fxAt: 195 },
    shexiang: { anim: 'shexiang', dur: 700, impact: 270, fx: 'shexiang', fxAt: 145 },
    xiaochuo: { anim: 'xiaochuo', dur: 680, impact: 255, fx: 'xiaochuo', fxAt: 130 },
    octavian: { anim: 'octavian', dur: 660, impact: 280, fx: 'octavian', fxAt: 95 },
    hammurabi: { anim: 'hammurabi', dur: 640, impact: 290, fx: 'hammurabi', fxAt: 95 },
    newton: { anim: 'newton', dur: 640, impact: 310, fx: 'newton', fxAt: 85 },
    cleopatra: { anim: 'cleopatra', dur: 640, impact: 285, fx: 'cleopatra', fxAt: 105 },
    ashoka: { anim: 'ashoka', dur: 680, impact: 280, fx: 'ashoka', fxAt: 110 },
    saladin: { anim: 'saladin', dur: 700, impact: 255, fx: 'saladin', fxAt: 155 },
    hannibal: { anim: 'hannibal', dur: 720, impact: 290, fx: 'hannibal', fxAt: 110 },
    joan: { anim: 'joan', dur: 720, impact: 275, fx: 'joan', fxAt: 150 },
    default: { anim: 'charge', dur: 720, impact: 280 },
  };

  function spawnProjectile(fromSide, toSide, kind) {
    const a = fighterCenter(fromSide);
    const b = fighterCenter(toSide);
    const elProj = document.createElement('div');
    elProj.className = `atk-proj proj-${kind} dir-${fromSide}`;

    if (kind === 'meteor') {
      // 刘秀：从对手斜上方高空坠落赤焰陨星
      const sx = b.x + (fromSide === 1 ? -220 : 220);
      const sy = Math.max(40, b.y - 340);
      elProj.style.left = `${sx}px`;
      elProj.style.top = `${sy}px`;
      elProj.style.setProperty('--tx', `${Math.round(b.x - sx)}px`);
      elProj.style.setProperty('--ty', `${Math.round(b.y - sy)}px`);
      elProj.innerHTML = `<svg viewBox="0 0 120 120" style="width:100%;height:100%">
        <defs><radialGradient id="mg" cx="55%" cy="55%" r="50%">
          <stop offset="0%" stop-color="#fff6d6"/><stop offset="45%" stop-color="#fb923c"/><stop offset="100%" stop-color="#dc2626" stop-opacity="0"/>
        </radialGradient></defs>
        <circle cx="62" cy="62" r="42" fill="url(#mg)"/>
        <circle cx="62" cy="62" r="18" fill="#451a03" stroke="#fdba74" stroke-width="3"/>
      </svg>`;
    } else {
      const startX = a.x + (fromSide === 1 ? 80 : -80);
      const startY = a.y - 18;
      elProj.style.left = `${startX}px`;
      elProj.style.top = `${startY}px`;
      elProj.style.setProperty('--tx', `${Math.round(b.x - startX)}px`);
      elProj.style.setProperty('--ty', `${Math.round(b.y - startY)}px`);

      if (kind === 'arrow') {
        // 平阳昭公主：一支银锋绯红流光疾箭
        elProj.innerHTML = `<svg viewBox="0 0 220 44" style="width:100%;height:100%;overflow:visible">
          <defs><linearGradient id="ag" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#e05368" stop-opacity="0"/>
            <stop offset="55%" stop-color="#fb7185" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#fff7d6"/>
          </linearGradient></defs>
          <path d="M0,22 Q85,12 190,22 Q85,32 0,22 Z" fill="url(#ag)"/>
          <line x1="28" y1="22" x2="188" y2="22" stroke="#5c2820" stroke-width="4" stroke-linecap="round"/>
          <polygon points="184,12 218,22 184,32 192,22" fill="#f8fafc" stroke="#fda4af" stroke-width="1.5"/>
          <polygon points="24,22 6,11 20,16 38,22 20,28 6,33" fill="#e05368"/>
        </svg>`;
      } else if (kind === 'phoenix') {
        // 武则天：金红凤焰天雷光弹
        elProj.innerHTML = `<svg viewBox="0 0 180 70" style="width:100%;height:100%;overflow:visible">
          <defs><radialGradient id="pg" cx="72%" cy="50%" r="48%">
            <stop offset="0%" stop-color="#ffffff"/><stop offset="40%" stop-color="#fde047"/><stop offset="78%" stop-color="#f97316"/><stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
          </radialGradient></defs>
          <ellipse cx="105" cy="35" rx="70" ry="26" fill="url(#pg)"/>
          <path d="M18,35 Q70,8 148,35 Q70,62 18,35 Z" fill="#fef08a" opacity="0.65"/>
          <polyline points="20,24 68,38 96,18 144,35 168,26" fill="none" stroke="#fffbeb" stroke-width="3" stroke-linecap="round"/>
        </svg>`;
      } else if (kind === 'ink') {
        // 李清照：青墨流光词锋波 + 飘落梅瓣
        elProj.innerHTML = `<svg viewBox="0 0 180 76" style="width:100%;height:100%;overflow:visible">
          <defs><linearGradient id="ig" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#14b8a6" stop-opacity="0"/><stop offset="55%" stop-color="#5eead4" stop-opacity="0.9"/><stop offset="100%" stop-color="#f0fdfa"/>
          </linearGradient></defs>
          <path d="M8,38 Q75,6 168,38 Q75,70 8,38 Z" fill="url(#ig)"/>
          <path d="M26,38 Q95,20 172,38 Q95,56 26,38 Z" fill="#0f172a" opacity="0.55"/>
          <circle cx="132" cy="18" r="5" fill="#fecdd3"/><circle cx="88" cy="58" r="4" fill="#fde68a"/>
        </svg>`;
      } else if (kind === 'viper') {
        // 吕雉：玄黑赤金蛇影毒牙突袭
        elProj.innerHTML = `<svg viewBox="0 0 190 74" style="width:100%;height:100%;overflow:visible">
          <defs><linearGradient id="vg" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#18181b" stop-opacity="0"/><stop offset="52%" stop-color="#dc2626" stop-opacity="0.9"/><stop offset="100%" stop-color="#fbbf24"/>
          </linearGradient></defs>
          <path d="M10,37 C58,10 112,64 176,37 C112,48 58,24 10,37 Z" fill="url(#vg)" stroke="#fca5a5" stroke-width="2"/>
          <polygon points="154,24 186,37 154,50 166,37" fill="#fef08a" stroke="#dc2626" stroke-width="1.5"/>
        </svg>`;
      } else if (kind === 'scroll') {
        // 独孤伽罗：紫金凤诏流光缎波
        elProj.innerHTML = `<svg viewBox="0 0 190 76" style="width:100%;height:100%;overflow:visible">
          <defs><linearGradient id="dg" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#7e22ce" stop-opacity="0"/><stop offset="50%" stop-color="#c084fc" stop-opacity="0.92"/><stop offset="100%" stop-color="#fef08a"/>
          </linearGradient></defs>
          <path d="M6,38 Q84,8 178,38 Q84,68 6,38 Z" fill="url(#dg)"/>
          <path d="M24,38 C68,20 118,56 172,38" fill="none" stroke="#fde68a" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="164" cy="38" r="10" fill="#fffbeb"/>
        </svg>`;
      } else if (kind === 'dragon') {
        // 诸葛亮：白龙青岚八卦风雷波
        elProj.innerHTML = `<svg viewBox="0 0 190 78" style="width:100%;height:100%;overflow:visible">
          <defs><linearGradient id="zg" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0"/><stop offset="55%" stop-color="#7dd3fc" stop-opacity="0.9"/><stop offset="100%" stop-color="#ffffff"/>
          </linearGradient></defs>
          <path d="M8,39 Q82,4 176,39 Q82,74 8,39 Z" fill="url(#zg)"/>
          <polyline points="22,30 68,46 106,24 152,42 178,36" fill="none" stroke="#e0f2fe" stroke-width="3" stroke-linecap="round"/>
          <circle cx="160" cy="39" r="12" fill="#f0f9ff" stroke="#38bdf8" stroke-width="2.5"/>
        </svg>`;
      } else if (kind === 'fire') {
        // 周瑜：赤壁烈焰剑气火浪
        elProj.innerHTML = `<svg viewBox="0 0 190 80" style="width:100%;height:100%;overflow:visible">
          <defs><linearGradient id="fg" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#9a3412" stop-opacity="0"/><stop offset="48%" stop-color="#f97316" stop-opacity="0.95"/><stop offset="100%" stop-color="#fef08a"/>
          </linearGradient></defs>
          <path d="M8,40 Q74,6 180,40 Q74,74 8,40 Z" fill="url(#fg)"/>
          <path d="M36,40 Q100,20 176,40 Q100,60 36,40 Z" fill="#fff7ed" opacity="0.72"/>
        </svg>`;
      } else if (kind === 'lantern') {
        // 长孙皇后：贞观暖灯金玉光波
        elProj.innerHTML = `<svg viewBox="0 0 176 74" style="width:100%;height:100%;overflow:visible">
          <defs><radialGradient id="lg" cx="72%" cy="50%" r="48%">
            <stop offset="0%" stop-color="#ffffff"/><stop offset="40%" stop-color="#fde68a"/><stop offset="80%" stop-color="#f59e0b" stop-opacity="0.75"/><stop offset="100%" stop-color="#2dd4bf" stop-opacity="0"/>
          </radialGradient></defs>
          <ellipse cx="102" cy="37" rx="68" ry="28" fill="url(#lg)"/>
          <circle cx="130" cy="37" r="12" fill="#fffbeb"/>
        </svg>`;
      } else if (kind === 'astrolabe') {
        // 班昭：浑天仪金色星轨竹简光波
        elProj.innerHTML = `<svg viewBox="0 0 180 80" style="width:100%;height:100%;overflow:visible">
          <defs><linearGradient id="bg" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0"/><stop offset="52%" stop-color="#fde68a" stop-opacity="0.92"/><stop offset="100%" stop-color="#ffffff"/>
          </linearGradient></defs>
          <path d="M10,40 Q80,10 170,40 Q80,70 10,40 Z" fill="url(#bg)"/>
          <circle cx="136" cy="40" r="20" fill="none" stroke="#fbbf24" stroke-width="3"/>
          <ellipse cx="136" cy="40" rx="22" ry="9" fill="none" stroke="#67e8f9" stroke-width="2" transform="rotate(-24 136 40)"/>
          <circle cx="136" cy="40" r="6" fill="#fffbeb"/>
        </svg>`;
      } else if (kind === 'gear') {
        // 墨子：墨家青铜齿轮机关弩箭
        elProj.innerHTML = `<svg viewBox="0 0 190 74" style="width:100%;height:100%;overflow:visible">
          <defs><linearGradient id="gg" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0"/><stop offset="55%" stop-color="#34d399" stop-opacity="0.92"/><stop offset="100%" stop-color="#fef08a"/>
          </linearGradient></defs>
          <path d="M8,37 Q86,12 178,37 Q86,62 8,37 Z" fill="url(#gg)"/>
          <polygon points="154,23 188,37 154,51 164,37" fill="#fef08a" stroke="#10b981" stroke-width="2"/>
          <circle cx="122" cy="37" r="14" fill="none" stroke="#fbbf24" stroke-width="3" stroke-dasharray="6 4"/>
        </svg>`;
      } else if (kind === 'jade') {
        // 邓绥：翡翠流光玉璧飞轮
        elProj.innerHTML = `<svg viewBox="0 0 184 80" style="width:100%;height:100%;overflow:visible">
          <defs><linearGradient id="jg" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0"/><stop offset="52%" stop-color="#34d399" stop-opacity="0.92"/><stop offset="100%" stop-color="#fef08a"/>
          </linearGradient></defs>
          <path d="M10,40 Q82,12 172,40 Q82,68 10,40 Z" fill="url(#jg)"/>
          <circle cx="140" cy="40" r="20" fill="#10b981" stroke="#fef08a" stroke-width="3.5"/>
          <circle cx="140" cy="40" r="7" fill="#064e3b" stroke="#a7f3d0" stroke-width="2"/>
        </svg>`;
      } else {
        // 曹操：黑紫暗金帝王剑气月牙波
        elProj.innerHTML = `<svg viewBox="0 0 150 150" style="width:100%;height:100%;overflow:visible">
          <defs><linearGradient id="sg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f5d38c"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#1e1b4b"/>
          </linearGradient></defs>
          <path d="M55,10 C115,35 128,115 55,140 C90,105 90,45 55,10 Z" fill="url(#sg)" stroke="#fde68a" stroke-width="2.5"/>
          <path d="M35,28 C82,48 92,102 35,122 C65,96 65,54 35,28 Z" fill="#c084fc" opacity="0.55"/>
        </svg>`;
      }
    }

    el.fx.appendChild(elProj);
    setTimeout(() => elProj.remove(), 420);
  }

  function spawnBackstabSlash(foeSide) {
    const pos = fighterCenter(foeSide);
    const sl = document.createElement('div');
    sl.className = `backstab-slash dir-${foeSide}`;
    sl.style.left = `${pos.x}px`;
    sl.style.top = `${pos.y}px`;
    el.fx.appendChild(sl);
    setTimeout(() => sl.remove(), 460);
  }

  function spawnSpriteFx(url, anchor, opts = {}) {
    const node = document.createElement('div');
    node.className = `atk-sprite${opts.flip ? ' flip' : ''}${opts.spin ? ' spin' : ''}`;
    node.style.left = `${anchor.x}px`;
    node.style.top = `${anchor.y}px`;
    node.style.width = `${opts.w || 220}px`;
    node.style.setProperty('--sx', `${opts.sx || 0}px`);
    node.style.setProperty('--sy', `${opts.sy || 0}px`);
    node.style.setProperty('--ex', `${opts.ex || 0}px`);
    node.style.setProperty('--ey', `${opts.ey || 0}px`);
    node.style.setProperty('--ex2', `${opts.ex2 != null ? opts.ex2 : (opts.ex || 0)}px`);
    node.style.setProperty('--ey2', `${opts.ey2 != null ? opts.ey2 : (opts.ey || 0)}px`);
    node.style.setProperty('--rot', `${opts.rot || 0}deg`);
    node.style.setProperty('--rot2', `${opts.rot2 != null ? opts.rot2 : (opts.rot || 0)}deg`);
    node.style.setProperty('--sc0', String(opts.sc0 || 0.65));
    node.style.setProperty('--sc1', String(opts.sc1 || 1.06));
    node.style.setProperty('--sc2', String(opts.sc2 || 1.18));
    node.style.setProperty('--dur', `${opts.dur || 420}ms`);
    if (opts.glow) node.style.setProperty('--glow', opts.glow);
    node.innerHTML = `<img draggable="false" src="${url}" alt="">`;
    el.fx.appendChild(node);
    setTimeout(() => node.remove(), (opts.dur || 420) + 80);
  }

  function spawnSlashBeam(x, y, opts = {}) {
    const node = document.createElement('div');
    node.className = 'slash-beam';
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.style.width = `${opts.w || 300}px`;
    node.style.height = `${opts.h || 22}px`;
    node.style.background = opts.bg || 'linear-gradient(90deg, rgba(125,211,252,0) 0%, #38bdf8 30%, #ffffff 55%, #f59e0b 82%, rgba(245,158,11,0) 100%)';
    node.style.boxShadow = opts.shadow || '0 0 26px #38bdf8, 0 0 46px rgba(250,204,21,0.85)';
    node.style.setProperty('--ang', `${opts.ang != null ? opts.ang : -28}deg`);
    node.style.setProperty('--dur', `${opts.dur || 380}ms`);
    el.fx.appendChild(node);
    setTimeout(() => node.remove(), (opts.dur || 380) + 60);
  }

  function spawnHeroSpecialFx(kind, fromSide, foeSide, extra = {}) {
    const gk = activeGoldKey(fromSide);
    if (gk && ctx.goldFx) {
      const baseId = kind.split('-')[0];
      if (gk.startsWith(`${baseId}_`)) {
        const sub = kind.includes('-') ? kind.slice(kind.indexOf('-') + 1) : '';
        if (ctx.goldFx.playAttack(gk, fromSide, foeSide, sub ? { ...extra, sub } : extra)) {
          return;
        }
      }
    }
    const src = fighterCenter(fromSide);
    const dst = fighterCenter(foeSide);
    const dir = fromSide === 1 ? 1 : -1;

    if (kind === 'tuobahong') {
      // 元宏：随汉化新政 0~3 阶进化的蓝金双段穿身交叉斩
      const stage = (engine && engine.state.reform && engine.state.reform[fromSide]) || 0;
      const firstBg = stage >= 3
        ? 'linear-gradient(90deg, rgba(250,204,21,0) 0%, #f59e0b 28%, #fffbeb 54%, #ef4444 82%, rgba(239,68,68,0) 100%)'
        : 'linear-gradient(90deg, rgba(56,189,248,0) 0%, #38bdf8 30%, #ffffff 54%, #7dd3fc 82%, rgba(56,189,248,0) 100%)';
      spawnSlashBeam(dst.x, dst.y - 12, {
        w: 320 + stage * 28, h: 20 + stage * 3, ang: dir > 0 ? -24 : 24, dur: 380,
        bg: firstBg, shadow: stage >= 3 ? '0 0 30px #f59e0b, 0 0 54px rgba(239,68,68,0.92)' : '0 0 26px #38bdf8, 0 0 44px rgba(125,211,252,0.9)',
      });
      scheduler.schedule(() => {
        if (!engine) return;
        spawnSlashBeam(dst.x, dst.y + 8, {
          w: 340 + stage * 32, h: 24 + stage * 4, ang: dir > 0 ? 28 : -28, dur: 420,
          bg: 'linear-gradient(90deg, rgba(250,204,21,0) 0%, #f59e0b 26%, #fef9c3 52%, #fb923c 80%, rgba(234,88,12,0) 100%)',
          shadow: '0 0 28px #f59e0b, 0 0 54px rgba(250,204,21,0.95)',
        });
        spawnBurst(foeSide, stage >= 2);
        shake(stage >= 2 ? 'hard' : 'soft');
      }, 155, `tbh-x2-${fromSide}`);
      return;
    }

    if (kind === 'guojia') {
      // 郭嘉：高清黑鸦鬼火 PNG 从三向（左上、右上、高空）错峰扑杀敌方
      const url = atkVfxImg('guojia');
      const waves = extra.boom
        ? [
          { sx: -260, sy: -190, ex: 70, ey: 45, rot: 28, flip: false, dly: 0, w: 250 },
          { sx: 260, sy: -190, ex: -70, ey: 45, rot: -28, flip: true, dly: 55, w: 250 },
          { sx: -250, sy: 165, ex: 80, ey: -50, rot: -24, flip: false, dly: 110, w: 240 },
          { sx: 250, sy: 165, ex: -80, ey: -50, rot: 24, flip: true, dly: 165, w: 240 },
        ]
        : [
          { sx: -250 * dir, sy: -165, ex: 65 * dir, ey: 35, rot: 22 * dir, flip: dir < 0, dly: 0, w: 225 },
          { sx: 215 * dir, sy: -155, ex: -55 * dir, ey: 42, rot: -24 * dir, flip: dir > 0, dly: 75, w: 210 },
          { sx: -160 * dir, sy: -240, ex: 30 * dir, ey: 55, rot: 40 * dir, flip: dir < 0, dly: 145, w: 235 },
        ];
      for (const wv of waves) {
        scheduler.schedule(() => {
          if (!engine) return;
          spawnSpriteFx(url, dst, {
            w: wv.w, sx: wv.sx, sy: wv.sy, ex: wv.ex, ey: wv.ey,
            ex2: Math.round(wv.ex * 1.45), ey2: Math.round(wv.ey * 1.35),
            rot: wv.rot, flip: wv.flip, dur: 410, glow: 'rgba(45, 212, 191, 0.92)',
          });
        }, wv.dly, `gj-rv-${fromSide}-${wv.dly}`);
      }
      return;
    }

    if (kind === 'dayu') {
      // 大禹：玄武巨兽中场重踏 -> 掀翻底部青蓝巨浪洪峰横推吞没敌方
      const wave = document.createElement('div');
      wave.className = 'tidal-wave';
      wave.style.left = `${(src.x + dst.x) * 0.5}px`;
      wave.style.top = `${dst.y + 84}px`;
      wave.style.setProperty('--sx', `${-160 * dir}px`);
      wave.style.setProperty('--mx', `${60 * dir}px`);
      wave.style.setProperty('--ex', `${260 * dir}px`);
      el.fx.appendChild(wave);
      setTimeout(() => wave.remove(), 580);
      shake('hard');
      spawnBurst(foeSide, true);
      return;
    }

    if (kind === 'mifei' || kind === 'mifei-echo') {
      // 宓妃：克隆真实立绘（自动同步皮肤）形成水蓝镜中分身 + 高清洛水双鲤丝绸浪涛卷击敌方
      const skinId = activeSkinId(fromSide, 'mifei');
      const clone = document.createElement('div');
      const isEcho = kind === 'mifei-echo';
      clone.className = `mirror-clone${fromSide === 2 ? ' flip' : ''}`;
      clone.style.left = `${src.x}px`;
      clone.style.top = `${src.y}px`;
      const dx = dst.x - src.x;
      clone.style.setProperty('--sx', `${isEcho ? 10 * dir : -18 * dir}px`);
      clone.style.setProperty('--sy', `${isEcho ? -24 : 26}px`);
      clone.style.setProperty('--mx', `${Math.round(dx * 0.55)}px`);
      clone.style.setProperty('--my', `${isEcho ? -68 : 48}px`);
      clone.style.setProperty('--ex', `${Math.round(dx - 55 * dir)}px`);
      clone.style.setProperty('--ey', `${isEcho ? -10 : 8}px`);
      clone.innerHTML = `<img draggable="false" src="${charBodyImg('mifei', skinId)}" alt="">`;
      el.fx.appendChild(clone);
      setTimeout(() => clone.remove(), 660);
      scheduler.schedule(() => {
        if (!engine) return;
        spawnSpriteFx(atkVfxImg('mifei'), dst, {
          w: isEcho ? 345 : 330,
          sx: -375 * dir, sy: isEcho ? -34 : 18,
          ex: 28 * dir, ey: isEcho ? -4 : 4,
          ex2: 130 * dir, ey2: isEcho ? -12 : 0,
          rot: (isEcho ? 4 : -4) * dir, rot2: (isEcho ? -2 : 5) * dir,
          sc0: 0.58, sc1: 1.15, sc2: 1.28,
          flip: dir < 0, dur: 430,
          glow: isEcho ? 'rgba(56, 189, 248, 0.96)' : 'rgba(103, 232, 249, 0.94)',
        });
      }, 155, `mf-hit-${fromSide}`);
      return;
    }

    if (kind === 'shangguan') {
      // 上官婉儿：悬空俯瞰连挥三道高清朱砂金墨狂草笔锋（左上斜劈 \ -> 右上反撩 / -> 横扫重批 —）
      const url = atkVfxImg('shangguan');
      const strokes = [
        { sx: -165 * dir, sy: -115, ex: 18 * dir, ey: 14, rot: 0, flip: dir < 0, w: 300, dly: 0 },
        { sx: 165 * dir, sy: -110, ex: -16 * dir, ey: 18, rot: 0, flip: dir > 0, w: 310, dly: 105 },
        { sx: -220 * dir, sy: -26, ex: 38 * dir, ey: 6, rot: -26 * dir, flip: dir < 0, w: 370, dly: 210 },
      ];
      for (const st of strokes) {
        scheduler.schedule(() => {
          if (!engine) return;
          spawnSpriteFx(url, dst, {
            w: st.w, sx: st.sx, sy: st.sy, ex: st.ex, ey: st.ey,
            ex2: Math.round(st.ex * 1.45), ey2: Math.round(st.ey + 16),
            rot: st.rot, rot2: st.rot + 4 * (st.flip ? -1 : 1),
            sc0: 0.52, sc1: 1.14, sc2: 1.26,
            flip: st.flip, dur: 350,
            glow: 'rgba(244, 63, 94, 0.94)',
          });
        }, st.dly, `sg-ink-${fromSide}-${st.dly}`);
      }
      return;
    }

    if (kind === 'wangzhaojun') {
      // 王昭君：高清霜雪灵雁 PNG 多角度弧线俯冲掠击（常态单雁；狂奏连射不同入射角）
      const url = atkVfxImg('wangzhaojun');
      const idx = extra.volleyIdx || 0;
      const presets = [
        { sx: -390, sy: -215, ex: 50, ey: 18, rot: 14, w: 265 },
        { sx: -430, sy: -85, ex: 65, ey: -10, rot: -4, w: 250 },
        { sx: -340, sy: -285, ex: 40, ey: 34, rot: 26, w: 275 },
        { sx: -410, sy: 65, ex: 65, ey: -48, rot: -18, w: 260 },
      ];
      const pr = presets[idx % presets.length];
      spawnSpriteFx(url, dst, {
        w: pr.w,
        sx: pr.sx * dir, sy: pr.sy,
        ex: pr.ex * dir, ey: pr.ey,
        ex2: (pr.ex + 130) * dir, ey2: pr.ey + Math.round(pr.ey * 0.4),
        rot: pr.rot * dir, flip: dir < 0, dur: 390,
        glow: 'rgba(253, 230, 138, 0.92)',
      });
      return;
    }

    // ---- 6 位旧英雄高清透明 PNG 普攻演出（彻底替换廉价 SVG 图标） ----
    if (kind === 'wuzetian') {
      // 武则天：金焰神凤高空斜弧俯冲扑杀
      spawnSpriteFx(atkVfxImg('wuzetian'), dst, {
        w: 310, sx: -520 * dir, sy: -240, ex: 35 * dir, ey: 12,
        ex2: 185 * dir, ey2: 68, rot: 14 * dir, rot2: 6 * dir,
        sc0: 0.68, sc1: 1.12, sc2: 1.22, flip: dir < 0, dur: 430,
        glow: 'rgba(251, 146, 60, 0.94)',
      });
      return;
    }
    if (kind === 'lvzhi') {
      // 吕雉：碧毒玄蛇贴地潜行 -> 敌前昂首张口猛扑噬咬
      spawnSpriteFx(atkVfxImg('lvzhi'), dst, {
        w: 280, sx: -450 * dir, sy: 105, ex: -10 * dir, ey: -8,
        ex2: 50 * dir, ey2: -22, rot: -14 * dir, rot2: 4 * dir,
        sc0: 0.62, sc1: 1.14, sc2: 1.24, flip: dir < 0, dur: 430,
        glow: 'rgba(52, 211, 153, 0.92)',
      });
      return;
    }
    if (kind === 'zhugeliang') {
      // 诸葛亮：水墨青龙穿金色八卦雷电疾掠穿阵
      spawnSpriteFx(atkVfxImg('zhugeliang'), dst, {
        w: 320, sx: -540 * dir, sy: -78, ex: 20 * dir, ey: 4,
        ex2: 165 * dir, ey2: -32, rot: 8 * dir, rot2: -6 * dir,
        sc0: 0.72, sc1: 1.15, sc2: 1.24, flip: dir < 0, dur: 440,
        glow: 'rgba(56, 189, 248, 0.92)',
      });
      return;
    }
    if (kind === 'zhouyu') {
      // 周瑜：赤壁烈焰弯月剑波高速膨胀横扫吞没敌方
      spawnSpriteFx(atkVfxImg('zhouyu'), dst, {
        w: 290, sx: -500 * dir, sy: 12, ex: 30 * dir, ey: -6,
        ex2: 150 * dir, ey2: -12, rot: -6 * dir, rot2: 4 * dir,
        sc0: 0.58, sc1: 1.22, sc2: 1.38, flip: dir < 0, dur: 400,
        glow: 'rgba(249, 115, 22, 0.96)',
      });
      return;
    }
    if (kind === 'mozi') {
      // 墨子：机关青铜金焰旋刃齿轮曳火尾高速疾飞（普攻 + 墨守反击双复用，不整图旋转以免拖尾倒转）
      const boosted = !!extra.boosted;
      spawnSpriteFx(atkVfxImg('mozi'), dst, {
        w: boosted ? 275 : 230, sx: -560 * dir, sy: -10, ex: 20 * dir, ey: 0,
        ex2: 148 * dir, ey2: -12, rot: -5 * dir, rot2: 5 * dir,
        sc0: 0.68, sc1: boosted ? 1.22 : 1.06, sc2: 1.16,
        flip: dir < 0, dur: 370,
        glow: boosted ? 'rgba(250, 204, 21, 0.96)' : 'rgba(52, 211, 153, 0.90)',
      });
      return;
    }
    if (kind === 'caocao') {
      // 曹操：暗紫黑曜石猩红雷电湮灭剑气斜斩贯敌
      spawnSpriteFx(atkVfxImg('caocao'), dst, {
        w: 300, sx: -500 * dir, sy: -48, ex: 32 * dir, ey: 8,
        ex2: 155 * dir, ey2: 26, rot: 10 * dir, rot2: 4 * dir,
        sc0: 0.62, sc1: 1.20, sc2: 1.34, flip: dir < 0, dur: 400,
        glow: 'rgba(192, 38, 211, 0.92)',
      });
      return;
    }

    // ---- 8 位远程/弓手/术士高清透明 PNG 普攻演出（全员告别廉价 SVG） ----
    if (kind === 'liuxiu') {
      // 刘秀：赤焰熔岩陨石自高空斜坠猛砸敌方
      spawnSpriteFx(atkVfxImg('liuxiu'), dst, {
        w: 270, sx: -290 * dir, sy: -320, ex: 14 * dir, ey: 14,
        ex2: 65 * dir, ey2: 52, rot: 8 * dir, rot2: 10 * dir,
        sc0: 0.56, sc1: 1.18, sc2: 1.32, flip: dir < 0, dur: 380,
        glow: 'rgba(249, 115, 22, 0.96)',
      });
      return;
    }
    if (kind === 'pingyang') {
      // 平阳昭公主：鎏金旋风红缨疾箭破空直穿
      spawnSpriteFx(atkVfxImg('pingyang'), dst, {
        w: 315, sx: -560 * dir, sy: -14, ex: 26 * dir, ey: -6,
        ex2: 150 * dir, ey2: -4, rot: 0, rot2: 0,
        sc0: 0.72, sc1: 1.12, sc2: 1.18, flip: dir < 0, dur: 330,
        glow: 'rgba(251, 191, 36, 0.95)',
      });
      return;
    }
    if (kind === 'modu') {
      // 冒顿单于：双焰狼啸鸣镝重箭撕裂气环贯射
      spawnSpriteFx(atkVfxImg('modu'), dst, {
        w: 325, sx: -545 * dir, sy: -12, ex: 28 * dir, ey: 0,
        ex2: 148 * dir, ey2: 4, rot: 0, rot2: 0,
        sc0: 0.72, sc1: 1.16, sc2: 1.24, flip: dir < 0, dur: 340,
        glow: 'rgba(239, 68, 68, 0.95)',
      });
      return;
    }
    if (kind === 'liqingzhao') {
      // 李清照：水墨青岚红梅瓣月牙刃波破空横斩（主弧刃口朝右撞敌，红梅水墨拖尾在后）
      spawnSpriteFx(atkVfxImg('liqingzhao'), dst, {
        w: 325, sx: -500 * dir, sy: 6, ex: 30 * dir, ey: -4,
        ex2: 145 * dir, ey2: -10, rot: -4 * dir, rot2: 5 * dir,
        sc0: 0.58, sc1: 1.18, sc2: 1.30, flip: dir < 0, dur: 400,
        glow: 'rgba(45, 212, 191, 0.92)',
      });
      return;
    }
    if (kind === 'dugujialuo') {
      // 独孤伽罗：紫金凤羽月牙刃斩高速膨胀横扫贯敌（主弧刃口朝右破敌，凤羽尾流在后）
      spawnSpriteFx(atkVfxImg('dugujialuo'), dst, {
        w: 330, sx: -505 * dir, sy: 4, ex: 32 * dir, ey: -4,
        ex2: 150 * dir, ey2: -10, rot: -4 * dir, rot2: 5 * dir,
        sc0: 0.58, sc1: 1.20, sc2: 1.34, flip: dir < 0, dur: 395,
        glow: 'rgba(192, 132, 252, 0.94)',
      });
      return;
    }
    if (kind === 'zhangsun') {
      // 长孙皇后：暖金盛唐宫灯曳莲华绸光优雅掠击
      spawnSpriteFx(atkVfxImg('zhangsun'), dst, {
        w: 285, sx: -495 * dir, sy: -42, ex: 18 * dir, ey: 2,
        ex2: 96 * dir, ey2: 10, rot: 0, rot2: 4 * dir,
        sc0: 0.64, sc1: 1.14, sc2: 1.24, flip: dir < 0, dur: 430,
        glow: 'rgba(251, 191, 36, 0.94)',
      });
      return;
    }
    if (kind === 'banzhao') {
      // 班昭：青铜浑天仪曳青金星宿光束水平直贯敌阵
      spawnSpriteFx(atkVfxImg('banzhao'), dst, {
        w: 325, sx: -535 * dir, sy: -24, ex: 26 * dir, ey: 0,
        ex2: 148 * dir, ey2: 4, rot: 0, rot2: 2 * dir,
        sc0: 0.66, sc1: 1.16, sc2: 1.26, flip: dir < 0, dur: 395,
        glow: 'rgba(56, 189, 248, 0.94)',
      });
      return;
    }
    if (kind === 'dengsui') {
      // 邓绥：雕龙翡翠玉璧曳碧金灵绸平顺高速冲撞
      spawnSpriteFx(atkVfxImg('dengsui'), dst, {
        w: 285, sx: -525 * dir, sy: -8, ex: 24 * dir, ey: 0,
        ex2: 142 * dir, ey2: -4, rot: 5 * dir, rot2: 7 * dir,
        sc0: 0.64, sc1: 1.16, sc2: 1.26, flip: dir < 0, dur: 385,
        glow: 'rgba(52, 211, 153, 0.95)',
      });
      return;
    }

    // ---- 新增 4 位英雄（花木兰 / 王羲之 / 王莽 / 妺喜）专属组件演出 ----
    if (kind === 'huamulan') {
      // 花木兰：寒月穿身居合斩（灵兔协同追击由 hareAssist 按实际数量派出 1~2 只银兔！）
      spawnSlashBeam(dst.x, dst.y - 6, {
        w: 350, h: 18, ang: -28 * dir, dur: 360,
        bg: 'linear-gradient(90deg, rgba(147,197,253,0) 0%, #60a5fa 26%, #ffffff 54%, #bae6fd 82%, rgba(186,230,253,0) 100%)',
        shadow: '0 0 28px #93c5fd, 0 0 48px rgba(56,189,248,0.92)',
      });
      return;
    }
    if (kind === 'huamulan-hare') {
      // 按场上灵兔只数（1~2 只）派出银兔交叉协同追击敌方！
      const url = atkVfxImg('huamulan_hare');
      const cnt = Math.max(1, Math.min(2, extra.count || 1));
      spawnSpriteFx(url, dst, {
        w: 260, sx: -320 * dir, sy: 92, ex: 60 * dir, ey: -22, ex2: 245 * dir, ey2: -90,
        rot: -16 * dir, rot2: -22 * dir, sc0: 0.66, sc1: 1.12, sc2: 1.20, flip: dir < 0, dur: 410,
        glow: 'rgba(186, 230, 253, 0.96)',
      });
      if (cnt >= 2) {
        scheduler.schedule(() => {
          if (!engine) return;
          spawnSpriteFx(url, dst, {
            w: 255, sx: -305 * dir, sy: -115, ex: 75 * dir, ey: 32, ex2: 265 * dir, ey2: 95,
            rot: 18 * dir, rot2: 22 * dir, sc0: 0.66, sc1: 1.12, sc2: 1.20, flip: dir < 0, dur: 410,
            glow: 'rgba(253, 224, 71, 0.95)',
          });
        }, 90, `ml-hare2-${fromSide}`);
      }
      return;
    }
    if (kind === 'wangxizhi-chain') {
      // 王羲之：以敌为纸，按实际触发的 1~7 笔在敌方身上实时挥出横/竖/撇/捺狂草墨划 + 末笔盖红印！
      const strokes = Math.max(1, Math.min(7, extra.strokes || 1));
      const strokeUrl = atkVfxImg('wangxizhi_stroke');
      const sealUrl = atkVfxImg('wangxizhi_seal');
      const patterns = [
        { ox: -10, oy: -48, rot: -4, flip: dir < 0, w: 300 },
        { ox: 12, oy: 0, rot: 84, flip: dir < 0, w: 280 },
        { ox: -16, oy: 12, rot: 132, flip: dir < 0, w: 295 },
        { ox: 18, oy: 18, rot: 36, flip: dir < 0, w: 310 },
        { ox: 0, oy: -24, rot: -26, flip: dir > 0, w: 325 },
        { ox: -6, oy: 34, rot: 12, flip: dir < 0, w: 335 },
        { ox: 6, oy: -8, rot: -52, flip: dir > 0, w: 350 },
      ];
      for (let i = 0; i < strokes; i++) {
        const pr = patterns[i % patterns.length];
        scheduler.schedule(() => {
          if (!engine) return;
          spawnSpriteFx(strokeUrl, dst, {
            w: pr.w, sx: pr.ox * dir - 45 * dir, sy: pr.oy - 14,
            ex: pr.ox * dir + 18 * dir, ey: pr.oy,
            ex2: pr.ox * dir + 36 * dir, ey2: pr.oy + 6,
            rot: pr.rot * dir, rot2: pr.rot * dir,
            sc0: 0.45, sc1: 1.12, sc2: 1.22, flip: pr.flip, dur: 330,
            glow: 'rgba(45, 212, 191, 0.94)',
          });
          if (i > 0) {
            spawnBurst(foeSide, i === strokes - 1 && strokes >= 3);
            ctx.audio.play('hit');
          }
        }, i * 85, `wxz-st-${fromSide}-${i}`);
      }
      // 末笔收官：鲜红朱砂印章“咚”盖在敌身！
      scheduler.schedule(() => {
        if (!engine) return;
        spawnSpriteFx(sealUrl, dst, {
          w: strokes >= 3 ? 168 : 138,
          sx: 64 * dir, sy: 34, ex: 64 * dir, ey: 34, ex2: 64 * dir, ey2: 34,
          rot: -6 * dir, rot2: -6 * dir,
          sc0: 1.75, sc1: 1.0, sc2: 1.06, flip: false, dur: 460,
          glow: 'rgba(244, 63, 94, 0.95)',
        });
      }, strokes * 85 + 35, `wxz-seal-${fromSide}`);
      return;
    }
    if (kind === 'wangmang') {
      // 王莽：真近战贴身拔剑斩 + 鎏金骸骨巨蛇头自敌方脚下/斜后方破空钻出噬咬！
      spawnSlashBeam(dst.x, dst.y - 12, {
        w: 330, h: 22, ang: -34 * dir, dur: 360,
        bg: 'linear-gradient(90deg, rgba(234,179,8,0) 0%, #d97706 26%, #fef9c3 54%, #f59e0b 82%, rgba(245,158,11,0) 100%)',
        shadow: '0 0 28px #eab308, 0 0 50px rgba(217,119,6,0.92)',
      });
      spawnSpriteFx(atkVfxImg('wangmang_skull'), dst, {
        w: 330, sx: -240 * dir, sy: 185, ex: -10 * dir, ey: 4,
        ex2: 52 * dir, ey2: -32, rot: -24 * dir, rot2: -10 * dir,
        sc0: 0.56, sc1: 1.18, sc2: 1.28, flip: dir < 0, dur: 440,
        glow: 'rgba(234, 179, 8, 0.96)',
      });
      return;
    }
    if (kind === 'moxi') {
      // 妺喜：根据红态 / 蓝态自动切换猩红裂帛 (`moxi.png`) 与幽蓝裂帛 (`moxi_blue.png`) 鞭斩！
      const isBlue = !!(engine && engine.state.moxiBlue && engine.state.moxiBlue[fromSide] > 0);
      spawnSpriteFx(atkVfxImg(isBlue ? 'moxi_blue' : 'moxi'), dst, {
        w: 335, sx: -480 * dir, sy: -8, ex: 32 * dir, ey: 0,
        ex2: 145 * dir, ey2: -6, rot: -4 * dir, rot2: 5 * dir,
        sc0: 0.58, sc1: 1.20, sc2: 1.32, flip: dir < 0, dur: 400,
        glow: isBlue ? 'rgba(56, 189, 248, 0.96)' : 'rgba(244, 63, 94, 0.96)',
      });
      return;
    }
    if (kind === 'sushi' || kind === 'sushi-riposte') {
      // 苏轼：近战疾步贴脸青墨竹叶斩击（闪避反击时自斜上方迅捷抽斩）
      const isRip = kind === 'sushi-riposte';
      spawnSpriteFx(atkVfxImg('sushi'), dst, {
        w: isRip ? 345 : 340,
        sx: (isRip ? -185 : -115) * dir, sy: isRip ? -145 : 18,
        ex: 28 * dir, ey: isRip ? 8 : -10,
        ex2: 122 * dir, ey2: isRip ? 48 : -44,
        rot: (isRip ? 26 : -16) * dir, rot2: (isRip ? 36 : -4) * dir,
        sc0: 0.72, sc1: 1.18, sc2: 1.28, flip: dir < 0, dur: isRip ? 360 : 340,
        glow: 'rgba(52, 211, 153, 0.94)',
      });
      return;
    }
    if (kind === 'xishi') {
      // 西施：月白烟荷半透浣纱水帛 S 形波浪柔拂敌方
      spawnSpriteFx(atkVfxImg('xishi'), dst, {
        w: 380,
        sx: -470 * dir, sy: 16,
        ex: 24 * dir, ey: -6,
        ex2: 140 * dir, ey2: 8,
        rot: -5 * dir, rot2: 6 * dir,
        sc0: 0.60, sc1: 1.18, sc2: 1.28, flip: dir < 0, dur: 430,
        glow: 'rgba(165, 180, 252, 0.92)',
      });
      return;
    }
    if (kind === 'xishi-drown') {
      // 西施「沉溺」每回合触发：水墨银鱼绕敌脚下弧线俯冲潜渊
      const surged = !!extra.surged;
      spawnSpriteFx(ultVfxImg('xishi'), dst, {
        w: surged ? 265 : 220,
        sx: -185 * dir, sy: 25,
        ex: 25 * dir, ey: 72,
        ex2: 130 * dir, ey2: 118,
        rot: 22 * dir, rot2: 34 * dir,
        sc0: 0.62, sc1: surged ? 1.16 : 1.02, sc2: 0.82, flip: dir < 0, dur: 440,
        glow: surged ? 'rgba(129, 140, 248, 0.98)' : 'rgba(165, 180, 252, 0.88)',
      });
      return;
    }
    if (kind === 'wanhu' || kind === 'wanhu-launch') {
      // 万户：古明竹筒星箭点火直冲高空（蓄能时自自身上方冲入苍穹，被静默打普攻时直射敌方）
      if (kind === 'wanhu-launch') {
        const srcPos = fighterCenter(fromSide);
        for (let i = 0; i < 3; i++) {
          const ox = (i - 1) * 44;
          scheduler.schedule(() => {
            if (!engine) return;
            spawnSpriteFx(atkVfxImg('wanhu'), srcPos, {
              w: 245,
              sx: ox, sy: 30,
              ex: ox + 45 * dir, ey: -260,
              ex2: ox + 90 * dir, ey2: -460,
              rot: -76 * dir, rot2: -76 * dir,
              sc0: 0.68, sc1: 1.06, sc2: 0.92, flip: dir < 0, dur: 480,
              glow: 'rgba(251, 146, 60, 0.96)',
            });
          }, i * 75, `wh-launch-${fromSide}-${i}`);
        }
        return;
      }
      spawnSpriteFx(atkVfxImg('wanhu'), dst, {
        w: 330, sx: -520 * dir, sy: -26, ex: 26 * dir, ey: 0,
        ex2: 145 * dir, ey2: 6, rot: 0, rot2: 2 * dir,
        sc0: 0.68, sc1: 1.15, sc2: 1.24, flip: dir < 0, dur: 370,
        glow: 'rgba(251, 146, 60, 0.95)',
      });
      return;
    }
    if (kind === 'huatuo') {
      // 华佗：三枚翡翠毒烟寒光银针疾飞穿刺
      spawnSpriteFx(atkVfxImg('huatuo'), dst, {
        w: 345, sx: -535 * dir, sy: -10, ex: 28 * dir, ey: -2,
        ex2: 148 * dir, ey2: 2, rot: 0, rot2: 0,
        sc0: 0.70, sc1: 1.16, sc2: 1.24, flip: dir < 0, dur: 355,
        glow: 'rgba(52, 211, 153, 0.95)',
      });
      return;
    }
    if (kind === 'huatuo-plague') {
      // 华佗「青囊瘴」敌方行动后沾染疫毒：一缕翡翠毒针药瘴自脚下升腾掠身
      spawnSpriteFx(atkVfxImg('huatuo'), dst, {
        w: 225, sx: -120 * dir, sy: 92, ex: 18 * dir, ey: 8,
        ex2: 96 * dir, ey2: -54, rot: -26 * dir, rot2: -32 * dir,
        sc0: 0.56, sc1: 0.98, sc2: 0.80, flip: dir < 0, dur: 380,
        glow: 'rgba(52, 211, 153, 0.90)',
      });
      return;
    }
    if (kind === 'huatuo-detonate') {
      // 华佗疫毒满 3 层引爆：双层翡翠金纹毒爆光环 + 爆花震颤
      const ring = document.createElement('div');
      ring.className = 'plague-burst-ring';
      ring.style.left = `${dst.x}px`;
      ring.style.top = `${dst.y}px`;
      el.fx.appendChild(ring);
      setTimeout(() => ring.remove(), 600);
      spawnBurst(foeSide, true);
      return;
    }
    if (kind === 'diaochan') {
      // 貂蝉：镂空银丝团扇与樱粉渐变水袖旋舞掠击
      spawnSpriteFx(atkVfxImg('diaochan'), dst, {
        w: 350, sx: -505 * dir, sy: -14, ex: 28 * dir, ey: 0,
        ex2: 145 * dir, ey2: -8, rot: -6 * dir, rot2: 6 * dir,
        sc0: 0.64, sc1: 1.16, sc2: 1.26, flip: dir < 0, dur: 395,
        glow: 'rgba(244, 114, 182, 0.94)',
      });
      return;
    }
    if (kind === 'yangyuhuan') {
      // 杨玉环：盛唐杏金绯霞霓裳羽衣披帛翻卷扫击
      spawnSpriteFx(atkVfxImg('yangyuhuan'), dst, {
        w: 375, sx: -495 * dir, sy: 10, ex: 26 * dir, ey: -4,
        ex2: 145 * dir, ey2: 4, rot: -4 * dir, rot2: 5 * dir,
        sc0: 0.62, sc1: 1.18, sc2: 1.28, flip: dir < 0, dur: 420,
        glow: 'rgba(251, 146, 60, 0.94)',
      });
      return;
    }

    // ---- 6 位旧近战武将专属贴脸斩痕 / 连刺 / 盾震演出 ----
    if (kind === 'guanyu') {
      // 关羽：青龙偃月青金大弧刀光斜劈
      spawnSlashBeam(dst.x, dst.y - 8, {
        w: 360, h: 28, ang: dir > 0 ? -36 : 36, dur: 410,
        bg: 'linear-gradient(90deg, rgba(16,185,129,0) 0%, #10b981 24%, #fef08a 52%, #34d399 80%, rgba(16,185,129,0) 100%)',
        shadow: '0 0 30px #10b981, 0 0 54px rgba(250,204,21,0.92)',
      });
      return;
    }
    if (kind === 'qinliangyu') {
      // 秦良玉：白杆枪三连银白枪芒错角疾刺
      const thrusts = [
        { oy: -36, ang: -10, dly: 0 },
        { oy: 8, ang: 12, dly: 120 },
        { oy: -12, ang: -4, dly: 240 },
      ];
      for (const th of thrusts) {
        scheduler.schedule(() => {
          if (!engine) return;
          spawnSlashBeam(dst.x, dst.y + th.oy, {
            w: 320, h: 16, ang: th.ang * dir, dur: 280,
            bg: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, #e2e8f0 28%, #ffffff 55%, #fde047 82%, rgba(253,224,71,0) 100%)',
            shadow: '0 0 22px #f8fafc, 0 0 38px rgba(250,204,21,0.85)',
          });
        }, th.dly, `qly-st-${fromSide}-${th.dly}`);
      }
      return;
    }
    if (kind === 'huoqubing') {
      // 霍去病：高空斜线奔袭赤金枪影贯刺
      spawnSlashBeam(dst.x, dst.y - 10, {
        w: 350, h: 24, ang: dir > 0 ? 32 : -32, dur: 380,
        bg: 'linear-gradient(90deg, rgba(239,68,68,0) 0%, #ef4444 26%, #fef08a 55%, #f97316 82%, rgba(249,115,22,0) 100%)',
        shadow: '0 0 28px #ef4444, 0 0 50px rgba(251,146,60,0.94)',
      });
      return;
    }
    if (kind === 'weiqing') {
      // 卫青：铁壁重盾金蓝冲击波震荡
      spawnSlashBeam(dst.x - 24 * dir, dst.y, {
        w: 240, h: 180, ang: 0, dur: 360,
        bg: 'radial-gradient(circle, rgba(254,240,138,0.82) 0%, rgba(56,189,248,0.65) 45%, rgba(56,189,248,0) 75%)',
        shadow: '0 0 34px rgba(56,189,248,0.92)',
      });
      shake('hard');
      return;
    }
    if (kind === 'goujian') {
      // 勾践：越王剑猩红交叉双斩
      spawnSlashBeam(dst.x, dst.y - 6, {
        w: 320, h: 20, ang: -28 * dir, dur: 350,
        bg: 'linear-gradient(90deg, rgba(220,38,38,0) 0%, #dc2626 28%, #fef08a 54%, #b91c1c 82%, rgba(185,28,28,0) 100%)',
        shadow: '0 0 26px #dc2626, 0 0 46px rgba(250,204,21,0.88)',
      });
      scheduler.schedule(() => {
        if (!engine) return;
        spawnSlashBeam(dst.x, dst.y + 10, {
          w: 330, h: 22, ang: 28 * dir, dur: 360,
          bg: 'linear-gradient(90deg, rgba(220,38,38,0) 0%, #dc2626 28%, #fffbeb 54%, #f59e0b 82%, rgba(245,158,11,0) 100%)',
          shadow: '0 0 28px #dc2626, 0 0 50px rgba(245,158,11,0.9)',
        });
      }, 115, `gj-x2-${fromSide}`);
      return;
    }
    if (kind === 'mengtian' || kind === 'jifa') {
      // 蒙恬玄金重戟 / 姬发战车破阵金红光弧
      const isJf = kind === 'jifa';
      spawnSlashBeam(dst.x, dst.y, {
        w: 340, h: 26, ang: (isJf ? -16 : 38) * dir, dur: 390,
        bg: isJf
          ? 'linear-gradient(90deg, rgba(245,158,11,0) 0%, #f59e0b 26%, #ffffff 54%, #ef4444 82%, rgba(239,68,68,0) 100%)'
          : 'linear-gradient(90deg, rgba(250,204,21,0) 0%, #d97706 26%, #fef9c3 54%, #94a3b8 82%, rgba(148,163,184,0) 100%)',
        shadow: isJf ? '0 0 28px #f59e0b, 0 0 48px rgba(239,68,68,0.9)' : '0 0 26px #f59e0b, 0 0 44px rgba(148,163,184,0.85)',
      });
      return;
    }
    if (kind === 'zhaoyun') {
      // 赵云：三连高清银龙钻风枪芒错角疾刺（下挑 -> 凌空斜挑 -> 直贯穿击，P1/P2 自动镜像）
      const url = atkVfxImg('zhaoyun');
      const thrusts = [
        { sx: -210, sy: 44,  ex: 46, ey: -18, rot: -18, dly: 0,   w: 335 },
        { sx: -190, sy: -88, ex: 54, ey: 24,  rot: 18,  dly: 120, w: 345 },
        { sx: -230, sy: -10, ex: 68, ey: -4,  rot: -3,  dly: 240, w: 375 },
      ];
      for (const th of thrusts) {
        scheduler.schedule(() => {
          if (!engine) return;
          spawnSpriteFx(url, dst, {
            w: th.w,
            sx: th.sx * dir, sy: th.sy,
            ex: th.ex * dir, ey: th.ey,
            ex2: Math.round((th.ex + 115) * dir), ey2: th.ey + Math.round(th.rot * 1.4),
            rot: th.rot * dir, rot2: th.rot * dir,
            sc0: 0.64, sc1: 1.12, sc2: 1.22,
            flip: dir < 0, dur: 310,
            glow: 'rgba(125, 211, 252, 0.96)',
          });
        }, th.dly, `zy-st-${fromSide}-${th.dly}`);
      }
      return;
    }
    if (kind === 'sunquan') {
      // 孙权：踏浪虎跃劈——高清紫金虎爪剑浪自斜上方重劈而下（随少年锐气强弱缩放威势）
      const bonus = (engine && engine.state.sqBonus && engine.state.sqBonus[fromSide]) || 0;
      const high = bonus >= 40;
      const low = bonus < 0;
      spawnSpriteFx(atkVfxImg('sunquan'), dst, {
        w: high ? 410 : (low ? 295 : 350),
        sx: -245 * dir, sy: high ? -168 : (low ? -32 : -118),
        ex: 34 * dir, ey: high ? 16 : 6,
        ex2: 145 * dir, ey2: high ? 48 : 22,
        rot: (high ? 22 : (low ? 4 : 14)) * dir,
        rot2: (high ? 10 : 4) * dir,
        sc0: 0.56, sc1: high ? 1.24 : 1.12, sc2: high ? 1.36 : 1.22,
        flip: dir < 0, dur: high ? 420 : 380,
        glow: high ? 'rgba(250, 204, 21, 0.98)' : (low ? 'rgba(147, 51, 234, 0.72)' : 'rgba(168, 85, 247, 0.94)'),
      });
      return;
    }
    if (kind === 'yuefei') {
      // 岳飞：沥泉神枪凌厉破阵（优先高清枪芒贴图，未装贴图时自动降级为银金红缨枪芒矢量）
      const yfFallbackSvg = "data:image/svg+xml;utf8," + encodeURIComponent(
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 420 140'>"
        + "<defs><linearGradient id='g' x1='0' y1='0.5' x2='1' y2='0.5'>"
        + "<stop offset='0' stop-color='#dc2626' stop-opacity='0'/>"
        + "<stop offset='0.45' stop-color='#ef4444' stop-opacity='0.88'/>"
        + "<stop offset='0.78' stop-color='#fef08a' stop-opacity='0.96'/>"
        + "<stop offset='1' stop-color='#ffffff'/></linearGradient></defs>"
        + "<polygon points='410,70 250,24 12,56 90,70 12,84 250,116' fill='url(#g)'/>"
        + "<path d='M170,70 Q210,36 270,50 Q220,70 270,90 Q210,104 170,70 Z' fill='#dc2626' opacity='0.88'/>"
        + "<line x1='30' y1='70' x2='405' y2='70' stroke='#ffffff' stroke-width='5' stroke-linecap='round'/>"
        + "</svg>"
      );
      const wrap = document.createElement('div');
      wrap.className = 'yf-spear-fx';
      wrap.style.left = `${dst.x}px`;
      wrap.style.top = `${dst.y}px`;
      wrap.style.setProperty('--dir', String(dir));
      wrap.innerHTML = `<img draggable="false" src="${atkVfxImg('yuefei')}" onerror="this.onerror=null;this.src='${yfFallbackSvg}'" alt="">`;
      el.fx.appendChild(wrap);
      setTimeout(() => wrap.remove(), 440);
      return;
    }
    if (kind === 'shexiang') {
      // 奢香夫人：彝族银饰火把甩出炽焰花瓣彩带（自左向右，P1/P2 自动镜像）
      spawnSpriteFx(atkVfxImg('shexiang'), dst, {
        w: 440,
        sx: -240 * dir, sy: 12,
        ex: 18 * dir, ey: -10,
        ex2: 96 * dir, ey2: -22,
        rot: -6 * dir, rot2: 4 * dir,
        sc0: 0.64, sc1: 1.14, sc2: 1.24,
        flip: dir < 0, dur: 420,
        glow: 'rgba(249, 115, 22, 0.94)',
      });
      return;
    }
    if (kind === 'xiaochuo') {
      // 萧绰：霜红御鞭凌空炸响冰晶金星爆裂（自左向右，P1/P2 自动镜像）
      spawnSpriteFx(atkVfxImg('xiaochuo'), dst, {
        w: 455,
        sx: -245 * dir, sy: -14,
        ex: 22 * dir, ey: -4,
        ex2: 112 * dir, ey2: 4,
        rot: -4 * dir, rot2: 2 * dir,
        sc0: 0.62, sc1: 1.16, sc2: 1.26,
        flip: dir < 0, dur: 400,
        glow: 'rgba(125, 211, 252, 0.96)',
      });
      return;
    }
    if (kind === 'octavian') {
      // 屋大维：3 支燃金罗马投枪高抛物线依次扎下（非水平平移！）
      const pilUrl = '../图片/特效/大招/octavian_pilum.webp';
      for (let i = 0; i < 3; i++) {
        scheduler.schedule(() => {
          if (!engine) return;
          spawnSpriteFx(pilUrl, dst, {
            w: 290,
            sx: -420 * dir, sy: -260 - i * 24,
            ex: (i - 1) * 32 * dir, ey: 8,
            ex2: (i - 1) * 32 * dir + 28 * dir, ey2: 26,
            rot: 26 * dir, rot2: 32 * dir,
            sc0: 0.72, sc1: 1.06, sc2: 1.02,
            flip: dir < 0, dur: 330,
            glow: 'rgba(250, 204, 21, 0.94)',
          });
        }, i * 75, `oct-pil-${fromSide}-${i}-${Date.now() % 1000}`);
      }
      return;
    }
    if (kind === 'hammurabi') {
      // 汉谟拉比：青金石法典圆印凌空显形垂直盖印镇压
      spawnSpriteFx('../图片/特效/大招/hammurabi_seal.webp', dst, {
        w: 310,
        sx: 0, sy: -155,
        ex: 0, ey: 0,
        ex2: 0, ey2: 16,
        rot: -36 * dir, rot2: 24 * dir,
        sc0: 0.48, sc1: 1.12, sc2: 1.24,
        flip: false, dur: 430,
        glow: 'rgba(96, 165, 250, 0.96)',
      });
      return;
    }
    if (kind === 'newton') {
      // 牛顿：星轨红水晶苹果自敌方正上方垂直自由落体砸下 + 三棱镜轻闪
      spawnSpriteFx('../图片/特效/大招/newton_apple.webp', dst, {
        w: 175,
        sx: 0, sy: -320,
        ex: 0, ey: 14,
        ex2: 36 * dir, ey2: -32,
        rot: -14 * dir, rot2: 38 * dir,
        sc0: 0.80, sc1: 1.14, sc2: 0.86,
        flip: false, dur: 420,
        glow: 'rgba(125, 211, 252, 0.95)',
      });
      scheduler.schedule(() => {
        if (!engine) return;
        spawnSpriteFx('../图片/特效/大招/newton_prism_burst.webp', dst, {
          w: 250,
          sx: 0, sy: 0, ex: 0, ey: 0, ex2: 0, ey2: 0,
          rot: 0, rot2: 42, sc0: 0.42, sc1: 1.10, sc2: 1.28,
          flip: false, dur: 320,
          glow: 'rgba(253, 224, 71, 0.92)',
        });
      }, 210, `nw-pr-${fromSide}-${Date.now() % 1000}`);
      return;
    }
    if (kind === 'cleopatra') {
      // 克娄巴特拉七世：翡翠金砂毒蛇盘踞跃起扑咬
      spawnSpriteFx('../图片/特效/大招/cleopatra_bite.webp', dst, {
        w: 395,
        sx: -185 * dir, sy: 44,
        ex: 22 * dir, ey: -10,
        ex2: 88 * dir, ey2: -24,
        rot: -10 * dir, rot2: 4 * dir,
        sc0: 0.62, sc1: 1.14, sc2: 1.22,
        flip: dir < 0, dur: 400,
        glow: 'rgba(52, 211, 153, 0.96)',
      });
      return;
    }
    if (kind === 'ashoka') {
      // 阿育王：征伐阶段炽焰石柱垂直镇压；皈依正法后圣洁金莲与佛光曼荼罗绽击！
      const enlightened = !!(engine && engine.state && (engine.state.ashokaEnlightened[fromSide] || 0) > 0);
      if (enlightened) {
        spawnSpriteFx('../图片/特效/大招/ashoka_lotus.webp', dst, {
          w: 290,
          sx: 0, sy: 48,
          ex: 0, ey: 0,
          ex2: 0, ey2: -18,
          rot: -12 * dir, rot2: 18 * dir,
          sc0: 0.45, sc1: 1.16, sc2: 1.28,
          flip: false, dur: 430,
          glow: 'rgba(253, 224, 71, 0.96)',
        });
      } else {
        spawnSpriteFx('../图片/特效/大招/ashoka_pillar.webp', dst, {
          w: 220,
          sx: 0, sy: -260,
          ex: 0, ey: 10,
          ex2: 0, ey2: 22,
          rot: 0, rot2: 0,
          sc0: 0.85, sc1: 1.12, sc2: 1.06,
          flip: false, dur: 410,
          glow: 'rgba(249, 115, 22, 0.96)',
        });
      }
      return;
    }
    if (kind === 'saladin') {
      // 萨拉丁：青玉鎏金大马士革弯刀宽弧瞬斩（贴身交错斩而非平移对波）
      spawnSpriteFx('../图片/特效/大招/saladin_scimitar_arc.webp', dst, {
        w: 360,
        sx: -48 * dir, sy: -32,
        ex: 26 * dir, ey: 6,
        ex2: 68 * dir, ey2: 24,
        rot: -18 * dir, rot2: 16 * dir,
        sc0: 0.58, sc1: 1.16, sc2: 1.26,
        flip: dir < 0, dur: 340,
        glow: 'rgba(45, 212, 191, 0.96)',
      });
      return;
    }
    if (kind === 'saladin-shatter') {
      // 萨拉丁架势破阵瞬间：黄金盾牌被青金刀光轰然劈碎！
      spawnSpriteFx('../图片/特效/大招/saladin_shatter.webp', dst, {
        w: 390,
        sx: 0, sy: 0, ex: 0, ey: 0, ex2: 0, ey2: 0,
        rot: -6 * dir, rot2: 8 * dir,
        sc0: 0.52, sc1: 1.18, sc2: 1.34,
        flip: dir < 0, dur: 480,
        glow: 'rgba(250, 204, 21, 0.98)',
      });
      return;
    }
    if (kind === 'hannibal') {
      // 汉尼拔：披甲战象踩碎冰霜冲击波轰踏
      if (previewOverride) {
        spawnSpriteFx('../图片/特效/大招/hannibal_elephant.webp', dst, {
          w: 310,
          sx: -350 * dir, sy: 16,
          ex: 8 * dir, ey: 12,
          ex2: 140 * dir, ey2: 8,
          rot: 0, rot2: 0,
          sc0: 0.72, sc1: 1.06, sc2: 1.12,
          flip: dir < 0, dur: 460,
          glow: 'rgba(186, 230, 253, 0.92)',
        });
        schedulePreview(() => {
          if (!previewOverride) return;
          spawnSpriteFx('../图片/特效/大招/hannibal_blizzard_stomp.webp', dst, {
            w: 320,
            sx: 0, sy: 44, ex: 0, ey: 34, ex2: 0, ey2: 26,
            sc0: 0.52, sc1: 1.15, sc2: 1.26,
            dur: 380, glow: 'rgba(125, 211, 252, 0.95)',
          });
          shake('soft');
        }, 185);
        return;
      }
      ctx.backdrop?.triggerElephantWave(fromSide, foeSide, 1);
      return;
    }
    if (kind === 'joan') {
      // 贞德：燃火百合圣旗突刺 + 炽焰凤羽扫击
      spawnSpriteFx('../图片/特效/大招/joan_phoenix_flame.webp', dst, {
        w: 410,
        sx: -230 * dir, sy: 26,
        ex: 22 * dir, ey: -18,
        ex2: 118 * dir, ey2: -46,
        rot: -14 * dir, rot2: 6 * dir,
        sc0: 0.62, sc1: 1.16, sc2: 1.24,
        flip: dir < 0, dur: 410,
        glow: 'rgba(249, 115, 22, 0.96)',
      });
      return;
    }
    if (kind === 'yinlihua') {
      // 阴丽华：被静默普攻时，轻抬玉指射出一道高清蓝紫星光棱镜细束
      const dx = dst.x - (src.x + 88 * dir);
      const dy = dst.y - (src.y - 12);
      const dist = Math.hypot(dx, dy);
      const angRad = Math.atan2(dy, dx);
      const beam = document.createElement('div');
      beam.className = `bf-beam-sprite${Math.cos(angRad) < -0.01 ? ' flip-y' : ''}`;
      beam.style.left = `${src.x + 88 * dir}px`;
      beam.style.top = `${src.y - 12}px`;
      beam.style.width = `${Math.round(dist / 0.80)}px`;
      beam.style.height = '112px';
      beam.style.setProperty('--ang', `${(angRad * 180 / Math.PI).toFixed(2)}deg`);
      beam.innerHTML = `<img draggable="false" src="${atkVfxImg('yinlihua_beam')}" alt="">`;
      el.fx.appendChild(beam);
      setTimeout(() => beam.remove(), 500);
      return;
    }
    if (kind === 'yinlihua-beam') {
      // 阴丽华：环绕敌方四方的浮游炮——先充能亮金 -> 78ms 逐发点射（后坐力 + 炮口闪光 + 双层高能激光 + 逐发独立伤害数字！）
      const cnt = Math.max(1, Math.min(4, extra.count || 1));
      const shots = Array.isArray(extra.shots) && extra.shots.length
        ? extra.shots
        : Array.from({ length: cnt }, (_, i) => ({ slot: i, real: Math.max(1, Math.round((extra.dmg || cnt * 8) / cnt)), blocked: 0 }));
      const isSeraph = activeGoldKey(fromSide) === 'yinlihua_seraph';
      const foeNode = foeSide === 1 ? el.f1 : el.f2;
      const srcNode = fromSide === 1 ? el.f1 : el.f2;
      const wrap = foeNode?.querySelector('.bf-orbit-wrap');
      if (wrap) {
        wrap.classList.add('charging');
        scheduler.schedule(() => wrap.classList.remove('charging'), 120 + shots.length * 80, `ylh-chg-${foeSide}`);
      }
      // 星翼机蝶联动指挥动作：非大招期间齐射（满 4 触发或敌方答错反击）时本体快速浮空前倾并展开全息战术控制台！
      if (isSeraph && !ultBusy && srcNode && !srcNode.classList.contains('strike-yinlihua-seraph')) {
        srcNode.classList.remove('yinlihua-seraph-cmd');
        void srcNode.offsetWidth;
        srcNode.classList.add('yinlihua-seraph-cmd');
        scheduler.schedule(() => srcNode.classList.remove('yinlihua-seraph-cmd'), 680, `ylh-cmd-${fromSide}`);
      }
      // 严格对齐敌方 .bf-orbit 四个环绕槽位中心坐标（左上/右上/左下/右下合围敌心）
      const offsets = [
        { ox: -130, oy: -113 },
        { ox: 130,  oy: -105 },
        { ox: -144, oy: 73 },
        { ox: 144,  oy: 81 },
      ];
      const beamUrl = atkVfxImg('yinlihua_beam');
      shots.forEach((shot, i) => {
        const slotIdx = (shot.slot != null ? shot.slot : i) % offsets.length;
        const fireAt = 85 + i * 78;
        scheduler.schedule(() => {
          if (!engine) return;
          const of = offsets[slotIdx];
          const bx = dst.x + of.ox;
          const by = dst.y + of.oy;

          // 1) 该只浮游炮机蝶/幽蝶炮口后坐力回弹
          const orb = foeNode?.querySelector(`.bf-orbit.slot-${slotIdx + 1}`);
          if (orb) {
            orb.classList.remove('recoil');
            void orb.offsetWidth;
            orb.classList.add('recoil');
            setTimeout(() => orb.classList.remove('recoil'), 240);
          }

          if (isSeraph && ctx.goldFx) {
            // 星翼机蝶：全部激光、六边形炮口阵与指令丝线在单画布 60fps 渲染（彻底杜绝 DOM 阴影叠层卡顿）
            const isLastBig = i === shots.length - 1 && shots.length >= 4;
            ctx.goldFx.playAttack('yinlihua_seraph', fromSide, foeSide, {
              sub: 'beamShot',
              bx,
              by,
              slotIdx,
              isLastBig,
              withPillar: isLastBig && !ultBusy,
            });
            if (!ultBusy) ctx.audio.playSfxKey('ylh_seraph_beam', 0.82, 0.94 + i * 0.06);
            if (isLastBig && !ultBusy) {
              scheduler.schedule(() => {
                if (engine) ctx.audio.playSfxKey('ylh_seraph_pillar', 1.01, 1.0);
              }, 70, `ylh-pil-${fromSide}-${Date.now() % 1000}`);
            }
          } else {
            const dx = dst.x - bx;
            const dy = dst.y - by;
            const dist = Math.hypot(dx, dy);
            const angRad = Math.atan2(dy, dx);
            const angDeg = (angRad * 180 / Math.PI).toFixed(2);

            // 2) 炮口星芒闪光
            const muz = document.createElement('div');
            muz.className = 'bf-muzzle';
            muz.style.left = `${bx}px`;
            muz.style.top = `${by}px`;
            el.fx.appendChild(muz);
            setTimeout(() => muz.remove(), 250);

            // 3) 底层高清星光丝带贴图（高度 116px 保持星光羽带饱满锐利）
            const beam = document.createElement('div');
            beam.className = `bf-beam-sprite${Math.cos(angRad) < -0.01 ? ' flip-y' : ''}`;
            beam.style.left = `${bx}px`;
            beam.style.top = `${by}px`;
            beam.style.width = `${Math.round((dist + 82) / 0.80)}px`;
            beam.style.height = '116px';
            beam.style.setProperty('--ang', `${angDeg}deg`);
            beam.innerHTML = `<img draggable="false" src="${beamUrl}" alt="">`;
            el.fx.appendChild(beam);
            setTimeout(() => beam.remove(), 340);

            // 4) 顶层炽白锋利高能激光芯线（真正打出「浮游炮点射」的爽脆穿透感！）
            const core = document.createElement('div');
            core.className = 'bf-laser-core';
            core.style.left = `${bx}px`;
            core.style.top = `${by}px`;
            core.style.width = `${Math.round(dist + 64)}px`;
            core.style.setProperty('--ang', `${angDeg}deg`);
            el.fx.appendChild(core);
            setTimeout(() => core.remove(), 290);
          }

          // 5) 激光贯体瞬间：独立跳出伤害数字、受击震颤、敌心爆花与命中音效！
          scheduler.schedule(() => {
            if (!engine) return;
            if (shot.blocked > 0) {
              spawnDmg(foeSide, `护盾 -${shot.blocked}`, 'shieldblk');
            }
            if (shot.real > 0) {
              spawnDmg(foeSide, `-${shot.real}`, 'hit');
              hurt(foeSide);
            }
            spawnBurst(foeSide, i === shots.length - 1 && shots.length >= 4, fromSide);
            if (!isSeraph) ctx.audio.play('hit');
            if (i === shots.length - 1) shake(shots.length >= 4 ? 'hard' : 'soft');
          }, 36, `ylh-hit-${fromSide}-${slotIdx}-${Date.now() % 1000}`);
        }, fireAt, `ylh-shot-${fromSide}-${i}-${Date.now() % 1000}`);
      });
      return;
    }
  }

  const strikeEndAt = { 1: 0, 2: 0 };

  function strike(p) {
    const f = p === 1 ? el.f1 : el.f2;
    const foe = p === 1 ? 2 : 1;
    const heroId = engine && engine.state.chars[p] ? engine.state.chars[p].id : '';
    const spec = HERO_ATK_STYLE[heroId] || HERO_ATK_STYLE.default;
    const gk = activeGoldKey(p, heroId);
    let cls = `strike-${spec.anim}`;
    let dur = spec.dur;
    if (gk === 'mengtian_pharaoh') {
      cls = 'strike-mengtian-pharaoh';
      dur = 840;
    } else if (gk === 'zhaoyun_knight') {
      cls = 'strike-zhaoyun-knight';
      dur = 840;
    } else if (gk === 'yinlihua_seraph') {
      cls = 'strike-yinlihua-seraph';
      dur = 920;
    } else if (gk === 'newton_deity') {
      cls = 'strike-newton-deity';
      dur = 700;
    } else if (heroId === 'sunquan' && engine && engine.state.sqBonus) {
      const sq = engine.state.sqBonus[p] || 0;
      if (sq >= 40) cls = 'strike-sunquan-high';
      else if (sq < 0) cls = 'strike-sunquan-low';
    }
    strikeEndAt[p] = Date.now() + dur + 40;

    f.classList.remove(
      'strike', 'strike-charge', 'strike-leap', 'strike-blink', 'strike-backstab',
      'strike-arrow', 'strike-cast', 'strike-wolfdragon', 'strike-raven',
      'strike-behemoth', 'strike-mirror', 'strike-edict', 'strike-pipa',
      'strike-dragblade', 'strike-flurry', 'strike-raid', 'strike-shieldbash', 'strike-vengeance',
      'strike-usurp', 'strike-sushi', 'strike-xishi',
      'strike-zhaoyun', 'strike-zhaoyun-knight', 'strike-mengtian-pharaoh',
      'strike-liubei', 'strike-sunquan', 'strike-sunquan-high', 'strike-sunquan-low',
      'strike-yinlihua', 'strike-yinlihua-seraph', 'yinlihua-seraph-cmd',
      'strike-songyingxing', 'strike-yuefei', 'strike-shexiang', 'strike-xiaochuo',
      'strike-octavian', 'strike-hammurabi', 'strike-newton', 'strike-newton-deity', 'strike-cleopatra', 'strike-ashoka', 'strike-saladin', 'strike-hannibal', 'strike-joan',
    );
    void f.offsetWidth;
    f.classList.add(cls);
    if (spec.anim === 'charge' || spec.anim === 'blink' || spec.anim === 'leap'
      || spec.anim === 'wolfdragon' || spec.anim === 'behemoth' || spec.anim === 'edict'
      || spec.anim === 'dragblade' || spec.anim === 'raid' || spec.anim === 'vengeance'
      || spec.anim === 'usurp' || spec.anim === 'sushi'
      || spec.anim === 'zhaoyun' || spec.anim === 'liubei' || spec.anim === 'sunquan'
      || spec.anim === 'yuefei') {
      spawnDashTrail(p);
    }
    if (spec.anim === 'backstab' && gk !== 'xiedaoyun_bluerose') {
      scheduler.schedule(() => {
        if (engine) spawnBackstabSlash(foe);
      }, Math.max(80, spec.impact - 40), `backstab-${p}`);
    }
    if (chapter[gk] && ctx.goldFx) {
      ctx.goldFx.playAttack(gk,p,foe,{impact:spec.impact});
    } else if (spec.fx) {
      scheduler.schedule(() => {
        if (engine) spawnHeroSpecialFx(spec.fx, p, foe);
      }, spec.fxAt || 120, `sfx-${p}`);
    } else if (gk && ctx.goldFx) {
      scheduler.schedule(() => {
        if (engine) ctx.goldFx.playAttack(gk, p, foe);
      }, Math.max(80, spec.impact - 60), `gsfx-${p}`);
    }
    if (spec.proj && !chapter[gk]) {
      scheduler.schedule(() => {
        if (engine) spawnProjectile(p, foe, spec.proj);
      }, spec.projAt || 100, `proj-${p}`);
    }
    scheduler.schedule(() => f.classList.remove(cls), dur + 40, `strike-${p}`);
    return spec.impact;
  }

  function counterStrike(side, foe, boosted) {
    const f = side === 1 ? el.f1 : el.f2;
    // 严格等待对手出招立绘完全返回原点后，再起手发动墨子反击
    const waitMs = Math.max(180, (strikeEndAt[foe] || 0) - Date.now() + 90);
    scheduler.schedule(() => {
      if (!engine) return;
      f.classList.remove('hurt', 'strike', 'strike-charge', 'strike-leap', 'strike-blink', 'strike-backstab', 'strike-arrow', 'strike-cast', 'strike-counter');
      void f.offsetWidth;
      f.classList.add('strike-counter');
      spawnHeroSpecialFx('mozi', side, foe, { boosted: !!boosted });
      ctx.audio.playAttack('mozi');
      scheduler.schedule(() => {
        if (!engine) return;
        spawnBurst(foe, !!boosted);
        hurt(foe);
        shake(boosted ? 'hard' : 'soft');
      }, 150, `counter-hit-${side}`);
      scheduler.schedule(() => f.classList.remove('strike-counter'), 520, `counter-end-${side}`);
    }, waitMs, `counter-go-${side}`);
  }
  function hurt(p) {
    const f = p === 1 ? el.f1 : el.f2;
    f.classList.remove('hurt');
    void f.offsetWidth;
    f.classList.add('hurt');
    scheduler.schedule(() => f.classList.remove('hurt'), 520, `hurt-${p}`);
    if (p === 1) haptic(22, ctx.cfg.vibrate);
  }

  function handleEngineEvent(ev) {
    if (ev.type === 'floatText') spawnDmg(ev.side, ev.text, ev.kind);
    else if (ev.type === 'sfx') {
      // Dedicated effects already contain their own hits. Keep game state cues.
      if (!(legendContact || (ultBusy && legendUlt)) || !['hit','crit','charge','dot','freeze'].includes(ev.name)) {
        ctx.audio.play(ev.name);
      }
    }
    else if (ev.type === 'hurt') hurt(ev.side);
    else if (ev.type === 'strike') {
      const hid = engine && engine.state.chars[ev.side] ? engine.state.chars[ev.side].id : '';
      const gk = activeGoldKey(ev.side, hid);
      // 大招期间拥有专属本体演出的英雄/金皮禁止被 resolveUltHit 反复重放普攻动作
      if (!(ultBusy && (legendUlt || ['zhaoyun', 'liubei', 'sunquan', 'yinlihua', 'sushi', 'wanhu', 'songyingxing', 'yuefei', 'shexiang', 'xiaochuo', 'octavian', 'hammurabi', 'newton', 'cleopatra', 'ashoka', 'saladin', 'hannibal', 'joan'].includes(hid) || gk === 'mengtian_pharaoh'))) {
        strike(ev.side);
      }
    }
    else if (ev.type === 'shake') shake(ev.kind);
    else if (ev.type === 'toast') toast(ev.text, ev.kind);
    else if (ev.type === 'shieldHit') {
      if (!ctx.goldFx?.playReaction(activeGoldKey(ev.side),ev.side,'shield')) spawnShieldHit(ev.side, !!ev.broken);
    }
    else if (ev.type === 'hareBlock') ctx.goldFx?.playReaction(activeGoldKey(ev.side),ev.side,'guard');
    else if (ev.type === 'counter') {
      counterStrike(ev.side, ev.foe, !!ev.boosted);
    }
    else if (ev.type === 'echoHit') {
      if(activeGoldKey(ev.side)==='mifei_abyss')ctx.audio.playSfxKey('fx_mifei_abyss_hit',.6,.83);
      spawnHeroSpecialFx('mifei-echo', ev.side, ev.foe);
      spawnBurst(ev.foe, false);
      shake('soft');
    }
    else if (ev.type === 'yijiBoom') {
      spawnHeroSpecialFx('guojia', ev.caster || (ev.side === 1 ? 2 : 1), ev.side, { boom: true });
      spawnBurst(ev.side, true);
      shake('hard');
    }
    else if (ev.type === 'gooseVolley') {
      const cnt = Math.min(6, ev.count || 3);
      for (let i = 0; i < cnt; i++) {
        scheduler.schedule(() => {
          spawnHeroSpecialFx('wangzhaojun', ev.side, ev.foe, { volleyIdx: i });
          spawnBurst(ev.foe, i === cnt - 1);
          ctx.audio.play('hit');
          if (i === cnt - 1) shake('soft');
        }, i * 85, `wzj-goose-${ev.side}-${i}`);
      }
    }
    else if (ev.type === 'inkChain') {
      const follow = Math.max(0,(ev.strokes || 1)-1);
      if (activeGoldKey(ev.side)==='wangxizhi_fold') {
        if (follow && !ultBusy) {
          ctx.goldFx?.playAttack('wangxizhi_fold',ev.side,ev.foe,{impact:108,strokes:follow});
          for(let j=0;j<follow;j++) scheduler.schedule(()=>{
            if(engine)ctx.audio.playSfxKey('fx_fold_snap',.53,1.23-.05*j);
          },75+j*108,'fold-'+ev.side+'-'+j);
        }
      } else spawnHeroSpecialFx('wangxizhi-chain', ev.side, ev.foe, { strokes: ev.strokes || 1 });
    }
    else if (ev.type === 'hareAssist') {
      spawnHeroSpecialFx('huamulan-hare', ev.side, ev.foe, { count: ev.count || 1 });
    }
    else if (ev.type === 'sushiDodge') {
      ctx.goldFx?.playReaction(activeGoldKey(ev.side),ev.side,'dodge');
      const fNode = ev.side === 1 ? el.f1 : el.f2;
      fNode.classList.remove('dodge-step', 'hurt');
      void fNode.offsetWidth;
      fNode.classList.add('dodge-step');
      scheduler.schedule(() => fNode.classList.remove('dodge-step'), 520, `dodge-end-${ev.side}`);
      if ((ev.dmg || 0) > 0) {
        const waitMs = Math.max(150, (strikeEndAt[ev.foe] || 0) - Date.now() + 60);
        scheduler.schedule(() => {
          if (!engine) return;
          spawnHeroSpecialFx('sushi-riposte', ev.side, ev.foe);
          ctx.audio.playAttack('sushi',activeSkinId(ev.side,'sushi'));
          spawnBurst(ev.foe, false);
          shake('soft');
        }, waitMs, `sushi-rip-${ev.side}`);
      }
    }
    else if (ev.type === 'xishiDrown') {
      spawnHeroSpecialFx('xishi-drown', ev.owner, ev.victim, { surged: !!ev.surged });
    }
    else if (ev.type === 'drownClear' || ev.type === 'plagueClear') {
      spawnShieldHit(ev.side, true);
    }
    else if (ev.type === 'huatuoPlague') {
      if (ev.source !== 'ult') {
        if (activeGoldKey(ev.owner)==='huatuo_perfume') ctx.goldFx?.playAttack('huatuo_perfume',ev.owner,ev.victim,{sub:'mist'});
        else spawnHeroSpecialFx('huatuo-plague', ev.owner, ev.victim, { stacks: ev.stacks });
      }
    }
    else if (ev.type === 'plagueDetonate') {
      const perfume = activeGoldKey(ev.owner)==='huatuo_perfume';
      const booms = Array.isArray(ev.booms) ? ev.booms : [];
      if (ev.source === 'ult') {
        booms.forEach((b, idx) => {
          scheduler.schedule(() => {
            if (!engine) return;
            ctx.backdrop?.pulseHuatuoMist(ev.victim);
            if (perfume) ctx.goldFx?.playAttack('huatuo_perfume',ev.owner,ev.victim,{sub:'bloom'});
            else ctx.audio.play('dot');
            shake('hard');
            spawnDmg(ev.victim, booms.length > 1 ? `疫毒连爆 ×${idx + 1}` : '疫毒引爆', 'pois');
            if (b.blocked > 0) spawnDmg(ev.victim, `护盾 -${b.blocked}`, 'shieldblk');
            if (b.real > 0) {
              spawnDmg(ev.victim, `-${b.real}`, 'pois');
              hurt(ev.victim);
            }
          }, idx * 260, `ht-boom-${ev.victim}-${idx}-${Date.now() % 1000}`);
        });
        if ((ev.remain || 0) > 0 && engine && engine.state.hp[ev.victim] > 0) {
          scheduler.schedule(() => {
            if (!engine || engine.state.hp[ev.victim] <= 0) return;
            spawnDmg(ev.victim, `疫毒 ${ev.remain}/3`, 'pois');
          }, booms.length * 260 + 80, `ht-rem-${ev.victim}-${Date.now() % 1000}`);
        }
      } else {
        ctx.backdrop?.pulseHuatuoMist(ev.victim);
        if (perfume) ctx.goldFx?.playAttack('huatuo_perfume',ev.owner,ev.victim,{sub:'bloom'});
        shake('soft');
      }
    }
    else if (ev.type === 'fieldUpdate') {
      syncFields();
      if (ev.opened && !el.ready.classList.contains('show')) {
        showDomainBanner(ev.side);
      }
    }
    else if (ev.type === 'wanhuLaunch') {
      const fNode = ev.side === 1 ? el.f1 : el.f2;
      fNode.classList.remove('dodge-step');
      void fNode.offsetWidth;
      fNode.classList.add('dodge-step');
      scheduler.schedule(() => fNode.classList.remove('dodge-step'), 520, `wh-step-${ev.side}`);
      spawnHeroSpecialFx('wanhu-launch', ev.side, ev.side === 1 ? 2 : 1);
      ctx.audio.playAttack('wanhu');
      shake('soft');
    }
    else if (ev.type === 'diaochanBetray' || ev.type === 'charmReflect') {
      const tNode = ev.side === 1 ? el.f1 : el.f2;
      tNode.classList.remove('betray-hit');
      void tNode.offsetWidth;
      tNode.classList.add('betray-hit');
      scheduler.schedule(() => tNode.classList.remove('betray-hit'), 480, `betray-${ev.side}`);
      spawnBurst(ev.side, ev.type === 'diaochanBetray');
      shake('soft');
    }
    else if (ev.type === 'lycheeDeliver') {
      if (!ctx.goldFx?.playReaction(activeGoldKey(ev.side),ev.side,'gift')) spawnBurst(ev.side, false,ev.side);
    }
    else if (ev.type === 'zhaoyunAtkHits') {
      // 赵云普攻 3 连枪：逐枪同步弹出伤害数字、受击震颤、爆花与击中音（严格对齐 3 段龙枪刺出节奏！）
      const list = Array.isArray(ev.hits) ? ev.hits : [];
      list.forEach((h, i) => {
        scheduler.schedule(() => {
          if (!engine) return;
          if (h.blocked > 0) spawnDmg(ev.foe, `护盾 -${h.blocked}`, 'shieldblk');
          if (h.real > 0) {
            spawnDmg(ev.foe, `-${h.real}`, 'hit');
            hurt(ev.foe);
          }
          if (i > 0) {
            spawnBurst(ev.foe, i === list.length - 1, ev.side);
            ctx.audio.play('hit');
          }
        }, i * 120, `zy-hit-${ev.side}-${i}-${Date.now() % 1000}`);
      });
    }
    else if (ev.type === 'zhaoyunSlam') {
      const fNode = ev.foe === 1 ? el.f1 : el.f2;
      fNode.classList.remove('airborne-lift', 'airborne-float', 'airborne-slam');
      void fNode.offsetWidth;
      fNode.classList.add('airborne-slam');
      scheduler.schedule(() => fNode.classList.remove('airborne-slam'), 460, `zy-slam-${ev.foe}`);
      spawnBurst(ev.foe, true, ev.side);
      shake('hard');
    }
    else if (ev.type === 'liubeiSword') {
      // 大招阶段已由 Canvas 2D 高清编排四连包夹剑浪，普攻阶段由本事件按实际随机的仁/义剑播放正面+绕背高清月牙剑气与同步伤害数字！
      if (ev.ult) return;
      const dst = fighterCenter(ev.foe);
      const dir = ev.side === 1 ? 1 : -1;
      const isRen = !!ev.isRen;
      const boosted = (ev.oppStacks || 0) > 0;
      const isSecond = (ev.hitIndex || 0) % 2 === 1;
      const delay = isSecond ? 165 : 0;
      const sdir = isSecond ? -dir : dir;
      scheduler.schedule(() => {
        if (!engine) return;
        spawnSpriteFx(atkVfxImg(isRen ? 'liubei_ren' : 'liubei_yi'), dst, {
          w: boosted ? 390 : 330,
          sx: -190 * sdir, sy: isSecond ? 22 : -26,
          ex: 34 * sdir, ey: isSecond ? -10 : 8,
          ex2: 135 * sdir, ey2: isSecond ? -24 : 18,
          rot: (isSecond ? -14 : 14) * sdir,
          rot2: (isSecond ? -4 : 6) * sdir,
          sc0: 0.56, sc1: boosted ? 1.22 : 1.10, sc2: boosted ? 1.34 : 1.22,
          flip: sdir < 0, dur: 380,
          glow: isRen ? 'rgba(45, 212, 191, 0.96)' : 'rgba(251, 191, 36, 0.96)',
        });
        if (ev.blocked > 0) spawnDmg(ev.foe, `护盾 -${ev.blocked}`, 'shieldblk');
        if (ev.real > 0) {
          spawnDmg(ev.foe, boosted ? `-${ev.real} 破印!` : `-${ev.real}`, boosted ? 'crit' : 'hit');
          hurt(ev.foe);
        }
        if (ev.markNow > 0) {
          spawnDmg(ev.foe, isRen ? `仁印 ${ev.markNow}` : `义印 ${ev.markNow}`, isRen ? 'guard' : 'mtm');
        }
        if (isSecond) {
          spawnBurst(ev.foe, boosted, ev.side);
          ctx.audio.play('hit');
        }
      }, delay, `lb-sw-${ev.side}-${ev.hitIndex || 0}-${Date.now() % 1000}`);
    }
    else if (ev.type === 'butterflySummon') {
      const fNode = ev.side === 1 ? el.f1 : el.f2;
      const foe = ev.foe || (ev.side === 1 ? 2 : 1);
      const isUltSummon = ev.reason === 'ult';
      const isSeraph = activeGoldKey(ev.side) === 'yinlihua_seraph';
      const srcPos = fighterCenter(ev.side);
      const dstPos = fighterCenter(foe);
      const d = ev.side === 1 ? 1 : -1;
      const slots = [
        { ox: -130, oy: -113 },
        { ox: 130,  oy: -105 },
        { ox: -144, oy: 73 },
        { ox: 144,  oy: 81 },
      ];
      if (!isUltSummon) {
        const slotIdx = Math.max(0, Math.min(3, (ev.count || 1) - 1));
        if (isSeraph) {
          // 星翼机蝶普攻唤蝶：中场光翼高速斜掠 + 量子跃迁门空降布阵 + 瞬闪回位！
          fNode.classList.remove('strike-yinlihua', 'strike-yinlihua-seraph', 'yinlihua-seraph-cmd', 'strike-xishi');
          void fNode.offsetWidth;
          fNode.classList.add('strike-yinlihua-seraph');
          scheduler.schedule(() => fNode.classList.remove('strike-yinlihua-seraph'), 940, `ylh-cast-${ev.side}`);
          ctx.goldFx?.playAttack('yinlihua_seraph', ev.side, foe, { sub: 'summon', slotIdx });
          scheduler.schedule(() => {
            if (!engine) return;
            syncOrbitButterflies();
          }, 340, `ylh-lock-${ev.side}-${Date.now() % 1000}`);
          ctx.audio.playAttack('yinlihua', 'seraph');
        } else {
          // 原皮普攻唤蝶：阴丽华明显凌空挥袖 + 掌前星芒法环 + 高亮幽蝶带 3 颗星尘拖尾弧线直扑敌侧 + 锁定框咔哒落位！
          fNode.classList.remove('strike-yinlihua', 'strike-xishi');
          void fNode.offsetWidth;
          fNode.classList.add('strike-yinlihua');
          scheduler.schedule(() => fNode.classList.remove('strike-yinlihua'), 740, `ylh-cast-${ev.side}`);

          const castRing = document.createElement('div');
          castRing.className = 'bf-cast-ring';
          castRing.style.left = `${srcPos.x + 56 * d}px`;
          castRing.style.top = `${srcPos.y - 22}px`;
          el.fx.appendChild(castRing);
          setTimeout(() => castRing.remove(), 500);

          const slot = slots[slotIdx];
          const sx = (srcPos.x - dstPos.x) + 58 * d;
          const sy = (srcPos.y - dstPos.y) - 26;
          // 飞行星尘尾迹（3 颗沿高弧线追踪，让玩家一眼看见幽蝶从阴丽华飞往敌人！）
          for (let t = 0; t < 3; t++) {
            const tr = document.createElement('div');
            tr.className = 'bf-deploy-trail';
            tr.style.left = `${dstPos.x}px`;
            tr.style.top = `${dstPos.y}px`;
            tr.style.setProperty('--sx', `${Math.round(sx)}px`);
            tr.style.setProperty('--sy', `${Math.round(sy)}px`);
            tr.style.setProperty('--mx', `${Math.round((sx + slot.ox) * 0.5)}px`);
            tr.style.setProperty('--my', `${Math.round(Math.min(sy, slot.oy) - 125)}px`);
            tr.style.setProperty('--ex', `${slot.ox}px`);
            tr.style.setProperty('--ey', `${slot.oy}px`);
            tr.style.animationDelay = `${t * 48}ms`;
            el.fx.appendChild(tr);
            setTimeout(() => tr.remove(), 540 + t * 48);
          }
          // 高亮幽蝶本体飞向敌方对应槽位
          spawnSpriteFx(atkVfxImg('yinlihua_butterfly'), dstPos, {
            w: 78,
            sx, sy,
            ex: slot.ox, ey: slot.oy,
            ex2: slot.ox, ey2: slot.oy,
            rot: -12 * d, rot2: 6 * d,
            sc0: 0.72, sc1: 1.12, sc2: 0.62,
            flip: d < 0, dur: 420,
            glow: 'rgba(196, 181, 253, 1)',
          });
          // 抵达敌侧槽位瞬间炸开金色菱形锁定环！
          scheduler.schedule(() => {
            if (!engine) return;
            const lk = document.createElement('div');
            lk.className = 'bf-lock-ring';
            lk.style.left = `${dstPos.x + slot.ox}px`;
            lk.style.top = `${dstPos.y + slot.oy}px`;
            el.fx.appendChild(lk);
            setTimeout(() => lk.remove(), 420);
            syncOrbitButterflies();
          }, 320, `ylh-lock-${ev.side}-${Date.now() % 1000}`);
          ctx.audio.playAttack('yinlihua');
        }
      } else {
        // 大招召唤已由 Canvas 演完 3 蝶弧线部署，直接点亮常驻浮游炮（原皮附加 DOM 锁定框，星翼机蝶已由 Canvas 绘制六边形锁定阵）
        syncOrbitButterflies();
        if (!isSeraph) {
          const cntNow = Math.max(1, Math.min(4, ev.count || 3));
          for (let i = 0; i < cntNow; i++) {
            const slot = slots[i];
            const lk = document.createElement('div');
            lk.className = 'bf-lock-ring';
            lk.style.left = `${dstPos.x + slot.ox}px`;
            lk.style.top = `${dstPos.y + slot.oy}px`;
            el.fx.appendChild(lk);
            setTimeout(() => lk.remove(), 420);
          }
        }
      }
    }
    else if (ev.type === 'butterflyBeam') {
      // 若本次召唤同时触发齐射，先等新幽蝶飞到敌人身旁锁定（350ms）再开火；敌方答错惩戒或大招高潮则立刻开火！
      const baseWait = ev.reason === 'summon' ? 350 : 40;
      const dly = baseWait + (ev.volleyIndex || 0) * 430;
      scheduler.schedule(() => {
        if (!engine) return;
        spawnHeroSpecialFx('yinlihua-beam', ev.side, ev.foe, {
          count: ev.count || 1,
          dmg: ev.dmg || 0,
          shots: ev.shots || null,
        });
      }, dly, `ylh-beam-${ev.side}-${ev.volleyIndex || 0}-${Date.now() % 1000}`);
    }
    else if (ev.type === 'constructUpdate') {
      syncConstructPuppet();
    }
    else if (ev.type === 'constructRepair') {
      const fNode = ev.side === 1 ? el.f1 : el.f2;
      fNode.classList.remove('strike-songyingxing');
      void fNode.offsetWidth;
      fNode.classList.add('strike-songyingxing');
      scheduler.schedule(() => fNode.classList.remove('strike-songyingxing'), 660, `syx-rep-${ev.side}`);
      if(toyCompanion(ev.side))toyAction(ev.side,'stitch');
      else {
        ctx.audio.playSfxKey('clock_tick', 1.15, 1.22);
        scheduler.schedule(() => {
          if (!engine) return;
          ctx.audio.playSfxKey('shield_clang', 0.86, 1.56);
        }, 190, `syx-wrench1-${ev.side}`);
        scheduler.schedule(() => {
          if (!engine) return;
          ctx.audio.playSfxKey('shield_clang', 0.92, 1.72);
          ctx.audio.playSfxKey('ui_chime', 1.12, 1.22);
        }, 360, `syx-wrench2-${ev.side}`);
        spawnConstructRepairFx(ev.side, !!ev.rebuilt);
      }
      const existingPup = getConstructPuppetNode(ev.side);
      if (ev.rebuilt && existingPup) {
        // 散架重修演出：第 1 记扳手敲在散架木堆上抖动火花 -> 265ms 瞬间拼装弹起复原为完好木傀！
        existingPup.dataset.rebuilding = '1';
        existingPup.classList.remove('puppet-repair', 'puppet-rebuild', 'puppet-repair-wreck');
        void existingPup.offsetWidth;
        existingPup.classList.add('puppet-repair-wreck');
        scheduler.schedule(() => {
          if (!engine) return;
          const pNow = getConstructPuppetNode(ev.side);
          if (pNow) {
            delete pNow.dataset.rebuilding;
            pNow.classList.remove('puppet-repair-wreck');
          }
          syncConstructPuppet();
          const pAfter = getConstructPuppetNode(ev.side);
          if (pAfter) {
            pAfter.classList.remove('puppet-repair', 'puppet-rebuild');
            void pAfter.offsetWidth;
            pAfter.classList.add('puppet-rebuild');
            scheduler.schedule(() => pAfter.classList.remove('puppet-rebuild'), 520, `syx-pup-rep-${ev.side}`);
          }
        }, 265, `syx-rebuild-snap-${ev.side}`);
      } else {
        syncConstructPuppet();
        const pup = getConstructPuppetNode(ev.side);
        if (pup) {
          const animCls = ev.rebuilt ? 'puppet-rebuild' : 'puppet-repair';
          pup.classList.remove('puppet-repair', 'puppet-rebuild');
          void pup.offsetWidth;
          pup.classList.add(animCls);
          scheduler.schedule(() => pup.classList.remove('puppet-repair', 'puppet-rebuild'), 600, `syx-pup-rep-${ev.side}`);
        }
      }
    }
    else if (ev.type === 'constructAttack') {
      // 修理完成后再由天工木傀蓄劲跃起高空抛物线猛砸敌人！答错后则短暂回弹即起跳！
      const delay = ev.reason === 'repair' ? 560 : 150;
      scheduler.schedule(() => {
        if (!engine) return;
        syncConstructPuppet();
        const pup = getConstructPuppetNode(ev.side);
        if (pup) {
          pup.classList.remove('puppet-leap-slam', 'puppet-repair', 'puppet-rebuild', 'puppet-hit');
          void pup.offsetWidth;
          pup.classList.add('puppet-leap-slam');
          scheduler.schedule(() => pup.classList.remove('puppet-leap-slam'), 800, `syx-leap-${ev.side}`);
        }
        // 起跳弹簧气浪圈
        if(!toyCompanion(ev.side))spawnConstructJumpRing(ev.side);
        ctx.audio.playAttack('songyingxing',activeSkinId(ev.side,'songyingxing'));
        if(toyCompanion(ev.side))ctx.goldFx?.playAttack('songyingxing_toy',ev.side,ev.foe,{impact:445});
        // 精确对齐高空跃起砸地帧（780ms * 58% ≈ 450ms）引爆重砸冲击波与同步伤害数字！
        scheduler.schedule(() => {
          if (!engine) return;
          if(!toyCompanion(ev.side))spawnConstructSlamFx(ev.side, ev.foe);
          if ((ev.constructAbsorbed || 0) > 0) {
            spawnDmg(ev.foe, `木傀承伤 -${ev.constructAbsorbed}`, 'shieldblk');
          } else if ((ev.blocked || 0) > 0) {
            spawnDmg(ev.foe, `护盾 -${ev.blocked}`, 'shieldblk');
          }
          if ((ev.real || 0) > 0) {
            spawnDmg(ev.foe, `-${ev.real}`, 'hit');
            hurt(ev.foe);
          }
          spawnBurst(ev.foe, true, ev.side);
          shake('hard');
        }, 445, `syx-atk-hit-${ev.side}-${Date.now() % 1000}`);
      }, delay, `syx-atk-${ev.side}-${Date.now() % 1000}`);
    }
    else if (ev.type === 'constructHit') {
      const pup = getConstructPuppetNode(ev.side);
      if (pup && !pup.classList.contains('puppet-leap-slam')) {
        pup.classList.remove('puppet-hit');
        void pup.offsetWidth;
        pup.classList.add('puppet-hit');
        scheduler.schedule(() => pup.classList.remove('puppet-hit'), 380, `syx-phit-${ev.side}`);
      }
      if(!toyCompanion(ev.side))ctx.audio.playSfxKey('wood_hit', 1.25, 0.96);
      if (ev.broke) {
        spawnConstructShatter(ev.side, false);
        shake('hard');
      }
      syncConstructPuppet();
    }
    else if (ev.type === 'constructBreak') {
      spawnConstructShatter(ev.side, ev.reason === 'ult');
      shake('hard');
      syncConstructPuppet();
    }
    else if (ev.type === 'guUpdate' || ev.type === 'guRecall') {
      syncShexiangGu();
    }
    else if (ev.type === 'guDrain') {
      syncShexiangGu();
      const targetNode = ev.target === 1 ? el.f1 : el.f2;
      const guEl = targetNode?.querySelector('.sx-gu-wrap');
      if (guEl) {
        guEl.classList.remove('gu-bite');
        void guEl.offsetWidth;
        guEl.classList.add('gu-bite');
        scheduler.schedule(() => guEl.classList.remove('gu-bite'), 460, `sx-bite-${ev.target}`);
      }
      if(activeGoldKey(ev.owner)==='shexiang_silk'){
        ctx.goldFx?.playAttack('shexiang_silk',ev.owner,ev.target,{sub:'drain'});
        ctx.audio.playSfxKey('fx_shexiang_silk_hit',.51,1.23);
      }else{
        ctx.audio.playSfxKey('snake_venom', 0.62, 1.24);
        ctx.audio.playSfxKey('ui_chime', 0.72, 1.32);
      }
    }
    else if (ev.type === 'falconDeploy') {
      syncBackdrop();
    }
    else if (ev.type === 'falconSwoop') {
      ctx.backdrop?.triggerFalconDive(ev.owner, ev.target);
      ctx.audio.playSfxKey('eagle_call', 0.86, 1.16);
      ctx.audio.playSfxKey('dagger_whoosh', 0.92, 1.22);
      scheduler.schedule(() => {
        if (!engine) return;
        const slowSec = (engine.state.chars[ev.owner]?.pas?.xiaochuo?.slowSec) || 6;
        const why = ev.reason === 'slow' ? `迟疑>${slowSec}s · 海东青` : '答错 · 海东青';
        if ((ev.blocked || 0) > 0) {
          spawnDmg(ev.target, `${why} 护盾-${ev.blocked}`, 'shieldblk');
        }
        if ((ev.real || 0) > 0) {
          spawnDmg(ev.target, `${why} -${ev.real}`, 'hit');
          hurt(ev.target);
        }
        if (!ev.reversed && ev.prey > 0) {
          spawnDmg(ev.target, `猎物 ×${ev.prey}`, 'anni');
        }
        spawnBurst(ev.target, false, ev.owner);
        ctx.audio.playSfxKey('sword_strike', 0.92, 1.18);
        shake('soft');
      }, 220, `xc-peck-${ev.target}-${Date.now() % 1000}`);
    }
    else if (ev.type === 'octavianFlag') {
      syncBackdrop();
      if ((ev.delta || 0) > 0) {
        ctx.backdrop?.pulseOctavianFlag(ev.side);
      }
    }
    else if (ev.type === 'octavianTriumph') {
      ctx.backdrop?.triggerOctavianTriumph(ev.side);
      ctx.audio.playSfxKey('war_drum', 1.18, 1.02);
      ctx.audio.playSfxKey('gong_hit', 1.10, 1.08);
      spawnBurst(ev.foe, true, ev.side);
      shake('hard');
    }
    else if (ev.type === 'hammurabiDebt') {
      ctx.backdrop?.pulseHammurabiStele(ev.side);
      syncBackdrop();
    }
    else if (ev.type === 'newtonMass') {
      syncBackdrop();
      ctx.audio.playSfxKey('ui_chime', 0.85, 1.24);
    }
    else if (ev.type === 'snakeUpdate') {
      syncBackdrop();
    }
    else if (ev.type === 'snakeTransfer') {
      ctx.backdrop?.triggerSnakeTransfer(ev.owner, ev.from, ev.to);
      ctx.audio.playSfxKey('wind_swoosh', 0.86, 1.32);
      ctx.audio.playSfxKey('snake_venom', 0.72, 1.18);
    }
    else if (ev.type === 'snakeBite') {
      ctx.backdrop?.triggerSnakeBite(ev.owner, ev.host);
      ctx.audio.playSfxKey('snake_venom', 1.18, 0.96);
      spawnBurst(ev.host, true, ev.owner);
      shake('hard');
    }
    else if (ev.type === 'ashokaPillar') {
      syncBackdrop();
      if (ev.reason !== 'start' && (ev.pillars || 0) > 0) {
        ctx.audio.playSfxKey('war_drum', 0.88, 1.04);
      }
    }
    else if (ev.type === 'ashokaEnlighten') {
      ctx.backdrop?.triggerAshokaEnlighten(ev.side);
      syncBackdrop();
      ctx.audio.playSfxKey('gong_hit', 1.24, 1.02);
      ctx.audio.playSfxKey('ui_chime', 1.05, 1.16);
      if (el.domainBanner && el.domainSub) {
        const who = engine?.state?.chars?.[ev.side]?.name || '阿育王';
        el.domainBanner.querySelector('.db-title').textContent = '皈依正法';
        el.domainSub.textContent = `${who} · 三柱大成 · 圣王降世`;
        el.domainBanner.classList.remove('show', 'gold', 'huatuo', 'newton', 'dual', 'ashoka', 'perfume');
        void el.domainBanner.offsetWidth;
        el.domainBanner.classList.add('show', 'ashoka');
        scheduler.schedule(() => {
          el.domainBanner?.classList.remove('show', 'ashoka');
          const tEl = el.domainBanner?.querySelector('.db-title');
          if (tEl) tEl.textContent = '领域展开';
        }, 1650, 'ashoka-enlighten-banner');
      }
      shake('soft');
    }
    else if (ev.type === 'poiseUpdate') {
      syncPoiseBars();
    }
    else if (ev.type === 'poiseBreak') {
      syncPoiseBars();
      spawnHeroSpecialFx('saladin-shatter', ev.owner, ev.target);
      ctx.audio.playSfxKey('shield_clang', 1.32, 0.76);
      ctx.audio.playSfxKey('metal_explosion', 1.12, 1.06);
      spawnBurst(ev.target, true, ev.owner);
      shake('hard');
    }
    else if (ev.type === 'elephantUpdate' || ev.type === 'elephantDeploy') {
      syncBackdrop();
      if (ev.type === 'elephantDeploy') {
        ctx.audio.playSfxKey('war_drum', 0.92, 0.88);
      }
    }
    else if (ev.type === 'elephantStampede') {
      ctx.backdrop?.triggerElephantWave(ev.side, ev.foe, ev.count || 1);
      ctx.audio.playSfxKey('big_impact', 1.08, 0.92);
      const list = Array.isArray(ev.hits) ? ev.hits : [];
      list.forEach((h, i) => {
        scheduler.schedule(() => {
          if (!engine) return;
          if (h.blocked > 0) spawnDmg(ev.foe, `护盾 -${h.blocked}`, 'shieldblk');
          if (h.real > 0) {
            spawnDmg(ev.foe, `象踏 -${h.real}`, 'hit');
            hurt(ev.foe);
          }
          spawnBurst(ev.foe, i === list.length - 1, ev.side);
          shake('soft');
        }, 310 + i * 155, `han-st-${ev.side}-${i}-${Date.now() % 1000}`);
      });
    }
    else if (ev.type === 'joanFinalStand') {
      syncJoanFinalStandUI();
      if (ev.active) {
        ctx.audio.playSfxKey('gong_hit', 1.25, 1.06);
        ctx.audio.playSfxKey('fire_whoosh', 1.08, 0.96);
        if (el.joanIntroBanner) {
          if (el.joanIntroKicker) {
            const jName = engine?.state?.chars?.[ev.side]?.name || '贞德';
            el.joanIntroKicker.textContent = `${jName} · 圣女绝境 · 圣火不灭`;
          }
          el.joanIntroBanner.classList.remove('show');
          void el.joanIntroBanner.offsetWidth;
          el.joanIntroBanner.classList.add('show');
          scheduler.schedule(() => el.joanIntroBanner?.classList.remove('show'), 1550, 'joan-intro');
        }
        shake('hard');
      }
    }
    else if (ev.type === 'joanRevive') {
      syncJoanFinalStandUI();
      spawnHeroSpecialFx('joan', ev.side, ev.foe);
      ctx.audio.playSfxKey('fire_whoosh', 1.24, 1.06);
      ctx.audio.playSfxKey('crowd_win', 0.90, 1.08);
      spawnBurst(ev.foe, true, ev.side);
      shake('hard');
    }
    else if (ev.type === 'formChange') {
      const fKey = ev.form === 'captive' ? 'captive' : (ev.form === 'blue' ? 'blue' : '');
      applyFighterForm(ev.side, fKey);
      if(ev.form==='normal' && activeGoldKey(ev.side)==='goujian_ruin'){
        ctx.goldFx?.playAttack('goujian_ruin',ev.side,3-ev.side,{sub:'awaken',impact:389});
        ctx.audio.playSfxKey('fx_ruin_break',.92);
      }
      if (ev.form === 'normal' || ev.form === 'blue') {
        spawnBurst(ev.side, true);
        shake('soft');
      }
    }
    else if (ev.type === 'anniFlash') {
      el.stage.classList.remove('anniHit');
      void el.stage.offsetWidth;
      el.stage.classList.add('anniHit');
      spawnAnniSlash(ev.side || 2);
      scheduler.schedule(() => el.stage.classList.remove('anniHit'), 760, 'anni');
    }
  }

  /* ---------------- HUD 渲染 ---------------- */

  function buildOptions() {
    el.opts.innerHTML = 'ABCD'.split('').map((L, i) =>
      `<div class="opt" data-i="${i}"><span class="lb">${L}</span><span class="txt"></span></div>`).join('');
  }

  function buildDots() {
    const mk = (p) => {
      const cap = engine ? engine.ultCap(p) : (ctx.cfg.mode === 'endless' ? ENDLESS_RULES.ultAt + 3 : ctx.cfg.ultAt);
      const need = engine ? engine.ultNeed(p) : (ctx.cfg.mode === 'endless' ? ENDLESS_RULES.ultAt : ctx.cfg.ultAt);
      return Array.from({ length: Math.max(1, cap) }, (_, i) =>
        `<i class="dot${i >= need ? ' over' : ''}"></i>`).join('');
    };
    el.dots1.innerHTML = mk(1);
    el.dots2.innerHTML = mk(2);
  }

  function applyFighterForm(side, form = '') {
    if (!engine) return;
    const c = engine.state.chars[side];
    if (!c) return;
    const sk = activeSkinId(side, c.id);
    const node = side === 1 ? el.f1 : el.f2;
    node.innerHTML = charImgHtml(c, sk, form);
    node.classList.toggle('captive-form', form === 'captive');
    node.classList.toggle('moxi-blue-aura', form === 'blue');
  }

  function applyChars() {
    if (!engine) return;
    const c1 = engine.state.chars[1];
    const c2 = engine.state.chars[2];
    const s1 = activeSkinId(1, c1.id);
    const s2 = activeSkinId(2, c2.id);
    const form1 = (engine.state.captive[1] || 0) > 0 ? 'captive' : ((engine.state.moxiBlue[1] || 0) > 0 ? 'blue' : '');
    const form2 = (engine.state.captive[2] || 0) > 0 ? 'captive' : ((engine.state.moxiBlue[2] || 0) > 0 ? 'blue' : '');
    el.f1.innerHTML = charImgHtml(c1, s1, form1);
    el.f2.innerHTML = charImgHtml(c2, s2, form2);
    el.f1.classList.toggle('captive-form', form1 === 'captive');
    el.f2.classList.toggle('captive-form', form2 === 'captive');
    el.f1.classList.toggle('moxi-blue-aura', form1 === 'blue');
    el.f2.classList.toggle('moxi-blue-aura', form2 === 'blue');
    $('#port1').innerHTML = portraitImgHtml(c1, s1);
    $('#port2').innerHTML = portraitImgHtml(c2, s2);
    $('#name1').textContent = c1.name;
    $('#name2').textContent = c2.name;
    $('#padLabel1').textContent = padLabel(1, c1.name);
    $('#padLabel2').textContent = padLabel(2, c2.name);
  }

  /**
   * 标准竞技游戏血条+护盾+湮灭斩杀线联合渲染：
   * - 护盾满高紧接当前血条末尾向外延伸；
   * - 当 血量+护盾 > 最大生命 时，按 total = hp + shield 同比例缩放，无缝拼接成 100% 有效血量条，
   *   同时按同一比例缩放湮灭斩杀线，保证斩杀红紫线在像素上永远严格对准真实血量阈值！
   */
  function paintVitalBar({ fill, ghost, shield, anni, side, hp, maxHp, isRight = false }) {
    if (!engine || !fill) return;
    const mx = Math.max(1, maxHp || 1);
    const curHp = Math.max(0, hp || 0);
    const sh = Math.max(0, Math.round(engine.state.shield[side] || 0));
    const scaleMax = Math.max(mx, curHp + sh);

    const hpPct = clamp((curHp / scaleMax) * 100, 0, 100);
    const shPct = sh > 0 ? clamp((sh / scaleMax) * 100, 0, Math.max(0, 100 - hpPct)) : 0;

    fill.style.width = `${hpPct}%`;
    if (ghost) ghost.style.width = `${hpPct}%`;

    const bar = fill.closest('.hpbar');
    if (shield) {
      shield.style.width = `${shPct}%`;
      if (isRight) {
        shield.style.left = 'auto';
        shield.style.right = `${hpPct}%`;
      } else {
        shield.style.left = `${hpPct}%`;
        shield.style.right = 'auto';
      }
      shield.classList.toggle('on', shPct > 0);
    }
    if (bar) {
      bar.classList.toggle('guarded', sh > 0);
      bar.classList.toggle('over-shield', curHp + sh > mx);
    }

    const anniRatio = engine.anniLine(side);
    const anniPct = anniRatio > 0 ? clamp(((mx * anniRatio) / scaleMax) * 100, 0, 100) : 0;
    if (anni) {
      anni.style.width = `${anniPct}%`;
      anni.classList.toggle('on', anniPct > 0);
    }
    if (bar) {
      const nearExec = curHp > 0 && anniRatio > 0 && ((curHp / mx) - anniRatio) <= 0.15;
      bar.classList.toggle('anni-active', anniPct > 0);
      bar.classList.toggle('anni-near', nearExec);
    }
  }

  function clearShield(node) {
    if (!node) return;
    node.style.width = '0%';
    node.style.left = '';
    node.style.right = '';
    node.classList.remove('on');
    node.closest('.hpbar')?.classList.remove('guarded', 'over-shield', 'anni-active', 'anni-near');
  }

  function paintBuffs() {
    if (!engine) return;
    const S = engine.state;
    const mk = (side) => {
      const out = [];
      const ps = engine.pasOf(side, true);
      const isSil = (S.silence[side] || 0) > 0;
      if (ps) {
        let ptxt = `被动 · ${escHtml(ps.n)}`;
        if (ps.firstMissGrace) ptxt += S.firstMissGrace[side] > 0 ? `（余 ${S.firstMissGrace[side]} 层）` : '（已耗尽）';
        if (ps.firstFatalHold) ptxt += !S.fatalUsed[side] ? '（可用）' : '（已觉醒）';
        out.push(`<span class="bf pas${isSil ? ' silenced' : ''}">${ptxt}${isSil ? '<i class="seal-x">封</i>' : ''}</span>`);
      }
      if (isSil) out.push(`<span class="bf sil">静默 ${S.silence[side]} · 封被动</span>`);
      if (S.immune[side] > 0) out.push('<span class="bf imm">免疫</span>');
      if (S.shield[side] > 0) {
        const shv = Math.round(S.shield[side]);
        out.push(`<span class="bf sh">护盾 ${shv} 层${shv >= SHIELD_CAP ? ' · 满' : ''}</span>`);
      }
      if (S.tough[side] > 0) out.push(`<span class="bf tough">坚韧 ${S.tough[side]}</span>`);
      if (S.freeze[side] > 0) out.push(`<span class="bf freeze">冻结 ${S.freeze[side]} · 无法行动</span>`);
      if (S.stun[side] > 0) out.push(`<span class="bf para">眩晕 ${S.stun[side]} · 无法行动</span>`);
      if (S.counter[side] > 0) out.push(`<span class="bf counter">墨守 ${S.counter[side]}回合 · 100%反击</span>`);
      if (S.captive[side] > 0) out.push('<span class="bf captive">俘虏形态 · 减伤30%</span>');
      if (S.endure[side] > 0) out.push(`<span class="bf up">隐忍 ${S.endure[side]} · 攻+${Math.round(S.endure[side] * RATES.endureStep * 100)}%</span>`);
      if (S.fatalBoost[side] > 0) out.push(`<span class="bf up">天命维新 · 攻+${Math.round(S.fatalBoost[side] * 100)}%</span>`);
      if (S.para[side] > 0) out.push(`<span class="bf para">麻痹 ${S.para[side]}</span>`);
      if (S.weak[side] > 0) out.push(`<span class="bf weak">虚弱 ${S.weak[side]}</span>`);
      if (S.vuln[side] > 0) out.push(`<span class="bf vuln">易伤 ${S.vuln[side]}</span>`);
      if (S.anni[side] > 0) out.push(`<span class="bf anni">湮灭 ${S.anni[side]} · 斩&lt;${Math.round(RATES.anni * S.anni[side] * 100)}%</span>`);
      if (S.burn[side] > 0) out.push(`<span class="bf burn">灼烧 ${S.burn[side]} · -${Math.round(RATES.burn * S.burn[side] * 100)}%</span>`);
      if (S.poison[side] > 0) out.push(`<span class="bf pois">剧毒 ${S.poison[side]} · -${Math.round(RATES.poison * S.poison[side] * 100)}%/行动</span>`);
      if (S.momentum[side] > 0) out.push(`<span class="bf mtm">气势 ${S.momentum[side]} · +${Math.round(S.momentum[side] * RATES.momentum * 100)}%暴击</span>`);
      if (S.thorns[side] > 0) out.push(`<span class="bf thn">荆棘 ${S.thorns[side]} · 反 ${Math.round(RATES.thorns * 100)}%</span>`);
      if (S.lance[side] > 0) out.push(`<span class="bf lance">三连刺就绪 ×${S.lance[side]}</span>`);
      if (S.focus[side] > 0) out.push(`<span class="bf focus">蓄力 ${S.focus[side]} · 绝招+${Math.round(S.focus[side] * RATES.focusStep * 100)}%</span>`);
      if (S.yinyang[side] > 0) out.push(`<span class="bf yy">阴阳反转 ${S.yinyang[side]} · 出手归零 / 禁绝招</span>`);
      if (S.atkUp[side] > 0) out.push(`<span class="bf up">巨化 ${S.atkUp[side]}</span>`);
      if (S.dmgStack[side] > 0) {
        const step = (ps && ps.dmgStackStep) ? Math.round(ps.dmgStackStep * 100) : 20;
        out.push(`<span class="bf up">兵势 ${S.dmgStack[side]} · +${S.dmgStack[side] * step}%</span>`);
      }
      if (S.atkPct[side] > 0) out.push(`<span class="bf up">攻强 +${Math.round(S.atkPct[side] * RATES.atkPctStep * 100)}%</span>`);
      if ((S.toughAtk[side] || 0) > 0) {
        out.push(`<span class="bf up">长城攻势 +${Math.round(S.toughAtk[side] * (RATES.toughAtkStep || 0.20) * 100)}%</span>`);
      }
      if ((S.reform[side] || 0) > 0) {
        const desc = ['', '能耗-1 减伤35%', '伤+25% 暴+25%', '伤+50% 暴+50% 吸25%'][S.reform[side]] || '';
        out.push(`<span class="bf up">新政 ${S.reform[side]}阶 · ${desc}</span>`);
      }
      if ((S.yiji[side] || 0) > 0) out.push(`<span class="bf anni">遗计 ${S.yiji[side]}回合 · 错答双倍爆</span>`);
      if ((S.flood[side] || 0) > 0) out.push(`<span class="bf freeze">洪势 ${Math.round(S.flood[side])}</span>`);
      if ((S.echoDmg[side] || 0) > 0) out.push(`<span class="bf freeze">水影 ${Math.round(S.echoDmg[side])} · 下回合重演</span>`);
      if ((S.ledger[side] || 0) > 0) out.push(`<span class="bf vuln">录卷 ${Math.round(S.ledger[side])}</span>`);
      if ((S.frenzy[side] || 0) > 0) {
        out.push(`<span class="bf mtm">狂奏 ${S.frenzy[side]}次 · 普攻+3雁</span>`);
      } else if (ps && ps.gooseHunter && !isSil) {
        const fc = S.feather[side] || 0;
        const max = ps.gooseHunter.max || 4;
        out.push(`<span class="bf imm">雁羽 ${fc}/${max}</span>`);
      }
      if ((S.hare[side] || 0) > 0) out.push(`<span class="bf freeze">灵兔 ${S.hare[side]}/2 · 追击/挡伤</span>`);
      if ((S.usurp[side] || 0) > 0) out.push(`<span class="bf mtm">篡攻 ${S.usurp[side]} · 窃+${Math.round(S.usurp[side] * RATES.usurpStep * 100)}%</span>`);
      if ((S.silk[side] || 0) > 0) out.push(`<span class="bf anni">裂帛 ${S.silk[side]}层</span>`);
      if (S.chars[side] && S.chars[side].id === 'moxi') {
        out.push((S.moxiBlue[side] || 0) > 0
          ? '<span class="bf freeze">幽帛 · 蓝态 (裂帛追伤回血)</span>'
          : '<span class="bf anni">绯帛 · 红态 (普攻+30%叠裂帛)</span>');
      }
      if ((S.dodge[side] || 0) > 0) {
        out.push('<span class="bf imm">身轻 · 闪避普攻</span>');
      } else if (ps && ps.rainDodge && !isSil) {
        out.push(`<span class="bf tough">一蓑烟雨 ${S.rainHit[side] || 0}/${ps.rainDodge.everyHits || 3}</span>`);
      }
      if ((S.fieldXishi[side] || 0) > 0) {
        const sg = S.fieldSurge[side] || 0;
        out.push(sg > 0
          ? `<span class="bf focus">浣纱渊 · 潮涌3倍 ×${sg}</span>`
          : '<span class="bf freeze">浣纱渊 · 领域展开</span>');
      }
      if ((S.fieldHuatuo[side] || 0) > 0) {
        out.push('<span class="bf '+(activeGoldKey(side)==='huatuo_perfume'?'fragrance':'pois')+'">青囊瘴 · 领域展开</span>');
      }
      if ((S.drown[side] || 0) > 0) {
        out.push(`<span class="bf anni">沉溺 ${S.drown[side]}层 · -${S.drown[side]}/行动 (开大清除)</span>`);
      }
      if ((S.starCharge[side] || 0) > 0) {
        out.push(`<span class="bf mtm">四十七箭 · 蓄能 +${S.starCharge[side]}</span>`);
      }
      if ((S.plague[side] || 0) > 0) {
        const nPl = S.plague[side];
        const redPct = Math.min(100, Math.round(nPl * (RATES.plagueHealReduce || 0.35) * 100));
        out.push(`<span class="bf pois">疫毒 ${nPl}/3 · 满3爆${RATES.plagueDetonateDmg || 18} / 回复-${redPct}%</span>`);
      }
      if ((S.charm[side] || 0) > 0) {
        out.push(`<span class="bf anni">离间 ${S.charm[side]}层 · 反噬${S.charm[side] * 20}%</span>`);
      }
      if ((S.lychee[side] || 0) > 0) {
        const nL = S.lychee[side];
        out.push(`<span class="bf mtm">鲜荔 ${nL}/3 (+${nL * 12}%伤/-${nL * 8}%承伤)</span>`);
      }
      if (ps && ps.lycheeCourier && !isSil && (S.lychee[side] || 0) < (ps.lycheeCourier.max || 3)) {
        out.push(`<span class="bf tough">驿马 ${S.courier[side] || 0}/${ps.lycheeCourier.everyActions || 3}</span>`);
      }
      if ((S.airborne[side] || 0) > 0) {
        out.push(`<span class="bf freeze">击飞 ${S.airborne[side]}/5 · 坠落真伤 ${S.airborne[side] * 10}</span>`);
      }
      if ((S.renMark[side] || 0) > 0) {
        out.push(`<span class="bf tough">仁印 ${S.renMark[side]}/5</span>`);
      }
      if ((S.yiMark[side] || 0) > 0) {
        out.push(`<span class="bf mtm">义印 ${S.yiMark[side]}/5</span>`);
      }
      if (ps && ps.sunquan && !isSil) {
        const sq = S.sqBonus[side] || 0;
        out.push(`<span class="bf ${sq >= 0 ? 'up' : 'weak'}">锐气 ${sq >= 0 ? `+${sq}%` : `${sq}%`}</span>`);
      }
      if ((S.butterfly[side] || 0) > 0) {
        const perB = (S.chars[side]?.pas?.yinlihua?.dmgPerButterfly) || 6;
        out.push(`<span class="bf focus">幽蝶 ${S.butterfly[side]}/4 · 齐射 ${S.butterfly[side] * perB}伤</span>`);
      }
      if (S.chars[side] && S.chars[side].id === 'songyingxing') {
        const chp = Math.max(0, Math.round(S.constructHp[side] || 0));
        const cmax = Math.max(1, Math.round(S.constructMax[side] || 48));
        if (chp > 0) {
          out.push(`<span class="bf tough">木傀 ${chp}/${cmax}</span>`);
        } else {
          out.push(`<span class="bf anni">木傀散架 · 受3倍伤</span>`);
        }
      }
      if ((S.nufa[side] || 0) > 0) {
        out.push(`<span class="bf mtm">怒发 ${S.nufa[side]}/4 (+${S.nufa[side] * 15}%)</span>`);
      }
      if ((S.guGrowth[side] || 0) > 0) {
        out.push(`<span class="bf gu">灵蛊 · 成长 ${S.guGrowth[side]}</span>`);
      }
      if ((S.prey[side] || 0) > 0) {
        const opp = side === 1 ? 2 : 1;
        const stepPct = Math.round(((S.chars[opp]?.pas?.xiaochuo?.preyStep) || 0.12) * 100);
        out.push(`<span class="bf prey">猎物 ×${S.prey[side]} (+${S.prey[side] * stepPct}%)</span>`);
      }
      if (S.chars[side] && S.chars[side].id === 'octavian') {
        out.push(`<span class="bf mtm">罗马鹰旗 ${S.eagleFlag[side] || 0}/3</span>`);
      }
      if ((S.codeDebt[side] || 0) > 0) {
        out.push(`<span class="bf freeze">法典债务 ${S.codeDebt[side]}</span>`);
      }
      if ((S.fieldNewton[side] || 0) > 0) {
        const nm = S.appleMass[side] || 0;
        const nMax = S.chars[side]?.pas?.newton?.maxMass || 50;
        out.push(`<span class="bf ${nm >= nMax ? 'mtm' : 'focus'}">引力场 · 苹果+${nm}${nm >= nMax ? ' (满质破盾)' : ''}</span>`);
      }
      for (const clOwner of [1, 2]) {
        if (S.chars[clOwner]?.id === 'cleopatra' && S.hp[clOwner] > 0 && S.snakeHost[clOwner] === side) {
          out.push(`<span class="bf pois">圣蛇缠身 · ${S.snakeTimer[clOwner] || 3}题</span>`);
        }
      }
      if (S.chars[side] && S.chars[side].id === 'ashoka') {
        const pCnt = S.ashokaPillars[side] || 0;
        const enl = (S.ashokaEnlightened[side] || 0) > 0;
        out.push(enl
          ? '<span class="bf up">皈依正法 · 盾7血5</span>'
          : `<span class="bf mtm">四狮石柱 ${pCnt}/3 · 征伐+5</span>`);
      }
      if ((S.poiseMax[side] || 0) > 0) {
        out.push(`<span class="bf tough">架势 ${S.poise[side] || 0}/${S.poiseMax[side]}</span>`);
      }
      if (S.chars[side] && S.chars[side].id === 'hannibal') {
        const stN = (S.stampede[side] || []).length;
        out.push(`<span class="bf mtm">战象 备${S.elephants[side] || 0}${stN > 0 ? ` · 奔踏×${stN}` : ''}</span>`);
      }
      if ((S.joanDuel[side] || 0) > 0) {
        out.push('<span class="bf anni">圣女绝境 · 生死决胜！</span>');
      }
      if ((S.joanDouble[side] || 0) > 0) {
        out.push('<span class="bf mtm">百合圣旗 · 普攻+60%</span>');
      }
      return out.join('');
    };
    const b2 = S.mode === 'endless' ? el.buffF : el.buff2;
    el.buff1.innerHTML = mk(1);
    b2.innerHTML = mk(2);
    if (el.buff2 !== b2) el.buff2.innerHTML = '';
    if (el.buffF !== b2) el.buffF.innerHTML = '';
  }

  function paintUltBtn() {
    const b = el.ultBtn;
    if (!b || !engine) return;
    const S = engine.state;
    const cap = engine.ultCap(1);
    const need = engine.ultNeed(1);
    const g = Math.min(S.ultGauge || 0, cap);
    const ready = engine.canReleaseManualUlt(ultBusy, dmgLock);
    b.classList.toggle('ready', ready);
    b.classList.toggle('surplus', g > need);
    b.disabled = !ready;
    b.querySelector('.ub-cnt').textContent = ready
      ? (g > need ? `可释放 ${g} 点` : '可释放')
      : (S.stun[1] > 0 ? '眩晕禁招' : (g >= need ? `满能 ${g} 点` : `${g} / ${need}`));
    const u = S.chars[1] && S.chars[1].ult;
    if (u) {
      b.querySelector('.ub-name').textContent = u.n;
      b.title = `${u.n}：${u.d || ''}`;
    }
    const box = b.querySelector('.ub-pips');
    if (box && (box.children.length !== cap || box.querySelectorAll('.ub-pip.over').length !== cap - need)) {
      box.innerHTML = Array.from({ length: cap }, (_, i) =>
        `<i class="ub-pip${i >= need ? ' over' : ''}"></i>`).join('');
    }
    const pips = b.querySelectorAll('.ub-pip');
    for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('on', i < g);
  }

  function renderFoePanel() {
    if (!engine) return;
    const S = engine.state;
    const foe = S.foe || FOES[0];
    const level = S.level || 1;
    const mx = S.enemyMax || engine.foeMaxHp(foe);
    const hpv = S.hp[2];
    const isBoss = foe.kind === 'boss';
    $('#port2').innerHTML = portraitImgHtml(foe);
    $('#foeName').textContent = `第 ${level} 关 · ${foe.name}`;
    const shF = Math.round(S.shield[2] || 0);
    $('#foeHp').textContent = `${Math.ceil(hpv)} / ${mx}${shF > 0 ? ` (+${shF}盾)` : ''}`;
    const pct = clamp(hpv / Math.max(1, mx) * 100, 0, 100);
    $('#fillB').style.width = `${pct}%`;
    $('#ghostB').style.width = `${pct}%`;
    const tag = $('#foeTag');
    tag.textContent = isBoss ? 'BOSS' : '小怪';
    tag.classList.toggle('boss', isBoss);
    $('#metaFoe').classList.toggle('boss', isBoss);

    const inCycle = (level - 1) % ENDLESS_RULES.bossEvery + 1;
    let pips = '';
    for (let i = 1; i <= ENDLESS_RULES.bossEvery; i++) {
      pips += `<i class="${i < inCycle ? 'done' : i === inCycle ? 'now' : ''}"></i>`;
    }
    $('#stagePips').innerHTML = pips;
    $('#chargeLab').textContent = isBoss ? '绝招能量' : '猛攻能量';
    let dots = '';
    for (let i = 0; i < ENDLESS_RULES.bossCharge; i++) {
      dots += `<i class="dot${i < S.foeAtk ? ' on' : ''}"></i>`;
    }
    $('#chargeDots').innerHTML = dots;
  }

  function paintQuitBtn() {
    const on = !!(engine && engine.state.mode === 'endless'
      && ['question', 'resolve', 'ready'].includes(engine.state.phase)
      && !el.start.classList.contains('show')
      && !el.result.classList.contains('show'));
    document.body.classList.toggle('q-on', on);
  }

  function showDomainBanner(side) {
    if (!el.domainBanner || !engine) return;
    const S = engine.state;
    const xs1 = (S.fieldXishi[1] || 0) > 0 && S.hp[1] > 0;
    const xs2 = (S.fieldXishi[2] || 0) > 0 && S.hp[2] > 0;
    const ht1 = (S.fieldHuatuo[1] || 0) > 0 && S.hp[1] > 0;
    const ht2 = (S.fieldHuatuo[2] || 0) > 0 && S.hp[2] > 0;
    const nw1 = (S.fieldNewton[1] || 0) > 0 && S.hp[1] > 0;
    const nw2 = (S.fieldNewton[2] || 0) > 0 && S.hp[2] > 0;
    const hasXishi = xs1 || xs2;
    const hasHuatuo = ht1 || ht2;
    const perfume = side ? activeGoldKey(side)==='huatuo_perfume' :
      (ht1 && activeGoldKey(1)==='huatuo_perfume') || (ht2 && activeGoldKey(2)==='huatuo_perfume');
    const huatuoName = '青囊瘴';
    const hasNewton = nw1 || nw2;
    const activeNames = [];
    if (hasXishi) activeNames.push('浣纱渊');
    if (hasHuatuo) activeNames.push(huatuoName);
    if (hasNewton) activeNames.push('万有引力场');
    if (!activeNames.length) return;

    const isXishiGold = (xs1 && activeGoldKey(1, 'xishi') === 'xishi_modern')
      || (xs2 && activeGoldKey(2, 'xishi') === 'xishi_modern');
    const isNewtonGold = (nw1 && activeGoldKey(1, 'newton') === 'newton_deity')
      || (nw2 && activeGoldKey(2, 'newton') === 'newton_deity');
    const isMulti = !side && activeNames.length >= 2;
    const onlyHuatuo = side
      ? ((S.fieldHuatuo[side] || 0) > 0 && !(S.fieldXishi[side] || 0) && !(S.fieldNewton[side] || 0))
      : (!hasXishi && !hasNewton && hasHuatuo);
    const onlyNewton = side
      ? ((S.fieldNewton[side] || 0) > 0 && !(S.fieldXishi[side] || 0) && !(S.fieldHuatuo[side] || 0))
      : (!hasXishi && !hasHuatuo && hasNewton);
    const sideNewtonGold = side ? (activeGoldKey(side, 'newton') === 'newton_deity') : isNewtonGold;

    if (el.domainSub) {
      if (isMulti) {
        el.domainSub.textContent = `${activeNames.length === 3 ? '三领域叠加' : '双领域叠加'} · ${activeNames.join(' × ')}`;
      } else if (side) {
        const domainName = onlyNewton
          ? ('万有引力场')
          : (onlyHuatuo ? huatuoName : '浣纱渊');
        const who = S.chars[side]?.name || (onlyNewton ? '牛顿' : (onlyHuatuo ? '华佗' : '西施'));
        el.domainSub.textContent = `${who} · ${domainName}`;
      } else if (onlyNewton) {
        const nwLabel = '万有引力场';
        el.domainSub.textContent = (nw1 && nw2) ? `双侧 · ${nwLabel}` : `${S.chars[nw1 ? 1 : 2]?.name || '牛顿'} · ${nwLabel}`;
      } else if (onlyHuatuo) {
        el.domainSub.textContent = (ht1 && ht2) ? '双侧 · 青囊瘴' : '华佗 · 青囊瘴';
      } else if (xs1 && xs2) {
        el.domainSub.textContent = '双侧 · 浣纱渊';
      } else {
        el.domainSub.textContent = `${S.chars[xs1 ? 1 : 2]?.name || '西施'} · 浣纱渊`;
      }
    }
    el.domainBanner.classList.toggle('perfume',onlyHuatuo && perfume);
    el.domainBanner.classList.toggle('dual', isMulti);
    el.domainBanner.classList.toggle('huatuo', !isMulti && onlyHuatuo);
    el.domainBanner.classList.toggle('newton', !isMulti && onlyNewton);
    el.domainBanner.classList.toggle('gold', (!isMulti && onlyNewton && sideNewtonGold) || (isXishiGold && (isMulti || (!onlyHuatuo && !onlyNewton))));
    el.domainBanner.classList.remove('show');
    void el.domainBanner.offsetWidth;
    el.domainBanner.classList.add('show');
    scheduler.schedule(() => {
      el.domainBanner?.classList.remove('show');
    }, isMulti ? 2200 : 1900, 'domain-banner-hide');
  }

  function ensureXishiFieldImgs(isGold) {
    if (!el.xishiField) return;
    const specs = isGold
      ? [
        ['xf-gold-base', '../图片/特效/大招/xishi_modern_field.png'],
        ['xf-gold-surge', '../图片/特效/大招/xishi_modern_field_surge.png'],
      ]
      : [
        ['xf-base', '../图片/特效/大招/xishi_field.png'],
        ['xf-surge', '../图片/特效/大招/xishi_field_surge.png'],
      ];
    const canvas = el.xishiField.querySelector('#xishiGoldCanvas');
    for (const [cls, src] of specs) {
      if (el.xishiField.querySelector(`img.${cls}`)) continue;
      const im = document.createElement('img');
      im.className = cls;
      im.draggable = false;
      im.decoding = 'async';
      im.alt = '';
      im.src = src;
      if (canvas) el.xishiField.insertBefore(im, canvas);
      else el.xishiField.appendChild(im);
    }
  }

  function syncFields() {
    const inactive = !engine || engine.state.phase === 'boot' || engine.state.phase === 'over';
    if (inactive) {
      el.xishiField?.classList.remove('on', 'surged', 'gold-mode', 'dual-field', 'double-stack');
      el.huatuoField?.classList.remove('on', 'surged', 'dual-field', 'double-stack');
      ctx.xishiGoldField?.setState(false, false);
      ctx.backdrop?.reset();
      return;
    }
    const S = engine.state;
    const xs1 = (S.fieldXishi[1] || 0) > 0 && S.hp[1] > 0;
    const xs2 = (S.fieldXishi[2] || 0) > 0 && S.hp[2] > 0;
    const xsOn = xs1 || xs2;
    const xsSurged = ((S.fieldSurge[1] || 0) > 0 && S.hp[1] > 0) || ((S.fieldSurge[2] || 0) > 0 && S.hp[2] > 0);
    const isGold = (xs1 && activeGoldKey(1, 'xishi') === 'xishi_modern')
      || (xs2 && activeGoldKey(2, 'xishi') === 'xishi_modern');

    const ht1 = (S.fieldHuatuo[1] || 0) > 0 && S.hp[1] > 0;
    const ht2 = (S.fieldHuatuo[2] || 0) > 0 && S.hp[2] > 0;
    const htOn = ht1 || ht2;
    const dualActive = xsOn && htOn;

    if (el.xishiField) {
      if (xsOn) ensureXishiFieldImgs(isGold);
      el.xishiField.classList.toggle('on', xsOn);
      el.xishiField.classList.toggle('surged', xsOn && xsSurged);
      el.xishiField.classList.toggle('gold-mode', xsOn && isGold);
      el.xishiField.classList.toggle('dual-field', dualActive);
      el.xishiField.classList.toggle('double-stack', xs1 && xs2);
      ctx.xishiGoldField?.setState(xsOn && isGold, xsOn && xsSurged);
    }
    if (el.huatuoField) {
      // 由背景画布按施术者皮肤绘制雾带。
      el.huatuoField.classList.remove('on', 'surged', 'dual-field', 'double-stack');
    }
    syncBackdrop();
  }

  function syncPoiseBars() {
    for (const side of [1, 2]) {
      const bar = side === 1 ? el.poise1 : el.poise2;
      if (!bar) continue;
      const S = engine && engine.state;
      const maxP = (S && S.mode === 'vs' && S.hp[side] > 0 && S.phase !== 'boot' && S.phase !== 'over')
        ? (S.poiseMax[side] || 0)
        : 0;
      if (maxP <= 0) {
        bar.classList.remove('on');
        bar.innerHTML = '';
        continue;
      }
      const cur = Math.max(0, Math.min(maxP, S.poise[side] || 0));
      bar.classList.add('on');
      bar.innerHTML = '<span class="poise-lbl">架势</span>'
        + Array.from({ length: maxP }, (_, i) => `<i class="poise-pip${i < cur ? ' on' : ''}"></i>`).join('');
    }
  }

  function syncJoanFinalStandUI() {
    const S = engine && engine.state;
    const j1 = !!(S && S.phase !== 'boot' && S.phase !== 'over' && S.hp[1] > 0 && S.joanDuel[1] > 0);
    const j2 = !!(S && S.phase !== 'boot' && S.phase !== 'over' && S.hp[2] > 0 && S.joanDuel[2] > 0);
    const active = j1 || j2;
    document.body.classList.toggle('joan-final-stand', active);
    el.f1?.classList.toggle('joan-duel-active', j1);
    el.f2?.classList.toggle('joan-duel-active', j2);
    if (active && el.joanStandText) {
      el.joanStandText.textContent = '生死决胜';
    }
    syncBackdrop();
  }

  function syncOrbitButterflies() {
    // 幽蝶/星翼机蝶本质为浮游炮：owner 召唤的浮游炮悬浮锁定在敌方（hostSide）身周四方合围！
    for (const hostSide of [1, 2]) {
      const ownerSide = hostSide === 1 ? 2 : 1;
      const fNode = hostSide === 1 ? el.f1 : el.f2;
      if (!fNode) continue;
      const cnt = (engine && engine.state.hp[ownerSide] > 0 && engine.state.hp[hostSide] > 0
        && engine.state.phase !== 'boot' && engine.state.phase !== 'over')
        ? Math.max(0, Math.min(4, engine.state.butterfly[ownerSide] || 0))
        : 0;
      let wrap = fNode.querySelector('.bf-orbit-wrap');
      if (cnt <= 0) {
        if (wrap) wrap.remove();
        continue;
      }
      const isSeraph = activeGoldKey(ownerSide) === 'yinlihua_seraph';
      const skinTag = isSeraph ? 'seraph' : 'base';
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = 'bf-orbit-wrap';
        fNode.appendChild(wrap);
      }
      wrap.classList.toggle('seraph-mode', isSeraph);
      if (Number(wrap.dataset.cnt || 0) === cnt && wrap.dataset.skin === skinTag) continue;
      wrap.dataset.cnt = String(cnt);
      wrap.dataset.skin = skinTag;
      const seraphFallbackSvg = "data:image/svg+xml;utf8," + encodeURIComponent(
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 112'>"
        + "<defs><linearGradient id='w' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#f8fafc'/><stop offset='0.55' stop-color='#67e8f9'/><stop offset='1' stop-color='#a78bfa'/></linearGradient></defs>"
        + "<polygon points='54,56 14,14 78,26 98,46' fill='url(#w)' stroke='#fde68a' stroke-width='3'/>"
        + "<polygon points='54,56 14,98 78,86 98,66' fill='url(#w)' stroke='#fde68a' stroke-width='3'/>"
        + "<polygon points='48,56 18,34 62,42' fill='#8b5cf6' opacity='0.72'/>"
        + "<polygon points='48,56 18,78 62,70' fill='#8b5cf6' opacity='0.72'/>"
        + "<polygon points='108,56 64,43 26,56 64,69' fill='#f8fafc' stroke='#fde68a' stroke-width='2.6'/>"
        + "<polygon points='84,56 68,47 54,56 68,65' fill='#67e8f9'/>"
        + "<circle cx='72' cy='56' r='5' fill='#ffffff'/>"
        + "</svg>"
      );
      const fallbackUrl = isSeraph ? seraphFallbackSvg : atkVfxImg('yinlihua_butterfly');
      const bfUrl = isSeraph ? atkVfxImg('yinlihua_seraph_drone') : fallbackUrl;
      const onErr = isSeraph ? ` onerror="this.onerror=null;this.src='${fallbackUrl}'"` : '';
      wrap.innerHTML = Array.from({ length: cnt }, (_, i) =>
        `<span class="bf-orbit slot-${i + 1}"><img draggable="false" src="${bfUrl}"${onErr} alt=""></span>`).join('');
    }
  }

  function puppetAnchor(side) {
    return side === 1 ? { x: 424, y: 526 } : { x: 1016, y: 526 };
  }

  function toyCompanion(side) {
    return activeSkinId(side,'songyingxing')==='toy';
  }
  function toyAction(side,sub) {
    ctx.goldFx?.playAttack('songyingxing_toy',side,3-side,{sub});
    ctx.audio.playSfxKey(sub==='pop'?'fx_toy_pop':'fx_toy_stitch',.86);
  }
  function constructPuppetKey(side, broken = false) {
    if(toyCompanion(side))return 'songyingxing_toy_puppet'+(broken?'_broken':'');
    const isModern = activeSkinId(side, 'songyingxing') === 'modern';
    if (isModern) return broken ? 'songyingxing_modern_puppet_broken' : 'songyingxing_modern_puppet';
    return broken ? 'songyingxing_puppet_broken' : 'songyingxing_puppet';
  }

  function getConstructPuppetNode(side) {
    const root = el.arena || el.f1?.parentElement;
    return root ? root.querySelector(`.syx-puppet-wrap.side-${side}`) : null;
  }

  function spawnConstructRepairFx(side, rebuilt = false) {
    const pos = puppetAnchor(side);
    const dir = side === 1 ? 1 : -1;
    // 1) 金翠工程蓝图校准环
    const ring = document.createElement('div');
    ring.className = `syx-repair-ring${rebuilt ? ' rebuilt' : ''}`;
    ring.style.left = `${pos.x}px`;
    ring.style.top = `${pos.y}px`;
    el.fx.appendChild(ring);
    setTimeout(() => ring.remove(), 620);

    // 2) 宋应星上前挥动黄铜扳手敲击修理（同步两记敲打动作！）
    const wrench = document.createElement('div');
    wrench.className = `syx-repair-wrench${dir < 0 ? ' flip' : ''}`;
    wrench.style.left = `${pos.x - 16 * dir}px`;
    wrench.style.top = `${pos.y - 26}px`;
    wrench.innerHTML = `<svg viewBox="0 0 80 80" style="width:100%;height:100%">
      <path d="M56 14a14 14 0 0 0-17 17L16 54a6 6 0 1 0 8 8l23-23a14 14 0 0 0 17-17l-8 8-7-7 7-9z" fill="#fde68a" stroke="#92400e" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="20" cy="58" r="2.6" fill="#92400e"/>
    </svg>`;
    el.fx.appendChild(wrench);
    setTimeout(() => wrench.remove(), 580);

    // 3) 两波机械修补电焊火星 + 翠绿修缮十字光点
    const spawnBurstWave = () => {
      if (!engine) return;
      for (let i = 0; i < 8; i++) {
        const sp = document.createElement('div');
        const isPlus = i % 3 === 0;
        sp.className = `syx-repair-spark${isPlus ? ' plus' : ''}`;
        const ang = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const dist = 42 + Math.random() * 58;
        sp.style.left = `${pos.x}px`;
        sp.style.top = `${pos.y - 8}px`;
        sp.style.setProperty('--dx', `${Math.round(Math.cos(ang) * dist)}px`);
        sp.style.setProperty('--dy', `${Math.round(Math.sin(ang) * dist - 18)}px`);
        if (isPlus) sp.textContent = '+';
        el.fx.appendChild(sp);
        setTimeout(() => sp.remove(), 460);
      }
    };
    scheduler.schedule(spawnBurstWave, 185, `syx-sp1-${side}-${Date.now() % 1000}`);
    scheduler.schedule(spawnBurstWave, 355, `syx-sp2-${side}-${Date.now() % 1000}`);
  }

  function spawnConstructJumpRing(side) {
    const pos = puppetAnchor(side);
    const ring = document.createElement('div');
    ring.className = 'syx-jump-ring';
    ring.style.left = `${pos.x}px`;
    ring.style.top = `${pos.y + 66}px`;
    el.fx.appendChild(ring);
    setTimeout(() => ring.remove(), 420);
  }

  function spawnConstructSlamFx(side, foe) {
    const dst = fighterCenter(foe);
    const dir = side === 1 ? 1 : -1;
    const isModern = activeSkinId(side, 'songyingxing') === 'modern';
    // 1) 敌方脚下巨型砸地扁圆冲击波
    const ring = document.createElement('div');
    ring.className = `syx-slam-ring${isModern ? ' skin-modern' : ''}`;
    ring.style.left = `${dst.x}px`;
    ring.style.top = `${dst.y + 110}px`;
    el.fx.appendChild(ring);
    setTimeout(() => ring.remove(), 540);

    // 2) 高空坠砸瞬间金焰/电弧震荡柱 + 原皮高清 songyingxing_slam.png（经典皮保持纯翠青生物电浆）
    const blast = document.createElement('div');
    blast.className = `syx-slam-blast${dir < 0 ? ' flip' : ''}${isModern ? ' skin-modern' : ''}`;
    blast.style.left = `${dst.x}px`;
    blast.style.top = `${dst.y + 28}px`;
    if (!isModern) {
      blast.innerHTML = `<img draggable="false" src="${atkVfxImg('songyingxing_slam')}" onerror="this.remove()" alt="">`;
    }
    el.fx.appendChild(blast);
    setTimeout(() => blast.remove(), 460);

    // 3) 8 块飞溅碎石/火星
    for (let i = 0; i < 8; i++) {
      const sp = document.createElement('div');
      sp.className = `syx-shard ${i % 2 === 0 ? 'gear' : 'plank'}${isModern ? ' skin-modern' : ''}`;
      const spread = ((i / 7) - 0.5) * 2.4;
      const dx = Math.round(spread * 110 + (Math.random() - 0.5) * 28);
      const dy = Math.round(-75 - Math.random() * 75);
      sp.style.left = `${dst.x}px`;
      sp.style.top = `${dst.y + 84}px`;
      sp.style.setProperty('--dx', `${dx}px`);
      sp.style.setProperty('--dy', `${dy}px`);
      sp.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 380)}deg`);
      el.fx.appendChild(sp);
      setTimeout(() => sp.remove(), 600);
    }
  }

  function spawnConstructShatter(side, atFoe = false) {
    if(toyCompanion(side)){if(!atFoe)toyAction(side,'pop');return}
    const pos = atFoe ? fighterCenter(side === 1 ? 2 : 1) : puppetAnchor(side);
    const isModern = activeSkinId(side, 'songyingxing') === 'modern';
    const cx = pos.x;
    const cy = pos.y;
    for (let i = 0; i < 14; i++) {
      const sh = document.createElement('div');
      sh.className = `syx-shard ${i % 3 === 0 ? 'gear' : 'plank'}${isModern ? ' skin-modern' : ''}`;
      const ang = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const dist = 60 + Math.random() * 125;
      sh.style.left = `${cx}px`;
      sh.style.top = `${cy}px`;
      sh.style.setProperty('--dx', `${Math.round(Math.cos(ang) * dist)}px`);
      sh.style.setProperty('--dy', `${Math.round(Math.sin(ang) * dist - 28)}px`);
      sh.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 440)}deg`);
      el.fx.appendChild(sh);
      setTimeout(() => sh.remove(), 640);
    }
  }

  function syncConstructPuppet() {
    const puppetFallbackSvg = "data:image/svg+xml;utf8," + encodeURIComponent(
      "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 180 210'>"
      + "<defs><linearGradient id='wd' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#a4612f'/><stop offset='1' stop-color='#4b2b14'/></linearGradient>"
      + "<radialGradient id='core' cx='50%' cy='50%' r='50%'><stop offset='0' stop-color='#fef08a'/><stop offset='0.6' stop-color='#f59e0b'/><stop offset='1' stop-color='#b45309'/></radialGradient></defs>"
      + "<rect x='46' y='142' width='26' height='50' rx='6' fill='url(#wd)' stroke='#f59e0b' stroke-width='3'/>"
      + "<rect x='104' y='142' width='26' height='50' rx='6' fill='url(#wd)' stroke='#f59e0b' stroke-width='3'/>"
      + "<rect x='38' y='64' width='100' height='84' rx='14' fill='url(#wd)' stroke='#fbbf24' stroke-width='3.5'/>"
      + "<rect x='58' y='24' width='62' height='42' rx='10' fill='#5c3418' stroke='#fbbf24' stroke-width='3'/>"
      + "<rect x='74' y='38' width='38' height='10' rx='4' fill='#38bdf8'/>"
      + "<circle cx='88' cy='106' r='22' fill='url(#core)' stroke='#fef08a' stroke-width='3' stroke-dasharray='8 4'/>"
      + "<circle cx='88' cy='106' r='8' fill='#451a03'/>"
      + "<rect x='128' y='74' width='42' height='38' rx='9' fill='#7c2d12' stroke='#fbbf24' stroke-width='3'/>"
      + "<rect x='14' y='74' width='26' height='52' rx='8' fill='#5c3418' stroke='#f59e0b' stroke-width='3'/>"
      + "</svg>"
    );
    const arenaRoot = el.arena || el.f1?.parentElement;
    for (const side of [1, 2]) {
      const fNode = side === 1 ? el.f1 : el.f2;
      if (!fNode || !arenaRoot) continue;
      const S = engine && engine.state;
      const isSyx = !!(S && S.chars[side] && S.chars[side].id === 'songyingxing'
        && S.hp[side] > 0 && S.phase !== 'boot' && S.phase !== 'over');
      let wrap = arenaRoot.querySelector(`.syx-puppet-wrap.side-${side}`);
      if (!isSyx) {
        if (wrap) wrap.remove();
        fNode.classList.remove('syx-exposed');
        continue;
      }
      const chp = Math.max(0, Math.round(S.constructHp[side] || 0));
      const cmax = Math.max(1, Math.round(S.constructMax[side] || 48));
      const broken = chp <= 0;
      const isModern = activeSkinId(side, 'songyingxing') === 'modern';
      const skinTag = toyCompanion(side)?'toy':isModern ? 'modern' : 'default';
      fNode.classList.toggle('syx-exposed', broken);
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = `syx-puppet-wrap side-${side}${isModern ? ' skin-modern' : ''}`;
        wrap.dataset.state = '';
        wrap.innerHTML = `<div class="syx-puppet-bar"><i class="syx-puppet-fill"></i><span class="syx-puppet-txt"></span></div>`
          + `<img class="syx-puppet-img" draggable="false" src="${atkVfxImg(constructPuppetKey(side, broken))}" onerror="this.onerror=null;this.src='${puppetFallbackSvg}'" alt="">`;
        arenaRoot.appendChild(wrap);
      }
      wrap.classList.toggle('skin-modern', isModern);
      wrap.classList.toggle('skin-toy',skinTag==='toy');
      if (wrap.dataset.rebuilding === '1') {
        // 散架重修第 1 记敲击期间暂保持散架堆，待 265ms 拼装瞬间统一切回完好形态
        continue;
      }
      const nextState = `${skinTag}:${broken ? 'broken' : 'intact'}`;
      const prevState = wrap.dataset.state || '';
      const imgNode = wrap.querySelector('.syx-puppet-img');
      if (prevState !== nextState) {
        wrap.dataset.state = nextState;
        wrap.classList.toggle('is-broken', broken);
        if (imgNode) {
          imgNode.src = atkVfxImg(constructPuppetKey(side, broken));
        }
        if (prevState.endsWith(':intact') && broken && !wrap.classList.contains('ult-active')) {
          wrap.classList.remove('puppet-hit', 'puppet-leap-slam', 'puppet-shatter-drop');
          void wrap.offsetWidth;
          wrap.classList.add('puppet-shatter-drop');
          scheduler.schedule(() => wrap.classList.remove('puppet-shatter-drop'), 480, `syx-drop-${side}`);
        } else if (!broken) {
          wrap.classList.remove('puppet-shatter-drop');
        }
      }
      const pct = clamp((chp / cmax) * 100, 0, 100);
      const fill = wrap.querySelector('.syx-puppet-fill');
      const txt = wrap.querySelector('.syx-puppet-txt');
      if (fill) fill.style.width = `${pct}%`;
      if (txt) txt.textContent = broken ? `散架 · 0/${cmax}` : `木傀 ${chp}/${cmax}`;
    }
  }

  function syncShexiangGu() {
    for (const targetSide of [1, 2]) {
      const fNode = targetSide === 1 ? el.f1 : el.f2;
      if (!fNode) continue;
      const S = engine && engine.state;
      const growth = (S && S.hp[targetSide] > 0 && S.phase !== 'boot' && S.phase !== 'over')
        ? (S.guGrowth[targetSide] || 0)
        : 0;
      let wrap = fNode.querySelector('.sx-gu-wrap');
      if (growth <= 0) {
        if (wrap) wrap.remove();
        continue;
      }
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = `sx-gu-wrap host-${targetSide}`;
        wrap.innerHTML = `<img draggable="false" alt=""><span class="sx-gu-pill"></span>`;
        fNode.appendChild(wrap);
      }
      const silk=activeGoldKey(3-targetSide)==='shexiang_silk';
      const sprite=silk ? (growth>=32?'shexiang_silk_spider_grown':'shexiang_silk_spider') : 'shexiang_gu';
      const img=wrap.querySelector('img'),url=atkVfxImg(sprite);
      if(img.getAttribute('src')!==url) img.src=url;
      wrap.classList.toggle('silk',silk);
      const sc = clamp(0.76 + ((growth - 14) / 42) * 0.56, 0.74, 1.36);
      wrap.style.setProperty('--gu-sc', sc.toFixed(2));
      wrap.classList.toggle('gu-grown', growth >= 32);
      const pill = wrap.querySelector('.sx-gu-pill');
      if (pill) pill.textContent = `蛊 ${growth}`;
    }
  }

  function syncXiaochuoFalcon() {
    // 萧绰海东青已全面重做升级为 #stageOverlayCanvas 的高空 3D 椭圆盘旋巡弋，清理任何遗留静态贴图节点
    for (const targetSide of [1, 2]) {
      const fNode = targetSide === 1 ? el.f1 : el.f2;
      fNode?.querySelector('.xc-falcon-wrap')?.remove();
    }
  }

  function updateHUD() {
    if (!engine) return;
    const S = engine.state;
    const mx1 = S.cfg.hp || 1;
    const pct1 = clamp(S.hp[1] / mx1 * 100, 0, 100);
    paintVitalBar({
      fill: el.fill1, ghost: el.ghost1, shield: el.shield1, anni: el.anni1,
      side: 1, hp: S.hp[1], maxHp: mx1, isRight: false,
    });
    const sh1 = Math.round(S.shield[1] || 0);
    el.hp1num.innerHTML = `${Math.ceil(S.hp[1])}${sh1 > 0 ? `<span class="sh-num">+${sh1}盾</span>` : ''}`;

    let sh2 = 0;
    if (S.mode === 'vs') {
      const mx2 = S.maxhp || 1;
      paintVitalBar({
        fill: el.fill2, ghost: el.ghost2, shield: el.shield2, anni: el.anni2,
        side: 2, hp: S.hp[2], maxHp: mx2, isRight: true,
      });
      sh2 = Math.round(S.shield[2] || 0);
      el.hp2num.innerHTML = `${Math.ceil(S.hp[2])}${sh2 > 0 ? `<span class="sh-num">+${sh2}盾</span>` : ''}`;
      el.anniB.style.width = '0%';
      el.anniB.classList.remove('on');
      clearShield(el.shieldB);
    } else {
      const mx2 = S.enemyMax || 1;
      paintVitalBar({
        fill: $('#fillB'), ghost: $('#ghostB'), shield: el.shieldB, anni: el.anniB,
        side: 2, hp: S.hp[2], maxHp: mx2, isRight: true,
      });
      el.anni2.style.width = '0%';
      el.anni2.classList.remove('on');
      clearShield(el.shield2);
      sh2 = Math.round(S.shield[2] || 0);
      $('#foeHp').innerHTML = `${Math.ceil(S.hp[2])} / ${mx2}${sh2 > 0 ? ` <span class="sh-num">+${sh2}盾</span>` : ''}`;
    }

    const cap1 = engine.ultCap(1);
    const need1 = engine.ultNeed(1);
    if (el.dots1.children.length !== cap1) buildDots();
    const val1 = Math.min(S.mode === 'endless' ? S.ultGauge : S.ultAcc[1], cap1);
    el.c1num.textContent = String(val1);
    Array.from(el.dots1.children).forEach((d, i) => d.classList.toggle('on', i < val1));
    el.m1.classList.toggle('on', S.mode === 'endless' ? val1 >= need1 : val1 >= need1 - 1);
    el.m1.classList.toggle('surplus', val1 > need1);
    el.m1.textContent = val1 > need1 ? '溢出' : (S.mode === 'endless' ? '就绪' : '差1');

    if (S.mode === 'vs') {
      const cap2 = engine.ultCap(2);
      const need2 = engine.ultNeed(2);
      if (el.dots2.children.length !== cap2) buildDots();
      const val2 = Math.min(S.ultAcc[2], cap2);
      el.c2num.textContent = String(val2);
      Array.from(el.dots2.children).forEach((d, i) => d.classList.toggle('on', i < val2));
      el.m2.classList.toggle('on', val2 >= need2 - 1);
      el.m2.classList.toggle('surplus', val2 > need2);
      el.m2.textContent = val2 > need2 ? '溢出' : '差1';
    }

    el.dots1.classList.toggle('zap', (S.para[1] || 0) > 0);
    el.dots2.classList.toggle('zap', S.mode === 'vs' && (S.para[2] || 0) > 0);
    $('#chargeDots')?.classList.toggle('zap', S.mode === 'endless' && (S.para[2] || 0) > 0);

    el.roundLabel.textContent = S.mode === 'endless'
      ? `第 ${S.level} 关 · ${S.score} 分`
      : `第 ${Math.min(S.round + 1, Math.max(1, S.order.length))} / ${S.order.length} 回合`;

    el.f1.classList.toggle('stunned', (S.stun[1] || 0) > 0);
    el.f2.classList.toggle('stunned', (S.stun[2] || 0) > 0);
    el.f1.classList.toggle('frozen', (S.freeze[1] || 0) > 0 && S.hp[1] > 0);
    el.f2.classList.toggle('frozen', (S.freeze[2] || 0) > 0 && S.hp[2] > 0);
    el.f1.classList.toggle('counter-stance', (S.counter[1] || 0) > 0 && S.hp[1] > 0);
    el.f2.classList.toggle('counter-stance', (S.counter[2] || 0) > 0 && S.hp[2] > 0);
    el.f1.classList.toggle('fatal-awaken', ((S.fatalBoost[1] || 0) > 0 || (S.frenzy[1] || 0) > 0) && S.hp[1] > 0);
    el.f2.classList.toggle('fatal-awaken', ((S.fatalBoost[2] || 0) > 0 || (S.frenzy[2] || 0) > 0) && S.hp[2] > 0);

    // 绝招蓄满/差1 气场光环 + 低血危急脉动
    const ready1 = S.mode === 'endless' ? val1 >= need1 : val1 >= need1 - 1;
    const ready2 = S.mode === 'vs' && Math.min(S.ultAcc[2], engine.ultCap(2)) >= engine.ultNeed() - 1;
    el.f1.classList.toggle('charged', ready1 && S.hp[1] > 0);
    el.f2.classList.toggle('charged', ready2 && S.hp[2] > 0);
    const low1 = S.hp[1] > 0 && pct1 <= 30;
    const low2 = S.mode === 'vs' && S.hp[2] > 0 && clamp(S.hp[2] / (S.maxhp || 1) * 100, 0, 100) <= 30;
    el.f1.classList.toggle('lowhp', low1);
    el.f2.classList.toggle('lowhp', low2);
    el.f1.classList.toggle('shielded', sh1 > 0 && S.hp[1] > 0);
    el.f2.classList.toggle('shielded', sh2 > 0 && S.hp[2] > 0);
    el.f1.classList.toggle('annied', (S.anni[1] || 0) > 0 && S.hp[1] > 0);
    el.f2.classList.toggle('annied', (S.anni[2] || 0) > 0 && S.hp[2] > 0);
    el.f1.classList.toggle('sushi-dodge', (S.dodge[1] || 0) > 0 && S.hp[1] > 0);
    el.f2.classList.toggle('sushi-dodge', (S.dodge[2] || 0) > 0 && S.hp[2] > 0);
    const ab1 = S.hp[1] > 0 ? Math.min(5, S.airborne[1] || 0) : 0;
    const ab2 = S.hp[2] > 0 ? Math.min(5, S.airborne[2] || 0) : 0;
    el.f1.classList.toggle('airborne-float', ab1 > 0);
    el.f2.classList.toggle('airborne-float', ab2 > 0);
    if (ab1 > 0) el.f1.style.setProperty('--air-y', `${-22 - ab1 * 11}px`);
    else el.f1.style.removeProperty('--air-y');
    if (ab2 > 0) el.f2.style.setProperty('--air-y', `${-22 - ab2 * 11}px`);
    else el.f2.style.removeProperty('--air-y');
    syncFields();
    syncOrbitButterflies();
    syncConstructPuppet();
    syncShexiangGu();
    syncXiaochuoFalcon();
    syncPoiseBars();
    syncJoanFinalStandUI();
    el.f1.classList.toggle('yuefei-nufa', (S.nufa[1] || 0) > 0 && S.hp[1] > 0);
    el.f2.classList.toggle('yuefei-nufa', (S.nufa[2] || 0) > 0 && S.hp[2] > 0);
    el.fill1.closest('.hp-side')?.classList.toggle('danger', low1);
    el.fill2.closest('.hp-side')?.classList.toggle('danger', low2);

    paintBuffs();
    paintUltBtn();
  }

  /* ---------------- 题目与回合流转 ---------------- */

  function unlockBoth() {
    el.pad1.classList.remove('off', 'read-freeze', 'unlock-flash');
    el.pad2.classList.remove('off', 'read-freeze', 'unlock-flash');
    document.querySelectorAll('.abtn').forEach((b) => b.classList.remove('press', 'hitok'));
  }

  function paintReadFreeze(secLeft) {
    const active = secLeft > 0;
    const ceilSec = Math.ceil(Math.max(0, secLeft));
    el.pad1.classList.toggle('read-freeze', active);
    el.pad2.classList.toggle('read-freeze', active);
    el.qbox?.classList.toggle('read-freeze', active);
    el.clock?.classList.toggle('frozen-clock', active);
    el.tbar?.classList.toggle('frozen-tbar', active);
    if (el.qFreezePill) {
      el.qFreezePill.classList.toggle('on', active);
      el.qFreezePill.textContent = active ? `审题 · ${ceilSec}s` : '';
    }
    if (active && el.cpHint) {
      el.cpHint.innerHTML = `审题思考中 · <b>${ceilSec} 秒后解锁作答</b>`;
    }
  }

  function stopReadFreeze(clearVisual = true) {
    if (readFreezeHandle !== null) {
      clearInterval(readFreezeHandle);
      readFreezeHandle = null;
    }
    if (clearVisual) {
      readFreezeLeft = 0;
      readFreezeEndTs = 0;
      paintReadFreeze(0);
    }
  }

  function pauseReadFreeze() {
    if (readFreezeHandle !== null) {
      readFreezeLeft = Math.max(0, (readFreezeEndTs - performance.now()) / 1000);
      clearInterval(readFreezeHandle);
      readFreezeHandle = null;
    }
  }

  function runReadFreezeTick() {
    if (!engine || engine.state.phase !== 'question') {
      stopReadFreeze(true);
      return;
    }
    const rem = Math.max(0, (readFreezeEndTs - performance.now()) / 1000);
    readFreezeLeft = rem;
    if (rem <= 0) {
      const S = engine.state;
      stopReadFreeze(true);
      el.cpHint.innerHTML = S.mode === 'vs'
        ? '抢答开始 · <b>先答对者出招</b>'
        : '答对出招 · <b>答错或超时遭反击</b>';
      el.pad1.classList.add('unlock-flash');
      el.pad2.classList.add('unlock-flash');
      scheduler.schedule(() => {
        el.pad1.classList.remove('unlock-flash');
        el.pad2.classList.remove('unlock-flash');
      }, 360, 'unlock-flash');
      timer.start(S.cfg.time, false);
      ctx.audio.round();
      return;
    }
    paintReadFreeze(rem);
  }

  function startReadFreeze(sec) {
    stopReadFreeze(true);
    if (!engine || engine.state.phase !== 'question') return;
    const S = engine.state;
    const dur = Math.max(0, Number(sec) || 0);
    if (dur <= 0) {
      if (panelHold) timer.set(S.cfg.time, S.cfg.time);
      else timer.start(S.cfg.time, false);
      ctx.audio.round();
      return;
    }
    readFreezeLeft = dur;
    timer.stop();
    timer.set(S.cfg.time, S.cfg.time);
    paintReadFreeze(readFreezeLeft);
    ctx.audio.pick();
    if (panelHold) return;
    readFreezeEndTs = performance.now() + readFreezeLeft * 1000;
    readFreezeHandle = setInterval(runReadFreezeTick, 80);
  }

  function resumeReadFreeze() {
    if (readFreezeLeft <= 0 || readFreezeHandle !== null) return;
    if (!engine || engine.state.phase !== 'question') {
      stopReadFreeze(true);
      return;
    }
    paintReadFreeze(readFreezeLeft);
    readFreezeEndTs = performance.now() + readFreezeLeft * 1000;
    readFreezeHandle = setInterval(runReadFreezeTick, 80);
  }

  function markOption(i, cls) {
    el.opts.children[i]?.classList.add(cls);
  }

  function showExplain(q, winner) {
    el.cpHint.style.display = 'none';
    el.cpExp.style.display = 'block';
    const head = winner ? `<b>${escHtml(engine.state.chars[winner].name)}答对，出招！</b> ` : '';
    el.cpExp.innerHTML = `${head}解析：${escHtml(q.exp || '本题暂无解析。')}`;
  }

  function renderQuestion() {
    if (!engine) return;
    const S = engine.state;
    unlockBoth();
    S.phase = 'question';
    S.locked = { 1: false, 2: false };
    S.pendingKO = 0;
    dmgLock = false;
    paintQuitBtn();

    const q = engine.currentQuestion();
    const qk = heatKeyOf(q);
    if (qk && S.lastQKey !== qk) {
      ctx.heat.hit(q);
      S.lastQKey = qk;
    }

    el.qtag.textContent = q.tag || '历史';
    const qno = S.mode === 'endless' ? (S.answered + 1) : (S.round + 1);
    el.qtext.textContent = `${qno}．${q.q}`;
    if (S.mode === 'endless') {
      const qi = S.order[S.round];
      if (qi !== undefined && !S.seen.includes(qi)) S.seen.push(qi);
    }
    const ql = q.q.length;
    const qbase = ql > 80 ? 18 : ql > 58 ? 20 : 23;
    el.qtext.style.fontSize = `${qbase * (IS_PURE_TOUCH ? 1.24 : 1)}px`;

    Array.from(el.opts.children).forEach((o, i) => {
      o.className = 'opt';
      o.querySelector('.txt').textContent = q.opts[i] || '';
    });

    el.qtext.scrollTop=0;
    el.qbox.classList.toggle('long-answer',q.opts.some(v=>v?.length>18));
    el.opts.scrollTop=0;
    el.cpExp.style.display = 'none';
    el.cpHint.style.display = 'block';
    el.cpHint.innerHTML = S.mode === 'vs'
      ? '抢答 · <b>先答对者出招</b>'
      : '答对出招 · <b>答错或超时遭反击</b>';
    el.nextBtn.style.display = 'none';

    if (S.mode === 'vs' && engine.triggerRoundStartEffects()) {
      updateHUD();
      if (S.pendingKO) {
        scheduler.schedule(() => {
          if (engine && engine.state.pendingKO) endGame(engine.state.pendingKO, 'ko');
        }, 560, 'resolve');
        return;
      }
    }

    updateHUD();
    const freezeSec = clamp(Math.round(Number(ctx.cfg.readTime) || 0), 0, 15);
    S.cfg.readTime = freezeSec;
    startReadFreeze(freezeSec);
  }

  function armNext(ms) {
    el.nextBtn.textContent = '下一题 ▶';
    el.nextBtn.style.display = 'inline-block';
    scheduler.schedule(() => {
      if (engine && engine.state.phase === 'resolve') advance();
    }, ms, 'resolve');
  }

  function nextEndlessQuestion() {
    const S = engine.state;
    const lastIdx = S.order[S.round];
    const step = () => {
      S.round++;
      if (S.round >= S.order.length) {
        S.order = ctx.heat.buildOrder(S.items, ctx.cfg.shuffle);
        S.round = 0;
      }
    };
    step();
    let guard = 0;
    while (S.items.length > 1 && S.order[S.round] === lastIdx && guard++ < S.order.length + 2) step();
    renderQuestion();
  }

  function advance() {
    scheduler.cancelTag('resolve');
    if (!engine || engine.state.phase !== 'resolve' || panelHold) return;
    if (dmgLock || ultBusy) {
      scheduler.schedule(() => advance(), 200, 'resolve');
      return;
    }
    el.nextBtn.style.display = 'none';
    const S = engine.state;

    if (S.mode === 'endless') {
      if (S.pendingKO === 1) { endEndless(); return; }
      if (S.pendingKO === 2) { levelClear(); return; }
      nextEndlessQuestion();
      return;
    }

    if (S.pendingKO) {
      endGame(S.pendingKO, 'ko');
      return;
    }
    S.round++;
    if (S.round >= S.order.length) {
      endGame(0, 'time');
      return;
    }
    renderQuestion();
  }

  /* ---------------- 绝招演出 ---------------- */

  function runUltSequence(plan, opt = {}) {
    const S = engine.state;
    const { p, foe, isFoeUlt, u, hits, multi } = plan;
    const isBossVfx = isFoeUlt && S.foe && S.foe.kind === 'boss';
    const actor = isFoeUlt ? S.foe : S.chars[p];
    const effectiveUltId = isFoeUlt ? actor.id : (plan.stolenFromId || actor.id);
    const isSushiUlt = effectiveUltId === 'sushi';
    const isWanhuUlt = effectiveUltId === 'wanhu';
    const isYinlihuaUlt = effectiveUltId === 'yinlihua' && !isFoeUlt;
    const isSunquanUlt = effectiveUltId === 'sunquan' && !isFoeUlt;
    const isZhaoyunUlt = effectiveUltId === 'zhaoyun' && !isFoeUlt;
    const isHuatuoUlt = effectiveUltId === 'huatuo' && !isFoeUlt;
    const isSongyingxingUlt = effectiveUltId === 'songyingxing' && !isFoeUlt;
    const isShexiangUlt = effectiveUltId === 'shexiang' && !isFoeUlt;
    const isXiaochuoUlt = effectiveUltId === 'xiaochuo' && !isFoeUlt;
    const isNewtonUlt = effectiveUltId === 'newton' && !isFoeUlt;
    const isNewtonFullUlt = isNewtonUlt && !!plan.newtonFullMass;
    const preBf = isYinlihuaUlt ? (S.butterfly[p] || 0) : 0;
    const addBf = (u && u.e && u.e.yinlihuaUlt && u.e.yinlihuaUlt.add) || 3;
    const estVolleys = isYinlihuaUlt ? Math.max(0, preBf + addBf - 3) : 0;
    const estAfterBf = isYinlihuaUlt ? Math.min(4, preBf + addBf) : 0;

    const actorSkinId = !isFoeUlt ? activeSkinId(p, actor.id) : 'default';
    const stolenSkinId = (!isFoeUlt && plan.stolenFromId) ? activeSkinId(foe, plan.stolenFromId) : 'default';
    const captiveRuin = effectiveUltId==='goujian' && actorSkinId==='ruin' && !plan.stolenFromId && S.captive[p]>0;
    const ultAudioSkin = plan.stolenFromId ? stolenSkinId : actorSkinId;
    legendUlt = !!getGoldSkinKey(effectiveUltId,ultAudioSkin);
    const isSeraphUlt = isYinlihuaUlt && ultAudioSkin === 'seraph';
    const isNewtonDeityUlt = isNewtonUlt && ultAudioSkin === 'deity';
    const isDuguQueenUlt = !isFoeUlt && effectiveUltId === 'dugujialuo' && ultAudioSkin === 'queen';
    const cine = !captiveRuin && !isFoeUlt && goldScore(effectiveUltId+'_'+ultAudioSkin, hits.length);
    const isCinemaGoldFullUlt = isDuguQueenUlt || !!cine;
    const isFullscreenCutinUlt = isNewtonFullUlt || isCinemaGoldFullUlt;
    const wangFrenzyVolley = !!(effectiveUltId === 'wangzhaojun' && !isFoeUlt && (S.frenzy[p] || 0) > 0);

    const isSeraphDeployOnly = isSeraphUlt && estVolleys === 0 && !plan.stolenFromId;
    const hitDelay = isSeraphDeployOnly ? 1950 : cine ? cine.first : isFoeUlt ? (isBossVfx ? 820 : 700)
      : isNewtonFullUlt ? (isNewtonDeityUlt ? 1720 : 1640)
      : isDuguQueenUlt ? 1400 : isSushiUlt ? 1420 : isWanhuUlt ? 1050
      : isNewtonUlt || isSongyingxingUlt ? 940 : 820;
    const gap = cine ? cine.step : !multi ? 0 : isFoeUlt ? 250 : isZhaoyunUlt ? 125
      : effectiveUltId === 'liubei' ? 185 : isSongyingxingUlt ? 260 : 240;
    const tailMs = isSeraphDeployOnly ? 1400 : isSeraphUlt ? Math.max(cine ? cine.tail : 870, estVolleys*380+220) : cine ? cine.tail : isFoeUlt ? (isBossVfx ? 840 : 520)
      : isNewtonFullUlt ? (isNewtonDeityUlt ? 800 : 680)
      : isDuguQueenUlt ? 1100 : isSushiUlt ? 540
      : isYinlihuaUlt ? Math.max(820,420+estVolleys*480)
      : isHuatuoUlt ? 1040 : isSongyingxingUlt ? 820 : isNewtonDeityUlt ? 980 : 860;
    const vfxDur = hitDelay + Math.max(0, hits.length - 1) * gap + tailMs;

    ultBusy = true;
    dmgLock = true;
    el.ultName.textContent = u.n;
    el.ultTag.textContent = isFoeUlt
      ? (isBossVfx ? 'BOSS · 绝招' : '小怪 · 猛攻')
      : (opt.manual ? '绝招 · 手动释放' : (S.mode === 'endless' ? '绝招 · 满能触发' : '必杀技 · 能量爆发'));

    el.ult.classList.add('show');
    el.ult.classList.toggle('foe', !!isFoeUlt);
    el.ult.classList.toggle('cutin-clear', !!isFullscreenCutinUlt);
    el.ult.classList.remove('vfx-peak');
    const fl = el.ult.querySelector('.ult-flash');
    fl.style.animation = 'none';
    void el.ult.offsetWidth;
    fl.style.animation = '';

    if(captiveRuin){
      ctx.goldFx?.playAttack('goujian_ruin',p,foe,{sub:'endure',impact:hitDelay});
      ctx.audio.playSfxKey('fx_ruin_lock',.89);
    } else ctx.audio.playUlt(
      isFoeUlt ? (isBossVfx ? S.foe.id : 'minion') : (plan.stolenFromId || actor.id),
      ultAudioSkin,
      { fullMass: isNewtonFullUlt, hits:hits.length, battleMs:vfxDur,
        firePillar:estVolleys>0 || !!plan.stolenFromId },
    );
    if (!captiveRuin && (!isFoeUlt || isBossVfx)) {
      ctx.vfx.play(actor.id, p, foe, vfxDur, false, hits.length, {
        skinId: actorSkinId,
        stolenFromId: plan.stolenFromId || '',
        stolenSkinId, matchedTimeline: !!cine, sceneMs: cine ? vfxDur : 0,
        moxiTransformTo: plan.moxiTransformTo || '',
        guGrowth: S.guGrowth[foe] || 0,
        sushiBoosted: !!plan.sushiBoosted,
        wanhuChargeUsed: plan.wanhuChargeUsed || 0,
        yangFullBurst: !!plan.yangFullBurst,
        wangFrenzyVolley,
        yinlihuaWillFire: estVolleys > 0 || !!plan.stolenFromId,
        yinlihuaAfterCount: estAfterBf || 3,
        yuefeiUnderdog: !!plan.yuefeiUnderdog,
        xiaochuoPreyConsumed: plan.xiaochuoPreyConsumed || 0,
        newtonMass: plan.newtonMassUsed || 0,
        newtonFullMass: !!plan.newtonFullMass,
        ashokaPillars: plan.ashokaUltPillars || 2,
        ashokaEnlightened: !!plan.ashokaUltWasEnlightened,
        duguFocusConsumed: plan.consumedFocus || 0,
      });
      if (isNewtonFullUlt) {
        // 火影级满质全屏奥义：0.64 撞击白炽闪爆 + 淡出回场结算高额伤害双拍联动
        scheduler.schedule(() => {
          shake('hard');
          if (!isNewtonDeityUlt) ctx.audio.playSfxKey('metal_explosion', 1.22, 0.88);
        }, Math.round(vfxDur * 0.64), 'newton-supernova-boom');
      } else if (isCinemaGoldFullUlt && (!isSeraphUlt || estVolleys || plan.stolenFromId)) {
        const boomAt = cine ? cine.last : hitDelay;
        scheduler.schedule(() => {
          shake('hard');
        }, boomAt, 'cinema-gold-boom');
      }
    }
    scheduler.schedule(() => {
      if (el.ult.classList.contains('show')) el.ult.classList.add('vfx-peak');
    }, isFullscreenCutinUlt ? 220 : 380);
    shake('hard');
    if (!isFoeUlt) haptic(34, ctx.cfg.vibrate);

    const fNode = p === 1 ? el.f1 : el.f2;
    const foeNode = foe === 1 ? el.f1 : el.f2;
    fNode.style.filter = isFoeUlt
      ? 'drop-shadow(0 0 8px rgba(255,74,58,.45))'
      : 'drop-shadow(0 0 8px rgba(255,209,102,.45))';
    // 苏轼/万户/赵云/刘备/孙权/阴丽华大招专属本体姿态同步演出
    if (isSushiUlt && !isFoeUlt) {
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('sushi-vanish');
      }, 110);
      scheduler.schedule(() => {
        fNode.classList.remove('sushi-vanish');
      }, hitDelay + 240);
    } else if (isWanhuUlt && !isFoeUlt) {
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('wanhu-ascend');
      }, 90);
      scheduler.schedule(() => {
        fNode.classList.remove('wanhu-ascend');
      }, hitDelay + 340);
    } else if (effectiveUltId === 'zhaoyun' && !isFoeUlt) {
      const vanishCls = ultAudioSkin === 'knight' ? 'zhaoyun-knight-vanish' : 'zhaoyun-vanish';
      scheduler.schedule(() => {
        if (engine && ultBusy) {
          fNode.classList.add(vanishCls);
          foeNode.classList.add('airborne-lift');
        }
      }, 110);
      scheduler.schedule(() => {
        foeNode.classList.remove('airborne-lift');
      }, hitDelay + Math.max(0, hits.length - 1) * gap + 220);
      scheduler.schedule(() => {
        fNode.classList.remove('zhaoyun-vanish', 'zhaoyun-knight-vanish');
      }, hitDelay + Math.max(0, hits.length - 1) * gap + 480);
    } else if (effectiveUltId === 'mengtian' && ultAudioSkin === 'pharaoh' && !isFoeUlt) {
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('mengtian-pharaoh-ult');
      }, 90);
    } else if (effectiveUltId === 'liubei' && !isFoeUlt) {
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('liubei-ult-stance');
      }, 100);
    } else if (effectiveUltId === 'sunquan' && !isFoeUlt) {
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('sunquan-ult-rise');
      }, 90);
    } else if (effectiveUltId === 'yinlihua' && !isFoeUlt) {
      const ylhUltCls = ultAudioSkin === 'seraph' ? 'yinlihua-seraph-ult' : 'yinlihua-levitate';
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add(ylhUltCls);
      }, 90);
    } else if (isHuatuoUlt) {
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('huatuo-ult-cast');
      }, 90);
    } else if (effectiveUltId === 'songyingxing' && !isFoeUlt) {
      // 无缝交棒给 Canvas 2D 高清蓄力直线冲撞木傀，彻底避免同屏重影
      getConstructPuppetNode(p)?.classList.add('ult-active');
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('songyingxing-ult');
      }, 60);
    } else if (effectiveUltId === 'yuefei' && !isFoeUlt) {
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('yuefei-ult');
      }, 90);
    } else if (isShexiangUlt) {
      foeNode.querySelector('.sx-gu-wrap')?.classList.add('ult-active');
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('shexiang-ult');
      }, 80);
    } else if (isXiaochuoUlt) {
      foeNode.querySelector('.xc-falcon-wrap')?.classList.add('ult-active');
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('xiaochuo-ult');
      }, 80);
    } else if (isNewtonDeityUlt) {
      scheduler.schedule(() => {
        if (engine && ultBusy) fNode.classList.add('newton-deity-ult');
      }, 70);
    }

    // 底部文案区展示绝招与被动
    if (isFoeUlt) {
      el.cpExp.innerHTML = `<b>${escHtml(S.foe.name)} 绝招 · ${escHtml(u.n)}</b>　${escHtml(u.l || '')}`
        + (u.d ? `<br><span style="color:#8fa0c8">${escHtml(u.d)}</span>` : '');
    } else {
      const pv = S.chars[p] && S.chars[p].pas;
      const q = engine.currentQuestion();
      el.cpHint.style.display = 'none';
      el.cpExp.style.display = 'block';
      el.cpExp.innerHTML = `<b>绝招 · ${escHtml(u.n)}</b>　${escHtml(u.l || '')}`
        + (u.d ? `<br><span style="color:#8fa0c8">${escHtml(u.d)}</span>` : '')
        + (pv ? `<br><span style="color:#c9ad78">被动 · ${escHtml(pv.n)}：${escHtml(pv.d)}</span>` : '')
        + `<br>解析：${escHtml(q.exp || '本题暂无解析。')}`;
    }

    hits.forEach((_, i) => {
      scheduler.schedule(() => {
        if (!engine || !ultBusy) return;
        if(!chapter[effectiveUltId+'_'+ultAudioSkin]) spawnBurst(foe, true);
        engine.resolveUltHit(plan, i);
        updateHUD();
      }, hitDelay + i * gap);
    });

    const last = hitDelay + Math.max(0, hits.length - 1) * gap;
    // 对无段数/收尾砸地类绝招（阴丽华浮游炮部署齐射、孙权立盾重燃锐气、赵云九霄坠落砸地），在动画高潮帧即时结算，避免大招播完才干等飘字！
    let extraResolved = false;
    const earlyExtraAt = isSeraphUlt
      ? (isSeraphDeployOnly ? hitDelay : Math.max(120, hitDelay - 120))
      : (isYinlihuaUlt
        ? 540
        : (isSunquanUlt
          ? 620
          : (isHuatuoUlt
            ? (cine ? cine.first : 740)
            : (isZhaoyunUlt ? last + 220 : (isSongyingxingUlt ? last + 40 : (isShexiangUlt ? last + 380 : -1))))));
    if (earlyExtraAt > 0 && earlyExtraAt < last + tailMs - 80) {
      scheduler.schedule(() => {
        if (!engine || !ultBusy || extraResolved) return;
        extraResolved = true;
        engine.resolveUltExtra(plan);
        updateHUD();
      }, earlyExtraAt);
    }

    scheduler.schedule(() => {
      if (!engine) return;
      if (!extraResolved) {
        extraResolved = true;
        engine.resolveUltExtra(plan);
      }
      dmgLock = false;
      ultBusy = false;
      el.ult.classList.remove('show', 'foe', 'vfx-peak', 'cutin-clear');
      ctx.vfx.stop();
      fNode.classList.remove('sushi-vanish', 'wanhu-ascend', 'zhaoyun-vanish', 'zhaoyun-knight-vanish', 'mengtian-pharaoh-ult', 'liubei-ult-stance', 'sunquan-ult-rise', 'yinlihua-levitate', 'yinlihua-seraph-ult', 'yinlihua-seraph-cmd', 'huatuo-ult-cast', 'songyingxing-ult', 'yuefei-ult', 'shexiang-ult', 'xiaochuo-ult', 'newton-deity-ult');
      getConstructPuppetNode(p)?.classList.remove('ult-active');
      const gu=foeNode.querySelector('.sx-gu-wrap');
      if (isShexiangUlt && !plan.reversed && gu?.classList.contains('silk') && !plan.stolenFromId) {
        gu.classList.add('reseed');
        scheduler.schedule(()=>gu.classList.remove('reseed'),560,'gu-respawn-'+foe);
      }
      gu?.classList.remove('ult-active');
      foeNode.querySelector('.xc-falcon-wrap')?.classList.remove('ult-active');
      foeNode.classList.remove('airborne-lift');
      fNode.style.filter = '';
      updateHUD();

      if (isFoeUlt) {
        S.foeAtk = 0;
        renderFoePanel();
        armNext(S.pendingKO ? 1300 : 1800);
        return;
      }

      if (S.pendingKO === foe || S.hp[foe] <= 0) {
        if (S.mode === 'endless' && foe === 2) { levelClear(); return; }
        endGame(foe, 'ko');
        return;
      }
      if (S.hp[p] <= 0) {
        if (S.mode === 'endless') { endEndless(); return; }
        endGame(p, 'ko');
        return;
      }
      if (S.mode === 'endless' && p === 1) {
        S.pendingKO = 0;
        if (opt.manual && opt.resume === 'question') {
          S.phase = 'question';
          timer.resume();
          paintUltBtn();
          return;
        }
        S.phase = 'resolve';
        armNext(1400);
        return;
      }
      S.phase = 'resolve';
      armNext(2400);
    }, last + tailMs);
  }

  /* ---------------- 答题输入与超时 ---------------- */

  function onTimeout() {
    if (!engine || engine.state.phase !== 'question') return;
    timer.stop();
    const q = engine.currentQuestion();
    markOption(q.a, 'correct');
    const res = engine.handleTimeout();
    updateHUD();

    el.cpHint.style.display = 'none';
    el.cpExp.style.display = 'block';

    if (engine.state.mode === 'vs') {
      el.cpExp.innerHTML = `<b>时间到，无人得分。</b><br>正确答案：${'ABCD'[q.a]}．${escHtml(q.opts[q.a])}`;
      armNext(res.kind === 'dotKO' ? 1300 : 2400);
      return;
    }
    handleEndlessPunishUI(res, q);
  }

  function handleEndlessPunishUI(res, q) {
    const S = engine.state;
    const foe = S.foe;
    renderFoePanel();
    updateHUD();

    if (res.kind === 'graced') {
      el.cpExp.innerHTML = `<i>${res.because}，触发「天命所归」免受反击且保留连对！</i>正确答案：<b>${'ABCD'[q.a]}．${escHtml(q.opts[q.a])}</b><br>${escHtml(q.exp || '')}`;
      armNext(1600);
      return;
    }
    if (res.kind === 'dotKO') {
      armNext(1200);
      return;
    }
    if (res.kind === 'foeUlt') {
      el.cpExp.innerHTML = `<b>${escHtml(foe.name)}${foe.kind === 'boss' ? ' 的绝招能量满了！' : ' 的猛攻蓄势待发！'}</b><br>正确答案：<b>${'ABCD'[q.a]}．${escHtml(q.opts[q.a])}</b>`;
      scheduler.schedule(() => runUltSequence(res.plan, {}), 420);
      return;
    }

    const blkTxt = res.blocked > 0
      ? `（护盾抵挡 ${res.blocked}${res.loss - res.blocked > 0 ? `，实扣 ${res.loss - res.blocked}` : ''}）`
      : '';
    const revTxt = res.reversed ? '（已被阴阳反转转化为治疗！）' : '';
    el.cpExp.innerHTML = `<i>${res.because}，${escHtml(foe.name)} 反击${res.reversed ? '' : ` -${res.loss} 血`}${blkTxt}${revTxt}。</i>正确答案：<b>${'ABCD'[q.a]}．${escHtml(q.opts[q.a])}</b><br>${escHtml(q.exp || '')}`;
    armNext(S.pendingKO ? 1300 : 1800);
  }

  function answer(p, idx) {
    if (!engine || engine.state.phase !== 'question' || panelHold || ultBusy || dmgLock || readFreezeLeft > 0) return;
    const S = engine.state;
    if (S.mode !== 'vs' && p !== 1) return;
    if (S.locked[p]) return;

    const q = engine.currentQuestion();
    haptic(12, ctx.cfg.vibrate);

    if (idx === q.a) {
      timer.stop();
      ctx.audio.pick();
      ctx.audio.right();
      markOption(q.a, 'correct');
      document.querySelector(`.abtn[data-p="${p}"][data-i="${q.a}"]`)?.classList.add('hitok');

      const timeRatio = timer.remaining / Math.max(1, S.cfg.time);
      const res = engine.handleCorrect(p, timeRatio);
      updateHUD();

      if (res.kind === 'dotKO') {
        armNext(1200);
        return;
      }
      if (res.kind === 'joanRevive') {
        showExplain(q, p);
        armNext(S.pendingKO ? 1200 : 2100);
        return;
      }
      if (res.kind==='captive' && activeGoldKey(p)==='goujian_ruin'){
        ctx.goldFx?.playAttack('goujian_ruin',p,3-p,{sub:'endure',impact:res.captiveUlt?480:180});
        if(res.captiveUlt)ctx.audio.playSfxKey('fx_ruin_lock',.89);
      }
      if (res.kind === 'stunned' || res.kind === 'frozen' || res.kind === 'captive' || res.kind === 'rocketCharge' || res.kind === 'butterflySummon' || res.kind === 'constructRepair') {
        showExplain(q, p);
        const bfWait = res.kind === 'constructRepair'
          ? (S.pendingKO ? 1450 : 2350)
          : (res.kind === 'butterflySummon' && (S.butterfly[p] || 0) >= 4 ? 2200 : (S.mode === 'endless' ? 1150 : 1850));
        armNext(bfWait);
        return;
      }
      if (res.kind === 'ult') {
        runUltSequence(res.plan, {});
        return;
      }

      // 普通攻击（按角色动作/弹道命中帧精确同步专属攻击音效与爆裂特效）
      const atkHeroId = S.chars[p] ? S.chars[p].id : '';
      const atkSkinId = activeSkinId(p, atkHeroId);
      const impactMs = strike(p);
      ctx.audio.playAttack(atkHeroId, atkSkinId);
      showExplain(q, p);
      dmgLock = true;
      scheduler.schedule(() => {
        if (!engine) return;
        shake('soft');
        spawnBurst(res.foe, false, p);
        legendContact = !!getGoldSkinKey(atkHeroId,atkSkinId);
        try {
          engine.resolveNormalAttack(res.p,res.foe,{fastAnswer:res.fastAnswer,firstStrike:res.firstStrike});
        } finally { legendContact=false; }
        dmgLock = false;
        updateHUD();
        if (S.combo[p] > 0) comboPop(p, S.combo[p]);
        armNext(S.pendingKO ? 950 : 2400);
      }, impactMs, 'atk-hit');
      return;
    }

    // 答错
    ctx.audio.wrong();
    (p === 1 ? el.pad1 : el.pad2).classList.add('off');
    markOption(idx, 'wrongpick');
    const res = engine.handleWrong(p);
    updateHUD();

    if (S.mode === 'endless') {
      timer.stop();
      markOption(q.a, 'correct');
      el.cpHint.style.display = 'none';
      el.cpExp.style.display = 'block';
      handleEndlessPunishUI(res, q);
      return;
    }

    if (res.kind === 'dotKO' || res.kind === 'selfKO') {
      timer.stop();
      markOption(q.a, 'correct');
      showExplain(q, 0);
      armNext(1500);
      return;
    }
    if (res.kind === 'bothWrong') {
      timer.stop();
      markOption(q.a, 'correct');
      el.cpHint.style.display = 'none';
      el.cpExp.style.display = 'block';
      el.cpExp.innerHTML = `<i>两人都答错了，触发反噬扣血（护盾可优先抵挡）。</i>正确答案：<b>${'ABCD'[q.a]}．${escHtml(q.opts[q.a])}</b><br>${escHtml(q.exp || '')}`;
      armNext(3000);
    }
  }

  function releaseManualUlt() {
    if (!engine || panelHold || !engine.canReleaseManualUlt(ultBusy, dmgLock)) return;
    scheduler.cancelTag('resolve');
    timer.pause();
    const { resume, plan } = engine.triggerManualUlt();
    updateHUD();
    runUltSequence(plan, { manual: true, resume });
  }

  /* ---------------- 过关与结算 ---------------- */

  function renderReview(head, idxList) {
    $('#reviewHead').textContent = head;
    const S = engine.state;
    const missSet = new Set(S.miss);
    const list = Array.isArray(idxList) && idxList.length ? idxList : S.order;
    $('#reviewList').innerHTML = list.map((qi, k) => {
      const q = S.items[qi];
      if (!q) return '';
      const bad = missSet.has(qi);
      return `<div class="rv ${bad ? 'bad' : ''}">
        <div class="rvq"><b>${k + 1}.</b>${escHtml(q.q)}</div>
        <div class="rva">答案 ${'ABCD'[q.a]}：${escHtml(q.opts[q.a])}</div>
        ${q.exp ? `<div class="rve">${escHtml(q.exp)}</div>` : ''}
      </div>`;
    }).join('');
  }

  function rate(p) {
    const S = engine.state;
    const total = S.right[p] + S.wrongN[p];
    return total ? Math.round(S.right[p] / total * 100) : 0;
  }

  function showResult(winner, sub) {
    ctx.audio.stopBgm();
    const S = engine.state;
    const t = $('#resTitle');
    if (winner === 1) { t.textContent = `${S.chars[1].name} 胜利！`; t.style.color = '#ffd166'; }
    else if (winner === 2) { t.textContent = `${S.chars[2].name} 胜利！`; t.style.color = '#c9a6ff'; }
    else { t.textContent = '平 局'; t.style.color = '#e8eeff'; }
    $('#resSub').textContent = `${sub}${curScene ? `　·　场景：${curScene.name}` : ''}`;

    const rows = (p) => `
      <div class="stat-player p${p}">
        <div class="pn">${escHtml(S.chars[p].name)}${winner === p ? '<span class="winner-tag">WINNER</span>' : ''}</div>
        <div class="stat-line"><span>剩余血量</span><b>${Math.ceil(S.hp[p])} / ${S.maxhp}</b></div>
        <div class="stat-line"><span>答对题数</span><b>${S.right[p]} 题</b></div>
        <div class="stat-line"><span>答错次数</span><b>${S.wrongN[p]} 次</b></div>
        <div class="stat-line"><span>正确率</span><b>${rate(p)}%</b></div>
        <div class="stat-line"><span>最高连对</span><b>${S.best[p]}</b></div>
      </div>`;

    $('#resStats').innerHTML = rows(1) + rows(2)
      + `<div style="font-size:12px;color:#7f8fb8;line-height:1.7;padding:2px 4px;">
          本局设置：血量 ${S.maxhp} · 普攻 ${S.cfg.dmg} · 自伤 ${S.cfg.self} · 必杀 ${S.cfg.ult}（累计答对 ${engine.ultNeed()} 题）
        </div>`;

    renderReview(`本题库复习清单（共 ${S.order.length} 题，红色为本局答错过的题）`, S.order);
    const retryBtn = $('#retryMissBtn');
    if (retryBtn) {
      retryBtn.style.display = S.miss.length ? 'inline-flex' : 'none';
      retryBtn.textContent = `🔁 只练本局错题 (${S.miss.length})`;
    }
    el.result.classList.add('show');
    paintQuitBtn();
  }

  function endGame(loser, reason) {
    const S = engine.state;
    S.phase = 'over';
    timer.stop();
    scheduler.cancelTag('resolve');
    el.nextBtn.style.display = 'none';
    engine.clearBattleEffects();
    updateHUD();

    let winner = 0;
    const sub = reason === 'ko'
      ? `第 ${S.round + 1} 回合 · K.O.`
      : `${S.order.length} 题战罢 · 按剩余血量判定`;

    if (reason === 'ko') {
      winner = loser === 1 ? 2 : 1;
      (loser === 1 ? el.f1 : el.f2).classList.add('ko');
      scheduler.schedule(() => (winner === 1 ? el.f1 : el.f2).classList.add('win'), 600);
      el.ko.classList.add('show');
      ctx.audio.ko();
      shake('hard');
      scheduler.schedule(() => {
        el.ko.classList.remove('show');
        showResult(winner, sub);
      }, 1900);
    } else {
      if (S.hp[1] > S.hp[2]) winner = 1;
      else if (S.hp[2] > S.hp[1]) winner = 2;
      if (winner) (winner === 1 ? el.f1 : el.f2).classList.add('win');
      ctx.audio.win();
      scheduler.schedule(() => showResult(winner, sub), 700);
    }
  }

  function levelClear() {
    const { bonus, heal } = engine.computeLevelClear();
    const S = engine.state;
    timer.stop();
    scheduler.cancelTag('resolve');
    el.nextBtn.style.display = 'none';
    updateHUD();

    el.f2.classList.add('ko');
    el.ko.classList.add('show');
    ctx.audio.ko();
    shake('hard');
    haptic([0, 45, 55, 70], ctx.cfg.vibrate);
    spawnDmg(2, `+${bonus} 分`, 'score');

    scheduler.schedule(() => {
      el.ko.classList.remove('show');
      el.f2.classList.remove('ko');
      if (!engine || engine.state.phase !== 'over') return;

      const foe = engine.beginLevel(S.level + 1);
      applyBattleScene(foe);
      ctx.audio.syncBattleBgm(S);
      ctx.audio.preloadForChars([S.chars[1].id, foe.id]);
      ctx.vfx.preload([S.chars[1].id, foe.id]);
      applyChars();
      renderFoePanel();
      updateHUD();

      el.readyTxt.textContent = `LEVEL ${S.level}`;
      el.readySub.textContent = `${foe.kind === 'boss' ? 'BOSS · ' : '对手 · '}${foe.name}${heal ? `　·　回血 +${heal}` : ''}`;
      el.readyTxt.style.animation = 'none';
      void el.readyTxt.offsetWidth;
      el.readyTxt.style.animation = '';
      el.ready.classList.add('show');
      ctx.audio.round();

      scheduler.schedule(() => {
        el.ready.classList.remove('show');
        if (!engine || engine.state.phase !== 'ready') return;
        nextEndlessQuestion();
      }, 1050, 'level');
    }, 1200, 'level');
  }

  function showEndlessResult(beat) {
    ctx.audio.stopBgm();
    const S = engine.state;
    const cid = S.chars[1].id;
    const best = ctx.recBest(cid);
    const t = $('#resTitle');
    t.textContent = beat ? '新 纪 录 ！' : '挑 战 结 束';
    t.style.color = beat ? '#ffd166' : '#a9b8dd';
    const bossKilled = Math.max(0, Math.floor((S.level - 1) / ENDLESS_RULES.bossEvery));
    $('#resSub').textContent = `无尽挑战　坚持到第 ${S.level} 关　·　击败 Boss ${bossKilled} 个${curScene ? `　·　场景：${curScene.name}` : ''}`;

    const rk = ctx.recRanking().slice(0, 8);
    const rankLine = rk.length
      ? `<div class="res-rank"><span class="t">角色纪录</span>　${rk.map((x) =>
        `<b style="color:${x.c.id === cid ? '#ffd166' : '#c2cfea'}">${escHtml(x.c.name)} ${x.sc}</b>`).join('　')}</div>`
      : '';

    $('#resStats').innerHTML = `
      <div class="newrec">${beat ? '<span class="badge">NEW RECORD</span>' : ''}</div>
      <div style="text-align:center;margin-bottom:10px">
        <div class="big-score ${beat ? 'rec' : ''}">${S.score}</div>
        <div class="res-best">${escHtml(S.chars[1].name)}的最高 <b>${best}</b> 分${beat ? '　（就是这一局）' : (best ? `　·　还差 ${best - S.score} 分` : '')}</div>
      </div>
      ${rankLine}
      <div class="stat-player p1">
        <div class="pn">${escHtml(S.chars[1].name)}</div>
        <div class="stat-line"><span>到达关卡</span><b>第 ${S.level} 关</b></div>
        <div class="stat-line"><span>击败 Boss</span><b>${bossKilled} 个</b></div>
        <div class="stat-line"><span>答对题数</span><b>${S.right[1]} 题</b></div>
        <div class="stat-line"><span>答错 / 超时</span><b>${S.wrongN[1]} 次</b></div>
        <div class="stat-line"><span>正确率</span><b>${rate(1)}%</b></div>
        <div class="stat-line"><span>最高连对</span><b>${S.best[1]}</b></div>
      </div>
      <div class="res-note">
        每题 ${ENDLESS_RULES.time} 秒；每 ${ENDLESS_RULES.bossEvery} 关一个 Boss（${ENDLESS_RULES.bossHpRate} 倍血量、挨满 ${ENDLESS_RULES.bossCharge} 次反击放绝招）。<br>
        小怪血量为你方 ${Math.round(ENDLESS_RULES.minionHpRate * 100)}%；累计答对 ${engine.ultNeed()} 题可<b>手动释放绝招</b>，击败 Boss 回复 ${Math.round(ENDLESS_RULES.bossHealRate * 100)}% 生命。
      </div>`;

    renderReview(`本局答过的题（共 ${S.seen.length} 题，红色为答错过的题）`, S.seen);
    const retryBtn = $('#retryMissBtn');
    if (retryBtn) {
      retryBtn.style.display = S.miss.length ? 'inline-flex' : 'none';
      retryBtn.textContent = `🔁 只练本局错题 (${S.miss.length})`;
    }
    el.result.classList.add('show');
    paintQuitBtn();
  }

  function endEndless() {
    const S = engine.state;
    S.phase = 'over';
    paintQuitBtn();
    scheduler.reset();
    timer.stop();
    el.ready.classList.remove('show');
    el.nextBtn.style.display = 'none';
    el.f1.classList.add('ko');
    ctx.audio.ko();
    shake('hard');
    haptic([0, 60, 60, 60], ctx.cfg.vibrate);

    const cid = S.chars[1].id;
    const prev = ctx.recBest(cid);
    const beat = S.score > prev;
    ctx.recordEndlessResult(cid, S.score, S.right[1]);
    ctx.homeUI.refreshRecBadges();
    clearEndlessSave(ctx.storage);

    scheduler.schedule(() => showEndlessResult(beat), 1400);
  }

  /* ---------------- 开局、待机、回首页、无尽续玩 ---------------- */

  function resetVisuals() {
    stopReadFreeze(true);
    el.f1.className = 'fighter f1';
    el.f2.className = 'fighter f2';
    el.f1.style.filter = '';
    el.f2.style.filter = '';
    el.fx.innerHTML = '';
    el.ko.classList.remove('show');
    el.ready.classList.remove('show');
    el.domainBanner?.classList.remove('show', 'gold', 'huatuo', 'newton', 'dual', 'ashoka', 'perfume');
    const dbTitle = el.domainBanner?.querySelector('.db-title');
    if (dbTitle) dbTitle.textContent = '领域展开';
    document.body.classList.remove('joan-final-stand');
    el.joanIntroBanner?.classList.remove('show');
    el.f1?.classList.remove('joan-duel-active');
    el.f2?.classList.remove('joan-duel-active');
    if (el.poise1) { el.poise1.classList.remove('on'); el.poise1.innerHTML = ''; }
    if (el.poise2) { el.poise2.classList.remove('on'); el.poise2.innerHTML = ''; }
    ctx.backdrop?.reset();
    el.result.classList.remove('show');
    el.ult.classList.remove('show', 'foe', 'vfx-peak');
    el.xishiField?.classList.remove('on', 'surged', 'gold-mode', 'dual-field', 'double-stack');
    el.huatuoField?.classList.remove('on', 'surged', 'dual-field', 'double-stack');
    el.f1?.classList.remove('sushi-vanish', 'wanhu-ascend', 'zhaoyun-vanish', 'zhaoyun-knight-vanish', 'mengtian-pharaoh-ult', 'liubei-ult-stance', 'sunquan-ult-rise', 'yinlihua-levitate', 'yinlihua-seraph-ult', 'yinlihua-seraph-cmd', 'huatuo-ult-cast', 'songyingxing-ult', 'yuefei-ult', 'syx-exposed', 'yuefei-nufa', 'airborne-float', 'airborne-lift', 'airborne-slam', 'betray-hit');
    el.f2?.classList.remove('sushi-vanish', 'wanhu-ascend', 'zhaoyun-vanish', 'zhaoyun-knight-vanish', 'mengtian-pharaoh-ult', 'liubei-ult-stance', 'sunquan-ult-rise', 'yinlihua-levitate', 'yinlihua-seraph-ult', 'yinlihua-seraph-cmd', 'huatuo-ult-cast', 'songyingxing-ult', 'yuefei-ult', 'syx-exposed', 'yuefei-nufa', 'airborne-float', 'airborne-lift', 'airborne-slam', 'betray-hit');
    el.f1?.style.removeProperty('--air-y');
    el.f2?.style.removeProperty('--air-y');
    el.f1?.querySelector('.bf-orbit-wrap')?.remove();
    el.f2?.querySelector('.bf-orbit-wrap')?.remove();
    el.arena?.querySelectorAll('.syx-puppet-wrap').forEach((n) => n.remove());
    el.f1?.querySelector('.syx-puppet-wrap')?.remove();
    el.f2?.querySelector('.syx-puppet-wrap')?.remove();
    ctx.vfx.stop();
    ctx.goldFx?.clear();
    ctx.xishiGoldField?.setState(false, false);
    [el.anni1, el.anni2, el.anniB].forEach((n) => { if (n) n.style.width = '0%'; });
    [el.shield1, el.shield2, el.shieldB].forEach((n) => clearShield(n));
    unlockBoth();
  }

  function pickRandomHero(excludeId = '') {
    const pool = (excludeId && HEROES.length > 1)
      ? HEROES.filter((h) => h.id !== excludeId)
      : HEROES;
    return pool[Math.floor(Math.random() * pool.length)] || HEROES[0];
  }

  function pickRandomSkin(heroId) {
    const skins = getHeroSkins(heroId, false);
    const chosen = skins[Math.floor(Math.random() * skins.length)] || skins[0];
    return chosen ? chosen.id : 'default';
  }

  function resolveMatchRoster(isIdle = false) {
    if (isIdle) {
      matchSkins = { 1: null, 2: null };
      const p1 = ACTIVE_HERO_MAP[ctx.cfg.p1] ? ctx.cfg.p1 : HEROES[0].id;
      const p2 = ACTIVE_HERO_MAP[ctx.cfg.p2] ? ctx.cfg.p2 : (HEROES[1] || HEROES[0]).id;
      return { p1, p2, rand1: false, rand2: false };
    }
    const rand1 = ctx.cfg.p1 === RANDOM_HERO_ID;
    const rand2 = ctx.cfg.p2 === RANDOM_HERO_ID;
    let p1 = rand1 ? pickRandomHero().id : (ACTIVE_HERO_MAP[ctx.cfg.p1] ? ctx.cfg.p1 : HEROES[0].id);
    let p2 = rand2
      ? pickRandomHero(rand1 ? p1 : '').id
      : (ACTIVE_HERO_MAP[ctx.cfg.p2] ? ctx.cfg.p2 : (HEROES[1] || HEROES[0]).id);
    matchSkins = {
      1: rand1 ? pickRandomSkin(p1) : null,
      2: rand2 ? pickRandomSkin(p2) : null,
    };
    return { p1, p2, rand1, rand2 };
  }

  function buildNewEngine(items, cfgOverride = null) {
    ctx.heat.decay();
    const cap = (ctx.cfg.mode !== 'endless' && ctx.cfg.pick > 0)
      ? Math.min(ctx.cfg.pick, items.length)
      : items.length;
    const picked = cap < items.length
      ? ctx.heat.pickTop(items, cap, ctx.cfg.shuffle)
      : items.slice();
    const order = ctx.heat.buildOrder(picked, ctx.cfg.shuffle);
    return new BattleEngine({
      cfg: cfgOverride ? { ...ctx.cfg, ...cfgOverride } : ctx.cfg,
      items: picked,
      order,
      onEvent: handleEngineEvent,
    });
  }

  function setupIdle() {
    scheduler.reset();
    timer.stop();
    stopReadFreeze(true);
    ultBusy = false;
    dmgLock = false;
    const roster = resolveMatchRoster(true);
    engine = buildNewEngine(ctx.activeBank.items || [], { p1: roster.p1, p2: roster.p2 });
    engine.state.phase = 'boot';
    if (engine.state.mode === 'endless') {
      engine.beginLevel(1);
      engine.state.phase = 'boot';
    }
    applyChars();
    buildDots();
    updateHUD();
    if (engine.state.mode === 'endless') renderFoePanel();
    timer.set(engine.state.cfg.time, engine.state.cfg.time);
    paintQuitBtn();
  }

  async function startGame(customItems = null) {
    stopAttackPreview();
    if (checkWipSelectionBlocked()) return false;
    if (!Array.isArray(customItems)) {
      await ctx.refreshActiveBank(ctx.cfg.mode === 'endless');
    }
    const poolItems = Array.isArray(customItems) && customItems.length
      ? customItems
      : ctx.activeBank.items;
    if (!poolItems.length) {
      toast('题库是空的，请先在「题库」面板导入或新增题目', 'err');
      return false;
    }

    scheduler.reset();
    timer.stop();
    ctx.audio.stopBgm();
    resetVisuals();
    ultBusy = false;
    dmgLock = false;
    panelHold = false;

    const roster = resolveMatchRoster(false);
    engine = buildNewEngine(poolItems, { p1: roster.p1, p2: roster.p2 });
    const S = engine.state;
    if (S.mode === 'endless') {
      clearEndlessSave(ctx.storage);
      engine.beginLevel(1);
    }

    setScene(ctx.cfg.stageRandom ? null : (lastBattleScene || SCENES[0]));
    engine.applyStartPassives();
    applyChars();
    buildOptions();
    buildDots();
    updateHUD();
    if (S.mode === 'endless') renderFoePanel();

    // 按当前上场角色与皮肤按需异步预加载音效与大招特效贴图！
    const activeIds = [S.chars[1].id, S.chars[2].id];
    const activeSkins = [activeSkinId(1, S.chars[1].id), S.mode === 'vs' ? activeSkinId(2, S.chars[2].id) : 'default'];
    ctx.audio.preloadCoreSfx();
    ctx.audio.preloadForChars(activeIds, activeSkins);
    ctx.vfx.preload(activeIds);
    activeGoldKey(1, S.chars[1].id);
    if (S.mode === 'vs') activeGoldKey(2, S.chars[2].id);

    // 修复原版 Bug：双人模式与无尽模式开局均同步启动国风 BGM！
    ctx.audio.syncBattleBgm(S);

    el.start.classList.remove('show');
    el.result.classList.remove('show');
    toggleOverlay('settings', false);
    paintQuitBtn();

    el.ready.classList.add('show');
    if (S.mode === 'endless') {
      el.readyTxt.textContent = 'LEVEL 1';
      el.readySub.textContent = `${S.foe.kind === 'boss' ? 'BOSS · ' : '对手 · '}${S.foe.name}${curScene ? `　·　${curScene.name}` : ''}`;
    } else {
      el.readyTxt.textContent = 'READY';
      if (roster.rand1 || roster.rand2) {
        const fmtSide = (side) => {
          const ch = S.chars[side];
          const sk = resolveHeroSkin(ch.id, activeSkinId(side, ch.id));
          return sk && sk.id !== 'default' ? `${ch.name}（${sk.name}）` : ch.name;
        };
        el.readySub.textContent = `${fmtSide(1)} VS ${fmtSide(2)}${curScene ? `　·　${curScene.name}` : ''}`;
      } else {
        el.readySub.textContent = curScene ? `STAGE · ${curScene.name}` : '';
      }
    }
    el.readyTxt.style.animation = 'none';
    void el.readyTxt.offsetWidth;
    el.readyTxt.style.animation = '';
    ctx.audio.pick();

    scheduler.schedule(() => {
      el.readyTxt.textContent = 'FIGHT!';
      el.readyTxt.style.animation = 'none';
      void el.readyTxt.offsetWidth;
      el.readyTxt.style.animation = '';
      ctx.audio.round();
    }, 850, 'ready-fight');

    scheduler.schedule(() => {
      el.ready.classList.remove('show');
      renderQuestion();
      if (engine && (
        (engine.state.fieldXishi[1] || 0) > 0 || (engine.state.fieldXishi[2] || 0) > 0
        || (engine.state.fieldHuatuo[1] || 0) > 0 || (engine.state.fieldHuatuo[2] || 0) > 0
      )) {
        showDomainBanner(0);
      }
    }, 1500, 'ready-go');

    return true;
  }

  function goHome() {
    scheduler.reset();
    timer.stop();
    ctx.audio.stopBgm();
    resetVisuals();
    setupIdle();
    setScene(HOME_SCENE);
    el.start.classList.add('show');
    ctx.homeUI.refreshTitle();
  }

  /* ---------------- 无尽暂停 / 保存 / 续玩 ---------------- */

  function esBox(k, v) {
    return `<div><span>${k}</span><b>${escHtml(String(v))}</b></div>`;
  }

  function askResume() {
    const sv = ctx.getEndlessSave();
    if (!sv) return false;
    const d = new Date(sv.at || Date.now());
    const pad = (n) => (n < 10 ? '0' : '') + n;
    const who = HERO_MAP[sv.char] ? HERO_MAP[sv.char].name : '';
    $('#resumeSub').textContent = `上次停在 ${d.getMonth() + 1} 月 ${d.getDate()} 日 ${pad(d.getHours())}:${pad(d.getMinutes())}${who ? `　·　${who}` : ''}${sv.title ? `　·　${sv.title}` : ''}`;
    const sh = sv.buffs ? (sv.buffs.shield?.[1] || 0) : (sv.shield || 0);
    $('#resumeSum').innerHTML = esBox('关卡', `第 ${sv.level || 1} 关`)
      + esBox('分数', sv.score || 0)
      + esBox('答对', `${sv.answered || 0} 题`)
      + esBox('血量', Math.ceil(sv.hp || 0))
      + (sh > 0 ? esBox('护盾', `${Math.round(sh)} 层`) : '');
    toggleOverlay('resume', true);
    return true;
  }

  async function loadEndlessIntoStage(sv) {
    const idx = await ctx.bankStore.buildQuestionIndex();
    const restored = restoreEndlessItems(sv, idx);
    if (!restored) return false;

    ctx.cfg.mode = 'endless';
    if (HERO_MAP[sv.char]) ctx.cfg.p1 = sv.char;
    ctx.saveCfg();

    scheduler.reset();
    timer.stop();
    resetVisuals();
    ultBusy = false;
    dmgLock = false;
    toggleOverlay('settings', false);

    engine = new BattleEngine({
      cfg: ctx.cfg,
      items: restored.items,
      order: restored.order,
      onEvent: handleEngineEvent,
    });
    applySnapshotToEngine(engine, sv, restored);

    const S = engine.state;
    const bossSc = S.foe.kind === 'boss' ? BOSS_SCENES[S.foe.id] : null;
    const sc = bossSc || ALL_SCENES.find((x) => x.id === sv.scene) || null;
    setScene(sc || (ctx.cfg.stageRandom ? null : (lastBattleScene || SCENES[0])), true);
    ctx.audio.syncBattleBgm(S);
    ctx.audio.preloadCoreSfx();
    ctx.audio.preloadForChars([S.chars[1].id, S.foe.id], [activeSkinId(1, S.chars[1].id), 'default']);
    ctx.vfx.preload([S.chars[1].id, S.foe.id]);

    ctx.homeUI.applyModeUI();
    applyChars();
    buildOptions();
    buildDots();
    updateHUD();
    renderFoePanel();
    el.start.classList.remove('show');
    el.result.classList.remove('show');
    paintQuitBtn();
    return true;
  }

  async function resumeEndless() {
    const sv = ctx.getEndlessSave();
    if (!sv || !(await loadEndlessIntoStage(sv))) {
      toast('存档已失效，已清除', 'err');
      clearEndlessSave(ctx.storage);
      ctx.homeUI.applyModeUI();
      return false;
    }
    const S = engine.state;
    el.readyTxt.textContent = `LEVEL ${S.level}`;
    el.readySub.textContent = `继续挑战 · ${S.foe.kind === 'boss' ? 'BOSS · ' : ''}${S.foe.name}　·　${S.score} 分`;
    el.readyTxt.style.animation = 'none';
    void el.readyTxt.offsetWidth;
    el.readyTxt.style.animation = '';
    el.ready.classList.add('show');
    ctx.audio.round();
    scheduler.schedule(() => {
      el.ready.classList.remove('show');
      if (!engine || engine.state.phase !== 'ready') return;
      renderQuestion();
    }, 1150, 'resume-go');
    return true;
  }

  async function abandonEndless() {
    const sv = ctx.getEndlessSave();
    if (!sv) return;
    if (!(await loadEndlessIntoStage(sv))) {
      clearEndlessSave(ctx.storage);
      startGame();
      return;
    }
    clearEndlessSave(ctx.storage);
    endEndless();
  }

  function checkWipSelectionBlocked() {
    const wipPicks = [ctx.cfg.p1, ctx.cfg.p2]
      .map((id) => PREVIEW_HERO_MAP[id])
      .filter(Boolean);
    if (!wipPicks.length) return false;
    const names = [...new Set(wipPicks.map((c) => `「${c.name}」`))].join('、');
    toast(`${names}正在开发中，仅供预览，请换选已上线英杰后再开始对战`, 'err');
    ctx.audio.wrong?.();
    const btn = $('#startBtn');
    if (btn) {
      btn.classList.remove('wip-shake');
      void btn.offsetWidth;
      btn.classList.add('wip-shake');
      setTimeout(() => btn.classList.remove('wip-shake'), 420);
    }
    return true;
  }

  function requestStart() {
    if (checkWipSelectionBlocked()) return false;
    if (ctx.cfg.mode === 'endless' && ctx.getEndlessSave() && !$('#resume').classList.contains('show')) {
      askResume();
      return false;
    }
    return startGame();
  }

  function onSettingsToggle(opened) {
    panelHold = opened;
    if (opened) {
      pauseReadFreeze();
      timer.pause();
      scheduler.cancelTag('resolve');
    } else if (engine) {
      if (engine.state.phase === 'question') {
        if (readFreezeLeft > 0) resumeReadFreeze();
        else timer.resume();
      } else if (engine.state.phase === 'resolve' && !dmgLock && !ultBusy) {
        armNext(700);
      }
    }
  }

  function bindEvents() {
    // 答题按钮委托
    document.getElementById('controls')?.addEventListener('click', (e) => {
      const b = e.target.closest('.abtn');
      if (!b) return;
      answer(Number(b.dataset.p), Number(b.dataset.i));
    });

    // 无尽模式下直接点选项即可作答
    el.opts?.addEventListener('click', (e) => {
      const o = e.target.closest('.opt');
      if (!o || !engine || engine.state.phase !== 'question' || engine.state.mode === 'vs') return;
      answer(1, Number(o.dataset.i));
    });

    el.nextBtn?.addEventListener('click', () => {
      if (engine && engine.state.phase === 'resolve') advance();
    });
    el.ultBtn?.addEventListener('click', () => releaseManualUlt());

    $('#startBtn')?.addEventListener('click', () => requestStart());
    $('#againBtn')?.addEventListener('click', () => {
      el.result.classList.remove('show');
      requestStart();
    });
    $('#retryMissBtn')?.addEventListener('click', () => {
      if (!engine || !engine.state.miss.length) return;
      const missed = engine.state.miss.map((qi) => engine.state.items[qi]).filter(Boolean);
      if (!missed.length) return;
      el.result.classList.remove('show');
      toast(`开启错题专项复习（共 ${missed.length} 题）`, 'ok');
      startGame(missed);
    });
    $('#backBtn')?.addEventListener('click', () => goHome());
    $('#resCloseBtn')?.addEventListener('click', () => goHome());
    $('#homeBtn')?.addEventListener('click', () => {
      if (!engine || engine.state.phase === 'boot' || engine.state.phase === 'over') {
        goHome();
        return;
      }
      if (engine.state.mode === 'endless') {
        $('#quitBtn')?.click();
        return;
      }
      pauseReadFreeze();
      timer.pause();
      scheduler.cancelTag('resolve');
      appConfirm('确定结束当前对局并返回首页？', () => goHome(), () => {
        if (!engine) return;
        if (engine.state.phase === 'question') {
          if (readFreezeLeft > 0) resumeReadFreeze();
          else timer.resume();
        } else if (engine.state.phase === 'resolve' && !dmgLock && !ultBusy) armNext(1400);
      });
    });

    // 无尽退出/保存/续玩弹窗按钮
    $('#quitBtn')?.addEventListener('click', () => {
      if (!engine || engine.state.mode !== 'endless') return;
      const S = engine.state;
      if (!['question', 'resolve', 'ready'].includes(S.phase)) {
        toast('正在切关，稍等一下再点退出');
        return;
      }
      timer.pause();
      scheduler.cancelTag('resolve');
      $('#quitSub').textContent = `第 ${S.level} 关 · ${S.foe ? S.foe.name : '对手'}　·　已答对 ${S.answered} 题`;
      $('#quitSum').innerHTML = esBox('关卡', `第 ${S.level} 关`)
        + esBox('分数', S.score)
        + esBox('血量', `${Math.ceil(S.hp[1])} / ${S.cfg.hp}`)
        + ((S.shield[1] || 0) > 0 ? esBox('护盾', `${Math.round(S.shield[1])} 层`) : '');
      toggleOverlay('quit', true);
    });

    $('#quitSave')?.addEventListener('click', () => {
      toggleOverlay('quit', false);
      const snap = createEndlessSnapshot(engine.state, {
        sceneId: curScene ? curScene.id : '',
        title: ctx.activeBank.title,
        sub: ctx.activeBank.sub,
      });
      if (snap) {
        ctx.saveEndlessSave(snap);
        toast('完整进度已保存，下次点开无尽挑战可接着打', 'ok');
        goHome();
      } else {
        toast('保存失败，当前局缺少题目信息', 'err');
      }
    });

    $('#quitGiveup')?.addEventListener('click', () => {
      toggleOverlay('quit', false);
      if (!engine) return;
      clearEndlessSave(ctx.storage);
      endEndless();
    });

    $('#quitBack')?.addEventListener('click', () => {
      toggleOverlay('quit', false);
      if (!engine) return;
      if (engine.state.phase === 'question') timer.resume();
      else if (engine.state.phase === 'resolve') armNext(1800);
    });

    $('#resumeGo')?.addEventListener('click', async () => {
      toggleOverlay('resume', false);
      if (!(await resumeEndless())) startGame();
    });
    $('#resumeDrop')?.addEventListener('click', () => {
      toggleOverlay('resume', false);
      abandonEndless();
    });
  }

  return {
    bindEvents,
    setupIdle,
    startGame,
    requestStart,
    goHome,
    answer,
    advance,
    releaseManualUlt,
    askResume,
    onSettingsToggle,
    setScene,
    syncIdleChars() {
      if (!engine || engine.state.phase !== 'boot') return;
      engine.state.chars[1] = ACTIVE_HERO_MAP[ctx.cfg.p1] || HEROES[0];
      if (engine.state.mode === 'vs') {
        engine.state.chars[2] = ACTIVE_HERO_MAP[ctx.cfg.p2] || HEROES[1] || HEROES[0];
      }
      applyChars();
      buildDots();
      updateHUD();
    },
    syncModeChrome() {
      buildDots();
      if (engine && engine.state.mode === 'endless') renderFoePanel();
      paintQuitBtn();
      paintBuffs();
      paintUltBtn();
    },
    syncDotsAndHud() {
      buildDots();
      updateHUD();
    },
    playAttackPreview(charId, skinId = 'default', actorSide = 1, callbacks = {}) {
      stopAttackPreview();
      const side = actorSide === 2 ? 2 : 1;
      const foe = side === 1 ? 2 : 1;
      const dir = side === 1 ? 1 : -1;
      const spec = HERO_ATK_STYLE[charId] || HERO_ATK_STYLE.default;
      const gk = getGoldSkinKey(charId, skinId);
      if (gk) preloadGoldSkinSprites(gk);

      previewOverride = {
        side,
        foe,
        charId,
        skinId: skinId || 'default',
        pos: {
          1: { x: 426, y: 472 },
          2: { x: 1014, y: 472 },
        },
      };
      el.fx?.classList.add('preview-mode');
      ctx.goldFx?.setPreviewMode(true);
      ctx.audio.preloadForChars([charId], [skinId || 'default']);
      ctx.audio.playAttack(charId, skinId || 'default');

      const dst = previewOverride.pos[foe];
      let dur = spec.dur || 680;
      let impact = spec.impact || 280;
      if (gk === 'mengtian_pharaoh' || gk === 'zhaoyun_knight') dur = 840;
      else if (gk === 'yinlihua_seraph') { dur = 920; impact = 360; }
      else if (gk === 'newton_deity') dur = 700;

      if (chapter[gk] && ctx.goldFx) {
        if(gk==='songyingxing_toy'){impact=445;dur=865}
        ctx.goldFx.playAttack(gk,side,foe,{impact,isPreview:true,strokes:3});
      } else if (charId === 'wangxizhi') {
        schedulePreview(() => {
          if (!previewOverride) return;
          spawnHeroSpecialFx('wangxizhi-chain', side, foe, { strokes: 3 });
        }, 95);
        dur = Math.max(dur, 860);
      } else if (charId === 'liubei') {
        [0, 1].forEach((idx) => {
          const isRen = idx === 0;
          const sdir = idx === 1 ? -dir : dir;
          schedulePreview(() => {
            if (!previewOverride) return;
            spawnSpriteFx(atkVfxImg(isRen ? 'liubei_ren' : 'liubei_yi'), dst, {
              w: 350,
              sx: -190 * sdir, sy: idx === 1 ? 22 : -26,
              ex: 34 * sdir, ey: idx === 1 ? -10 : 8,
              ex2: 135 * sdir, ey2: idx === 1 ? -24 : 18,
              rot: (idx === 1 ? -14 : 14) * sdir,
              rot2: (idx === 1 ? -4 : 6) * sdir,
              sc0: 0.56, sc1: 1.14, sc2: 1.26,
              flip: sdir < 0, dur: 380,
              glow: isRen ? 'rgba(45, 212, 191, 0.96)' : 'rgba(251, 191, 36, 0.96)',
            });
          }, 115 + idx * 165);
        });
      } else if (charId === 'songyingxing') {
        const puppetKey = skinId === 'modern' ? 'songyingxing_modern_puppet' : 'songyingxing_puppet';
        schedulePreview(() => {
          if (!previewOverride) return;
          spawnSpriteFx(atkVfxImg(puppetKey), dst, {
            w: 220,
            sx: -240 * dir, sy: -175,
            ex: -12 * dir, ey: 14,
            ex2: -36 * dir, ey2: -8,
            rot: 10 * dir, rot2: -4 * dir,
            sc0: 0.72, sc1: 1.08, sc2: 0.96,
            flip: dir < 0, dur: 460,
            glow: skinId === 'modern' ? 'rgba(52, 211, 153, 0.90)' : 'rgba(251, 191, 36, 0.90)',
          });
        }, 70);
        schedulePreview(() => {
          if (!previewOverride) return;
          spawnConstructSlamFx(side, foe);
          shake('soft');
        }, 235);
      } else if (charId === 'yinlihua' && gk === 'yinlihua_seraph') {
        schedulePreview(() => {
          if (!previewOverride) return;
          ctx.goldFx?.playAttack('yinlihua_seraph', side, foe, { sub: 'summon', slotIdx: 0, isPreview: true });
        }, 70);
        schedulePreview(() => {
          if (!previewOverride) return;
          ctx.goldFx?.playAttack('yinlihua_seraph', side, foe, { sub: 'beamShot', isLastBig: true, isPreview: true });
        }, 290);
      } else {
        if (spec.anim === 'backstab' && gk !== 'xiedaoyun_bluerose') {
          schedulePreview(() => {
            if (!previewOverride) return;
            spawnBackstabSlash(foe);
          }, Math.max(80, impact - 40));
        }
        if (spec.fx) {
          schedulePreview(() => {
            if (!previewOverride) return;
            spawnHeroSpecialFx(spec.fx, side, foe);
          }, spec.fxAt || 110);
        } else if (gk && ctx.goldFx) {
          schedulePreview(() => {
            if (!previewOverride) return;
            ctx.goldFx.playAttack(gk, side, foe, { isPreview: true });
          }, Math.max(80, impact - 60));
        }
        if (spec.proj) {
          schedulePreview(() => {
            if (!previewOverride) return;
            spawnProjectile(side, foe, spec.proj);
          }, spec.projAt || 100);
        }
      }

      schedulePreview(() => {
        if (!previewOverride) return;
        spawnBurst(foe, false, side);
        if (callbacks.onImpact) callbacks.onImpact();
      }, impact);

      schedulePreview(() => {
        stopAttackPreview();
        if (callbacks.onDone) callbacks.onDone();
      }, dur + 520);

      return { anim: spec.anim || 'cast', dur, impact };
    },
    stopAttackPreview,
    getEngine: () => engine,
  };
}
