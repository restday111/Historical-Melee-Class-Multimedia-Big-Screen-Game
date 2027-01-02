/**
 * 纯逻辑战斗状态机引擎（零 DOM / 零 Audio / 零 setTimeout 依赖）
 *
 * 所有状态集中存储在单一可序列化 state 对象中；
 * 所有动作返回/产出结构化事件列表，供 UI 层与调度器按节奏演绎。
 */

import {
  BUFF_CAP,
  BUFF_LABEL,
  ENDLESS_RULES,
  MINION_ULT,
  RATES,
  SHIELD_CAP,
  ULT_REFUND,
  ULT_SCALE,
  clamp,
} from './constants.js';
import { HERO_MAP, HEROES } from '../data/characters.js';
import { BOSSES, FOE_MAP, MINIONS } from '../data/foes.js';

export const ALL_BUFF_KEYS = Object.freeze([
  'shield', 'immune', 'para', 'weak', 'atkUp', 'vuln', 'tough',
  'anni', 'burn', 'poison', 'momentum', 'thorns', 'yinyang',
  'stun', 'freeze', 'silence', 'lance', 'focus', 'counter', 'fatalBoost',
  'atkPct', 'toughAtk', 'dmgStack', 'dmgStreak', 'endure', 'captive',
  'reform', 'yiji', 'yijiDmg', 'flood', 'echoDmg', 'ledger', 'feather', 'frenzy',
  'hare', 'usurp', 'silk', 'moxiBlue',
  'dodge', 'rainHit', 'fieldXishi', 'fieldSurge', 'drown', 'fieldHuatuo',
  'starCharge', 'plague', 'charm', 'lychee', 'courier',
  'airborne', 'renMark', 'yiMark', 'sqBonus', 'butterfly',
  'constructHp', 'constructMax', 'nufa',
  'guGrowth', 'prey', 'falcon',
  'eagleFlag', 'codeDebt', 'fieldNewton', 'appleMass',
  'snakeHost', 'snakeTimer', 'ashokaPillars', 'ashokaEnlightened', 'poise', 'poiseMax',
  'elephants', 'stampedeCount', 'joanDuel', 'joanDouble',
]);

export function emptySides(val = 0) {
  return { 1: val, 2: val };
}

export function endlessPoints(combo, timeRatio) {
  const base = 10;
  const cb = Math.min(Math.max(combo, 1), 12) * 2;
  const sb = Math.round(clamp(timeRatio, 0, 1) * 6);
  return base + cb + sb;
}

export class BattleEngine {
  /**
   * @param {Object} options
   * @param {Object} options.cfg            配置快照
   * @param {Array}  options.items          本局题池
   * @param {Array<number>} options.order   题目顺序索引
   * @param {Function} [options.rng]        随机数源（测试可注入确定性序列）
   * @param {Function} [options.onEvent]    实时事件订阅器
   */
  constructor({ cfg, items, order, rng = Math.random, onEvent = null }) {
    this._rng = rng;
    this._onEvent = onEvent;
    this._lastBossId = '';

    const mode = cfg.mode === 'endless' ? 'endless' : 'vs';
    const snapCfg = { ...cfg };
    if (mode === 'endless') snapCfg.time = ENDLESS_RULES.time;

    const c1 = HERO_MAP[snapCfg.p1] || HEROES[0];
    const c2 = HERO_MAP[snapCfg.p2] || HEROES[6] || HEROES[1];
    const initGrace = (c) => {
      const g = c && c.pas && c.pas.firstMissGrace;
      if (typeof g === 'number') return g;
      return g ? 1 : 0;
    };

    this.state = {
      cfg: snapCfg,
      mode,
      items: items || [],
      order: order || [],
      maxhp: snapCfg.hp,
      enemyMax: snapCfg.hp,
      hp: { 1: snapCfg.hp, 2: snapCfg.hp },
      combo: emptySides(0),
      ultAcc: emptySides(0),
      best: emptySides(0),
      right: emptySides(0),
      wrongN: emptySides(0),
      round: 0,
      phase: 'boot', // boot | ready | question | resolve | over
      locked: { 1: false, 2: false },
      pendingKO: 0,
      chars: { 1: c1, 2: c2 },
      // 无尽模式专属状态
      level: 1,
      foe: null,
      foeAtk: 0,
      ultGauge: 0,
      seen: [],
      miss: [], // 序列化友好的数组（去重）
      score: 0,
      answered: 0,
      // 全部状态与 Buff
      shield: emptySides(0),
      immune: emptySides(0),
      para: emptySides(0),
      weak: emptySides(0),
      atkUp: emptySides(0),
      vuln: emptySides(0),
      tough: emptySides(0),
      anni: emptySides(0),
      burn: emptySides(0),
      poison: emptySides(0),
      momentum: emptySides(0),
      thorns: emptySides(0),
      yinyang: emptySides(0),
      stun: emptySides(0),
      freeze: emptySides(0),
      silence: emptySides(0),
      lance: emptySides(0),
      focus: emptySides(0),
      counter: emptySides(0),
      fatalBoost: emptySides(0),
      atkPct: emptySides(0),
      toughAtk: emptySides(0),
      dmgStack: emptySides(0),
      dmgStreak: emptySides(0),
      endure: emptySides(0),
      captive: emptySides(0),
      captiveDone: { 1: false, 2: false },
      reform: emptySides(0),
      yiji: emptySides(0),
      yijiDmg: emptySides(0),
      flood: emptySides(0),
      echoDmg: emptySides(0),
      echoRound: emptySides(-1),
      ledger: emptySides(0),
      feather: emptySides(0),
      frenzy: emptySides(0),
      hare: emptySides(0),
      usurp: emptySides(0),
      silk: emptySides(0),
      moxiBlue: emptySides(0),
      dodge: emptySides(0),
      rainHit: emptySides(0),
      fieldXishi: emptySides(0),
      fieldSurge: emptySides(0),
      drown: emptySides(0),
      fieldHuatuo: emptySides(0),
      starCharge: emptySides(0),
      plague: emptySides(0),
      charm: emptySides(0),
      lychee: emptySides(0),
      courier: emptySides(0),
      airborne: emptySides(0),
      renMark: emptySides(0),
      yiMark: emptySides(0),
      sqBonus: emptySides(0),
      butterfly: emptySides(0),
      constructHp: emptySides(0),
      constructMax: emptySides(0),
      nufa: emptySides(0),
      guGrowth: emptySides(0),
      prey: emptySides(0),
      falcon: emptySides(0),
      eagleFlag: emptySides(0),
      codeDebt: emptySides(0),
      debtTickRound: emptySides(-1),
      fieldNewton: emptySides(0),
      appleMass: emptySides(0),
      snakeHost: emptySides(0),
      snakeTimer: emptySides(0),
      ashokaPillars: emptySides(0),
      ashokaEnlightened: emptySides(0),
      poise: emptySides(0),
      poiseMax: emptySides(0),
      elephants: emptySides(0),
      stampede: { 1: [], 2: [] },
      stampedeCount: emptySides(0),
      stampedeTickRound: emptySides(-1),
      joanUsed: { 1: false, 2: false },
      joanDuel: emptySides(0),
      joanDouble: emptySides(0),
      firstMissGrace: { 1: initGrace(c1), 2: initGrace(c2) },
      fatalUsed: { 1: false, 2: false },
      fatalImmuneTurn: { 1: false, 2: false },
      lastQKey: '',
    };
  }

  _randInt(n) {
    return Math.floor(this._rng() * n);
  }

  emit(type, payload = {}) {
    const ev = { type, ...payload };
    if (this._onEvent) this._onEvent(ev);
    return ev;
  }

  /* ---------------- 查询辅助 ---------------- */

  currentQuestion() {
    const s = this.state;
    const qi = s.order[s.round];
    return (qi !== undefined && s.items[qi])
      ? s.items[qi]
      : { qid: '', tag: '', q: '（无题目）', opts: ['', '', '', ''], a: 0, exp: '' };
  }

  sideMaxHp(side) {
    const s = this.state;
    if (side === 1) return s.cfg.hp || 100;
    return s.mode === 'endless' ? (s.enemyMax || s.cfg.hp || 100) : (s.maxhp || s.cfg.hp || 100);
  }

  pasOf(side, ignoreSilence = false) {
    const s = this.state;
    if (!ignoreSilence && (s.silence[side] || 0) > 0) return null;
    const c = s.chars[side];
    return (c && c.pas) || null;
  }

  ultNeed(side = 0) {
    const s = this.state;
    let base = s.mode === 'endless' ? ENDLESS_RULES.ultAt : (s.cfg.ultAt || 3);
    const newtonActive = s.mode === 'vs'
      && ((s.fieldNewton[1] > 0 && s.hp[1] > 0) || (s.fieldNewton[2] > 0 && s.hp[2] > 0));
    let reduce = 0;
    if (newtonActive) {
      const nwSide = (s.fieldNewton[1] > 0 && s.hp[1] > 0) ? 1 : 2;
      const nwCfg = s.chars[nwSide]?.pas?.newton;
      reduce += (nwCfg && typeof nwCfg.ultCostReduce === 'number') ? nwCfg.ultCostReduce : 1;
    }
    if (side) {
      if ((s.reform[side] || 0) >= 1) reduce += 1;
      const ps = this.pasOf(side);
      if (ps && ps.rocketLaunch && ps.rocketLaunch.ultCostReduce) {
        reduce += ps.rocketLaunch.ultCostReduce;
      }
    }
    return Math.max(newtonActive ? 2 : 1, base - reduce);
  }

  ultCap(side) {
    const s = this.state;
    const c = s.chars[side];
    const pas = c && c.pas;
    const base = this.ultNeed(side);
    if (s.mode === 'endless') {
      if (pas && pas.chargeCap) return Math.max(base + 4, (pas.chargeCap.vs || base) + 4);
      return base + 3;
    }
    if (pas && pas.chargeCap) return Math.max(base, pas.chargeCap.vs);
    return base;
  }

  anniLine(side) {
    const n = this.state.anni[side] || 0;
    return Math.min(1, RATES.anni * n);
  }

  foeMaxHp(foe) {
    const hp = this.state.cfg.hp || 100;
    return foe.kind === 'boss'
      ? Math.round(hp * ENDLESS_RULES.bossHpRate)
      : Math.round(hp * ENDLESS_RULES.minionHpRate);
  }

  /* ---------------- 开局与关卡管理 ---------------- */

  applyStartPassives() {
    const s = this.state;
    const sides = s.mode === 'endless' ? [1] : [1, 2];
    for (const side of sides) {
      const ps = this.pasOf(side);
      if (ps && ps.startCharge) this.gainCharge(side, ps.startCharge);
      if (ps && ps.captiveStart) {
        s.captive[side] = 1;
        s.captiveDone[side] = false;
        this.emit('formChange', { side, form: 'captive' });
      }
      if (ps && ps.rainDodge) {
        s.dodge[side] = Math.min(BUFF_CAP.dodge || 1, ps.rainDodge.start || 1);
        s.rainHit[side] = 0;
      }
      if (ps && ps.xishiField) {
        s.fieldXishi[side] = 1;
        s.fieldSurge[side] = 0;
        this.emit('fieldUpdate', { side, field: 'xishi', active: true, surge: 0, opened: true });
      }
      if (ps && ps.huatuoField) {
        s.fieldHuatuo[side] = 1;
        this.emit('fieldUpdate', { side, field: 'huatuo', active: true, opened: true });
      }
      if (ps && ps.sunquan) {
        s.sqBonus[side] = ps.sunquan.startBonus || 120;
      }
      if (ps && ps.yinlihua && ps.yinlihua.startCount > 0) {
        const capY = ps.yinlihua.cap || BUFF_CAP.butterfly || 4;
        const initB = Math.min(capY, ps.yinlihua.startCount);
        const foe = side === 1 ? 2 : 1;
        s.butterfly[side] = initB;
        this.emit('butterflySummon', { side, foe, before: 0, count: initB, added: initB, triggers: 0, reason: 'start' });
      }
      if (ps && ps.songyingxing) {
        const mx = ps.songyingxing.maxHp || 70;
        s.constructMax[side] = mx;
        s.constructHp[side] = mx;
        this.emit('constructUpdate', { side, hp: mx, max: mx, reason: 'summon' });
      }
      if (ps && ps.shexiang) {
        const foe = side === 1 ? 2 : 1;
        const initG = ps.shexiang.startGrowth || 10;
        s.guGrowth[foe] = initG;
        this.emit('guUpdate', { owner: side, target: foe, growth: initG, reason: 'plant' });
      }
      if (ps && ps.xiaochuo) {
        const foe = side === 1 ? 2 : 1;
        s.falcon[side] = 1;
        this.emit('falconDeploy', { owner: side, target: foe });
      }
      if (ps && ps.octavian) {
        s.eagleFlag[side] = 0;
        this.emit('octavianFlag', { side, value: 0, delta: 0, reason: 'start' });
      }
      if (ps && ps.hammurabi) {
        s.codeDebt[side] = 0;
        this.emit('hammurabiDebt', { side, debt: 0, delta: 0, reason: 'start' });
      }
      if (ps && ps.newton) {
        s.fieldNewton[side] = 1;
        s.appleMass[side] = ps.newton.startMass || 0;
        this.emit('fieldUpdate', { side, field: 'newton', active: true, opened: true });
      }
      if (ps && ps.cleopatra) {
        const foe = side === 1 ? 2 : 1;
        const cd = ps.cleopatra.countdown || 3;
        s.snakeHost[side] = foe;
        s.snakeTimer[side] = cd;
        this.emit('snakeUpdate', { owner: side, host: foe, timer: cd, reason: 'spawn' });
      }
      if (ps && ps.ashoka) {
        s.ashokaPillars[side] = 0;
        s.ashokaEnlightened[side] = 0;
        this.emit('ashokaPillar', { side, pillars: 0, max: ps.ashoka.maxPillars || 3, enlightened: false, reason: 'start' });
      }
      if (ps && ps.saladin) {
        const foe = side === 1 ? 2 : 1;
        const pm = ps.saladin.poiseMax || 3;
        s.poiseMax[foe] = pm;
        s.poise[foe] = pm;
        this.emit('poiseUpdate', { owner: side, target: foe, poise: pm, max: pm, reason: 'start' });
      }
      if (ps && ps.hannibal) {
        const maxE = ps.hannibal.maxElephants || 2;
        s.elephants[side] = maxE;
        s.stampede[side] = [];
        s.stampedeCount[side] = 0;
        this.emit('elephantUpdate', { side, reserve: maxE, stampede: 0, reason: 'start' });
      }
      if (ps && ps.joan) {
        s.joanUsed[side] = false;
        s.joanDuel[side] = 0;
        s.joanDouble[side] = 0;
      }
    }
  }

  checkCaptiveBreak(side) {
    const s = this.state;
    if ((s.captive[side] || 0) <= 0 || s.captiveDone[side] || s.hp[side] <= 0) return false;
    const ps = this.pasOf(side, true);
    const threshold = (ps && ps.captiveBreakHp) || 0.5;
    if ((s.hp[side] / Math.max(1, this.sideMaxHp(side))) >= threshold) return false;
    s.captive[side] = 0;
    s.captiveDone[side] = true;
    const sh = (ps && ps.captiveBreakShield) || 35;
    this.addShield(side, sh);
    this.emit('formChange', { side, form: 'normal' });
    this.emit('sfx', { name: 'crit' });
    this.emit('floatText', { side, text: '卧薪觉醒 · 退出俘虏', kind: 'mtm' });
    this.emit('toast', { text: `${s.chars[side].name} 半血以下退出俘虏状态，获得 ${sh} 层护盾！`, kind: 'ok' });
    return true;
  }

  pickFoe(level) {
    if (level % ENDLESS_RULES.bossEvery === 0) {
      let pool = BOSSES.filter((b) => b.id !== this._lastBossId);
      if (!pool.length) pool = BOSSES;
      const f = pool[this._randInt(pool.length)];
      this._lastBossId = f.id;
      return f;
    }
    return MINIONS[this._randInt(MINIONS.length)];
  }

  beginLevel(level, forcedFoeId = null) {
    const s = this.state;
    s.level = level;
    const foe = (forcedFoeId && FOE_MAP[forcedFoeId]) ? FOE_MAP[forcedFoeId] : this.pickFoe(level);
    s.foe = foe;
    s.chars[2] = foe;
    s.enemyMax = this.foeMaxHp(foe);
    s.hp[2] = s.enemyMax;
    s.foeAtk = 0;
    s.combo[2] = 0;
    for (const k of ALL_BUFF_KEYS) {
      if (s[k]) s[k][2] = 0;
    }
    // 玩家除护盾、连对/背水外，单场临时状态换关清空
    const resetP1 = [
      'para', 'weak', 'vuln', 'tough', 'anni', 'burn', 'poison',
      'momentum', 'thorns', 'yinyang', 'stun', 'freeze', 'silence',
      'counter', 'atkPct', 'toughAtk', 'immune', 'atkUp',
      'yiji', 'yijiDmg', 'flood', 'echoDmg', 'ledger', 'feather', 'frenzy',
      'starCharge', 'plague', 'charm', 'lychee', 'courier',
      'airborne', 'renMark', 'yiMark', 'butterfly', 'nufa',
      'guGrowth', 'prey',
    ];
    for (const k of resetP1) s[k][1] = 0;
    const ps1 = this.pasOf(1, true);
    if (ps1 && ps1.sunquan) s.sqBonus[1] = ps1.sunquan.startBonus || 120;
    if (ps1 && ps1.yinlihua && ps1.yinlihua.startCount > 0) {
      s.butterfly[1] = Math.min(ps1.yinlihua.cap || BUFF_CAP.butterfly || 4, ps1.yinlihua.startCount);
    }
    if (ps1 && ps1.songyingxing) {
      const mx = ps1.songyingxing.maxHp || 70;
      s.constructMax[1] = mx;
      s.constructHp[1] = mx;
    }
    if (ps1 && ps1.shexiang) {
      s.guGrowth[2] = ps1.shexiang.startGrowth || 10;
    }
    if (ps1 && ps1.xiaochuo) {
      s.falcon[1] = 1;
    }
    s.shield[1] = clamp(s.shield[1] || 0, 0, SHIELD_CAP);
    s.locked = { 1: false, 2: false };
    s.pendingKO = 0;
    s.phase = 'ready';
    this.emit('levelBegin', { level, foe });
    return foe;
  }

  clearBattleEffects() {
    const s = this.state;
    s.anni[1] = 0;
    s.anni[2] = 0;
    s.burn[1] = 0;
    s.burn[2] = 0;
  }

  /* ---------------- 能量 / Buff / 治疗 ---------------- */

  addShield(side, n) {
    if (!(n > 0)) return 0;
    const s = this.state;
    const before = s.shield[side] || 0;
    s.shield[side] = Math.min(SHIELD_CAP, before + Math.round(n));
    const gained = s.shield[side] - before;
    if (gained > 0) this.emit('floatText', { side, text: `护盾 +${gained}`, kind: 'guard' });
    return gained;
  }

  addBuff(kind, side, n) {
    const s = this.state;
    if (!n || !s[kind]) return 0;
    const cap = BUFF_CAP[kind] || 3;
    const before = s[kind][side] || 0;
    s[kind][side] = Math.min(cap, before + n);
    const delta = s[kind][side] - before;
    if (delta > 0) {
      this.emit('floatText', {
        side,
        text: `${BUFF_LABEL[kind] || kind} +${delta}`,
        kind: kind === 'anni' ? 'anni' : (kind === 'freeze' ? 'freeze' : 'guard'),
      });
      if (kind === 'freeze') this.emit('sfx', { name: 'freeze' });
    }
    return delta;
  }

  addAnni(side, n) {
    if (!n) return false;
    this.addBuff('anni', side, n);
    return this.tryAnniExec(side);
  }

  gainCharge(side, n) {
    const s = this.state;
    if (!(n > 0)) return 0;
    const cap = this.ultCap(side);
    if (s.mode === 'endless' && side === 1) {
      const before = s.ultGauge || 0;
      s.ultGauge = Math.min(cap, before + n);
      return s.ultGauge - before;
    }
    const before = s.ultAcc[side] || 0;
    s.ultAcc[side] = Math.min(cap, before + n);
    return s.ultAcc[side] - before;
  }

  cutCharge(side, n) {
    const s = this.state;
    if (!(n > 0)) return 0;
    if (s.mode === 'endless' && side === 1) {
      const before = s.ultGauge || 0;
      s.ultGauge = Math.max(0, before - n);
      return before - s.ultGauge;
    }
    const before = s.ultAcc[side] || 0;
    s.ultAcc[side] = Math.max(0, before - n);
    return before - s.ultAcc[side];
  }

  stealCharge(src, foe, n) {
    const s = this.state;
    if (!(n > 0)) return 0;
    if (s.mode === 'endless') {
      const got = this.gainCharge(src, 1);
      if (got > 0) this.emit('toast', { text: `雷霆汲能 · 绝招能量 +${got}`, kind: 'ok' });
      return got;
    }
    const have = s.ultAcc[foe] || 0;
    const got = Math.min(have, n);
    if (got > 0) {
      s.ultAcc[foe] = have - got;
      this.gainCharge(src, got);
      this.emit('toast', { text: `夺其能量 ${got} 点`, kind: 'ok' });
    }
    return got;
  }

  healSide(side, amount) {
    const s = this.state;
    if (!(amount > 0)) return 0;
    let effective = amount;
    if ((s.plague[side] || 0) > 0) {
      const n = s.plague[side];
      const step = RATES.plagueHealReduce || 0.35;
      const keep = Math.max(0, 1 - n * step);
      const redPct = Math.min(100, Math.round(n * step * 100));
      effective = Math.round(amount * keep);
      s.plague[side] = 0;
      this.emit('plagueClear', { side, cleared: n, redPct });
      this.emit('floatText', { side, text: `疫毒清除 · 回复-${redPct}%`, kind: 'pois' });
    }
    if ((s.anni[side] || 0) > 0) {
      const cured = Math.min(s.anni[side], RATES.anniHealCure);
      s.anni[side] -= cured;
      this.emit('floatText', { side, text: `湮灭 -${cured}`, kind: 'anni' });
    }
    if (effective <= 0) {
      this.emit('floatText', { side, text: '♥ +0（疫毒衰减）', kind: 'heal-full' });
      return 0;
    }
    const maxHp = this.sideMaxHp(side);
    const before = s.hp[side];
    s.hp[side] = Math.min(maxHp, before + effective);
    const gained = Math.round(s.hp[side] - before);
    if (gained > 0) {
      this.emit('floatText', { side, text: `♥ +${gained}`, kind: 'heal' });
      this.emit('sfx', { name: 'heal' });
    } else {
      this.emit('floatText', { side, text: '♥ +0（满血）', kind: 'heal-full' });
    }
    return gained;
  }

  tickVuln(side) {
    if ((this.state.vuln[side] || 0) > 0) this.state.vuln[side]--;
  }

  tickAnni(side) {
    if ((this.state.anni[side] || 0) > 0) this.state.anni[side]--;
  }

  tickSilence(side) {
    if ((this.state.silence[side] || 0) > 0) this.state.silence[side]--;
  }

  tickMomentum(side) {
    const s = this.state;
    if ((s.momentum[side] || 0) <= 0) return;
    s.momentum[side] = Math.max(0, s.momentum[side] - 1);
    this.emit('floatText', {
      side,
      text: s.momentum[side] > 0 ? '气势 -1' : '气势解除',
      kind: 'guard',
    });
  }

  tickBurn(side) {
    const s = this.state;
    const n = s.burn[side] || 0;
    if (n <= 0 || s.hp[side] <= 0) return false;
    const dmg = Math.max(1, Math.round(this.sideMaxHp(side) * RATES.burn * n));
    s.burn[side]--;
    this.emit('floatText', { side, text: `灼烧 ×${n}`, kind: 'guard' });
    this.emit('sfx', { name: 'dot' });
    this.applyDamage(side, dmg, 'burn', 0);
    return s.hp[side] <= 0;
  }

  tickPoisonSide(side) {
    const s = this.state;
    const n = s.poison[side] || 0;
    if (n <= 0 || s.hp[side] <= 0) return false;
    const dmg = Math.max(1, Math.round(this.sideMaxHp(side) * RATES.poison * n));
    this.emit('floatText', { side, text: `剧毒 ×${n}`, kind: 'pois' });
    this.emit('sfx', { name: 'dot' });
    this.applyDamage(side, dmg, 'poison', 0);
    return s.hp[side] <= 0;
  }

  tickPoisonAll() {
    const d1 = this.tickPoisonSide(1);
    const d2 = this.tickPoisonSide(2);
    return d1 || d2;
  }

  /** 华佗「青囊瘴 / 青囊散疫」：施加疫毒，每满 3 层立即循环引爆造成伤害 */
  applyHuatuoPlague(owner, victim, count, opt = {}) {
    const s = this.state;
    if (!(count > 0) || s.hp[victim] <= 0 || s.pendingKO || s.phase === 'over') {
      return { added: 0, booms: 0, totalDmg: 0 };
    }
    const threshold = 3;
    const baseDmg = opt.detonateDmg || RATES.plagueDetonateDmg || 18;
    const mul = opt.mul || 1;
    const source = opt.source || 'field';
    const deferFloat = source === 'ult';
    s.plague[victim] = Math.min(BUFF_CAP.plague || 12, (s.plague[victim] || 0) + count);
    this.emit('huatuoPlague', { owner, victim, added: count, stacks: s.plague[victim], source });

    const boomList = [];
    let totalDmg = 0;
    while ((s.plague[victim] || 0) >= threshold && s.hp[victim] > 0 && !s.pendingKO && s.phase !== 'over') {
      s.plague[victim] -= threshold;
      const dmg = Math.max(1, Math.round(baseDmg * mul));
      const res = this.applyDamage(victim, dmg, 'plague', owner, {
        noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true,
        deferFloat,
      });
      boomList.push({
        dmg,
        real: res.real || 0,
        blocked: res.blocked || 0,
        immuned: !!res.immuned,
        reversed: !!res.reversed,
      });
      totalDmg += (res.real || 0) + (res.blocked || 0);
      if (res.reversed) break;
    }

    if (boomList.length > 0) {
      this.emit('plagueDetonate', {
        owner, victim, booms: boomList, remain: s.plague[victim] || 0, source,
      });
      if (!deferFloat) {
        this.emit('sfx', { name: 'dot' });
        this.emit('floatText', { side: victim, text: `疫毒引爆 ×${boomList.length}`, kind: 'pois' });
      }
    } else if (s.hp[victim] > 0 && !s.pendingKO) {
      this.emit('floatText', { side: victim, text: `疫毒 ${s.plague[victim]}/${threshold}`, kind: 'pois' });
    }
    return { added: count, booms: boomList.length, totalDmg };
  }

  advanceLycheeCouriers() {
    const s = this.state;
    if (s.phase === 'over' || s.pendingKO) return;
    for (const side of [1, 2]) {
      if (s.hp[side] <= 0) continue;
      const ps = this.pasOf(side);
      if (!ps || !ps.lycheeCourier) continue;
      const maxL = ps.lycheeCourier.max || BUFF_CAP.lychee || 3;
      if ((s.lychee[side] || 0) >= maxL) continue;
      s.courier[side] = (s.courier[side] || 0) + 1;
      const needA = ps.lycheeCourier.everyActions || 3;
      if (s.courier[side] >= needA) {
        s.courier[side] = 0;
        s.lychee[side] = Math.min(maxL, (s.lychee[side] || 0) + 1);
        this.emit('lycheeDeliver', { side, count: s.lychee[side] });
        this.emit('sfx', { name: 'charge' });
        this.emit('floatText', { side, text: `一骑红尘 · 鲜荔 ×${s.lychee[side]}`, kind: 'mtm' });
      }
    }
  }

  /* ---------------- 伤害、暴击与被动结算 ---------------- */

  advanceFeathers(skipSide = 0) {
    const s = this.state;
    if (s.phase === 'over' || s.pendingKO) return;
    for (const side of [1, 2]) {
      if (side === skipSide) continue;
      if (s.hp[side] <= 0) continue;
      const ps = this.pasOf(side);
      if (!ps || !ps.gooseHunter) continue;
      if ((s.frenzy[side] || 0) > 0) continue;
      const max = ps.gooseHunter.max || 4;
      s.feather[side] = (s.feather[side] || 0) + 1;
      if (s.feather[side] >= max) {
        s.feather[side] = 0;
        s.frenzy[side] = ps.gooseHunter.frenzyTurns || 2;
        this.emit('sfx', { name: 'charge' });
        this.emit('floatText', { side, text: `出塞狂奏 · ${s.frenzy[side]}次`, kind: 'mtm' });
      }
    }
  }

  fireGooseVolley(p, foe, count, perDmg) {
    const s = this.state;
    if (!(count > 0) || !(perDmg > 0) || s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') return;
    this.emit('gooseVolley', { side: p, foe, count, dmg: perDmg });
    for (let i = 0; i < count; i++) {
      if (s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
      this.applyDamage(foe, perDmg, 'hit', p, { noCounter: true, noHareBlock: true, noGuDrain: true });
    }
  }

  /** 真实伤害结算（无视护盾/坚韧/易伤/减伤，仍保留姬发首致命免死、上官录卷与湮灭/KO判定） */
  applyTrueDamage(target, dmg, src = 0, label = '') {
    const s = this.state;
    const amount = Math.max(0, Math.round(dmg || 0));
    if (amount <= 0 || s.phase === 'over' || s.phase === 'ready' || s.phase === 'boot' || s.hp[target] <= 0) return 0;
    if (s.fatalImmuneTurn && s.fatalImmuneTurn[target]) {
      this.emit('sfx', { name: 'immune' });
      this.emit('floatText', { side: target, text: '天命护体 · 免疫', kind: 'mtm' });
      return 0;
    }
    // 宋应星「天工开物」：真实伤害亦由天工木傀优先承担；木傀散架时本体承受 3 倍伤害
    const psSyxTrue = this.pasOf(target, true);
    let finalAmount = amount;
    if (psSyxTrue && psSyxTrue.songyingxing) {
      if ((s.constructHp[target] || 0) > 0) {
        const dealtToPuppet = Math.min(s.constructHp[target], finalAmount);
        s.constructHp[target] = Math.max(0, s.constructHp[target] - finalAmount);
        const broke = s.constructHp[target] <= 0;
        this.emit('constructHit', {
          side: target, dmg: finalAmount, absorbed: dealtToPuppet,
          hp: s.constructHp[target], max: s.constructMax[target] || psSyxTrue.songyingxing.maxHp || 70,
          broke, kind: 'true',
        });
        this.emit('floatText', {
          side: target,
          text: broke ? `木傀散架！(-${finalAmount})` : `木傀承伤 -${finalAmount}`,
          kind: broke ? 'anni' : 'shieldblk',
        });
        if (broke) {
          this.emit('sfx', { name: 'exec' });
          this.emit('toast', { text: `${s.chars[target].name} 的天工木傀散架！本体将承受 3 倍伤害！`, kind: 'err' });
        }
        return 0;
      }
      finalAmount = Math.max(1, Math.round(finalAmount * (psSyxTrue.songyingxing.brokenDmgMul || 3)));
    }
    const psTaken = this.pasOf(target);
    if (finalAmount >= s.hp[target] && psTaken && psTaken.firstFatalHold && !s.fatalUsed[target]) {
      s.fatalUsed[target] = true;
      s.fatalImmuneTurn[target] = true;
      s.fatalBoost[target] = psTaken.fatalAtkBonus || 0.40;
      const real = Math.max(0, s.hp[target] - 1);
      s.hp[target] = 1;
      this.emit('hurt', { side: target });
      this.emit('sfx', { name: 'immune' });
      this.emit('floatText', { side: target, text: '天命维新 · 锁血免伤 攻+40%', kind: 'mtm' });
      return real;
    }
    if (finalAmount >= s.hp[target] && this.tryJoanFinalStand(target)) {
      return Math.max(0, s.hp[target] - 1);
    }
    const real = Math.min(s.hp[target], finalAmount);
    s.hp[target] = Math.max(0, s.hp[target] - finalAmount);
    this.emit('hurt', { side: target });
    this.emit('floatText', { side: target, text: label ? `${label} -${finalAmount}` : `-${finalAmount}`, kind: 'ult' });
    const other = target === 1 ? 2 : 1;
    const psOther = this.pasOf(other);
    if (psOther && psOther.recordEnemyDmg && real > 0) {
      s.ledger[target] = Math.min(250, (s.ledger[target] || 0) + real);
    }
    if (real > 0 && s.hp[target] > 0) {
      this.triggerPassiveOnHurt(target, real, src);
      this.checkCaptiveBreak(target);
      this.triggerShexiangGuDrain(target);
    }
    if (this.tryAnniExec(target)) return real;
    this._koCheck(target);
    return real;
  }

  /** 奢香夫人「九驿灵蛊」：寄生目标每次实际掉血时，灵蛊额外吸食生命并成长 */
  triggerShexiangGuDrain(victim) {
    const s = this.state;
    if (s.hp[victim] <= 0 || s.pendingKO || s.phase === 'over') return 0;
    if ((s.guGrowth[victim] || 0) <= 0) return 0;
    const owner = victim === 1 ? 2 : 1;
    if (s.hp[owner] <= 0) return 0;
    const ps = this.pasOf(owner);
    const sx = ps && ps.shexiang;
    if (!sx) return 0;
    const drainDmg = Math.max(1, sx.drainDmg || 3);
    const step = sx.growStep || 5;
    const cap = sx.maxGrowth || BUFF_CAP.guGrowth || 45;
    const beforeG = s.guGrowth[victim];
    s.guGrowth[victim] = Math.min(cap, beforeG + step);
    const res = this.applyDamage(victim, drainDmg, 'gu', owner, {
      noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true, noGuDrain: true, deferFloat: true,
    });
    this.emit('guDrain', {
      owner, target: victim, dmg: drainDmg,
      real: res.real || 0, blocked: res.blocked || 0,
      before: beforeG, growth: s.guGrowth[victim],
    });
    if (res.real > 0) {
      this.emit('floatText', { side: victim, text: `灵蛊噬生 -${res.real} (成长${s.guGrowth[victim]})`, kind: 'pois' });
    } else if (res.blocked > 0) {
      this.emit('floatText', { side: victim, text: `灵蛊成长 ${s.guGrowth[victim]}`, kind: 'pois' });
    }
    return res.real || 0;
  }

  /** 萧绰「海东青」：敌方答错或解冻后超过 6 秒才答对时，海东青俯冲扑杀并叠 1 层猎物 */
  triggerXiaochuoFalcon(owner, victim, reason = 'wrong') {
    const s = this.state;
    if (s.hp[owner] <= 0 || s.hp[victim] <= 0 || s.pendingKO || s.phase === 'over') return 0;
    const ps = this.pasOf(owner);
    const xc = ps && ps.xiaochuo;
    if (!xc) return 0;
    let dmg = Math.max(1, Math.round(xc.peckDmg || 5));
    const preyBefore = s.prey[victim] || 0;
    if (preyBefore > 0) {
      dmg = Math.max(1, Math.round(dmg * (1 + preyBefore * (xc.preyStep || 0.12))));
    }
    if ((s.atkPct[owner] || 0) > 0) dmg = Math.round(dmg * (1 + RATES.atkPctStep * s.atkPct[owner]));
    if ((s.usurp[owner] || 0) > 0) dmg = Math.round(dmg * (1 + RATES.usurpStep * s.usurp[owner]));
    if ((s.usurp[victim] || 0) > 0) dmg = Math.max(1, Math.round(dmg * Math.max(0.5, 1 - RATES.usurpStep * s.usurp[victim])));
    const res = this.applyDamage(victim, dmg, 'hit', owner, {
      noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true, deferFloat: true,
    });
    const capP = xc.preyCap || BUFF_CAP.prey || 3;
    if (!res.reversed && s.hp[victim] > 0 && !s.pendingKO) {
      s.prey[victim] = Math.min(capP, (s.prey[victim] || 0) + 1);
    }
    this.emit('falconSwoop', {
      owner, target: victim, reason, dmg,
      real: res.real || 0, blocked: res.blocked || 0,
      reversed: !!res.reversed, immuned: !!res.immuned,
      prey: s.prey[victim] || 0,
    });
    return (res.real || 0) + (res.blocked || 0);
  }

  /** 阴丽华：全部幽蝶逐发齐射光束（古风浮游炮：每只幽蝶各自独立结算并发射一束高能星光） */
  fireButterflies(src, foe, times = 1, reason = '') {
    const s = this.state;
    const ps = this.pasOf(src, true);
    const yl = ps && ps.yinlihua;
    const cnt = s.butterfly[src] || 0;
    if (!yl || cnt <= 0 || times <= 0 || s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') return 0;
    let total = 0;
    for (let t = 0; t < times; t++) {
      if (s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
      let volleyTotal = Math.max(1, Math.round(cnt * (yl.dmgPerButterfly || 6)));
      if ((s.atkPct[src] || 0) > 0) volleyTotal = Math.round(volleyTotal * (1 + RATES.atkPctStep * s.atkPct[src]));
      if ((s.usurp[src] || 0) > 0) volleyTotal = Math.round(volleyTotal * (1 + RATES.usurpStep * s.usurp[src]));
      if ((s.usurp[foe] || 0) > 0) volleyTotal = Math.max(1, Math.round(volleyTotal * Math.max(0.5, 1 - RATES.usurpStep * s.usurp[foe])));

      // 将本轮总伤精确平摊到每只浮游炮幽蝶（总和严格等于 volleyTotal，保证逐发点射跳出真实伤害数字）
      const baseEach = Math.floor(volleyTotal / cnt);
      const rem = volleyTotal - baseEach * cnt;
      const shots = [];
      for (let b = 0; b < cnt; b++) {
        if (s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
        const shotDmg = baseEach + (b < rem ? 1 : 0);
        const res = this.applyDamage(foe, shotDmg, 'hit', src, {
          noCounter: !(t === times - 1 && b === cnt - 1),
          noHareBlock: t > 0 || b > 0,
          noRainCount: t > 0 || b > 0,
          noGuDrain: t > 0 || b > 0,
          noDodge: true,
          deferFloat: true,
        });
        shots.push({
          slot: b,
          dmg: shotDmg,
          real: res.real || 0,
          blocked: res.blocked || 0,
          immuned: !!res.immuned,
          reversed: !!res.reversed,
        });
        total += (res.real || 0) + (res.blocked || 0);
        if (res.reversed) break;
      }
      this.emit('butterflyBeam', {
        side: src, foe, count: cnt, dmg: volleyTotal, shots, volleyIndex: t, reason,
      });
      this.emit('floatText', {
        side: src,
        text: reason === 'punish' ? `幽蝶惩戒 ×${cnt}` : `幽蝶齐射 ×${cnt}`,
        kind: 'mtm',
      });
    }
    return total;
  }

  /** 阴丽华：逐只召唤幽蝶，每次触及或溢出上限触发一次全蝶齐射 */
  summonButterflies(src, foe, count = 1, reason = 'summon') {
    const s = this.state;
    const ps = this.pasOf(src, true);
    const yl = ps && ps.yinlihua;
    if (!yl || count <= 0 || s.hp[src] <= 0) return 0;
    const cap = yl.cap || BUFF_CAP.butterfly || 4;
    const before = s.butterfly[src] || 0;
    let cur = before;
    let triggers = 0;
    for (let i = 0; i < count; i++) {
      if (cur < cap) {
        cur++;
        if (cur === cap) triggers++;
      } else {
        triggers++;
      }
    }
    s.butterfly[src] = cur;
    this.emit('butterflySummon', { side: src, foe, before, count: cur, added: count, triggers, reason });
    this.emit('floatText', {
      side: src,
      text: triggers > 0 ? `幽蝶满盈 (${cur}/${cap})` : `幽蝶锁定 (${cur}/${cap})`,
      kind: 'guard',
    });
    if (triggers > 0 && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
      this.fireButterflies(src, foe, triggers, reason);
    }
    return triggers;
  }

  /** 宋应星：本体行动（含答错）结束后，存活的天工木傀立即攻击敌人 */
  triggerSongConstructAttack(side, foe, reason = 'action') {
    const s = this.state;
    const ps = this.pasOf(side);
    const syx = ps && ps.songyingxing;
    if (!syx || (s.constructHp[side] || 0) <= 0 || s.hp[side] <= 0 || s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') {
      return 0;
    }
    let d = Math.max(1, Math.round(syx.atkDmg || 16));
    if ((s.atkPct[side] || 0) > 0) d = Math.round(d * (1 + RATES.atkPctStep * s.atkPct[side]));
    if ((s.usurp[side] || 0) > 0) d = Math.round(d * (1 + RATES.usurpStep * s.usurp[side]));
    if ((s.usurp[foe] || 0) > 0) d = Math.max(1, Math.round(d * Math.max(0.5, 1 - RATES.usurpStep * s.usurp[foe])));
    if ((s.weak[side] || 0) > 0) {
      d = Math.max(1, Math.round(d * 0.5));
      s.weak[side]--;
    }
    const r = this.applyDamage(foe, d, 'hit', side, { isNormalAtk: true, deferFloat: true });
    const impact = (r.real || 0) + (r.blocked || 0);
    this.emit('constructAttack', {
      side, foe, dmg: d, reason,
      real: r.real || 0,
      blocked: r.blocked || 0,
      constructAbsorbed: r.constructAbsorbed || 0,
      reversed: !!r.reversed,
      immuned: !!r.immuned,
    });
    if (!r.reversed && impact > 0 && (s.charm[side] || 0) > 0 && s.hp[side] > 0 && !s.pendingKO) {
      const cStacks = s.charm[side];
      s.charm[side] = Math.max(0, cStacks - 1);
      const back = Math.max(1, Math.round(impact * 0.20 * cStacks));
      this.emit('charmReflect', { side, dmg: back, stacks: cStacks });
      this.emit('sfx', { name: 'self' });
      this.emit('floatText', { side, text: `离间反噬 -${back}`, kind: 'anni' });
      this.applyDamage(side, back, 'self', 0, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
    }
    return impact;
  }

  /** 孙权：每次行动（含答错）衰减少年锐气 */
  decaySunquanBonus(side) {
    const s = this.state;
    const ps = this.pasOf(side);
    if (!ps || !ps.sunquan || s.hp[side] <= 0 || s.pendingKO) return;
    const step = ps.sunquan.step || 60;
    const minB = ps.sunquan.minBonus ?? -90;
    const before = s.sqBonus[side] || 0;
    const after = Math.max(minB, before - step);
    s.sqBonus[side] = after;
    if (after !== before) {
      this.emit('floatText', {
        side,
        text: `锐气 ${after >= 0 ? `+${after}%` : `${after}%`}`,
        kind: after >= 0 ? 'guard' : 'self',
      });
    }
  }

  applySelfHpCost(side) {
    const s = this.state;
    const ps = this.pasOf(side);
    if (!ps || !ps.selfHpCostRate || s.hp[side] <= 0) return 1;
    if (s.hp[side] > 1) {
      const cost = Math.min(s.hp[side] - 1, Math.max(1, Math.round(s.hp[side] * ps.selfHpCostRate)));
      if (cost > 0) {
        s.hp[side] -= cost;
        this.emit('floatText', { side, text: `${ps.n || '天妒'} -${cost}`, kind: 'self' });
      }
    }
    return ps.selfHpCostDmgMul || 1.40;
  }

  /* ---------------- 世界史 8 位英雄专属辅助结算 ---------------- */

  /** 贞德「圣女绝境」：首次濒死保留 1 血，开启下一题生死决胜 */
  tryJoanFinalStand(target) {
    const s = this.state;
    const ps = this.pasOf(target, true);
    if (!ps || !ps.joan) return false;
    if ((s.silence[target] || 0) > 0) return false;
    if (s.joanUsed[target] || s.joanDuel[target] > 0) return false;
    if (s.hp[target] <= 0) return false;
    s.joanUsed[target] = true;
    s.joanDuel[target] = 1;
    s.fatalImmuneTurn[target] = true;
    s.hp[target] = 1;
    s.anni[target] = 0;
    this.emit('hurt', { side: target });
    this.emit('sfx', { name: 'immune' });
    this.emit('joanFinalStand', { side: target, active: true });
    this.emit('floatText', { side: target, text: '圣女绝境 · 生死决胜！', kind: 'mtm' });
    this.emit('toast', { text: `${s.chars[target].name} 触发「圣女绝境」！下一题生死决胜：率先答对即重生反击，失误即败！`, kind: 'ok' });
    return true;
  }

  /** 贞德生死决胜失败：圣火熄灭，直接败北 */
  extinguishJoanDuel(joanSide, reason = 'lost') {
    const s = this.state;
    if (!(s.joanDuel[joanSide] > 0)) return false;
    s.joanDuel[joanSide] = 0;
    s.hp[joanSide] = 0;
    this.emit('joanFinalStand', { side: joanSide, active: false, won: false, reason });
    this.emit('hurt', { side: joanSide });
    this.emit('sfx', { name: 'exec' });
    this.emit('floatText', { side: joanSide, text: '圣火熄灭 · 败北', kind: 'anni' });
    this._koCheck(joanSide);
    return true;
  }

  /** 屋大维「罗马鹰旗」：推进或后退鹰旗，满 3 格触发罗马凯旋（溢出格数保留） */
  advanceOctavianFlag(octSide, delta, reason = 'right') {
    const s = this.state;
    if (s.mode === 'endless' || s.phase === 'over' || s.pendingKO) return 0;
    if (s.hp[octSide] <= 0) return 0;
    const ps = this.pasOf(octSide);
    const oct = ps && ps.octavian;
    if (!oct) return 0;
    const foe = octSide === 1 ? 2 : 1;
    const target = oct.target || 3;
    const before = s.eagleFlag[octSide] || 0;
    let next = Math.max(0, before + delta);
    let triumphs = 0;
    while (next >= target) {
      next -= target;
      triumphs++;
    }
    s.eagleFlag[octSide] = next;
    this.emit('octavianFlag', {
      side: octSide, before, value: next, delta, triumphs, target, reason,
    });
    if (delta < 0 && next < before) {
      this.emit('floatText', { side: octSide, text: `鹰旗受挫 (${next}/${target})`, kind: 'guard' });
    } else if (delta > 0 && triumphs === 0) {
      this.emit('floatText', { side: octSide, text: `罗马鹰旗 (${next}/${target})`, kind: 'mtm' });
    }
    for (let t = 0; t < triumphs; t++) {
      if (s.hp[octSide] <= 0 || s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
      const tDmg = oct.triumphDmg || 20;
      const tHeal = oct.triumphHeal || 10;
      this.emit('octavianTriumph', { side: octSide, foe, dmg: tDmg, heal: tHeal, remain: next });
      this.emit('sfx', { name: 'crit' });
      this.emit('floatText', { side: octSide, text: `罗马凯旋！(${next}/${target})`, kind: 'mtm' });
      this.applyDamage(foe, tDmg, 'ult', octSide, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
      if (s.hp[octSide] > 0) this.healSide(octSide, tHeal);
    }
    return triumphs;
  }

  /** 牛顿「万有引力场」：场上任意一方释放绝招后，为在场牛顿增加苹果质量 */
  feedNewtonAppleMass(casterSide, skipSide = 0) {
    const s = this.state;
    if (s.mode === 'endless' || s.phase === 'over' || s.pendingKO) return;
    for (const side of [1, 2]) {
      if (side === skipSide) continue;
      if ((s.fieldNewton[side] || 0) <= 0 || s.hp[side] <= 0) continue;
      const ps = this.pasOf(side);
      const nw = ps && ps.newton;
      if (!nw) continue;
      const cap = nw.maxMass || BUFF_CAP.appleMass || 24;
      const step = nw.massPerUlt || 6;
      const before = s.appleMass[side] || 0;
      if (before < cap) {
        s.appleMass[side] = Math.min(cap, before + step);
        this.emit('newtonMass', { side, caster: casterSide, before, mass: s.appleMass[side], max: cap });
        this.emit('floatText', { side, text: `引力蓄质 +${s.appleMass[side] - before} (共+${s.appleMass[side]})`, kind: 'mtm' });
      }
    }
  }

  /** 克娄巴特拉七世「金蛇戏珠」：推进圣蛇倒计时，归零时咬伤宿主 */
  advanceCleopatraSnake(owner, steps = 1, reason = 'tick') {
    const s = this.state;
    if (s.mode === 'endless' || s.phase === 'over' || s.pendingKO) return false;
    if (s.hp[owner] <= 0) return false;
    const ps = this.pasOf(owner);
    const cl = ps && ps.cleopatra;
    if (!cl) return false;
    const maxCd = cl.countdown || 3;
    let host = s.snakeHost[owner] || (owner === 1 ? 2 : 1);
    let timer = (s.snakeTimer[owner] || maxCd) - steps;
    if (timer <= 0) {
      const biteBase = cl.biteDmg || 30;
      const isSelf = host === owner;
      const biteDmg = isSelf ? Math.max(1, Math.round(biteBase * (cl.selfMul ?? 0.5))) : biteBase;
      s.snakeTimer[owner] = maxCd;
      this.emit('snakeBite', { owner, host, dmg: biteDmg, isSelf, resetTimer: maxCd, reason });
      this.emit('sfx', { name: 'dot' });
      this.emit('floatText', { side: host, text: isSelf ? `圣蛇反噬 -${biteDmg}` : `圣蛇噬咬 -${biteDmg}`, kind: 'pois' });
      this.applyDamage(host, biteDmg, 'hit', owner, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
      return true;
    }
    s.snakeTimer[owner] = timer;
    this.emit('snakeUpdate', { owner, host, timer, reason });
    return false;
  }

  /** 阿育王「立柱皈依」：在战场上竖起 1 座四狮石柱；立满 3 座触发【皈依正法】大变身 */
  erectAshokaPillar(side, add = 1, reason = 'atk') {
    const s = this.state;
    if (s.hp[side] <= 0) return { pillars: s.ashokaPillars[side] || 0, enlightenedNow: false };
    const ps = this.pasOf(side, true);
    const ash = ps && ps.ashoka;
    if (!ash) return { pillars: s.ashokaPillars[side] || 0, enlightenedNow: false };
    const maxP = ash.maxPillars || 3;
    const before = s.ashokaPillars[side] || 0;
    const next = Math.min(maxP, before + Math.max(0, add));
    s.ashokaPillars[side] = next;
    let enlightenedNow = false;
    if (next > before) {
      this.emit('ashokaPillar', { side, before, pillars: next, max: maxP, enlightened: s.ashokaEnlightened[side] > 0, reason });
      if (next < maxP) {
        this.emit('floatText', { side, text: `立起石柱 (${next}/${maxP})`, kind: 'mtm' });
      }
    }
    if (!s.ashokaEnlightened[side] && next >= maxP) {
      s.ashokaEnlightened[side] = 1;
      enlightenedNow = true;
      const healAmt = ash.enlightenHeal || 16;
      this.emit('ashokaEnlighten', { side, pillars: next, max: maxP, heal: healAmt, reason });
      this.emit('sfx', { name: 'charge' });
      this.emit('floatText', { side, text: `皈依正法 · 血+${healAmt}`, kind: 'heal' });
      this.healSide(side, healAmt);
    }
    return { pillars: next, enlightenedNow };
  }

  /** 萨拉丁「弯刀破阵」：削减敌方架势条，归零触发破阵爆发并带入溢出 */
  damageSaladinPoise(owner, target, amount = 1, reason = 'atk') {
    const s = this.state;
    if (s.phase === 'over' || s.pendingKO || s.hp[target] <= 0 || s.hp[owner] <= 0) return 0;
    const maxP = s.poiseMax[target] || 0;
    if (maxP <= 0 || amount <= 0) return 0;
    const ps = this.pasOf(owner, true);
    const sal = (ps && ps.saladin) || { poiseMax: 3, breakDmg: 20, breakWeak: 1 };
    let cur = s.poise[target] || maxP;
    let rem = cur - amount;
    let breaks = 0;
    while (rem <= 0) {
      breaks++;
      rem += maxP;
    }
    s.poise[target] = rem;
    this.emit('poiseUpdate', { owner, target, poise: rem, max: maxP, breaks, reason });
    for (let i = 0; i < breaks; i++) {
      if (s.hp[target] <= 0 || s.pendingKO || s.phase === 'over') break;
      const bDmg = sal.breakDmg || 20;
      const bWeak = sal.breakWeak || 1;
      this.emit('poiseBreak', { owner, target, dmg: bDmg, weak: bWeak, remain: rem, max: maxP });
      this.emit('sfx', { name: 'exec' });
      this.emit('floatText', { side: target, text: `弯刀破阵！-${bDmg}`, kind: 'ult' });
      this.applyDamage(target, bDmg, 'ult', owner, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
      if (s.hp[target] > 0 && !s.pendingKO && bWeak > 0) {
        this.addBuff('weak', target, bWeak);
      }
    }
    return breaks;
  }

  /** 汉尼拔「阿尔卑斯象群」：奔踏队列战象集体践踏敌人 */
  triggerHannibalStampede(side, foe, consumeTurn = true) {
    const s = this.state;
    if (s.phase === 'over' || s.pendingKO || s.hp[side] <= 0 || s.hp[foe] <= 0) return 0;
    const queue = s.stampede[side];
    if (!Array.isArray(queue) || queue.length === 0) return 0;
    const ps = this.pasOf(side, true);
    const dmgEach = (ps && ps.hannibal && ps.hannibal.stampedeDmg) || 10;
    const count = queue.length;
    const hits = [];
    let total = 0;
    for (let i = 0; i < count; i++) {
      if (s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
      const r = this.applyDamage(foe, dmgEach, 'hit', side, {
        noCounter: true, noHareBlock: i > 0, noRainCount: i > 0, noGuDrain: i > 0, noDodge: true, deferFloat: true,
      });
      hits.push({ index: i, dmg: dmgEach, real: r.real || 0, blocked: r.blocked || 0 });
      total += (r.real || 0) + (r.blocked || 0);
    }
    if (consumeTurn) {
      s.stampede[side] = queue.map((t) => t - 1).filter((t) => t > 0);
      s.stampedeCount[side] = s.stampede[side].length;
    }
    this.emit('elephantStampede', {
      side, foe, count: hits.length, hits, total,
      remainStampede: s.stampede[side].length,
      reserve: s.elephants[side] || 0,
      consumeTurn,
    });
    if (hits.length > 0) {
      this.emit('sfx', { name: 'hit' });
      this.emit('floatText', { side: foe, text: `战象奔踏 ×${hits.length}`, kind: 'ult' });
    }
    return total;
  }

  /** 任意一方答对完成行动后统一推进：屋大维鹰旗、克娄巴特拉传蛇 */
  stepWorldHeroOnRight(actorSide, opts = {}) {
    const s = this.state;
    if (s.mode === 'endless' || s.phase === 'over' || s.pendingKO) return;
    const opp = actorSide === 1 ? 2 : 1;

    // 1. 屋大维鹰旗拉锯
    if (!opts.skipOctavianSelf) {
      const psAct = this.pasOf(actorSide);
      if (psAct && psAct.octavian) {
        this.advanceOctavianFlag(actorSide, 1, 'right');
      }
    }
    if (!s.pendingKO && s.phase !== 'over') {
      const psOpp = this.pasOf(opp);
      if (psOpp && psOpp.octavian && (s.eagleFlag[opp] || 0) > 0) {
        this.advanceOctavianFlag(opp, -1, 'foeRight');
      }
    }

    // 2. 克娄巴特拉金蛇转移与倒计时
    for (const owner of [1, 2]) {
      if (owner === opts.skipCleopatraOwner) continue;
      if (s.pendingKO || s.phase === 'over') break;
      if (s.hp[owner] <= 0) continue;
      const psCl = this.pasOf(owner);
      if (!psCl || !psCl.cleopatra) continue;
      const host = s.snakeHost[owner] || (owner === 1 ? 2 : 1);
      if (host === actorSide) {
        const nextHost = actorSide === 1 ? 2 : 1;
        s.snakeHost[owner] = nextHost;
        this.emit('snakeTransfer', { owner, from: actorSide, to: nextHost, timer: s.snakeTimer[owner] || 3 });
        this.emit('floatText', { side: nextHost, text: '金蛇易主！', kind: 'pois' });
      }
      this.advanceCleopatraSnake(owner, 1, 'right');
    }
  }

  triggerRoundStartEffects() {
    const s = this.state;
    if (s.phase === 'over' || s.pendingKO) return false;
    let ko = false;
    for (const side of [1, 2]) {
      const dmg = s.echoDmg[side] || 0;
      if (dmg > 0 && s.round > (s.echoRound[side] ?? -1) && s.hp[side] > 0) {
        const foe = side === 1 ? 2 : 1;
        s.echoDmg[side] = 0;
        if (s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over' && !(s.joanDuel[foe] > 0)) {
          this.emit('echoHit', { side, foe, dmg });
          this.emit('floatText', { side: foe, text: '水月镜像 · 重演', kind: 'guard' });
          this.applyDamage(foe, dmg, 'hit', side, { noCounter: true, noEcho: true });
          if (s.hp[foe] <= 0 || s.pendingKO) ko = true;
        }
      }
    }
    // 汉谟拉比「黑石契约」：每题开始自动偿还 10 点法典债务
    for (const side of [1, 2]) {
      if (s.pendingKO || s.phase === 'over') break;
      if ((s.codeDebt[side] || 0) > 0 && s.hp[side] > 0 && s.round > (s.debtTickRound[side] ?? -1)) {
        s.debtTickRound[side] = s.round;
        const psH = this.pasOf(side, true);
        const repayStep = (psH && psH.hammurabi && psH.hammurabi.repayPerRound) || 10;
        const pay = Math.min(repayStep, s.codeDebt[side]);
        s.codeDebt[side] -= pay;
        this.emit('hammurabiDebt', { side, debt: s.codeDebt[side], delta: -pay, reason: 'repay' });
        this.emit('floatText', { side, text: `法典偿债 -${pay} (余${s.codeDebt[side]})`, kind: 'self' });
        this.applyDamage(side, pay, 'debt', 0, {
          noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true,
        });
        if (s.hp[side] <= 0 || s.pendingKO) ko = true;
      }
    }
    // 汉尼拔「阿尔卑斯象群」：每题开始奔踏中的战象齐踏敌人
    for (const side of [1, 2]) {
      if (s.pendingKO || s.phase === 'over') break;
      const foe = side === 1 ? 2 : 1;
      if (Array.isArray(s.stampede[side]) && s.stampede[side].length > 0
        && s.hp[side] > 0 && s.hp[foe] > 0
        && s.round > (s.stampedeTickRound[side] ?? -1)
        && !(s.joanDuel[foe] > 0)) {
        s.stampedeTickRound[side] = s.round;
        this.triggerHannibalStampede(side, foe, true);
        if (s.hp[foe] <= 0 || s.pendingKO) ko = true;
      }
    }
    return ko;
  }

  triggerXishiField(actorSide, actorDidUlt = false) {
    const s = this.state;
    if (s.mode === 'endless' || s.phase === 'over' || s.pendingKO) return false;
    let ko = false;
    for (const owner of [1, 2]) {
      if ((s.fieldXishi[owner] || 0) <= 0 || s.hp[owner] <= 0) continue;
      const victim = owner === 1 ? 2 : 1;
      if (victim === actorSide && actorDidUlt) continue;
      if (s.hp[victim] <= 0 || s.pendingKO || s.phase === 'over') continue;
      const surged = (s.fieldSurge[owner] || 0) > 0;
      const add = surged ? 3 : 1;
      if (surged) s.fieldSurge[owner]--;
      s.drown[victim] = Math.min(BUFF_CAP.drown || 20, (s.drown[victim] || 0) + add);
      const loss = s.drown[victim];
      this.emit('xishiDrown', { owner, victim, stacks: s.drown[victim], loss, surged });
      this.emit('fieldUpdate', { side: owner, field: 'xishi', active: true, surge: s.fieldSurge[owner] || 0 });
      this.emit('floatText', {
        side: victim,
        text: surged ? `潮涌沉溺 ×${s.drown[victim]}` : `沉溺 ×${s.drown[victim]}`,
        kind: 'freeze',
      });
      this.applyDamage(victim, loss, 'drown', owner, {
        noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true,
      });
      if (s.hp[victim] <= 0 || s.pendingKO) ko = true;
    }
    return ko;
  }

  triggerHuatuoField(actorSide) {
    const s = this.state;
    if (s.mode === 'endless' || s.phase === 'over' || s.pendingKO) return false;
    let ko = false;
    for (const owner of [1, 2]) {
      if ((s.fieldHuatuo[owner] || 0) <= 0 || s.hp[owner] <= 0) continue;
      const victim = owner === 1 ? 2 : 1;
      if (victim !== actorSide) continue;
      if (s.hp[victim] <= 0 || s.pendingKO || s.phase === 'over') continue;
      const hf = s.chars[owner] && s.chars[owner].pas && s.chars[owner].pas.huatuoField;
      const add = (hf && hf.addOnEnemyAction) || 1;
      const detDmg = (hf && hf.detonateDmg) || RATES.plagueDetonateDmg || 18;
      this.applyHuatuoPlague(owner, victim, add, { source: 'field', detonateDmg: detDmg });
      if (s.hp[victim] <= 0 || s.pendingKO) ko = true;
    }
    return ko;
  }

  /** 双领域统一结算入口：场上存在西施/华佗双领域时互不覆盖、依次叠加生效 */
  triggerFields(actorSide, actorDidUlt = false) {
    const k1 = this.triggerXishiField(actorSide, actorDidUlt);
    const k2 = this.triggerHuatuoField(actorSide);
    return k1 || k2;
  }

  tickYijiAll(skipSide = 0) {
    const s = this.state;
    if (s.phase === 'over' || s.pendingKO) return false;
    let ko = false;
    for (const side of [1, 2]) {
      if (side === skipSide) continue;
      if ((s.yiji[side] || 0) > 0 && s.hp[side] > 0) {
        s.yiji[side]--;
        if (s.yiji[side] <= 0) {
          const detDmg = s.yijiDmg[side] || 28;
          s.yijiDmg[side] = 0;
          const caster = side === 1 ? 2 : 1;
          this.emit('yijiBoom', { side, caster, dmg: detDmg, doubled: false });
          this.emit('floatText', { side, text: `遗计引爆 -${detDmg}`, kind: 'ult' });
          this.emit('sfx', { name: 'exec' });
          this.applyDamage(side, detDmg, 'ult', caster, { pierce: 1, noCounter: true });
          if (s.hp[side] <= 0 || s.pendingKO) ko = true;
        }
      }
    }
    return ko;
  }

  rollCrit(side, extraRate = 0) {
    const s = this.state;
    const ps = this.pasOf(side);
    const rf = s.reform[side] || 0;
    const reformCrit = rf >= 3 ? 0.50 : (rf >= 2 ? 0.25 : 0);
    const bonus = ((ps && ps.critBonus) || 0) + reformCrit + (extraRate || 0);
    const mtm = s.momentum[side] || 0;
    const rate = mtm * RATES.momentum + bonus;
    if (rate <= 0) return 1;
    if (this._rng() >= Math.min(1, rate)) return 1;
    const overflow = Math.max(0, rate - 1);
    const mul = RATES.critMul + overflow;
    const pasCritLabel = (ps && ps.n) ? `${ps.n}·暴击` : '暴击';
    const label = overflow > 0.001
      ? `超暴 ×${mul.toFixed(2)}`
      : (extraRate > 0 ? '暴击' : (mtm > 0 ? '气势·暴击' : pasCritLabel));
    this.emit('floatText', { side, text: label, kind: 'mtm' });
    this.emit('sfx', { name: 'crit' });
    return mul;
  }

  enemyEnergyOf(foe) {
    const s = this.state;
    if (s.mode === 'endless' && foe === 2) return s.foeAtk || 0;
    return s.ultAcc[foe] || 0;
  }

  tickCounterStanceAll(skipSide = 0) {
    const s = this.state;
    for (const side of [1, 2]) {
      if (side === skipSide) continue;
      if ((s.counter[side] || 0) > 0) {
        s.counter[side]--;
        if (s.counter[side] === 0) {
          this.emit('floatText', { side, text: '墨守解除', kind: 'guard' });
        }
      }
    }
  }

  computeAttackDamage(p, foe, ctx = {}) {
    const s = this.state;
    let d = (s.mode === 'endless' && p === 1)
      ? Math.max(1, Math.round((s.cfg.dmg || 1) * ENDLESS_RULES.dmgRate))
      : s.cfg.dmg;
    const psInitAtk = this.pasOf(p);
    if (psInitAtk && psInitAtk.hannibal && psInitAtk.hannibal.atkDmg > 0) {
      d = Math.max(1, Math.round(psInitAtk.hannibal.atkDmg * (d / Math.max(1, s.cfg.dmg || 20))));
    }
    if ((s.atkUp[p] || 0) > 0) {
      d = Math.round(d * 1.5);
      s.atkUp[p]--;
    }
    if ((s.atkPct[p] || 0) > 0) {
      d = Math.round(d * (1 + RATES.atkPctStep * s.atkPct[p]));
    }
    if ((s.toughAtk[p] || 0) > 0) {
      d = Math.round(d * (1 + (RATES.toughAtkStep || 0.20) * s.toughAtk[p]));
    }
    if ((s.endure[p] || 0) > 0) {
      d = Math.round(d * (1 + RATES.endureStep * s.endure[p]));
    }
    if ((s.fatalBoost[p] || 0) > 0) {
      d = Math.round(d * (1 + s.fatalBoost[p]));
    }
    if ((s.reform[p] || 0) >= 2) {
      d = Math.round(d * (s.reform[p] >= 3 ? 1.50 : 1.25));
    }
    if ((s.usurp[p] || 0) > 0) {
      d = Math.round(d * (1 + RATES.usurpStep * s.usurp[p]));
    }
    if ((s.usurp[foe] || 0) > 0) {
      d = Math.max(1, Math.round(d * Math.max(0.5, 1 - RATES.usurpStep * s.usurp[foe])));
    }
    const selfCostMul = this.applySelfHpCost(p);
    if (selfCostMul !== 1) {
      d = Math.round(d * selfCostMul);
    }
    const cm = this.rollCrit(p, 0);
    if (cm > 1) {
      d = Math.round(d * cm);
      ctx.crit = true;
    }
    if ((s.weak[p] || 0) > 0) {
      d = Math.max(1, Math.round(d * 0.5));
      s.weak[p]--;
    }
    d = this.applyPassiveAtkMod(p, foe, d);
    const psDual = this.pasOf(p);
    if (psDual && psDual.moxiDual && (s.moxiBlue[p] || 0) <= 0 && psDual.moxiDual.redAtkMul) {
      d = Math.round(d * psDual.moxiDual.redAtkMul);
    }
    if (psDual && psDual.lycheeCourier && (s.lychee[p] || 0) > 0) {
      d = Math.round(d * (1 + (psDual.lycheeCourier.dmgPer || 0.12) * s.lychee[p]));
    }
    if (psDual && psDual.sunquan) {
      const sqMul = Math.max(0.10, 1 + (s.sqBonus[p] || 0) / 100);
      d = Math.round(d * sqMul);
    }
    if (psDual && psDual.yuefei && (s.nufa[p] || 0) > 0) {
      const nf = s.nufa[p];
      s.nufa[p] = 0;
      const step = psDual.yuefei.nufaStep || 0.20;
      d = Math.round(d * (1 + nf * step));
      this.emit('floatText', { side: p, text: `怒发冲冠 ×${nf} (+${Math.round(nf * step * 100)}%)`, kind: 'mtm' });
    }
    if (psDual && psDual.xiaochuo && (s.prey[foe] || 0) > 0) {
      d = Math.round(d * (1 + (psDual.xiaochuo.preyStep || 0.12) * s.prey[foe]));
    }
    if (psDual && psDual.ashoka && !(s.ashokaEnlightened[p] > 0)) {
      const ab = psDual.ashoka.conquestDmg || 6;
      d += ab;
      this.emit('floatText', { side: p, text: `铁血征伐 +${ab}`, kind: 'mtm' });
    }
    if ((s.joanDouble[p] || 0) > 0) {
      s.joanDouble[p] = 0;
      const mulJ = (s.chars[p] && s.chars[p].ult && s.chars[p].ult.e && s.chars[p].ult.e.joanUlt && s.chars[p].ult.e.joanUlt.nextAtkMul) || 1.6;
      d = Math.round(d * mulJ);
      this.emit('floatText', { side: p, text: `百合圣旗 · 普攻+${Math.round((mulJ - 1) * 100)}%！`, kind: 'mtm' });
    }
    return Math.max(1, d);
  }

  applyPassiveAtkMod(p, foe, dmg) {
    const s = this.state;
    const ps = this.pasOf(p);
    if (!ps || !(dmg > 0)) return dmg;
    let d = dmg;
    if (ps.dmgStackStep && (s.dmgStack[p] || 0) > 0) {
      d *= (1 + ps.dmgStackStep * s.dmgStack[p]);
    } else if (!ps.dmgStackStep && (s.dmgStack[p] || 0) > 0) {
      d *= (1 + 0.20 * s.dmgStack[p]);
    }
    if (ps.paraBonusMul && (s.para[foe] || 0) > 0) {
      d *= ps.paraBonusMul;
    }
    if (ps.poisonAtkStep && (s.poison[foe] || 0) > 0) {
      d *= (1 + ps.poisonAtkStep * Math.min(ps.poisonAtkCap || 5, s.poison[foe]));
    }
    if (ps.poisonPairStep && (s.poison[foe] || 0) >= 2) {
      const pairs = Math.min(ps.poisonPairCap || 4, Math.floor(s.poison[foe] / 2));
      d *= (1 + ps.poisonPairStep * pairs);
    }
    if (ps.anniAtkStep && (s.anni[foe] || 0) > 0) {
      d *= (1 + ps.anniAtkStep * Math.min(ps.anniAtkCap || 7, s.anni[foe]));
    }
    if (ps.anniBonusMul && (s.anni[foe] || 0) > 0) {
      d *= ps.anniBonusMul;
    }
    if (ps.weakAtkStep && (s.weak[foe] || 0) > 0) {
      d *= (1 + ps.weakAtkStep * Math.min(ps.weakAtkCap || 3, s.weak[foe]));
    }
    if (ps.weakBonusMul && (s.weak[foe] || 0) > 0) {
      d *= ps.weakBonusMul;
    }
    if (ps.silenceBonusMul && (s.silence[foe] || 0) > 0) {
      d *= ps.silenceBonusMul;
    }
    if (ps.enemyEnergyStep) {
      const en = this.enemyEnergyOf(foe);
      if (en > 0) d *= (1 + ps.enemyEnergyStep * en);
    }
    if (ps.vulnAtkStep && (s.vuln[foe] || 0) > 0) {
      d *= (1 + ps.vulnAtkStep * s.vuln[foe]);
    }
    if (ps.shieldBonusMul && (s.shield[p] || 0) > 0) {
      d *= ps.shieldBonusMul;
    }
    if (ps.toughBonusMul && (s.tough[p] || 0) > 0) {
      d *= ps.toughBonusMul;
    }
    if (ps.lowTargetThreshold && (s.hp[foe] / Math.max(1, this.sideMaxHp(foe))) < ps.lowTargetThreshold) {
      d *= ps.lowTargetMul;
    }
    if (ps.highSelfThreshold && (s.hp[p] / Math.max(1, this.sideMaxHp(p))) > ps.highSelfThreshold) {
      d *= ps.highSelfMul;
    }
    if (ps.lostHpRate) {
      const lostPct = Math.max(0, 1 - (s.hp[p] / Math.max(1, this.sideMaxHp(p)))) * 100;
      const bonus = Math.min(ps.lostHpCap || 0.60, lostPct * ps.lostHpRate);
      if (bonus > 0) d *= (1 + bonus);
    }
    if (ps.burnAtkFlatStep && (s.burn[foe] || 0) > 0) {
      d += Math.min(ps.burnAtkFlatCap || 10, s.burn[foe] * ps.burnAtkFlatStep);
    }
    if (ps.atkFlatDelta) {
      d += ps.atkFlatDelta;
    }
    if (ps.atkMul) {
      d *= ps.atkMul;
    }
    return Math.max(1, Math.round(d));
  }

  triggerPassiveOnAtk(p, foe, dealt, ctx = {}) {
    const s = this.state;
    const ps = this.pasOf(p);
    if (!ps) return;
    if (ps.stealOnAtkChance && this._rng() < ps.stealOnAtkChance) {
      const got = this.stealCharge(p, foe, 1);
      if (got > 0) {
        this.emit('floatText', { side: p, text: '神算 · 夺能', kind: 'guard' });
        if (ps.stealBonusDmg > 0 && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
          this.emit('floatText', { side: foe, text: '星雷追击', kind: 'guard' });
          this.applyDamage(foe, ps.stealBonusDmg, 'hit', p, { noHareBlock: true });
        }
      }
    }
    if (ps.shieldOnAtk) this.addShield(p, ps.shieldOnAtk);
    if (ps.paraOnAtkChance && this._rng() < ps.paraOnAtkChance) {
      this.addBuff('para', foe, 1);
      this.emit('floatText', { side: foe, text: '天威 · 麻痹', kind: 'guard' });
    }
    if (ps.poisonOnAtkChance && this._rng() < ps.poisonOnAtkChance) {
      this.addBuff('poison', foe, 1);
    }
    if (ps.drainRate && dealt > 0 && s.hp[p] > 0) {
      this.healSide(p, Math.max(1, Math.round(dealt * ps.drainRate)));
    }
    if (ps.critDrain && ctx.crit && dealt > 0 && s.hp[p] > 0) {
      this.healSide(p, Math.max(1, Math.round(dealt * ps.critDrain)));
    }
    if (ps.critChargeOnAtk && ctx.crit) {
      const got = this.gainCharge(p, ps.critChargeOnAtk);
      if (got > 0) this.emit('floatText', { side: p, text: `${ps.n || '暴击'} · 能量 +${got}`, kind: 'guard' });
    }
    if (ps.anniOnAtk) {
      const extra = (ps.anniExtraIfNone && (s.anni[foe] || 0) <= 0) ? ps.anniExtraIfNone : 0;
      this.addAnni(foe, ps.anniOnAtk + extra);
    }
    if (ps.anniOnAtkChance && this._rng() < ps.anniOnAtkChance) this.addAnni(foe, 1);
    if (ps.burnOnAtk) {
      const extraB = (ps.burnExtraIfNone && (s.burn[foe] || 0) <= 0) ? ps.burnExtraIfNone : 0;
      this.addBuff('burn', foe, ps.burnOnAtk + extraB);
    }
    if (ps.vulnDrainRate && dealt > 0 && (s.vuln[foe] || 0) > 0 && s.hp[p] > 0) {
      this.healSide(p, Math.max(1, Math.round(dealt * ps.vulnDrainRate)));
    }
    if (ps.vulnOnAtkChance && this._rng() < ps.vulnOnAtkChance) {
      this.addBuff('vuln', foe, 1);
      this.emit('floatText', { side: foe, text: `${ps.n || '易伤'} · 易伤 +1`, kind: 'guard' });
    }
    const randPool = ps.randomDebuffOnHit || ps.randomDebuffOnAtk;
    if (Array.isArray(randPool) && randPool.length && s.hp[foe] > 0 && !s.pendingKO) {
      this.applyRandomDebuff(p, foe, ps, randPool);
    }
    if (ps.toughEveryRight && (s.right[p] || 0) > 0 && (s.right[p] % ps.toughEveryRight === 0) && s.hp[p] > 0) {
      this.addBuff('tough', p, ps.toughAmount || 1);
      this.emit('floatText', { side: p, text: `${ps.n || '坚韧'} · 坚韧 +${ps.toughAmount || 1}`, kind: 'guard' });
    }
    if (ps.weakAtkHealRate && (s.weak[foe] || 0) > 0 && s.hp[p] > 0) {
      this.healSide(p, Math.max(1, Math.round(this.sideMaxHp(p) * ps.weakAtkHealRate)));
    }
    if (ps.weakOnAtkChance && this._rng() < ps.weakOnAtkChance) {
      this.addBuff('weak', foe, 1);
      this.emit('floatText', { side: foe, text: '词锋 · 虚弱 +1', kind: 'guard' });
    }
    if (ps.lowTargetChargeChance
      && (s.hp[foe] / Math.max(1, this.sideMaxHp(foe))) < (ps.lowTargetThreshold || 0.5)
      && this._rng() < ps.lowTargetChargeChance) {
      this.gainCharge(p, 1);
      this.emit('floatText', { side: p, text: '逐北 · 回能', kind: 'guard' });
    }
    if (ps.healOnAtkRate) {
      this.healSide(p, Math.round(this.sideMaxHp(p) * ps.healOnAtkRate));
    }
    if (ps.pureAtkHealRate && s.hp[p] > 0) {
      const hasDebuff = ['silence', 'burn', 'poison', 'vuln', 'weak', 'para', 'anni']
        .some((k) => (s[k][p] || 0) > 0);
      if (!hasDebuff) {
        this.healSide(p, Math.max(1, Math.round(this.sideMaxHp(p) * ps.pureAtkHealRate)));
      }
    }
    if (ps.thornsOnAtkCap && (s.thorns[p] || 0) < ps.thornsOnAtkCap) {
      this.addBuff('thorns', p, 1);
    }
    if ((ps.followHitRate || (s.lance[p] || 0) > 0) && s.hp[foe] > 0 && !s.pendingKO) {
      const guaranteed = (s.lance[p] || 0) > 0;
      if (guaranteed) s.lance[p]--;
      const fast = !!ctx.fastAnswer;
      const extraHits = (guaranteed || fast) ? (ps.fastFollowHits || 2) : (ps.baseFollowHits || 1);
      const baseDmg = ctx.baseDmg || s.cfg.dmg || 20;
      const perHit = Math.max(1, Math.round(baseDmg * (ps.followHitRate || 0.20)));
      if (extraHits >= 2) {
        this.emit('floatText', { side: p, text: guaranteed ? '穿云连刺 ×3' : '神速三连刺', kind: 'guard' });
      } else {
        this.emit('floatText', { side: p, text: '回马追刺', kind: 'guard' });
      }
      for (let i = 0; i < extraHits; i++) {
        if (s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
        this.applyDamage(foe, perHit, 'hit', p, { noCounter: true, noHareBlock: true, noGuDrain: true });
      }
    }
    if (ps.hareSummon && s.hp[p] > 0) {
      const hs = ps.hareSummon;
      const maxH = hs.max || BUFF_CAP.hare || 2;
      const beforeH = s.hare[p] || 0;
      if (beforeH < maxH) {
        s.hare[p] = beforeH + 1;
        this.emit('floatText', { side: p, text: `灵兔召唤 (${s.hare[p]}/${maxH})`, kind: 'guard' });
      }
      const cnt = s.hare[p] || 0;
      if (cnt > 0 && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
        this.emit('hareAssist', { side: p, foe, count: cnt });
        for (let i = 0; i < cnt; i++) {
          if (s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
          this.applyDamage(foe, hs.atkDmg || 5, 'hit', p, { noCounter: true, noHareBlock: true, noGuDrain: true });
        }
      }
    }
    if (ps.chargeOnAtkChance && this._rng() < ps.chargeOnAtkChance) {
      this.gainCharge(p, 1);
      this.emit('floatText', { side: p, text: '娘子军 · 能量 +1', kind: 'guard' });
    }
    if (ps.silenceEveryRight && (s.right[p] || 0) > 0 && (s.right[p] % ps.silenceEveryRight === 0)) {
      this.addBuff('silence', foe, ps.silenceAmount || 2);
      this.emit('floatText', { side: foe, text: `${ps.n || '静默'} · 静默 +${ps.silenceAmount || 2}`, kind: 'guard' });
    }
    if (ps.cutChargeOnAtkChance && this._rng() < ps.cutChargeOnAtkChance) {
      const cut = this.cutCharge(foe, 1);
      if (cut > 0) this.emit('toast', { text: '炮烙 · 绝招能量被抽走 1 点', kind: 'err' });
    }
    if (ps.moxiDual && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
      if ((s.moxiBlue[p] || 0) <= 0) {
        this.addBuff('silk', foe, 1);
        this.emit('floatText', { side: foe, text: `裂帛 ${s.silk[foe]}`, kind: 'anni' });
      } else {
        const stacks = s.silk[foe] || 0;
        if (stacks > 0) {
          const extraDmg = stacks * (ps.moxiDual.blueSilkDmg || 5);
          const healAmt = stacks * (ps.moxiDual.blueSilkHeal || 4);
          this.emit('floatText', { side: p, text: `幽帛收割 ×${stacks}`, kind: 'freeze' });
          this.applyDamage(foe, extraDmg, 'hit', p, { noCounter: true, noHareBlock: true });
          if (s.hp[p] > 0) this.healSide(p, healAmt);
        }
      }
    }
    if (ps.charmReflect && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
      this.addBuff('charm', foe, 1);
    }
  }

  applyRandomDebuff(p, foe, ps, pool) {
    const s = this.state;
    if (!Array.isArray(pool) || !pool.length || s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') return null;
    const pick = pool[this._randInt(pool.length)];
    if (pick === 'anni') this.addAnni(foe, 1);
    else this.addBuff(pick, foe, 1);
    this.emit('floatText', {
      side: foe,
      text: `${(ps && ps.n) || '临朝'} · ${BUFF_LABEL[pick] || pick}`,
      kind: pick === 'anni' ? 'anni' : (pick === 'freeze' ? 'freeze' : 'guard'),
    });
    if (ps && ps.extraDebuffChance && this._rng() < ps.extraDebuffChance
      && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
      const extraPick = pool[this._randInt(pool.length)];
      if (extraPick === 'anni') this.addAnni(foe, 1);
      else this.addBuff(extraPick, foe, 1);
      this.emit('floatText', {
        side: foe,
        text: `${(ps && ps.n) || '临朝'} · 额外${BUFF_LABEL[extraPick] || extraPick}`,
        kind: extraPick === 'anni' ? 'anni' : (extraPick === 'freeze' ? 'freeze' : 'guard'),
      });
    }
    return pick;
  }

  cleanseRandomDebuff(side, count = 1, label = '母仪') {
    const s = this.state;
    const keys = ['silence', 'burn', 'poison', 'vuln', 'weak', 'para', 'anni', 'yinyang', 'plague', 'charm'];
    let cleared = 0;
    for (let i = 0; i < count; i++) {
      const debuffs = keys.filter((k) => (s[k][side] || 0) > 0);
      if (!debuffs.length) break;
      const pick = debuffs[this._randInt(debuffs.length)];
      s[pick][side] = Math.max(0, s[pick][side] - 1);
      cleared++;
      this.emit('floatText', { side, text: `${label} · 净${BUFF_LABEL[pick] || ''}`, kind: 'guard' });
    }
    return cleared;
  }

  triggerPassiveOnHurt(side, real, src) {
    const s = this.state;
    const ps = this.pasOf(side);
    if (!ps || real <= 0 || s.hp[side] <= 0) return;
    if (ps.toughOnHurtChance && this._rng() < ps.toughOnHurtChance) {
      this.addBuff('tough', side, 1);
      this.emit('floatText', { side, text: '天人 · 坚韧 +1', kind: 'guard' });
    }
    if (ps.thornsOnHurtChance && src === 1 && this._rng() < ps.thornsOnHurtChance) {
      this.addBuff('thorns', side, 1);
    }
    if (ps.cleanseOnHurtChance && this._rng() < ps.cleanseOnHurtChance) {
      const debuffs = ['silence', 'burn', 'poison', 'vuln', 'weak', 'para', 'anni']
        .filter((k) => (s[k][side] || 0) > 0);
      if (debuffs.length) {
        const pick = debuffs[this._randInt(debuffs.length)];
        s[pick][side] = Math.max(0, s[pick][side] - 1);
        this.emit('floatText', { side, text: `母仪 · 净${BUFF_LABEL[pick] || ''}`, kind: 'guard' });
        if (ps.cleanseHealRate && s.hp[side] > 0) {
          this.healSide(side, Math.max(1, Math.round(this.sideMaxHp(side) * ps.cleanseHealRate)));
        }
      }
    }
  }

  /**
   * 统一伤害结算入口
   * 修复：
   *   1. 攻击方「阴阳反转」优先于受击方「免疫」（攻击已转治疗，不白耗免疫层）；
   *   2. 任何伤害结束后统一检查湮灭斩杀线与 KO。
   * @returns {{ real: number, blocked: number, reversed: boolean, immuned: boolean }}
   */
  applyDamage(target, dmg, kind = 'hit', src = 0, opts = {}) {
    const s = this.state;
    const result = { real: 0, blocked: 0, reversed: false, immuned: false, pierced: 0 };
    if (s.phase === 'over' || s.phase === 'ready' || s.phase === 'boot') return result;
    const pierce = clamp(opts.pierce || 0, 0, 1);

    // 1. 攻击方阴阳反转优先结算（整次出手转为治疗目标）
    if (dmg > 0 && src && src !== target && (s.yinyang[src] || 0) > 0) {
      s.yinyang[src]--;
      const back = Math.max(1, Math.round(dmg * RATES.yinyang));
      this.emit('sfx', { name: 'immune' });
      this.emit('floatText', { side: src, text: '阴阳反转', kind: 'yy' });
      this.healSide(target, back);
      result.reversed = true;
      return result;
    }

    // 1.5 姬发「天命维新」同回合全伤免疫保护（防止多段伤害或追加结算同回合补刀）
    if (dmg > 0 && s.fatalImmuneTurn && s.fatalImmuneTurn[target]) {
      this.emit('sfx', { name: 'immune' });
      this.emit('floatText', { side: target, text: '天命护体 · 免疫', kind: 'mtm' });
      result.immuned = true;
      return result;
    }

    // 2. 受击方免疫（仅抵挡非自伤外来伤害）
    if (dmg > 0 && kind !== 'self' && (s.immune[target] || 0) > 0) {
      s.immune[target]--;
      this.emit('sfx', { name: 'immune' });
      this.emit('floatText', { side: target, text: '免疫', kind: 'guard' });
      const ps = this.pasOf(target);
      if (ps && ps.immuneHealRate) {
        this.healSide(target, Math.round(this.sideMaxHp(target) * ps.immuneHealRate));
        if (ps.immuneCharge) this.gainCharge(target, ps.immuneCharge);
        this.emit('floatText', { side: target, text: '丹心 · 回气', kind: 'guard' });
      }
      result.immuned = true;
      return result;
    }

    // 2.5 苏轼「一蓑烟雨」身轻闪避（仅闪避敌方普攻）
    if (dmg > 0 && opts.isNormalAtk && !opts.noDodge && src && src !== target && (s.dodge[target] || 0) > 0) {
      s.dodge[target]--;
      result.dodged = true;
      const psD = this.pasOf(target, true);
      const riposte = (psD && psD.rainDodge && typeof psD.rainDodge.riposteDmg === 'number')
        ? psD.rainDodge.riposteDmg
        : 0;
      this.emit('sfx', { name: 'immune' });
      this.emit('floatText', { side: target, text: '身轻 · 闪避', kind: 'mtm' });
      this.emit('sushiDodge', { side: target, foe: src, dmg: riposte });
      if (riposte > 0 && s.hp[src] > 0 && s.hp[target] > 0 && !s.pendingKO && s.phase !== 'over') {
        this.applyDamage(src, riposte, 'counter', target, {
          noCounter: true, noHareBlock: true, noDodge: true, noRainCount: true,
        });
      }
      return result;
    }

    const psTaken = this.pasOf(target);

    // 3. 坚韧减半（非自伤/场地流失；全穿甲 pierce>=1 直接破除坚韧减伤）
    const isFieldKind = kind === 'drown' || kind === 'plague' || kind === 'gu';
    if (dmg > 0 && kind !== 'self' && !isFieldKind && (s.tough[target] || 0) > 0) {
      if (pierce >= 1) {
        this.emit('floatText', { side: target, text: '穿甲 · 破坚', kind: 'guard' });
      } else {
        dmg = Math.max(1, Math.round(dmg * 0.5));
        s.tough[target]--;
        this.emit('floatText', { side: target, text: '坚韧', kind: 'guard' });
        if (psTaken && psTaken.toughLostAtkStep) {
          s.toughAtk[target] = (s.toughAtk[target] || 0) + 1;
          const pct = Math.round(s.toughAtk[target] * psTaken.toughLostAtkStep * 100);
          this.emit('floatText', { side: target, text: `${psTaken.n || '长城'} · 攻击 +${pct}%`, kind: 'mtm' });
        }
      }
    }

    // 4. 易伤放大（灼烧、剧毒、自伤、沉溺、疫毒不吃易伤）
    if (dmg > 0 && kind !== 'burn' && kind !== 'poison' && kind !== 'self' && !isFieldKind && (s.vuln[target] || 0) > 0) {
      dmg = Math.max(1, Math.round(dmg * (1 + 0.5 * s.vuln[target])));
      this.emit('floatText', { side: target, text: '易伤', kind: 'guard' });
    }

    // 5. 被动受击增减伤（如韩信背水一战 ×1.15、勾践俘虏形态减伤 30%、大禹「以疏代堵」25% 转洪势）
    if (dmg > 0 && !isFieldKind && psTaken && psTaken.takenDmgMul && psTaken.takenDmgMul !== 1) {
      dmg = Math.max(1, Math.round(dmg * psTaken.takenDmgMul));
    }
    if (dmg > 0 && !isFieldKind && (s.captive[target] || 0) > 0 && psTaken && psTaken.captiveDmgTakenMul && psTaken.captiveDmgTakenMul !== 1) {
      dmg = Math.max(1, Math.round(dmg * psTaken.captiveDmgTakenMul));
    }
    if (dmg > 0 && kind !== 'self' && !isFieldKind && (s.reform[target] || 0) >= 1) {
      dmg = Math.max(1, Math.round(dmg * 0.65));
    }
    if (dmg > 0 && kind !== 'self' && !isFieldKind && kind !== 'poison' && kind !== 'burn'
      && psTaken && psTaken.lycheeCourier && psTaken.lycheeCourier.defPer > 0 && (s.lychee[target] || 0) > 0) {
      const red = Math.min(0.45, psTaken.lycheeCourier.defPer * s.lychee[target]);
      dmg = Math.max(1, Math.round(dmg * (1 - red)));
    }
    if (dmg > 0 && kind !== 'self' && kind !== 'burn' && kind !== 'poison' && kind !== 'ledger' && !isFieldKind
      && psTaken && psTaken.floodStoreRate) {
      const store = Math.round(dmg * psTaken.floodStoreRate);
      if (store > 0) {
        dmg = Math.max(1, dmg - store);
        s.flood[target] = Math.min(120, (s.flood[target] || 0) + store);
        this.emit('floatText', { side: target, text: `蓄洪 +${store}`, kind: 'guard' });
      }
    }

    // 5.2 岳飞「撼山难」：单次受到的外来伤害超过阈值部分减免 75%（答错自伤与场地/持续扣血不限）
    if (dmg > 0 && src && src !== target
      && kind !== 'self' && kind !== 'burn' && kind !== 'poison' && !isFieldKind
      && psTaken && psTaken.yuefei && psTaken.yuefei.dmgCap > 0 && dmg > psTaken.yuefei.dmgCap) {
      const cap = psTaken.yuefei.dmgCap;
      const red = typeof psTaken.yuefei.excessReduce === 'number' ? psTaken.yuefei.excessReduce : 0.75;
      const beforeCap = dmg;
      dmg = Math.max(1, Math.round(cap + (dmg - cap) * (1 - red)));
      if (dmg < beforeCap) {
        this.emit('floatText', { side: target, text: `撼山难 · 减伤至 ${dmg}`, kind: 'guard' });
      }
    }

    // 5.5 花木兰「双兔傍地」：受击时消耗 1 只灵兔抵挡伤害（每次敌方行动至多消耗 1 只）
    if (dmg > 0 && !opts.noHareBlock
      && kind !== 'self' && kind !== 'burn' && kind !== 'poison' && kind !== 'ledger' && !isFieldKind
      && psTaken && psTaken.hareSummon && (s.hare[target] || 0) > 0) {
      s.hare[target]--;
      this.emit('hareBlock',{side:target});
      const blk = Math.min(dmg, psTaken.hareSummon.blockDmg || 8);
      dmg -= blk;
      result.blocked += blk;
      this.emit('sfx', { name: 'shield' });
      this.emit('floatText', { side: target, text: `灵兔挡伤 -${blk}`, kind: 'shieldblk' });
    }

    // 5.8 宋应星「天工开物」：木傀存活时替本体承受全部途径伤害；木傀散架时本体承受 3 倍伤害（所有途径）
    const psSyxTaken = this.pasOf(target, true);
    if (dmg > 0 && psSyxTaken && psSyxTaken.songyingxing) {
      if ((s.constructHp[target] || 0) > 0) {
        const dealtToPuppet = Math.min(s.constructHp[target], dmg);
        s.constructHp[target] = Math.max(0, s.constructHp[target] - dmg);
        result.blocked += dealtToPuppet;
        result.constructAbsorbed = dealtToPuppet;
        const broke = s.constructHp[target] <= 0;
        this.emit('constructHit', {
          side: target, dmg, absorbed: dealtToPuppet,
          hp: s.constructHp[target], max: s.constructMax[target] || psSyxTaken.songyingxing.maxHp || 70,
          broke, kind,
        });
        if (!opts.deferFloat) {
          this.emit('floatText', {
            side: target,
            text: broke ? `木傀散架！(-${dmg})` : `木傀承伤 -${dmg}`,
            kind: broke ? 'anni' : 'shieldblk',
          });
        }
        if (broke) {
          this.emit('sfx', { name: 'exec' });
          this.emit('toast', { text: `${s.chars[target].name} 的天工木傀散架！本体将承受 3 倍伤害！`, kind: 'err' });
        }
        dmg = 0;
      } else {
        const mul = psSyxTaken.songyingxing.brokenDmgMul || 3;
        dmg = Math.max(1, Math.round(dmg * mul));
        result.brokenAmplified = true;
      }
    }

    // 6. 护盾优先抵挡（穿甲攻击按 pierce 比例直接无视护盾）
    if (dmg > 0 && (s.shield[target] || 0) > 0) {
      if (pierce >= 1) {
        result.pierced = dmg;
        this.emit('floatText', { side: target, text: '穿甲直击', kind: 'guard' });
      } else {
        const blockable = Math.max(0, Math.round(dmg * (1 - pierce)));
        const absorb = Math.min(s.shield[target], blockable);
        s.shield[target] -= absorb;
        dmg -= absorb;
        result.blocked = absorb;
        result.pierced = Math.max(0, Math.round(dmg * pierce));
        if (absorb > 0) {
          this.emit('sfx', { name: 'shield' });
          this.emit('shieldHit', { side: target, absorbed: absorb, broken: s.shield[target] <= 0 });
          if (!opts.deferFloat) {
            this.emit('floatText', { side: target, text: pierce > 0 ? `穿甲 · 护盾 -${absorb}` : `护盾 -${absorb}`, kind: 'shieldblk' });
          }
        }
      }
    }

    // 6.5 汉谟拉比「黑石契约」：外来直接伤害仅立即扣除 50%，其余 50% 记入法典债务
    if (dmg > 0 && src && src !== target
      && kind !== 'self' && kind !== 'debt' && kind !== 'burn' && kind !== 'poison' && !isFieldKind
      && psTaken && psTaken.hammurabi) {
      const rate = psTaken.hammurabi.deferRate ?? 0.50;
      const defer = Math.floor(dmg * rate);
      if (defer > 0) {
        const capD = psTaken.hammurabi.maxDebt || BUFF_CAP.codeDebt || 80;
        const beforeD = s.codeDebt[target] || 0;
        s.codeDebt[target] = Math.min(capD, beforeD + defer);
        dmg = Math.max(1, dmg - defer);
        this.emit('hammurabiDebt', { side: target, debt: s.codeDebt[target], delta: defer, reason: 'defer' });
        this.emit('floatText', { side: target, text: `法典记债 +${defer} (共${s.codeDebt[target]})`, kind: 'guard' });
      }
    }

    // 7. 实际扣血（姬发「天命维新」/ 贞德「圣女绝境」首次致命保护）
    if (dmg > 0) {
      if (dmg >= s.hp[target] && s.hp[target] > 0 && psTaken && psTaken.firstFatalHold && !s.fatalUsed[target]) {
        s.fatalUsed[target] = true;
        s.fatalImmuneTurn[target] = true;
        s.fatalBoost[target] = psTaken.fatalAtkBonus || 0.40;
        result.real = Math.max(0, s.hp[target] - 1);
        s.hp[target] = 1;
        this.emit('hurt', { side: target });
        this.emit('sfx', { name: 'immune' });
        this.emit('floatText', { side: target, text: '天命维新 · 锁血免伤 攻+40%', kind: 'mtm' });
        this.emit('toast', { text: `${s.chars[target].name} 触发「天命维新」：保留 1 血且本回合免疫所有伤害，攻击永久 +40%！`, kind: 'ok' });
        return result;
      }
      if (dmg >= s.hp[target] && s.hp[target] > 0 && this.tryJoanFinalStand(target)) {
        result.real = Math.max(0, s.hp[target] - 1);
        return result;
      }
      if (s.joanDuel[target] > 0 && dmg >= s.hp[target]) {
        // 生死决胜题进行中不受杂伤补刀，仅由决胜题结果定生死
        s.hp[target] = 1;
        return result;
      }
      s.hp[target] = Math.max(0, s.hp[target] - dmg);
      result.real = dmg;
      if (!opts.deferFloat) {
        this.emit('hurt', { side: target });
        this.emit('floatText', {
          side: target,
          text: kind === 'self' ? `反噬 -${dmg}` : `-${dmg}`,
          kind: kind === 'plague' ? 'pois' : kind,
        });
      }
    }

    // 8. 受伤后被动（董仲舒坚韧、安禄山甲刺、长孙皇后净化）、勾践半血觉醒与上官婉儿「朱笔录卷」记账
    if (result.real > 0 && kind !== 'ledger') {
      const other = target === 1 ? 2 : 1;
      const psOther = this.pasOf(other);
      if (psOther && psOther.recordEnemyDmg) {
        s.ledger[target] = Math.min(250, (s.ledger[target] || 0) + result.real);
      }
    }
    if (result.real > 0 && s.hp[target] > 0) {
      this.triggerPassiveOnHurt(target, result.real, src);
      this.checkCaptiveBreak(target);
      if (kind !== 'gu' && !opts.noGuDrain) {
        this.triggerShexiangGuDrain(target);
      }
    }

    // 8.2 苏轼「一蓑烟雨」：每承受 2 次敌方攻击再获得 1 层「身轻」（上限 2 层）
    if (!opts.noRainCount
      && (result.real > 0 || result.blocked > 0)
      && src && src !== target
      && kind !== 'counter' && kind !== 'thorns' && kind !== 'self' && kind !== 'burn' && kind !== 'poison' && !isFieldKind && kind !== 'ledger'
      && s.hp[target] > 0 && !s.pendingKO && s.phase !== 'over') {
      const psR = this.pasOf(target);
      if (psR && psR.rainDodge && (s.dodge[target] || 0) < (BUFF_CAP.dodge || 2)) {
        s.rainHit[target] = (s.rainHit[target] || 0) + 1;
        const needH = psR.rainDodge.everyHits || 2;
        if (s.rainHit[target] >= needH) {
          s.rainHit[target] = 0;
          s.dodge[target] = Math.min(BUFF_CAP.dodge || 2, (s.dodge[target] || 0) + 1);
          this.emit('floatText', { side: target, text: '一蓑烟雨 · 身轻就绪', kind: 'guard' });
        }
      }
      if (psR && psR.yuefei) {
        const nfCap = psR.yuefei.nufaCap || BUFF_CAP.nufa || 4;
        if ((s.nufa[target] || 0) < nfCap) {
          s.nufa[target] = (s.nufa[target] || 0) + 1;
          this.emit('floatText', { side: target, text: `怒发冲冠 ×${s.nufa[target]}`, kind: 'mtm' });
        }
      }
    }

    // 8.5 墨子「非攻反制」：受到敌方攻击伤害时（含护盾抵挡）触发反击，每次出手至多触发 1 次，算作 1 次行动但不增加能量
    if (!opts.noCounter
      && (result.real > 0 || result.blocked > 0)
      && src && src !== target
      && kind !== 'counter' && kind !== 'thorns' && kind !== 'self' && kind !== 'burn' && kind !== 'poison' && !isFieldKind
      && s.hp[target] > 0 && s.hp[src] > 0 && !s.pendingKO && s.phase !== 'over') {
      this.triggerCounterOnHit(target, src);
    }

    // 9. 荆棘反伤（仅实际掉血且非反伤来源触发）
    if (result.real > 0 && src && src !== target && kind !== 'thorns' && !isFieldKind && (s.thorns[target] || 0) > 0) {
      s.thorns[target]--;
      const psT = this.pasOf(target);
      const mul = (psT && psT.thornsMul) || 1;
      const back = Math.max(1, Math.round(result.real * RATES.thorns * mul));
      this.emit('sfx', { name: 'thorns' });
      this.emit('floatText', { side: target, text: `荆棘 ${back}`, kind: 'thn' });
      this.applyDamage(src, back, 'thorns', 0);
      if (psT && psT.thornsHealRate && back > 0 && s.hp[target] > 0) {
        this.healSide(target, Math.round(back * psT.thornsHealRate));
      }
    }

    // 10. 湮灭斩杀线检查（护盾不挡斩杀线）
    if (this.tryAnniExec(target)) return result;
    this._koCheck(target);
    return result;
  }

  triggerCounterOnHit(side, foe) {
    const s = this.state;
    const ps = this.pasOf(side);
    const boosted = (s.counter[side] || 0) > 0;
    if (!boosted && (!ps || !ps.counterDmg)) return false;
    if ((s.stun[side] || 0) > 0 || (s.freeze[side] || 0) > 0) return false;
    const chance = boosted ? 1.0 : (ps.counterChance || 0.50);
    if (this._rng() >= chance) return false;

    // 反击算作一次行动：正常结算自身行动状态（不增加能量）
    this.tickVuln(side);
    this.tickAnni(side);
    this.tickSilence(side);
    if (this.tickBurn(side)) return false;
    if ((s.poison[side] || 0) > 0) {
      if (this.tickPoisonSide(side)) return false;
      if (s.mode !== 'endless' && s.poison[side] > 0) {
        s.poison[side] = Math.max(0, s.poison[side] - 1);
      }
    }
    if (s.hp[side] <= 0 || s.pendingKO || s.phase === 'over') return false;

    let cDmg = (ps && ps.counterDmg) || 9;
    if (boosted) cDmg = Math.round(cDmg * (1 + RATES.moziCounterBoost));
    if ((s.atkPct[side] || 0) > 0) cDmg = Math.round(cDmg * (1 + RATES.atkPctStep * s.atkPct[side]));
    if ((s.toughAtk[side] || 0) > 0) cDmg = Math.round(cDmg * (1 + (RATES.toughAtkStep || 0.20) * s.toughAtk[side]));
    if ((s.endure[side] || 0) > 0) cDmg = Math.round(cDmg * (1 + RATES.endureStep * s.endure[side]));
    if ((s.fatalBoost[side] || 0) > 0) cDmg = Math.round(cDmg * (1 + s.fatalBoost[side]));
    if ((s.weak[side] || 0) > 0) {
      cDmg = Math.max(1, Math.round(cDmg * 0.5));
      s.weak[side]--;
      this.emit('floatText', { side, text: '虚弱', kind: 'guard' });
    }
    this.emit('counter', { side, foe, dmg: cDmg, boosted });
    this.emit('floatText', { side, text: boosted ? '墨守绝反' : '非攻反击', kind: 'guard' });
    this.applyDamage(foe, cDmg, 'counter', side);
    return true;
  }

  tryAnniExec(side) {
    const s = this.state;
    if (s.pendingKO) return false;
    if (s.fatalImmuneTurn && s.fatalImmuneTurn[side]) return false;
    const line = this.anniLine(side);
    if (line <= 0 || s.hp[side] <= 0) return false;
    if (s.hp[side] > this.sideMaxHp(side) * line) return false;

    const ps = this.pasOf(side);
    if (ps && ps.firstFatalHold && !s.fatalUsed[side]) {
      s.fatalUsed[side] = true;
      s.fatalImmuneTurn[side] = true;
      s.fatalBoost[side] = ps.fatalAtkBonus || 0.40;
      s.hp[side] = 1;
      s.anni[side] = 0;
      this.emit('sfx', { name: 'immune' });
      this.emit('floatText', { side, text: '天命维新 · 破斩免伤 攻+40%', kind: 'mtm' });
      this.emit('toast', { text: `${s.chars[side].name} 触发「天命维新」：抵御湮灭斩杀且本回合免疫所有伤害，攻击永久 +40%！`, kind: 'ok' });
      return false;
    }
    if (this.tryJoanFinalStand(side)) return false;
    if (s.joanDuel[side] > 0) return false;

    s.hp[side] = 0;
    this.emit('hurt', { side });
    this.emit('sfx', { name: 'exec' });
    this.emit('floatText', { side, text: '湮灭 · 斩', kind: 'anni' });
    this.emit('anniFlash', { side });
    this._koCheck(side);
    return true;
  }

  _koCheck(target) {
    const s = this.state;
    if (s.hp[target] > 0 || s.pendingKO) return;
    s.pendingKO = target;
    this.emit('koPending', { target });
  }

  /* ---------------- 绝招计算与结算 ---------------- */

  ultPower(side, overrideChar = null) {
    const s = this.state;
    const foe = side === 1 ? 2 : 1;
    const c = overrideChar || s.chars[side] || {};
    const e = (c.ult && c.ult.e) || {};
    const baseVal = (s.mode === 'endless' && side === 1)
      ? Math.max(1, Math.round((s.cfg.ult || 1) * ENDLESS_RULES.ultRate))
      : s.cfg.ult;
    let val = (typeof e.flat === 'number')
      ? e.flat
      : (baseVal * (ULT_SCALE[c.id] || 1));

    const ps = this.pasOf(side);
    const st = s.dmgStack[side] || 0;
    if (ps && ps.dmgStackStep && st > 0) val *= (1 + ps.dmgStackStep * st);
    else if (st > 0 && (!ps || !ps.dmgStackStep) && c.id !== 'hanxin') val *= (1 + 0.20 * st);
    if ((s.atkPct[side] || 0) > 0) val *= (1 + RATES.atkPctStep * s.atkPct[side]);
    if ((s.toughAtk[side] || 0) > 0) val *= (1 + (RATES.toughAtkStep || 0.20) * s.toughAtk[side]);
    if ((s.endure[side] || 0) > 0) val *= (1 + RATES.endureStep * s.endure[side]);
    if ((s.fatalBoost[side] || 0) > 0) val *= (1 + s.fatalBoost[side]);
    if ((s.reform[side] || 0) >= 2) val *= (s.reform[side] >= 3 ? 1.50 : 1.25);
    if ((s.usurp[side] || 0) > 0) val *= (1 + RATES.usurpStep * s.usurp[side]);
    if ((s.usurp[foe] || 0) > 0) val *= Math.max(0.5, 1 - RATES.usurpStep * s.usurp[foe]);
    if (ps && ps.lostHpRate) {
      const lostPct = Math.max(0, 1 - (s.hp[side] / Math.max(1, this.sideMaxHp(side)))) * 100;
      const bonus = Math.min(ps.lostHpCap || 0.60, lostPct * ps.lostHpRate);
      if (bonus > 0) val *= (1 + bonus);
    }
    if (ps && ps.lycheeCourier && (s.lychee[side] || 0) > 0) {
      val *= (1 + (ps.lycheeCourier.dmgPer || 0.12) * s.lychee[side]);
    }
    return Math.max(1, Math.round(val));
  }

  /**
   * 准备一次绝招释放，返回每一段的计算计划（由 UI/调度器按节拍逐段调用 resolveUltHit + resolveUltExtra）
   * @param {number} [overcharge=0] 超蓄倾泻消耗的额外蓄力点数（用于平阳昭公主万箭追加）
   */
  prepareUlt(p, foe, isFoeUlt = false, overcharge = 0, extraOpts = {}) {
    const s = this.state;
    let u = isFoeUlt
      ? ((s.foe && s.foe.ult) || MINION_ULT)
      : (s.chars[p].ult || { n: '绝招', e: { hits: [{ k: 1 }] } });
    let e = u.e || {};

    // 王莽「篡位称帝」：直接窃取敌方绝招（115% 威力，完整继承特效与机制）
    let stolenFromId = '';
    let stolenMul = 1;
    let overrideChar = null;
    if (!isFoeUlt && e.stealUlt) {
      const foeChar = s.chars[foe];
      if (foeChar && foeChar.id !== 'wangmang' && foeChar.ult && foeChar.ult.e && !foeChar.ult.e.stealUlt) {
        u = {
          ...foeChar.ult,
          n: `篡夺·${foeChar.ult.n}`,
        };
        e = { ...foeChar.ult.e };
        stolenFromId = foeChar.id;
        stolenMul = e.stealUlt ? 1 : (s.chars[p].ult.e.stealUlt.mul || 1.15);
        overrideChar = foeChar;
        this.emit('toast', { text: `${s.chars[p].name} 发动「篡位称帝」，窃取了 ${foeChar.name} 的「${foeChar.ult.n}」（115% 威力）！`, kind: 'ok' });
      }
    }

    const reversed = (s.yinyang[p] || 0) > 0;
    if (!isFoeUlt && e.preShield) this.addShield(p, e.preShield);
    if (!isFoeUlt && !reversed && e.preVuln) this.addBuff('vuln', foe, e.preVuln);

    let base;
    let moxiTransformTo = '';
    let moxiStolenAction = '';
    let sushiBoosted = false;
    let wanhuChargeUsed = 0;
    let diaochanSelfStrike = false;
    let yangFullBurst = false;
    let yuefeiUnderdog = false;
    let yuefeiNufaUsed = 0;
    let shexiangRecallDmg = 0;
    let xiaochuoPreyConsumed = 0;
    let hammurabiDebtBonus = 0;
    let newtonMassUsed = 0;
    let newtonFullMass = false;
    let ashokaUltPillars = 0;
    let ashokaUltWasEnlightened = false;
    if (isFoeUlt) {
      base = e.fromAtk ? (s.cfg.self || 12) : (s.cfg.ult || 45);
    } else if (e.octavianUlt) {
      const ou = e.octavianUlt;
      const scaleMul = (this.ultPower(p, { id: 'octavian', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      const raw = (ou.base || 24) + (stolenFromId ? (ou.stolenBonus || 12) : 0);
      base = Math.max(1, Math.round(raw * scaleMul));
    } else if (e.hammurabiUlt) {
      const hu = e.hammurabiUlt;
      const scaleMul = (this.ultPower(p, { id: 'hammurabi', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      if (stolenFromId) {
        base = Math.max(1, Math.round((hu.stolenFallback || 34) * scaleMul));
      } else {
        const curDebt = s.codeDebt[p] || 0;
        hammurabiDebtBonus = Math.min(hu.bonusCap || 24, curDebt);
        s.codeDebt[p] = 0;
        if (curDebt > 0) {
          this.emit('hammurabiDebt', { side: p, debt: 0, delta: -curDebt, reason: 'ult' });
          this.emit('floatText', { side: p, text: `法典宣判 · 债转伤 +${hammurabiDebtBonus}`, kind: 'mtm' });
        }
        base = Math.max(1, Math.round(((hu.base || 26) + hammurabiDebtBonus) * scaleMul));
      }
    } else if (e.newtonUlt) {
      const nu = e.newtonUlt;
      const scaleMul = (this.ultPower(p, { id: 'newton', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      if (stolenFromId) {
        base = Math.max(1, Math.round((nu.stolenFallback || 32) * scaleMul));
      } else {
        const maxM = (s.chars[p]?.pas?.newton?.maxMass) || BUFF_CAP.appleMass || 50;
        newtonMassUsed = s.appleMass[p] || 0;
        newtonFullMass = newtonMassUsed >= maxM;
        s.appleMass[p] = 0;
        if (newtonMassUsed > 0) {
          this.emit('newtonMass', { side: p, caster: p, before: newtonMassUsed, mass: 0, max: maxM });
          this.emit('floatText', { side: p, text: newtonFullMass ? `天体奇点 · 满质破盾 +${newtonMassUsed}！` : `万有引力 · 质量爆发 +${newtonMassUsed}`, kind: 'mtm' });
        }
        base = Math.max(1, Math.round(((nu.base || 22) + newtonMassUsed) * scaleMul));
      }
    } else if (e.cleopatraUlt) {
      const cu = e.cleopatraUlt;
      const scaleMul = (this.ultPower(p, { id: 'cleopatra', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      base = Math.max(1, Math.round((stolenFromId ? (cu.stolenFallback || 32) : (cu.base || 24)) * scaleMul));
    } else if (e.ashokaUlt) {
      const au = e.ashokaUlt;
      const scaleMul = (this.ultPower(p, { id: 'ashoka', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      if (stolenFromId) {
        ashokaUltPillars = 2;
        base = Math.max(1, Math.round((au.stolenFallback || 32) * scaleMul));
      } else {
        const psAsh = s.chars[p]?.pas?.ashoka || { maxPillars: 3 };
        const maxP = psAsh.maxPillars || 3;
        ashokaUltWasEnlightened = (s.ashokaEnlightened[p] || 0) > 0;
        ashokaUltPillars = Math.min(maxP, (s.ashokaPillars[p] || 0) + 1);
        const rawA = (au.base || 18) + ashokaUltPillars * (au.perPillar || 7);
        this.emit('floatText', { side: p, text: `四狮石柱 ×${ashokaUltPillars}`, kind: 'mtm' });
        base = Math.max(1, Math.round(rawA * scaleMul));
      }
    } else if (e.saladinUlt) {
      const su = e.saladinUlt;
      const scaleMul = (this.ultPower(p, { id: 'saladin', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      base = Math.max(1, Math.round((su.base || 24) * scaleMul));
    } else if (e.hannibalUlt) {
      const hu = e.hannibalUlt;
      const scaleMul = (this.ultPower(p, { id: 'hannibal', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      base = Math.max(1, Math.round((hu.base || 24) * scaleMul));
    } else if (e.joanUlt) {
      const ju = e.joanUlt;
      const scaleMul = (this.ultPower(p, { id: 'joan', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      base = Math.max(1, Math.round((ju.base || 28) * scaleMul));
    } else if (e.shexiangUlt) {
      const sxu = e.shexiangUlt;
      const scaleMul = (this.ultPower(p, { id: 'shexiang', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      const rawG = stolenFromId
        ? (sxu.stolenFallback || 24)
        : Math.max((s.chars[p]?.pas?.shexiang?.startGrowth || 10), s.guGrowth[foe] || 0);
      shexiangRecallDmg = Math.max(1, Math.round(rawG * scaleMul));
      base = shexiangRecallDmg;
    } else if (e.xiaochuoUlt) {
      const xcu = e.xiaochuoUlt;
      const scaleMul = (this.ultPower(p, { id: 'xiaochuo', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      const psXc = this.pasOf(p);
      const preyStep = (psXc && psXc.xiaochuo && psXc.xiaochuo.preyStep) || 0.12;
      xiaochuoPreyConsumed = s.prey[foe] || 0;
      const preyAmp = (!stolenFromId && xiaochuoPreyConsumed > 0) ? (1 + xiaochuoPreyConsumed * preyStep) : 1;
      base = Math.max(1, Math.round((xcu.base || 30) * scaleMul * preyAmp));
    } else if (e.songyingxingUlt) {
      const su = e.songyingxingUlt;
      const scaleMul = (this.ultPower(p, { id: 'songyingxing', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      base = Math.max(1, Math.round((su.base || 54) * scaleMul));
    } else if (e.yuefeiUlt) {
      const yu = e.yuefeiUlt;
      const scaleMul = (this.ultPower(p, { id: 'yuefei', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      base = Math.max(1, Math.round((yu.base || 30) * scaleMul));
    } else if (e.wanhuUlt) {
      const wu = e.wanhuUlt;
      const scaleMul = (this.ultPower(p, { id: 'wanhu', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      if (stolenFromId) {
        base = Math.max(1, Math.round((wu.stolenFallback || 34) * scaleMul));
      } else {
        wanhuChargeUsed = s.starCharge[p] || 0;
        const raw = (wu.base || 14) + wanhuChargeUsed;
        base = Math.max(1, Math.round(raw * scaleMul));
        if (wanhuChargeUsed > 0) {
          this.emit('floatText', { side: p, text: `万户飞天 · 星陨 +${wanhuChargeUsed}`, kind: 'mtm' });
        }
      }
    } else if (e.sushiUlt) {
      const su = e.sushiUlt;
      if ((s.dodge[p] || 0) > 0) {
        s.dodge[p]--;
        sushiBoosted = true;
        this.emit('floatText', { side: p, text: '定风波 · 破雨双斩！', kind: 'mtm' });
      }
      const raw = sushiBoosted ? (su.boosted || 44) : (su.base || 24);
      base = Math.max(1, Math.round(raw * (this.ultPower(p, { id: 'sushi', ult: { e: { flat: 100 } } }) / 100) * stolenMul));
    } else if (e.moxiDualUlt) {
      const md = e.moxiDualUlt;
      // 若为王莽篡夺妺喜大招：跟随妺喜当前所处红/蓝形态窃取对应绝招效果，且王莽自身不切换红蓝形态
      const isBlue = stolenFromId ? ((s.moxiBlue[foe] || 0) > 0) : ((s.moxiBlue[p] || 0) > 0);
      const raw = md.base || 24;
      base = Math.max(1, Math.round(raw * (this.ultPower(p, { id: 'moxi', ult: { e: { flat: 100 } } }) / 100) * stolenMul));
      if (!isBlue) {
        if (!stolenFromId) moxiTransformTo = 'blue';
        else moxiStolenAction = 'red';
      } else {
        if (!stolenFromId) moxiTransformTo = 'red';
        else moxiStolenAction = 'blue';
      }
    } else if (e.stealUlt && !stolenFromId) {
      // 王莽内战保底
      base = Math.max(1, Math.round((e.stealUlt.fallbackDmg || 34) * (this.ultPower(p, { id: 'wangmang', ult: { e: { flat: 100 } } }) / 100)));
    } else {
      base = e.fromAtk ? (s.cfg.dmg || 20) : Math.max(1, Math.round(this.ultPower(p, overrideChar) * stolenMul));
      if (e.addShieldDmg) base = Math.max(1, Math.round(base + (s.shield[p] || 0)));
      const selfCostMul = this.applySelfHpCost(p);
      if (selfCostMul !== 1) base = Math.max(1, Math.round(base * selfCostMul));
      if (e.floodMul && (s.flood[p] || 0) > 0) {
        const bonus = Math.round(s.flood[p] * e.floodMul);
        s.flood[p] = 0;
        base = Math.max(1, Math.round(base + bonus));
        this.emit('floatText', { side: p, text: `九州泄洪 +${bonus}`, kind: 'mtm' });
      }
    }

    let lowBonusTriggered = false;
    if (!isFoeUlt && e.lowBonus && (s.hp[p] / Math.max(1, this.sideMaxHp(p))) < (e.lowBonus.threshold || 0.55)) {
      const mul = e.lowBonus.dmgMul || 1.25;
      base = Math.max(1, Math.round(base * mul));
      lowBonusTriggered = true;
      this.emit('floatText', { side: p, text: `背水决堤 · 威势 +${Math.round((mul - 1) * 100)}%`, kind: 'guard' });
    }
    if (!isFoeUlt && e.poisonBonusStep && (s.poison[foe] || 0) > 0) {
      const pStacks = s.poison[foe];
      const pct = Math.round(e.poisonBonusStep * pStacks * 100);
      base = Math.max(1, Math.round(base * (1 + e.poisonBonusStep * pStacks)));
      this.emit('floatText', { side: p, text: `玄蛇噬毒 · 威势 +${pct}%`, kind: 'guard' });
    }

    if (!isFoeUlt && e.lostHpRate) {
      const lostPct = Math.max(0, 1 - (s.hp[p] / Math.max(1, this.sideMaxHp(p)))) * 100;
      const bonus = lostPct * e.lostHpRate;
      if (bonus > 0) {
        base = Math.max(1, Math.round(base * (1 + bonus)));
        this.emit('floatText', { side: p, text: `决死突袭 · 威势 +${Math.round(bonus * 100)}%`, kind: 'guard' });
      }
    }

    const rawHits = Array.isArray(e.hits) ? e.hits : [{ k: 1 }];
    let consumedFocus = 0;
    if (!isFoeUlt && (s.focus[p] || 0) > 0 && (e.consumeFocus || rawHits.length > 0)) {
      consumedFocus = s.focus[p] || 0;
      if (consumedFocus > 0) {
        const pct = Math.round(consumedFocus * RATES.focusStep * 100);
        base = Math.max(1, Math.round(base * (1 + RATES.focusStep * consumedFocus)));
        s.focus[p] = 0;
        this.emit('floatText', { side: p, text: `蓄力爆发 ×${consumedFocus} (+${pct}%)`, kind: 'mtm' });
      }
    }

    const psUlt = this.pasOf(p);
    if (!isFoeUlt && psUlt && psUlt.yuefei && (s.nufa[p] || 0) > 0 && rawHits.length > 0) {
      yuefeiNufaUsed = s.nufa[p];
      s.nufa[p] = 0;
      const stepY = psUlt.yuefei.nufaStep || 0.20;
      base = Math.max(1, Math.round(base * (1 + yuefeiNufaUsed * stepY)));
      this.emit('floatText', { side: p, text: `怒发冲冠 ×${yuefeiNufaUsed} (+${Math.round(yuefeiNufaUsed * stepY * 100)}%)`, kind: 'mtm' });
    }
    if (!isFoeUlt && psUlt && psUlt.enemyEnergyStep) {
      const en = this.enemyEnergyOf(foe);
      if (en > 0) {
        const pct = Math.round(psUlt.enemyEnergyStep * en * 100);
        base = Math.max(1, Math.round(base * (1 + psUlt.enemyEnergyStep * en)));
        this.emit('floatText', { side: p, text: `咏絮破势 · +${pct}%`, kind: 'mtm' });
      }
    }

    let hits = isFoeUlt
      ? rawHits.slice()
      : rawHits.filter((h) => !h.ifLow || (s.hp[p] / Math.max(1, this.sideMaxHp(p))) < h.ifLow);

    // 王羲之「兰亭墨龙」：首笔起手 + 70% 概率连笔追斩，每次连笔伤害衰减 40%（上限 8 笔）
    if (!isFoeUlt && e.inkUlt) {
      const iu = e.inkUlt;
      const maxH = iu.maxHits || 8;
      const ch = iu.chainChance || 0.70;
      const keep = 1 - (iu.decay || 0.40);
      const firstD = Math.max(1, Math.round((iu.firstDmg || 24) * (this.ultPower(p, { id: 'wangxizhi', ult: { e: { flat: 100 } } }) / 100) * stolenMul));
      let curD = firstD;
      const list = [{ k: 0, flatDmg: curD, inkStroke: 1 }];
      while (list.length < maxH && this._rng() < ch) {
        curD = Math.max(1, Math.round(curD * keep));
        list.push({ k: 0, flatDmg: curD, inkStroke: list.length + 1 });
      }
      base = firstD;
      hits = list;
      this.emit('floatText', { side: p, text: `兰亭狂草 · ${list.length} 笔连斩！`, kind: 'mtm' });
    }

    // 花木兰「策勋十二转」：召满 2 只灵兔，随后全部灵兔冲锋追击
    if (!isFoeUlt && e.hareUlt) {
      const hu = e.hareUlt;
      const fillTo = hu.fillTo || 2;
      if (!stolenFromId) {
        s.hare[p] = Math.max(s.hare[p] || 0, fillTo);
        this.emit('floatText', { side: p, text: `双兔齐聚 (${s.hare[p]}/${fillTo})`, kind: 'mtm' });
      }
      const cnt = stolenFromId ? fillTo : Math.max(1, s.hare[p] || fillTo);
      const chargeDmg = Math.max(1, Math.round((hu.chargeDmg || 9) * (this.ultPower(p, { id: 'huamulan', ult: { e: { flat: 100 } } }) / 100) * stolenMul));
      hits = [{ k: 1.0 }];
      for (let i = 0; i < cnt; i++) {
        hits.push({ k: 0, flatDmg: chargeDmg, hareCharge: i + 1 });
      }
    }

    // 赵云「七探盘蛇」：7 段共 28 伤，坠落后每层击飞额外 10 点真实伤害
    if (!isFoeUlt && e.zhaoyunUlt) {
      const zu = e.zhaoyunUlt;
      const scaleMul = (this.ultPower(p, { id: 'zhaoyun', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      const perHit = Math.max(1, Math.round((zu.perHit || 4) * scaleMul));
      hits = Array.from({ length: zu.hits || 7 }, () => ({ k: 0, flatDmg: perHit, zhaoyunHit: true }));
      base = perHit * hits.length;
    }

    // 刘备「仁义无双」：4 段共 20 伤，动态随机仁/义剑且印记增伤翻倍（+50%/层）并同步叠印
    if (!isFoeUlt && e.liubeiUlt) {
      const lu = e.liubeiUlt;
      const scaleMul = (this.ultPower(p, { id: 'liubei', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      const perHit = Math.max(1, Math.round((lu.perHit || 5) * scaleMul));
      hits = Array.from({ length: lu.hits || 4 }, () => ({ k: 0, flatDmg: perHit, liubeiHit: true }));
      base = perHit * hits.length;
    }

    // 岳飞「满江红」：若当前生命低于对手，触发「直捣黄龙」追加第 3 段大鹏天降并回血
    if (!isFoeUlt && e.yuefeiUlt && s.hp[p] < s.hp[foe]) {
      yuefeiUnderdog = true;
      const yu = e.yuefeiUlt;
      const scaleMul = (this.ultPower(p, { id: 'yuefei', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      const nufaMul = (yuefeiNufaUsed > 0 && psUlt && psUlt.yuefei)
        ? (1 + yuefeiNufaUsed * (psUlt.yuefei.nufaStep || 0.20))
        : 1;
      const diveDmg = Math.max(1, Math.round((yu.underdogDmg || 16) * scaleMul * nufaMul));
      hits = [...hits, { k: 0, flatDmg: diveDmg, yuefeiDive: true }];
      this.emit('floatText', { side: p, text: '直捣黄龙 · 大鹏天降！', kind: 'mtm' });
    }

    // 萧绰「御驾亲征」：消耗全部猎物，每层追加 1 次海东青俯冲打击
    if (!isFoeUlt && e.xiaochuoUlt && xiaochuoPreyConsumed > 0) {
      const xcu = e.xiaochuoUlt;
      const scaleMul = (this.ultPower(p, { id: 'xiaochuo', ult: { e: { flat: 100 } } }) / 100) * stolenMul;
      const psXc = this.pasOf(p);
      const preyStep = (psXc && psXc.xiaochuo && psXc.xiaochuo.preyStep) || 0.12;
      const preyAmp = !stolenFromId ? (1 + xiaochuoPreyConsumed * preyStep) : 1;
      const diveDmg = Math.max(1, Math.round((xcu.diveDmg || 7) * scaleMul * preyAmp));
      s.prey[foe] = 0;
      const extraDives = Array.from({ length: xiaochuoPreyConsumed }, (_, idx) => ({
        k: 0, flatDmg: diveDmg, falconDive: idx + 1,
      }));
      hits = [...hits, ...extraDives];
      this.emit('floatText', { side: p, text: `猎物清算 · 海东青 ×${xiaochuoPreyConsumed} 俯冲！`, kind: 'mtm' });
    }

    let extraArrows = 0;
    if (!isFoeUlt && e.overchargeHit && overcharge > 0) {
      extraArrows = Math.min(e.overchargeHit.maxExtra || 5, Math.floor(overcharge));
      for (let i = 0; i < extraArrows; i++) {
        hits.push({ k: e.overchargeHit.k || 0.16, overcharged: true });
      }
      this.emit('floatText', { side: p, text: `超能齐射 · 追加 +${extraArrows} 箭`, kind: 'guard' });
    }

    let weakMul = 1;
    if ((s.weak[p] || 0) > 0) {
      weakMul = 0.5;
      s.weak[p]--;
      this.emit('floatText', { side: p, text: '虚弱', kind: 'guard' });
    }

    if (!isFoeUlt && e.diaochanUlt && (s.charm[foe] || 0) > 0) {
      diaochanSelfStrike = true;
    }
    if (!isFoeUlt && e.yangUlt && !stolenFromId && (s.lychee[p] || 0) >= 3) {
      yangFullBurst = true;
      s.lychee[p] = Math.max(0, s.lychee[p] - 1);
      const mulY = e.yangUlt.fullBonusMul || 1.40;
      base = Math.max(1, Math.round(base * mulY));
      this.emit('floatText', { side: p, text: `品荔霓裳 · 威势 +${Math.round((mulY - 1) * 100)}%`, kind: 'mtm' });
    }

    return {
      p, foe, isFoeUlt, u, e, base, hits, reversed, weakMul, extraArrows, lowBonusTriggered, consumedFocus,
      stolenFromId, moxiTransformTo, moxiStolenAction, sushiBoosted,
      wanhuChargeUsed, diaochanSelfStrike, yangFullBurst, yuefeiUnderdog,
      shexiangRecallDmg, xiaochuoPreyConsumed,
      hammurabiDebtBonus, newtonMassUsed, newtonFullMass, ashokaUltPillars, ashokaUltWasEnlightened,
      multi: hits.length > 1,
    };
  }

  resolveUltHit(plan, index) {
    const s = this.state;
    const { p, foe, isFoeUlt, e, base, hits, reversed, weakMul, multi } = plan;
    if (s.hp[foe] <= 0 || s.phase === 'over') return;
    if (reversed && index > 0) return;

    const h = hits[index];
    if (!isFoeUlt && h.ifLow) this.emit('floatText', { side: p, text: '巨化·追加', kind: 'guard' });
    if (!isFoeUlt && h.lanceBurst) this.emit('floatText', { side: p, text: '穿云追刺', kind: 'guard' });
    this.emit('strike', { side: p });

    let dmg = 0;
    let didCrit = false;
    if (isFoeUlt) {
      let k = h.k || 0;
      if (e.speed) {
        const lost = clamp(1 - (s.hp[foe] / Math.max(1, this.sideMaxHp(foe))), 0, 1);
        k = e.speed.k + e.speed.bonus * lost;
      }
      dmg = reversed
        ? Math.max(1, Math.round(base * k * hits.length * weakMul))
        : Math.max(1, Math.round(base * k * weakMul));
    } else if (reversed) {
      const sumK = hits.reduce((acc, x) => acc + (x.k || 0), 0);
      const sumFlat = hits.reduce((acc, x) => acc + (x.flatDmg || 0), 0);
      dmg = Math.max(1, Math.round((base * sumK + sumFlat) * weakMul));
    } else {
      const rawHit = typeof h.flatDmg === 'number' ? h.flatDmg : (base * (h.k || 0));
      dmg = Math.max(1, Math.round(rawHit * weakMul));
      if (h.liubeiHit && e.liubeiUlt) {
        const lu = e.liubeiUlt;
        const isRen = this._rng() < 0.5;
        h._isRen = isRen;
        const oppStacks = isRen ? (s.yiMark[foe] || 0) : (s.renMark[foe] || 0);
        if (oppStacks > 0) {
          const mul = 1 + oppStacks * (lu.markBonus || 0.25) * (lu.ultMarkMul || 2.0);
          dmg = Math.max(1, Math.round(dmg * mul));
        }
        this.emit('liubeiSword', { side: p, foe, isRen, oppStacks, ult: true });
      }
      const cm = this.rollCrit(p, e.crit || 0);
      if (cm > 1) {
        dmg = Math.round(dmg * cm);
        didCrit = true;
      }
    }

    const ps = this.pasOf(p);
    if (!isFoeUlt && !reversed && ps && ps.lowTargetAllDmg && ps.lowTargetThreshold
      && (s.hp[foe] / Math.max(1, this.sideMaxHp(foe))) < ps.lowTargetThreshold) {
      dmg = Math.max(1, Math.round(dmg * (ps.lowTargetMul || 1)));
    }
    if (!isFoeUlt && !reversed && ps && ps.paraBonusAllDmg && ps.paraBonusMul && (s.para[foe] || 0) > 0) {
      dmg = Math.max(1, Math.round(dmg * ps.paraBonusMul));
    }
    if (!isFoeUlt && !reversed && ps && ps.silenceBonusAllDmg && ps.silenceBonusMul && (s.silence[foe] || 0) > 0) {
      dmg = Math.max(1, Math.round(dmg * ps.silenceBonusMul));
    }
    const targetWasWeak = (s.weak[foe] || 0) > 0;
    if (!isFoeUlt && !reversed && ps && ps.weakBonusAllDmg && ps.weakBonusMul && targetWasWeak) {
      dmg = Math.max(1, Math.round(dmg * ps.weakBonusMul));
    }
    // 牛顿「万有引力场」：重力场内敌方大招伤害降低 30%
    if (!isFoeUlt && !reversed && s.mode !== 'endless' && (s.fieldNewton[foe] || 0) > 0 && s.hp[foe] > 0) {
      const nwCfg = s.chars[foe]?.pas?.newton;
      const red = (nwCfg && typeof nwCfg.enemyUltDmgReduce === 'number') ? nwCfg.enemyUltDmgReduce : 0.30;
      if (red > 0) {
        dmg = Math.max(1, Math.round(dmg * (1 - red)));
        if (index === 0) {
          this.emit('floatText', { side: foe, text: `引力压制 -${Math.round(red * 100)}%`, kind: 'guard' });
        }
      }
    }
    const critDrain = (!isFoeUlt && didCrit && ps && ps.critDrain) ? ps.critDrain : 0;
    const pasDrain = (!isFoeUlt && ps && ps.drainRate) ? ps.drainRate : 0;
    const reformDrain = (!isFoeUlt && (s.reform[p] || 0) >= 3) ? 0.25 : 0;
    const drainRate = (e.drain || 0) + critDrain + pasDrain + reformDrain;

    const before = s.hp[foe];
    // 多段绝招仅在收尾段触发墨子反击，且仅在第 1 段消耗花木兰灵兔挡伤/苏轼受击计数；灵蛊每次绝招至多触发 1 次，奢香本人召回时不自叠
    const noCounter = index < hits.length - 1;
    const noGuDrain = !!e.shexiangUlt || !!plan._guDrained;
    const fullNewtonPierce = (!isFoeUlt && !reversed && plan.newtonFullMass && e.newtonUlt && e.newtonUlt.fullPierce !== false) ? 1 : 0;
    const hitRes = this.applyDamage(foe, dmg, multi ? 'hit' : 'ult', p, {
      pierce: Math.max(h.pierce || 0, fullNewtonPierce), noCounter, noHareBlock: index > 0, noRainCount: index > 0, noGuDrain,
    });
    if (hitRes.real > 0 && !noGuDrain) plan._guDrained = true;
    const dealt = Math.max(0, before - s.hp[foe]);
    plan.ultTotalDealt = (plan.ultTotalDealt || 0) + (hitRes.real || 0) + (hitRes.blocked || 0);
    if (drainRate > 0 && dealt > 0 && s.hp[p] > 0) {
      this.healSide(p, Math.max(1, Math.round(dealt * drainRate)));
    }
    this.emit('shake', { kind: multi ? 'soft' : 'hard' });
    if (reversed) return;

    if (!isFoeUlt && e.refund && this._rng() < e.refund.chance) {
      this.gainCharge(p, e.refund.n || 1);
    }
    if (e.hitBuff && this._rng() < e.hitBuff.chance) {
      this.addBuff(e.hitBuff.kind, foe, e.hitBuff.n || 1);
    }
    if (!isFoeUlt && h.liubeiHit && e.liubeiUlt && s.hp[foe] > 0 && !s.pendingKO) {
      const capM = e.liubeiUlt.markCap || 5;
      if (h._isRen) {
        s.renMark[foe] = Math.min(capM, (s.renMark[foe] || 0) + 1);
        this.emit('floatText', { side: foe, text: `仁印 ${s.renMark[foe]}`, kind: 'guard' });
      } else {
        s.yiMark[foe] = Math.min(capM, (s.yiMark[foe] || 0) + 1);
        this.emit('floatText', { side: foe, text: `义印 ${s.yiMark[foe]}`, kind: 'mtm' });
      }
    }
    if (!isFoeUlt && ps && ps.zhaoyun && s.hp[foe] > 0 && !s.pendingKO) {
      if (this._rng() < (ps.zhaoyun.airChance || 0.20)) {
        this.addBuff('airborne', foe, 1);
      }
    }
    if (!isFoeUlt && ps) {
      if (ps.paraOnUltHit && ps.paraOnAtkChance && this._rng() < ps.paraOnAtkChance) {
        this.addBuff('para', foe, 1);
        this.emit('floatText', { side: foe, text: '天威 · 麻痹', kind: 'guard' });
      }
      if (ps.weakHealAllDmg && ps.weakAtkHealRate && targetWasWeak && s.hp[p] > 0) {
        this.healSide(p, Math.max(1, Math.round(this.sideMaxHp(p) * ps.weakAtkHealRate)));
      }
      if (ps.weakOnUltHit && ps.weakOnAtkChance && this._rng() < ps.weakOnAtkChance) {
        this.addBuff('weak', foe, 1);
        this.emit('floatText', { side: foe, text: '词锋 · 虚弱 +1', kind: 'guard' });
      }
      if (Array.isArray(ps.randomDebuffOnHit) && ps.randomDebuffOnHit.length) {
        this.applyRandomDebuff(p, foe, ps, ps.randomDebuffOnHit);
      }
      if (ps.ultHitVulnHealRate && (s.vuln[foe] || 0) > 0) {
        this.healSide(p, Math.round(this.sideMaxHp(p) * ps.ultHitVulnHealRate));
      }
      if (ps.chargeOnUltHitChance && this._rng() < ps.chargeOnUltHitChance) {
        this.gainCharge(p, 1);
        this.emit('floatText', { side: p, text: '娘子军 · 能量 +1', kind: 'guard' });
      }
    }
  }

  resolveUltExtra(plan) {
    const s = this.state;
    if (s.phase === 'over') return;
    const { p, foe, isFoeUlt, e, reversed } = plan;

    if (e.shield) {
      const shGain = plan.stolenFromId ? Math.round(e.shield * 1.15) : e.shield;
      this.addShield(p, shGain);
    }
    if (!isFoeUlt && e.sunquanReset && s.hp[p] > 0) {
      const psSq = this.pasOf(p, true);
      if (psSq && psSq.sunquan) {
        s.sqBonus[p] = psSq.sunquan.startBonus || 120;
        this.emit('floatText', { side: p, text: `锐气重置 +${s.sqBonus[p]}%`, kind: 'mtm' });
      }
    }
    if (!isFoeUlt && plan.consumedFocus > 0 && e.focusShieldPerStack) {
      const shGain = plan.consumedFocus * e.focusShieldPerStack;
      this.addShield(p, shGain);
    }
    if (e.cleanseAll) {
      const debuffKeys = ['silence', 'burn', 'poison', 'vuln', 'weak', 'para', 'anni', 'yinyang', 'plague', 'charm', 'airborne', 'renMark', 'yiMark'];
      let cleared = 0;
      for (const dk of debuffKeys) {
        if ((s[dk][p] || 0) > 0) {
          cleared += s[dk][p];
          s[dk][p] = 0;
        }
      }
      if (cleared > 0) this.emit('floatText', { side: p, text: '暖灯净厄', kind: 'guard' });
    }
    if (e.immune) s.immune[p] = (s.immune[p] || 0) + e.immune;
    if (e.atkUp) s.atkUp[p] = (s.atkUp[p] || 0) + e.atkUp;
    if (e.heal) this.healSide(p, Math.round(this.sideMaxHp(p) * e.heal));
    if (!isFoeUlt && plan.lowBonusTriggered && e.lowBonus && e.lowBonus.heal) {
      this.healSide(p, Math.round(this.sideMaxHp(p) * e.lowBonus.heal));
    }
    if (e.selfHeal) this.healSide(p, Math.round(this.sideMaxHp(foe) * e.selfHeal));
    if (e.momentum) this.addBuff('momentum', p, e.momentum);
    if (e.thorns) this.addBuff('thorns', p, e.thorns);
    if (e.tough) this.addBuff('tough', p, e.tough);
    if (e.lance) this.addBuff('lance', p, e.lance);
    if (e.counterStance) {
      s.counter[p] = Math.min(BUFF_CAP.counter || 9, (s.counter[p] || 0) + e.counterStance);
      this.emit('floatText', { side: p, text: `墨守架势 +${e.counterStance}（共 ${s.counter[p]} 回合）`, kind: 'guard' });
    }

    if (!reversed) {
      if (!isFoeUlt && e.guaranteedCharge > 0) {
        this.gainCharge(p, e.guaranteedCharge);
        this.emit('floatText', { side: p, text: `保底回能 +${e.guaranteedCharge}`, kind: 'guard' });
      }
      if (e.steal) this.stealCharge(p, foe, e.steal);
      if (e.stealBuff || e.copyBuff) {
        const isCopy = !e.stealBuff && !!e.copyBuff;
        const count = e.stealBuff || e.copyBuff;
        const stealableKeys = [
          'tough', 'momentum', 'thorns', 'immune', 'atkUp',
          'atkPct', 'dmgStack', 'lance', 'focus', 'counter', 'endure', 'shield',
        ];
        for (let i = 0; i < count; i++) {
          const avail = stealableKeys.filter((k) => (s[k][foe] || 0) > 0);
          if (!avail.length) break;
          const pick = avail[this._randInt(avail.length)];
          if (pick === 'shield') {
            const take = Math.min(10, Math.round(s.shield[foe]));
            if (!isCopy) {
              s.shield[foe] = Math.max(0, s.shield[foe] - take);
              this.emit('floatText', { side: foe, text: `护盾被夺 -${take}`, kind: 'guard' });
            }
            this.addShield(p, take);
            this.emit('toast', {
              text: `${s.chars[p].name} ${isCopy ? '复制' : '夺取'}了 ${s.chars[foe].name} ${take} 层护盾！`,
              kind: 'ok',
            });
          } else {
            const lbl = BUFF_LABEL[pick] || pick;
            if (!isCopy) {
              s[pick][foe] = Math.max(0, s[pick][foe] - 1);
              this.emit('floatText', { side: foe, text: `${lbl} 被夺 -1`, kind: 'guard' });
              if (pick === 'tough') {
                const psFoeT = this.pasOf(foe);
                if (psFoeT && psFoeT.toughLostAtkStep) {
                  s.toughAtk[foe] = (s.toughAtk[foe] || 0) + 1;
                  const pct = Math.round(s.toughAtk[foe] * psFoeT.toughLostAtkStep * 100);
                  this.emit('floatText', { side: foe, text: `${psFoeT.n || '长城'} · 攻击 +${pct}%`, kind: 'mtm' });
                }
              }
            }
            if (BUFF_CAP[pick]) {
              this.addBuff(pick, p, 1);
            } else {
              s[pick][p] = (s[pick][p] || 0) + 1;
              this.emit('floatText', { side: p, text: `${lbl} +1`, kind: 'guard' });
            }
            this.emit('toast', {
              text: `${s.chars[p].name} ${isCopy ? '复制' : '夺取'}了 ${s.chars[foe].name} 1 层「${lbl}」！`,
              kind: 'ok',
            });
          }
        }
      }
      if (e.yinyang) this.addBuff('yinyang', foe, e.yinyang);
      if (e.para) this.addBuff('para', foe, e.para);
      if (e.weak) this.addBuff('weak', foe, e.weak);
      if (e.vuln) this.addBuff('vuln', foe, e.vuln);
      if (e.anni) this.addAnni(foe, e.anni);
      if (e.burn) this.addBuff('burn', foe, e.burn);
      if (e.detonateBurn && (s.burn[foe] || 0) > 0 && s.hp[foe] > 0 && !s.pendingKO) {
        const bStacks = s.burn[foe];
        const bDmg = Math.max(1, Math.round(this.sideMaxHp(foe) * RATES.burn * bStacks));
        s.burn[foe] = 0;
        this.emit('floatText', { side: foe, text: `赤壁引爆 · 灼烧 ×${bStacks}`, kind: 'ult' });
        this.emit('sfx', { name: 'dot' });
        this.applyDamage(foe, bDmg, 'burn', p);
      }
      if (e.poison) this.addBuff('poison', foe, e.poison);
      if (e.silence) this.addBuff('silence', foe, e.silence);
      if (e.chargeCut && s.mode === 'endless') {
        const cut = this.cutCharge(foe, e.chargeCut);
        if (cut > 0) this.emit('toast', { text: `绝招能量被抽走 ${cut} 点`, kind: 'err' });
      }
    }

    if (e.randBless) {
      const atkPctLabel = Math.round(RATES.atkPctStep * 100);
      const pool = [
        { n: '蓄力+1', fn: () => this.addBuff('focus', p, 1) },
        { n: `攻强+${atkPctLabel}%`, fn: () => { s.atkPct[p] = (s.atkPct[p] || 0) + 1; this.emit('floatText', { side: p, text: `攻强 +${atkPctLabel}%`, kind: 'guard' }); } },
        { n: '气势+1', fn: () => this.addBuff('momentum', p, 1) },
        { n: '能量+2', fn: () => { this.gainCharge(p, 2); this.emit('floatText', { side: p, text: '能量 +2', kind: 'guard' }); } },
      ];
      const got = [];
      for (let i = 0; i < e.randBless; i++) {
        const pick = pool[this._randInt(pool.length)];
        pick.fn();
        got.push(pick.n);
      }
      this.emit('toast', { text: `贞观祥光：${got.join(' · ')}`, kind: 'ok' });
    }

    if (e.selfPara) this.addBuff('para', p, e.selfPara);
    if (e.selfStun) this.addBuff('stun', p, e.selfStun);
    if (e.recoil) {
      const r = Math.max(1, Math.round(this.sideMaxHp(p) * e.recoil));
      this.applyDamage(p, r, 'self', 0);
    }

    // 新增 6 位英雄绝招专属结算
    const psUltExtra = this.pasOf(p);
    if (!isFoeUlt && !reversed) {
      if (e.advanceReform && (s.reform[p] || 0) < 3) {
        s.reform[p] = (s.reform[p] || 0) + 1;
        const stageNames = ['', '一阶 · 能耗-1 减伤35%', '二阶 · 伤+25% 暴+25%', '三阶 · 伤暴翻倍 吸血25%'];
        this.emit('floatText', { side: p, text: `汉化新政 ${stageNames[s.reform[p]]}`, kind: 'mtm' });
        this.emit('toast', { text: `${s.chars[p].name} 推进至汉化新政 ${stageNames[s.reform[p]]}！`, kind: 'ok' });
      }
      if (e.yiji && s.hp[foe] > 0 && !s.pendingKO) {
        s.yiji[foe] = e.yiji.turns || 2;
        s.yijiDmg[foe] = e.yiji.dmg || 30;
        this.emit('floatText', { side: foe, text: `遗计 · ${s.yiji[foe]}回合`, kind: 'guard' });
      }
      if ((e.echoMul || (psUltExtra && psUltExtra.echoRate)) && (plan.ultTotalDealt || 0) > 0 && s.hp[foe] > 0 && !s.pendingKO) {
        const mul = e.echoMul || psUltExtra.echoRate;
        const echoVal = Math.max(1, Math.round(plan.ultTotalDealt * mul));
        s.echoDmg[p] = (s.echoDmg[p] || 0) + echoVal;
        s.echoRound[p] = s.round;
        this.emit('floatText', { side: p, text: `水月重影 · ${echoVal}`, kind: 'guard' });
      }
      if (e.ledgerRate && (s.ledger[foe] || 0) > 0 && s.hp[foe] > 0 && !s.pendingKO) {
        const extra = Math.max(1, Math.round(s.ledger[foe] * e.ledgerRate));
        s.ledger[foe] = 0;
        this.emit('floatText', { side: foe, text: `诏书清算 · 真伤 ${extra}`, kind: 'ult' });
        this.applyDamage(foe, extra, 'ledger', p, { pierce: 1, noCounter: true });
      }
      let enteredFrenzyByUlt = false;
      if (e.gooseUlt && s.hp[p] > 0) {
        if ((s.frenzy[p] || 0) > 0) {
          const hits = e.gooseUlt.bonusVolleyHits || 4;
          const vDmg = e.gooseUlt.volleyDmg || 5;
          if (s.hp[foe] > 0 && !s.pendingKO) {
            this.emit('floatText', { side: p, text: `飞雁齐射 ×${hits}`, kind: 'mtm' });
            this.fireGooseVolley(p, foe, hits, vDmg);
          }
        } else {
          s.feather[p] = 0;
          s.frenzy[p] = e.gooseUlt.frenzyTurns || 2;
          enteredFrenzyByUlt = true;
          this.emit('sfx', { name: 'charge' });
          this.emit('floatText', { side: p, text: `昭君出塞 · 狂奏 ${s.frenzy[p]}次`, kind: 'mtm' });
        }
      }
      if (!isFoeUlt) this.advanceFeathers(enteredFrenzyByUlt ? p : 0);

      // 妺喜大招红蓝形态切换（红切蓝施加 2 层裂帛；蓝切红引爆全部裂帛；王莽篡夺时继承效果但不切自身形态）
      if ((plan.moxiTransformTo === 'blue' || plan.moxiStolenAction === 'red') && s.hp[p] > 0) {
        const addSilk = (e.moxiDualUlt && e.moxiDualUlt.redAddSilk) || 2;
        if (s.hp[foe] > 0 && !s.pendingKO) this.addBuff('silk', foe, addSilk);
        if (plan.moxiTransformTo === 'blue') {
          s.moxiBlue[p] = 1;
          this.emit('formChange', { side: p, form: 'blue' });
          this.emit('floatText', { side: p, text: `幽帛蜕变 · 裂帛+${addSilk}`, kind: 'freeze' });
        } else if (s.hp[foe] > 0 && !s.pendingKO) {
          this.emit('floatText', { side: foe, text: `篡夺裂帛 +${addSilk}`, kind: 'anni' });
        }
      } else if ((plan.moxiTransformTo === 'red' || plan.moxiStolenAction === 'blue') && s.hp[p] > 0) {
        const stacks = s.silk[foe] || 0;
        if (stacks > 0 && s.hp[foe] > 0 && !s.pendingKO) {
          s.silk[foe] = 0;
          const basePer = (e.moxiDualUlt && e.moxiDualUlt.blueDetonatePerSilk) || 8;
          const per = plan.stolenFromId ? Math.max(1, Math.round(basePer * 1.15)) : basePer;
          const boom = stacks * per;
          this.emit('floatText', { side: foe, text: `裂帛引爆 ×${stacks} (-${boom})`, kind: 'anni' });
          this.applyDamage(foe, boom, 'ult', p, { noCounter: true, noHareBlock: true });
        }
        if (plan.moxiTransformTo === 'red') {
          s.moxiBlue[p] = 0;
          this.emit('formChange', { side: p, form: 'normal' });
          this.emit('floatText', { side: p, text: '绯帛重燃', kind: 'anni' });
        }
      }
    }

    // 敌方施放绝招时，清除自身全部「沉溺」
    if (!isFoeUlt && (s.drown[p] || 0) > 0) {
      const clr = s.drown[p];
      s.drown[p] = 0;
      this.emit('drownClear', { side: p, cleared: clr });
      this.emit('floatText', { side: p, text: `破阵 · 沉溺解除 (-${clr})`, kind: 'guard' });
    }

    // 苏轼大招（未消耗身轻时）获得身轻（默认 2 层）
    if (!isFoeUlt && e.sushiUlt && !plan.sushiBoosted && s.hp[p] > 0) {
      const gain = e.sushiUlt.dodgeGain || 2;
      s.dodge[p] = Math.min(BUFF_CAP.dodge || 2, (s.dodge[p] || 0) + gain);
      s.rainHit[p] = 0;
      this.emit('floatText', { side: p, text: `定风波 · 身轻 +${gain}`, kind: 'guard' });
    }

    // 西施大招使「浣纱渊」接下来 3 次赋予敌方的「沉溺」层数翻 3 倍
    if (!isFoeUlt && !reversed && e.xishiFieldUlt && s.hp[p] > 0) {
      const wasActive = (s.fieldXishi[p] || 0) > 0;
      s.fieldXishi[p] = 1;
      s.fieldSurge[p] = Math.min(6, (s.fieldSurge[p] || 0) + (e.xishiFieldUlt.surgeTurns || 3));
      this.emit('fieldUpdate', { side: p, field: 'xishi', active: true, surge: s.fieldSurge[p], opened: !wasActive });
      this.emit('floatText', { side: p, text: `浣纱涨潮 · 沉溺3倍 ×${s.fieldSurge[p]}`, kind: 'freeze' });
    }

    // 华佗大招「青囊散疫」：不造成直接伤害，立即施加 5 层疫毒（每满 3 层循环引爆）
    if (!isFoeUlt && !reversed && e.huatuoUlt && s.hp[p] > 0 && s.hp[foe] > 0 && !s.pendingKO) {
      const addN = e.huatuoUlt.addPlague || 5;
      const detDmg = e.huatuoUlt.detonateDmg || RATES.plagueDetonateDmg || 18;
      const mul = plan.stolenFromId ? 1.15 : 1;
      this.applyHuatuoPlague(p, foe, addN, { mul, source: 'ult', detonateDmg: detDmg });
    }

    // 貂蝉大招「闭月莲华」：施加 2 层「离间」；若施放前敌方已有「离间」，强制令其反目自伤 12 点
    if (!isFoeUlt && !reversed && e.diaochanUlt && s.hp[foe] > 0 && !s.pendingKO) {
      const addC = e.diaochanUlt.addCharm || 2;
      this.addBuff('charm', foe, addC);
      if (plan.diaochanSelfStrike) {
        const selfD = plan.stolenFromId
          ? Math.round((e.diaochanUlt.selfStrikeDmg || 12) * 1.15)
          : (e.diaochanUlt.selfStrikeDmg || 12);
        this.emit('diaochanBetray', { side: foe, caster: p, dmg: selfD });
        this.emit('sfx', { name: 'self' });
        this.emit('floatText', { side: foe, text: `反目自伤 -${selfD}`, kind: 'anni' });
        this.applyDamage(foe, selfD, 'self', p, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
      }
    }

    // 杨玉环大招「霓裳羽衣」：满 3 枚鲜荔品尝回血，否则立刻送达 1 枚鲜荔
    if (!isFoeUlt && e.yangUlt && s.hp[p] > 0) {
      if (plan.yangFullBurst) {
        const rate = e.yangUlt.fullHealRate || 0.16;
        this.healSide(p, Math.max(1, Math.round(this.sideMaxHp(p) * rate)));
      } else if (!plan.stolenFromId && (s.lychee[p] || 0) < (BUFF_CAP.lychee || 3)) {
        s.lychee[p] = (s.lychee[p] || 0) + 1;
        s.courier[p] = 0;
        this.emit('lycheeDeliver', { side: p, count: s.lychee[p] });
        this.emit('floatText', { side: p, text: `霓裳赐荔 · 鲜荔 ×${s.lychee[p]}`, kind: 'mtm' });
      }
    }

    // 赵云大招「七探盘蛇」：收尾使目标坠落，结算每层击飞 10 点真实伤害
    if (!isFoeUlt && !reversed && e.zhaoyunUlt && (s.airborne[foe] || 0) > 0 && s.hp[foe] > 0 && !s.pendingKO) {
      const stacks = s.airborne[foe];
      s.airborne[foe] = 0;
      const perStack = plan.stolenFromId
        ? Math.round((e.zhaoyunUlt.fallDmgPerStack || 10) * 1.15)
        : (e.zhaoyunUlt.fallDmgPerStack || 10);
      const fallDmg = stacks * perStack;
      this.emit('zhaoyunSlam', { side: p, foe, stacks, dmg: fallDmg });
      this.emit('sfx', { name: 'exec' });
      this.applyTrueDamage(foe, fallDmg, p, `坠落真伤 ×${stacks}`);
    }

    // 刘备大招「仁义无双」：收尾清除敌方全部仁/义印记
    if (!isFoeUlt && !reversed && e.liubeiUlt && ((s.renMark[foe] || 0) > 0 || (s.yiMark[foe] || 0) > 0)) {
      s.renMark[foe] = 0;
      s.yiMark[foe] = 0;
      this.emit('floatText', { side: foe, text: '仁义归一 · 印记清零', kind: 'guard' });
    }

    // 阴丽华大招「蝶影齐鸣」：召唤 3 只幽蝶（逐只判定触及/溢出上限齐射；王莽篡夺则直接模拟 3 蝶齐射）
    if (!isFoeUlt && !reversed && e.yinlihuaUlt && s.hp[p] > 0) {
      const addN = e.yinlihuaUlt.add || 3;
      if (plan.stolenFromId) {
        const fakeEach = Math.max(1, Math.round((e.yinlihuaUlt.dmgPerButterfly || 6) * 1.15));
        if (s.hp[foe] > 0 && !s.pendingKO) {
          const shots = [];
          for (let b = 0; b < addN; b++) {
            if (s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
            const r = this.applyDamage(foe, fakeEach, 'ult', p, {
              noCounter: b < addN - 1, noHareBlock: b > 0, noRainCount: b > 0, noDodge: true, deferFloat: true,
            });
            shots.push({ slot: b, dmg: fakeEach, real: r.real || 0, blocked: r.blocked || 0 });
            if (r.reversed) break;
          }
          this.emit('butterflyBeam', { side: p, foe, count: addN, dmg: fakeEach * addN, shots, volleyIndex: 0, reason: 'stolen' });
          this.emit('floatText', { side: p, text: `篡夺蝶光 ×${addN}`, kind: 'mtm' });
        }
      } else {
        this.summonButterflies(p, foe, addN, 'ult');
      }
    }

    // 宋应星大招「巧夺天工」：天工木傀暴走连击后当场过载散架（王莽篡夺时不损毁自身）
    if (!isFoeUlt && !plan.stolenFromId && e.songyingxingUlt) {
      s.constructHp[p] = 0;
      this.emit('constructBreak', { side: p, reason: 'ult' });
      this.emit('floatText', { side: p, text: '木傀过载 · 散架！', kind: 'anni' });
      this.emit('toast', { text: `${s.chars[p].name} 的天工木傀暴走散架！本体将承受 3 倍伤害！`, kind: 'err' });
    }

    // 岳飞大招「满江红」逆风触发「直捣黄龙」：额外回复生命
    if (!isFoeUlt && e.yuefeiUlt && plan.yuefeiUnderdog && s.hp[p] > 0) {
      const healAmt = plan.stolenFromId
        ? Math.round((e.yuefeiUlt.underdogHeal || 12) * 1.15)
        : (e.yuefeiUlt.underdogHeal || 12);
      this.healSide(p, healAmt);
    }

    // 奢香夫人大招「引蛊归巢」：回复等同于成长值的生命，并重置灵蛊成长值重新寄生敌方
    if (!isFoeUlt && !reversed && e.shexiangUlt && s.hp[p] > 0) {
      const healAmt = Math.max(1, Math.round((plan.shexiangRecallDmg || 10) * (plan.weakMul || 1)));
      this.healSide(p, healAmt);
      if (!plan.stolenFromId) {
        const initG = (s.chars[p]?.pas?.shexiang?.startGrowth) || 10;
        s.guGrowth[foe] = initG;
        this.emit('guRecall', { owner: p, target: foe, dmg: plan.shexiangRecallDmg, heal: healAmt, resetGrowth: initG });
        this.emit('floatText', { side: foe, text: `灵蛊重种 (成长${initG})`, kind: 'pois' });
      }
    }

    // 屋大维大招「奥古斯都」：鹰旗前进 2 格（溢出保留）
    if (!isFoeUlt && !reversed && !plan.stolenFromId && e.octavianUlt && s.hp[p] > 0) {
      this.advanceOctavianFlag(p, e.octavianUlt.push || 2, 'ult');
    }

    // 克娄巴特拉七世大招「尼罗之吻」：强行将圣蛇甩至敌方并推进 2 格倒计时
    if (!isFoeUlt && !reversed && !plan.stolenFromId && e.cleopatraUlt && s.hp[p] > 0 && s.hp[foe] > 0 && !s.pendingKO) {
      const curHost = s.snakeHost[p] || foe;
      if (curHost !== foe) {
        s.snakeHost[p] = foe;
        this.emit('snakeTransfer', { owner: p, from: curHost, to: foe, timer: s.snakeTimer[p] || 3, ult: true });
      }
      this.advanceCleopatraSnake(p, e.cleopatraUlt.advance || 2, 'ult');
    }

    // 阿育王大招「四狮石柱」：立刻立起 1 座石柱（满 3 座触发皈依正法）；若早已皈依则顺手获得圣王护盾与回血
    if (!isFoeUlt && !reversed && !plan.stolenFromId && e.ashokaUlt && s.hp[p] > 0) {
      const psAsh = this.pasOf(p, true)?.ashoka || { dharmaShield: 8, dharmaHeal: 6 };
      if (plan.ashokaUltWasEnlightened) {
        const sh = psAsh.dharmaShield || 8;
        const hl = psAsh.dharmaHeal || 6;
        this.addShield(p, sh);
        this.healSide(p, hl);
        this.emit('floatText', { side: p, text: `正法庇佑 · 盾+${sh} 血+${hl}`, kind: 'heal' });
      } else {
        this.erectAshokaPillar(p, 1, 'ult');
      }
    }

    // 萨拉丁大招「新月圣战」：直接削减敌方 2 格架势（溢出带入下一轮）
    if (!isFoeUlt && !reversed && !plan.stolenFromId && e.saladinUlt && s.hp[p] > 0 && s.hp[foe] > 0 && !s.pendingKO) {
      this.damageSaladinPoise(p, foe, e.saladinUlt.poiseBreak || 2, 'ult');
    }

    // 汉尼拔大招「战象越山」：召回 1 头战象入备，并命令全部奔踏战象立刻额外践踏 1 次
    if (!isFoeUlt && !reversed && e.hannibalUlt && s.hp[p] > 0) {
      if (plan.stolenFromId) {
        if (s.hp[foe] > 0 && !s.pendingKO) {
          const stDmg = Math.max(1, Math.round((e.hannibalUlt.stolenStomp || 10) * 1.15));
          this.emit('floatText', { side: foe, text: `篡夺象踏 -${stDmg}`, kind: 'ult' });
          this.applyDamage(foe, stDmg, 'hit', p, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
        }
      } else {
        const psHan = this.pasOf(p, true);
        const maxE = (psHan && psHan.hannibal && psHan.hannibal.maxElephants) || 2;
        const beforeE = s.elephants[p] || 0;
        s.elephants[p] = Math.min(maxE, beforeE + (e.hannibalUlt.recall || 1));
        this.emit('elephantUpdate', { side: p, reserve: s.elephants[p], stampede: (s.stampede[p] || []).length, reason: 'recall' });
        if (s.elephants[p] > beforeE) {
          this.emit('floatText', { side: p, text: `战象归阵 (${s.elephants[p]}/${maxE})`, kind: 'guard' });
        }
        if (s.hp[foe] > 0 && !s.pendingKO && Array.isArray(s.stampede[p]) && s.stampede[p].length > 0) {
          this.triggerHannibalStampede(p, foe, false);
        }
      }
    }

    // 贞德大招「百合圣旗」：使下一次普攻伤害强化
    if (!isFoeUlt && e.joanUlt && s.hp[p] > 0) {
      s.joanDouble[p] = 1;
      const pctJ = Math.round(((e.joanUlt.nextAtkMul || 1.6) - 1) * 100);
      this.emit('floatText', { side: p, text: `百合圣旗 · 下次普攻+${pctJ}%`, kind: 'mtm' });
    }

    // 牛顿「万有引力场」：敌方释放绝招后，为在场牛顿苹果质量 +25（牛顿自己放万有引力刚清空质量不自充）
    if (!isFoeUlt && s.mode !== 'endless') {
      this.feedNewtonAppleMass(p, p);
    }

    // 貂蝉「连环计」离间反噬：持有「离间」者施放绝招后承受反噬并 -1 层
    if (!isFoeUlt && !reversed && (plan.ultTotalDealt || 0) > 0 && (s.charm[p] || 0) > 0 && s.hp[p] > 0 && !s.pendingKO) {
      const cStacks = s.charm[p];
      s.charm[p] = Math.max(0, cStacks - 1);
      const back = Math.max(1, Math.round(plan.ultTotalDealt * 0.20 * cStacks));
      this.emit('charmReflect', { side: p, dmg: back, stacks: cStacks });
      this.emit('sfx', { name: 'self' });
      this.emit('floatText', { side: p, text: `离间反噬 -${back}`, kind: 'anni' });
      this.applyDamage(p, back, 'self', 0, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
    }

    // 双人自动大招替代普攻时补触发答对计数类被动（班昭/蒙恬）
    const ps = psUltExtra;
    if (!isFoeUlt && s.mode !== 'endless' && !reversed && ps && ps.silenceEveryRight
      && (s.right[p] || 0) > 0 && (s.right[p] % ps.silenceEveryRight === 0)) {
      this.addBuff('silence', foe, ps.silenceAmount || 2);
      this.emit('floatText', { side: foe, text: `${ps.n || '静默'} · 静默 +${ps.silenceAmount || 2}`, kind: 'guard' });
    }
    if (!isFoeUlt && s.mode !== 'endless' && ps && ps.toughEveryRight
      && (s.right[p] || 0) > 0 && (s.right[p] % ps.toughEveryRight === 0) && s.hp[p] > 0) {
      this.addBuff('tough', p, ps.toughAmount || 1);
      this.emit('floatText', { side: p, text: `${ps.n || '坚韧'} · 坚韧 +${ps.toughAmount || 1}`, kind: 'guard' });
    }

    this.tickSilence(p);
    if (!isFoeUlt && s.mode !== 'endless') {
      this.stepWorldHeroOnRight(p, {
        skipOctavianSelf: !!e.octavianUlt && !plan.stolenFromId,
        skipCleopatraOwner: (e.cleopatraUlt && !plan.stolenFromId) ? p : 0,
      });
      this.tickCounterStanceAll(e.counterStance ? p : 0);
      this.tickYijiAll(e.yiji ? foe : 0);
      this.advanceLycheeCouriers();
      this.triggerFields(p, true);
    }
  }

  /* ---------------- 核心回合入口 ---------------- */

  tryFirstMissGrace(side) {
    const s = this.state;
    const ps = this.pasOf(side);
    if (!ps || !ps.firstMissGrace || !(s.firstMissGrace[side] > 0)) return false;
    s.firstMissGrace[side]--;
    const rem = s.firstMissGrace[side];
    this.emit('floatText', { side, text: `天命所归 · 免伤（余 ${rem}）`, kind: 'guard' });
    this.emit('sfx', { name: 'immune' });
    this.emit('toast', { text: `${s.chars[side].name} 触发「天命所归」：失误免伤（剩余 ${rem} 次）！`, kind: 'ok' });
    return true;
  }

  /**
   * 玩家答对：返回动作描述 { kind: 'dotKO' | 'stunned' | 'ult' | 'attack', ... }
   */
  handleCorrect(p, timeRatio = 0.5) {
    const s = this.state;
    const foe = p === 1 ? 2 : 1;
    s.fatalImmuneTurn[1] = false;
    s.fatalImmuneTurn[2] = false;
    s.phase = 'resolve';

    // 贞德「圣女绝境」生死决胜题优先结算（不吃开题杂伤或控制，纯粹看谁先答对）
    if (s.mode !== 'endless' && (s.joanDuel[1] > 0 || s.joanDuel[2] > 0)) {
      if (s.joanDuel[p] > 0) {
        s.right[p]++;
        s.joanDuel[p] = 0;
        const psJ = this.pasOf(p, true);
        const revHp = (psJ && psJ.joan && psJ.joan.reviveHp) || 40;
        const revDmg = (psJ && psJ.joan && psJ.joan.reviveDmg) || 20;
        // 圣火涅槃净化负面（防止疫毒/灼烧/剧毒导致重生无效）
        ['plague', 'burn', 'poison', 'anni', 'stun', 'freeze', 'weak', 'vuln', 'para'].forEach((k) => {
          if (s[k]) s[k][p] = 0;
        });
        const maxH = this.sideMaxHp(p);
        s.hp[p] = Math.min(maxH, Math.max(1, s.hp[p]) + revHp);
        this.emit('joanFinalStand', { side: p, active: false, won: true });
        this.emit('joanRevive', { side: p, foe, heal: revHp, dmg: revDmg });
        this.emit('sfx', { name: 'heal' });
        this.emit('floatText', { side: p, text: `圣火涅槃 · ♥ +${revHp}`, kind: 'heal' });
        this.emit('toast', { text: `${s.chars[p].name} 生死决胜答对！圣火重生回复 ${revHp} 血并震击 ${revDmg} 伤！`, kind: 'ok' });
        if (s.hp[foe] > 0 && !s.pendingKO) {
          this.applyDamage(foe, revDmg, 'ult', p, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
        }
        this.stepWorldHeroOnRight(p);
        return { kind: 'joanRevive', p, foe, heal: revHp, dmg: revDmg };
      }
      if (s.joanDuel[foe] > 0) {
        s.right[p]++;
        this.extinguishJoanDuel(foe, 'outspeed');
        return { kind: 'dotKO', joanLost: true };
      }
    }

    if (this.triggerRoundStartEffects()) return { kind: 'dotKO' };
    s.right[p]++;

    this.tickVuln(p);
    this.tickAnni(p);
    if (this.tickBurn(p)) return { kind: 'dotKO' };
    // 双人模式仅结算当前行动方自身剧毒（与答错一致，避免吕雉连答时单方面无限白嫖全员跳毒）
    const poisonDead = s.mode === 'endless' ? this.tickPoisonAll() : this.tickPoisonSide(p);
    if (poisonDead) return { kind: 'dotKO' };
    if (s.mode !== 'endless' && (s.poison[p] || 0) > 0) {
      s.poison[p] = Math.max(0, s.poison[p] - 1);
      this.emit('floatText', { side: p, text: '解毒 -1', kind: 'guard' });
    }

    if ((s.freeze[p] || 0) > 0) {
      s.freeze[p]--;
      this.tickSilence(p);
      this.emit('floatText', { side: p, text: '冰封 · 无法行动', kind: 'freeze' });
      this.emit('sfx', { name: 'freeze' });
      this.emit('toast', { text: `${s.chars[p].name} 处于冻结，本次无法攻击与充能`, kind: 'err' });
      if (s.mode !== 'endless') {
        this.tickCounterStanceAll(0);
        this.tickYijiAll(0);
      }
      return { kind: 'frozen' };
    }
    if ((s.stun[p] || 0) > 0) {
      s.stun[p]--;
      this.tickSilence(p);
      this.emit('floatText', { side: p, text: '眩晕 · 无法行动', kind: 'guard' });
      this.emit('toast', { text: `${s.chars[p].name} 处于眩晕，本次无法攻击与充能`, kind: 'err' });
      if (s.mode !== 'endless') {
        this.tickCounterStanceAll(0);
        this.tickYijiAll(0);
      }
      return { kind: 'stunned' };
    }

    // 韩信背水兵势叠层 + 独孤伽罗每行动叠加蓄力层数 + 长孙皇后每行动净化 1 层随机负面 + 勾践俘虏形态答对叠 2 层隐忍
    const ps = this.pasOf(p);
    const elapsedSec = Math.max(0.2, (1 - clamp(timeRatio, 0, 1)) * (s.cfg.time || 20));
    // 萧绰「海东青」：敌方解冻后超过 6 秒才答对，海东青立刻俯冲打击并叠 1 层猎物
    if (s.mode !== 'endless') {
      const psFoeXc = this.pasOf(foe);
      if (psFoeXc && psFoeXc.xiaochuo && elapsedSec > (psFoeXc.xiaochuo.slowSec || 6)
        && s.hp[p] > 0 && s.hp[foe] > 0 && !s.pendingKO) {
        this.triggerXiaochuoFalcon(foe, p, 'slow');
        if (s.hp[p] <= 0 || s.pendingKO) return { kind: 'dotKO' };
      }
    }
    if (ps && ps.cleanseOnAction) {
      const cleared = this.cleanseRandomDebuff(p, ps.cleanseOnAction, ps.n || '母仪');
      if (cleared === 0 && ps.healIfNoDebuffRate && s.hp[p] > 0 && !s.pendingKO) {
        this.healSide(p, Math.max(1, Math.round(this.sideMaxHp(p) * ps.healIfNoDebuffRate)));
      }
    }
    if (ps && ps.focusOnAction) {
      this.addBuff('focus', p, ps.focusOnAction);
    }
    if (ps && ps.usurpOnAction && s.hp[p] > 0 && !s.pendingKO) {
      const capU = ps.usurpOnAction.max || BUFF_CAP.usurp || 8;
      if ((s.usurp[p] || 0) < capU) {
        s.usurp[p] = (s.usurp[p] || 0) + 1;
        this.emit('floatText', { side: p, text: `假托天命 · 窃攻 ${s.usurp[p] * Math.round(RATES.usurpStep * 100)}%`, kind: 'mtm' });
      }
    }
    const isCaptive = (s.captive[p] || 0) > 0 && (s.silence[p] || 0) <= 0;
    if (ps && ps.dmgStackStep) {
      s.dmgStreak[p] = (s.dmgStreak[p] || 0) + 1;
      const cap = ps.dmgStackMax || 4;
      const nextSt = ps.dmgStackOnFirst
        ? Math.min(cap, (s.dmgStack[p] || 0) + 1)
        : (s.dmgStreak[p] >= 2 ? Math.min(cap, s.dmgStreak[p] - 1) : (s.dmgStack[p] || 0));
      if (nextSt > (s.dmgStack[p] || 0)) {
        s.dmgStack[p] = nextSt;
        this.emit('floatText', { side: p, text: `兵势 +${Math.round(nextSt * ps.dmgStackStep * 100)}%`, kind: 'guard' });
      }
    }

    const para = (s.para[p] || 0) > 0;
    if (para) {
      s.para[p]--;
      this.emit('floatText', { side: p, text: '麻痹', kind: 'guard' });
    } else {
      s.combo[p]++;
      s.best[p] = Math.max(s.best[p], s.combo[p]);
      if (s.mode === 'vs') {
        s.ultAcc[p] = Math.min(this.ultCap(p), (s.ultAcc[p] || 0) + 1);
      }
    }

    // 无尽模式：加分、手动蓄力、普攻
    if (s.mode === 'endless') {
      const pts = endlessPoints(s.combo[1], timeRatio);
      s.score += pts;
      s.answered++;
      const cap1 = this.ultCap(1);
      const need1 = this.ultNeed(1);
      if (!para && (s.ultGauge || 0) < cap1) {
        s.ultGauge = Math.min(cap1, (s.ultGauge || 0) + 1);
        if (s.ultGauge === need1) {
          this.emit('toast', { text: '绝招已充能完毕，点右下角「绝招」释放', kind: 'ok' });
          this.emit('sfx', { name: 'charge' });
        }
      }
      this.emit('floatText', { side: 1, text: `+${pts}`, kind: 'score' });
      if (isCaptive) {
        if (ps && ps.endureOnRight) this.addBuff('endure', 1, ps.endureOnRight);
        this.tickSilence(1);
        this.emit('floatText', { side: 1, text: '俘虏隐忍 · 无法攻击', kind: 'guard' });
        return { kind: 'captive', p: 1, foe: 2, pts };
      }
      return { kind: 'attack', p: 1, foe: 2, pts };
    }

    // 勾践俘虏形态：无法攻击；满能放大转为获得 3 层隐忍，常规答对获得 2 层隐忍
    if (isCaptive) {
      const yyLockC = (s.yinyang[p] || 0) > 0;
      const needC = this.ultNeed();
      const capC = this.ultCap(p);
      if (!para && !yyLockC && s.ultAcc[p] >= needC) {
        const chained = s.combo[p] >= needC;
        const over = Math.max(0, s.ultAcc[p] - needC);
        const keep = chained ? Math.min(ULT_REFUND, needC - 1) : 0;
        s.ultAcc[p] = Math.min(capC, over > 0 ? over : keep);
        s.combo[p] = 0;
        const ultEndure = (ps && ps.captiveUltEndure) || 3;
        this.addBuff('endure', p, ultEndure);
        this.emit('sfx', { name: 'charge' });
        this.emit('floatText', { side: p, text: `卧薪蓄势 · 隐忍 +${ultEndure}`, kind: 'mtm' });
        this.emit('toast', { text: `${s.chars[p].name} 俘虏形态释放绝招，转为获得 ${ultEndure} 层隐忍！`, kind: 'ok' });
        this.tickSilence(p);
        this.stepWorldHeroOnRight(p);
        this.tickCounterStanceAll(0);
        this.tickYijiAll(0);
        this.advanceLycheeCouriers();
        this.triggerFields(p, true);
        return { kind: 'captive', p, foe, captiveUlt: true };
      }
      if (ps && ps.endureOnRight) this.addBuff('endure', p, ps.endureOnRight);
      this.tickSilence(p);
      this.stepWorldHeroOnRight(p);
      this.tickCounterStanceAll(0);
      this.tickYijiAll(0);
      this.advanceLycheeCouriers();
      this.triggerFields(p, false);
      this.emit('floatText', { side: p, text: '俘虏隐忍 · 无法攻击', kind: 'guard' });
      return { kind: 'captive', p, foe };
    }

    // 万户「四十七箭」：答对不发动普攻，改为升空蓄能 +16 并额外获得 1 点能量（满能时直接带本次蓄能冲霄开大）
    if (ps && ps.rocketLaunch) {
      const rl = ps.rocketLaunch;
      const gain = rl.chargeGain || 16;
      s.starCharge[p] = Math.min(BUFF_CAP.starCharge || 64, (s.starCharge[p] || 0) + gain);
      const yyLockW = (s.yinyang[p] || 0) > 0;
      const needW = this.ultNeed(p);
      const capW = this.ultCap(p);
      if (!para && !yyLockW && s.ultAcc[p] >= needW) {
        const chainedW = s.combo[p] >= needW;
        const overW = Math.max(0, s.ultAcc[p] - needW);
        const keepW = chainedW ? Math.min(ULT_REFUND, needW - 1) : 0;
        s.ultAcc[p] = Math.min(capW, overW > 0 ? overW : keepW);
        s.combo[p] = 0;
        return { kind: 'ult', p, foe, plan: this.prepareUlt(p, foe, false, 0) };
      }
      if (!para && rl.extraEnergy) {
        this.gainCharge(p, rl.extraEnergy);
      }
      if (rl.launchShield > 0) {
        this.addShield(p, rl.launchShield);
      }
      this.emit('wanhuLaunch', { side: p, charge: s.starCharge[p], gain });
      this.emit('floatText', { side: p, text: `四十七箭 · 蓄能 +${gain} (共${s.starCharge[p]})`, kind: 'mtm' });
      this.tickSilence(p);
      this.stepWorldHeroOnRight(p);
      this.tickCounterStanceAll(0);
      this.tickYijiAll(0);
      this.advanceLycheeCouriers();
      this.triggerFields(p, false);
      return { kind: 'rocketCharge', p, foe, charge: s.starCharge[p] };
    }

    // 阴丽华「幽蝶引光」：不普攻，改为召唤 1 只幽蝶（满能时照常自动开大召唤 3 只）
    if (ps && ps.yinlihua) {
      const yyLockY = (s.yinyang[p] || 0) > 0;
      const needY = this.ultNeed(p);
      const capY = this.ultCap(p);
      if (!para && !yyLockY && s.ultAcc[p] >= needY) {
        const chainedY = s.combo[p] >= needY;
        const overY = Math.max(0, s.ultAcc[p] - needY);
        const keepY = chainedY ? Math.min(ULT_REFUND, needY - 1) : 0;
        s.ultAcc[p] = Math.min(capY, overY > 0 ? overY : keepY);
        s.combo[p] = 0;
        return { kind: 'ult', p, foe, plan: this.prepareUlt(p, foe, false, 0) };
      }
      this.summonButterflies(p, foe, 1, 'summon');
      this.tickSilence(p);
      this.stepWorldHeroOnRight(p);
      this.tickCounterStanceAll(0);
      this.tickYijiAll(0);
      this.advanceLycheeCouriers();
      this.triggerFields(p, false);
      return { kind: 'butterflySummon', p, foe, count: s.butterfly[p] };
    }

    // 宋应星「天工开物」：不普攻，改为修复天工木傀（散架后可重修），行动结束后若木傀存活则由木傀攻击敌人
    if (ps && ps.songyingxing) {
      const yyLockS = (s.yinyang[p] || 0) > 0;
      const needS = this.ultNeed(p);
      const capS = this.ultCap(p);
      if (!para && !yyLockS && s.ultAcc[p] >= needS) {
        const chainedS = s.combo[p] >= needS;
        const overS = Math.max(0, s.ultAcc[p] - needS);
        const keepS = chainedS ? Math.min(ULT_REFUND, needS - 1) : 0;
        s.ultAcc[p] = Math.min(capS, overS > 0 ? overS : keepS);
        s.combo[p] = 0;
        return { kind: 'ult', p, foe, plan: this.prepareUlt(p, foe, false, 0) };
      }
      const syx = ps.songyingxing;
      const maxC = s.constructMax[p] || syx.maxHp || 70;
      s.constructMax[p] = maxC;
      const wasBroken = (s.constructHp[p] || 0) <= 0;
      const repairAmt = syx.repairHp || 22;
      const beforeHp = s.constructHp[p] || 0;
      s.constructHp[p] = Math.min(maxC, beforeHp + repairAmt);
      const gained = s.constructHp[p] - beforeHp;
      this.emit('constructRepair', { side: p, amount: gained, hp: s.constructHp[p], max: maxC, rebuilt: wasBroken });
      this.emit('floatText', {
        side: p,
        text: wasBroken ? `重修木傀 +${gained}` : (gained > 0 ? `修复木傀 +${gained}` : '木傀完好'),
        kind: 'heal',
      });
      if ((!wasBroken || syx.attackOnRebuild !== false) && s.constructHp[p] > 0 && s.hp[foe] > 0 && !s.pendingKO) {
        this.triggerSongConstructAttack(p, foe, 'repair');
      }
      this.tickSilence(p);
      this.stepWorldHeroOnRight(p);
      this.tickCounterStanceAll(0);
      this.tickYijiAll(0);
      this.advanceLycheeCouriers();
      this.triggerFields(p, false);
      return { kind: 'constructRepair', p, foe, hp: s.constructHp[p], max: maxC, rebuilt: wasBroken };
    }

    // 双人模式：检查自动大招
    const yyLock = (s.yinyang[p] || 0) > 0;
    const need = this.ultNeed(p);
    const cap = this.ultCap(p);
    if (!para && !yyLock && s.ultAcc[p] >= need) {
      const chained = s.combo[p] >= need;
      const over = Math.max(0, s.ultAcc[p] - need);
      const uEff = (s.chars[p] && s.chars[p].ult && s.chars[p].ult.e) || {};
      let extraSpend = 0;
      if (uEff.overchargeHit && over > 0) {
        extraSpend = Math.min(uEff.overchargeHit.maxExtra || 5, over);
      }
      const remOver = Math.max(0, over - extraSpend);
      const keep = chained ? Math.min(ULT_REFUND, need - 1) : 0;
      s.ultAcc[p] = Math.min(cap, remOver > 0 ? remOver : keep);
      s.combo[p] = 0;
      if (extraSpend > 0) {
        this.emit('toast', { text: `${s.chars[p].name} 超能倾泻：额外消耗 ${extraSpend} 点能量追加 ${extraSpend} 支箭！`, kind: 'ok' });
      } else if (remOver > 0) {
        this.emit('toast', { text: `能量溢出 ${remOver} 点已保留`, kind: 'ok' });
      } else if (chained) {
        this.emit('toast', { text: `连对 ${need} 题 · 能量回补 ${s.ultAcc[p]} 点`, kind: 'ok' });
      }
      return { kind: 'ult', p, foe, plan: this.prepareUlt(p, foe, false, extraSpend) };
    }

    if (yyLock && s.ultAcc[p] >= need) {
      this.emit('toast', { text: '阴阳反转 · 能量已满，但绝招被封', kind: 'err' });
    }
    const fastWindow = (s.cfg.readTime > 0)
      ? (RATES.fastAnswerAfterFreezeSec || 2)
      : (RATES.fastAnswerSec || 5);
    const fastAnswer = elapsedSec <= fastWindow;
    return { kind: 'attack', p, foe, fastAnswer };
  }

  /** 执行普攻命中落地（由 UI 在出招动画 260ms 后调用，或测试直接调用） */
  resolveNormalAttack(p, foe, opt = {}) {
    const s = this.state;
    const ctx = { fastAnswer: !!opt.fastAnswer };
    const psPre = this.pasOf(p);
    let dmg = this.computeAttackDamage(p, foe, ctx);
    let inkChainCfg = psPre && psPre.inkChain ? psPre.inkChain : null;
    if (inkChainCfg) {
      const ratio = (inkChainCfg.firstDmg || 10) / Math.max(1, s.cfg.dmg || 20);
      dmg = Math.max(1, Math.round(dmg * ratio));
    }

    // 赵云「龙胆」：普攻 3 段共 18 伤（3×6），每段 20% 概率叠 1 层击飞（上限 5）
    if (psPre && psPre.zhaoyun) {
      const zy = psPre.zhaoyun;
      const atkScale = dmg / Math.max(1, s.cfg.dmg || 20);
      const perHit = Math.max(1, Math.round((zy.atkPerHit || 6) * atkScale));
      const nHits = zy.atkHits || 3;
      let totalImpact = 0;
      let totalDealt = 0;
      let firstRes = { real: 0, blocked: 0, reversed: false, immuned: false };
      const hitList = [];
      let guDrainedZy = false;
      for (let i = 0; i < nHits; i++) {
        if (s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
        const hpB = s.hp[foe];
        const r = this.applyDamage(foe, perHit, 'hit', p, {
          isNormalAtk: i === 0,
          noCounter: i < nHits - 1,
          noHareBlock: i > 0,
          noRainCount: i > 0,
          noGuDrain: guDrainedZy,
          deferFloat: true,
        });
        if (r.real > 0) guDrainedZy = true;
        if (i === 0) firstRes = r;
        if (r.reversed) break;
        totalDealt += Math.max(0, hpB - s.hp[foe]);
        totalImpact += (r.real || 0) + (r.blocked || 0);
        let airAdded = false;
        if (s.hp[foe] > 0 && !s.pendingKO && this._rng() < (zy.airChance || 0.20)) {
          airAdded = this.addBuff('airborne', foe, 1) > 0;
        }
        hitList.push({ index: i, real: r.real || 0, blocked: r.blocked || 0, airAdded });
      }
      if (hitList.length > 0) {
        this.emit('zhaoyunAtkHits', { side: p, foe, hits: hitList });
      }
      if (!firstRes.reversed && totalImpact > 0 && (s.charm[p] || 0) > 0 && s.hp[p] > 0 && !s.pendingKO) {
        const cStacks = s.charm[p];
        s.charm[p] = Math.max(0, cStacks - 1);
        const back = Math.max(1, Math.round(totalImpact * 0.20 * cStacks));
        this.emit('charmReflect', { side: p, dmg: back, stacks: cStacks });
        this.emit('sfx', { name: 'self' });
        this.emit('floatText', { side: p, text: `离间反噬 -${back}`, kind: 'anni' });
        this.applyDamage(p, back, 'self', 0, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
      }
      this.advanceFeathers(0);
      this.tickSilence(p);
      if (s.mode !== 'endless') {
        this.stepWorldHeroOnRight(p);
        this.tickCounterStanceAll(0);
        this.tickYijiAll(0);
        this.advanceLycheeCouriers();
        this.triggerFields(p, false);
      }
      return { dmg: perHit * nHits, dealt: totalDealt, ...firstRes };
    }

    // 刘备「雌雄双股」：普攻 2 段共 16 伤（2×8），每段随机仁/义剑并叠印，击中相反印记每层 +25%
    if (psPre && psPre.liubei) {
      const lb = psPre.liubei;
      const atkScale = dmg / Math.max(1, s.cfg.dmg || 20);
      const nHits = lb.atkHits || 2;
      const capM = lb.markCap || 5;
      let totalImpact = 0;
      let totalDealt = 0;
      let totalDmg = 0;
      let firstRes = { real: 0, blocked: 0, reversed: false, immuned: false };
      let guDrainedLb = false;
      for (let i = 0; i < nHits; i++) {
        if (s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
        const isRen = this._rng() < 0.5;
        const oppStacks = isRen ? (s.yiMark[foe] || 0) : (s.renMark[foe] || 0);
        const hitDmg = Math.max(1, Math.round((lb.atkPerHit || 8) * atkScale * (1 + oppStacks * (lb.markBonus || 0.25))));
        totalDmg += hitDmg;
        const hpB = s.hp[foe];
        const r = this.applyDamage(foe, hitDmg, 'hit', p, {
          isNormalAtk: i === 0,
          noCounter: i < nHits - 1,
          noHareBlock: i > 0,
          noRainCount: i > 0,
          noGuDrain: guDrainedLb,
          deferFloat: true,
        });
        if (r.real > 0) guDrainedLb = true;
        if (i === 0) firstRes = r;
        if (r.reversed) break;
        totalDealt += Math.max(0, hpB - s.hp[foe]);
        totalImpact += (r.real || 0) + (r.blocked || 0);
        let markNow = 0;
        if (s.hp[foe] > 0 && !s.pendingKO) {
          if (isRen) {
            s.renMark[foe] = Math.min(capM, (s.renMark[foe] || 0) + 1);
            markNow = s.renMark[foe];
          } else {
            s.yiMark[foe] = Math.min(capM, (s.yiMark[foe] || 0) + 1);
            markNow = s.yiMark[foe];
          }
        }
        this.emit('liubeiSword', {
          side: p, foe, isRen, oppStacks, ult: false, hitIndex: i,
          real: r.real || 0, blocked: r.blocked || 0, markNow,
        });
      }
      if (!firstRes.reversed && totalImpact > 0 && (s.charm[p] || 0) > 0 && s.hp[p] > 0 && !s.pendingKO) {
        const cStacks = s.charm[p];
        s.charm[p] = Math.max(0, cStacks - 1);
        const back = Math.max(1, Math.round(totalImpact * 0.20 * cStacks));
        this.emit('charmReflect', { side: p, dmg: back, stacks: cStacks });
        this.emit('sfx', { name: 'self' });
        this.emit('floatText', { side: p, text: `离间反噬 -${back}`, kind: 'anni' });
        this.applyDamage(p, back, 'self', 0, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
      }
      this.advanceFeathers(0);
      this.tickSilence(p);
      if (s.mode !== 'endless') {
        this.stepWorldHeroOnRight(p);
        this.tickCounterStanceAll(0);
        this.tickYijiAll(0);
        this.advanceLycheeCouriers();
        this.triggerFields(p, false);
      }
      return { dmg: totalDmg, dealt: totalDealt, ...firstRes };
    }

    ctx.baseDmg = dmg;
    const hpBefore = s.hp[foe];
    const res = this.applyDamage(foe, dmg, 'hit', p, { isNormalAtk: true });
    const dealt = Math.max(0, hpBefore - s.hp[foe]);
    if (!res.reversed) {
      const psAtk = this.pasOf(p);
      let totalImpact = (res.real || 0) + (res.blocked || 0);
      // 王羲之「行云流水」：攻击后 70% 概率连笔，每次连笔伤害衰减 40%（上限 7 笔）
      if (inkChainCfg && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
        const maxExtra = Math.max(0, (inkChainCfg.maxHits || 7) - 1);
        const ch = inkChainCfg.chainChance || 0.70;
        const keep = 1 - (inkChainCfg.decay || 0.40);
        let curStroke = dmg;
        let strokes = 1;
        for (let k = 0; k < maxExtra; k++) {
          if (this._rng() >= ch) break;
          if (s.hp[foe] <= 0 || s.pendingKO || s.phase === 'over') break;
          strokes++;
          curStroke = Math.max(1, Math.round(curStroke * keep));
          const cRes = this.applyDamage(foe, curStroke, 'hit', p, { noCounter: true, noHareBlock: true, noGuDrain: true });
          totalImpact += (cRes.real || 0) + (cRes.blocked || 0);
        }
        this.emit('inkChain', { side: p, foe, strokes });
        if (strokes >= 2) {
          this.emit('floatText', { side: p, text: `行云流水 · ${strokes} 笔连书！`, kind: 'mtm' });
        }
      }
      // 大禹「以疏代堵」：答对普攻清空洪势并追加释放比例伤害
      if (psAtk && psAtk.floodStoreRate && (s.flood[p] || 0) > 0 && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
        const stored = s.flood[p];
        s.flood[p] = 0;
        const rel = Math.max(1, Math.round(stored * (psAtk.floodAtkReleaseRate || 1)));
        this.emit('floatText', { side: p, text: `疏导泄洪 +${rel}`, kind: 'mtm' });
        const fRes = this.applyDamage(foe, rel, 'hit', p, { noCounter: true, noHareBlock: true });
        totalImpact += (fRes.real || 0) + (fRes.blocked || 0);
      }
      // 宓妃「水月镜像」：记录本次攻击的 35%，下回合初重演
      if (!opt.noEcho && psAtk && psAtk.echoRate && totalImpact > 0 && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
        const echoVal = Math.max(1, Math.round(totalImpact * psAtk.echoRate));
        s.echoDmg[p] = (s.echoDmg[p] || 0) + echoVal;
        s.echoRound[p] = s.round;
        this.emit('floatText', { side: p, text: `水月映影 · ${echoVal}`, kind: 'guard' });
      }
      // 元宏三阶 25% 吸血
      if ((s.reform[p] || 0) >= 3 && dealt > 0 && s.hp[p] > 0) {
        this.healSide(p, Math.max(1, Math.round(dealt * 0.25)));
      }
      this.triggerPassiveOnAtk(p, foe, dealt, ctx);
      // 王昭君「落雁猎音」：狂奏状态下普攻额外连射 3 只飞雁
      if (psAtk && psAtk.gooseHunter && (s.frenzy[p] || 0) > 0 && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
        s.frenzy[p]--;
        ctx.consumedFrenzy = true;
        const gh = psAtk.gooseHunter;
        this.emit('floatText', { side: p, text: `狂奏飞雁 ×${gh.volleyHits || 3}`, kind: 'mtm' });
        this.fireGooseVolley(p, foe, gh.volleyHits || 3, gh.volleyDmg || 5);
      }
      // 汉谟拉比「黑石契约」：答对普攻勾销 10 点法典债务
      if (psAtk && psAtk.hammurabi && (s.codeDebt[p] || 0) > 0 && s.hp[p] > 0) {
        const cancelAmt = Math.min(psAtk.hammurabi.cancelOnRight || 10, s.codeDebt[p]);
        s.codeDebt[p] -= cancelAmt;
        this.emit('hammurabiDebt', { side: p, debt: s.codeDebt[p], delta: -cancelAmt, reason: 'cancel' });
        this.emit('floatText', { side: p, text: `法典勾销 -${cancelAmt} (余${s.codeDebt[p]})`, kind: 'guard' });
      }
      // 阿育王「立柱皈依」：未立满则竖起 1 座石柱（满 3 座自动触发皈依正法）；已皈依则每次答对获盾回血
      if (psAtk && psAtk.ashoka && s.hp[p] > 0) {
        if ((s.ashokaEnlightened[p] || 0) > 0) {
          const sh = psAtk.ashoka.dharmaShield || 8;
          const hl = psAtk.ashoka.dharmaHeal || 6;
          this.addShield(p, sh);
          this.healSide(p, hl);
          this.emit('floatText', { side: p, text: `正法护佑 · 盾+${sh} 血+${hl}`, kind: 'heal' });
        } else {
          this.erectAshokaPillar(p, 1, 'atk');
        }
      }
      // 萨拉丁「弯刀破阵」：普攻削减敌方 1 格架势
      if (psAtk && psAtk.saladin && s.hp[foe] > 0 && !s.pendingKO && s.phase !== 'over') {
        this.damageSaladinPoise(p, foe, 1, 'atk');
      }
      // 汉尼拔「阿尔卑斯象群」：持有储备战象时，普攻派出 1 头战象持续奔踏 2 题
      if (psAtk && psAtk.hannibal && (s.elephants[p] || 0) > 0 && s.hp[p] > 0) {
        s.elephants[p]--;
        const turns = psAtk.hannibal.stampedeTurns || 2;
        s.stampede[p].push(turns);
        s.stampedeCount[p] = s.stampede[p].length;
        this.emit('elephantDeploy', {
          side: p, foe, reserve: s.elephants[p], stampede: s.stampede[p].length, turns,
        });
        this.emit('floatText', { side: p, text: `派出战象！(奔踏×${s.stampede[p].length})`, kind: 'mtm' });
      }
      // 貂蝉「连环计」离间反噬：持有「离间」者普攻后承受反噬并 -1 层
      if (totalImpact > 0 && (s.charm[p] || 0) > 0 && s.hp[p] > 0 && !s.pendingKO && s.phase !== 'over') {
        const cStacks = s.charm[p];
        s.charm[p] = Math.max(0, cStacks - 1);
        const back = Math.max(1, Math.round(totalImpact * 0.20 * cStacks));
        this.emit('charmReflect', { side: p, dmg: back, stacks: cStacks });
        this.emit('sfx', { name: 'self' });
        this.emit('floatText', { side: p, text: `离间反噬 -${back}`, kind: 'anni' });
        this.applyDamage(p, back, 'self', 0, { noCounter: true, noHareBlock: true, noRainCount: true, noDodge: true });
      }
    }
    this.advanceFeathers(ctx.consumedFrenzy ? p : 0);
    this.decaySunquanBonus(p);
    this.tickSilence(p);
    if (s.mode !== 'endless') {
      this.stepWorldHeroOnRight(p);
      this.tickCounterStanceAll(0);
      this.tickYijiAll(0);
      this.advanceLycheeCouriers();
      this.triggerFields(p, false);
    }
    return { dmg, dealt, ...res };
  }

  /**
   * 玩家答错（双人或无尽）
   */
  handleWrong(p) {
    const s = this.state;
    s.fatalImmuneTurn[p] = false;
    s.wrongN[p]++;
    s.locked[p] = true;
    const qi = s.order[s.round];
    if (qi !== undefined && !s.miss.includes(qi)) s.miss.push(qi);

    if (s.mode === 'endless') {
      return this.handleEndlessPunish('答错了');
    }

    // 贞德生死决胜题答错：圣火直接熄灭败北
    if (s.joanDuel[p] > 0) {
      s.phase = 'resolve';
      this.extinguishJoanDuel(p, 'wrong');
      return { kind: 'selfKO', graced: false };
    }

    this.tickVuln(p);
    this.tickAnni(p);
    if ((s.freeze[p] || 0) > 0) s.freeze[p]--;
    if ((s.stun[p] || 0) > 0) s.stun[p]--;

    const graced = this.tryFirstMissGrace(p);
    s.combo[p] = 0;
    s.dmgStreak[p] = 0;
    if ((s.dmgStack[p] || 0) > 0) {
      const psD = this.pasOf(p, true);
      const lose = psD && psD.dmgStackLoseOnMiss;
      if (lose) {
        s.dmgStack[p] = Math.max(0, s.dmgStack[p] - lose);
        this.emit('floatText', { side: p, text: `兵势 -${lose}`, kind: 'self' });
      } else {
        s.dmgStack[p] = 0;
        this.emit('floatText', { side: p, text: '背水重置', kind: 'self' });
      }
    }
    this.tickMomentum(p);

    if (this.tickBurn(p)) {
      s.phase = 'resolve';
      return { kind: 'dotKO', graced };
    }
    // 修复：双人同题两人都答错时，仅结算答错方自身剧毒，不再重复结算两次全员毒伤
    if (this.tickPoisonSide(p)) {
      s.phase = 'resolve';
      return { kind: 'dotKO', graced };
    }

    const wasCaptive = (s.captive[p] || 0) > 0;
    let dmgRes = { real: 0, blocked: 0 };
    if (!graced) {
      this.emit('sfx', { name: 'self' });
      dmgRes = this.applyDamage(p, s.cfg.self, 'self', 0);
    }
    // 万户「四十七箭」：蓄能期间答错则哑火损失一半蓄能
    if ((s.starCharge[p] || 0) > 0 && s.hp[p] > 0 && !s.pendingKO) {
      const lostC = Math.ceil(s.starCharge[p] / 2);
      s.starCharge[p] = Math.max(0, s.starCharge[p] - lostC);
      this.emit('wanhuMisfire', { side: p, lost: lostC, remain: s.starCharge[p] });
      this.emit('floatText', { side: p, text: `箭火哑火 · 蓄能 -${lostC}`, kind: 'self' });
    }
    // 大禹「以疏代堵」：答错清空洪势并等额反噬自身
    const psWrong = this.pasOf(p);
    if (psWrong && psWrong.floodStoreRate && (s.flood[p] || 0) > 0 && s.hp[p] > 0 && !s.pendingKO) {
      const stored = s.flood[p];
      s.flood[p] = 0;
      this.emit('floatText', { side: p, text: `洪势决堤 -${stored}`, kind: 'self' });
      this.applyDamage(p, stored, 'self', 0);
    }
    // 郭嘉「遗计」：期间敌方答错立刻双倍引爆
    if ((s.yiji[p] || 0) > 0 && s.hp[p] > 0 && !s.pendingKO) {
      const detDmg = (s.yijiDmg[p] || 28) * 2;
      s.yiji[p] = 0;
      s.yijiDmg[p] = 0;
      const caster = p === 1 ? 2 : 1;
      this.emit('yijiBoom', { side: p, caster, dmg: detDmg, doubled: true });
      this.emit('floatText', { side: p, text: `遗计双倍引爆 -${detDmg}`, kind: 'ult' });
      this.emit('sfx', { name: 'exec' });
      this.applyDamage(p, detDmg, 'ult', caster, { pierce: 1, noCounter: true });
    }
    // 独孤伽罗等：答错亦算作一次行动，存活时正常叠加蓄力；长孙皇后行动净化 1 层负面；勾践俘虏态答错叠 1 层隐忍
    if (psWrong && psWrong.cleanseOnAction && s.hp[p] > 0 && !s.pendingKO) {
      const cleared = this.cleanseRandomDebuff(p, psWrong.cleanseOnAction, psWrong.n || '母仪');
      if (cleared === 0 && psWrong.healIfNoDebuffRate && s.hp[p] > 0 && !s.pendingKO) {
        this.healSide(p, Math.max(1, Math.round(this.sideMaxHp(p) * psWrong.healIfNoDebuffRate)));
      }
    }
    if (psWrong && psWrong.focusOnAction && s.hp[p] > 0 && !s.pendingKO) {
      this.addBuff('focus', p, psWrong.focusOnAction);
    }
    if (psWrong && psWrong.usurpOnAction && s.hp[p] > 0 && !s.pendingKO) {
      const capU = psWrong.usurpOnAction.max || BUFF_CAP.usurp || 8;
      if ((s.usurp[p] || 0) < capU) {
        s.usurp[p] = (s.usurp[p] || 0) + 1;
        this.emit('floatText', { side: p, text: `假托天命 · 窃攻 ${s.usurp[p] * Math.round(RATES.usurpStep * 100)}%`, kind: 'mtm' });
      }
    }
    if (wasCaptive && psWrong && psWrong.endureOnWrong && s.hp[p] > 0 && !s.pendingKO) {
      this.addBuff('endure', p, psWrong.endureOnWrong);
    }
    this.decaySunquanBonus(p);
    const oppSide = p === 1 ? 2 : 1;
    // 宋应星「天工开物」：答错亦算作一次行动，若天工木傀在承受反噬后仍存活则立即攻击敌人
    if (psWrong && psWrong.songyingxing && (s.constructHp[p] || 0) > 0 && s.hp[p] > 0 && s.hp[oppSide] > 0 && !s.pendingKO) {
      this.triggerSongConstructAttack(p, oppSide, 'wrong');
    }
    const psOpp = this.pasOf(oppSide);
    if (psOpp && psOpp.yinlihua && (s.butterfly[oppSide] || 0) > 0 && s.hp[p] > 0 && s.hp[oppSide] > 0 && !s.pendingKO) {
      this.fireButterflies(oppSide, p, 1, 'punish');
    }
    if (psOpp && psOpp.xiaochuo && s.hp[p] > 0 && s.hp[oppSide] > 0 && !s.pendingKO) {
      this.triggerXiaochuoFalcon(oppSide, p, 'wrong');
    }
    this.tickSilence(p);
    this.advanceLycheeCouriers();
    this.triggerFields(p, false);

    if (s.pendingKO || s.hp[p] <= 0) {
      s.phase = 'resolve';
      return { kind: 'selfKO', graced, ...dmgRes };
    }
    if (s.locked[1] && s.locked[2]) {
      s.phase = 'resolve';
      this.tickCounterStanceAll(0);
      this.tickYijiAll(0);
      return { kind: 'bothWrong', graced, ...dmgRes };
    }
    return { kind: 'oneWrong', graced, ...dmgRes };
  }

  /**
   * 答题超时
   */
  handleTimeout() {
    const s = this.state;
    if (s.phase !== 'question') return { kind: 'ignored' };
    s.fatalImmuneTurn[1] = false;
    s.fatalImmuneTurn[2] = false;
    s.phase = 'resolve';
    const qi = s.order[s.round];
    if (qi !== undefined && !s.miss.includes(qi)) s.miss.push(qi);

    if (s.mode === 'vs') {
      // 贞德生死决胜题超时未答对：圣火熄灭直接败北
      if (s.joanDuel[1] > 0 || s.joanDuel[2] > 0) {
        if (s.joanDuel[1] > 0) this.extinguishJoanDuel(1, 'timeout');
        if (s.joanDuel[2] > 0) this.extinguishJoanDuel(2, 'timeout');
        return { kind: 'dotKO' };
      }
      if (this.triggerRoundStartEffects()) return { kind: 'dotKO' };
      if ((s.freeze[1] || 0) > 0) s.freeze[1]--;
      if ((s.freeze[2] || 0) > 0) s.freeze[2]--;
      if ((s.stun[1] || 0) > 0) s.stun[1]--;
      if ((s.stun[2] || 0) > 0) s.stun[2]--;
      this.tickCounterStanceAll(0);
      const yKo = this.tickYijiAll(0);
      if (yKo) return { kind: 'dotKO' };
      for (const side of [1, 2]) {
        const ps = this.pasOf(side);
        if (ps && ps.dmgStackStep) {
          s.dmgStreak[side] = 0;
          s.dmgStack[side] = 0;
        }
      }
      const b1 = this.tickBurn(1);
      const b2 = this.tickBurn(2);
      const pd = this.tickPoisonAll();
      return { kind: (b1 || b2 || pd) ? 'dotKO' : 'timeout' };
    }

    s.wrongN[1]++;
    return this.handleEndlessPunish('时间到');
  }

  /**
   * 无尽模式对手反击
   */
  handleEndlessPunish(because) {
    const s = this.state;
    s.fatalImmuneTurn[1] = false;
    s.fatalImmuneTurn[2] = false;
    s.phase = 'resolve';
    if ((s.stun[1] || 0) > 0) s.stun[1]--;
    this.tickVuln(2);
    this.tickAnni(2);

    if (this.tryFirstMissGrace(1)) {
      s.combo[1] = 0;
      return { kind: 'graced', because };
    }

    s.combo[1] = 0;
    s.dmgStreak[1] = 0;
    if ((s.dmgStack[1] || 0) > 0) {
      s.dmgStack[1] = 0;
      this.emit('floatText', { side: 1, text: '背水重置', kind: 'self' });
    }
    this.tickMomentum(1);

    if (this.tickBurn(2)) return { kind: 'dotKO', because };
    if (this.tickPoisonAll()) return { kind: 'dotKO', because };
    if ((s.poison[2] || 0) > 0) {
      s.poison[2] = Math.max(0, s.poison[2] - 1);
      this.emit('floatText', { side: 2, text: '毒性 -1', kind: 'guard' });
    }
    // 玩家在无尽中受惩罚后也同步缓解 1 层自身剧毒，避免毒层永不衰减
    if ((s.poison[1] || 0) > 0) {
      s.poison[1] = Math.max(0, s.poison[1] - 1);
      this.emit('floatText', { side: 1, text: '解毒 -1', kind: 'guard' });
    }

    if ((s.para[2] || 0) > 0) {
      s.para[2]--;
      this.emit('floatText', { side: 2, text: '麻痹', kind: 'guard' });
    } else {
      s.foeAtk++;
    }

    let loss = Math.max(1, s.cfg.self);
    if ((s.weak[2] || 0) > 0) {
      loss = Math.max(1, Math.round(loss * 0.5));
      s.weak[2]--;
    }
    loss = this.applyPassiveAtkMod(2, 1, loss);
    const hadYinyangBefore = (s.yinyang[2] || 0) > 0;

    const wasCaptiveP1 = (s.captive[1] || 0) > 0;
    const dmgRes = this.applyDamage(1, loss, 'hit', 2);
    if (!dmgRes.reversed) {
      this.triggerPassiveOnAtk(2, 1, dmgRes.real, {});
    }
    const psP1 = this.pasOf(1);
    if (psP1 && psP1.cleanseOnAction && s.hp[1] > 0 && !s.pendingKO) {
      const cleared = this.cleanseRandomDebuff(1, psP1.cleanseOnAction, psP1.n || '母仪');
      if (cleared === 0 && psP1.healIfNoDebuffRate && s.hp[1] > 0 && !s.pendingKO) {
        this.healSide(1, Math.max(1, Math.round(this.sideMaxHp(1) * psP1.healIfNoDebuffRate)));
      }
    }
    if (psP1 && psP1.focusOnAction && s.hp[1] > 0 && !s.pendingKO) {
      this.addBuff('focus', 1, psP1.focusOnAction);
    }
    if (psP1 && psP1.usurpOnAction && s.hp[1] > 0 && !s.pendingKO) {
      const capU = psP1.usurpOnAction.max || BUFF_CAP.usurp || 8;
      if ((s.usurp[1] || 0) < capU) {
        s.usurp[1] = (s.usurp[1] || 0) + 1;
        this.emit('floatText', { side: 1, text: `假托天命 · 窃攻 ${s.usurp[1] * Math.round(RATES.usurpStep * 100)}%`, kind: 'mtm' });
      }
    }
    if (wasCaptiveP1 && psP1 && psP1.endureOnWrong && s.hp[1] > 0 && !s.pendingKO) {
      this.addBuff('endure', 1, psP1.endureOnWrong);
    }
    if (psP1 && psP1.songyingxing && (s.constructHp[1] || 0) > 0 && s.hp[1] > 0 && s.hp[2] > 0 && !s.pendingKO) {
      this.triggerSongConstructAttack(1, 2, 'wrong');
    }
    this.tickSilence(2);
    this.tickSilence(1);
    this.emit('strike', { side: 2 });
    this.emit('sfx', { name: 'self' });

    // 修复：若对手本回合带阴阳反转（含刚被普攻消耗的 1 层），封住本回合的绝招触发
    const triggerFoeUlt = s.foeAtk >= ENDLESS_RULES.bossCharge
      && !s.pendingKO
      && !hadYinyangBefore
      && (s.yinyang[2] || 0) <= 0;

    if (triggerFoeUlt) {
      return {
        kind: 'foeUlt',
        because,
        loss,
        blocked: dmgRes.blocked,
        reversed: dmgRes.reversed,
        plan: this.prepareUlt(2, 1, true),
      };
    }
    return {
      kind: 'punished',
      because,
      loss,
      blocked: dmgRes.blocked,
      reversed: dmgRes.reversed,
    };
  }

  /** 无尽模式手动释放绝招 */
  canReleaseManualUlt(ultBusy = false, dmgLock = false) {
    const s = this.state;
    return !!(s.mode === 'endless'
      && !ultBusy
      && !dmgLock
      && !s.pendingKO
      && (s.yinyang[1] || 0) <= 0
      && (s.stun[1] || 0) <= 0
      && (s.freeze[1] || 0) <= 0
      && ((s.captive[1] || 0) <= 0 || (s.silence[1] || 0) > 0)
      && (s.ultGauge || 0) >= this.ultNeed(1)
      && (s.phase === 'question' || s.phase === 'resolve'));
  }

  triggerManualUlt() {
    const s = this.state;
    s.fatalImmuneTurn[1] = false;
    s.fatalImmuneTurn[2] = false;
    const wasQuestion = s.phase === 'question';
    const need = this.ultNeed(1);
    const uEff = (s.chars[1] && s.chars[1].ult && s.chars[1].ult.e) || {};
    const over = Math.max(0, (s.ultGauge || 0) - need);
    let extraSpend = 0;
    if (uEff.overchargeHit && over > 0) {
      extraSpend = Math.min(uEff.overchargeHit.maxExtra || 5, over);
      this.emit('toast', { text: `${s.chars[1].name} 超能倾泻：消耗全部 ${need + extraSpend} 点能量，共射出 ${5 + extraSpend} 支箭！`, kind: 'ok' });
    }
    s.phase = 'resolve';
    s.ultGauge = Math.max(0, (s.ultGauge || 0) - need - extraSpend);
    return {
      resume: wasQuestion ? 'question' : 'resolve',
      plan: this.prepareUlt(1, 2, false, extraSpend),
    };
  }

  /** 无尽过关结算 */
  computeLevelClear() {
    const s = this.state;
    const foe = s.foe;
    const isBoss = foe && foe.kind === 'boss';
    const bonus = isBoss ? 200 + s.level * 20 : 30 + s.level * 2;
    s.score += bonus;
    this.clearBattleEffects();
    const heal = isBoss ? Math.round(s.cfg.hp * ENDLESS_RULES.bossHealRate) : 0;
    if (heal > 0) this.healSide(1, heal);
    s.phase = 'over';
    return { bonus, heal, isBoss };
  }
}
