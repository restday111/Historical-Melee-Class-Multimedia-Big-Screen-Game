/**
 * 无尽挑战断点存档模块（v2）
 * 修复原版三大缺陷：
 *   1. 完整保存双方所有 Buff/Debuff/攻强/敌盾（不再退出白嫖清毒/丢长孙攻强）；
 *   2. 按稳定 qid + 题干指纹双回退映射题目（编辑删题不错位）；
 *   3. 取消“少于 10 题无法读档”的硬编码限制（支持任意题量自定义课）。
 */

import { ENDLESS_RULES, SHIELD_CAP, STORAGE_KEYS, clamp } from './constants.js';
import { ALL_BUFF_KEYS } from './battle-engine.js';
import { normalizeCharId } from '../data/id-migration.js';

export function loadEndlessSave(storage) {
  const sv = storage.getJson(STORAGE_KEYS.ENDLESS, null);
  if (!sv || typeof sv !== 'object') return null;
  if (!Array.isArray(sv.seq) || !sv.seq.length) return null;
  return sv;
}

export function clearEndlessSave(storage) {
  storage.remove(STORAGE_KEYS.ENDLESS);
}

export function createEndlessSnapshot(state, meta = {}) {
  if (!state || state.mode !== 'endless' || !state.foe) return null;
  const seq = state.order.map((qi) => {
    const it = state.items[qi];
    return it ? { qid: it.qid || '', q: it.q || '' } : null;
  });
  if (!seq.length || seq.some((x) => !x)) return null;

  const pos = new Map();
  state.order.forEach((qi, i) => {
    if (!pos.has(qi)) pos.set(qi, i);
  });
  const mapPos = (arr) => (arr || []).map((qi) => pos.get(qi)).filter((p) => typeof p === 'number');
  const round = state.phase === 'question' ? state.round : state.round + 1;

  const buffs = {};
  for (const k of ALL_BUFF_KEYS) {
    if (state[k]) buffs[k] = { 1: state[k][1] || 0, 2: state[k][2] || 0 };
  }

  return {
    v: 2,
    at: Date.now(),
    char: state.chars[1].id,
    level: state.level,
    foe: state.foe.id,
    hp: state.hp[1],
    foeHp: state.hp[2],
    enemyMax: state.enemyMax,
    score: state.score,
    answered: state.answered,
    ultGauge: state.ultGauge,
    foeAtk: state.foeAtk,
    right: state.right[1],
    wrong: state.wrongN[1],
    best: state.best[1],
    combo: state.combo[1],
    firstMissGrace: Number(state.firstMissGrace && state.firstMissGrace[1]) || 0,
    buffs,
    round: Math.min(round, seq.length - 1),
    seq,
    seen: mapPos(state.seen),
    miss: mapPos(state.miss),
    scene: meta.sceneId || '',
    title: meta.title || '',
    sub: meta.sub || '',
  };
}

export function restoreEndlessItems(sv, questionIndex) {
  if (!sv || !Array.isArray(sv.seq) || !sv.seq.length) return null;
  const items = [];
  const order = [];
  const posMap = new Map();

  sv.seq.forEach((entry, i) => {
    let it = null;
    if (typeof entry === 'string') {
      // 兼容旧版 v1 存档格式 "lessonId#idx"（尽量按 qid/文本匹配）
      it = questionIndex.byQid.get(entry) || questionIndex.byQText.get(entry) || null;
    } else if (entry && typeof entry === 'object') {
      it = (entry.qid && questionIndex.byQid.get(entry.qid))
        || (entry.q && questionIndex.byQText.get(entry.q))
        || null;
    }
    if (!it) return;
    posMap.set(i, items.length);
    items.push(it);
    order.push(items.length - 1);
  });

  // 只要保留了至少 1 题且恢复比例 >= 50%，允许读档（支持小课）
  if (!items.length || items.length < sv.seq.length * 0.5) return null;
  const round = Array.from(posMap.keys()).filter((i) => i < (sv.round || 0)).length;
  const remap = (arr) => (arr || [])
    .map((i) => (posMap.has(i) ? posMap.get(i) : -1))
    .filter((i) => i >= 0);

  return {
    items,
    order,
    round: Math.min(round, items.length - 1),
    seen: remap(sv.seen),
    miss: remap(sv.miss),
  };
}

export function applySnapshotToEngine(engine, sv, restored) {
  const s = engine.state;
  const foeId = normalizeCharId(sv.foe);
  engine.beginLevel(Math.max(1, sv.level || 1), foeId);

  s.items = restored.items;
  s.order = restored.order;
  s.round = restored.round;
  s.seen = restored.seen.slice();
  s.miss = restored.miss.slice();
  s.score = sv.score || 0;
  s.answered = sv.answered || 0;
  s.ultGauge = Math.min(engine.ultCap(1), Math.max(0, sv.ultGauge || 0));
  s.hp[2] = clamp(sv.foeHp || s.enemyMax, 1, s.enemyMax);
  s.hp[1] = clamp(sv.hp || s.cfg.hp, 1, s.cfg.hp);
  s.foeAtk = clamp(sv.foeAtk || 0, 0, ENDLESS_RULES.bossCharge - 1);
  s.right[1] = sv.right || 0;
  s.wrongN[1] = sv.wrong || 0;
  s.best[1] = sv.best || 0;
  s.combo[1] = sv.combo || 0;
  if (typeof sv.firstMissGrace === 'number') s.firstMissGrace[1] = Math.max(0, sv.firstMissGrace);
  else if (typeof sv.firstMissGrace === 'boolean') s.firstMissGrace[1] = sv.firstMissGrace ? 1 : 0;

  if (sv.buffs && typeof sv.buffs === 'object') {
    for (const k of ALL_BUFF_KEYS) {
      if (sv.buffs[k] && s[k]) {
        s[k][1] = Math.max(0, Number(sv.buffs[k][1]) || 0);
        s[k][2] = Math.max(0, Number(sv.buffs[k][2]) || 0);
      }
    }
    s.shield[1] = clamp(s.shield[1], 0, SHIELD_CAP);
    s.shield[2] = clamp(s.shield[2], 0, SHIELD_CAP);
  } else {
    // 兼容旧版 v1 存档
    s.shield[1] = clamp(sv.shield || 0, 0, SHIELD_CAP);
    if (typeof sv.dmgStack === 'number') s.dmgStack[1] = clamp(sv.dmgStack, 0, 4);
    if (typeof sv.dmgStreak === 'number') s.dmgStreak[1] = Math.max(0, sv.dmgStreak);
  }

  s.phase = 'ready';
}
