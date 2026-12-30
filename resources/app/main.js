'use strict';
/**
 * 历史大乱斗 v0.4.0 · 现代高稳 Electron 主进程
 *
 * 核心升级：
 *   1. 完整独立 Chromium 内核 + 自定义 app:// 协议异步读取本地资源：
 *      彻底杜绝外部浏览器代理/插件/下载器(IDM/迅雷)劫持与端口冲突；
 *   2. 默认开启 sandbox: true + contextIsolation: true + nodeIntegration: false；
 *      安全模式 (--safe) 自动降级软件渲染并放宽沙箱以应对老旧教室显卡或严苛杀软；
 *   3. Windows 原子写盘（短退避重试 + 启动清理 .tmp 残件 + 关窗同步刷盘）；
 *   4. 修复多屏窗口尺寸误按主屏截断、投影热插拔自动拉回可见区、store:clear 完整清理；
 *   5. 详细环境/错误日志落盘（数据/日志/app.log），支持 --reset-cache 与 --smoke-test 自检。
 */

const { app, BrowserWindow, ipcMain, dialog, Menu, session, protocol, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { createUpdater } = require('./updater');

const SMOKE_TEST = process.argv.includes('--smoke-test');
const CAPTURE_UI = process.argv.includes('--capture-ui');
const IS_PACKAGED = app.isPackaged;
const ROOT = IS_PACKAGED
  ? path.dirname(process.execPath)
  : (fs.existsSync(path.join(path.resolve(__dirname, '..'), 'app', 'index.html'))
    ? path.resolve(__dirname, '..')
    : path.resolve(__dirname, '..', '..'));

const P = {
  appDir: path.join(ROOT, 'app'),
  data: path.join(ROOT, '数据'),
  cacheFallback: path.join(ROOT, '数据', '缓存'),
  logs: path.join(ROOT, '数据', '日志'),
  save: path.join(ROOT, '存档'),
  saveOther: path.join(ROOT, '存档', '其他'),
  out: path.join(ROOT, '导出'),
};

const ENTRY_HTML = path.join(P.appDir, 'index.html');
const SAFE_FLAG = path.join(P.save, '兼容模式.json');
const WIN_STATE = path.join(P.save, '窗口.json');

// 注册特权自定义协议（必须在 app ready 之前）
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function ensureDirs() {
  [P.data, P.logs, P.save, P.saveOther, P.out].forEach((d) => {
    try { fs.mkdirSync(d, { recursive: true }); } catch {}
  });
}

async function checkWritableAsync() {
  const probe = path.join(P.save, `.write-test-${process.pid}`);
  try {
    await fs.promises.writeFile(probe, 'ok');
    await fs.promises.unlink(probe);
    return null;
  } catch (e) {
    return String((e && e.message) || e);
  }
}

function pickCacheDir() {
  try {
    const h = crypto.createHash('md5').update(ROOT.toLowerCase()).digest('hex').slice(0, 8);
    const dir = path.join(os.tmpdir(), `lishi-daluandou-${h}`);
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return dir;
  } catch {
    try { fs.mkdirSync(P.cacheFallback, { recursive: true }); } catch {}
    return P.cacheFallback;
  }
}

ensureDirs();
const CACHE_DIR = pickCacheDir();

// 支持命令行 --reset-cache 彻底清理真实临时缓存与画面设置
if (process.argv.includes('--reset-cache')) {
  [WIN_STATE, SAFE_FLAG].forEach((f) => {
    try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
  });
  [CACHE_DIR, P.cacheFallback].forEach((d) => {
    try { fs.rmSync(d, { recursive: true, force: true }); } catch {}
  });
  app.quit();
}

function safeModeReason() {
  if (process.argv.some((a) => a === '--safe' || a === '--compatible')) return '命令行 --safe';
  try { if (fs.existsSync(SAFE_FLAG)) return '存档\\兼容模式.json 存在'; } catch {}
  return null;
}

const SAFE_REASON = safeModeReason();
const SAFE_MODE = !!SAFE_REASON;

if (SAFE_MODE) {
  try { app.disableHardwareAcceleration(); } catch {}
  [
    'disable-gpu-compositing',
    'disable-gpu-rasterization',
    'disable-accelerated-2d-canvas',
    'disable-accelerated-video-decode',
    'disable-zero-copy',
    'disable-partial-raster',
    'no-sandbox',
  ].forEach((s) => {
    try { app.commandLine.appendSwitch(s); } catch {}
  });
}

try {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  app.setPath('userData', CACHE_DIR);
  app.setPath('sessionData', CACHE_DIR);
  app.setPath('crashDumps', path.join(P.logs, 'crash'));
} catch {}

// 放开 WebAudio 自动播放限制，防止教室投影首次无声
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

/* ---------------- 日志 ---------------- */
const LOG_FILE = path.join(P.logs, 'app.log');
function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try {
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 1024 * 1024) {
      fs.renameSync(LOG_FILE, `${LOG_FILE}.1`);
    }
    fs.appendFileSync(LOG_FILE, line, 'utf8');
  } catch {}
}

function logEnv() {
  const lines = [
    `======== 启动 v${app.getVersion()} 渲染=${SAFE_MODE ? `软件(${SAFE_REASON})` : '硬件加速'} ========`,
  ];
  try {
    lines.push(`系统: ${os.type()} ${os.release()} ${process.arch} 内存=${Math.round(os.totalmem() / 1073741824)}GB`);
    lines.push(`内核: Electron ${process.versions.electron} / Chrome ${process.versions.chrome} / Node ${process.versions.node}`);
    lines.push(`目录: ROOT=${ROOT} CACHE=${CACHE_DIR}`);
  } catch {}
  try {
    const { screen } = require('electron');
    screen.getAllDisplays().forEach((d, i) => {
      lines.push(`显示器${i}: bounds=${JSON.stringify(d.bounds)} workArea=${JSON.stringify(d.workArea)} scale=${d.scaleFactor}`);
    });
  } catch {}
  const stamp = new Date().toISOString();
  const batch = lines.map((m) => `[${stamp}] ${m}\n`).join('');
  fs.promises.stat(LOG_FILE)
    .then((st) => (st.size > 1024 * 1024 ? fs.promises.rename(LOG_FILE, `${LOG_FILE}.1`) : null))
    .catch(() => {})
    .finally(() => {
      fs.promises.appendFile(LOG_FILE, batch, 'utf8').catch(() => {});
    });
}

/* ---------------- Windows 稳健原子写盘（带短暂重试） ---------------- */
function sleepSync(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { /* 极短忙等用于重试 Windows 杀毒锁 */ }
}

function writeAtomic(file, content) {
  const tmp = `${file}.${process.pid}.tmp`;
  let fd = null;
  try {
    fd = fs.openSync(tmp, 'w');
    fs.writeFileSync(fd, content, 'utf8');
    try { fs.fsyncSync(fd); } catch {}
  } finally {
    if (fd !== null) { try { fs.closeSync(fd); } catch {} }
  }

  let lastErr = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      fs.renameSync(tmp, file);
      return;
    } catch (e) {
      lastErr = e;
      if (e && (e.code === 'EPERM' || e.code === 'EBUSY' || e.code === 'EACCES')) {
        sleepSync(25 * (attempt + 1));
        continue;
      }
      break;
    }
  }
  try { fs.unlinkSync(tmp); } catch {}
  throw lastErr;
}

/* ---------------- 存储键映射 ---------------- */
const KEY_MAP = [
  { key: 'quizarena.cfg.v1', file: '设置.json' },
  { key: 'quizarena.bankdiff.v3', file: '题库增量.json' },
  { key: 'quizarena.bank.v1', file: '自定义题库.json' },
  { key: 'quizarena.library.v2', file: '题库编辑.json' },
  { key: 'quizarena.sel.v2', file: '题库选择.json' },
  { key: 'quizarena.record.v1', file: '战绩.json' },
  { key: 'quizarena.heat.v1', file: '出题热度.json' },
  { key: 'quizarena.recent.v1', file: '最近对局.json' },
  { key: 'quizarena.endless.v1', file: '闯关记录.json' },
];

function keyToFile(key) {
  const hit = KEY_MAP.find((m) => m.key === key);
  if (hit) return path.join(P.save, hit.file);
  const safe = String(key).replace(/[^\w.-]+/g, '_').slice(0, 80) || 'value';
  return path.join(P.saveOther, `${safe}.json`);
}

function encodeValue(value) {
  try { return JSON.stringify(JSON.parse(value), null, 2); } catch { return value; }
}

function loadSeed() {
  const p = path.join(P.save, '存档.js');
  try {
    if (!fs.existsSync(p)) return null;
    const raw = fs.readFileSync(p, 'utf8');
    const m = raw.match(/window\.SAVE_SEED\s*=\s*([\s\S]*?);?\s*$/);
    if (!m) return null;
    const data = JSON.parse(m[1]);
    return (data && data.keys && typeof data.keys === 'object') ? data.keys : null;
  } catch (e) {
    log(`存档.js 解析失败: ${e.message}`);
    return null;
  }
}

function loadStore() {
  const out = {};
  for (const m of KEY_MAP) {
    const p = path.join(P.save, m.file);
    try {
      if (!fs.existsSync(p)) continue;
      const raw = fs.readFileSync(p, 'utf8');
      if (!raw.trim()) continue;
      JSON.parse(raw);
      out[m.key] = raw;
    } catch (e) {
      log(`存档解析失败，忽略 ${m.file}: ${e.message}`);
    }
  }
  try {
    for (const f of fs.readdirSync(P.saveOther)) {
      if (!/\.json$/.test(f)) continue;
      const key = f.replace(/\.json$/, '');
      if (KEY_MAP.some((m) => m.key === key)) continue;
      out[key] = fs.readFileSync(path.join(P.saveOther, f), 'utf8');
    }
  } catch {}

  if (!Object.keys(out).length) {
    const seed = loadSeed();
    if (seed) {
      for (const [k, v] of Object.entries(seed)) {
        try { out[k] = typeof v === 'string' ? v : JSON.stringify(v); } catch {}
      }
      log(`已导入随包初始存档：${Object.keys(seed).length} 项`);
    }
  }
  return out;
}

/* ---------------- 自定义 app:// 静态资源托管 ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

const CACHEABLE_MEDIA = new Set(['.webp', '.png', '.jpg', '.jpeg', '.svg', '.ico', '.mp3', '.ogg', '.wav']);
const STREAMABLE_AUDIO = new Set(['.mp3', '.ogg', '.wav']);
const ALLOWED_APP_DIRS = new Set(['app', '图片', '音效', '题库']);
const MAX_STORE_VAL_LEN = 8 * 1024 * 1024;

function registerAppProtocol() {
  const rootResolved = path.resolve(ROOT) + path.sep;
  const rootLower = rootResolved.toLowerCase();

  protocol.handle('app', async (request) => {
    try {
      const u = new URL(request.url);
      const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
      const topDir = rel.split(/[\\/]/)[0];
      if (!ALLOWED_APP_DIRS.has(topDir)) {
        return new Response('Forbidden', { status: 403 });
      }
      const full = path.resolve(ROOT, rel);
      // 严格防路径穿越（Windows 大小写不敏感安全比对）
      if (!full.toLowerCase().startsWith(rootLower)) {
        return new Response('Forbidden', { status: 403 });
      }
      const ext = path.extname(full).toLowerCase();
      const mime = MIME[ext] || 'application/octet-stream';
      const st = await fs.promises.stat(full);
      const etag = `W/"${st.size}-${Math.round(st.mtimeMs)}"`;
      // 本地磁盘资源采用 ETag + no-cache 条件验证：常态秒回 304，热更新替换图片/音频后重启 100% 立刻生效绝不吃旧缓存
      const cacheCtl = 'no-cache';

      // 支持 HTTP Range 分片读取，确保大体积 BGM MP3 流式秒播与精准 seek
      const rangeHeader = request.headers.get('range');
      if (rangeHeader && STREAMABLE_AUDIO.has(ext)) {
        const total = st.size;
        const m = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
        if (m) {
          let start = m[1] ? parseInt(m[1], 10) : 0;
          let end = m[2] ? parseInt(m[2], 10) : total - 1;
          if (!m[1] && m[2]) {
            start = Math.max(0, total - parseInt(m[2], 10));
            end = total - 1;
          }
          if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
            return new Response(null, {
              status: 416,
              headers: { 'Content-Range': `bytes */${total}` },
            });
          }
          end = Math.min(end, total - 1);
          const len = end - start + 1;
          const fh = await fs.promises.open(full, 'r');
          try {
            const chunk = Buffer.allocUnsafe(len);
            const { bytesRead } = await fh.read(chunk, 0, len, start);
            const body = bytesRead === len ? chunk : chunk.subarray(0, bytesRead);
            return new Response(request.method === 'HEAD' ? null : body, {
              status: 206,
              headers: {
                'Content-Type': mime,
                'Content-Length': String(body.length),
                'Content-Range': `bytes ${start}-${start + body.length - 1}/${total}`,
                'Accept-Ranges': 'bytes',
                'Cache-Control': cacheCtl,
                ETag: etag,
              },
            });
          } finally {
            await fh.close();
          }
        }
      }

      if (request.headers.get('if-none-match') === etag) {
        return new Response(null, {
          status: 304,
          headers: { 'Cache-Control': cacheCtl, ETag: etag },
        });
      }

      const data = await fs.promises.readFile(full);
      const headers = {
        'Content-Type': mime,
        'Content-Length': String(data.length),
        'Cache-Control': cacheCtl,
        ETag: etag,
      };
      if (STREAMABLE_AUDIO.has(ext)) headers['Accept-Ranges'] = 'bytes';
      return new Response(request.method === 'HEAD' ? null : data, {
        status: 200,
        headers,
      });
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  });
}

/* ---------------- 多屏窗口管理 ---------------- */
function loadWinState() {
  try {
    if (!fs.existsSync(WIN_STATE)) return null;
    const s = JSON.parse(fs.readFileSync(WIN_STATE, 'utf8'));
    if (!s || typeof s !== 'object' || !(s.width > 600 && s.height > 380)) return null;
    return s;
  } catch {
    return null;
  }
}

function pickDisplay(st) {
  const { screen } = require('electron');
  const all = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  if (!all.length) return primary;
  if (st && typeof st.x === 'number' && typeof st.y === 'number') {
    let best = primary;
    let bestDist = Infinity;
    for (const d of all) {
      const b = d.workArea;
      const cx = Math.max(b.x, Math.min(st.x, b.x + b.width - 1));
      const cy = Math.max(b.y, Math.min(st.y, b.y + b.height - 1));
      const dist = (st.x - cx) ** 2 + (st.y - cy) ** 2;
      if (dist < bestDist) { bestDist = dist; best = d; }
    }
    return best;
  }
  return primary;
}

function fitBoundsToArea(st, area) {
  const maxW = Math.max(640, area.width - 40);
  const maxH = Math.max(360, area.height - 40);
  const minW = Math.min(880, maxW);
  const minH = Math.min(495, maxH);
  const width = Math.min(Math.max((st && st.width) || 1280, minW), maxW);
  const height = Math.min(Math.max((st && st.height) || 720, minH), maxH);
  let x = Math.round(area.x + Math.max(0, (area.width - width) / 2));
  let y = Math.round(area.y + Math.max(0, (area.height - height) / 2));
  if (st && typeof st.x === 'number' && typeof st.y === 'number') {
    x = Math.min(Math.max(st.x, area.x), Math.max(area.x, area.x + area.width - width));
    y = Math.min(Math.max(st.y, area.y), Math.max(area.y, area.y + area.height - height));
  }
  return { x, y, width, height, minWidth: minW, minHeight: minH };
}

function uniquePath(dir, name) {
  const ext = path.extname(name);
  const base = path.basename(name, ext);
  let p = path.join(dir, name);
  let i = 2;
  while (fs.existsSync(p)) {
    p = path.join(dir, `${base}(${i})${ext}`);
    i += 1;
  }
  return p;
}

function safeFileName(name) {
  return String(name || 'export')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120) || 'export';
}

/* ---------------- 单实例与窗口生命周期 ---------------- */
const gotLock = SMOKE_TEST ? true : app.requestSingleInstanceLock();
if (!gotLock) app.quit();

let win = null;
let bootOk = false;
let winSaveTimer = null;
const smokeErrors = [];

function clampToDisplay() {
  if (!win || win.isDestroyed() || win.isFullScreen() || win.isMaximized()) return;
  try {
    const { screen } = require('electron');
    const b = win.getBounds();
    const area = screen.getDisplayMatching(b).workArea;
    if (!area) return;
    const fit = fitBoundsToArea(b, area);
    if (fit.width !== b.width || fit.height !== b.height || fit.x !== b.x || fit.y !== b.y) {
      win.setBounds({ x: fit.x, y: fit.y, width: fit.width, height: fit.height });
    }
  } catch {}
}

function saveWinState() {
  if (SMOKE_TEST || !win || win.isDestroyed() || win.isMinimized()) return;
  const b = win.getNormalBounds();
  try {
    writeAtomic(WIN_STATE, JSON.stringify({
      width: b.width, height: b.height, x: b.x, y: b.y,
      maximized: win.isMaximized(), fullscreen: win.isFullScreen(),
    }, null, 2));
  } catch {}
}

function relaunchSafe(reason) {
  if (SMOKE_TEST) return;
  log(`切换兼容模式重启：${reason}`);
  try {
    writeAtomic(SAFE_FLAG, JSON.stringify({
      safe: true, at: new Date().toISOString(), reason: String(reason || ''),
      note: '删掉本文件即可恢复硬件加速模式',
    }, null, 2));
  } catch {}
  const args = process.argv.slice(1).filter((a) => a !== '--safe' && a !== '--compatible');
  app.relaunch({ args: args.concat('--safe') });
  app.exit(0);
}

function createWindow() {
  const st = loadWinState();
  // 先锁定目标显示器，再按目标显示器的 workArea 夹取尺寸，不再误按主屏截断
  const disp = pickDisplay(st);
  const bounds = fitBoundsToArea(st, disp.workArea);

  win = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    minWidth: bounds.minWidth,
    minHeight: bounds.minHeight,
    show: CAPTURE_UI ? true : false,
    title: '历史大乱斗 · 双人对战',
    backgroundColor: '#100b04',
    autoHideMenuBar: true,
    icon: path.join(ROOT, 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      sandbox: !SAFE_MODE,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });

  Menu.setApplicationMenu(null);

  win.webContents.on('dom-ready', () => {
    try { win.webContents.setZoomFactor(1); } catch {}
    try { win.webContents.setVisualZoomLevelLimits(1, 1); } catch {}
  });

  const showGuard = setTimeout(() => {
    if (!SMOKE_TEST && win && !win.isDestroyed() && !win.isVisible()) {
      log('首帧超时，强制显示窗口');
      win.show();
    }
  }, 2500);

  win.once('ready-to-show', () => {
    clearTimeout(showGuard);
    if (!SMOKE_TEST) {
      if (st && st.fullscreen) win.setFullScreen(true);
      else if (st && st.maximized) win.maximize();
      win.show();
      setTimeout(clampToDisplay, 400);
      setTimeout(clampToDisplay, 1500);
      try {
        const { screen } = require('electron');
        ['display-metrics-changed', 'display-added', 'display-removed'].forEach((ev) => {
          screen.on(ev, () => setTimeout(clampToDisplay, 300));
        });
      } catch {}
    }

    if (!SAFE_MODE && !SMOKE_TEST) {
      setTimeout(() => {
        if (bootOk || !win || win.isDestroyed()) return;
        log('启动自检失败：页面 7 秒内未报到');
        relaunchSafe('启动自检超时');
      }, 7000);
    }
  });

  const debounceSave = () => {
    if (winSaveTimer) clearTimeout(winSaveTimer);
    winSaveTimer = setTimeout(saveWinState, 400);
  };
  win.on('resize', debounceSave);
  win.on('move', debounceSave);
  win.on('close', saveWinState);

  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    } else if (input.key === 'Escape' && win.isFullScreen()) {
      win.setFullScreen(false);
      e.preventDefault();
    } else if ((input.control || input.meta) && input.key.toLowerCase() === 'r') {
      e.preventDefault();
    }
  });

  win.webContents.on('render-process-gone', (e, d) => {
    log(`渲染进程异常: ${JSON.stringify(d)}`);
    smokeErrors.push(`render-process-gone: ${JSON.stringify(d)}`);
    if (!SAFE_MODE && !SMOKE_TEST) relaunchSafe(`渲染进程异常 ${d && d.reason}`);
  });

  win.webContents.on('unresponsive', () => {
    log('页面无响应');
  });

  win.webContents.on('console-message', (e) => {
    const lv = e && e.level;
    const msg = e && e.message;
    const ln = e && e.lineNumber;
    const src = e && e.sourceId;
    const bad = lv === 'error' || lv === 3;
    if (!bad) return;
    const lineMsg = `页面控制台报错: ${String(msg).slice(0, 300)} @${String(src || '').slice(-60)}:${ln}`;
    log(lineMsg);
    smokeErrors.push(lineMsg);
  });

  win.webContents.on('preload-error', (e, p, err) => {
    const m = `preload 出错: ${err && err.message}`;
    log(m);
    smokeErrors.push(m);
  });

  win.webContents.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    const m = `页面加载失败 ${code} ${desc} ${url}`;
    log(m);
    smokeErrors.push(m);
    if (isMainFrame && !SMOKE_TEST) {
      dialog.showMessageBox({
        type: 'error',
        title: '无法打开游戏页面',
        message: '程序找不到 app/index.html 页面文件',
        detail: `检查路径：${ENTRY_HTML}\n\n请确认已将整个文件夹完整复制后再启动。`,
        buttons: ['知道了'],
        noLink: true,
      }).finally(() => app.quit());
    }
  });

  win.loadURL('app://local/app/index.html');
}

/* ---------------- IPC ---------------- */
ipcMain.on('app:flags', (e) => {
  e.returnValue = {
    safe: SAFE_MODE,
    reason: SAFE_REASON || '',
    env: {
      os: os.release(),
      arch: process.arch,
      electron: process.versions.electron,
      chrome: process.versions.chrome,
    },
  };
});

ipcMain.on('app:boot-ok', async (e, detail) => {
  if (bootOk) return;
  bootOk = true;
  log(`页面已报到 ${JSON.stringify(detail || {})}`);

  if (SMOKE_TEST && win && !win.isDestroyed()) {
    setTimeout(async () => {
      try {
        const probe = await win.webContents.executeJavaScript(`(() => {
          const imgs = Array.from(document.images);
          const broken = imgs.filter(i => i.getAttribute('src') && i.complete && i.naturalWidth === 0).map(i => i.src);
          return {
            title: document.title,
            titleSub: document.getElementById('titleSub')?.textContent || '',
            p1Thumbs: document.querySelectorAll('#thumbs1 .thumb').length,
            p2Thumbs: document.querySelectorAll('#thumbs2 .thumb').length,
            imgCount: imgs.length,
            brokenImgs: broken,
            mode: window.portableAPI ? window.portableAPI.mode : 'none',
            hasStage: !!document.getElementById('stage'),
          };
        })()`);

        if (CAPTURE_UI) {
          // 1. 截取首页选人界面（展示新高清立绘：韩信 vs 卫青 + 10 席街机选人条）
          await win.webContents.executeJavaScript(`(() => {
            document.querySelector('#thumbs1 .thumb[data-id="pingyang"]')?.click();
            document.querySelector('#thumbs2 .thumb[data-id="hanxin"]')?.click();
          })()`);
          await new Promise((r) => setTimeout(r, 450));
          const imgHome = await win.webContents.capturePage();
          fs.writeFileSync(path.join(P.logs, 'ui-home.png'), imgHome.toPNG());

          // 2. 点击开始双人对战，等倒计时进题后截取战斗页
          await win.webContents.executeJavaScript(`document.getElementById('startBtn')?.click()`);
          await new Promise((r) => setTimeout(r, 1850));
          const imgBattle = await win.webContents.capturePage();
          fs.writeFileSync(path.join(P.logs, 'ui-battle.png'), imgBattle.toPNG());
        }

        const report = {
          ok: smokeErrors.length === 0 && probe.p1Thumbs === 56 && probe.p2Thumbs === 56 && probe.brokenImgs.length === 0,
          detail,
          probe,
          errors: smokeErrors,
          at: new Date().toISOString(),
        };
        writeAtomic(path.join(P.logs, 'smoke-test.json'), JSON.stringify(report, null, 2));
        app.exit(report.ok ? 0 : 1);
      } catch (err) {
        writeAtomic(path.join(P.logs, 'smoke-test.json'), JSON.stringify({
          ok: false,
          errors: smokeErrors.concat(String(err)),
        }, null, 2));
        app.exit(1);
      }
    }, 1200);
  }
});

ipcMain.on('app:page-error', (e, payload) => {
  const m = `页面错误[${payload?.kind || 'js'}]: ${payload?.message || ''} @${payload?.where || ''}`;
  log(m);
  smokeErrors.push(m);
});

ipcMain.handle('store:load', () => loadStore());
ipcMain.handle('store:set', (e, key, value) => {
  if (typeof key !== 'string' || typeof value !== 'string' || value.length > MAX_STORE_VAL_LEN) return false;
  writeAtomic(keyToFile(key), encodeValue(value));
  return true;
});
ipcMain.handle('store:remove', (e, key) => {
  if (typeof key !== 'string') return false;
  const p = keyToFile(key);
  if (fs.existsSync(p)) fs.unlinkSync(p);
  return true;
});
// 仅在窗口关闭 beforeunload 时同步刷盘，确保最后 150ms 内的修改 100% 不丢失
ipcMain.on('store:flush-batch', (e, entries) => {
  try {
    if (Array.isArray(entries)) {
      for (const [k, v] of entries) {
        if (typeof k !== 'string') continue;
        const p = keyToFile(k);
        if (v === null || v === undefined) {
          if (fs.existsSync(p)) fs.unlinkSync(p);
        } else {
          const str = String(v);
          if (str.length > MAX_STORE_VAL_LEN) continue;
          writeAtomic(p, encodeValue(str));
        }
      }
    }
    e.returnValue = true;
  } catch (err) {
    log(`关窗同步刷盘失败: ${err.message}`);
    e.returnValue = false;
  }
});
ipcMain.handle('store:clear', () => {
  for (const m of KEY_MAP) {
    const p = path.join(P.save, m.file);
    try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {}
  }
  try {
    for (const f of fs.readdirSync(P.saveOther)) {
      if (/\.json$/.test(f)) fs.unlinkSync(path.join(P.saveOther, f));
    }
  } catch {}
  return true;
});

ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  root: ROOT,
  safe: SAFE_MODE,
  paths: { save: P.save, out: P.out, cache: CACHE_DIR },
}));

ipcMain.handle('app:open-folder', (e, which) => {
  const map = { save: P.save, out: P.out, root: ROOT };
  return shell.openPath(map[which] || ROOT);
});

/* ---------------- 增量热更新 IPC ---------------- */
const updater = createUpdater({
  rootDir: ROOT,
  dataDir: P.data,
  currentVersion: app.getVersion(),
  electronVersion: process.versions.electron,
  log,
});

ipcMain.handle('update:check', async () => {
  if (SMOKE_TEST) {
    return {
      ok: true,
      status: 'up-to-date',
      currentVersion: app.getVersion(),
      remoteVersion: app.getVersion(),
      hasUpdate: false,
      skipped: true,
    };
  }
  return updater.checkForUpdate();
});

ipcMain.handle('update:apply', async (e, opts) => {
  if (SMOKE_TEST) return { ok: false, error: 'smoke-test disabled' };
  const safeOpts = (opts && typeof opts === 'object' && typeof opts.mode === 'string')
    ? { mode: opts.mode }
    : null;
  const res = await updater.applyUpdate((progress) => {
    if (win && !win.isDestroyed()) {
      try { win.webContents.send('update:progress', progress); } catch {}
    }
  }, safeOpts);
  if (res && res.ok && res.needsRestart) {
    try { await session.defaultSession.clearCache(); } catch {}
  }
  return res;
});

ipcMain.handle('update:cancel', () => updater.cancelUpdate());

ipcMain.handle('app:relaunch', async () => {
  if (SMOKE_TEST) return false;
  log('用户触发更新后重启应用');
  try { await session.defaultSession.clearCache(); } catch {}
  app.relaunch();
  app.exit(0);
  return true;
});

if (gotLock) {
  app.on('second-instance', () => {
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });

  app.whenReady().then(async () => {
    logEnv();

    if (!fs.existsSync(ENTRY_HTML)) {
      log(`缺少页面入口文件: ${ENTRY_HTML}`);
      if (!SMOKE_TEST) {
        await dialog.showMessageBox({
          type: 'error',
          title: '打不开游戏页面',
          message: '找不到 app\\index.html 页面文件',
          detail: `预期位置：${ENTRY_HTML}\n\n请确认整个文件夹已完整复制或解压，不要单独移动 exe。`,
          buttons: ['知道了'],
          noLink: true,
        });
      }
      app.quit();
      return;
    }

    const writeError = await checkWritableAsync();
    if (writeError && !SMOKE_TEST) {
      const { response } = await dialog.showMessageBox({
        type: 'warning',
        title: '当前目录无法写入存档',
        message: '程序目录处于只读状态，本局进度将无法自动保存',
        detail: `原因：${writeError}\n\n请检查 U 盘写保护，或将整个文件夹复制到硬盘后再打开。`,
        buttons: ['仍然打开（仅本次游玩）', '退出'],
        defaultId: 1,
        cancelId: 1,
        noLink: true,
      });
      if (response === 1) {
        app.quit();
        return;
      }
    }

    registerAppProtocol();
    session.defaultSession.on('will-download', (e, item) => {
      try {
        const target = uniquePath(P.out, safeFileName(item.getFilename()));
        item.setSavePath(target);
        item.once('done', (ev, state) => log(`导出完成(${state}): ${target}`));
      } catch (err) {
        log(`设置导出路径失败: ${err.message}`);
      }
    });

    createWindow();

    // 异步清理上次意外断电可能残留的 .tmp 临时文件与未完成更新暂存（不阻塞首窗创建）
    [P.save, P.saveOther].forEach((dir) => {
      fs.promises.readdir(dir)
        .then((files) => files.filter((f) => /\.tmp$/.test(f)).forEach((f) => {
          fs.promises.unlink(path.join(dir, f)).catch(() => {});
        }))
        .catch(() => {});
    });
    fs.promises.rm(path.join(P.data, '更新暂存'), { recursive: true, force: true }).catch(() => {});

    if (SMOKE_TEST) {
      setTimeout(() => {
        if (!bootOk) {
          writeAtomic(path.join(P.logs, 'smoke-test.json'), JSON.stringify({
            ok: false,
            errors: smokeErrors.concat('timeout waiting for bootOk'),
          }, null, 2));
          app.exit(1);
        }
      }, 12000);
    }
  });

  app.on('window-all-closed', () => app.quit());
}
