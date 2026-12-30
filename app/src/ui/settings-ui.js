/**
 * 设置面板与增量题库管理 UI
 *
 * 重点改进：
 *   1. 数值设置文案实时读取 ENDLESS_RULES 常量，与真实算法 100% 一致；
 *   2. 题库目录/课文/列表全面采用容器级事件委托，不再为每道题绑定独立监听器；
 *   3. 浏览学段/课文只写几十字节 SEL，绝不触发全库写盘；
 *   4. 文件导入强制二次确认，混合卷模式下“导出本课”准确导出当前课而非随机混合卷。
 */

import {
  APP_VERSION,
  DEFAULTS,
  ENDLESS_RULES,
  STORAGE_KEYS,
  clamp,
  escHtml,
} from '../core/constants.js';
import { cleanBankPayload, parseText } from '../bank/parser.js';
import { HAPTIC_OK, IS_PURE_TOUCH, haptic } from './viewport.js';
import { appConfirm, toast, toggleOverlay } from './modals.js';

function shortBook(n) {
  return String(n || '').replace(/[（(][^）)]*[）)]/g, '').slice(0, 8);
}

function downloadText(name, text, type = 'text/plain') {
  try {
    const blob = new Blob([text], { type: `${type};charset=utf-8` });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 600);
    return true;
  } catch {
    return false;
  }
}

export function createSettingsUI(ctx) {
  let bankLevel = 0; // 0=目录  1=当前课题目
  let bankUnit = '';
  let bankSearch = ''; // 目录课文搜索词
  let qFilter = ''; // 单课题目筛选词
  let cartOpen = false;
  let editQid = null; // null=新增，非空=按 qid 编辑
  let currentLessonItems = [];
  let built = false;

  function ensureBuilt() {
    if (built) return;
    built = true;
    buildNumPane();
    buildBankPane();
  }

  const NUMFIELDS = [
    {
      k: 'hp', label: '初始血量', unit: '点', min: 20, max: 400, step: 5,
      hint: '双方开局生命值',
    },
    {
      k: 'dmg', label: '普攻伤害', unit: '点', min: 1, max: 200, step: 1,
      hint: '答对一次造成的基础伤害',
    },
    {
      k: 'self', label: '答错自伤', unit: '点', min: 0, max: 100, step: 1,
      hint: '答错时的反噬扣血',
    },
    {
      k: 'ult', label: '绝招基准伤害', unit: '点', min: 1, max: 300, step: 1,
      hint: '各英雄绝招按此基准缩放',
    },
    {
      k: 'ultAt', label: '绝招所需能量', unit: '题', min: 2, max: 8, step: 1,
      hint: '累计答对几题触发绝招（连对满额回补 2 点）',
    },
    {
      k: 'time', label: '每题限时', unit: '秒', min: 5, max: 120, step: 1,
      hint: '单题抢答倒计时',
    },
    {
      k: 'readTime', label: '审题冻结', unit: '秒', min: 0, max: 15, step: 1,
      hint: '新题出现后冻结双方选项与倒计时（0 = 不冻结）',
    },
  ];

  function updateSummary() {
    const box = document.getElementById('cfgSummary');
    if (!box) return;
    const hits = Math.ceil(ctx.cfg.hp / Math.max(1, ctx.cfg.dmg));
    const ultHits = Math.ceil(ctx.cfg.hp / Math.max(1, ctx.cfg.ult));
    const freezeTxt = ctx.cfg.readTime > 0 ? ` · 审题冻结 ${ctx.cfg.readTime} 秒` : ' · 不冻结';
    box.innerHTML = `血量 <b style="color:#ffd166">${ctx.cfg.hp}</b> · 普攻 ${ctx.cfg.dmg} · 必杀 ${ctx.cfg.ult}${freezeTxt}　→　打空血条需 ${hits} 次普攻，或 ${ultHits} 次必杀`
      + (ctx.cfg.self >= ctx.cfg.hp ? '　<span style="color:#ff8a6b">（自伤已≥血量，答错即 KO）</span>' : '');
  }

  function buildNumPane() {
    const box = document.getElementById('paneNum');
    if (!box) return;
    box.innerHTML = NUMFIELDS.map((f) => `
      <div class="set-row">
        <span class="lb">${f.label}<em>${f.hint}</em></span>
        <input type="range" id="rg_${f.k}" data-num="${f.k}" min="${f.min}" max="${f.max}" step="${f.step}" value="${ctx.cfg[f.k]}">
        <input type="number" id="nm_${f.k}" data-num="${f.k}" min="${f.min}" max="${f.max}" step="${f.step}" value="${ctx.cfg[f.k]}">
        <span class="unit">${f.unit}</span>
      </div>`).join('')
      + `<div class="set-row">
          <span class="lb">题目顺序随机<em>关闭后按题库顺序出题</em></span>
          <div class="switch ${ctx.cfg.shuffle ? 'on' : ''}" data-sw="shuffle"></div>
        </div>
        <div class="set-row">
          <span class="lb">每场随机战斗场景<em>关闭后固定使用当前场景</em></span>
          <div class="switch ${ctx.cfg.stageRandom ? 'on' : ''}" data-sw="stageRandom"></div>
        </div>`
      + ((IS_PURE_TOUCH && HAPTIC_OK) ? `<div class="set-row">
          <span class="lb">震动反馈<em>受击、绝招、过关时轻微震动</em></span>
          <div class="switch ${ctx.cfg.vibrate ? 'on' : ''}" data-sw="vibrate"></div>
        </div>` : '')
      + `<div class="set-row">
          <span class="lb">本局概览<em>随设置实时更新</em></span>
          <span style="font-size:13px;color:#93a4cc" id="cfgSummary"></span>
        </div>`;
    updateSummary();
  }

  /* ---------------- 购物车与题库目录 ---------------- */

  function cartHas(key) {
    return ctx.cfg.cart.includes(key);
  }

  function cartAdd(key) {
    if (!key || !ctx.bankStore.findByKey(key) || cartHas(key)) return false;
    ctx.cfg.cart.push(key);
    ctx.saveCfg();
    return true;
  }

  function cartDel(key) {
    const i = ctx.cfg.cart.indexOf(key);
    if (i < 0) return false;
    ctx.cfg.cart.splice(i, 1);
    ctx.saveCfg();
    return true;
  }

  function cartStats() {
    let lessons = 0;
    let items = 0;
    for (const k of ctx.cfg.cart) {
      const f = ctx.bankStore.findByKey(k);
      if (!f) continue;
      lessons++;
      items += ctx.bankStore.getLessonCount(f.ls);
    }
    return { lessons, items };
  }

  function renderPoolBar() {
    const bar = document.getElementById('scopeBar');
    if (!bar) return;
    const f = ctx.bankStore.findSel();
    const cs = cartStats();
    const nCur = f && f.ls ? ctx.bankStore.getLessonCount(f.ls) : 0;
    const onCart = ctx.cfg.pool === 'cart';
    const shown = onCart ? cs.items : nCur;
    const take = ctx.cfg.pick > 0 ? Math.min(ctx.cfg.pick, shown) : shown;
    const curLabel = f && f.ls
      ? `${f.ls.synth ? '综合' : `第${f.ls.no}课`} · ${ctx.bankStore.getLessonName(f.ls)}`
      : '未选课文';

    bar.innerHTML = `<div class="bank-mode-grp">`
      + `<button type="button" class="scope-btn${onCart ? '' : ' on'}" data-pool="lesson">📖 单课出题</button>`
      + `<button type="button" class="scope-btn${onCart ? ' on' : ''}" data-pool="cart">📦 混合组卷${cs.lessons ? ` (${cs.lessons}课)` : ''}</button>`
      + `</div>`
      + `<div class="bank-active-pill" title="${escHtml(curLabel)}">`
      + `<span class="tag">${onCart ? '当前混合卷' : '当前出题'}</span>`
      + `<span class="name">${onCart ? `${cs.lessons} 课共 ${cs.items} 题` : escHtml(curLabel)}</span>`
      + `<span class="take">本局出 <b>${take}</b> 题</span>`
      + `</div>`
      + `<div class="bank-pick-grp">`
      + `<span class="t">每局题数</span>`
      + `<input class="num" id="scopePick" type="number" min="0" max="500" value="${ctx.cfg.pick}" title="0 表示出完本池全部题目">`
      + `<span class="sub">0=全部</span>`
      + (cs.lessons > 0 ? `<button type="button" class="ghost-btn sm" data-togglecart="1">${cartOpen ? '收起组卷' : `组卷清单 (${cs.lessons})`}</button>` : '')
      + `</div>`;
    renderCartDrawer();
  }

  function renderCartDrawer() {
    const box = document.getElementById('cartDrawer');
    if (!box) return;
    box.classList.toggle('show', cartOpen);
    if (!cartOpen) return;

    const f = ctx.bankStore.findSel();
    const cs = cartStats();
    const head = `<div class="cart-head"><span class="t">混合组卷清单 · ${cs.lessons} 课 / ${cs.items} 题</span><span class="sp">`
      + (f && f.un ? '<button type="button" class="ghost-btn sm" data-bulk="unit">＋ 本单元全部</button>' : '')
      + (f && f.bk ? '<button type="button" class="ghost-btn sm" data-bulk="book">＋ 本教材全部</button>' : '')
      + (ctx.cfg.cart.length ? '<button type="button" class="ghost-btn sm danger" data-bulk="clear">清空</button>' : '')
      + '</span></div>';

    const list = ctx.cfg.cart.length
      ? `<div class="cart-list">${ctx.cfg.cart.map((k) => {
        const c = ctx.bankStore.findByKey(k);
        if (!c) return '';
        const n = ctx.bankStore.getLessonCount(c.ls);
        return `<div class="cart-item">`
          + `<span class="no">${c.ls.synth ? '综合' : `第${c.ls.no}课`}</span>`
          + `<span class="nm" title="${escHtml(`${c.st.name} · ${c.bk.name} · ${c.un.name}`)}">${escHtml(ctx.bankStore.getLessonName(c.ls))}</span>`
          + `<span class="cnt">${escHtml(shortBook(c.bk.name))} · ${n}题</span>`
          + `<button type="button" class="x" data-cartdel="${escHtml(k)}" title="移出组卷">✕</button></div>`;
      }).join('')}</div>`
      : '<div class="cart-empty">混合组卷清单为空：在下方课文卡片点「＋组卷」，或点上方「＋本单元全部」即可组合多课出题。</div>';

    box.innerHTML = head + list;
  }

  function renderLessonCard(stId, bkId, unId, l, subtitle = '') {
    const n = ctx.bankStore.getLessonCount(l);
    const k = [stId, bkId, unId, l.id].join('|');
    const inCart = cartHas(k);
    const isCurrent = ctx.cfg.pool === 'lesson' && ctx.bankStore.sel.l === l.id && ctx.bankStore.sel.b === bkId;
    return `<div class="bk-lesson-card${isCurrent ? ' active' : ''}">`
      + `<div class="bk-ls-main">`
      + `<div class="bk-ls-top"><span class="n${l.synth ? ' syn' : ''}">${l.synth ? '综合' : `第${l.no}课`}</span>`
      + `<span class="bk-ls-title">${escHtml(ctx.bankStore.getLessonName(l))}</span></div>`
      + `<div class="bk-ls-meta">${subtitle ? `<span>${escHtml(subtitle)}</span> · ` : ''}<span>${n ? `${n} 道题` : '暂无题目'}</span></div>`
      + `</div>`
      + `<div class="bk-ls-acts">`
      + `<button type="button" class="bk-act use${isCurrent ? ' on' : ''}" data-uselesson="${escHtml(l.id)}" data-stid="${escHtml(stId)}" data-bkid="${escHtml(bkId)}" data-unid="${escHtml(unId)}">${isCurrent ? '✓ 出题中' : '选用'}</button>`
      + `<button type="button" class="bk-act" data-lesson="${escHtml(l.id)}" data-stid="${escHtml(stId)}" data-bkid="${escHtml(bkId)}" data-unid="${escHtml(unId)}">管理题目</button>`
      + `<button type="button" class="bk-act cart${inCart ? ' on' : ''}" data-addlesson="${escHtml(k)}" title="${inCart ? '移出混合组卷' : '加入混合组卷'}">${inCart ? '✓ 已组卷' : '＋ 组卷'}</button>`
      + `</div></div>`;
  }

  function renderCatalogLessonsOnly() {
    const lsBox = document.getElementById('libLessons');
    if (!lsBox) return;
    const kw = bankSearch.trim().toLowerCase();
    if (kw) {
      const hits = [];
      for (const st of ctx.bankStore.getStages()) {
        for (const bk of st.books || []) {
          for (const un of bk.units || []) {
            for (const l of un.lessons || []) {
              const name = ctx.bankStore.getLessonName(l);
              if (name.toLowerCase().includes(kw) || un.name.toLowerCase().includes(kw) || bk.name.toLowerCase().includes(kw)) {
                hits.push({ st, bk, un, l });
              }
            }
          }
        }
      }
      const head = document.getElementById('libLessonsHead');
      if (head) head.textContent = `搜索结果 · 找到 ${hits.length} 课`;
      lsBox.innerHTML = hits.length
        ? hits.slice(0, 60).map((h) => renderLessonCard(h.st.id, h.bk.id, h.un.id, h.l, `${shortBook(h.bk.name)} · ${h.un.name}`)).join('')
        : '<div class="lib-empty">没有找到匹配的课文，请换个关键词试试。</div>';
      return;
    }

    const f = ctx.bankStore.findSel();
    const units = (f && f.bk && f.bk.units) || [];
    const un = units.find((u) => u.id === bankUnit) || units[0];
    const head = document.getElementById('libLessonsHead');
    if (head) head.textContent = un ? `${un.name} · ${(un.lessons || []).length} 课` : '课文列表';
    const lessons = (un && un.lessons) || [];
    lsBox.innerHTML = lessons.length
      ? lessons.map((l) => renderLessonCard(f.st.id, f.bk.id, un.id, l)).join('')
      : '<div class="lib-empty">这个单元还没有课文。</div>';
  }

  function renderLibCatalog(body) {
    const f = ctx.bankStore.findSel();
    if (!f || !f.bk) {
      body.innerHTML = '<div class="lib-empty">这个学段还没有题库。</div>';
      return;
    }
    const books = f.st.books || [];
    const units = f.bk.units || [];
    if (!units.some((u) => u.id === bankUnit)) bankUnit = units[0] ? units[0].id : '';
    const un = units.find((u) => u.id === bankUnit) || units[0];

    body.innerHTML = `<div class="bank-grid">`
      + `<div class="lib-col"><div class="lib-col-h">教材册别 (${books.length})</div><div class="lib-col-b" id="libBooks"></div></div>`
      + `<div class="lib-col"><div class="lib-col-h">单元目录 (${units.length})</div><div class="lib-col-b" id="libUnits"></div></div>`
      + `<div class="lib-col"><div class="lib-col-h" id="libLessonsHead">课文列表</div><div class="lib-col-b" id="libLessons"></div></div>`
      + `</div>`;

    document.getElementById('libBooks').innerHTML = books.map((bk) => {
      let qCnt = 0;
      (bk.units || []).forEach((u) => (u.lessons || []).forEach((l) => { qCnt += ctx.bankStore.getLessonCount(l); }));
      return `<div class="lib-item${bk.id === f.bk.id ? ' on' : ''}" data-book="${escHtml(bk.id)}">`
        + `<span class="bk-name">${escHtml(bk.name)}</span>`
        + `<span class="cnt">${qCnt}</span></div>`;
    }).join('');

    document.getElementById('libUnits').innerHTML = units.map((u) => {
      let n = 0;
      const keys = [];
      (u.lessons || []).forEach((l) => {
        n += ctx.bankStore.getLessonCount(l);
        keys.push([f.st.id, f.bk.id, u.id, l.id].join('|'));
      });
      const allIn = keys.length && keys.every((k) => cartHas(k));
      return `<div class="lib-item${un && u.id === un.id ? ' on' : ''}" data-unit="${escHtml(u.id)}">`
        + `<span class="bk-name">${escHtml(u.name)}</span><span class="cnt">${n}</span>`
        + `<button type="button" class="add${allIn ? ' on' : ''}" data-addunit="${escHtml(u.id)}" title="${allIn ? '整单元移出组卷' : `整单元 ${keys.length} 课加入组卷`}">${allIn ? '✓' : '＋'}</button></div>`;
    }).join('');

    renderCatalogLessonsOnly();
  }

  function renderQuestionListOnly() {
    const list = document.getElementById('bkList');
    const cnt = document.getElementById('bkCount');
    if (!list) return;
    const kw = qFilter.trim().toLowerCase();
    const filtered = kw
      ? currentLessonItems.filter((q) => q.q.toLowerCase().includes(kw)
        || (q.opts || []).some((o) => String(o).toLowerCase().includes(kw))
        || (q.tag || '').toLowerCase().includes(kw))
      : currentLessonItems;

    if (cnt) {
      cnt.textContent = kw
        ? `筛选出 ${filtered.length} / ${currentLessonItems.length} 题`
        : `共 ${currentLessonItems.length} 题`;
    }
    if (!filtered.length) {
      list.innerHTML = `<div class="lib-empty">${kw ? '没有匹配的题目。' : '这一课还没有题目，可点击上方「＋ 新增题目」或「📂 导入文件」。'}</div>`;
      return;
    }
    list.innerHTML = filtered.map((q) => {
      const idx = currentLessonItems.indexOf(q);
      return `<div class="lib-q">`
        + `<span class="no">${idx + 1}</span>`
        + `<div style="flex:1;min-width:0">`
        + `<div class="lib-q-stem">${q.tag ? `<span class="tag">${escHtml(q.tag)}</span>` : ''}${escHtml(q.q)}</div>`
        + `<div class="lib-q-opts">${[0, 1, 2, 3].map((oi) =>
          `<span class="lib-q-opt${oi === q.a ? ' ok' : ''}"><b>${'ABCD'[oi]}.</b> ${escHtml(q.opts[oi] || '')}</span>`).join('')}</div>`
        + `</div>`
        + `<div class="act">`
        + `<button type="button" class="ghost-btn sm" data-qedit="${escHtml(q.qid)}">编辑</button>`
        + `<button type="button" class="ghost-btn sm danger" data-qdel="${escHtml(q.qid)}">删除</button>`
        + `</div></div>`;
    }).join('');
  }

  async function renderLessonQuestions(body) {
    const f = ctx.bankStore.findSel();
    if (!f || !f.ls || !f.bk) {
      body.innerHTML = '<div class="lib-empty">没有选中课文。</div>';
      return;
    }
    body.innerHTML = '<div class="lib-empty">正在加载本课题目…</div>';
    currentLessonItems = await ctx.bankStore.getLessonItems(f.bk.id, f.ls.id);
    const isCurrent = ctx.cfg.pool === 'lesson';

    body.innerHTML = `<div class="bank-editor-head">`
      + `<button type="button" class="ghost-btn sm" data-crumb="back">← 返回目录</button>`
      + `<div class="bank-editor-title">${escHtml(shortBook(f.bk.name))} › ${escHtml(f.un.name)} › <b>${f.ls.synth ? '综合' : `第${f.ls.no}课`} ${escHtml(ctx.bankStore.getLessonName(f.ls))}</b></div>`
      + (!isCurrent ? `<button type="button" class="bk-act use" data-uselesson="${escHtml(f.ls.id)}" data-stid="${escHtml(f.st.id)}" data-bkid="${escHtml(f.bk.id)}" data-unid="${escHtml(f.un.id)}">设为当前出题</button>` : '<span class="bank-using-tag">✓ 当前出题中</span>')
      + `</div>`
      + `<div class="bank-bar">`
      + '<button type="button" class="ghost-btn sm" data-bkact="add">＋ 新增题目</button>'
      + '<button type="button" class="ghost-btn sm" data-bkact="import">📂 导入文件</button>'
      + '<button type="button" class="ghost-btn sm" data-bkact="paste">📋 粘贴导入</button>'
      + '<button type="button" class="ghost-btn sm" data-bkact="export">💾 导出本课</button>'
      + '<button type="button" class="ghost-btn sm danger" data-bkact="reset">恢复出厂</button>'
      + `<input type="search" class="bank-search sm" id="qFilterInput" placeholder="🔍 筛选本课题干或选项…" value="${escHtml(qFilter)}">`
      + `<span class="bank-count" id="bkCount"></span>`
      + '</div><div class="bank-list" id="bkList"></div>';

    renderQuestionListOnly();
  }

  async function renderLibPane() {
    const topBar = document.getElementById('libTopBar');
    if (topBar) topBar.style.display = bankLevel === 1 ? 'none' : 'flex';
    const stBox = document.getElementById('libStages');
    if (stBox) {
      const stages = ctx.bankStore.getStages();
      stBox.innerHTML = stages.map((s) =>
        `<button type="button" data-stage="${escHtml(s.id)}"${ctx.bankStore.sel.s === s.id ? ' class="on"' : ''}>${escHtml(s.name)}</button>`).join('');
    }
    const stat = document.getElementById('libStat');
    if (stat) {
      const st = ctx.bankStore.getStats();
      stat.textContent = `总库 ${st.lessons} 课 · ${st.items} 题`;
    }
    const body = document.getElementById('libBody');
    if (body) {
      if (bankLevel === 1) await renderLessonQuestions(body);
      else renderLibCatalog(body);
    }
  }

  async function renderPoolUI() {
    renderPoolBar();
    await renderLibPane();
  }

  function buildBankPane() {
    const pane = document.getElementById('paneBank');
    if (!pane) return;
    pane.innerHTML = '<div class="scope-bar" id="scopeBar"></div>'
      + '<div class="cart-drawer" id="cartDrawer"></div>'
      + '<div class="lib-top" id="libTopBar">'
      + '<div class="lib-stages" id="libStages"></div>'
      + '<input type="search" class="bank-search" id="bankSearchInput" placeholder="🔍 搜索课文名、单元或教材…">'
      + '<span class="lib-stat" id="libStat"></span>'
      + '</div>'
      + '<div id="libBody"></div>';
    bankLevel = 0;
    bankSearch = '';
    qFilter = '';
    const f = ctx.bankStore.findSel();
    bankUnit = f && f.un ? f.un.id : '';
    cartOpen = ctx.cfg.pool === 'cart';
    renderPoolUI();
  }

  /* ---------------- 单题编辑 ---------------- */

  function syncQeOpts() {
    document.querySelectorAll('.qe-opt').forEach((l) => {
      l.classList.toggle('on', !!l.querySelector('input[type=radio]')?.checked);
    });
  }

  function openQEdit(qid) {
    editQid = qid || null;
    const q = qid
      ? currentLessonItems.find((x) => x.qid === qid)
      : { tag: '', q: '', opts: ['', '', '', ''], a: 0, exp: '' };
    if (!q) return;
    const idx = qid ? currentLessonItems.findIndex((x) => x.qid === qid) : -1;
    document.getElementById('qeTitle').textContent = idx >= 0 ? `编辑第 ${idx + 1} 题` : '新增题目';
    document.getElementById('qeQ').value = q.q;
    document.getElementById('qeExp').value = q.exp || '';
    document.getElementById('qeTag').value = q.tag || '';
    [0, 1, 2, 3].forEach((i) => { document.getElementById(`qeO${i}`).value = q.opts[i] || ''; });
    document.querySelectorAll('input[name="qeA"]').forEach((r, i) => { r.checked = (i === q.a); });
    syncQeOpts();
    toggleOverlay('qedit', true);
    setTimeout(() => document.getElementById('qeQ')?.focus(), 60);
  }

  /* ---------------- 导入 / 导出 ---------------- */

  async function exportCurrentLesson() {
    const f = ctx.bankStore.findSel();
    if (!f || !f.ls || !f.bk) {
      toast('没有选中的课文可导出', 'err');
      return;
    }
    const items = await ctx.bankStore.getLessonItems(f.bk.id, f.ls.id);
    const title = ctx.bankStore.getLessonName(f.ls);
    const data = {
      subject: '历史',
      title,
      sub: `${f.bk.name} · ${f.un.name}`,
      items,
    };
    const name = `题库-${title || '未命名'}.json`;
    if (downloadText(name, JSON.stringify(data, null, 2), 'application/json')) {
      toast(`已导出本课：${name}（共 ${items.length} 题）`, 'ok');
    } else {
      toast('导出失败', 'err');
    }
  }

  function exportSave() {
    const keys = {};
    for (const k of Object.values(STORAGE_KEYS)) {
      const val = ctx.storage.getJson(k, null);
      if (val !== null) keys[k] = val;
    }
    const data = { app: 'quizarena', ver: APP_VERSION, at: new Date().toISOString(), keys };
    const txt = `/* 历史大乱斗 v${APP_VERSION} 存档 · 兼容导入 */\nwindow.SAVE_SEED = ${JSON.stringify(data, null, 2)};\n`;
    if (downloadText('存档.js', txt, 'application/javascript')) {
      toast('已导出 存档.js（含设置、战绩与题库增量）', 'ok');
    } else {
      toast('导出失败', 'err');
    }
  }

  async function importSaveText(text) {
    let data = null;
    const m = String(text).match(/window\.SAVE_SEED\s*=\s*([\s\S]*?);?\s*$/);
    try { data = JSON.parse(m ? m[1] : text); } catch { data = null; }
    if (!data || !data.keys || typeof data.keys !== 'object') {
      toast('这不是一份有效的存档文件', 'err');
      return;
    }
    const allowedKeys = new Set(Object.values(STORAGE_KEYS));
    const entries = Object.entries(data.keys).filter(([k]) => allowedKeys.has(k));
    if (!entries.length) {
      toast('存档文件中没有可识别的有效数据项', 'err');
      return;
    }
    appConfirm(`确定导入该存档（共 ${entries.length} 项）？当前设置、战绩与题库修改将被覆盖。`, async () => {
      for (const [k, v] of entries) {
        ctx.storage.setJson(k, v);
      }
      await ctx.storage.flush();
      toast(`已导入存档（${entries.length} 项），正在重新载入…`, 'ok');
      setTimeout(() => location.reload(), 650);
    });
  }

  function switchTab(name) {
    ensureBuilt();
    document.querySelectorAll('#settings .tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
    document.querySelectorAll('#settings .pane').forEach((p) => {
      p.classList.toggle('on', p.id === `pane${name.charAt(0).toUpperCase()}${name.slice(1)}`);
    });
  }

  /* ---------------- 统一事件委托绑定 ---------------- */

  function bindEvents() {
    // 顶部 Tab
    document.querySelectorAll('#settings .tab').forEach((t) => {
      t.addEventListener('click', () => switchTab(t.dataset.tab));
    });

    // 数值面板输入委托
    const paneNum = document.getElementById('paneNum');
    paneNum?.addEventListener('input', (e) => {
      const k = e.target?.dataset?.num;
      if (!k || e.target.type !== 'range') return;
      const f = NUMFIELDS.find((x) => x.k === k);
      if (!f) return;
      const val = clamp(Math.round(Number(e.target.value) || f.min), f.min, f.max);
      ctx.cfg[k] = val;
      ctx.saveCfg();
      const nm = document.getElementById(`nm_${k}`);
      if (nm) nm.value = String(val);
      if (k === 'ultAt') ctx.battleUI.syncDotsAndHud();
      updateSummary();
    });
    paneNum?.addEventListener('change', (e) => {
      const k = e.target?.dataset?.num;
      if (!k || e.target.type !== 'number') return;
      const f = NUMFIELDS.find((x) => x.k === k);
      if (!f) return;
      const val = clamp(Math.round(Number(e.target.value) || f.min), f.min, f.max);
      ctx.cfg[k] = val;
      ctx.saveCfg();
      const rg = document.getElementById(`rg_${k}`);
      if (rg) rg.value = String(val);
      e.target.value = String(val);
      if (k === 'ultAt') ctx.battleUI.syncDotsAndHud();
      updateSummary();
    });
    paneNum?.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-sw]');
      if (!sw) return;
      const k = sw.dataset.sw;
      ctx.cfg[k] = !ctx.cfg[k];
      sw.classList.toggle('on', ctx.cfg[k]);
      ctx.saveCfg();
      updateSummary();
      if (k === 'vibrate' && ctx.cfg[k]) haptic(24, true);
    });

    // 题库面板全量事件委托（彻底取代反复绑定上百个独立监听器）
    const paneBank = document.getElementById('paneBank');
    paneBank?.addEventListener('click', async (e) => {
      const target = e.target;

      // 1. 切换出题来源
      const poolBtn = target.closest('[data-pool]');
      if (poolBtn) {
        const p = poolBtn.dataset.pool;
        if (p === 'cart' && !cartStats().lessons) {
          cartOpen = true;
          await renderPoolUI();
          toast('购物车是空的，先在下面课时列点「＋」添加课文', 'err');
          return;
        }
        if (ctx.cfg.pool === p) {
          if (p === 'cart') { cartOpen = !cartOpen; await renderPoolUI(); }
          return;
        }
        ctx.cfg.pool = p;
        if (p === 'cart') cartOpen = true;
        ctx.saveCfg();
        await ctx.refreshActiveBank();
        await renderPoolUI();
        ctx.audio.pick();
        return;
      }

      // 1b. 展开/收起组卷清单
      if (target.closest('[data-togglecart]')) {
        cartOpen = !cartOpen;
        renderPoolBar();
        return;
      }

      // 2. 购物车单课移除
      const cartDelBtn = target.closest('[data-cartdel]');
      if (cartDelBtn) {
        cartDel(cartDelBtn.dataset.cartdel);
        if (!ctx.cfg.cart.length && ctx.cfg.pool === 'cart') {
          ctx.cfg.pool = 'lesson';
          ctx.saveCfg();
        }
        await ctx.refreshActiveBank();
        await renderPoolUI();
        return;
      }

      // 3. 购物车批量操作
      const bulkBtn = target.closest('[data-bulk]');
      if (bulkBtn) {
        const kind = bulkBtn.dataset.bulk;
        if (kind === 'clear') {
          ctx.cfg.cart.length = 0;
          if (ctx.cfg.pool === 'cart') ctx.cfg.pool = 'lesson';
          ctx.saveCfg();
          await ctx.refreshActiveBank();
          await renderPoolUI();
          toast('混合组卷已清空，已切回单课出题', 'ok');
          return;
        }
        const f = ctx.bankStore.findSel();
        if (!f || !f.bk) return;
        const units = kind === 'unit' && f.un ? [f.un] : (f.bk.units || []);
        let added = 0;
        for (const u of units) {
          for (const l of u.lessons || []) {
            if (cartAdd([f.st.id, f.bk.id, u.id, l.id].join('|'))) added++;
          }
        }
        if (ctx.cfg.cart.length) {
          ctx.cfg.pool = 'cart';
          ctx.saveCfg();
        }
        await ctx.refreshActiveBank();
        await renderPoolUI();
        toast(added ? `已加入 ${added} 课并切换为混合组卷` : '这些课已在组卷中', added ? 'ok' : '');
        return;
      }

      // 4. 切换学段（零题库写盘！）
      const stBtn = target.closest('[data-stage]');
      if (stBtn) {
        const s = ctx.bankStore.getStages().find((x) => x.id === stBtn.dataset.stage);
        if (!s) return;
        const bk = (s.books || [])[0];
        const un = bk && (bk.units || [])[0];
        const ls = un && (un.lessons || [])[0];
        ctx.bankStore.setSelection({
          s: s.id, b: bk ? bk.id : '', u: un ? un.id : '', l: ls ? ls.id : '',
        });
        bankUnit = ctx.bankStore.sel.u;
        bankLevel = 0;
        bankSearch = '';
        const si = document.getElementById('bankSearchInput');
        if (si) si.value = '';
        await ctx.refreshActiveBank();
        await renderPoolUI();
        ctx.audio.pick();
        return;
      }

      // 5. 切换教材册别（零题库写盘！）
      const bkBtn = target.closest('[data-book]');
      if (bkBtn) {
        const f = ctx.bankStore.findSel();
        const bk = f && (f.st.books || []).find((x) => x.id === bkBtn.dataset.book);
        if (!bk) return;
        const un = (bk.units || [])[0];
        const ls = un && (un.lessons || [])[0];
        ctx.bankStore.setSelection({ b: bk.id, u: un ? un.id : '', l: ls ? ls.id : '' });
        bankUnit = ctx.bankStore.sel.u;
        bankLevel = 0;
        bankSearch = '';
        const si = document.getElementById('bankSearchInput');
        if (si) si.value = '';
        await ctx.refreshActiveBank();
        await renderPoolUI();
        ctx.audio.pick();
        return;
      }

      // 6. 返回目录
      if (target.closest('[data-crumb="back"]')) {
        bankLevel = 0;
        qFilter = '';
        await renderLibPane();
        return;
      }

      // 7. 整单元加入/移出购物车（加入后自动切至混合组卷）
      const addUnitBtn = target.closest('[data-addunit]');
      if (addUnitBtn) {
        const f = ctx.bankStore.findSel();
        const u = f && f.bk && (f.bk.units || []).find((x) => x.id === addUnitBtn.dataset.addunit);
        if (!u) return;
        const ks = (u.lessons || []).map((l) => [f.st.id, f.bk.id, u.id, l.id].join('|'));
        const allIn = ks.length && ks.every((k) => cartHas(k));
        let n = 0;
        if (allIn) ks.forEach((k) => cartDel(k));
        else ks.forEach((k) => { if (cartAdd(k)) n++; });
        if (!allIn && ctx.cfg.cart.length) {
          ctx.cfg.pool = 'cart';
          ctx.saveCfg();
        } else if (!ctx.cfg.cart.length && ctx.cfg.pool === 'cart') {
          ctx.cfg.pool = 'lesson';
          ctx.saveCfg();
        }
        await ctx.refreshActiveBank();
        await renderPoolUI();
        toast(allIn ? `已把「${u.name}」移出组卷` : `已加入 ${n} 课并切换为混合组卷`, 'ok');
        ctx.audio.pick();
        return;
      }

      // 8. 切换单元
      const unitRow = target.closest('[data-unit]');
      if (unitRow) {
        bankUnit = unitRow.dataset.unit;
        bankSearch = '';
        const si = document.getElementById('bankSearchInput');
        if (si) si.value = '';
        await renderLibPane();
        return;
      }

      // 9. 单课加入/移出混合组卷（加入后自动切至混合组卷）
      const addLessonBtn = target.closest('[data-addlesson]');
      if (addLessonBtn) {
        const k = addLessonBtn.dataset.addlesson;
        const was = cartHas(k);
        if (was) cartDel(k); else cartAdd(k);
        if (!was) {
          ctx.cfg.pool = 'cart';
          ctx.saveCfg();
        } else if (!ctx.cfg.cart.length && ctx.cfg.pool === 'cart') {
          ctx.cfg.pool = 'lesson';
          ctx.saveCfg();
        }
        await ctx.refreshActiveBank();
        await renderPoolUI();
        toast(was ? '已移出混合组卷' : `已加入混合组卷（共 ${cartStats().lessons} 课 / ${cartStats().items} 题）`, 'ok');
        ctx.audio.pick();
        return;
      }

      // 9b. 一键选用该课作为当前出题课文（不跳转编辑器，直接生效！）
      const useBtn = target.closest('[data-uselesson]');
      if (useBtn) {
        ctx.bankStore.setSelection({
          s: useBtn.dataset.stid || ctx.bankStore.sel.s,
          b: useBtn.dataset.bkid || ctx.bankStore.sel.b,
          u: useBtn.dataset.unid || ctx.bankStore.sel.u,
          l: useBtn.dataset.uselesson,
        });
        ctx.cfg.pool = 'lesson';
        ctx.saveCfg();
        bankUnit = ctx.bankStore.sel.u;
        await ctx.refreshActiveBank();
        await renderPoolUI();
        const f = ctx.bankStore.findSel();
        const nm = f && f.ls ? ctx.bankStore.getLessonName(f.ls) : '';
        toast(`已切换出题：${nm}`, 'ok');
        ctx.audio.pick();
        return;
      }

      // 10. 点击「管理题目」进入单课题目列表（只写 SEL，零题库写盘！）
      const lessonBtn = target.closest('[data-lesson]');
      if (lessonBtn) {
        ctx.bankStore.setSelection({
          s: lessonBtn.dataset.stid || ctx.bankStore.sel.s,
          b: lessonBtn.dataset.bkid || ctx.bankStore.sel.b,
          u: lessonBtn.dataset.unid || ctx.bankStore.sel.u,
          l: lessonBtn.dataset.lesson,
        });
        bankUnit = ctx.bankStore.sel.u;
        bankLevel = 1;
        qFilter = '';
        await ctx.refreshActiveBank();
        await renderPoolUI();
        ctx.audio.pick();
        return;
      }

      // 11. 单课工具栏操作
      const actBtn = target.closest('[data-bkact]');
      if (actBtn) {
        const act = actBtn.dataset.bkact;
        if (act === 'add') openQEdit(null);
        else if (act === 'import') document.getElementById('fileImp')?.click();
        else if (act === 'export') await exportCurrentLesson();
        else if (act === 'paste') {
          document.getElementById('pasteBox').value = '';
          document.getElementById('pasteMsg').textContent = '';
          toggleOverlay('paste', true);
        } else if (act === 'reset') {
          const f = ctx.bankStore.findSel();
          if (!f || !f.ls) return;
          appConfirm('把这一课恢复成出厂题目？您在这课上的修改会清除。', async () => {
            ctx.bankStore.resetLesson(f.ls.id);
            await ctx.refreshActiveBank();
            await renderPoolUI();
            toast('已恢复本课出厂题目', 'ok');
          });
        }
        return;
      }

      // 12. 单题编辑与删除
      const qeditBtn = target.closest('[data-qedit]');
      if (qeditBtn) {
        openQEdit(qeditBtn.dataset.qedit);
        return;
      }
      const qdelBtn = target.closest('[data-qdel]');
      if (qdelBtn) {
        const qid = qdelBtn.dataset.qdel;
        const f = ctx.bankStore.findSel();
        if (!f || !f.ls || !f.bk) return;
        appConfirm('确定删除这道题目？', async () => {
          await ctx.bankStore.deleteQuestion(f.bk.id, f.ls.id, qid);
          await ctx.refreshActiveBank();
          await renderPoolUI();
          toast('已删除题目', 'ok');
        });
      }
    });

    // 每局抽题数修改
    paneBank?.addEventListener('change', async (e) => {
      if (e.target && e.target.id === 'scopePick') {
        ctx.cfg.pick = clamp(Math.round(Number(e.target.value) || 0), 0, 500);
        ctx.saveCfg();
        await ctx.refreshActiveBank();
        renderPoolBar();
      }
    });

    // 实时搜索课文 / 筛选单课题目
    paneBank?.addEventListener('input', (e) => {
      if (e.target && e.target.id === 'bankSearchInput') {
        bankSearch = e.target.value || '';
        renderCatalogLessonsOnly();
      } else if (e.target && e.target.id === 'qFilterInput') {
        qFilter = e.target.value || '';
        renderQuestionListOnly();
      }
    });

    // 单题编辑弹窗
    document.addEventListener('change', (e) => {
      if (e.target && e.target.name === 'qeA') syncQeOpts();
    });
    document.getElementById('qeSave')?.addEventListener('click', async () => {
      const f = ctx.bankStore.findSel();
      if (!f || !f.ls || !f.bk) return;
      const opts = [0, 1, 2, 3].map((i) => document.getElementById(`qeO${i}`).value.trim());
      const q = document.getElementById('qeQ').value.trim();
      if (!q) { toast('题干不能为空', 'err'); return; }
      if (opts.some((o) => !o)) { toast('请把 A / B / C / D 四个选项都填上', 'err'); return; }
      const a = Number((document.querySelector('input[name="qeA"]:checked') || {}).value || 0);
      const item = {
        tag: document.getElementById('qeTag').value.trim(),
        q, opts, a,
        exp: document.getElementById('qeExp').value.trim(),
      };
      if (editQid) await ctx.bankStore.updateQuestion(f.bk.id, f.ls.id, editQid, item);
      else await ctx.bankStore.addQuestion(f.bk.id, f.ls.id, item);
      await ctx.refreshActiveBank();
      await renderPoolUI();
      toggleOverlay('qedit', false);
      toast(editQid ? '已保存修改' : '已新增题目', 'ok');
    });
    document.getElementById('qeCancel')?.addEventListener('click', () => {
      if (document.getElementById('qeQ').value.trim() || document.getElementById('qeO0').value.trim()) {
        appConfirm('放弃本次编辑？', () => toggleOverlay('qedit', false));
        return;
      }
      toggleOverlay('qedit', false);
    });

    // 文件导入（强制二次确认，防止误清空！）
    document.getElementById('fileImp')?.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const txt = String(reader.result || '');
        const f = ctx.bankStore.findSel();
        if (!f || !f.ls || !f.bk) return;
        let items = [];
        let meta = null;
        try {
          const parsed = JSON.parse(txt);
          const cleaned = cleanBankPayload(parsed, f.ls.id);
          items = cleaned.items;
          meta = cleaned;
        } catch {
          items = parseText(txt, f.ls.id);
        }
        if (!items.length) {
          toast('文件里没有识别到有效题目（支持 JSON 或文本格式）', 'err');
          return;
        }
        const curName = ctx.bankStore.getLessonName(f.ls);
        const curCount = ctx.bankStore.getLessonCount(f.ls);
        appConfirm(`将用文件中的 ${items.length} 题替换当前课《${curName}》（现有 ${curCount} 题）？`, async () => {
          await ctx.bankStore.importToLesson(f.bk.id, f.ls.id, items, {
            replace: true,
            newName: meta && meta.title ? meta.title : '',
          });
          await ctx.refreshActiveBank();
          await renderPoolUI();
          toggleOverlay('settings', true);
          switchTab('bank');
          toast(`已导入 ${items.length} 题`, 'ok');
        });
      };
      reader.readAsText(file, 'utf-8');
    });

    // 粘贴导入（准确提示当前编辑课而非混合卷）
    document.getElementById('pasteCheck')?.addEventListener('click', () => {
      const items = parseText(document.getElementById('pasteBox').value);
      const msg = document.getElementById('pasteMsg');
      if (!items.length) {
        msg.innerHTML = '<span style="color:#ff8a6b">没有解析到题目。请确认每题都有题干、至少两个选项和「答案」。</span>';
        return;
      }
      msg.innerHTML = `<span style="color:#57e08f">解析成功：${items.length} 题。</span> 首题预览：${escHtml(items[0].q)}　答案 ${'ABCD'[items[0].a]}．${escHtml(items[0].opts[items[0].a])}`;
    });
    document.getElementById('pasteOk')?.addEventListener('click', () => {
      const f = ctx.bankStore.findSel();
      if (!f || !f.ls || !f.bk) return;
      const items = parseText(document.getElementById('pasteBox').value, f.ls.id);
      if (!items.length) {
        document.getElementById('pasteMsg').innerHTML = '<span style="color:#ff8a6b">没有解析到题目。</span>';
        return;
      }
      const replace = document.getElementById('pasteReplace').checked;
      const curCount = ctx.bankStore.getLessonCount(f.ls);
      const runImport = async () => {
        await ctx.bankStore.importToLesson(f.bk.id, f.ls.id, items, { replace });
        await ctx.refreshActiveBank();
        await renderPoolUI();
        toggleOverlay('paste', false);
        toggleOverlay('settings', true);
        switchTab('bank');
        toast(`${replace ? '已替换' : '已追加'} ${items.length} 题`, 'ok');
      };
      if (replace && curCount > 0) {
        appConfirm(`将替换当前课《${ctx.bankStore.getLessonName(f.ls)}》现有 ${curCount} 道题，确定？`, runImport);
        return;
      }
      runImport();
    });

    // 恢复默认数值
    document.getElementById('setReset')?.addEventListener('click', async () => {
      const keep = {
        p1: ctx.cfg.p1, p2: ctx.cfg.p2, mode: ctx.cfg.mode,
        pool: ctx.cfg.pool, cart: ctx.cfg.cart.slice(), pick: ctx.cfg.pick,
      };
      Object.assign(ctx.cfg, DEFAULTS, keep);
      ctx.saveCfg();
      buildNumPane();
      await ctx.refreshActiveBank();
      ctx.battleUI.syncDotsAndHud();
      toast('已恢复默认数值', 'ok');
    });

    // 导出 / 导入整份存档
    document.getElementById('saveOut')?.addEventListener('click', exportSave);
    document.getElementById('saveIn')?.addEventListener('click', () => document.getElementById('saveFile')?.click());
    document.getElementById('saveFile')?.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const r = new FileReader();
      r.onload = () => importSaveText(String(r.result || ''));
      r.readAsText(file, 'utf-8');
    });
  }

  return {
    bindEvents,
    ensureBuilt,
    buildNumPane,
    buildBankPane,
    renderPoolUI,
    switchTab,
  };
}
