/**
 * 历史大乱斗 —— 模块化前端入口
 * 明确有序的异步启动管线，彻底告别 TDZ、隐式全局状态与键盘穿透。
 */

import {
  APP_VERSION,
  BALANCE_VER,
  DEFAULTS,
  PREV_DEFAULTS,
  STORAGE_KEYS,
  clamp,
} from './core/constants.js';
import { StorageAdapter } from './storage/adapter.js';
import { BankStore } from './bank/bank-store.js';
import { HeatTracker } from './core/heat.js';
import { loadEndlessSave } from './core/endless-save.js';
import { ACTIVE_HERO_MAP, HERO_MAP, HEROES, PREVIEW_HERO_MAP, resolveHeroSkin } from './data/characters.js';
import { normalizeCharId } from './data/id-migration.js';
import { HOME_SCENE } from './data/scenes.js';
import { AudioEngine } from './audio/engine.js';
import { UltVfxEngine } from './vfx/ult-vfx.js';
import { GoldStageFxEngine, XishiGoldFieldRenderer } from './vfx/gold-skin-vfx.js';
import { BattleBackdropEngine } from './vfx/battle-backdrop.js';
import { initViewport, toggleFullscreen } from './ui/viewport.js';
import {
  initConfirmDialog,
  isAnyModalOpen,
  isTypingTarget,
  setSettingsToggleHook,
  toast,
  toggleOverlay,
} from './ui/modals.js';
import { createHomeUI } from './ui/home-ui.js';
import { createSettingsUI } from './ui/settings-ui.js';
import { createBattleUI } from './ui/battle-ui.js';
import { createUpdateUI } from './ui/update-ui.js';

function loadConfig(storage) {
  const d = { ...DEFAULTS, cart: [], skins: { 1: {}, 2: {} } };
  const s = storage.getJson(STORAGE_KEYS.CFG, null);
  if (s && typeof s === 'object') {
    ['hp', 'dmg', 'self', 'ult', 'ultAt', 'time', 'readTime', 'pick'].forEach((k) => {
      if (typeof s[k] === 'number' && Number.isFinite(s[k])) d[k] = s[k];
    });
    ['shuffle', 'stageRandom', 'vibrate'].forEach((k) => {
      if (typeof s[k] === 'boolean') d[k] = s[k];
    });
    const p1 = s.p1 === 'random' ? 'random' : normalizeCharId(s.p1);
    const p2 = s.p2 === 'random' ? 'random' : normalizeCharId(s.p2);
    if (p1 === 'random' || ACTIVE_HERO_MAP[p1]) d.p1 = p1;
    if (p2 === 'random' || ACTIVE_HERO_MAP[p2]) d.p2 = p2;
    if (s.skins && typeof s.skins === 'object') {
      [1, 2].forEach((side) => {
        const srcMap = s.skins[side] || s.skins[String(side)];
        if (srcMap && typeof srcMap === 'object') {
          for (const [hid, sid] of Object.entries(srcMap)) {
            const norm = normalizeCharId(hid);
            if ((ACTIVE_HERO_MAP[norm] || PREVIEW_HERO_MAP[norm]) && typeof sid === 'string') {
              d.skins[side][norm] = sid;
            }
          }
        }
      });
    }
    // 无限模式暂已下线重做，统一锁定双人对战
    d.mode = 'vs';
    if (s.pool === 'cart' || s.pool === 'lesson') d.pool = s.pool;
    if (Array.isArray(s.cart)) d.cart = s.cart.filter((x) => typeof x === 'string').slice(0, 300);

    if (s.bal !== BALANCE_VER) {
      ['hp', 'dmg', 'self'].forEach((k) => {
        if (s[k] === PREV_DEFAULTS[k]) d[k] = DEFAULTS[k];
      });
      d.bal = BALANCE_VER;
    }
  }
  d.hp = clamp(Math.round(d.hp), 20, 999);
  d.dmg = clamp(Math.round(d.dmg), 1, 300);
  d.self = clamp(Math.round(d.self), 0, 300);
  d.ult = clamp(Math.round(d.ult), 1, 500);
  d.ultAt = clamp(Math.round(d.ultAt), 2, 8);
  d.time = clamp(Math.round(d.time), 3, 120);
  d.readTime = clamp(Math.round(d.readTime), 0, 15);
  d.pick = clamp(Math.round(d.pick), 0, 500);
  return d;
}

function loadRecord(storage, cfg) {
  const rec = storage.getJson(STORAGE_KEYS.RECORD, null) || { best: 0, bestAt: '', plays: 0, totalRight: 0, byChar: {} };
  if (typeof rec.best !== 'number' || !Number.isFinite(rec.best)) rec.best = 0;
  const migratedByChar = {};
  if (rec.byChar && typeof rec.byChar === 'object') {
    for (const [k, v] of Object.entries(rec.byChar)) {
      const nid = normalizeCharId(k);
      if (HERO_MAP[nid] && typeof v === 'number' && Number.isFinite(v)) {
        migratedByChar[nid] = Math.max(migratedByChar[nid] || 0, v);
      }
    }
  }
  if (!Object.keys(migratedByChar).length && rec.best > 0 && HERO_MAP[cfg.p1]) {
    migratedByChar[cfg.p1] = rec.best;
  }
  rec.byChar = migratedByChar;
  return rec;
}

function todayStr() {
  const d = new Date();
  const p = (n) => (n < 10 ? '0' : '') + n;
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function bootstrap() {
  // 0. 检查兼容模式标记（由 Electron preload 或 URL ?safe=1 透传）
  const isSafe = (window.portableAPI && window.portableAPI.safe)
    || new URLSearchParams(location.search).get('safe') === '1';
  if (isSafe) document.documentElement.classList.add('compat');

  const viewport = initViewport();
  initConfirmDialog();

  const storage = new StorageAdapter({
    onError(msg) {
      toast(msg, 'err');
    },
  });
  const bankStore = new BankStore(storage);
  // 并行启动存储加载与题库目录拉取，缩短冷启动等待
  bankStore.prefetchCatalog();
  await storage.init();

  window.addEventListener('beforeunload', () => storage.flushOnUnload());

  await bankStore.init();

  const heat = new HeatTracker(storage);
  const cfg = loadConfig(storage);
  const rec = loadRecord(storage, cfg);
  const audio = new AudioEngine();
  const vfx = new UltVfxEngine(document.getElementById('ultVfxCanvas'));
  const goldFx = new GoldStageFxEngine(document.getElementById('goldStageCanvas'));
  const xishiGoldField = new XishiGoldFieldRenderer(document.getElementById('xishiGoldCanvas'));
  const backdrop = new BattleBackdropEngine(
    document.getElementById('battleBackdropCanvas'),
    document.getElementById('stageOverlayCanvas'),
  );

  const ctx = {
    storage,
    bankStore,
    heat,
    cfg,
    audio,
    vfx,
    goldFx,
    xishiGoldField,
    backdrop,
    activeBank: { title: '', sub: '', items: [], mixed: false, pool: 0 },
    homeUI: null,
    settingsUI: null,
    battleUI: null,

    saveCfg() {
      storage.setJson(STORAGE_KEYS.CFG, cfg);
    },
    getSkin(side, heroId) {
      const s = side === 2 ? 2 : 1;
      const hid = normalizeCharId(heroId || cfg[`p${s}`]);
      const raw = (cfg.skins && cfg.skins[s] && cfg.skins[s][hid]) || 'default';
      return resolveHeroSkin(hid, raw).id;
    },
    setSkin(side, heroId, skinId) {
      const s = side === 2 ? 2 : 1;
      const hid = normalizeCharId(heroId || cfg[`p${s}`]);
      if (!cfg.skins) cfg.skins = { 1: {}, 2: {} };
      if (!cfg.skins[s]) cfg.skins[s] = {};
      cfg.skins[s][hid] = resolveHeroSkin(hid, skinId).id;
      this.saveCfg();
    },
    recBest(cid) {
      const v = rec.byChar[normalizeCharId(cid)];
      return (typeof v === 'number' && Number.isFinite(v)) ? v : 0;
    },
    recRanking() {
      return Object.keys(rec.byChar)
        .filter((cid) => HERO_MAP[cid] && rec.byChar[cid] > 0)
        .map((cid) => ({ c: HERO_MAP[cid], sc: rec.byChar[cid] }))
        .sort((a, b) => b.sc - a.sc);
    },
    recordEndlessResult(cid, score, rightCount) {
      const nid = normalizeCharId(cid);
      if (score > (rec.byChar[nid] || 0)) rec.byChar[nid] = score;
      if (score > rec.best) {
        rec.best = score;
        rec.bestAt = todayStr();
      }
      rec.plays = (rec.plays || 0) + 1;
      rec.totalRight = (rec.totalRight || 0) + rightCount;
      storage.setJson(STORAGE_KEYS.RECORD, rec);
    },
    getEndlessSave() {
      const sv = loadEndlessSave(storage);
      if (sv && sv.char) sv.char = normalizeCharId(sv.char);
      return sv;
    },
    saveEndlessSave(snap) {
      storage.setJson(STORAGE_KEYS.ENDLESS, snap);
    },

    async refreshActiveBank(wholePool = false) {
      const f = bankStore.findSel();
      // 过滤已失效购物车项
      const validCart = cfg.cart.filter((k) => !!bankStore.findByKey(k));
      if (validCart.length !== cfg.cart.length) {
        cfg.cart = validCart;
        this.saveCfg();
      }
      if (cfg.pool === 'cart' && !cfg.cart.length) {
        cfg.pool = 'lesson';
        this.saveCfg();
      }

      if (cfg.pool === 'cart') {
        const all = await bankStore.getLessonsItems(cfg.cart);
        const take = (!wholePool && cfg.pick > 0) ? Math.min(cfg.pick, all.length) : all.length;
        const sampled = take < all.length ? heat.pickTop(all, take, cfg.shuffle) : all;
        this.activeBank = {
          title: '混合卷',
          sub: `购物车 ${cfg.cart.length} 课 · 共 ${all.length} 题`,
          items: sampled,
          mixed: true,
          pool: all.length,
        };
      } else if (f && f.ls && f.bk) {
        const items = await bankStore.getLessonItems(f.bk.id, f.ls.id);
        this.activeBank = {
          title: bankStore.getLessonName(f.ls),
          sub: `${f.ls.synth ? '单元综合 · ' : (f.ls.no ? `第${f.ls.no}课 · ` : '')}${f.bk.name}`,
          items,
          mixed: false,
          pool: items.length,
        };
      } else {
        this.activeBank = { title: '', sub: '', items: [], mixed: false, pool: 0 };
      }
      if (this.homeUI) this.homeUI.refreshTitle();
    },
  };

  ctx.homeUI = createHomeUI(ctx);
  ctx.settingsUI = createSettingsUI(ctx);
  ctx.battleUI = createBattleUI(ctx);
  ctx.updateUI = createUpdateUI();
  setSettingsToggleHook((opened) => ctx.battleUI.onSettingsToggle(opened));

  // 初始化题池（无任何 TDZ 风险，且只加载当前所需教材分片！）
  await ctx.refreshActiveBank(cfg.mode === 'endless');

  // 挂载 UI 与事件
  ctx.homeUI.bindEvents();
  ctx.settingsUI.bindEvents();
  ctx.battleUI.bindEvents();
  ctx.updateUI.bindEvents();

  // 顶部与弹窗通用按钮
  document.querySelectorAll('[data-close]').forEach((b) => {
    b.addEventListener('click', () => toggleOverlay(b.dataset.close, false));
  });
  document.getElementById('openSet')?.addEventListener('click', () => {
    ctx.settingsUI.ensureBuilt();
    toggleOverlay('settings', true);
    ctx.settingsUI.switchTab('num');
  });
  document.getElementById('openBank')?.addEventListener('click', () => {
    ctx.settingsUI.ensureBuilt();
    toggleOverlay('settings', true);
    ctx.settingsUI.switchTab('bank');
  });
  document.getElementById('setBtn')?.addEventListener('click', () => {
    ctx.settingsUI.ensureBuilt();
    toggleOverlay('settings', true);
    ctx.settingsUI.switchTab('num');
  });
  document.getElementById('soundBtn')?.setAttribute('aria-pressed',String(audio.muted));
  document.getElementById('soundBtn')?.addEventListener('click', () => {
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    document.getElementById('soundBtn').setAttribute('aria-pressed',String(nextMuted));
    if (!nextMuted) {
      audio.pick();
      const eng = ctx.battleUI.getEngine();
      if (eng && eng.state.phase !== 'boot' && eng.state.phase !== 'over') {
        audio.syncBattleBgm(eng.state);
      }
    }
  });
  document.getElementById('fsBtn')?.addEventListener('click', () => toggleFullscreen(viewport.fit));
  document.addEventListener('fullscreenchange', () => setTimeout(viewport.fit, 120));

  // 统一全局键盘调度（严格隔离输入框与所有模态弹窗，杜绝键盘穿透！）
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (document.getElementById('updateModal')?.classList.contains('show')) {
        ctx.updateUI.closeModal();
        return;
      }
      if (document.getElementById('vfxPreviewModal')?.classList.contains('show')) {
        ctx.homeUI.closeVfxPreview();
        return;
      }
      if(!isAnyModalOpen() && document.querySelector('#start.show .quick-picker:not([hidden])')){
        document.querySelectorAll('#start .quick-picker:not([hidden]) .picker-close').forEach(b=>b.click());
        return;
      }
      for (const id of ['qedit', 'paste', 'dex', 'settings']) {
        if (document.getElementById(id)?.classList.contains('show')) {
          toggleOverlay(id, false);
          return;
        }
      }
      return;
    }

    // 输入框聚焦或任意弹窗打开时，坚决拦截所有游戏快捷键！
    if (isTypingTarget(e.target) || isAnyModalOpen()) return;

    if (e.target.closest?.('#start button') && (e.key==='Enter'||e.key===' '))return;
    // 首页回车/空格开局
    if (document.getElementById('start')?.classList.contains('show')) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        ctx.battleUI.requestStart();
      }
      return;
    }

    const eng = ctx.battleUI.getEngine();
    if (!eng) return;

    const map1 = { 1: 0, 2: 1, 3: 2, 4: 3 };
    const map2 = { 7: 0, 8: 1, 9: 2, 0: 3 };
    if (e.key in map1) {
      e.preventDefault();
      ctx.battleUI.answer(1, map1[e.key]);
    } else if (e.key in map2) {
      e.preventDefault();
      ctx.battleUI.answer(2, map2[e.key]);
    } else if (e.key === ' ' || e.key === 'Enter') {
      if (eng.state.phase === 'resolve') {
        e.preventDefault();
        ctx.battleUI.advance();
      }
    } else if (e.key === 'q' || e.key === 'Q' || e.key === 'e' || e.key === 'E') {
      if (eng.state.mode === 'endless') {
        e.preventDefault();
        ctx.battleUI.releaseManualUlt();
      }
    }
  });

  // 首屏极速渲染（隐藏的设置/题库面板改为首次点击时懒构建）
  ctx.homeUI.renderThumbs();
  ctx.homeUI.refreshSelection();
  ctx.homeUI.refreshTitle();
  // 立即仅加载 4 条轻量 UI 音效（~45KB），首帧渲染后再低优先级按需加载战斗音效
  audio.preloadUiSfx();

  // 向桌面外壳报到（启动自检成功）
  if (window.portableAPI && typeof window.portableAPI.bootOk === 'function') {
    window.portableAPI.bootOk({ version: APP_VERSION, mode: storage.mode });
  }

  // 下一帧再初始化底层待机舞台与按需预加载当前选中角色的音效，绝不阻塞首页首帧
  requestAnimationFrame(() => {
    ctx.battleUI.setupIdle();
    ctx.battleUI.setScene(HOME_SCENE, true);
    audio.preloadCoreSfx();
    const preloadIds = [cfg.p1, cfg.p2].filter((id) => id && id !== 'random');
    if (preloadIds.length) {
      audio.preloadForChars(
        preloadIds,
        preloadIds.map((id, i) => ctx.getSkin(i + 1, id)),
      );
    }
    ctx.updateUI.scheduleSilentCheck();
  });
}

bootstrap().catch((err) => {
  console.error('[Bootstrap Error]', err);
  toast(`初始化失败：${err && err.message ? err.message : err}`, 'err');
});
