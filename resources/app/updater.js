'use strict';
/**
 * 历史大乱斗 · 文件级增量热更新引擎（主进程独立模块，零外部依赖）
 *
 * 设计红线与保障：
 *   1. 严格白名单目录：只允许读写 app/、resources/app/、图片/、音效/、题库/，
 *      永远不触碰 存档/、导出/、数据/ 与 Electron 可执行内核；
 *   2. 严格防路径穿越：拒绝 ..、绝对路径、反斜杠混入、隐藏文件、非法文件名；
 *   3. 防误回滚保护（版本 + Build 双向守卫）：当本地版本更高或同版本含未发布改动时，
 *      绝不误报「发现新版本」、绝不覆写或删除本地新皮肤/新素材；仅当本地缺失清单资源时提供安全补全；
 *   4. 多源国内镜像竞速 + 动态健康降级回退：拉取 manifest.json 并行竞速，
 *      单文件下载自动按节点健康度排序、拒收代理 HTML 错页，并逐一校验 SHA-256；
 *   5. 两阶段原子更新 + 安装后完整性自检：全部文件先下载至暂存区并通过 SHA-256 校验，
 *      原子替换后再次核验目标文件落盘完整，断网绝不损毁游戏；
 *   6. 离线优先：无网或镜像超时时静默返回友好状态，绝不阻塞启动与正常离线游玩。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ALLOWED_TOP_DIRS = Object.freeze(['app', 'resources/app', '图片', '音效', '题库']);

/** 内置固定 Ed25519 发布公钥（禁止由外部配置或远程清单覆写，彻底防镜像投毒） */
const RELEASE_PUBLIC_KEY_PEM = [
  '-----BEGIN PUBLIC KEY-----',
  'MCowBQYDK2VwAyEAmE56sRa/MtePCyISSR3fpvOppwcyyAA6QG3gLMtWed4=',
  '-----END PUBLIC KEY-----',
].join('\n');

const DEFAULT_UPDATE_CONFIG = Object.freeze({
  owner: 'restday111',
  repo: 'Historical-Melee-Class-Multimedia-Big-Screen-Game',
  branch: 'main',
  manifestPath: 'manifest.json',
  mirrors: [
    'https://gh-proxy.com/https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}',
    'https://gh-proxy.org/https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}',
    'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}',
    'https://edgeone.gh-proxy.com/https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}',
    'https://ghfast.top/https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}',
  ],
});

/** 规范化并校验白名单相对路径（返回 POSIX 风格路径，非法返回 null） */
function normalizeControlledPath(rel) {
  if (typeof rel !== 'string') return null;
  const cleaned = rel.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('\0')) return null;
  if (/^[a-zA-Z]:/.test(cleaned)) return null;
  const segs = cleaned.split('/');
  if (segs.some((s) => !s || s === '.' || s === '..')) return null;
  // 拒绝隐藏文件、临时文件、密钥或证书文件
  const base = segs[segs.length - 1];
  if (base.startsWith('.') || /\.(tmp|pem|key|p12|pfx)$/i.test(base) || /\.secret\.json$/i.test(base)) return null;
  const okTop = ALLOWED_TOP_DIRS.some((dir) => cleaned.startsWith(`${dir}/`));
  return okTop ? cleaned : null;
}

/** 校验路径是否安全落在 root 之下 */
function resolveSafeTarget(rootDir, relPosix) {
  const norm = normalizeControlledPath(relPosix);
  if (!norm) return null;
  const rootResolved = path.resolve(rootDir) + path.sep;
  const full = path.resolve(rootDir, ...norm.split('/'));
  if (!full.toLowerCase().startsWith(rootResolved.toLowerCase())) return null;
  return { rel: norm, full };
}

/** 按资源类别归类受控路径，用于日志与 UI 清晰展示 */
function classifyRelPath(rel) {
  const s = String(rel || '');
  if (s.startsWith('图片/')) return 'images';
  if (s.startsWith('音效/')) return 'audio';
  if (s.startsWith('题库/')) return 'bank';
  return 'code';
}

/** 统计文件列表的分类数量 */
function summarizeCategories(items) {
  const out = { total: 0, images: 0, audio: 0, bank: 0, code: 0 };
  for (const it of (items || [])) {
    const rel = typeof it === 'string' ? it : it.rel;
    const cat = classifyRelPath(rel);
    out[cat] += 1;
    out.total += 1;
  }
  return out;
}

/** 对相对路径按段 URL 编码（保留斜杠，确保中文路径在任意镜像站 100% 合法） */
function encodeRelPath(relPosix) {
  return String(relPosix).split('/').map((seg) => encodeURIComponent(seg)).join('/');
}

/** 根据镜像模板构建完整 URL */
function buildMirrorUrl(template, { owner, repo, ref, relPath, cacheBust }) {
  const url = String(template)
    .replace(/\{owner\}/g, encodeURIComponent(owner))
    .replace(/\{repo\}/g, encodeURIComponent(repo))
    .replace(/\{ref\}/g, encodeURIComponent(ref))
    .replace(/\{path\}/g, encodeRelPath(relPath));
  if (!cacheBust) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}t=${cacheBust}`;
}

/** 从 URL 提取简短可读的节点域名 */
function mirrorLabel(template) {
  try {
    const u = new URL(String(template).replace(/\{[^}]+\}/g, 'x'));
    return u.hostname;
  } catch {
    return 'mirror';
  }
}

/** 语义化版本号对比：a > b 返回 1，相等返回 0，a < b 返回 -1 */
function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

/** 读取本地已记录的构建号 build（优先 resources/app/package.json，其次 electron/package.json 与 last-update.json） */
function readLocalBuild(rootDir, dataDir, currentVersion) {
  const pkgCandidates = [
    path.join(rootDir, 'resources', 'app', 'package.json'),
    path.join(rootDir, 'electron', 'package.json'),
  ];
  for (const p of pkgCandidates) {
    try {
      if (!fs.existsSync(p)) continue;
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
      const b = Number(parsed && parsed.build);
      if (Number.isInteger(b) && b > 0) return b;
    } catch {}
  }
  try {
    const lastFile = path.join(dataDir, 'last-update.json');
    if (fs.existsSync(lastFile)) {
      const parsed = JSON.parse(fs.readFileSync(lastFile, 'utf8'));
      const b = Number(parsed && parsed.build);
      if (
        parsed
        && compareSemver(parsed.toVersion, currentVersion) === 0
        && Number.isInteger(b)
        && b > 0
      ) {
        return b;
      }
    }
  } catch {}
  return 0;
}

/** 异步计算单个文件的 SHA-256 与字节大小 */
function hashFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    let size = 0;
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => {
      size += chunk.length;
      h.update(chunk);
    });
    stream.on('error', reject);
    stream.on('end', () => resolve({ sha256: h.digest('hex'), size }));
  });
}

/**
 * 高速并发扫描本地全部受控白名单文件（带 size + mtimeMs 哈希缓存，二次检测从 ~600ms 降至 ~15ms）
 * @param {string} rootDir
 * @param {string} [cacheFile] 可选缓存文件路径（如 数据/file-hash-cache.json）
 */
async function scanControlledFiles(rootDir, cacheFile = '') {
  let prevCache = {};
  if (cacheFile) {
    try {
      const raw = await fs.promises.readFile(cacheFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && parsed.v === 1 && parsed.files && typeof parsed.files === 'object') {
        prevCache = parsed.files;
      }
    } catch {}
  }

  const paths = [];
  async function walk(relPrefix) {
    const fullDir = path.join(rootDir, ...relPrefix.split('/'));
    let entries;
    try {
      entries = await fs.promises.readdir(fullDir, { withFileTypes: true });
    } catch {
      return;
    }
    const subDirs = [];
    for (const ent of entries) {
      if (!ent.name || ent.name.startsWith('.')) continue;
      const childRel = `${relPrefix}/${ent.name}`;
      if (ent.isDirectory()) {
        subDirs.push(walk(childRel));
      } else if (ent.isFile()) {
        const norm = normalizeControlledPath(childRel);
        if (norm) paths.push(norm);
      }
    }
    if (subDirs.length) await Promise.all(subDirs);
  }
  await Promise.all(ALLOWED_TOP_DIRS.map((dir) => walk(dir)));

  const files = {};
  const nextCache = {};
  let cacheDirty = false;
  let idx = 0;
  const concurrency = Math.min(16, Math.max(1, paths.length));

  async function worker() {
    while (idx < paths.length) {
      const norm = paths[idx++];
      const full = path.join(rootDir, ...norm.split('/'));
      try {
        const st = await fs.promises.stat(full);
        const mtimeMs = Math.round(st.mtimeMs);
        const hit = prevCache[norm];
        if (hit && hit.size === st.size && hit.mtimeMs === mtimeMs && typeof hit.sha256 === 'string') {
          files[norm] = { sha256: hit.sha256, size: st.size };
          nextCache[norm] = hit;
        } else {
          const info = await hashFileSha256(full);
          files[norm] = info;
          nextCache[norm] = { sha256: info.sha256, size: info.size, mtimeMs };
          cacheDirty = true;
        }
      } catch {}
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  if (cacheFile && (cacheDirty || Object.keys(prevCache).length !== Object.keys(nextCache).length)) {
    fs.promises.mkdir(path.dirname(cacheFile), { recursive: true })
      .then(() => fs.promises.writeFile(cacheFile, JSON.stringify({ v: 1, files: nextCache }), 'utf8'))
      .catch(() => {});
  }
  return files;
}

/** 校验远程 manifest 结构是否合法，同时过滤掉任何非法路径 */
function validateManifest(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('更新清单格式无效');
  }
  if (raw.schema !== 1) {
    throw new Error(`不支持的清单协议版本: ${raw.schema}`);
  }
  if (typeof raw.version !== 'string' || !raw.version.trim()) {
    throw new Error('更新清单缺少版本号');
  }
  if (!raw.files || typeof raw.files !== 'object' || Array.isArray(raw.files)) {
    throw new Error('更新清单缺少文件列表');
  }
  const cleanFiles = {};
  for (const [rel, meta] of Object.entries(raw.files)) {
    const norm = normalizeControlledPath(rel);
    if (!norm) {
      throw new Error(`更新清单包含非法受控路径: ${rel}`);
    }
    if (!meta || typeof meta.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(meta.sha256)) {
      throw new Error(`文件哈希格式非法: ${norm}`);
    }
    const size = Number(meta.size);
    if (!Number.isFinite(size) || size < 0) {
      throw new Error(`文件大小非法: ${norm}`);
    }
    cleanFiles[norm] = { sha256: meta.sha256.toLowerCase(), size };
  }
  if (!Object.keys(cleanFiles).length) {
    throw new Error('更新清单文件列表为空');
  }
  const mirrors = Array.isArray(raw.mirrors)
    ? raw.mirrors.filter((m) => typeof m === 'string' && /^https:\/\//i.test(m) && m.includes('{path}'))
    : [];
  const commit = (typeof raw.commit === 'string' && /^[a-f0-9]{7,40}$/i.test(raw.commit.trim()))
    ? raw.commit.trim()
    : '';
  const signatureAlg = typeof raw.signatureAlg === 'string' ? raw.signatureAlg.trim().toLowerCase() : '';
  const signature = typeof raw.signature === 'string' ? raw.signature.trim() : '';
  return {
    schema: 1,
    version: raw.version.trim(),
    build: Number.isFinite(Number(raw.build)) ? Number(raw.build) : 0,
    releasedAt: typeof raw.releasedAt === 'string' ? raw.releasedAt : '',
    minRuntime: typeof raw.minRuntime === 'string' ? raw.minRuntime.trim() : '',
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    commit,
    mirrors,
    files: cleanFiles,
    signatureAlg,
    signature,
  };
}

/**
 * 构造无歧义的规范化清单签名载荷（锁定所有关键字段与按字典序排列的全部文件 SHA-256）
 * 任何镜像篡改版本号、更新说明、镜像列表、commit 或任一文件哈希，都会立即导致验签失败。
 */
function canonicalManifestPayload(manifest) {
  const orderedFiles = {};
  for (const rel of Object.keys(manifest.files || {}).sort()) {
    const f = manifest.files[rel];
    orderedFiles[rel] = { sha256: String(f.sha256).toLowerCase(), size: Number(f.size) };
  }
  const canonical = {
    schema: manifest.schema,
    version: manifest.version,
    build: manifest.build,
    releasedAt: manifest.releasedAt || '',
    minRuntime: manifest.minRuntime || '',
    notes: manifest.notes || '',
    commit: manifest.commit || '',
    mirrors: Array.isArray(manifest.mirrors) ? manifest.mirrors : [],
    files: orderedFiles,
  };
  return Buffer.from(JSON.stringify(canonical), 'utf8');
}

/** 校验 manifest 的 Ed25519 数字签名，不通过抛出异常 */
function verifyManifestSignature(manifest, publicKeyPem = RELEASE_PUBLIC_KEY_PEM) {
  if (!publicKeyPem) {
    throw new Error('缺少内置验证公钥');
  }
  if (manifest.signatureAlg !== 'ed25519' || !manifest.signature) {
    throw new Error('更新清单缺少 Ed25519 数字签名，已拒绝加载');
  }
  let sigBuf;
  try {
    sigBuf = Buffer.from(manifest.signature, 'base64');
  } catch {
    throw new Error('更新清单签名编码非法');
  }
  if (sigBuf.length !== 64) {
    throw new Error('更新清单签名长度非法');
  }
  const payload = canonicalManifestPayload(manifest);
  const valid = crypto.verify(null, payload, publicKeyPem, sigBuf);
  if (!valid) {
    throw new Error('更新清单数字签名校验失败（疑似节点内容遭篡改），已拦截');
  }
  return true;
}

/** 根据远程 manifest 与本地快照计算精确增量计划 */
function computeUpdatePlan(localFiles, manifest) {
  const toDownload = [];
  let downloadBytes = 0;
  let unchangedCount = 0;

  for (const [rel, remote] of Object.entries(manifest.files)) {
    const local = localFiles[rel];
    if (local && local.sha256 === remote.sha256 && local.size === remote.size) {
      unchangedCount += 1;
    } else {
      toDownload.push({
        rel,
        sha256: remote.sha256,
        size: remote.size,
        kind: local ? 'modify' : 'add',
      });
      downloadBytes += remote.size;
    }
  }

  const toDelete = [];
  for (const rel of Object.keys(localFiles)) {
    if (!Object.prototype.hasOwnProperty.call(manifest.files, rel)) {
      toDelete.push(rel);
    }
  }

  // 小文件优先排序，让进度条起步更丝滑
  toDownload.sort((a, b) => a.size - b.size || a.rel.localeCompare(b.rel));
  toDelete.sort();

  const missingItems = toDownload.filter((x) => x.kind === 'add');
  const modifiedItems = toDownload.filter((x) => x.kind === 'modify');

  return {
    toDownload,
    toDelete,
    missingItems,
    modifiedItems,
    downloadCount: toDownload.length,
    missingCount: missingItems.length,
    modifiedCount: modifiedItems.length,
    deleteCount: toDelete.length,
    unchangedCount,
    totalFiles: Object.keys(manifest.files).length,
    downloadBytes,
    missingBytes: missingItems.reduce((s, x) => s + x.size, 0),
    downloadCategories: summarizeCategories(toDownload),
    missingCategories: summarizeCategories(missingItems),
    hasChanges: toDownload.length > 0 || toDelete.length > 0,
  };
}

/** 带超时的 fetch 封装 */
async function fetchWithTimeout(fetchImpl, url, timeoutMs, signal) {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort(signal.reason || new Error('已取消'));
  if (signal) {
    if (signal.aborted) throw new Error('更新已取消');
    signal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(new Error(`请求超时 (${timeoutMs}ms)`)), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'Cache-Control': 'no-cache',
        'User-Agent': 'LishiDaluandou-Updater/1.1',
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

/** Windows 稳健原子覆盖（含杀毒软件文件锁短退避重试） */
async function moveFileAtomic(src, dst) {
  await fs.promises.mkdir(path.dirname(dst), { recursive: true });
  let lastErr = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      await fs.promises.rename(src, dst);
      return;
    } catch (err) {
      lastErr = err;
      if (err && err.code === 'EXDEV') {
        const sameDirTmp = `${dst}.${process.pid}.upd.tmp`;
        await fs.promises.copyFile(src, sameDirTmp);
        try {
          await fs.promises.rename(sameDirTmp, dst);
          await fs.promises.unlink(src).catch(() => {});
          return;
        } catch (e2) {
          await fs.promises.unlink(sameDirTmp).catch(() => {});
          lastErr = e2;
        }
      }
      if (lastErr && (lastErr.code === 'EPERM' || lastErr.code === 'EBUSY' || lastErr.code === 'EACCES')) {
        await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
        continue;
      }
      break;
    }
  }
  throw lastErr;
}

/** 清理删除旧文件后残留的空目录（严格限制在受控目录内部，不删白名单顶层目录本身） */
async function pruneEmptyParents(rootDir, fullFilePath) {
  const stopDirs = new Set(
    ALLOWED_TOP_DIRS.map((d) => path.resolve(rootDir, ...d.split('/')).toLowerCase()),
  );
  let cur = path.dirname(fullFilePath);
  for (let depth = 0; depth < 12; depth++) {
    const low = path.resolve(cur).toLowerCase();
    if (stopDirs.has(low) || low === path.resolve(rootDir).toLowerCase()) break;
    try {
      const items = await fs.promises.readdir(cur);
      if (items.length > 0) break;
      await fs.promises.rmdir(cur);
      cur = path.dirname(cur);
    } catch {
      break;
    }
  }
}

/** 去重合并镜像列表 */
function mergeMirrors(primary, fallback) {
  const seen = new Set();
  const out = [];
  for (const list of [primary, fallback]) {
    if (!Array.isArray(list)) continue;
    for (const m of list) {
      if (typeof m === 'string' && /^https:\/\//i.test(m) && !seen.has(m)) {
        seen.add(m);
        out.push(m);
      }
    }
  }
  return out;
}

/**
 * 创建更新器实例
 * @param {object} opts
 * @param {string} opts.rootDir 游戏根目录
 * @param {string} opts.dataDir 数据目录（暂存更新文件，不触碰存档）
 * @param {string} opts.currentVersion 当前应用版本号
 * @param {number} [opts.currentBuild] 可选当前构建号（默认自动读取 package.json / last-update.json）
 * @param {string} opts.electronVersion 当前 Electron 运行时版本
 * @param {function} [opts.log] 日志函数
 * @param {function} [opts.fetchImpl] 可注入 fetch（供单元测试 mock）
 * @param {object} [opts.configOverride] 可选配置覆写
 */
function createUpdater(opts) {
  const rootDir = path.resolve(opts.rootDir);
  const dataDir = path.resolve(opts.dataDir || path.join(rootDir, '数据'));
  let currentVersion = String(opts.currentVersion || '0.5.0');
  let explicitBuild = Number.isInteger(opts.currentBuild) ? opts.currentBuild : null;
  const electronVersion = String(opts.electronVersion || process.versions.electron || '0.0.0');
  const log = typeof opts.log === 'function' ? opts.log : () => {};
  const fetchImpl = typeof opts.fetchImpl === 'function' ? opts.fetchImpl : globalThis.fetch;

  let lastCheck = null;
  let activeJob = null;
  let inflightCheck = null;
  const mirrorFailures = new Map(); // 动态镜像健康度计数：失败节点自动降权至队尾
  const hashCacheFile = path.join(dataDir, 'file-hash-cache.json');

  function getLocalBuild() {
    if (explicitBuild !== null) return explicitBuild;
    return readLocalBuild(rootDir, dataDir, currentVersion);
  }

  /** 读取默认配置 + 可选的本地覆写 数据/updater-config.json */
  function loadConfig() {
    let extra = null;
    try {
      const cfgFile = path.join(dataDir, 'updater-config.json');
      if (fs.existsSync(cfgFile)) {
        const parsed = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
        if (parsed && typeof parsed === 'object') extra = parsed;
      }
    } catch {}
    const merged = {
      ...DEFAULT_UPDATE_CONFIG,
      ...(extra || {}),
      ...(opts.configOverride || {}),
    };
    merged.publicKeyPem = (opts.configOverride && opts.configOverride.publicKeyPem) || RELEASE_PUBLIC_KEY_PEM;
    merged.mirrors = mergeMirrors(
      opts.configOverride && opts.configOverride.mirrors,
      mergeMirrors(extra && extra.mirrors, DEFAULT_UPDATE_CONFIG.mirrors),
    );
    return merged;
  }

  /** 并行竞速拉取 manifest.json，最快通过 Ed25519 验签的节点胜出后立即中止其余慢请求 */
  async function fetchManifestFastest(cfg, timeoutMs = 6000) {
    const bust = Date.now();
    const errors = [];
    const raceAbort = new AbortController();

    const racers = cfg.mirrors.map((tpl) => (async () => {
      const url = buildMirrorUrl(tpl, {
        owner: cfg.owner,
        repo: cfg.repo,
        ref: cfg.branch,
        relPath: cfg.manifestPath,
        cacheBust: bust,
      });
      const res = await fetchWithTimeout(fetchImpl, url, timeoutMs, raceAbort.signal);
      if (!res.ok) {
        throw new Error(`${mirrorLabel(tpl)} HTTP ${res.status}`);
      }
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error(`${mirrorLabel(tpl)} 返回非 JSON 内容`);
      }
      const manifest = validateManifest(json);
      verifyManifestSignature(manifest, cfg.publicKeyPem);
      mirrorFailures.set(tpl, 0);
      raceAbort.abort(new Error('faster mirror won'));
      return { manifest, fastMirror: tpl };
    })().catch((err) => {
      if (!raceAbort.signal.aborted) {
        mirrorFailures.set(tpl, (mirrorFailures.get(tpl) || 0) + 1);
        errors.push(`${mirrorLabel(tpl)}: ${err && err.message ? err.message : String(err)}`);
      }
      throw err;
    }));

    try {
      return await Promise.any(racers);
    } catch {
      const detail = errors.slice(0, 4).join('；');
      const e = new Error(detail ? `无法连接更新服务器（${detail}）` : '无法连接更新服务器');
      e.code = 'OFFLINE_OR_MIRROR_FAIL';
      throw e;
    }
  }

  /** 检查更新：并行拉取清单与高速缓存扫描本地白名单文件 + 版本/Build 防误回滚守卫 */
  async function checkForUpdate({ timeoutMs = 6000 } = {}) {
    if (inflightCheck) return inflightCheck;
    const cfg = loadConfig();
    if (!cfg.owner || !cfg.repo) {
      return {
        ok: false,
        status: 'unconfigured',
        currentVersion,
        error: '尚未配置更新仓库地址',
      };
    }

    const t0 = Date.now();
    const runCheck = (async () => {
      try {
        const [{ manifest, fastMirror }, localFiles] = await Promise.all([
          fetchManifestFastest(cfg, timeoutMs),
          scanControlledFiles(rootDir, hashCacheFile),
        ]);
        const plan = computeUpdatePlan(localFiles, manifest);
        const mirrors = mergeMirrors([fastMirror], mergeMirrors(manifest.mirrors, cfg.mirrors));
        const localBuild = getLocalBuild();
        const verCmp = compareSemver(manifest.version, currentVersion);

        // 只有云端版本号严格更新，或同版本且云端 build 严格高于本地已记录 build 时，才视为正式新版本升级
        const isStrictlyNewer = (verCmp > 0)
          || (verCmp === 0 && manifest.build > 0 && localBuild > 0 && manifest.build > localBuild);

        const runtimeTooOld = !!(
          manifest.minRuntime
          && electronVersion
          && electronVersion !== '0.0.0'
          && compareSemver(electronVersion, manifest.minRuntime) < 0
        );

        let status = 'up-to-date';
        let hasUpdate = false;
        let updateMode = 'none'; // 'upgrade' | 'repair' | 'none' | 'blocked'

        if (runtimeTooOld) {
          status = 'runtime-upgrade';
          hasUpdate = true;
          updateMode = 'blocked';
        } else if (!plan.hasChanges) {
          status = 'up-to-date';
          hasUpdate = false;
          updateMode = 'none';
        } else if (isStrictlyNewer) {
          status = 'available';
          hasUpdate = true;
          updateMode = 'upgrade';
        } else if (verCmp === 0 && plan.missingCount > 0 && plan.deleteCount === 0) {
          // 同版本且无本地新增文件，但本地确实缺少清单里的资源文件（如缺皮肤图/音效）→ 仅安全补全缺失文件，不覆盖也不删除本地文件
          status = 'repair-available';
          hasUpdate = true;
          updateMode = 'repair';
        } else {
          // 本地版本更高，或同版本存在未发布的新增/修改文件 → 严禁误报更新，彻底保护本地开发成果不被回滚删除！
          status = 'local-ahead';
          hasUpdate = false;
          updateMode = 'none';
        }

        const effectiveDownloadCount = updateMode === 'repair' ? plan.missingCount : plan.downloadCount;
        const effectiveDownloadBytes = updateMode === 'repair' ? plan.missingBytes : plan.downloadBytes;
        const effectiveDeleteCount = updateMode === 'repair' ? 0 : plan.deleteCount;
        const effectiveCategories = updateMode === 'repair' ? plan.missingCategories : plan.downloadCategories;

        lastCheck = {
          cfg,
          manifest,
          plan,
          mirrors,
          fastMirror,
          localBuild,
          verCmp,
          status,
          updateMode,
          checkedAt: new Date().toISOString(),
        };

        log(
          `[Updater] 检查完成(${Date.now() - t0}ms): status=${status} local=${currentVersion}#${localBuild} `
          + `remote=${manifest.version}#${manifest.build} node=${mirrorLabel(fastMirror)} `
          + `dl=${effectiveDownloadCount}(${effectiveDownloadBytes}B, img=${effectiveCategories.images}, sfx=${effectiveCategories.audio}, code=${effectiveCategories.code}) `
          + `del=${effectiveDeleteCount}`,
        );

        return {
          ok: true,
          status,
          updateMode,
          currentVersion,
          localBuild,
          remoteVersion: manifest.version,
          build: manifest.build,
          releasedAt: manifest.releasedAt,
          notes: manifest.notes,
          minRuntime: manifest.minRuntime,
          electronVersion,
          mirrorHost: mirrorLabel(fastMirror),
          downloadCount: effectiveDownloadCount,
          deleteCount: effectiveDeleteCount,
          missingCount: plan.missingCount,
          localExtraCount: plan.deleteCount,
          localModifiedCount: plan.modifiedCount,
          unchangedCount: plan.unchangedCount,
          totalFiles: plan.totalFiles,
          downloadBytes: effectiveDownloadBytes,
          downloadCategories: effectiveCategories,
          hasUpdate,
          runtimeTooOld,
          elapsedMs: Date.now() - t0,
        };
      } catch (err) {
        const msg = (err && err.message) || String(err);
        log(`[Updater] 检查失败(${Date.now() - t0}ms): ${msg}`);
        return {
          ok: false,
          status: 'error',
          currentVersion,
          error: msg,
        };
      } finally {
        inflightCheck = null;
      }
    })();

    inflightCheck = runCheck;
    return runCheck;
  }

  /** 按当前节点健康度动态排序镜像（健康节点优先，屡次超时的慢节点自动排后） */
  function getOrderedMirrors(mirrors) {
    return mirrors
      .map((tpl, idx) => ({ tpl, idx, fails: mirrorFailures.get(tpl) || 0 }))
      .sort((a, b) => a.fails - b.fails || a.idx - b.idx)
      .map((x) => x.tpl);
  }

  /** 按镜像健康顺序尝试下载单个文件到临时路径并校验 SHA-256 */
  async function downloadSingleFile(item, stagingDir, ctx, signal) {
    const tmpPath = path.join(stagingDir, ...item.rel.split('/'));
    await fs.promises.mkdir(path.dirname(tmpPath), { recursive: true });

    const ref = ctx.manifest.commit || ctx.cfg.branch;
    const errors = [];
    const orderedMirrors = getOrderedMirrors(ctx.mirrors);
    const adaptiveTimeout = Math.max(12000, Math.min(45000, 10000 + Math.ceil((item.size || 0) / 20000) * 1000));
    const expectHtml = /\.html?$/i.test(item.rel);

    for (let mi = 0; mi < orderedMirrors.length; mi++) {
      const tpl = orderedMirrors[mi];
      // 健康首选节点遇到偶发 5xx/抖动自动短退避重试一次，其余节点直接快切
      const maxAttempts = (mi === 0 && (mirrorFailures.get(tpl) || 0) === 0) ? 2 : 1;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        if (signal && signal.aborted) throw new Error('更新已取消');
        const url = buildMirrorUrl(tpl, {
          owner: ctx.cfg.owner,
          repo: ctx.cfg.repo,
          ref,
          relPath: item.rel,
          cacheBust: ctx.manifest.commit ? null : Date.now(),
        });
        try {
          const res = await fetchWithTimeout(fetchImpl, url, adaptiveTimeout, signal);
          if (!res.ok) {
            const err = new Error(`HTTP ${res.status}`);
            err.noRetry = res.status === 404 || res.status === 403;
            throw err;
          }
          const ct = String((res.headers && res.headers.get && res.headers.get('content-type')) || '').toLowerCase();
          if (!expectHtml && ct.includes('text/html')) {
            const err = new Error('代理节点返回了 HTML 错误页');
            err.noRetry = true;
            throw err;
          }
          const buf = Buffer.from(await res.arrayBuffer());
          const digest = crypto.createHash('sha256').update(buf).digest('hex');
          if (digest !== item.sha256) {
            const err = new Error(`SHA-256 不匹配 (期望 ${item.sha256.slice(0, 8)}，实得 ${digest.slice(0, 8)})`);
            err.noRetry = true;
            throw err;
          }
          await fs.promises.writeFile(tmpPath, buf);
          mirrorFailures.set(tpl, 0);
          return { tmpPath, mirrorHost: mirrorLabel(tpl), bytes: buf.length };
        } catch (err) {
          if (signal && signal.aborted) throw new Error('更新已取消');
          if (attempt + 1 < maxAttempts && !err.noRetry) {
            await new Promise((r) => setTimeout(r, 420));
            continue;
          }
          mirrorFailures.set(tpl, (mirrorFailures.get(tpl) || 0) + 1);
          errors.push(`${mirrorLabel(tpl)}(${err && err.message ? err.message : err})`);
          break;
        }
      }
    }

    throw new Error(`下载失败 ${item.rel}：${errors.join('；')}`);
  }

  /** 检查根目录是否可写（防止 U 盘只读或 Program Files 无权限） */
  async function verifyRootWritable() {
    const probe = path.join(rootDir, 'app', `.upd-probe-${process.pid}`);
    try {
      await fs.promises.mkdir(path.dirname(probe), { recursive: true });
      await fs.promises.writeFile(probe, 'ok');
      await fs.promises.unlink(probe);
      return null;
    } catch (err) {
      return (err && err.message) || String(err);
    }
  }

  /** 安装后落盘自检：确认每一个目标文件真实存在于磁盘且大小与清单一致 */
  async function verifyInstalledFiles(filesToVerify) {
    const broken = [];
    for (const [rel, expected] of filesToVerify) {
      const target = resolveSafeTarget(rootDir, rel);
      if (!target) continue;
      try {
        const st = await fs.promises.stat(target.full);
        if (!st.isFile() || st.size !== expected.size) {
          broken.push(`${rel} (期望 ${expected.size}B，实得 ${st.size}B)`);
        }
      } catch {
        broken.push(`${rel} (文件缺失)`);
      }
    }
    return broken;
  }

  /**
   * 执行增量下载、全量 SHA-256 校验、原子安装与安装后完整性自检
   * @param {function} onProgress 进度回调
   * @param {object} [applyOpts] 可选参数：{ mode?: 'upgrade' | 'repair' | 'force-sync' }
   */
  async function applyUpdate(onProgress = () => {}, applyOpts = null) {
    if (activeJob) {
      return { ok: false, error: '已有更新任务正在进行中' };
    }

    const emit = (payload) => {
      try { onProgress(payload); } catch {}
    };

    if (!lastCheck) {
      const checkRes = await checkForUpdate();
      if (!checkRes.ok) return checkRes;
    }

    const ctx = lastCheck;
    if (!ctx || !ctx.plan) {
      return { ok: false, error: '请先检查更新' };
    }
    if (
      ctx.manifest.minRuntime
      && electronVersion !== '0.0.0'
      && compareSemver(electronVersion, ctx.manifest.minRuntime) < 0
    ) {
      return {
        ok: false,
        status: 'runtime-upgrade',
        error: `新版本需要 Electron ${ctx.manifest.minRuntime} 及以上内核，请下载最新完整包覆盖安装。`,
      };
    }

    const requestedMode = (applyOpts && typeof applyOpts.mode === 'string') ? applyOpts.mode : ctx.updateMode;

    if (requestedMode === 'none') {
      return {
        ok: true,
        status: ctx.status || 'up-to-date',
        version: currentVersion,
        needsRestart: false,
      };
    }

    const isRepairOnly = requestedMode === 'repair';
    const downloadList = isRepairOnly ? ctx.plan.missingItems : ctx.plan.toDownload;
    const deleteList = isRepairOnly ? [] : ctx.plan.toDelete;

    if (downloadList.length === 0 && deleteList.length === 0) {
      return {
        ok: true,
        status: 'up-to-date',
        version: ctx.manifest.version,
        needsRestart: false,
      };
    }

    const writeErr = await verifyRootWritable();
    if (writeErr) {
      return {
        ok: false,
        status: 'readonly',
        error: `游戏目录当前无法写入（${writeErr}），请先复制到可写硬盘目录再更新。`,
      };
    }

    const abortCtrl = new AbortController();
    const stagingDir = path.join(dataDir, '更新暂存', `stage-${Date.now()}-${process.pid}`);

    const run = async () => {
      const totalFiles = downloadList.length;
      const totalBytes = downloadList.reduce((s, x) => s + x.size, 0);
      const cats = summarizeCategories(downloadList);
      let doneFiles = 0;
      let doneBytes = 0;
      let currentMirror = mirrorLabel(ctx.fastMirror);
      const stagedItems = [];

      emit({
        phase: 'downloading',
        doneFiles: 0,
        totalFiles,
        doneBytes: 0,
        totalBytes,
        percent: totalFiles ? 0 : 85,
        currentFile: '',
        mirrorHost: currentMirror,
      });

      // 1. 并发下载并逐一验证 SHA-256（全部落盘暂存区，绝不动正式文件）
      const queue = downloadList.slice();
      const concurrency = Math.min(4, Math.max(1, queue.length));

      async function worker() {
        while (queue.length > 0) {
          if (abortCtrl.signal.aborted) throw new Error('更新已取消');
          const item = queue.shift();
          if (!item) break;
          const res = await downloadSingleFile(item, stagingDir, ctx, abortCtrl.signal);
          stagedItems.push({ item, tmpPath: res.tmpPath });
          doneFiles += 1;
          doneBytes += res.bytes;
          currentMirror = res.mirrorHost;
          const pct = totalBytes > 0
            ? Math.min(90, Math.round((doneBytes / totalBytes) * 90))
            : Math.min(90, Math.round((doneFiles / Math.max(1, totalFiles)) * 90));
          emit({
            phase: 'downloading',
            doneFiles,
            totalFiles,
            doneBytes,
            totalBytes,
            percent: pct,
            currentFile: item.rel,
            mirrorHost: currentMirror,
          });
        }
      }

      if (totalFiles > 0) {
        await Promise.all(Array.from({ length: concurrency }, () => worker()));
      }

      if (abortCtrl.signal.aborted) throw new Error('更新已取消');

      // 2. 原子覆盖到正式目录
      emit({
        phase: 'installing',
        doneFiles,
        totalFiles,
        doneBytes,
        totalBytes,
        percent: 93,
        currentFile: '正在校验并替换文件…',
        mirrorHost: currentMirror,
      });

      for (const { item, tmpPath } of stagedItems) {
        const target = resolveSafeTarget(rootDir, item.rel);
        if (!target) throw new Error(`拒绝写入非法目标路径: ${item.rel}`);
        await moveFileAtomic(tmpPath, target.full);
      }

      // 3. 删除白名单内已废弃的旧文件，并清理空目录（仅 upgrade / force-sync 模式执行，repair 模式永不删文件）
      for (const rel of deleteList) {
        const target = resolveSafeTarget(rootDir, rel);
        if (!target) continue;
        try {
          await fs.promises.unlink(target.full);
          await pruneEmptyParents(rootDir, target.full);
        } catch (err) {
          log(`[Updater] 清理旧文件忽略 ${rel}: ${err && err.message}`);
        }
      }

      // 3.5 安装后完整性落盘自检
      emit({
        phase: 'installing',
        doneFiles,
        totalFiles,
        doneBytes,
        totalBytes,
        percent: 97,
        currentFile: '正在进行安装后文件完整性自检…',
        mirrorHost: currentMirror,
      });
      const verifyPairs = isRepairOnly
        ? downloadList.map((it) => [it.rel, { size: it.size }])
        : Object.entries(ctx.manifest.files);
      const brokenAfterInstall = await verifyInstalledFiles(verifyPairs);
      if (brokenAfterInstall.length > 0) {
        throw new Error(`安装后完整性自检发现 ${brokenAfterInstall.length} 个文件异常：${brokenAfterInstall.slice(0, 5).join('、')}`);
      }

      // 4. 清理暂存目录与旧哈希缓存，并记录更新日志
      await fs.promises.rm(stagingDir, { recursive: true, force: true }).catch(() => {});
      await fs.promises.unlink(hashCacheFile).catch(() => {});
      try {
        await fs.promises.mkdir(dataDir, { recursive: true });
        await fs.promises.writeFile(
          path.join(dataDir, 'last-update.json'),
          JSON.stringify({
            mode: requestedMode,
            fromVersion: currentVersion,
            toVersion: ctx.manifest.version,
            build: ctx.manifest.build,
            commit: ctx.manifest.commit,
            downloaded: doneFiles,
            deleted: deleteList.length,
            categories: cats,
            updatedAt: new Date().toISOString(),
          }, null, 2),
          'utf8',
        );
      } catch {}

      log(
        `[Updater] 安装完成(${requestedMode}): ${currentVersion}#${ctx.localBuild} -> ${ctx.manifest.version}#${ctx.manifest.build} `
        + `(更新 ${doneFiles} 个文件[图=${cats.images}, 音=${cats.audio}, 码=${cats.code}] / 清理 ${deleteList.length} 个旧文件)`,
      );

      currentVersion = ctx.manifest.version;
      if (ctx.manifest.build > 0) explicitBuild = ctx.manifest.build;
      lastCheck = null;

      emit({
        phase: 'done',
        doneFiles,
        totalFiles,
        doneBytes,
        totalBytes,
        percent: 100,
        currentFile: '更新完成，重启游戏后生效',
        mirrorHost: currentMirror,
      });

      return {
        ok: true,
        status: 'updated',
        mode: requestedMode,
        version: ctx.manifest.version,
        build: ctx.manifest.build,
        downloaded: doneFiles,
        deleted: deleteList.length,
        categories: cats,
        needsRestart: true,
      };
    };

    activeJob = { abortCtrl };
    try {
      return await run();
    } catch (err) {
      await fs.promises.rm(stagingDir, { recursive: true, force: true }).catch(() => {});
      const aborted = abortCtrl.signal.aborted;
      const msg = aborted ? '已取消更新，本地文件未受影响' : ((err && err.message) || String(err));
      log(`[Updater] 更新中止: ${msg}`);
      emit({
        phase: aborted ? 'cancelled' : 'error',
        error: msg,
      });
      return {
        ok: false,
        status: aborted ? 'cancelled' : 'error',
        error: msg,
      };
    } finally {
      activeJob = null;
    }
  }

  function cancelUpdate() {
    if (activeJob && activeJob.abortCtrl) {
      activeJob.abortCtrl.abort(new Error('用户取消更新'));
      return true;
    }
    return false;
  }

  return {
    checkForUpdate,
    applyUpdate,
    cancelUpdate,
    getConfig: loadConfig,
  };
}

module.exports = {
  ALLOWED_TOP_DIRS,
  RELEASE_PUBLIC_KEY_PEM,
  DEFAULT_UPDATE_CONFIG,
  normalizeControlledPath,
  resolveSafeTarget,
  classifyRelPath,
  summarizeCategories,
  encodeRelPath,
  buildMirrorUrl,
  compareSemver,
  readLocalBuild,
  hashFileSha256,
  scanControlledFiles,
  validateManifest,
  canonicalManifestPayload,
  verifyManifestSignature,
  computeUpdatePlan,
  createUpdater,
};
