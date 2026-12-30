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

function formatCategorySummary(cats) {
  if (!cats || typeof cats !== 'object') return '';
  const segs = [];
  if (cats.images > 0) segs.push(`${cats.images} 张图片`);
  if (cats.audio > 0) segs.push(`${cats.audio} 段音效`);
  if (cats.bank > 0) segs.push(`${cats.bank} 份题库`);
  if (cats.code > 0) segs.push(`${cats.code} 份代码`);
  return segs.length ? `含 ${segs.join(' · ')}` : '';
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
      btn.title = title || (on ? '发现新版本，点击查看增量更新' : '检查在线增量更新');
    }
  }

  function renderModal(progress = null) {
    const verEl = $('updVerMeta');
    const badgeEl = $('updBadge');
    const msgEl = $('updMsg');
    const notesWrap = $('updNotesWrap');
    const notesEl = $('updNotes');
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
    const nodeTxt = (lastInfo && lastInfo.mirrorHost) ? ` · 节点 ${lastInfo.mirrorHost}` : '';

    if (verEl) {
      verEl.textContent = remVer && remVer !== curVer
        ? `当前 v${curVer}  →  最新 v${remVer}${remBuild}${nodeTxt}`
        : `当前版本 v${curVer}${remBuild}${nodeTxt}`;
    }

    if (notesWrap) notesWrap.style.display = 'none';
    if (statsEl) statsEl.style.display = 'none';
    if (progWrap) progWrap.style.display = 'none';
    if (closeBtn) closeBtn.disabled = (state === 'installing');

    if (!supported) {
      if (badgeEl) { badgeEl.textContent = '仅桌面版'; badgeEl.className = 'upd-badge'; }
      msgEl.textContent = '当前在普通浏览器中运行，仅便携桌面端支持一键在线增量更新。';
      if (btnPrimary) { btnPrimary.style.display = 'none'; }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '关闭'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'checking') {
      if (badgeEl) { badgeEl.textContent = '检测中'; badgeEl.className = 'upd-badge checking'; }
      msgEl.textContent = '正在向云端加速节点比对本地文件清单，请稍候…';
      if (btnPrimary) { btnPrimary.style.display = 'none'; }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '关闭'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'up-to-date') {
      if (badgeEl) { badgeEl.textContent = '已是最新'; badgeEl.className = 'upd-badge ok'; }
      const dt = formatDate(lastInfo && lastInfo.releasedAt);
      msgEl.textContent = `本地全部受控文件均与云端一致（v${remVer || curVer}${remBuild}${dt ? ` · 发布于 ${dt}` : ''}），无需下载。`;
      if (lastInfo && lastInfo.notes && notesWrap && notesEl) {
        notesWrap.style.display = '';
        notesEl.textContent = lastInfo.notes;
      }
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
      msgEl.textContent = `当前本地版本（v${curVer}）包含尚未发布的新改动或高于云端 v${remVer}${remBuild}，已自动开启防回滚保护，不会覆盖或删除您的新素材。`;
      if (statsEl) {
        statsEl.style.display = '';
        const segs = [];
        if (extra > 0) segs.push(`本地新增 ${extra} 个未发布文件`);
        if (mod > 0) segs.push(`本地改动 ${mod} 个文件`);
        if (miss > 0) segs.push(`缺失云端 ${miss} 个文件`);
        statsEl.textContent = segs.length ? segs.join(' · ') : '已保护本地内容';
      }
      if (btnPrimary) {
        btnPrimary.style.display = '';
        btnPrimary.textContent = miss > 0 ? `仅补全缺失 (${miss} 个)` : '重新检查';
        btnPrimary.disabled = false;
      }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '关闭'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'repair-available') {
      if (badgeEl) { badgeEl.textContent = '资源待补全'; badgeEl.className = 'upd-badge warn'; }
      const miss = (lastInfo && lastInfo.missingCount) || (lastInfo && lastInfo.downloadCount) || 0;
      msgEl.textContent = `检测到当前版本 v${remVer || curVer} 本地缺失 ${miss} 个资源文件（如皮肤立绘或音效），一键补全即可恢复正常，不会覆盖存档。`;
      if (statsEl) {
        statsEl.style.display = '';
        const catTxt = formatCategorySummary(lastInfo && lastInfo.downloadCategories);
        const parts = [`需补全 ${miss} 个文件（${formatBytes(lastInfo && lastInfo.downloadBytes)}）`];
        if (catTxt) parts.push(catTxt);
        statsEl.textContent = parts.join(' · ');
      }
      if (btnPrimary) {
        btnPrimary.style.display = '';
        btnPrimary.textContent = `立即补全资源 (${formatBytes(lastInfo && lastInfo.downloadBytes)})`;
        btnPrimary.disabled = false;
      }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '稍后再说'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'runtime-upgrade') {
      if (badgeEl) { badgeEl.textContent = '需完整包'; badgeEl.className = 'upd-badge warn'; }
      msgEl.textContent = `最新版本 v${remVer} 升级了底层 Electron 运行时（需 ${lastInfo.minRuntime} 及以上，当前为 ${lastInfo.electronVersion}），本次请向作者获取最新完整包覆盖（保留你的 存档 文件夹即可）。`;
      if (lastInfo && lastInfo.notes && notesWrap && notesEl) {
        notesWrap.style.display = '';
        notesEl.textContent = lastInfo.notes;
      }
      if (btnPrimary) { btnPrimary.style.display = 'none'; }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '知道了'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'available') {
      if (badgeEl) { badgeEl.textContent = '可增量更新'; badgeEl.className = 'upd-badge hot'; }
      const dt = formatDate(lastInfo && lastInfo.releasedAt);
      msgEl.textContent = `检测到新版本 v${remVer}${remBuild}${dt ? `（${dt}）` : ''}，仅需下载变动文件，您的 存档 / 战绩 / 自定义题库 将 100% 保留。`;
      if (lastInfo && lastInfo.notes && notesWrap && notesEl) {
        notesWrap.style.display = '';
        notesEl.textContent = lastInfo.notes;
      }
      if (statsEl) {
        statsEl.style.display = '';
        const catTxt = formatCategorySummary(lastInfo && lastInfo.downloadCategories);
        const parts = [`需下载 ${lastInfo.downloadCount} 个文件（${formatBytes(lastInfo.downloadBytes)}）`];
        if (catTxt) parts.push(catTxt);
        if (lastInfo.deleteCount > 0) parts.push(`清理 ${lastInfo.deleteCount} 个旧文件`);
        parts.push(`跳过 ${lastInfo.unchangedCount} 个未改动`);
        statsEl.textContent = parts.join(' · ');
      }
      if (btnPrimary) {
        btnPrimary.style.display = '';
        btnPrimary.textContent = `立即更新 (${formatBytes(lastInfo.downloadBytes)})`;
        btnPrimary.disabled = false;
      }
      if (btnSecondary) { btnSecondary.style.display = ''; btnSecondary.textContent = '稍后再说'; btnSecondary.disabled = false; }
      return;
    }

    if (state === 'downloading' || state === 'installing') {
      const pct = Math.max(0, Math.min(100, (progress && progress.percent) || (state === 'installing' ? 95 : 0)));
      if (badgeEl) {
        badgeEl.textContent = state === 'installing' ? '正在应用' : '下载中';
        badgeEl.className = 'upd-badge checking';
      }
      msgEl.textContent = state === 'installing'
        ? '全部文件已通过 SHA-256 完整性校验，正在原子替换并自检落盘完整性，请勿强关窗口…'
        : '正在通过加速节点增量下载变动文件并逐一校验完整性…';
      if (progWrap) progWrap.style.display = '';
      if (progFill) progFill.style.width = `${pct}%`;
      if (progText) {
        const doneF = (progress && progress.doneFiles) || 0;
        const totF = (progress && progress.totalFiles) || (lastInfo && lastInfo.downloadCount) || 0;
        const doneB = (progress && progress.doneBytes) || 0;
        const totB = (progress && progress.totalBytes) || (lastInfo && lastInfo.downloadBytes) || 0;
        const host = (progress && progress.mirrorHost) ? ` · ${progress.mirrorHost}` : '';
        progText.textContent = `${pct}%（${doneF} / ${totF} 文件 · ${formatBytes(doneB)} / ${formatBytes(totB)}${host}）`;
      }
      if (progFile) {
        progFile.textContent = (progress && progress.currentFile) || '准备连接…';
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
      if (badgeEl) { badgeEl.textContent = '更新完成'; badgeEl.className = 'upd-badge ok'; }
      const v = (lastInfo && lastInfo.version) || remVer || curVer;
      const catTxt = formatCategorySummary(lastInfo && lastInfo.categories);
      msgEl.textContent = `已成功升级至 v${v}${catTxt ? `（${catTxt}）` : ''}！点击下方按钮立即重启游戏即可生效（已自动清理缓存，存档完整保留）。`;
      if (progWrap) progWrap.style.display = '';
      if (progFill) progFill.style.width = '100%';
      if (progText) progText.textContent = '100% · 全部文件校验替换与落盘自检通过';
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
      if (badgeEl) { badgeEl.textContent = '连接失败'; badgeEl.className = 'upd-badge warn'; }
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
    msgEl.textContent = '点击下方按钮检查云端最新版本，只下载有变动的文件。';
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
