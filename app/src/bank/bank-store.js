/**
 * 增量题库存储引擎（只读分片基线 + 轻量增量 Diff）
 *
 * 彻底解决原版三大灾难：
 *   1. 浏览学段/课文误调 saveLibrary() 导致 U 盘狂写 4.5MB JSON；
 *   2. 改 1 道题全量序列化 6,015 道题，浏览器 localStorage 必爆 QuotaExceededError；
 *   3. 内置题库修订升级时误覆盖用户修改过题干/答案的整课。
 */

import { STORAGE_KEYS } from '../core/constants.js';
import { normalizeQuestion } from './parser.js';

const DEFAULT_FALLBACK_ITEMS = [
  {
    qid: 'fallback:01',
    tag: '示例',
    q: '汉武帝时期，为加强思想统一采纳了董仲舒的哪一建议？',
    opts: ['焚书坑儒', '罢黜百家，尊崇儒术', '休养生息', '科举取士'],
    a: 1,
    exp: '汉武帝接受董仲舒建议，确立儒家思想的正统地位。',
  },
];

export class BankStore {
  /**
   * @param {import('../storage/adapter.js').StorageAdapter} storage
   * @param {Object} [loader] 自定义加载器 { loadCatalog(), loadBook(bookId) }
   */
  constructor(storage, loader = null) {
    this._storage = storage;
    this._loader = loader || {
      async loadCatalog() {
        const res = await fetch('../题库/catalog.json');
        if (!res.ok) throw new Error(`Catalog HTTP ${res.status}`);
        return res.json();
      },
      async loadBook(bookId) {
        const res = await fetch(`../题库/books/${encodeURIComponent(bookId)}.json`);
        if (!res.ok) throw new Error(`Book ${bookId} HTTP ${res.status}`);
        return res.json();
      },
    };

    this.catalog = null;
    this._catalogPromise = null;
    this._bookCache = new Map(); // bookId -> { lessons: { [lessonId]: Question[] } }
    /**
     * 增量 Diff 结构（仅存修改过的课，体积通常只有几 KB！）
     * {
     *   v: 3,
     *   lessons: {
     *     [lessonId]: {
     *       name?: string,
     *       replaced?: Question[],           // 整课替换导入时记录
     *       edited?: Record<qid, Question>,  // 按 qid 修改单题
     *       deleted?: string[],              // 按 qid 删除内置题
     *       added?: Question[],              // 用户新增的题
     *     }
     *   },
     *   customStages?: Stage[]               // 旧版“我的题库”迁移保留
     * }
     */
    this.diff = { v: 3, lessons: {}, customStages: [] };
    this.sel = { s: 'junior', b: '', u: '', l: '' };
  }

  prefetchCatalog() {
    if (!this._catalogPromise) {
      this._catalogPromise = Promise.resolve().then(() => this._loader.loadCatalog());
      this._catalogPromise.catch(() => {});
    }
    return this._catalogPromise;
  }

  async init() {
    try {
      this.catalog = await (this._catalogPromise || this._loader.loadCatalog());
    } catch {
      this.catalog = {
        version: 1,
        stages: [{
          id: 'junior', name: '初中',
          books: [{
            id: 'fallback', name: '示例题库', note: '未载入完整题库',
            units: [{ id: 'u0', name: '示例', lessons: [{ id: 'l0', no: 1, name: '示例题库', count: 1 }] }],
          }],
        }],
      };
      this._bookCache.set('fallback', { lessons: { l0: DEFAULT_FALLBACK_ITEMS } });
    }

    const savedDiff = this._storage.getJson(STORAGE_KEYS.BANK_DIFF, null);
    if (savedDiff && savedDiff.v === 3 && savedDiff.lessons) {
      this.diff = {
        v: 3,
        lessons: { ...savedDiff.lessons },
        customStages: Array.isArray(savedDiff.customStages) ? savedDiff.customStages : [],
      };
    } else {
      await this._migrateLegacyLibrary();
    }

    const savedSel = this._storage.getJson(STORAGE_KEYS.SEL, null);
    if (savedSel && typeof savedSel === 'object') {
      this.sel = {
        s: savedSel.s || 'junior',
        b: savedSel.b || '',
        u: savedSel.u || '',
        l: savedSel.l || '',
      };
    }
    this._normalizeSel();
  }

  /** 将旧版全量题库存档迁移为轻量增量 Diff，只保留与内置不同的课 */
  async _migrateLegacyLibrary() {
    const legacyLib = this._storage.getJson(STORAGE_KEYS.LEGACY_LIB, null);
    if (legacyLib && Array.isArray(legacyLib.stages)) {
      const catStageIds = new Set((this.catalog.stages || []).map((s) => s.id));
      for (const st of legacyLib.stages) {
        if (!catStageIds.has(st.id)) {
          this.diff.customStages.push(st);
          continue;
        }
        for (const bk of st.books || []) {
          let baseBook = null;
          try { baseBook = await this._loadBookRaw(bk.id); } catch { baseBook = null; }
          for (const un of bk.units || []) {
            for (const ls of un.lessons || []) {
              const oldItems = (ls.items || []).map((it) => normalizeQuestion(it, ls.id)).filter(Boolean);
              const baseItems = baseBook && baseBook.lessons ? (baseBook.lessons[ls.id] || []) : [];
              if (!this._sameQuestionList(oldItems, baseItems)) {
                this.diff.lessons[ls.id] = { replaced: oldItems };
              }
            }
          }
        }
      }
      this._saveDiff();
      return;
    }

    const legacyBank = this._storage.getJson(STORAGE_KEYS.LEGACY_BANK, null);
    if (legacyBank && Array.isArray(legacyBank.items) && legacyBank.items.length) {
      const items = legacyBank.items.map((r) => normalizeQuestion(r, 'mine-l1')).filter(Boolean);
      if (items.length) {
        this.diff.customStages.push({
          id: 'mine', name: '我的题库',
          books: [{
            id: 'mine-b1', name: legacyBank.title || '导入的题库', note: '从旧版迁移',
            units: [{
              id: 'mine-u1', name: '全部题目',
              lessons: [{ id: 'mine-l1', no: 1, name: legacyBank.title || '导入的题库', items, count: items.length }],
            }],
          }],
        });
        this._saveDiff();
      }
    }
  }

  _sameQuestionList(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i].q !== b[i].q || a[i].a !== b[i].a || a[i].exp !== b[i].exp) return false;
      if (a[i].opts.join('\u0001') !== b[i].opts.join('\u0001')) return false;
    }
    return true;
  }

  _saveDiff() {
    this._storage.setJson(STORAGE_KEYS.BANK_DIFF, this.diff);
  }

  getStages() {
    return [...(this.catalog?.stages || []), ...(this.diff.customStages || [])];
  }

  _normalizeSel() {
    const f = this.findSel();
    if (f && f.st && f.bk && f.un && f.ls) {
      this.sel = { s: f.st.id, b: f.bk.id, u: f.un.id, l: f.ls.id };
    }
  }

  /** 更新当前选中的学段/教材/单元/课 —— 只写几十字 SEL，绝不写题库文件！ */
  setSelection(nextSel) {
    this.sel = { ...this.sel, ...nextSel };
    this._normalizeSel();
    this._storage.setJson(STORAGE_KEYS.SEL, this.sel);
  }

  findSel() {
    const stages = this.getStages();
    if (!stages.length) return null;
    const st = stages.find((x) => x.id === this.sel.s) || stages[0];
    const bk = (st.books || []).find((x) => x.id === this.sel.b) || (st.books || [])[0];
    if (!bk) return { st, bk: null, un: null, ls: null };
    const un = (bk.units || []).find((x) => x.id === this.sel.u) || (bk.units || [])[0];
    if (!un) return { st, bk, un: null, ls: null };
    const ls = (un.lessons || []).find((x) => x.id === this.sel.l) || (un.lessons || [])[0];
    return { st, bk, un, ls: ls || null };
  }

  findByKey(key) {
    const parts = String(key || '').split('|');
    if (parts.length !== 4) return null;
    const st = this.getStages().find((x) => x.id === parts[0]);
    if (!st) return null;
    const bk = (st.books || []).find((x) => x.id === parts[1]);
    if (!bk) return null;
    const un = (bk.units || []).find((x) => x.id === parts[2]);
    if (!un) return null;
    const ls = (un.lessons || []).find((x) => x.id === parts[3]);
    return ls ? { st, bk, un, ls } : null;
  }

  lessonKey(f) {
    return f && f.st && f.bk && f.un && f.ls
      ? [f.st.id, f.bk.id, f.un.id, f.ls.id].join('|')
      : '';
  }

  /** 获取目录级统计（无需加载所有教材分片，启动 0ms） */
  getStats() {
    let lessons = 0;
    let items = 0;
    for (const st of this.getStages()) {
      for (const bk of st.books || []) {
        for (const un of bk.units || []) {
          for (const ls of un.lessons || []) {
            lessons++;
            items += this.getLessonCount(ls);
          }
        }
      }
    }
    return { lessons, items };
  }

  getLessonName(ls) {
    const patch = this.diff.lessons[ls.id];
    return (patch && patch.name) ? patch.name : ls.name;
  }

  getLessonCount(ls) {
    const patch = this.diff.lessons[ls.id];
    if (!patch) return ls.count ?? (ls.items ? ls.items.length : 0);
    if (Array.isArray(patch.replaced)) return patch.replaced.length;
    const base = ls.count ?? (ls.items ? ls.items.length : 0);
    const delN = Array.isArray(patch.deleted) ? patch.deleted.length : 0;
    const addN = Array.isArray(patch.added) ? patch.added.length : 0;
    return Math.max(0, base - delN + addN);
  }

  async _loadBookRaw(bookId) {
    if (this._bookCache.has(bookId)) return this._bookCache.get(bookId);
    // 自定义学段自带 items，直接返回
    for (const st of this.diff.customStages || []) {
      const bk = (st.books || []).find((b) => b.id === bookId);
      if (bk) {
        const lessons = {};
        for (const un of bk.units || []) {
          for (const ls of un.lessons || []) lessons[ls.id] = ls.items || [];
        }
        const pack = { id: bookId, lessons };
        this._bookCache.set(bookId, pack);
        return pack;
      }
    }
    const pack = await this._loader.loadBook(bookId);
    this._bookCache.set(bookId, pack);
    return pack;
  }

  /** 按需读取某一课的完整有效题目列表（合并只读基线与增量 Diff） */
  async getLessonItems(bookId, lessonId) {
    const patch = this.diff.lessons[lessonId];
    if (patch && Array.isArray(patch.replaced)) {
      return patch.replaced.map((q) => ({ ...q, opts: [...q.opts] }));
    }
    const book = await this._loadBookRaw(bookId);
    const base = (book && book.lessons && book.lessons[lessonId]) || [];
    if (!patch) return base.map((q) => ({ ...q, opts: [...q.opts] }));

    const deletedSet = new Set(patch.deleted || []);
    const editedMap = patch.edited || {};
    const out = [];
    for (const q of base) {
      if (deletedSet.has(q.qid)) continue;
      const e = editedMap[q.qid];
      out.push(e ? { ...e, opts: [...e.opts] } : { ...q, opts: [...q.opts] });
    }
    if (Array.isArray(patch.added)) {
      for (const q of patch.added) {
        if (!deletedSet.has(q.qid)) out.push({ ...q, opts: [...q.opts] });
      }
    }
    return out;
  }

  /** 加载多个课（用于购物车混合卷） */
  async getLessonsItems(keys) {
    const out = [];
    for (const k of keys) {
      const f = this.findByKey(k);
      if (!f) continue;
      const items = await this.getLessonItems(f.bk.id, f.ls.id);
      out.push(...items);
    }
    return out;
  }

  /** 加载全库 qid 索引（用于无尽存档恢复） */
  async buildQuestionIndex() {
    const byQid = new Map();
    const byQText = new Map();
    for (const st of this.getStages()) {
      for (const bk of st.books || []) {
        await this._loadBookRaw(bk.id);
        for (const un of bk.units || []) {
          for (const ls of un.lessons || []) {
            const items = await this.getLessonItems(bk.id, ls.id);
            for (const it of items) {
              if (it.qid && !byQid.has(it.qid)) byQid.set(it.qid, it);
              if (it.q && !byQText.has(it.q)) byQText.set(it.q, it);
            }
          }
        }
      }
    }
    return { byQid, byQText };
  }

  _ensurePatch(lessonId) {
    if (!this.diff.lessons[lessonId]) {
      this.diff.lessons[lessonId] = { edited: {}, deleted: [], added: [] };
    }
    const p = this.diff.lessons[lessonId];
    if (!p.replaced) {
      if (!p.edited) p.edited = {};
      if (!Array.isArray(p.deleted)) p.deleted = [];
      if (!Array.isArray(p.added)) p.added = [];
    }
    return p;
  }

  /** 新增单题 —— 只写增量 */
  async addQuestion(bookId, lessonId, rawItem) {
    const item = normalizeQuestion(rawItem, lessonId);
    if (!item) return null;
    // 确保新增题目 qid 唯一
    item.qid = `${lessonId}:u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const patch = this._ensurePatch(lessonId);
    if (Array.isArray(patch.replaced)) {
      patch.replaced.push(item);
    } else {
      patch.added.push(item);
    }
    this._saveDiff();
    return item;
  }

  /** 修改单题（按 qid，内置题升级时依然保留用户修改！） */
  async updateQuestion(bookId, lessonId, qid, rawItem) {
    const item = normalizeQuestion({ ...rawItem, qid }, lessonId);
    if (!item) return null;
    const patch = this._ensurePatch(lessonId);
    if (Array.isArray(patch.replaced)) {
      const idx = patch.replaced.findIndex((x) => x.qid === qid);
      if (idx >= 0) patch.replaced[idx] = item;
    } else {
      const addIdx = patch.added.findIndex((x) => x.qid === qid);
      if (addIdx >= 0) patch.added[addIdx] = item;
      else patch.edited[qid] = item;
    }
    this._saveDiff();
    return item;
  }

  /** 删除单题 */
  async deleteQuestion(bookId, lessonId, qid) {
    const patch = this._ensurePatch(lessonId);
    if (Array.isArray(patch.replaced)) {
      patch.replaced = patch.replaced.filter((x) => x.qid !== qid);
    } else {
      const addIdx = patch.added.findIndex((x) => x.qid === qid);
      if (addIdx >= 0) {
        patch.added.splice(addIdx, 1);
      } else {
        delete patch.edited[qid];
        if (!patch.deleted.includes(qid)) patch.deleted.push(qid);
      }
    }
    this._saveDiff();
    return true;
  }

  /** 批量导入（替换或追加到指定课） */
  async importToLesson(bookId, lessonId, rawItems, { replace = false, newName = '' } = {}) {
    const normalized = rawItems
      .map((r, i) => {
        const n = normalizeQuestion(r, lessonId);
        if (n && !r.qid) n.qid = `${lessonId}:imp_${Date.now().toString(36)}_${i}`;
        return n;
      })
      .filter(Boolean);
    if (!normalized.length) return 0;

    if (replace) {
      this.diff.lessons[lessonId] = {
        ...(newName ? { name: newName.slice(0, 40) } : {}),
        replaced: normalized,
      };
    } else {
      const patch = this._ensurePatch(lessonId);
      if (newName) patch.name = newName.slice(0, 40);
      if (Array.isArray(patch.replaced)) patch.replaced.push(...normalized);
      else patch.added.push(...normalized);
    }
    this._saveDiff();
    return normalized.length;
  }

  /** 恢复本课出厂题目（直接删除该课的 Diff 即可！） */
  resetLesson(lessonId) {
    delete this.diff.lessons[lessonId];
    this._saveDiff();
  }
}
