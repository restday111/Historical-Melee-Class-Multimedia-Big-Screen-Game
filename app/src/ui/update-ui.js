/**
 * 历史大乱斗 · 在线增量热更新 UI 控制器
 *
 * 特性：
 *   1. 启动后延迟后台静默检测（仅桌面端可用，断网/超时零报错、零打扰）；
 *   2. 发现新版或本地缺失资源时点亮首页右上角「更新」微光红点并轻 Toast，不强弹打断上课；
 *   3. 防误回滚保护：本地含未发布改动或高于云端版本时自动识别为「本地领先」，绝不误覆盖或删新皮肤；
 *   4. 清晰展示分类统计（图片 / 音效 / 题库 / 代码）、加速节点与实时进度条；
 *   5. 下载中可安全取消（不破坏任何本地文件）；更新完成后清缓存一键重启即刻生效。
 */

import { APP_VERSION } from '../core/constants.js';
import { toast, toggleOverlay } from './modals.js';

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (v) => (v < 10 ? '0' : '') + v;
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  } catch {
    return '';
  }
}

function formatShortDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (v) => (v < 10 ? '0' : '') + v;
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  } catch {
    return '';
  }
}

function formatCategoryChips(cats) {
  if (!cats || typeof cats !== 'object') return [];
  const chips = [];
  if (cats.images > 0) chips.push(`画面/贴图 ${cats.images} 项`);
  if (cats.audio > 0) chips.push(`音效/配乐 ${cats.audio} 项`);
  if (cats.bank > 0) chips.push(`题库 ${cats.bank} 份`);
  if (cats.code > 0) chips.push(`功能优化 ${cats.code} 项`);
  return chips;
}

function sectionTone(title) {
  const t = String(title || '');
  if (/皮肤|立绘|外观|新装|典藏/.test(t)) return { tone: 'gold', tag: 'NEW' };
  if (/大招|动画|特效|音效|配乐|分镜/.test(t)) return { tone: 'ember', tag: 'VFX' };
  if (/英雄|角色|平衡|技能|玩法|战斗/.test(t)) return { tone: 'jade', tag: 'PLAY' };
  if (/题库|课程|题目/.test(t)) return { tone: 'sky', tag: 'QUIZ' };
  return { tone: 'slate', tag: 'OPT' };
}

/**
 * 将纯文本更新日志解析为结构化分组（兼容旧版纯段落与新版【分组】+ 列表格式）
 */
function parseReleaseNotes(rawText) {
  const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!text) return [];
  const lines = text.split('\n').map((s) => s.trim()).filter(Boolean);
  const sections = [];
  let cur = null;

  const ensureSection = (title) => {
    cur = { title, items: [] };
    sections.push(cur);
    return cur;
  };

  for (const line of lines) {
    const headerMatch = line.match(/^【([^】]+)】\s*(.*)$/);
    if (headerMatch) {
      ensureSection(headerMatch[1].trim());
      const trailing = headerMatch[2].trim();
      if (trailing) cur.items.push(trailing);
      continue;
    }
    const bulletMatch = line.match(/^(?:[-•·*▪▸]|\d+[.、)])\s*(.+)$/);
    if (bulletMatch) {
      if (!cur) ensureSection('更新亮点');
      cur.items.push(bulletMatch[1].trim());
      continue;
    }
    if (!cur) {
      // 兼容老版本单行长句：按分号或句号拆条
      const parts = line.split(/[；;]/).map((s) => s.trim()).filter(Boolean);
      ensureSection('更新亮点');
      for (const part of parts) cur.items.push(part);
    } else {
      cur.items.push(line);
    }
  }

  return sections.filter((sec) => sec.items.length > 0);
}

/** 安全构建富排版更新亮点 DOM（无 innerHTML） */
function renderRichNotes(container, rawText) {
  container.textContent = '';
  const sections = parseReleaseNotes(rawText);
  if (!sections.length) return 0;

  let totalItems = 0;
  for (const sec of sections) {
    const { tone, tag } = sectionTone(sec.title);
    const box = document.createElement('div');
    box.className = `upd-sec upd-sec--${tone}`;

    const head = document.createElement('div');
    head.className = 'upd-sec-head';

    const tagEl = document.createElement('span');
    tagEl.className = 'upd-sec-tag';
    tagEl.textContent = tag;

    const titleEl = document.createElement('span');
    titleEl.className = 'upd-sec-title';
    titleEl.textContent = sec.title;

    head.appendChild(tagEl);
    head.appendChild(titleEl);
    box.appendChild(head);

    const ul = document.createElement('ul');
    ul.className = 'upd-sec-list';
    for (const item of sec.items) {
      totalItems += 1;
      const li = document.createElement('li');
      const colonIdx = item.search(/[：:]/);
      if (colonIdx > 0 && colonIdx <= 26) {
        const keySpan = document.createElement('strong');
        keySpan.className = 'upd-item-key';
        keySpan.textContent = item.slice(0, colonIdx);
        const sepSpan = document.createElement('span');
        sepSpan.className = 'upd-item-sep';
        sepSpan.textContent = '：';
        const valSpan = document.createElement('span');
        valSpan.className = 'upd-item-desc';
        valSpan.textContent = item.slice(colonIdx + 1).trim();
        li.appendChild(keySpan);
        li.appendChild(sepSpan);
        li.appendChild(valSpan);
      } else {
        const valSpan = document.createElement('span');
        valSpan.className = 'upd-item-desc';
        valSpan.textContent = item;
        li.appendChild(valSpan);
      }
      ul.appendChild(li);
    }
    box.appendChild(ul);
    container.appendChild(box);
  }
  return totalItems;
}

function renderStatsChips(container, chips) {
  container.textContent = '';
  if (!chips || !chips.length) {
    container.style.display = 'none';
    return;
  }
  container.style.display = '';
  for (const ch of chips) {
    const span = document.createElement('span');
    span.className = `upd-chip${ch.accent ? ' accent' : ''}`;
    span.textContent = ch.text;
    container.appendChild(span);
  }
}

function renderVersionBar(container, { curVer, remVer, remBuild, releasedAt, hasNewer }) {
  container.textContent = '';
  const curPill = document.createElement('span');
  curPill.className = 'upd-ver-pill';
  curPill.textContent = `当前 v${curVer}`;
  container.appendChild(curPill);

  if (remVer && hasNewer) {
    const arrow = document.createElement('span');
    arrow.className = 'upd-ver-arrow';
    arrow.textContent = '→';
    container.appendChild(arrow);

    const newPill = document.createElement('span');
    newPill.className = 'upd-ver-pill new';
    newPill.textContent = `最新 v${remVer}${remBuild}`;
    container.appendChild(newPill);
  } else if (remBuild) {
    const bPill = document.createElement('span');
    bPill.className = 'upd-ver-meta-txt';
    bPill.textContent = `构建${remBuild}`;
    container.appendChild(bPill);
  }

  const dt = formatShortDate(releasedAt);
  if (dt) {
    const dtEl = document.createElement('span');
    dtEl.className = 'upd-ver-meta-txt';
    dtEl.textContent = `· ${dt} 发布`;
    container.appendChild(dtEl);
  }
}

export function createUpdateUI() {
  const api = window.portableAPI;
  const supported = !!(api && typeof api.checkUpdate === 'function' && typeof api.applyUpdate === 'function');

  // idle | checking | available | repair-available | local-ahead | up-to-date | runtime-upgrade | downloading | installing | done | error
  let state = 'idle';
  let lastInfo = null;
  let unsubProgress = null;
  let checkPromise = null;

  const $ = (id) => document.getElementById(id);

  function setDotVisible(on, title) {
    const dot = $('updateDot');
    const btn = $('openUpdate');
    if (dot) dot.classList.toggle('on', !!on);
    if (btn) {
      btn.classList.toggle('has-update', !!on);
      btn.title = title || (on ? '发现新版本，点击查看更新内容' : '检查在线增量更新');
    }
  }

  function showNotes(titleText, compact = false) {
    const notesWrap = $('updNotesWrap');
    const notesEl = $('updNotes');
    const notesTitle = $('updNotesTitle');
    const notesSub = $('updNotesSub');
    if (!notesWrap || !notesEl) return false;
    const raw = lastInfo && lastInfo.notes;
    if (!raw || !String(raw).trim()) {
      notesWrap.style.display = 'none';
      return false;
    }
    const count = renderRichNotes(notesEl, raw);
    if (!count) {
      notesWrap.style.display = 'none';
      return false;
    }
    notesWrap.style.display = '';
    notesWrap.classList.toggle('compact', !!compact);
    if (notesTitle) notesTitle.textContent = titleText || '本次更新亮点';
    if (notesSub) {
      const dt = formatDate(lastInfo && lastInfo.releasedAt);
      notesSub.textContent = dt ? `共 ${count} 项更新 · ${dt}` : `共 ${count} 项更新`;
    }
    return true;
  }

  function renderModal(progress = null) {
    const headingEl = $('updHeading');
    const verEl = $('updVerMeta');
    const badgeEl = $('updBadge');
    const msgEl = $('updMsg');
    const notesWrap = $('updNotesWrap');
    const statsEl = $('updStats');
    const progWrap = $('updProgWrap');
    const progFill = $('updProgFill');
    const progText = $('updProgText');
    const progFile = $('updProgFile');
    const btnPrimary = $('updPrimaryBtn');
    const btnSecondary = $('updSecondaryBtn');
    const closeBtn = $('updCloseBtn');

    if (!msgEl) return;

    const curVer = (lastInfo && lastInfo.currentVersion) || APP_VERSION;
    const remVer = (lastInfo && lastInfo.remoteVersion) || '';
    const remBuild = (lastInfo && lastInfo.build > 0) ? ` #${lastInfo.build}` : '';
    const hasNewer = !!(remVer && (remVer !== curVer || state === 'available' || state === 'runtime-upgrade'));

    if (verEl) {
      renderVersionBar(verEl, {
        curVer,
        remVer,
        remBuild,
        releasedAt: lastInfo && lastInfo.releasedAt,
        hasNewer,
      });
    }

    if (notesWrap) {
      notesWrap.style.display = 'none';
      notesWrap.classList.remove('compact');
    }
    if (statsEl) statsEl.style.display = 'none';
    if (progWrap) progWrap.style.display = 'none';
    if (closeBtn) closeBtn.disabled = (state === 'installing');
    if (headingEl) headingEl.textContent = '版本更新公告';

    if (!supported) {
      if (badgeEl) { badgeEl.textContent = '仅桌面版'; badgeEl.className = 'upd-badge'; }
      msgEl.textContent = '当前在普通浏览器中运行，仅桌面便携版支持一键在线增量更新。';
      if (btnPrimary) { btnPrimary.style.display = 'none'; }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '关闭'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'checking') {
      if (badgeEl) { badgeEl.textContent = '检测中'; badgeEl.className = 'upd-badge checking'; }
      msgEl.textContent = '正在连接云端检查最新版本与更新公告，请稍候…';
      if (btnPrimary) { btnPrimary.style.display = 'none'; }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '关闭'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'up-to-date') {
      if (headingEl) headingEl.textContent = `v${remVer || curVer} 版本更新公告`;
      if (badgeEl) { badgeEl.textContent = '已是最新'; badgeEl.className = 'upd-badge ok'; }
      msgEl.textContent = '当前已是最新版本，所有角色皮肤、大招特效与题库均已同步到位。';
      showNotes(`v${remVer || curVer} 已包含以下内容`, false);
      if (btnPrimary) {
        btnPrimary.style.display = '';
        btnPrimary.textContent = '重新检查';
        btnPrimary.disabled = false;
      }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '关闭'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'local-ahead') {
      if (badgeEl) { badgeEl.textContent = '本地领先'; badgeEl.className = 'upd-badge ok'; }
      const extra = (lastInfo && lastInfo.localExtraCount) || 0;
      const mod = (lastInfo && lastInfo.localModifiedCount) || 0;
      const miss = (lastInfo && lastInfo.missingCount) || 0;
      msgEl.textContent = `当前本地版本（v${curVer}）包含尚未发布的新内容，已自动开启防覆盖保护。`;
      showNotes(`线上最新 v${remVer || curVer} 更新内容`, true);
      const chips = [];
      if (extra > 0) chips.push({ text: `本地新增 ${extra} 个文件`, accent: true });
      if (mod > 0) chips.push({ text: `本地修改 ${mod} 个文件` });
      if (miss > 0) chips.push({ text: `可补全 ${miss} 个缺失资源`, accent: true });
      if (statsEl) renderStatsChips(statsEl, chips);
      if (btnPrimary) {
        btnPrimary.style.display = '';
        btnPrimary.textContent = miss > 0 ? `补全缺失资源 (${miss} 个)` : '重新检查';
        btnPrimary.disabled = false;
      }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '关闭'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'repair-available') {
      if (badgeEl) { badgeEl.textContent = '资源待补全'; badgeEl.className = 'upd-badge warn'; }
      const miss = (lastInfo && lastInfo.missingCount) || (lastInfo && lastInfo.downloadCount) || 0;
      msgEl.textContent = `检测到本地缺少 ${miss} 个游戏素材（可能是皮肤立绘或音效），一键补全即可恢复完整体验。`;
      showNotes(`v${remVer || curVer} 更新亮点`, true);
      const chips = [
        { text: `待补全 ${miss} 项（${formatBytes(lastInfo && lastInfo.downloadBytes)}）`, accent: true },
        ...formatCategoryChips(lastInfo && lastInfo.downloadCategories).map((text) => ({ text })),
      ];
      if (statsEl) renderStatsChips(statsEl, chips);
      if (btnPrimary) {
        btnPrimary.style.display = '';
        btnPrimary.textContent = `立即补全 (${formatBytes(lastInfo && lastInfo.downloadBytes)})`;
        btnPrimary.disabled = false;
      }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '稍后再说'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'runtime-upgrade') {
      if (headingEl) headingEl.textContent = `发现大版本 v${remVer}`;
      if (badgeEl) { badgeEl.textContent = '需更新完整包'; badgeEl.className = 'upd-badge warn'; }
      msgEl.textContent = `新版本 v${remVer} 升级了底层运行内核，请获取最新完整包覆盖安装（保留「存档」文件夹即可）。`;
      showNotes(`v${remVer} 更新亮点`, false);
      if (btnPrimary) { btnPrimary.style.display = 'none'; }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '知道了'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'available') {
      if (headingEl) headingEl.textContent = `发现新版本 v${remVer}`;
      if (badgeEl) { badgeEl.textContent = '新版本'; badgeEl.className = 'upd-badge hot'; }
      msgEl.textContent = '本次为轻量增量更新，只下载新增与调整内容，升级后立即畅玩全部新内容。';
      showNotes(`v${remVer} 更新亮点`, false);
      const chips = [
        { text: `更新包 ${formatBytes(lastInfo.downloadBytes)}`, accent: true },
        ...formatCategoryChips(lastInfo.downloadCategories).map((text) => ({ text })),
      ];
      if (lastInfo.deleteCount > 0) chips.push({ text: `自动清理 ${lastInfo.deleteCount} 项旧素材` });
      if (statsEl) renderStatsChips(statsEl, chips);
      if (btnPrimary) {
        btnPrimary.style.display = '';
        btnPrimary.textContent = `立即更新 (${formatBytes(lastInfo.downloadBytes)})`;
        btnPrimary.disabled = false;
      }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '稍后再说'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'downloading' || state === 'installing') {
      const pct = Math.max(0, Math.min(100, (progress && progress.percent) || (state === 'installing' ? 96 : 0)));
      if (headingEl) headingEl.textContent = remVer ? `正在升级至 v${remVer}` : '正在更新游戏';
      if (badgeEl) {
        badgeEl.textContent = state === 'installing' ? '正在应用' : `下载中 ${pct}%`;
        badgeEl.className = 'upd-badge checking';
      }
      msgEl.textContent = state === 'installing'
        ? '全部素材已下载并校验通过，正在写入游戏目录，请稍候片刻勿关闭窗口…'
        : '正在高速下载本次更新素材，下载完成后一键重启即可体验以下新内容：';
      showNotes(remVer ? `v${remVer} 更新亮点` : '本次更新亮点', true);
      if (progWrap) progWrap.style.display = '';
      if (progFill) progFill.style.width = `${pct}%`;
      if (progText) {
        const doneF = (progress && progress.doneFiles) || 0;
        const totF = (progress && progress.totalFiles) || (lastInfo && lastInfo.downloadCount) || 0;
        const doneB = (progress && progress.doneBytes) || 0;
        const totB = (progress && progress.totalBytes) || (lastInfo && lastInfo.downloadBytes) || 0;
        progText.textContent = `${pct}% · ${doneF} / ${totF} 项（${formatBytes(doneB)} / ${formatBytes(totB)}）`;
      }
      if (progFile) {
        const rawFile = (progress && progress.currentFile) || '正在连接节点…';
        progFile.textContent = rawFile.split('/').slice(-2).join('/');
      }
      if (btnPrimary) { btnPrimary.style.display = 'none'; }
      if (btnSecondary) {
        btnSecondary.style.display = '';
        btnSecondary.textContent = '取消更新';
        btnSecondary.disabled = (state === 'installing');
      }
      return;
    }

    if (state === 'done') {
      const v = (lastInfo && lastInfo.version) || remVer || curVer;
      if (headingEl) headingEl.textContent = `已升级至 v${v}`;
      if (badgeEl) { badgeEl.textContent = '更新完成'; badgeEl.className = 'upd-badge ok'; }
      msgEl.textContent = '更新已全部就绪！点击下方「立即重启生效」即可体验全部新内容，存档完整保留。';
      showNotes(`v${v} 已就绪的新内容`, true);
      if (progWrap) progWrap.style.display = '';
      if (progFill) progFill.style.width = '100%';
      if (progText) progText.textContent = '100% · 全部更新校验完成';
      if (progFile) progFile.textContent = '准备就绪';
      if (btnPrimary) {
        btnPrimary.style.display = '';
        btnPrimary.textContent = '立即重启生效';
        btnPrimary.disabled = false;
      }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '稍后重启'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'error') {
      if (badgeEl) { badgeEl.textContent = '暂未联网'; badgeEl.className = 'upd-badge warn'; }
      const errTxt = (lastInfo && lastInfo.error) || '当前未联网或云端节点暂不可用';
      msgEl.textContent = `${errTxt}。本游戏支持完全离线游玩，不影响正常对战。`;
      if (btnPrimary) {
        btnPrimary.style.display = '';
        btnPrimary.textContent = '重试检查';
        btnPrimary.disabled = false;
      }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '关闭'; btnSecondary.disabled = false; }
      return;
    }

    // idle
    if (badgeEl) { badgeEl.textContent = '在线增量'; badgeEl.className = 'upd-badge'; }
    msgEl.textContent = '点击「检查更新」查看最新版本亮点与更新内容，仅同步变动素材。';
    if (btnPrimary) { btnPrimary.style.display = ''; btnPrimary.textContent = '检查更新'; btnPrimary.disabled = false; }
    if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '关闭'; btnSecondary.disabled = false; }
  }

  async function check({ silent = false } = {}) {
    if (!supported) {
      if (!silent) {
        renderModal();
        toggleOverlay('updateModal', true);
      }
      return null;
    }
    if (state === 'downloading' || state === 'installing') return null;

    if (checkPromise) {
      if (!silent) renderModal();
      const res = await checkPromise;
      if (!silent) renderModal();
      return res;
    }

    state = 'checking';
    if (!silent) renderModal();

    checkPromise = (async () => {
      try {
        const res = await api.checkUpdate();
        if (!res || !res.ok) {
          lastInfo = res || { currentVersion: APP_VERSION, error: '无法连接更新服务器' };
          state = 'error';
          return res;
        }

        if (res.skipped) {
          state = 'idle';
          return res;
        }

        lastInfo = res;
        if (res.status === 'runtime-upgrade') {
          state = 'runtime-upgrade';
          setDotVisible(true, `发现大版本 v${res.remoteVersion}，需要更新完整包`);
          if (silent) {
            toast(`发现新版本 v${res.remoteVersion}，点击右上角「更新」查看详情`);
          }
        } else if (res.status === 'repair-available') {
          state = 'repair-available';
          setDotVisible(true, `检测到本地缺失 ${res.missingCount} 个资源文件，点击一键补全`);
          if (silent) {
            toast(`检测到本地缺失 ${res.missingCount} 个资源文件，点右上角「更新」一键补全`);
          }
        } else if (res.status === 'local-ahead') {
          state = 'local-ahead';
          setDotVisible(false, '本地包含未发布改动（已自动开启防回滚保护）');
        } else if (res.hasUpdate) {
          state = 'available';
          setDotVisible(true, `发现新版本 v${res.remoteVersion}（仅需下载 ${formatBytes(res.downloadBytes)}）`);
          if (silent) {
            toast(`发现新版本 v${res.remoteVersion}（约 ${formatBytes(res.downloadBytes)}），点右上角「更新」一键升级`);
          }
        } else {
          state = 'up-to-date';
          setDotVisible(false);
        }
        return res;
      } finally {
        checkPromise = null;
      }
    })();

    const res = await checkPromise;
    if (!silent || document.getElementById('updateModal')?.classList.contains('show')) {
      renderModal();
    }
    return res;
  }

  async function startDownload(modeOverride = null) {
    if (!supported || state === 'downloading' || state === 'installing') return;
    const prevState = state;
    state = 'downloading';
    renderModal({
      percent: 0,
      doneFiles: 0,
      totalFiles: lastInfo ? lastInfo.downloadCount : 0,
      doneBytes: 0,
      totalBytes: lastInfo ? lastInfo.downloadBytes : 0,
      currentFile: '正在建立连接…',
    });

    if (unsubProgress) { unsubProgress(); unsubProgress = null; }
    unsubProgress = api.onUpdateProgress((prog) => {
      if (!prog) return;
      if (prog.phase === 'installing') state = 'installing';
      else if (prog.phase === 'downloading') state = 'downloading';
      renderModal(prog);
    });

    const opts = modeOverride ? { mode: modeOverride } : null;
    const res = await api.applyUpdate(opts);
    if (unsubProgress) { unsubProgress(); unsubProgress = null; }

    if (res && res.ok) {
      if (res.needsRestart) {
        lastInfo = { ...(lastInfo || {}), ...res };
        state = 'done';
        setDotVisible(false);
      } else {
        state = res.status || 'up-to-date';
        setDotVisible(false);
      }
      renderModal();
    } else {
      lastInfo = { ...(lastInfo || {}), error: (res && res.error) || '更新失败' };
      state = (res && res.status === 'cancelled') ? prevState : 'error';
      if (res && res.status === 'cancelled') toast('已取消更新');
      renderModal();
    }
  }

  function openModal() {
    toggleOverlay('updateModal', true);
    renderModal();
    if (state === 'idle' || state === 'error') {
      check({ silent: false });
    }
  }

  function closeModal() {
    if (state === 'installing') return;
    toggleOverlay('updateModal', false);
  }

  function bindEvents() {
    $('openUpdate')?.addEventListener('click', () => openModal());
    $('setCheckUpdate')?.addEventListener('click', () => {
      toggleOverlay('settings', false);
      openModal();
      if (state === 'up-to-date' || state === 'local-ahead') check({ silent: false });
    });
    $('updCloseBtn')?.addEventListener('click', () => closeModal());

    $('updPrimaryBtn')?.addEventListener('click', () => {
      if (state === 'available') {
        startDownload('upgrade');
      } else if (state === 'repair-available') {
        startDownload('repair');
      } else if (state === 'local-ahead' && lastInfo && lastInfo.missingCount > 0) {
        startDownload('repair');
      } else if (state === 'done') {
        if (api && typeof api.relaunch === 'function') api.relaunch();
      } else {
        check({ silent: false });
      }
    });

    $('updSecondaryBtn')?.addEventListener('click', () => {
      if (state === 'downloading') {
        if (api && typeof api.cancelUpdate === 'function') api.cancelUpdate();
      } else {
        closeModal();
      }
    });
  }

  function scheduleSilentCheck() {
    if (!supported) return;
    setTimeout(() => {
      if (state === 'idle') {
        check({ silent: true }).catch(() => {});
      }
    }, 600);
  }

  return {
    bindEvents,
    openModal,
    closeModal,
    check,
    scheduleSilentCheck,
    isBusy: () => state === 'installing',
  };
}
