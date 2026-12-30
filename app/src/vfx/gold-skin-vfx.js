/**
 * 12 款金皮专属「高清贴图 + 精细化手绘矢量粒子」融合特效引擎
 *
 * 架构亮点：
 *   1. 每款金皮融合 2~4 张专属透明通道高清 PNG（总计 27 张）与 28 种精细化程序矢量微粒；
 *   2. 包含三套子引擎：
 *      - renderGoldUlt()：大招高清贴图 + 多阶段矢量粒子编排（选人试看、实战与王莽偷大同步生效）；
 *      - GoldStageFxEngine：普攻 / 被动连击 / 协战 / 暴击受击 60fps 高清贴图+微粒画布；
 *      - XishiGoldFieldRenderer：西施「三时茶话」全战场时钟齿轮地面贴图 + 实时浮动栀子星尘叠加层。
 */

import { atkVfxImg, ultVfxImg } from '../data/id-migration.js';

export const GOLD_SKIN_KEYS = Object.freeze(new Set([
  'libai_dracula',
  'caocao_santa',
  'pingyang_gala',
  'huoqubing_erlang',
  'guanyu_odin',
  'qinliangyu_racer',
  'zhouyu_asura',
  'xiedaoyun_bluerose',
  'modu_cowboy',
  'wangzhaojun_witch',
  'huamulan_maid',
  'xishi_modern',
  'diaochan_fallen',
  'yangyuhuan_elf',
  'zhugeliang_dragon',
  'liuxiu_agent',
  'mengtian_pharaoh',
  'zhaoyun_knight',
  'yinlihua_seraph',
  'newton_deity',
]));

/** 牛顿传说皮【奇幻异界·神明与我】10 张高定贴图就绪开关（10 张高定 WebP 已全部实装验收） */
export const NEWTON_DEITY_SPRITES_READY = true;

export const NEWTON_DEITY_SPRITE_NAMES = Object.freeze([
  'newton_deity_field',
  'newton_deity_apple',
  'newton_deity_halo',
  'newton_deity_ribbon',
  'newton_deity_godform',
  'newton_deity_burst',
  'newton_deity_domain_bg',
  'newton_deity_fusion',
  'newton_deity_cosmic_apple',
  'newton_deity_supernova',
]);

export function getGoldSkinKey(heroId, skinId) {
  if (!heroId || !skinId || skinId === 'default') return '';
  const key = `${heroId}_${skinId}`;
  return GOLD_SKIN_KEYS.has(key) ? key : '';
}

function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeInQuad(t) { return t * t; }
function easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** 确定性伪随机（零抖动帧间复现粒子轨迹） */
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function fighterXY(side) {
  return side === 1 ? { x: 315, y: 445 } : { x: 1125, y: 445 };
}

/* ============================================================================
 * 零、27 张金皮高清贴图按需缓存与绘制工具
 * ========================================================================== */

const _spriteCache = new Map();
const MAX_GOLD_SPRITES = 42;

function isCompatMode() {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('compat');
}

function _ensureImg(cacheKey, url) {
  if (!url) return null;
  if (_spriteCache.has(cacheKey)) {
    const im = _spriteCache.get(cacheKey);
    _spriteCache.delete(cacheKey);
    _spriteCache.set(cacheKey, im);
    return im;
  }
  if (typeof Image === 'undefined') return null;
  const im = new Image();
  im.decoding = 'async';
  im.src = url;
  _spriteCache.set(cacheKey, im);
  while (_spriteCache.size > MAX_GOLD_SPRITES) {
    const oldest = _spriteCache.keys().next().value;
    _spriteCache.delete(oldest);
  }
  return im;
}

function getGoldAtkImg(key) {
  const im = _ensureImg(`atk:${key}`, atkVfxImg(key));
  return (im && im.complete && im.naturalWidth > 0) ? im : null;
}

function getGoldUltImg(key) {
  const im = _ensureImg(`ult:${key}`, ultVfxImg(key));
  return (im && im.complete && im.naturalWidth > 0) ? im : null;
}

function getDeityWebp(name) {
  if (!NEWTON_DEITY_SPRITES_READY || !name) return null;
  const im = _ensureImg(`webp:${name}`, `../图片/特效/大招/${name}.webp`);
  return (im && im.complete && im.naturalWidth > 0) ? im : null;
}

/** 预加载指定金皮所需的全部普攻 / 大招 / 追击贴图，确保首帧 0 延迟 */
export function preloadGoldSkinSprites(goldKey) {
  if (!GOLD_SKIN_KEYS.has(goldKey)) return;
  if (goldKey === 'newton_deity') {
    if (NEWTON_DEITY_SPRITES_READY) {
      for (const name of NEWTON_DEITY_SPRITE_NAMES) {
        _ensureImg(`webp:${name}`, `../图片/特效/大招/${name}.webp`);
      }
    }
    return;
  }
  if (goldKey === 'yinlihua_seraph') {
    _ensureImg('atk:yinlihua_seraph_drone', atkVfxImg('yinlihua_seraph_drone'));
    _ensureImg('atk:yinlihua_seraph_beam', atkVfxImg('yinlihua_seraph_beam'));
    _ensureImg('ult:yinlihua_seraph_gate', ultVfxImg('yinlihua_seraph_gate'));
    _ensureImg('ult:yinlihua_seraph_wings', ultVfxImg('yinlihua_seraph_wings'));
    _ensureImg('ult:yinlihua_seraph_halo', ultVfxImg('yinlihua_seraph_halo'));
    _ensureImg('ult:yinlihua_seraph_pillar', ultVfxImg('yinlihua_seraph_pillar'));
    return;
  }
  _ensureImg(`atk:${goldKey}`, atkVfxImg(goldKey));
  if (goldKey !== 'wangzhaojun_witch' && goldKey !== 'huamulan_maid' && goldKey !== 'liuxiu_agent') {
    _ensureImg(`ult:${goldKey}`, ultVfxImg(goldKey));
  }
  if (goldKey === 'huoqubing_erlang') _ensureImg('atk:huoqubing_erlang_hound', atkVfxImg('huoqubing_erlang_hound'));
  if (goldKey === 'wangzhaojun_witch') _ensureImg('atk:wangzhaojun_witch_owl', atkVfxImg('wangzhaojun_witch_owl'));
  if (goldKey === 'huamulan_maid') _ensureImg('atk:huamulan_maid_hare', atkVfxImg('huamulan_maid_hare'));
  if (goldKey === 'liuxiu_agent') {
    _ensureImg('ult:liuxiu_agent_missile', ultVfxImg('liuxiu_agent_missile'));
    _ensureImg('ult:liuxiu_agent_nuke', ultVfxImg('liuxiu_agent_nuke'));
  }
  if (goldKey === 'xishi_modern') {
    _ensureImg('ult:xishi_modern_field', ultVfxImg('xishi_modern_field'));
    _ensureImg('ult:xishi_modern_field_surge', ultVfxImg('xishi_modern_field_surge'));
  }
  if (goldKey === 'mengtian_pharaoh') {
    _ensureImg('ult:mengtian_pharaoh_anubis', ultVfxImg('mengtian_pharaoh_anubis'));
  }
  if (goldKey === 'zhaoyun_knight') {
    _ensureImg('ult:zhaoyun_knight_dash', ultVfxImg('zhaoyun_knight_dash'));
  }
}

/** 保持原图宽高比的高清贴图绘制（支持镜像、旋转、透明度与柔和辉光） */
function drawSpriteFit(ctx, im, x, y, targetW, opts = {}) {
  if (!im) return false;
  const alpha = opts.alpha != null ? clamp01(opts.alpha) : 1;
  if (alpha <= 0.01) return true;
  const ratio = im.naturalHeight / (im.naturalWidth || 1);
  const w = opts.targetH ? (opts.targetH / ratio) : targetW;
  const h = opts.targetH || (w * ratio);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (opts.blend) ctx.globalCompositeOperation = opts.blend;
  ctx.translate(x, y);
  if (opts.rot) ctx.rotate(opts.rot);
  ctx.scale(opts.flipX ? -1 : 1, opts.flipY ? -1 : 1);
  if (opts.glow && !isCompatMode()) {
    ctx.shadowColor = opts.glow;
    // 大尺寸贴图收紧高斯模糊半径，避免核显/教室机 60fps 掉帧
    const maxBlur = Math.max(w, h) >= 420 ? 10 : 16;
    ctx.shadowBlur = Math.min(opts.glowBlur || 12, maxBlur);
  }
  ctx.drawImage(im, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
  return true;
}

/* ============================================================================
 * 一、精细化手绘矢量粒子绘制基元（与 27 张高清贴图相辅相成）
 * ========================================================================== */

function drawBat(ctx, x, y, size, flap, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  const wy = Math.sin(flap) * size * 0.42;
  ctx.fillStyle = '#14050a';
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
  ctx.lineWidth = Math.max(1, size * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.16);
  ctx.quadraticCurveTo(size * 0.48, -size * 0.52 + wy, size, -size * 0.10 + wy * 1.15);
  ctx.quadraticCurveTo(size * 0.62, size * 0.08 + wy * 0.5, size * 0.46, size * 0.28 + wy * 0.3);
  ctx.quadraticCurveTo(size * 0.24, size * 0.10, 0, size * 0.22);
  ctx.quadraticCurveTo(-size * 0.24, size * 0.10, -size * 0.46, size * 0.28 + wy * 0.3);
  ctx.quadraticCurveTo(-size * 0.62, size * 0.08 + wy * 0.5, -size, -size * 0.10 + wy * 1.15);
  ctx.quadraticCurveTo(-size * 0.48, -size * 0.52 + wy, 0, -size * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fb7185';
  ctx.fillRect(-size * 0.09, -size * 0.06, size * 0.06, size * 0.05);
  ctx.fillRect(size * 0.03, -size * 0.06, size * 0.06, size * 0.05);
  ctx.restore();
}

function drawGothicRoseWindow(ctx, x, y, r, rot, alpha) {
  if (alpha <= 0.01 || r <= 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
  g.addColorStop(0, 'rgba(225, 29, 72, 0.40)');
  g.addColorStop(0.55, 'rgba(136, 19, 55, 0.20)');
  g.addColorStop(1, 'rgba(30, 5, 18, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.82)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.52)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i / 12) * Math.PI * 2);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 63, 94, 0.72)' : 'rgba(248, 250, 252, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r * 0.34, 0);
    ctx.quadraticCurveTo(r * 0.62, -r * 0.14, r * 0.82, 0);
    ctx.quadraticCurveTo(r * 0.62, r * 0.14, r * 0.34, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawSnowflake(ctx, x, y, r, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = '#e0f2fe';
  ctx.shadowColor = '#7dd3fc';
  ctx.shadowBlur = 8;
  ctx.lineWidth = Math.max(1.2, r * 0.11);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.26, -r * 0.76);
    ctx.moveTo(0, -r * 0.55); ctx.lineTo(-r * 0.26, -r * 0.76);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHolly(ctx, x, y, size, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = '#15803d';
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 1.1;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(s * size * 0.55, -size * 0.42, s * size, -size * 0.08);
    ctx.quadraticCurveTo(s * size * 0.60, size * 0.38, 0, 0);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#ef4444';
  for (const [bx, by] of [[0, -2], [-4, 3], [4, 3]]) {
    ctx.beginPath();
    ctx.arc(bx * (size / 18), by * (size / 18), size * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawChampagneBubble(ctx, x, y, r, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, 'rgba(255, 253, 240, 0.72)');
  g.addColorStop(0.65, 'rgba(253, 224, 138, 0.20)');
  g.addColorStop(1, 'rgba(245, 194, 86, 0.82)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255, 246, 204, 0.85)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x - r * 0.34, y - r * 0.34, Math.max(1.1, r * 0.22), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFourPointStar(ctx, x, y, r, rot, col, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPetal(ctx, x, y, size, rot, fillCol, rimCol, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = fillCol;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.72, -size * 0.55, size * 0.65, size * 0.55, 0, size);
  ctx.bezierCurveTo(-size * 0.55, size * 0.45, -size * 0.52, -size * 0.45, 0, -size);
  ctx.fill();
  if (rimCol) {
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawLightningBolt(ctx, x0, y0, x1, y1, seed, width, coreCol, glowCol, alpha, segs = 10) {
  if (alpha <= 0.01) return;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts = [{ x: x0, y: y0 }];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const amp = Math.sin(t * Math.PI) * Math.min(54, len * 0.13);
    const off = (hash(seed + i * 13.7) - 0.5) * 2 * amp;
    pts.push({ x: x0 + dx * t + nx * off, y: y0 + dy * t + ny * off });
  }
  pts.push({ x: x1, y: y1 });

  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = glowCol;
  ctx.shadowColor = glowCol;
  ctx.shadowBlur = 16;
  ctx.lineWidth = width * 2.3;
  ctx.beginPath();
  pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = coreCol;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

function drawCloudWisp(ctx, x, y, r, col, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  g.addColorStop(0, col);
  g.addColorStop(1, 'rgba(207, 250, 254, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawNorseRuneRing(ctx, x, y, rx, ry, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / Math.max(1, rx));
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = '#38bdf8';
  ctx.shadowColor = '#7dd3fc';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#fde68a';
  ctx.beginPath(); ctx.arc(0, 0, rx * 0.78, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2.1;
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i / 12) * Math.PI * 2);
    ctx.translate(0, -rx * 0.89);
    const kind = i % 4;
    ctx.beginPath();
    if (kind === 0) { ctx.moveTo(-4, 9); ctx.lineTo(-4, -9); ctx.lineTo(6, -3); ctx.moveTo(-4, -1); ctx.lineTo(5, 4); }
    else if (kind === 1) { ctx.moveTo(0, 9); ctx.lineTo(0, -9); ctx.moveTo(-6, -8); ctx.lineTo(0, -1); ctx.lineTo(6, -8); }
    else if (kind === 2) { ctx.moveTo(0, 9); ctx.lineTo(0, -9); ctx.moveTo(-6, -3); ctx.lineTo(0, -9); ctx.lineTo(6, -3); }
    else { ctx.moveTo(5, -9); ctx.lineTo(-5, -1); ctx.lineTo(5, 1); ctx.lineTo(-5, 9); }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawRaven(ctx, x, y, size, flap, flipX, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  if (flipX) ctx.scale(-1, 1);
  ctx.globalAlpha = clamp01(alpha);
  const w = Math.sin(flap) * size * 0.55;
  ctx.fillStyle = '#090d16';
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.82)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(size * 0.72, -size * 0.04);
  ctx.lineTo(size * 0.34, -size * 0.16);
  ctx.quadraticCurveTo(size * 0.06, -size * 0.78 + w, -size * 0.45, -size * 0.42 + w * 1.15);
  ctx.lineTo(-size * 0.16, -size * 0.04);
  ctx.lineTo(-size * 0.78, size * 0.16);
  ctx.lineTo(-size * 0.38, size * 0.24);
  ctx.quadraticCurveTo(-size * 0.06, size * 0.54 - w * 0.7, size * 0.26, size * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(size * 0.44, -size * 0.06, size * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawIceShard(ctx, x, y, len, w, rot, col, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(len, 0); ctx.lineTo(0, -w); ctx.lineTo(-len * 0.65, 0); ctx.lineTo(0, w);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawCheckeredRibbon(ctx, x0, y0, x1, y1, bend, width, phase, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  const steps = 16;
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5 + bend;
  const getPt = (t) => {
    const it = 1 - t;
    return {
      x: it * it * x0 + 2 * it * t * cx + t * t * x1,
      y: it * it * y0 + 2 * it * t * cy + t * t * y1 + Math.sin(t * 9 + phase) * 8,
    };
  };
  for (let i = 0; i < steps; i++) {
    const p0 = getPt(i / steps);
    const p1 = getPt((i + 1) / steps);
    const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const hw = width * (0.45 + 0.55 * Math.sin((i / steps) * Math.PI));
    for (let row = 0; row < 2; row++) {
      const r0 = -hw + row * hw;
      const r1 = r0 + hw;
      ctx.fillStyle = (i + row) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.beginPath();
      ctx.moveTo(p0.x + nx * r0, p0.y + ny * r0);
      ctx.lineTo(p1.x + nx * r0, p1.y + ny * r0);
      ctx.lineTo(p1.x + nx * r1, p1.y + ny * r1);
      ctx.lineTo(p0.x + nx * r1, p0.y + ny * r1);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFoxEmblem(ctx, x, y, scale, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = '#ef4444';
  ctx.shadowColor = '#f87171';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 3.2;
  ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 44); ctx.lineTo(36, 4); ctx.lineTo(44, -42); ctx.lineTo(14, -18);
  ctx.lineTo(0, -24); ctx.lineTo(-14, -18); ctx.lineTo(-44, -42); ctx.lineTo(-36, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef2f2';
  ctx.beginPath();
  ctx.moveTo(-22, -2); ctx.lineTo(-7, 4); ctx.lineTo(-18, 8); ctx.closePath();
  ctx.moveTo(22, -2); ctx.lineTo(7, 4); ctx.lineTo(18, 8); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpiderLily(ctx, x, y, r, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  for (let i = 0; i < 7; i++) {
    ctx.save();
    ctx.rotate((i / 7) * Math.PI * 2);
    ctx.strokeStyle = '#ef4444';
    ctx.shadowColor = '#dc2626';
    ctx.shadowBlur = 8;
    ctx.lineWidth = Math.max(1.8, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 0.35, -r * 0.45, r * 0.85, -r * 0.30, r, r * 0.18);
    ctx.stroke();
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.62, r * 1.16, -r * 0.44);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(r * 1.16, -r * 0.44, Math.max(1.5, r * 0.055), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawLassoRing(ctx, x, y, rx, ry, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = '#f59e0b';
  ctx.shadowColor = '#fbbf24';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawShellCasing(ctx, x, y, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 1;
  ctx.fillRect(-7, -2.8, 14, 5.6);
  ctx.strokeRect(-7, -2.8, 14, 5.6);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(-7, -3.2, 3, 6.4);
  ctx.restore();
}

function drawIridescentBubble(ctx, x, y, r, phase, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.1, x, y, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
  g.addColorStop(0.5, 'rgba(192, 132, 252, 0.28)');
  g.addColorStop(0.85, 'rgba(167, 139, 250, 0.58)');
  g.addColorStop(1, 'rgba(244, 114, 182, 0.85)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = Math.sin(phase) > 0 ? 'rgba(233, 213, 255, 0.88)' : 'rgba(253, 230, 138, 0.82)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x - r * 0.34, y - r * 0.32, Math.max(1.2, r * 0.22), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawStrawberry(ctx, x, y, size, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = '#e11d48';
  ctx.strokeStyle = '#fda4af';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, size);
  ctx.bezierCurveTo(size * 0.9, size * 0.2, size * 0.72, -size * 0.75, 0, -size * 0.62);
  ctx.bezierCurveTo(-size * 0.72, -size * 0.75, -size * 0.9, size * 0.2, 0, size);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.moveTo(-size * 0.52, -size * 0.55); ctx.lineTo(0, -size * 0.95);
  ctx.lineTo(size * 0.52, -size * 0.55); ctx.lineTo(0, -size * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fef08a';
  for (const [sx, sy] of [[-0.22, -0.1], [0.22, -0.1], [0, 0.25], [-0.14, 0.45], [0.16, 0.42]]) {
    ctx.beginPath(); ctx.arc(sx * size, sy * size, 1.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawIceCube(ctx, x, y, size, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  const hs = size * 0.5;
  ctx.fillStyle = 'rgba(224, 242, 254, 0.52)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(-hs, -hs, size, size, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath(); ctx.moveTo(-hs + 3, -hs + 3); ctx.lineTo(hs * 0.35, -hs + 3); ctx.lineTo(-hs + 3, hs * 0.35); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawMintLeaf(ctx, x, y, size, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = '#16a34a';
  ctx.strokeStyle = '#bbf7d0';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -size); ctx.quadraticCurveTo(size * 0.75, 0, 0, size); ctx.quadraticCurveTo(-size * 0.75, 0, 0, -size);
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -size * 0.8); ctx.lineTo(0, size * 0.8); ctx.stroke();
  ctx.restore();
}

function drawBrassGear(ctx, x, y, r, teeth, rot, col, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = col;
  ctx.fillStyle = 'rgba(217, 155, 42, 0.14)';
  ctx.lineWidth = Math.max(1.4, r * 0.045);
  ctx.beginPath();
  const inner = r * 0.84;
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.32) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.50) / teeth) * Math.PI * 2;
    const a3 = ((i + 0.82) / teeth) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
    ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r);
    ctx.lineTo(Math.cos(a3) * inner, Math.sin(a3) * inner);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.20, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawGardenia(ctx, x, y, r, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * Math.PI * 2);
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(r * 0.48, 0, r * 0.48, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMacaron(ctx, x, y, size, rot, col, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(0, -size * 0.28, size * 0.65, size * 0.30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, size * 0.28, size * 0.65, size * 0.30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(-size * 0.60, -size * 0.10, size * 1.20, size * 0.20);
  ctx.restore();
}

function drawObsidianFeather(ctx, x, y, len, rot, goldTip, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
  g.addColorStop(0, '#0f070c');
  g.addColorStop(0.6, goldTip ? '#881337' : '#27131e');
  g.addColorStop(1, goldTip ? '#fbbf24' : '#e11d48');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-len * 0.55, 0);
  ctx.quadraticCurveTo(-len * 0.05, -len * 0.28, len * 0.52, -len * 0.04);
  ctx.quadraticCurveTo(len * 0.06, len * 0.24, -len * 0.55, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = goldTip ? 'rgba(254, 240, 138, 0.85)' : 'rgba(251, 113, 133, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-len * 0.48, 0);
  ctx.quadraticCurveTo(0, -len * 0.04, len * 0.44, -len * 0.02);
  ctx.stroke();
  ctx.restore();
}

function drawShatteredHalo(ctx, x, y, r, rot, alpha) {
  if (alpha <= 0.01 || r <= 4) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = '#fbbf24';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 16;
  ctx.lineWidth = 3.2;
  // 断裂的哥特棘刺金环（留出顶部残缺裂口）
  ctx.beginPath(); ctx.arc(0, 0, r, -1.25, Math.PI * 1.48); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#fef08a';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.84, -1.20, Math.PI * 1.45); ctx.stroke();
  // 太阳棘刺射线
  ctx.fillStyle = '#fde68a';
  for (let i = 0; i < 16; i++) {
    const ang = -1.2 + (i / 15) * (Math.PI * 1.85);
    const sp = i % 2 === 0 ? r * 0.42 : r * 0.24;
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(r * 0.96, -3.5);
    ctx.lineTo(r + sp, 0);
    ctx.lineTo(r * 0.96, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawGoldButterfly(ctx, x, y, size, flap, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  const wingX = Math.max(0.25, Math.abs(Math.cos(flap)));
  ctx.shadowColor = '#fde68a';
  ctx.shadowBlur = 10;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s * wingX, 1);
    const g = ctx.createRadialGradient(size * 0.35, -size * 0.15, size * 0.05, size * 0.4, 0, size * 0.9);
    g.addColorStop(0, 'rgba(255, 253, 240, 0.95)');
    g.addColorStop(0.55, 'rgba(253, 224, 138, 0.72)');
    g.addColorStop(1, 'rgba(217, 169, 64, 0.32)');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.88)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(size * 0.35, -size * 0.88, size * 1.15, -size * 0.58, size * 0.82, -size * 0.04);
    ctx.bezierCurveTo(size * 1.05, size * 0.35, size * 0.52, size * 0.82, 0, size * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(-1.2, -size * 0.28, 2.4, size * 0.58);
  ctx.restore();
}

function drawGoldenApple(ctx, x, y, r, rot, pulse, alpha) {
  if (alpha <= 0.01 || r <= 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp01(alpha);

  // 圣果柔光晕轮
  const haloR = r * (2.2 + pulse * 0.7);
  const hg = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, haloR);
  hg.addColorStop(0, 'rgba(255, 253, 235, 0.85)');
  hg.addColorStop(0.45, 'rgba(253, 224, 71, 0.45)');
  hg.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(0, 0, haloR, 0, Math.PI * 2); ctx.fill();

  ctx.rotate(rot);
  // 立体流金苹果主体
  const ag = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.08, 0, 0, r * 1.15);
  ag.addColorStop(0, '#fffef2');
  ag.addColorStop(0.32, '#fef08a');
  ag.addColorStop(0.70, '#f59e0b');
  ag.addColorStop(1, '#92400e');
  ctx.fillStyle = ag;
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.88)';
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.72);
  ctx.bezierCurveTo(r * 0.55, -r * 1.08, r * 1.12, -r * 0.42, r * 0.88, r * 0.36);
  ctx.bezierCurveTo(r * 0.68, r * 0.96, r * 0.22, r * 1.04, 0, r * 0.84);
  ctx.bezierCurveTo(-r * 0.22, r * 1.04, -r * 0.68, r * 0.96, -r * 0.88, r * 0.36);
  ctx.bezierCurveTo(-r * 1.12, -r * 0.42, -r * 0.55, -r * 1.08, 0, -r * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 苹果果蒂与鎏金嫩叶
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.74);
  ctx.quadraticCurveTo(r * 0.08, -r * 1.12, r * 0.22, -r * 1.24);
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(r * 0.06, -r * 0.96);
  ctx.quadraticCurveTo(r * 0.56, -r * 1.32, r * 0.74, -r * 0.92);
  ctx.quadraticCurveTo(r * 0.40, -r * 0.78, r * 0.06, -r * 0.96);
  ctx.fill();

  // 高光星芒
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.28, r * 0.16, r * 0.28, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWoodlandFairy(ctx, x, y, size, flap, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);

  // 精灵周身星辉光晕
  const ag = ctx.createRadialGradient(0, 0, 1, 0, 0, size * 1.45);
  ag.addColorStop(0, 'rgba(255, 253, 240, 0.92)');
  ag.addColorStop(0.42, 'rgba(253, 224, 138, 0.48)');
  ag.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = ag;
  ctx.beginPath(); ctx.arc(0, 0, size * 1.45, 0, Math.PI * 2); ctx.fill();

  // 四片半透明流光精灵翼（高频轻振）
  const wf = 0.42 + Math.abs(Math.sin(flap)) * 0.68;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s * wf, 1);
    ctx.fillStyle = 'rgba(254, 249, 195, 0.78)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 0.9;
    // 上翼
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.08);
    ctx.bezierCurveTo(size * 0.45, -size * 0.92, size * 1.28, -size * 0.56, size * 0.95, -size * 0.04);
    ctx.quadraticCurveTo(size * 0.48, size * 0.08, 0, -size * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 下翼
    ctx.beginPath();
    ctx.moveTo(0, size * 0.04);
    ctx.bezierCurveTo(size * 0.52, size * 0.06, size * 0.88, size * 0.54, size * 0.44, size * 0.68);
    ctx.quadraticCurveTo(size * 0.16, size * 0.44, 0, size * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 纤细发光精灵剪影（头 + 拖曳裙摆光尾）
  ctx.fillStyle = '#fffef5';
  ctx.beginPath();
  ctx.arc(0, -size * 0.24, size * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-size * 0.12, -size * 0.08);
  ctx.quadraticCurveTo(0, -size * 0.12, size * 0.12, -size * 0.08);
  ctx.lineTo(size * 0.22, size * 0.56);
  ctx.quadraticCurveTo(0, size * 0.72, -size * 0.22, size * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGoldenVortex(ctx, cx, cy, maxR, phase, dir, alpha) {
  if (alpha <= 0.01 || maxR <= 8) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = clamp01(alpha);

  // 底层金色旋涡辉光核心（吞没目标的璀璨光幕）
  const cg = ctx.createRadialGradient(0, 0, maxR * 0.06, 0, 0, maxR * 1.15);
  cg.addColorStop(0, 'rgba(255, 253, 235, 0.78)');
  cg.addColorStop(0.32, 'rgba(253, 224, 71, 0.46)');
  cg.addColorStop(0.68, 'rgba(245, 158, 11, 0.22)');
  cg.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.arc(0, 0, maxR * 1.15, 0, Math.PI * 2); ctx.fill();

  // 8 道由宽渐细的流金绸带螺旋臂（实体渐变绸带，绝非粗硬线条）
  const arms = 8;
  for (let a = 0; a < arms; a++) {
    const baseAng = (a / arms) * Math.PI * 2 + phase * dir;
    ctx.save();
    const steps = 20;
    const outerPts = [];
    const innerPts = [];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const r = maxR * (0.12 + 0.92 * t);
      const ang = baseAng + t * 2.45 * dir;
      const halfW = (1 - t * 0.78) * Math.sin(Math.min(1, t * 2.4) * Math.PI * 0.5) * (maxR * 0.095);
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      outerPts.push([cosA * (r + halfW), sinA * (r + halfW) * 0.84]);
      innerPts.push([cosA * Math.max(4, r - halfW), sinA * Math.max(4, r - halfW) * 0.84]);
    }
    const rg = ctx.createRadialGradient(0, 0, maxR * 0.1, 0, 0, maxR);
    rg.addColorStop(0, 'rgba(255, 254, 240, 0.82)');
    rg.addColorStop(0.45, a % 2 === 0 ? 'rgba(253, 224, 71, 0.62)' : 'rgba(254, 243, 199, 0.56)');
    rg.addColorStop(0.85, 'rgba(245, 158, 11, 0.24)');
    rg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    outerPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
    for (let idx = innerPts.length - 1; idx >= 0; idx--) ctx.lineTo(innerPts[idx][0], innerPts[idx][1]);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawGinkgoLeaf(ctx, x, y, size, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createLinearGradient(0, size * 0.5, 0, -size * 0.7);
  g.addColorStop(0, '#b45309');
  g.addColorStop(0.55, '#f59e0b');
  g.addColorStop(1, '#fef08a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.45);
  ctx.lineTo(-size * 0.76, -size * 0.32);
  ctx.quadraticCurveTo(-size * 0.36, -size * 0.76, -size * 0.06, -size * 0.58);
  ctx.lineTo(0, -size * 0.32);
  ctx.lineTo(size * 0.06, -size * 0.58);
  ctx.quadraticCurveTo(size * 0.36, -size * 0.76, size * 0.76, -size * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(254, 249, 195, 0.78)';
  ctx.lineWidth = 1.0;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, size * 0.45);
  ctx.lineTo(0, size * 0.82);
  ctx.stroke();
  ctx.restore();
}

function drawImperialBagua(ctx, x, y, rx, ry, rot, alpha) {
  if (alpha <= 0.01 || rx <= 4) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / Math.max(1, rx));
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = '#f59e0b';
  ctx.shadowColor = '#fbbf24';
  ctx.shadowBlur = 16;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * rx;
    const py = Math.sin(a) * rx;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, rx * 0.76, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.translate(0, -rx * 0.86);
    for (let b = 0; b < 3; b++) {
      const yy = (b - 1) * 6;
      const split = ((i >> b) & 1) === 1;
      ctx.beginPath();
      if (split) {
        ctx.moveTo(-12, yy); ctx.lineTo(-2.5, yy);
        ctx.moveTo(2.5, yy); ctx.lineTo(12, yy);
      } else {
        ctx.moveTo(-12, yy); ctx.lineTo(12, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawGlassShard(ctx, x, y, size, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createLinearGradient(-size, -size * 0.5, size, size * 0.5);
  g.addColorStop(0, 'rgba(226, 232, 240, 0.88)');
  g.addColorStop(0.45, 'rgba(56, 189, 248, 0.36)');
  g.addColorStop(0.75, 'rgba(15, 23, 42, 0.65)');
  g.addColorStop(1, 'rgba(248, 250, 252, 0.92)');
  ctx.fillStyle = g;
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.92)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-size * 0.78, -size * 0.22);
  ctx.lineTo(size * 0.26, -size * 0.66);
  ctx.lineTo(size * 0.86, size * 0.14);
  ctx.lineTo(-size * 0.18, size * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTacticalReticle(ctx, x, y, r, rot, alpha) {
  if (alpha <= 0.01 || r <= 4) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = '#ef4444';
  ctx.shadowColor = '#f97316';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(r * 0.62, 0); ctx.lineTo(r * 1.24, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#fb923c';
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTacticalMissile(ctx, x, y, angle, scale, flamePhase, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp01(alpha);

  // 高能尾焰喷流（白炽内芯 + 橘红炽焰外焰）
  const fLen = 96 + Math.sin(flamePhase) * 20;
  const fg = ctx.createLinearGradient(-46, 0, -46 - fLen, 0);
  fg.addColorStop(0, '#fffbeb');
  fg.addColorStop(0.28, '#facc15');
  fg.addColorStop(0.62, '#f97316');
  fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-44, -10);
  ctx.quadraticCurveTo(-44 - fLen * 0.55, -20, -44 - fLen, 0);
  ctx.quadraticCurveTo(-44 - fLen * 0.55, 20, -44, 10);
  ctx.closePath();
  ctx.fill();

  // 后置稳定尾翼
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.4;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-26, s * 10);
    ctx.lineTo(-46, s * 28);
    ctx.lineTo(-46, s * 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 玄黑银灰战术弹体 + 红色高危弹头环
  const bg = ctx.createLinearGradient(0, -14, 0, 14);
  bg.addColorStop(0, '#cbd5e1');
  bg.addColorStop(0.42, '#334155');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-46, -10);
  ctx.lineTo(36, -11);
  ctx.quadraticCurveTo(64, -7, 76, 0);
  ctx.quadraticCurveTo(64, 7, 36, 11);
  ctx.lineTo(-46, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // 红色警示弹头环 & 金色高光脊线
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(22, -10.5, 11, 21);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillRect(-38, -6.5, 62, 3);
  ctx.restore();
}

function drawMushroomCloud(ctx, cx, baseY, progress, alpha) {
  if (alpha <= 0.01 || progress <= 0.01) return;
  const rise = easeOutCubic(clamp01(progress * 1.15));
  const stemH = 70 + rise * 285;
  const capY = baseY - stemH;
  const capRx = 72 + rise * 172;
  const capRy = 42 + rise * 92;

  ctx.save();
  ctx.globalAlpha = clamp01(alpha);

  // 1. 底部翻涌冲击尘裙
  for (let i = -3; i <= 3; i++) {
    const px = cx + i * (26 + rise * 24);
    const py = baseY + 6 + Math.abs(i) * 3;
    const rr = 34 + rise * 26 - Math.abs(i) * 3;
    const dg = ctx.createRadialGradient(px, py - 8, 4, px, py, rr);
    dg.addColorStop(0, 'rgba(254, 215, 170, 0.72)');
    dg.addColorStop(0.45, 'rgba(120, 53, 15, 0.65)');
    dg.addColorStop(1, 'rgba(28, 25, 23, 0)');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.ellipse(px, py, rr * 1.35, rr * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 2. 炽热火柱茎干（自下而上涌升）
  const stemW = 28 + rise * 22;
  const sg = ctx.createLinearGradient(cx - stemW, baseY, cx + stemW, baseY);
  sg.addColorStop(0, 'rgba(41, 37, 36, 0.88)');
  sg.addColorStop(0.28, 'rgba(234, 88, 12, 0.92)');
  sg.addColorStop(0.50, 'rgba(254, 249, 195, 0.96)');
  sg.addColorStop(0.72, 'rgba(234, 88, 12, 0.92)');
  sg.addColorStop(1, 'rgba(41, 37, 36, 0.88)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(cx - stemW * 1.45, baseY + 8);
  ctx.quadraticCurveTo(cx - stemW * 0.65, baseY - stemH * 0.5, cx - stemW * 1.15, capY + 26);
  ctx.lineTo(cx + stemW * 1.15, capY + 26);
  ctx.quadraticCurveTo(cx + stemW * 0.65, baseY - stemH * 0.5, cx + stemW * 1.45, baseY + 8);
  ctx.closePath();
  ctx.fill();

  // 3. 白色超音速凝结云环（Wilson 环）
  const ringY = baseY - stemH * 0.52;
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.82)';
  ctx.shadowColor = '#fde68a';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 5.5 - rise * 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, ringY, stemW * 2.2 + rise * 48, 14 + rise * 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 4. 蘑菇云冠顶：暗烟外廓 + 滚烫橘金内焰团
  const lobes = [
    { ox: -0.68, oy: 0.16, r: 0.56 },
    { ox: 0.68, oy: 0.16, r: 0.56 },
    { ox: -0.38, oy: -0.22, r: 0.66 },
    { ox: 0.38, oy: -0.22, r: 0.66 },
    { ox: 0, oy: -0.34, r: 0.74 },
    { ox: 0, oy: 0.14, r: 0.68 },
  ];
  for (const lb of lobes) {
    const lx = cx + lb.ox * capRx;
    const ly = capY + lb.oy * capRy;
    const lr = capRy * lb.r;
    const cg = ctx.createRadialGradient(lx, ly + lr * 0.18, lr * 0.08, lx, ly, lr * 1.25);
    cg.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
    cg.addColorStop(0.32, 'rgba(251, 146, 60, 0.92)');
    cg.addColorStop(0.68, 'rgba(154, 52, 18, 0.86)');
    cg.addColorStop(0.90, 'rgba(41, 37, 36, 0.82)');
    cg.addColorStop(1, 'rgba(24, 24, 27, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(lx, ly, lr * 1.32, lr * 1.05, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/* ---------- 蒙恬·曜沙法老 & 赵云·苍穹龙骑 专属精细化矢量图元 ---------- */

function drawSolarDiskRing(ctx, x, y, rx, ry, rot, alpha) {
  if (alpha <= 0.01 || rx <= 4) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp01(alpha);
  ctx.save();
  ctx.scale(1, ry / rx);
  ctx.rotate(rot);
  const g = ctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
  g.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
  g.addColorStop(0.55, 'rgba(217, 119, 6, 0.22)');
  g.addColorStop(1, 'rgba(120, 53, 15, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = '#fbbf24';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, rx * 0.80, 0, Math.PI * 2); ctx.stroke();

  // 16 道古埃及烈日神芒
  ctx.fillStyle = '#fde68a';
  for (let i = 0; i < 16; i++) {
    ctx.save();
    ctx.rotate((i / 16) * Math.PI * 2);
    const sp = i % 2 === 0 ? rx * 0.26 : rx * 0.15;
    ctx.beginPath();
    ctx.moveTo(rx * 0.96, -4);
    ctx.lineTo(rx + sp, 0);
    ctx.lineTo(rx * 0.96, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}

function drawGoldenScarab(ctx, x, y, size, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  // 黄金展翼
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 1.1;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(s * size * 0.55, -size * 0.42, s * size * 1.15, -size * 0.12);
    ctx.quadraticCurveTo(s * size * 0.70, size * 0.26, 0, size * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // 青金石甲背与金边
  ctx.fillStyle = '#0f766e';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.26, size * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath(); ctx.arc(0, -size * 0.42, size * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSandShard(ctx, x, y, size, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.75);
  ctx.lineTo(size * 0.52, -size * 0.12);
  ctx.lineTo(size * 0.26, size * 0.70);
  ctx.lineTo(-size * 0.48, size * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFloatingPyramid(ctx, x, y, size, pulse, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp01(alpha);
  // 塔底青金石圣光柱
  const beam = ctx.createLinearGradient(0, size * 0.28, 0, size * 1.45);
  beam.addColorStop(0, `rgba(254, 240, 138, ${0.72 * alpha})`);
  beam.addColorStop(0.45, `rgba(45, 212, 191, ${0.38 * alpha})`);
  beam.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-size * 0.48, size * 0.30);
  ctx.lineTo(size * 0.48, size * 0.30);
  ctx.lineTo(size * 0.85, size * 1.45);
  ctx.lineTo(-size * 0.85, size * 1.45);
  ctx.closePath();
  ctx.fill();

  // 金字塔主体左/右受光面（3D 浮空石雕层次）
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.78);
  ctx.lineTo(-size * 0.82, size * 0.32);
  ctx.lineTo(0, size * 0.46);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.78);
  ctx.lineTo(size * 0.82, size * 0.32);
  ctx.lineTo(0, size * 0.46);
  ctx.closePath();
  ctx.fill();

  // 青金石横带铭文与太阳之眼
  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-size * 0.56, size * 0.06);
  ctx.lineTo(0, size * 0.18);
  ctx.lineTo(size * 0.56, size * 0.06);
  ctx.stroke();

  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.78);
  ctx.lineTo(-size * 0.82, size * 0.32);
  ctx.lineTo(0, size * 0.46);
  ctx.lineTo(size * 0.82, size * 0.32);
  ctx.closePath();
  ctx.stroke();

  // 塔尖炽亮太阳核
  const glowR = size * (0.20 + pulse * 0.08);
  const coreG = ctx.createRadialGradient(0, -size * 0.32, 2, 0, -size * 0.32, glowR);
  coreG.addColorStop(0, '#ffffff');
  coreG.addColorStop(0.5, 'rgba(253, 224, 71, 0.85)');
  coreG.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = coreG;
  ctx.beginPath(); ctx.arc(0, -size * 0.32, glowR, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPharaohAxeArc(ctx, x, y, dir, scale, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createLinearGradient(-150, -90, 150, 90);
  g.addColorStop(0, 'rgba(217, 119, 6, 0)');
  g.addColorStop(0.35, 'rgba(245, 158, 11, 0.86)');
  g.addColorStop(0.68, 'rgba(254, 240, 138, 0.96)');
  g.addColorStop(1, 'rgba(45, 212, 191, 0.92)');
  ctx.fillStyle = g;
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(-140, -108);
  ctx.quadraticCurveTo(96, -120, 156, 10);
  ctx.quadraticCurveTo(88, 118, -110, 116);
  ctx.quadraticCurveTo(64, 52, 74, 4);
  ctx.quadraticCurveTo(58, -58, -140, -108);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGoldenFeather(ctx, x, y, len, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
  g.addColorStop(0, '#fffbeb');
  g.addColorStop(0.55, '#fde047');
  g.addColorStop(1, '#d97706');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-len * 0.52, 0);
  ctx.quadraticCurveTo(-len * 0.05, -len * 0.26, len * 0.52, -len * 0.03);
  ctx.quadraticCurveTo(len * 0.04, len * 0.24, -len * 0.52, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-len * 0.45, 0);
  ctx.lineTo(len * 0.42, -len * 0.01);
  ctx.stroke();
  ctx.restore();
}

function drawPrismCrystal(ctx, x, y, size, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createLinearGradient(-size, -size, size, size);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.32, '#7dd3fc');
  g.addColorStop(0.66, '#a5b4fc');
  g.addColorStop(1, '#2563eb');
  ctx.fillStyle = g;
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.46, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.46, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.82);
  ctx.lineTo(0, size * 0.82);
  ctx.stroke();
  ctx.restore();
}

function drawSanctuaryHalo(ctx, x, y, rx, ry, rot, alpha) {
  if (alpha <= 0.01 || rx <= 4) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp01(alpha);
  ctx.save();
  ctx.scale(1, ry / rx);
  ctx.rotate(rot);
  ctx.strokeStyle = '#93c5fd';
  ctx.shadowColor = '#3b82f6';
  ctx.shadowBlur = 16;
  ctx.lineWidth = 3.0;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, rx * 0.84, 0, Math.PI * 2); ctx.stroke();
  // 哥特八角圣星线纹
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.72)' : 'rgba(186, 230, 253, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx * 0.48, 0);
    ctx.lineTo(rx * 0.98, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}

function drawDragonLanceBeam(ctx, x, y, ang, len, thick, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = clamp01(alpha);
  const g = ctx.createLinearGradient(-len * 0.55, 0, len * 0.55, 0);
  g.addColorStop(0, 'rgba(37, 99, 235, 0)');
  g.addColorStop(0.32, 'rgba(59, 130, 246, 0.84)');
  g.addColorStop(0.72, 'rgba(224, 242, 254, 0.98)');
  g.addColorStop(0.92, '#fde047');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.shadowColor = '#60a5fa';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(-len * 0.55, 0);
  ctx.lineTo(len * 0.18, -thick * 0.5);
  ctx.lineTo(len * 0.56, 0);
  ctx.lineTo(len * 0.18, thick * 0.5);
  ctx.closePath();
  ctx.fill();
  // 白炽枪芯细线
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-len * 0.35, 0);
  ctx.lineTo(len * 0.22, -thick * 0.16);
  ctx.lineTo(len * 0.50, 0);
  ctx.lineTo(len * 0.22, thick * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* --- 阴丽华·星翼机蝶 零卡顿科幻机神级矢量基元（全程零 shadowBlur，纯单次合批 + lighter 叠加稳 60fps） --- */

/** 赛博星穹全息空间：单次合批透视网格地板 + 顶部/底部战术 HUD 标尺 + 横扫量子激光扫描波 */
function drawSeraphCyberArena(ctx, p, dir, dst, alpha) {
  if (alpha <= 0.02) return;
  const W = 1440;
  const H = 810;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1) 透视全息星穹网格（全部合批为 1 次 beginPath/stroke，耗时 <0.15ms）
  const horizonY = 476;
  const bottomY = 810;
  ctx.globalAlpha = clamp01(alpha) * 0.24;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  // 水平透视纬线（指数间距模拟纵深）
  for (let i = 0; i <= 7; i++) {
    const f = i / 7;
    const y = horizonY + (bottomY - horizonY) * (f * f);
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  // 放射透视经线（从远方消失点展开）
  const vpX = W * 0.5;
  for (let i = -8; i <= 8; i++) {
    const bx = vpX + i * 165;
    const tx = vpX + i * 38;
    ctx.moveTo(tx, horizonY);
    ctx.lineTo(bx, bottomY);
  }
  ctx.stroke();

  // 地平线微光带
  ctx.globalAlpha = clamp01(alpha) * 0.34;
  ctx.strokeStyle = '#a5f3fc';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(W, horizonY);
  ctx.stroke();

  // 2) 顶/底极简科幻 HUD 战术标尺与四角坐标折线（零文字纯精密几何）
  ctx.globalAlpha = clamp01(alpha) * 0.42;
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // 上下宽屏电影战术边界线
  ctx.moveTo(56, 36); ctx.lineTo(420, 36);
  ctx.moveTo(W - 420, 36); ctx.lineTo(W - 56, 36);
  ctx.moveTo(56, H - 34); ctx.lineTo(380, H - 34);
  ctx.moveTo(W - 380, H - 34); ctx.lineTo(W - 56, H - 34);
  // 细密刻度齿
  for (let i = 0; i < 14; i++) {
    const x1 = 96 + i * 22;
    const h1 = i % 4 === 0 ? 9 : 4;
    ctx.moveTo(x1, 36); ctx.lineTo(x1, 36 + h1);
    const x2 = W - 96 - i * 22;
    ctx.moveTo(x2, 36); ctx.lineTo(x2, 36 + h1);
  }
  ctx.stroke();

  // 3) 敌方周围精密战术锁敌大角标（随入场向敌心收束锁定！）
  const lockEase = easeOutCubic(clamp01(p * 3.2));
  const halfW = 198 - lockEase * 32;
  const halfH = 178 - lockEase * 24;
  const arm = 28;
  const lx = dst.x - halfW;
  const rx = dst.x + halfW;
  const ty = dst.y - halfH;
  const by = dst.y + halfH;
  ctx.globalAlpha = clamp01(alpha) * 0.68;
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(lx, ty + arm); ctx.lineTo(lx, ty); ctx.lineTo(lx + arm, ty);
  ctx.moveTo(rx - arm, ty); ctx.lineTo(rx, ty); ctx.lineTo(rx, ty + arm);
  ctx.moveTo(lx, by - arm); ctx.lineTo(lx, by); ctx.lineTo(lx + arm, by);
  ctx.moveTo(rx - arm, by); ctx.lineTo(rx, by); ctx.lineTo(rx, by - arm);
  ctx.stroke();

  // 4) 第 1 幕横扫全场的冰青量子扫描激光平面（0.05 -> 0.30）
  if (p >= 0.05 && p <= 0.32) {
    const st = (p - 0.05) / 0.27;
    const sx = dir > 0 ? (-60 + (W + 120) * easeInOutQuad(st)) : (W + 60 - (W + 120) * easeInOutQuad(st));
    const sa = Math.sin(st * Math.PI) * clamp01(alpha);
    const sg = ctx.createLinearGradient(sx - 90 * dir, 0, sx + 12 * dir, 0);
    sg.addColorStop(0, 'rgba(56, 189, 248, 0)');
    sg.addColorStop(0.82, `rgba(103, 232, 249, ${sa * 0.42})`);
    sg.addColorStop(1, `rgba(255, 255, 255, ${sa * 0.88})`);
    ctx.fillStyle = sg;
    ctx.fillRect(Math.min(sx - 90 * dir, sx + 12 * dir), 0, 102, H);
  }
  ctx.restore();
}

/** 背后巨幅全息星翼机神圣翼（无贴图时的超高颜值机甲六翼兜底，全程零 shadowBlur） */
function drawSeraphMechaWingsFallback(ctx, x, y, span, flap, alpha) {
  if (alpha <= 0.02 || span <= 20) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp01(alpha);
  ctx.globalCompositeOperation = 'lighter';
  const f = 1 + Math.sin(flap) * 0.045;
  const hw = span * 0.5;

  // 中心推进器星环核心
  const coreG = ctx.createRadialGradient(0, 0, 6, 0, 0, hw * 0.42);
  coreG.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
  coreG.addColorStop(0.35, 'rgba(103, 232, 249, 0.52)');
  coreG.addColorStop(0.75, 'rgba(167, 139, 250, 0.22)');
  coreG.addColorStop(1, 'rgba(99, 102, 241, 0)');
  ctx.fillStyle = coreG;
  ctx.beginPath(); ctx.arc(0, 0, hw * 0.42, 0, Math.PI * 2); ctx.fill();

  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, f);

    // 上翼主推进器装甲翼刃（珠白金边 + 幻紫晶蓝能量翼膜）
    const ug = ctx.createLinearGradient(0, -10, hw, -hw * 0.58);
    ug.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    ug.addColorStop(0.42, 'rgba(103, 232, 249, 0.78)');
    ug.addColorStop(0.82, 'rgba(167, 139, 250, 0.62)');
    ug.addColorStop(1, 'rgba(196, 181, 253, 0.14)');
    ctx.fillStyle = ug;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(18, -14);
    ctx.lineTo(hw * 0.52, -hw * 0.48);
    ctx.lineTo(hw * 1.04, -hw * 0.62);
    ctx.lineTo(hw * 0.88, -hw * 0.14);
    ctx.lineTo(hw * 0.42, -hw * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 上翼悬浮外侧推进器副刃（3 根凌厉科幻羽刃）
    ctx.fillStyle = 'rgba(224, 242, 254, 0.86)';
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.6;
    const blades = [
      [0.32, -0.44, 0.84, -0.78, 0.74, -0.58],
      [0.58, -0.18, 1.08, -0.32, 0.94, -0.14],
      [0.44,  0.04, 0.96,  0.06, 0.80,  0.18],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of blades) {
      ctx.beginPath();
      ctx.moveTo(hw * x1, hw * y1);
      ctx.lineTo(hw * x2, hw * y2);
      ctx.lineTo(hw * x3, hw * y3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 下翼晶蝶燕尾光膜（优雅科幻蝴蝶下翅）
    const lg = ctx.createLinearGradient(0, 10, hw * 0.75, hw * 0.55);
    lg.addColorStop(0, 'rgba(224, 242, 254, 0.82)');
    lg.addColorStop(0.50, 'rgba(139, 92, 246, 0.64)');
    lg.addColorStop(1, 'rgba(56, 189, 248, 0.12)');
    ctx.fillStyle = lg;
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(22, 12);
    ctx.lineTo(hw * 0.76, hw * 0.24);
    ctx.lineTo(hw * 0.54, hw * 0.56);
    ctx.lineTo(hw * 0.34, hw * 0.44);
    ctx.lineTo(hw * 0.20, hw * 0.62);
    ctx.lineTo(14, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 机械翼骨骼关节光环
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(hw * 0.34, -hw * 0.16, hw * 0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** 敌方六边形全息能量禁锢牢笼（6 根冰青半透明竖棱柱 + 扫描激光波） */
function drawSeraphHoloCage(ctx, x, y, rx, topY, botY, rot, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const a = clamp01(alpha);
  const h = botY - topY;
  // 6 根立体透视全息柱
  for (let i = 0; i < 6; i++) {
    const ang = rot + (i / 6) * Math.PI * 2;
    const px = x + Math.cos(ang) * rx;
    const depth = (Math.sin(ang) + 1) * 0.5; // 0 = 后景, 1 = 前景
    const colA = a * (0.20 + depth * 0.48);
    const w = 3.5 + depth * 5.0;
    const g = ctx.createLinearGradient(px, topY, px, botY);
    g.addColorStop(0, `rgba(254, 240, 138, ${colA * 0.8})`);
    g.addColorStop(0.28, `rgba(103, 232, 249, ${colA})`);
    g.addColorStop(0.75, `rgba(167, 139, 250, ${colA * 0.85})`);
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - w * 0.5, topY, w, h);
  }
  // 牢笼内部横向高频扫描环
  const scanY = topY + ((rot * 120) % h + h) % h;
  ctx.globalAlpha = a * 0.65;
  ctx.strokeStyle = '#a5f3fc';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(x, scanY, rx, rx * 0.24, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** 阴丽华身前展开的半透明全息战术操控环（指挥齐射时极具机神操纵感） */
function drawSeraphTacticalConsole(ctx, x, y, dir, r, p, alpha) {
  if (alpha <= 0.02 || r <= 6) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * 0.52, 1); // 侧倾透视立体全息屏
  ctx.globalAlpha = clamp01(alpha);
  ctx.globalCompositeOperation = 'lighter';

  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2.0;
  ctx.setLineDash([r * 0.45, r * 0.22]);
  ctx.save();
  ctx.rotate(p * 3.2);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]);

  // 3 块悬空全息指令光片
  ctx.fillStyle = 'rgba(103, 232, 249, 0.36)';
  for (let i = -1; i <= 1; i++) {
    const oy = i * r * 0.44;
    ctx.fillRect(-r * 0.42, oy - 5, r * 0.84, 10);
  }
  ctx.restore();
}

/** 天基星穹离子主炮（高清主炮贴图采用垂直裁切直贯落下 + 适度流光脉冲叠层，无贴图自动全强渲染 4 层离子巨柱） */
function drawSeraphOrbitalPillar(ctx, pillarIm, x, topY, groundY, u, alpha, scaleW = 1) {
  if (u <= 0 || u >= 1 || alpha <= 0.02) return;
  const env = u < 0.14 ? easeOutCubic(u / 0.14) : (u > 0.70 ? clamp01((1 - u) / 0.30) : 1);
  const a = env * clamp01(alpha);
  const drop = easeOutCubic(Math.min(1, u * 4.4));
  const curBotY = topY + (groundY - topY) * drop;
  const h = Math.max(20, curBotY - topY);
  const pulse = 1 + Math.sin(u * 38) * 0.04;
  const hasTex = !!pillarIm;

  // 1) 若已有高清天基主炮贴图，采用垂直裁切保持原图金属炮口与碎晶比例不压扁，正常混合保留丰富细节
  if (hasTex) {
    const fullH = Math.max(120, (groundY - topY) + 42);
    const ratio = (pillarIm.naturalWidth || 686) / (pillarIm.naturalHeight || 930);
    const pw = fullH * ratio * scaleW * (0.94 + 0.10 * Math.sin(u * Math.PI)) * pulse;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - pw * 0.75, topY - 12, pw * 1.5, h + 54);
    ctx.clip();
    ctx.globalAlpha = a * 0.98;
    ctx.drawImage(pillarIm, x - pw * 0.5, topY, pw, fullH);
    ctx.restore();
  }

  // 2) 高能离子能量脉冲层（有贴图时收敛透明度作为动态流光增益，绝不把高清贴图洗白；无贴图时全强兜底）
  const glowMul = hasTex ? 0.34 : 1.0;
  const coreMul = hasTex ? 0.44 : 0.96;
  const helixMul = hasTex ? 0.46 : 0.92;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const outerW = (hasTex ? 128 : 178) * scaleW * (1.12 - u * 0.28) * pulse;
  const g1 = ctx.createLinearGradient(x - outerW, 0, x + outerW, 0);
  g1.addColorStop(0, 'rgba(99, 102, 241, 0)');
  g1.addColorStop(0.24, `rgba(139, 92, 246, ${a * 0.46 * glowMul})`);
  g1.addColorStop(0.40, `rgba(56, 189, 248, ${a * 0.80 * glowMul})`);
  g1.addColorStop(0.50, `rgba(255, 255, 255, ${a * 0.96 * glowMul})`);
  g1.addColorStop(0.60, `rgba(56, 189, 248, ${a * 0.80 * glowMul})`);
  g1.addColorStop(0.76, `rgba(139, 92, 246, ${a * 0.46 * glowMul})`);
  g1.addColorStop(1, 'rgba(99, 102, 241, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(x - outerW, topY + (hasTex ? 48 : 0), outerW * 2, Math.max(10, h - (hasTex ? 48 : 0)));

  // 炽白中心压缩等离子核心柱
  const coreW = (hasTex ? 20 : 34) * scaleW * (1.10 - u * 0.34);
  ctx.fillStyle = `rgba(255, 255, 255, ${a * coreMul})`;
  ctx.fillRect(x - coreW * 0.5, topY + (hasTex ? 52 : 0), coreW, Math.max(10, h - (hasTex ? 52 : 0)));

  // 3) 绕主炮高速下旋的双螺旋香槟金 & 冰青能量电弧带
  for (let helix = 0; helix < 2; helix++) {
    ctx.strokeStyle = helix === 0 ? '#fef08a' : '#a5f3fc';
    ctx.lineWidth = helix === 0 ? 3.6 * scaleW : 2.8 * scaleW;
    ctx.globalAlpha = a * helixMul;
    ctx.beginPath();
    const steps = 22;
    const amp = (52 + (1 - u) * 24) * scaleW;
    const y0 = topY + (hasTex ? 56 : 0);
    const spanY = Math.max(16, curBotY - y0);
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const py = y0 + f * spanY;
      const ph = f * Math.PI * 5.2 - u * 18 + helix * Math.PI;
      const px = x + Math.sin(ph) * amp;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 4) 命中地面瞬间的璀璨星爆光莲 + 双层扩张椭圆震荡波 + 六边形能量冲击环！
  if (drop >= 0.82) {
    const it = clamp01((u - 0.16) / 0.84);
    const ia = (1 - it) * clamp01(alpha);
    const flareR = (130 + easeOutCubic(it) * 210) * scaleW;
    const fg = ctx.createRadialGradient(x, groundY - 12, 8, x, groundY - 12, flareR);
    fg.addColorStop(0, `rgba(255, 255, 255, ${ia * 0.95})`);
    fg.addColorStop(0.32, `rgba(103, 232, 249, ${ia * 0.72})`);
    fg.addColorStop(0.68, `rgba(167, 139, 250, ${ia * 0.36})`);
    fg.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(x, groundY - 12, flareR, 0, Math.PI * 2); ctx.fill();

    // 地表扁平六边形轰击冲击波
    ctx.save();
    ctx.translate(x, groundY + 12);
    ctx.scale(1, 0.27);
    ctx.rotate(it * 1.4);
    ctx.globalAlpha = ia * 0.95;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = Math.max(2, 7 * (1 - it));
    const hr = (82 + easeOutCubic(it) * 320) * scaleW;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const vx = Math.cos(ang) * hr;
      const vy = Math.sin(ang) * hr;
      if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = Math.max(1.5, 5.5 * (1 - it));
    ctx.beginPath(); ctx.arc(0, 0, hr * 1.18, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawSeraphFilament(ctx, x0, y0, cx, cy, x1, y1, alpha, pulse = 0) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.globalAlpha = clamp01(alpha) * 0.48;
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();

  ctx.globalAlpha = clamp01(alpha) * 0.95;
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();

  // 2 颗沿神经丝线高速传递的数据光点
  for (let k = 0; k < 2; k++) {
    const u = ((pulse + k * 0.5) % 1 + 1) % 1;
    const mt = 1 - u;
    const px = mt * mt * x0 + 2 * mt * u * cx + u * u * x1;
    const py = mt * mt * y0 + 2 * mt * u * cy + u * u * y1;
    ctx.fillStyle = k === 0 ? '#fef08a' : '#a5f3fc';
    ctx.beginPath();
    ctx.arc(px, py, k === 0 ? 4.4 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHexEmitterGate(ctx, x, y, r, rot, alpha) {
  if (alpha <= 0.02 || r <= 3) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp01(alpha);
  ctx.globalCompositeOperation = 'lighter';

  // 半透明跃迁门内部青紫能幕
  const gg = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  gg.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
  gg.addColorStop(0.55, 'rgba(56, 189, 248, 0.36)');
  gg.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = gg;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

  // 外圈香槟金六边形炮口阵
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const vx = Math.cos(a) * r;
    const vy = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.stroke();

  // 6 枚外伸三角形战术角牙
  ctx.fillStyle = '#fde68a';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(r * 1.06, -3.2);
    ctx.lineTo(r * 1.26, 0);
    ctx.lineTo(r * 1.06, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 内圈冰青反旋六边形能量膜
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const vx = Math.cos(a) * r * 0.72;
    const vy = Math.sin(a) * r * 0.72;
    if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.stroke();

  // 中心菱形高能晶体炮孔
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.36);
  ctx.lineTo(r * 0.24, 0);
  ctx.lineTo(0, r * 0.36);
  ctx.lineTo(-r * 0.24, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSeraphHaloRing(ctx, x, y, rx, ry, rot, alpha) {
  if (alpha <= 0.02 || rx <= 6) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp01(alpha);
  ctx.globalCompositeOperation = 'lighter';
  ctx.scale(1, ry / rx);
  ctx.rotate(rot);

  // 内部微光圆盘
  const rg = ctx.createRadialGradient(0, 0, rx * 0.45, 0, 0, rx * 1.08);
  rg.addColorStop(0, 'rgba(56, 189, 248, 0)');
  rg.addColorStop(0.75, 'rgba(103, 232, 249, 0.22)');
  rg.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.arc(0, 0, rx * 1.08, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 3.8;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([rx * 0.30, rx * 0.12]);
  ctx.beginPath(); ctx.arc(0, 0, rx * 0.80, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = '#c4b5fd';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, rx * 0.58, 0, Math.PI * 2); ctx.stroke();

  // 6 枚轨道晶簇节点 + 指针刻度
  ctx.fillStyle = '#e0f2fe';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(rx * 1.14, 0);
    ctx.lineTo(rx * 1.00, -5);
    ctx.lineTo(rx * 0.90, 0);
    ctx.lineTo(rx * 1.00, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawSeraphDroneFallback(ctx, x, y, sz, flipX, flap, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX ? -1 : 1, 1);
  ctx.globalAlpha = clamp01(alpha);
  const f = 0.86 + 0.18 * Math.sin(flap);
  // 幻紫晶蓝内光翼 + 珠白机甲装甲外翼
  for (const sy of [-1, 1]) {
    ctx.fillStyle = 'rgba(139, 92, 246, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-sz * 0.08, 0);
    ctx.lineTo(-sz * 0.52, sy * sz * 0.62 * f);
    ctx.lineTo(sz * 0.18, sy * sz * 0.44 * f);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(sz * 0.04, 0);
    ctx.lineTo(-sz * 0.36, sy * sz * 0.72 * f);
    ctx.lineTo(sz * 0.28, sy * sz * 0.40 * f);
    ctx.lineTo(sz * 0.48, sy * sz * 0.14 * f);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // 机身珠白护甲与高能冰青离子炮核
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sz * 0.38, 0);
  ctx.lineTo(0, -sz * 0.14);
  ctx.lineTo(-sz * 0.32, 0);
  ctx.lineTo(0, sz * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.arc(sz * 0.10, 0, sz * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sz * 0.12, 0, sz * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSeraphBeamShot(ctx, beamIm, gateIm, bx, by, tx, ty, u, alpha) {
  if (u <= 0 || u >= 1 || alpha <= 0.02) return;
  const dx = tx - bx;
  const dy = ty - by;
  const dist = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const env = u < 0.14 ? (u / 0.14) : (u > 0.66 ? (1 - u) / 0.34 : 1);
  const a = env * clamp01(alpha);
  const reach = easeOutCubic(Math.min(1, u * 4.2));
  const flipY = Math.cos(ang) < -0.01;

  // 1) 炮口六边形全息发射门（正常混合保留香槟金机甲边框与青紫星涡）
  const gateR = 48 * (0.78 + 0.34 * easeOutCubic(Math.min(1, u * 2.8)));
  if (gateIm) {
    drawSpriteFit(ctx, gateIm, bx, by, gateR * 1.85, { rot: ang + u * 1.1, alpha: a * 0.96 });
  } else {
    drawHexEmitterGate(ctx, bx, by, gateR, ang + u * 1.8, a);
  }

  // 2) 高清量子棱镜粒子炮束贴图（炮口中心对齐 22% 锚点、保持六边形炮口自然纵横比、严格左→右防倒立）
  const hasBeam = !!beamIm;
  if (hasBeam) {
    const bw = ((dist + 76) / 0.76) * reach;
    const bh = Math.min(206, Math.max(136, bw * 0.46)) * (1.08 - u * 0.20);
    ctx.save();
    ctx.globalAlpha = a * 0.98;
    ctx.translate(bx, by);
    ctx.rotate(ang);
    ctx.scale(1, flipY ? -1 : 1);
    ctx.drawImage(beamIm, -bw * 0.22, -bh * 0.5, bw, bh);
    ctx.restore();
  }

  // 3) 动态流光离子核心 + 螺旋电弧（有贴图时收敛为轻盈增亮流光，凸显高清贴图碎晶与金环；无贴图时全强兜底）
  const beamMul = hasBeam ? 0.32 : 1.0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(bx, by);
  ctx.rotate(ang);
  const len = (dist + 68) * reach;
  ctx.lineCap = 'round';

  // 外层幻紫离子气鞘
  ctx.globalAlpha = a * 0.42 * beamMul;
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 26 * (1.12 - u * 0.44);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();

  // 中层冰青高能离子层
  ctx.globalAlpha = a * 0.72 * beamMul;
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 14 * (1.12 - u * 0.42);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();

  // 中心炽白激光芯线
  ctx.globalAlpha = a * (hasBeam ? 0.54 : 0.98);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = (hasBeam ? 3.4 : 5.4) * (1.12 - u * 0.40);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();

  // 绕束旋转香槟金螺旋电弧
  ctx.globalAlpha = a * (hasBeam ? 0.44 : 0.82);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const f = i / 12;
    const lx = f * len;
    const ly = Math.sin(f * Math.PI * 5 - u * 16) * (14 * (1 - u * 0.45));
    if (i === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
  }
  ctx.stroke();
  ctx.restore();

  // 4) 命中敌心六边形棱镜冲击波 + 炫白星爆
  if (u >= 0.12) {
    const ht = clamp01((u - 0.12) / 0.88);
    const ha = (1 - ht) * clamp01(alpha);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(tx, ty);
    ctx.rotate(ht * 1.4);
    ctx.globalAlpha = ha * 0.92;
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = Math.max(1.4, 4.6 * (1 - ht));
    const hr = 22 + easeOutCubic(ht) * 84;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a6 = (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a6) * hr, Math.sin(a6) * hr);
      else ctx.lineTo(Math.cos(a6) * hr, Math.sin(a6) * hr);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    drawFourPointStar(ctx, tx, ty, 28 * (1 - ht * 0.45), ht * 2.4, '#ffffff', ha);
  }
}

/* ============================================================================
 * 二、12 款金皮大招「高清贴图 + 精细粒子」融合编排
 * ========================================================================== */

export function renderGoldUlt(ctx, goldKey, p, src, dst, dir, hitCount = 4, extra = {}, drawShockwave = null) {
  const W = 1440;
  const H = 810;
  const flip = dir < 0;
  const waveFn = drawShockwave || ((c, x, y, r, a, col) => {
    if (a <= 0.02) return;
    c.save();
    c.globalAlpha = clamp01(a) * 0.42;
    c.strokeStyle = col;
    c.lineWidth = Math.max(1.5, 4.5 * a);
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
    c.restore();
  });

  const dimA = Math.sin(clamp01(p) * Math.PI) * 0.30;
  const tintMap = {
    libai_dracula: `rgba(24, 4, 14, ${dimA})`,
    caocao_santa: `rgba(8, 18, 36, ${dimA})`,
    pingyang_gala: `rgba(26, 18, 6, ${dimA * 0.85})`,
    huoqubing_erlang: `rgba(8, 20, 28, ${dimA})`,
    guanyu_odin: `rgba(6, 14, 28, ${dimA * 1.1})`,
    qinliangyu_racer: `rgba(18, 8, 12, ${dimA * 0.9})`,
    zhouyu_asura: `rgba(26, 5, 4, ${dimA * 1.15})`,
    xiedaoyun_bluerose: `rgba(6, 12, 34, ${dimA})`,
    modu_cowboy: `rgba(32, 16, 4, ${dimA * 0.9})`,
    wangzhaojun_witch: `rgba(20, 8, 36, ${dimA * 1.05})`,
    huamulan_maid: `rgba(28, 16, 6, ${dimA * 0.72})`,
    xishi_modern: `rgba(10, 22, 16, ${dimA * 0.88})`,
    diaochan_fallen: `rgba(20, 4, 14, ${dimA * 1.08})`,
    yangyuhuan_elf: `rgba(24, 20, 8, ${dimA * 0.78})`,
    zhugeliang_dragon: `rgba(10, 10, 14, ${dimA * 1.06})`,
    liuxiu_agent: `rgba(5, 11, 22, ${dimA * 1.08})`,
    mengtian_pharaoh: `rgba(26, 16, 4, ${dimA * 1.04})`,
    zhaoyun_knight: `rgba(6, 16, 36, ${dimA * 1.06})`,
    yinlihua_seraph: `rgba(3, 10, 30, ${dimA * 1.38})`,
  };
  ctx.fillStyle = tintMap[goldKey] || `rgba(6, 4, 14, ${dimA})`;
  ctx.fillRect(0, 0, W, H);

  /* ---------- 1. 李白 · 永夜诗爵（玫瑰花窗 + 高清血浪蝠群旋风 + 四段高清血刃连斩 + 蝠群回吸） ---------- */
  if (goldKey === 'libai_dracula') {
    const ultIm = getGoldUltImg('libai_dracula');
    const atkIm = getGoldAtkImg('libai_dracula');
    const winA = Math.sin(clamp01(p / 0.88) * Math.PI);
    drawGothicRoseWindow(ctx, dst.x, dst.y - 14, 165 + easeOutCubic(clamp01(p * 1.4)) * 75, p * 0.9 * dir, winA * 0.85);

    // 主体：高清猩红血浪蝠群旋风从李白狂涌吞没敌方
    const surgeT = clamp01((p - 0.04) / 0.68);
    if (ultIm && surgeT > 0 && surgeT < 1) {
      const ux = src.x + dir * 160 + (dst.x - (src.x + dir * 160)) * easeOutCubic(Math.min(1, surgeT * 1.35));
      const ua = surgeT < 0.16 ? surgeT / 0.16 : (surgeT > 0.74 ? (1 - surgeT) / 0.26 : 1);
      drawSpriteFit(ctx, ultIm, ux, dst.y - 8, 690 + surgeT * 120, {
        flipX: flip, alpha: ua * 0.96, glow: 'rgba(225, 29, 72, 0.75)', glowBlur: 22,
      });
    }

    // 4 段高清血月细剑弧斩错角撕裂
    const cuts = [
      { t0: 0.16, rot: -0.46 * dir, ox: -22, oy: -38, flipY: false },
      { t0: 0.30, rot: 0.42 * dir, ox: 20, oy: 24, flipY: true },
      { t0: 0.46, rot: -0.14 * dir, ox: -8, oy: -4, flipY: false },
      { t0: 0.62, rot: 0.62 * dir, ox: 12, oy: 14, flipY: true },
    ];
    for (const c of cuts) {
      const ct = clamp01((p - c.t0) / 0.26);
      if (ct <= 0 || ct >= 1) continue;
      const a = Math.sin(ct * Math.PI);
      if (atkIm) {
        drawSpriteFit(ctx, atkIm, dst.x + c.ox + dir * (ct - 0.5) * 90, dst.y + c.oy, 430 + ct * 90, {
          flipX: flip, flipY: c.flipY, rot: c.rot, alpha: a, glow: 'rgba(244, 63, 94, 0.85)',
        });
      }
      waveFn(ctx, dst.x, dst.y, 48 + easeOutCubic(ct) * 165, a * 0.75, '#fb7185');
    }

    // 22 只实时振翅蝙蝠后半程回流吸回李白本体（呼应 50% 吸血）
    for (let i = 0; i < 22; i++) {
      const seed = i * 7.31;
      const bt = clamp01((p - hash(seed) * 0.20) / 0.78);
      if (bt <= 0 || bt >= 1) continue;
      const arcH = (hash(seed + 1) - 0.5) * 320;
      let bx; let by;
      if (bt < 0.54) {
        const u = easeInOutQuad(bt / 0.54);
        bx = src.x + (dst.x - src.x) * u + Math.sin(u * Math.PI * 2 + seed) * 42;
        by = src.y + (dst.y - src.y) * u + Math.sin(u * Math.PI) * arcH;
      } else {
        const u = easeInOutQuad((bt - 0.54) / 0.46);
        bx = dst.x + (src.x - dst.x) * u + Math.cos(u * Math.PI * 3 + seed) * 32 * (1 - u);
        by = dst.y + (src.y - dst.y) * u - Math.sin(u * Math.PI) * (95 + hash(seed + 2) * 140);
      }
      drawBat(ctx, bx, by, 14 + hash(seed + 3) * 12, p * 42 + seed * 3, 0.15 * dir, Math.sin(bt * Math.PI));
    }
    return true;
  }

  /* ---------- 2. 曹操 · 圣诞送礼（暴风晶雪 + 高清鹿角白虎雪橇俯冲 + 4枚高清礼盒轰炸） ---------- */
  if (goldKey === 'caocao_santa') {
    const sledIm = getGoldUltImg('caocao_santa');
    const giftIm = getGoldAtkImg('caocao_santa');

    // 32 枚全屏斜飞六瓣雪花
    for (let i = 0; i < 32; i++) {
      const s = i * 9.13;
      const u = (p * (1.2 + hash(s) * 0.7) + hash(s + 1)) % 1;
      const sx = dir > 0 ? u * (W + 180) - 90 : W + 90 - u * (W + 180);
      const sy = hash(s + 2) * (H - 80) + Math.sin(u * 6 + s) * 30;
      drawSnowflake(ctx, sx, sy, 6 + hash(s + 4) * 10, p * 4 + s, Math.sin(clamp01(p) * Math.PI) * 0.8);
    }

    // 主体：鹿角白虎拉着红金圣诞雪橇从天际斜跃冲袭敌方上空！
    const sledT = clamp01((p - 0.02) / 0.64);
    if (sledIm && sledT > 0 && sledT < 1) {
      const sx = (dir > 0 ? 180 : W - 180) + dir * easeInOutQuad(sledT) * 1120;
      const sy = 155 + Math.sin(sledT * Math.PI) * 115;
      const sa = sledT < 0.14 ? sledT / 0.14 : (sledT > 0.82 ? (1 - sledT) / 0.18 : 1);
      drawSpriteFit(ctx, sledIm, sx, sy, 640, {
        flipX: flip, rot: (sledT < 0.5 ? 0.12 : -0.08) * dir, alpha: sa, glow: 'rgba(125, 211, 252, 0.72)', glowBlur: 20,
      });
    }

    // 4 个高清圣诞礼盒从雪橇空投砸落轰炸 + 冬青星花爆发
    for (let i = 0; i < 4; i++) {
      const t0 = 0.18 + i * 0.09;
      const dropT = clamp01((p - t0) / 0.28);
      const tx = dst.x + (i - 1.5) * 62;
      const ty = dst.y + (i % 2 === 0 ? -12 : 26);
      if (giftIm && dropT > 0 && dropT < 1) {
        const gx = tx - dir * (1 - dropT) * 165;
        const gy = 175 + (ty - 175) * easeInQuad(dropT);
        drawSpriteFit(ctx, giftIm, gx, gy, i === 2 ? 290 : 225, {
          flipX: flip, rot: (dropT * 1.4 - 0.5) * dir, alpha: 1, glow: 'rgba(250, 204, 21, 0.65)',
        });
      }
      const boomT = clamp01((p - (t0 + 0.26)) / 0.38);
      if (boomT > 0 && boomT < 1) {
        const ba = 1 - boomT;
        waveFn(ctx, tx, ty, 32 + easeOutCubic(boomT) * (i === 2 ? 245 : 135), ba, i === 2 ? '#facc15' : '#38bdf8');
        for (let h = 0; h < 7; h++) {
          const ang = (h / 7) * Math.PI * 2 + i * 0.7;
          const dist = easeOutCubic(boomT) * (90 + (i === 2 ? 95 : 40));
          const hx = tx + Math.cos(ang) * dist;
          const hy = ty + Math.sin(ang) * dist - boomT * 24;
          if (h % 2 === 0) drawHolly(ctx, hx, hy, 16, ang + boomT * 2, ba);
          else drawFourPointStar(ctx, hx, hy, 11 * ba + 3, boomT * 5, '#fde047', ba);
        }
      }
    }
    return true;
  }

  /* ---------- 3. 平阳昭公主 · 金宴暗锋（高清巴洛克准星锁敌 + 高清香槟金连射弹幕 + 气泡兰花瓣） ---------- */
  if (goldKey === 'pingyang_gala') {
    const retIm = getGoldUltImg('pingyang_gala');
    const bulletIm = getGoldAtkImg('pingyang_gala');
    const shots = Math.max(5, Math.min(10, hitCount || 5));
    const lockT = clamp01(p / 0.28);
    const retA = p < 0.88 ? Math.min(1, p * 6) * (p > 0.74 ? (0.88 - p) / 0.14 : 1) : 0;
    if (retIm && retA > 0.01) {
      const sz = 495 - easeOutCubic(lockT) * 125;
      drawSpriteFit(ctx, retIm, dst.x, dst.y - 8, sz, {
        rot: p * 0.9 * dir, alpha: retA * 0.95, glow: 'rgba(251, 191, 36, 0.78)', glowBlur: 20,
      });
    }

    for (let i = 0; i < shots; i++) {
      const t0 = 0.20 + (i / shots) * 0.44;
      const st = clamp01((p - t0) / 0.17);
      const oy = (hash(i * 5.7) - 0.5) * 155;
      const ty = dst.y + oy;
      if (st > 0 && st < 1) {
        const sx = src.x + dir * 130;
        const sy = src.y - 24;
        const bx = sx + (dst.x - sx) * easeOutCubic(st);
        const by = sy + (ty - sy) * easeOutCubic(st);
        // 弹道倾角按“朝目标方向的偏角”计算：左侧(y向下为正)朝右偏转为正，右侧镜像后取反，
        // 否则 P2 时 atan2 落在 π 附近，再叠加 π 镜像会得到接近整圈的错误旋转，弹头会朝向施法者。
        const tilt = Math.atan2(ty - sy, Math.abs(dst.x - sx));
        if (bulletIm) {
          drawSpriteFit(ctx, bulletIm, bx, by, 370, {
            flipX: flip, rot: (flip ? -1 : 1) * tilt * 0.35, alpha: Math.sin(st * Math.PI), glow: 'rgba(253, 224, 138, 0.85)',
          });
        }
        drawShellCasing(ctx, src.x + dir * 40 - dir * st * 66, src.y - 44 - Math.sin(st * Math.PI) * 58 + st * 42, st * 12 + i, 1 - st * 0.6);
      }
      const bt = clamp01((p - (t0 + 0.12)) / 0.42);
      if (bt > 0 && bt < 1) {
        const ba = 1 - bt;
        waveFn(ctx, dst.x, ty, 24 + easeOutCubic(bt) * 110, ba * 0.85, '#fde68a');
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2 + i * 1.1;
          const dist = easeOutCubic(bt) * (50 + hash(i * 11 + k) * 98);
          const px = dst.x + Math.cos(ang) * dist;
          const py = ty + Math.sin(ang) * dist - bt * 48;
          if (k % 2 === 0) drawChampagneBubble(ctx, px, py, 5 + hash(k + i) * 7, ba);
          else drawPetal(ctx, px, py, 9, ang + bt * 3, '#fef3c7', '#f59e0b', ba);
        }
      }
    }
    return true;
  }

  /* ---------- 4. 霍去病 · 二郎真君（一段：高清雷霆哮天犬扑杀 → 二段：高清苍穹金瞳神雷三尖刀劈落） ---------- */
  if (goldKey === 'huoqubing_erlang') {
    const houndIm = getGoldAtkImg('huoqubing_erlang_hound');
    const ultIm = getGoldUltImg('huoqubing_erlang');

    // 一段（0.02~0.52）：雷霆哮天犬腾云高速猛扑撕咬敌方
    const p1 = clamp01((p - 0.02) / 0.48);
    if (p1 > 0 && p1 < 1) {
      const hx = src.x + dir * 60 + (dst.x + dir * 40 - (src.x + dir * 60)) * easeOutCubic(p1);
      const hy = src.y + 38 - Math.sin(p1 * Math.PI) * 105;
      const ha = p1 < 0.16 ? p1 / 0.16 : (p1 > 0.78 ? (1 - p1) / 0.22 : 1);
      for (let c = 0; c < 5; c++) {
        drawCloudWisp(ctx, hx - dir * c * 52, hy + (c % 2 ? 22 : -18), 52 - c * 4, 'rgba(153, 246, 228, 0.42)', ha * 0.8);
      }
      if (houndIm) {
        drawSpriteFit(ctx, houndIm, hx, hy, 560, {
          flipX: flip, rot: (p1 < 0.5 ? -0.10 : 0.08) * dir, alpha: ha, glow: 'rgba(250, 204, 21, 0.72)', glowBlur: 20,
        });
      }
      drawLightningBolt(ctx, src.x, src.y + 12, hx + dir * 40, hy, 11 + Math.floor(p * 18), 3.0, '#ffffff', '#fde047', ha * 0.82);
      if (p1 > 0.52) waveFn(ctx, dst.x, dst.y, 44 + (p1 - 0.52) * 360, (1 - p1) * 1.9, '#2dd4bf');
    }

    // 二段（0.34~0.98）：高清苍穹金色竖目天眼开启 + 九霄神雷三尖两刃刀轰落！
    const p2 = clamp01((p - 0.34) / 0.62);
    if (p2 > 0 && p2 < 1) {
      const drop = easeOutBack(clamp01(p2 / 0.34));
      const fa = p2 < 0.14 ? p2 / 0.14 : (p2 > 0.76 ? (1 - p2) / 0.24 : 1);
      if (ultIm) {
        const targetH = 540 + drop * 170;
        drawSpriteFit(ctx, ultIm, dst.x, dst.y - 82 - (1 - Math.min(1, drop)) * 120, 480, {
          targetH, alpha: fa, glow: 'rgba(250, 204, 21, 0.85)', glowBlur: 26,
        });
      }
      if (p2 > 0.24) {
        const st = clamp01((p2 - 0.24) / 0.72);
        const sa = 1 - st;
        drawLightningBolt(ctx, dst.x - 42, 85, dst.x - 56, dst.y + 78, 41 + Math.floor(p * 24), 3.6, '#ffffff', '#facc15', sa, 11);
        drawLightningBolt(ctx, dst.x + 42, 85, dst.x + 56, dst.y + 78, 73 + Math.floor(p * 24), 3.2, '#ecfeff', '#22d3ee', sa * 0.9, 11);
        waveFn(ctx, dst.x, dst.y + 42, 65 + easeOutCubic(st) * 310, sa, '#facc15');
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2;
          const dist = easeOutCubic(st) * 245;
          drawCloudWisp(ctx, dst.x + Math.cos(ang) * dist, dst.y + 72 + Math.sin(ang) * dist * 0.26, 46, 'rgba(165, 243, 252, 0.45)', sa);
        }
      }
    }
    return true;
  }

  /* ---------- 5. 关羽 · 奥丁圣战（北欧卢恩符文阵 + 双渡鸦 + 高清永恒之枪昆格尼尔斜贯雷暴） ---------- */
  if (goldKey === 'guanyu_odin') {
    const spearIm = getGoldUltImg('guanyu_odin');
    const runeT = clamp01(p / 0.34);
    const runeFade = p > 0.78 ? clamp01((0.96 - p) / 0.18) : 1;
    drawNorseRuneRing(ctx, dst.x, dst.y + 76, 95 + easeOutCubic(runeT) * 175, 32 + easeOutCubic(runeT) * 56, p * 1.6 * dir, runeT * runeFade * 0.94);

    // 双渡鸦交叉飞掠
    for (let r = 0; r < 2; r++) {
      const rt = clamp01((p - r * 0.08) / 0.62);
      if (rt > 0 && rt < 1) {
        const rx = (r === 0 ? src.x - 140 * dir : dst.x + 280 * dir) + (r === 0 ? 1 : -1) * dir * easeInOutQuad(rt) * 1160;
        const ry = 175 + r * 62 + Math.sin(rt * Math.PI * 2) * 52;
        drawRaven(ctx, rx, ry, 40, p * 26 + r * 2, (r === 0) ? flip : !flip, Math.sin(rt * Math.PI));
      }
    }

    // 主体：高清昆格尼尔神枪裹挟雷霆卢恩与双渡鸦自天穹斜贯轰击敌方！
    const spearT = clamp01((p - 0.18) / 0.44);
    if (spearIm && p >= 0.18 && p < 0.88) {
      const sx0 = dst.x - dir * 560;
      const sy0 = 65;
      const u = easeInQuad(Math.min(1, spearT));
      const sx = sx0 + (dst.x - dir * 55 - sx0) * u;
      const sy = sy0 + (dst.y - 36 - sy0) * u;
      const sa = p > 0.72 ? clamp01((0.88 - p) / 0.16) : Math.min(1, spearT * 4);
      drawSpriteFit(ctx, spearIm, sx, sy, 740, {
        flipX: flip, alpha: sa, glow: 'rgba(56, 189, 248, 0.88)', glowBlur: 24,
      });
      if (spearT < 1) {
        drawLightningBolt(ctx, sx0 - dir * 120, sy0 - 90, sx + dir * 110, sy + 60, 91 + Math.floor(p * 30), 3.6, '#ffffff', '#38bdf8', sa, 11);
      }
    }

    // 贯地雷暴与冰晶迸裂
    const boomT = clamp01((p - 0.52) / 0.46);
    if (boomT > 0 && boomT < 1) {
      const ba = 1 - boomT;
      waveFn(ctx, dst.x, dst.y + 12, 72 + easeOutCubic(boomT) * 330, ba, '#38bdf8');
      waveFn(ctx, dst.x, dst.y + 12, 42 + easeOutCubic(boomT) * 215, ba * 0.9, '#fde047');
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + 0.2;
        const dist = easeOutCubic(boomT) * (115 + hash(i * 4.3) * 210);
        drawIceShard(ctx, dst.x + Math.cos(ang) * dist, dst.y + Math.sin(ang) * dist * 0.72, 16 + hash(i + 2) * 14, 5.5, ang, i % 3 === 0 ? '#fef08a' : '#7dd3fc', ba);
      }
    }
    return true;
  }

  /* ---------- 6. 秦良玉 · 雪狐领航（高清赤狐 GT 超跑三段极速漂移 + 尾灯胎烟 + 方格旗冲线） ---------- */
  if (goldKey === 'qinliangyu_racer') {
    const carIm = getGoldUltImg('qinliangyu_racer');
    const passes = [
      { t0: 0.04, y0: dst.y + 88, y1: dst.y - 36, bend: 78, d: dir, sc: 0.86 },
      { t0: 0.30, y0: dst.y - 72, y1: dst.y + 56, bend: -82, d: -dir, sc: 0.92 },
      { t0: 0.54, y0: dst.y + 78, y1: dst.y - 44, bend: 58, d: dir, sc: 1.06 },
    ];
    for (let pi = 0; pi < passes.length; pi++) {
      const ps = passes[pi];
      const pt = clamp01((p - ps.t0) / 0.34);
      if (pt <= 0 || pt >= 1) continue;
      const a = Math.sin(pt * Math.PI);
      const x0 = dst.x - ps.d * 560;
      const x1 = dst.x + ps.d * 185;
      const u = easeOutCubic(pt);
      const cx = x0 + (x1 - x0) * u;
      const cy = ps.y0 + (ps.y1 - ps.y0) * u + Math.sin(u * Math.PI) * ps.bend * 0.35;
      // 霓虹红尾灯拖影
      for (const [off, col, lw] of [[-12, '#ef4444', 9], [12, '#dc2626', 7]]) {
        ctx.save();
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 16;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, ps.y0 + off);
        ctx.quadraticCurveTo(dst.x - ps.d * 40, (ps.y0 + ps.y1) * 0.5 + ps.bend + off, cx, cy + off);
        ctx.stroke();
        ctx.restore();
      }
      // 主体：高清赤狐 GT 超跑极速漂移切过敌方！
      if (carIm) {
        drawSpriteFit(ctx, carIm, cx, cy - 18, 600 * ps.sc, {
          flipX: ps.d < 0, rot: (ps.y1 - ps.y0) / 1400 * ps.d, alpha: a, glow: 'rgba(239, 68, 68, 0.72)', glowBlur: 18,
        });
      }
      // 飞溅氮气橙蓝火星
      for (let s = 0; s < 8; s++) {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = s % 3 === 0 ? '#38bdf8' : '#fb923c';
        ctx.beginPath();
        ctx.arc(cx - ps.d * (s * 22 + 40), cy + (hash(s * 7 + pi) - 0.5) * 62, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      waveFn(ctx, dst.x, dst.y, 44 + easeOutCubic(pt) * 185, a * 0.85, '#ef4444');
    }

    const finT = clamp01((p - 0.58) / 0.40);
    if (finT > 0 && finT < 1) {
      const fa = Math.sin(finT * Math.PI);
      drawCheckeredRibbon(ctx, dst.x - dir * 320, dst.y - 120, dst.x + dir * 290, dst.y + 85, -75, 26, p * 18, fa);
      drawFoxEmblem(ctx, dst.x, dst.y - 24, 0.88 + easeOutBack(Math.min(1, finT * 1.8)) * 0.65, fa * 0.82);
    }
    return true;
  }

  /* ---------- 7. 周瑜 · 修罗炼狱（14朵彼岸花破土 + 高清炼狱魔剑彼岸花海垂直劈爆） ---------- */
  if (goldKey === 'zhouyu_asura') {
    const ultIm = getGoldUltImg('zhouyu_asura');
    const atkIm = getGoldAtkImg('zhouyu_asura');
    const haloFade = p > 0.80 ? clamp01((0.98 - p) / 0.18) : 1;

    // 一段：14 朵赤红彼岸花与一记修罗黑焰斩起手引燃
    const bloomT = clamp01((p - 0.04) / 0.38);
    for (let i = 0; i < 14; i++) {
      const s = i * 6.41;
      const fx = dst.x + (hash(s) - 0.5) * 400;
      const fy = dst.y + 115 - easeOutCubic(bloomT) * (50 + hash(s + 1) * 185);
      const fr = (20 + hash(s + 2) * 22) * easeOutBack(clamp01(bloomT * 1.3 - hash(s + 3) * 0.3));
      drawSpiderLily(ctx, fx, fy, Math.max(0, fr), p * 0.8 + s, haloFade * clamp01(bloomT * 2) * 0.88);
    }
    const preSlash = clamp01((p - 0.06) / 0.34);
    if (atkIm && preSlash > 0 && preSlash < 1) {
      drawSpriteFit(ctx, atkIm, dst.x - dir * (1 - preSlash) * 120, dst.y + 10, 560, {
        flipX: !flip, alpha: Math.sin(preSlash * Math.PI), glow: 'rgba(220, 38, 38, 0.82)',
      });
    }

    // 二段：高清炼狱熔岩魔剑 + 佛珠彼岸花海轰然劈落引爆！
    const cleaveT = clamp01((p - 0.34) / 0.64);
    if (cleaveT > 0 && cleaveT < 1) {
      const ca = cleaveT < 0.22 ? cleaveT / 0.22 : (cleaveT > 0.78 ? (1 - cleaveT) / 0.22 : 1);
      const plunge = easeOutBack(Math.min(1, cleaveT * 2.4));
      if (ultIm) {
        drawSpriteFit(ctx, ultIm, dst.x, dst.y - 44 - (1 - Math.min(1, plunge)) * 220, 560, {
          targetH: 590 + plunge * 95, flipX: flip, alpha: ca, glow: 'rgba(239, 68, 68, 0.88)', glowBlur: 26,
        });
      }
      if (cleaveT > 0.20) {
        const bt = clamp01((cleaveT - 0.20) / 0.76);
        const ba = 1 - bt;
        waveFn(ctx, dst.x, dst.y + 24, 75 + easeOutCubic(bt) * 340, ba, '#ef4444');
        waveFn(ctx, dst.x, dst.y + 24, 45 + easeOutCubic(bt) * 230, ba * 0.85, '#f97316');
        for (let i = 0; i < 24; i++) {
          const s = i * 8.17;
          const ang = hash(s) * Math.PI * 2;
          const dist = easeOutCubic(bt) * (95 + hash(s + 1) * 265);
          drawPetal(ctx, dst.x + Math.cos(ang) * dist, dst.y + Math.sin(ang) * dist - bt * 75, 9 + hash(s + 2) * 6, ang + p * 5, '#dc2626', '#fbbf24', ba);
        }
      }
    }
    return true;
  }

  /* ---------- 8. 谢道韫 · 蓝蔷薇（继承原版「×」字四影高速交叉突刺 + 宝石蓝蔷薇花雨冰封） ---------- */
  if (goldKey === 'xiedaoyun_bluerose') {
    const atkIm = getGoldAtkImg('xiedaoyun_bluerose');
    const ultIm = getGoldUltImg('xiedaoyun_bluerose');
    // 若重绘后的蓝蔷薇四影横版贴图（宽>高*1.25）已就位，则四段均以高速虚影沿「×」字斜穿突刺！
    const hasPhantomUlt = !!(ultIm && ultIm.naturalWidth > ultIm.naturalHeight * 1.25);
    const passes = [
      { dly: 0.03, dur: 0.30, sx: -360, sy: -215, ex: 360, ey: 215, rot: 0.54, flipX: false },
      { dly: 0.20, dur: 0.30, sx: 360, sy: -215, ex: -360, ey: 215, rot: -0.54, flipX: true },
      { dly: 0.37, dur: 0.30, sx: -360, sy: 215, ex: 360, ey: -215, rot: -0.54, flipX: false },
      { dly: 0.54, dur: 0.32, sx: 360, sy: 215, ex: -360, ey: -215, rot: 0.54, flipX: true },
    ];
    for (let pi = 0; pi < passes.length; pi++) {
      const ps = passes[pi];
      const pt = clamp01((p - ps.dly) / ps.dur);
      if (pt <= 0) continue;
      const ease = easeOutCubic(pt);
      const afterDur = Math.max(0, p - (ps.dly + ps.dur));
      const trailFade = pt < 1 ? 1 : clamp01(1 - afterDur / 0.36);

      // 沿突刺已划过的路径铺洒蓝蔷薇花瓣、折射冰晶、柔和寒雾与四角星芒（彻底取代生硬粗直线）
      if (trailFade > 0.02) {
        const dx = ps.ex - ps.sx;
        const dy = ps.ey - ps.sy;
        const pathAng = Math.atan2(dy, dx);
        const nx = -Math.sin(pathAng);
        const ny = Math.cos(pathAng);
        const reached = pt < 1 ? ease : 1;

        // 1. 贴身羽化霜雾星尘尾迹（仅在当前虚影后方流动，柔和消散）
        if (pt < 1) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let m = 0; m < 10; m++) {
            const backU = reached - m * 0.042;
            if (backU < 0.02) break;
            const mx = dst.x + ps.sx + dx * backU + nx * Math.sin(m * 1.7 + pi) * 10;
            const my = dst.y + ps.sy + dy * backU + ny * Math.sin(m * 1.7 + pi) * 10;
            const mr = 22 + (10 - m) * 2.4;
            const ma = (1 - m / 10) * 0.24 * Math.sin(pt * Math.PI);
            const g = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
            g.addColorStop(0, `rgba(219, 234, 254, ${ma})`);
            g.addColorStop(0.55, `rgba(59, 130, 246, ${ma * 0.55})`);
            g.addColorStop(1, 'rgba(37, 99, 235, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(mx, my, mr, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 2. 沿剑路绽放飘散的蓝蔷薇花瓣 + 菱形冰晶 + 冰蓝星辉粒子带
        const count = 14;
        for (let k = 0; k < count; k++) {
          const u = (k + 0.35) / count;
          if (u > reached) break;
          const seed = pi * 73.1 + k * 11.7;
          const bornAge = pt < 1 ? (reached - u) * 0.55 : (1 - u) * 0.45 + afterDur * 1.15;
          const pa = clamp01(1 - bornAge * 1.35) * trailFade;
          if (pa <= 0.03) continue;
          const drift = (hash(seed) - 0.5) * 44 + Math.sin(seed + bornAge * 6) * 14 * bornAge;
          const along = (hash(seed + 1) - 0.5) * 18;
          const px = dst.x + ps.sx + dx * u + nx * drift + Math.cos(pathAng) * along;
          const py = dst.y + ps.sy + dy * u + ny * drift + Math.sin(pathAng) * along - bornAge * 16;
          if (k % 3 === 0) {
            drawIceShard(ctx, px, py, 11 + hash(seed + 2) * 9, 3.6 + hash(seed + 3) * 1.8, pathAng + (hash(seed + 4) - 0.5) * 0.5, '#dbeafe', pa * 0.92);
          } else if (k % 3 === 1) {
            drawPetal(ctx, px, py, 7 + hash(seed + 2) * 5.5, pathAng + bornAge * 5 + seed, k % 2 ? '#1d4ed8' : '#3b82f6', '#dbeafe', pa * 0.95);
          } else {
            drawFourPointStar(ctx, px, py, 5.5 + hash(seed + 2) * 5, bornAge * 4 + seed, '#bfdbfe', pa * 0.9);
          }
        }
      }

      if (pt >= 1) continue;
      const x = dst.x + ps.sx + (ps.ex - ps.sx) * ease;
      const y = dst.y + ps.sy + (ps.ey - ps.sy) * ease;
      const alpha = pt < 0.16 ? pt / 0.16 : (pt > 0.74 ? (1 - pt) / 0.26 : 1);
      const dashIm = hasPhantomUlt ? ultIm : atkIm;
      if (dashIm) {
        drawSpriteFit(ctx, dashIm, x, y, hasPhantomUlt ? 700 : 540, {
          flipX: ps.flipX, rot: ps.rot, alpha, glow: 'rgba(59, 130, 246, 0.92)', glowBlur: 22,
        });
      }
      if (pt >= 0.34 && pt <= 0.78) {
        const bt = clamp01((pt - 0.34) / 0.44);
        waveFn(ctx, dst.x, dst.y, 38 + easeOutCubic(bt) * 205, (1 - bt) * 0.88, '#60a5fa');
      }
    }
    // 漫天蓝蔷薇花瓣与冰晶棱钻随四影交叉爆散
    const stormT = clamp01((p - 0.16) / 0.82);
    if (stormT > 0) {
      const fa = Math.sin(stormT * Math.PI);
      for (let i = 0; i < 38; i++) {
        const s = i * 5.73;
        const ang = hash(s) * Math.PI * 2 + stormT * 2.4 * dir;
        const rad = 42 + easeOutCubic(stormT) * (130 + hash(s + 1) * 225);
        const px = dst.x + Math.cos(ang) * rad;
        const py = dst.y + Math.sin(ang) * rad * 0.76 - stormT * 34;
        if (i % 4 === 0) drawIceShard(ctx, px, py, 14, 4.8, ang, '#bfdbfe', fa);
        else drawPetal(ctx, px, py, 8.5 + hash(s + 2) * 7, ang + p * 6, i % 2 ? '#1d4ed8' : '#3b82f6', '#dbeafe', fa);
      }
    }
    if (p >= 0.66) {
      const ft = clamp01((p - 0.66) / 0.34);
      waveFn(ctx, dst.x, dst.y, 54 + easeOutCubic(ft) * 285, (1 - ft) * 0.96, '#93c5fd');
      waveFn(ctx, dst.x, dst.y, 34 + easeOutCubic(ft) * 195, (1 - ft) * 0.90, '#ffffff');
    }
    return true;
  }

  /* ---------- 9. 冒顿单于 · 西部牛仔（套索锁敌 + 6发高清左轮炽弹扇击 + 高清荒野雄鹰连射风暴） ---------- */
  if (goldKey === 'modu_cowboy') {
    const atkIm = getGoldAtkImg('modu_cowboy');
    const ultIm = getGoldUltImg('modu_cowboy');

    // 套索先勒紧敌方（先挂 2 层易伤）
    const lassoT = clamp01(p / 0.34);
    const lassoFade = p > 0.78 ? clamp01((0.96 - p) / 0.18) : 1;
    const tighten = easeOutBack(lassoT);
    drawLassoRing(ctx, dst.x, dst.y + 8, 175 - tighten * 68, 56 - tighten * 18, -0.14 * dir, lassoT * lassoFade);

    // 高清荒野雄鹰与套索连射风暴居中席卷敌方
    const stormT = clamp01((p - 0.08) / 0.84);
    if (ultIm && stormT > 0 && stormT < 1) {
      const sa = stormT < 0.18 ? stormT / 0.18 : (stormT > 0.76 ? (1 - stormT) / 0.24 : 1);
      drawSpriteFit(ctx, ultIm, dst.x - dir * 32, dst.y - 26, 620 + easeOutCubic(stormT) * 140, {
        flipX: flip, alpha: sa * 0.96, glow: 'rgba(245, 158, 11, 0.82)', glowBlur: 22,
      });
    }

    // 6 连发高清左轮炽弹贯射 + 抛飞黄铜弹壳
    for (let i = 0; i < 6; i++) {
      const t0 = 0.22 + i * 0.08;
      const bt = clamp01((p - t0) / 0.18);
      const oy = (hash(i * 9.3) - 0.5) * 140;
      const ox = (hash(i * 4.7) - 0.5) * 85;
      const tx = dst.x + ox;
      const ty = dst.y + oy;
      if (bt > 0 && bt < 1) {
        const bx = src.x + dir * 135 + (tx - (src.x + dir * 135)) * easeOutCubic(bt);
        const by = src.y - 16 + (ty - (src.y - 16)) * easeOutCubic(bt);
        if (atkIm) {
          drawSpriteFit(ctx, atkIm, bx, by, 390, {
            flipX: flip, alpha: Math.sin(bt * Math.PI), glow: 'rgba(249, 115, 22, 0.88)',
          });
        }
        drawShellCasing(ctx, src.x + dir * 48 - dir * bt * 72, src.y - 26 - Math.sin(bt * Math.PI) * 54 + bt * 38, bt * 14 + i, 1 - bt * 0.6);
      }
      const hitT = clamp01((p - (t0 + 0.14)) / 0.32);
      if (hitT > 0 && hitT < 1) {
        const ha = 1 - hitT;
        drawFourPointStar(ctx, tx, ty, 38 * easeOutCubic(hitT) + 12, hitT * 2 + i, '#fef08a', ha);
        waveFn(ctx, tx, ty, 24 + easeOutCubic(hitT) * 110, ha * 0.85, '#f97316');
      }
    }
    return true;
  }

  /* ---------- 10. 王昭君 · 紫夜魔女（星穹魔法阵 + 高清紫夜魔药浪 + 4~5只高清雪白仓鸮齐射 + 虹彩泡影） ---------- */
  if (goldKey === 'wangzhaojun_witch') {
    const waveIm = getGoldAtkImg('wangzhaojun_witch');
    const owlIm = getGoldAtkImg('wangzhaojun_witch_owl');

    // 紫夜六芒星魔法阵
    const ringA = Math.sin(clamp01(p / 0.92) * Math.PI);
    ctx.save();
    ctx.translate(dst.x, dst.y + 68);
    ctx.scale(1, 0.34);
    ctx.rotate(p * 1.4);
    ctx.globalAlpha = ringA * 0.82;
    ctx.strokeStyle = '#c084fc';
    ctx.shadowColor = '#a855f7';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 198, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 154, 0, Math.PI * 2); ctx.stroke();
    for (let s = 0; s < 2; s++) {
      ctx.beginPath();
      for (let v = 0; v <= 3; v++) {
        const a = (v / 3) * Math.PI * 2 + s * Math.PI;
        if (v === 0) ctx.moveTo(Math.cos(a) * 154, Math.sin(a) * 154);
        else ctx.lineTo(Math.cos(a) * 154, Math.sin(a) * 154);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 高清星紫魔药波浪铺底
    const wT = clamp01((p - 0.04) / 0.72);
    if (waveIm && wT > 0 && wT < 1) {
      const wx = src.x + (dst.x - src.x) * easeOutCubic(Math.min(1, wT * 1.2));
      drawSpriteFit(ctx, waveIm, wx, dst.y + 18, 720, {
        flipX: flip, alpha: Math.sin(wT * Math.PI) * 0.85, glow: 'rgba(192, 132, 252, 0.82)',
      });
    }

    // 5 只高清星辉雪白仓鸮沿错峰弧线俯冲齐射！
    for (let i = 0; i < 5; i++) {
      const t0 = 0.06 + i * 0.11;
      const ot = clamp01((p - t0) / 0.48);
      if (ot <= 0 || ot >= 1) continue;
      const arcY = -175 + i * 68;
      const ox = src.x + (dst.x + dir * 105 - src.x) * easeInOutQuad(ot);
      const oy = src.y + arcY * Math.sin(ot * Math.PI) + (dst.y - src.y) * ot;
      const oa = Math.sin(ot * Math.PI);
      if (owlIm) {
        drawSpriteFit(ctx, owlIm, ox, oy, 330 + (i === 2 ? 60 : 0), {
          flipX: flip, rot: (arcY < 0 ? 0.12 : -0.10) * dir * (ot - 0.35), alpha: oa, glow: 'rgba(216, 180, 254, 0.88)',
        });
      }
      if (ot > 0.60) waveFn(ctx, dst.x, dst.y + (i - 2) * 22, 34 + (ot - 0.60) * 320, (1 - ot) * 2.2, '#c084fc');
    }

    // 26 颗虹彩魔药泡泡 + 闪烁四角金星
    for (let i = 0; i < 26; i++) {
      const s = i * 7.83;
      const bt = clamp01((p - hash(s) * 0.3) / 0.7);
      if (bt <= 0) continue;
      const bx = dst.x + (hash(s + 1) - 0.5) * 420 + Math.sin(bt * 6 + s) * 24;
      const by = dst.y + 110 - bt * (160 + hash(s + 2) * 220);
      const ba = Math.sin(bt * Math.PI);
      if (i % 3 === 0) drawFourPointStar(ctx, bx, by, 9 + hash(s + 3) * 8, p * 4 + s, '#fde68a', ba);
      else drawIridescentBubble(ctx, bx, by, 6 + hash(s + 4) * 11, p * 8 + s, ba * 0.88);
    }
    return true;
  }

  /* ---------- 11. 花木兰 · 兔子女仆（高清琥珀红茶巨浪 + 双高清红领结白兔银盘冲浪夹击 + 草莓冰块薄荷） ---------- */
  if (goldKey === 'huamulan_maid') {
    const teaIm = getGoldAtkImg('huamulan_maid');
    const hareIm = getGoldAtkImg('huamulan_maid_hare');

    // 主体茶浪：高清琥珀红茶草莓冰块旋浪横扫全场
    const waveT = clamp01(p / 0.78);
    if (teaIm && waveT > 0 && waveT < 1) {
      const wx = src.x + dir * 160 + (dst.x - (src.x + dir * 160)) * easeOutCubic(Math.min(1, waveT * 1.25));
      drawSpriteFit(ctx, teaIm, wx, dst.y - 6, 760, {
        flipX: flip, alpha: Math.sin(waveT * Math.PI) * 0.94, glow: 'rgba(245, 158, 11, 0.78)', glowBlur: 20,
      });
    }

    // 草莓 / 冰块 / 薄荷叶欢快抛洒
    for (let i = 0; i < 20; i++) {
      const s = i * 6.91;
      const u = clamp01((p - hash(s) * 0.25) / 0.68);
      if (u <= 0 || u >= 1) continue;
      const px = src.x + (dst.x - src.x) * easeOutCubic(u) + (hash(s + 1) - 0.5) * 190;
      const py = src.y + (dst.y - src.y) * u - Math.sin(u * Math.PI) * (90 + hash(s + 2) * 160);
      const a = Math.sin(u * Math.PI);
      if (i % 3 === 0) drawStrawberry(ctx, px, py, 11 + hash(s + 3) * 5, p * 6 + s, a);
      else if (i % 3 === 1) drawIceCube(ctx, px, py, 15 + hash(s + 3) * 7, p * 5 + s, a);
      else drawMintLeaf(ctx, px, py, 11 + hash(s + 3) * 5, p * 7 + s, a);
    }

    // 双高清红领结白兔踩银盘上下高速冲浪夹击！
    for (let b = 0; b < 2; b++) {
      const t0 = 0.20 + b * 0.14;
      const bt = clamp01((p - t0) / 0.48);
      if (bt <= 0 || bt >= 1) continue;
      const startY = b === 0 ? src.y + 92 : src.y - 125;
      const endY = b === 0 ? dst.y - 34 : dst.y + 44;
      const bx = src.x + (dst.x + dir * 135 - src.x) * easeInOutQuad(bt);
      const by = startY + (endY - startY) * bt + (b === 0 ? -1 : 1) * Math.sin(bt * Math.PI) * 50;
      const ba = Math.sin(bt * Math.PI);
      if (hareIm) {
        drawSpriteFit(ctx, hareIm, bx, by, 330, {
          flipX: flip, rot: (b === 0 ? -0.14 : 0.12) * dir, alpha: ba, glow: 'rgba(253, 224, 71, 0.85)',
        });
      }
      if (bt > 0.55) {
        const imp = (bt - 0.55) / 0.45;
        waveFn(ctx, dst.x, endY, 42 + easeOutCubic(imp) * 205, 1 - imp, '#f59e0b');
        drawFourPointStar(ctx, dst.x + (b ? 45 : -45), endY - 22, 22 * (1 - imp) + 6, p * 8, '#fef08a', 1 - imp);
      }
    }
    return true;
  }

  /* ---------- 12. 西施 · 三时茶话（全景时钟场地金→血色切换 + 镜像时钟茶浪旋涡 + 白栀子马卡龙） ---------- */
  if (goldKey === 'xishi_modern') {
    const ultIm = getGoldUltImg('xishi_modern');
    const atkIm = getGoldAtkImg('xishi_modern');
    const fieldIm = getGoldUltImg('xishi_modern_field');
    const surgeIm = getGoldUltImg('xishi_modern_field_surge');
    const dialT = clamp01(p / 0.34);
    const dialFade = p > 0.78 ? clamp01((0.98 - p) / 0.20) : 1;

    // 底部全战场时钟领域随大招推进由「复古鎏金」渐染切换为「血色狂涌」
    const surgeMix = clamp01((p - 0.40) / 0.34);
    const fFade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.08);
    if (fieldIm && surgeMix < 0.99) {
      drawSpriteFit(ctx, fieldIm, W * 0.5, H - 220, W * 0.98, { alpha: fFade * (1 - surgeMix) * 0.82 });
    }
    if (surgeIm && surgeMix > 0.01) {
      drawSpriteFit(ctx, surgeIm, W * 0.5, H - 220, W * 0.98, {
        alpha: fFade * surgeMix * 0.94, glow: 'rgba(244, 63, 94, 0.72)', glowBlur: 22,
      });
    }

    // 两侧陪衬咬合旋转黄铜齿轮
    drawBrassGear(ctx, dst.x - 210, dst.y + 78, 64, 12, -p * 3.1, '#eab308', dialT * dialFade * 0.72);
    drawBrassGear(ctx, dst.x + 210, dst.y - 88, 54, 10, p * 3.5, '#fde047', dialT * dialFade * 0.72);

    // 前置高清琥珀茶浪丝带拂向敌方
    const ribT = clamp01((p - 0.04) / 0.54);
    if (atkIm && ribT > 0 && ribT < 1) {
      const rx = src.x + (dst.x - src.x) * easeOutCubic(ribT);
      drawSpriteFit(ctx, atkIm, rx, dst.y + 6, 620, {
        flipX: flip, alpha: Math.sin(ribT * Math.PI) * 0.90, glow: 'rgba(251, 191, 36, 0.78)',
      });
    }

    // 主体：高清鎏金机械时钟茶浪旋涡镜像对齐（茶浪自西施方向涌入敌身时钟阵，绝不冲出画外！）
    const mainT = clamp01((p - 0.14) / 0.82);
    if (ultIm && mainT > 0 && mainT < 1) {
      const ma = mainT < 0.20 ? mainT / 0.20 : (mainT > 0.76 ? (1 - mainT) / 0.24 : 1);
      const sc = easeOutBack(Math.min(1, mainT * 2.0));
      drawSpriteFit(ctx, ultIm, dst.x - dir * 82, dst.y - 8, 540 + sc * 210, {
        flipX: !flip, alpha: ma * 0.96, glow: 'rgba(244, 63, 94, 0.72)', glowBlur: 24,
      });
    }

    // 白栀子花与马卡龙旋舞
    const macCols = ['#86efac', '#fda4af', '#fde68a', '#c4b5fd'];
    const teaT = clamp01((p - 0.14) / 0.78);
    if (teaT > 0 && teaT < 1) {
      const ta = Math.sin(teaT * Math.PI);
      for (let i = 0; i < 20; i++) {
        const s = i * 5.29;
        const ang = (i / 20) * Math.PI * 2 + p * 2.2;
        const rad = 65 + easeOutCubic(teaT) * (135 + hash(s) * 155);
        const px = dst.x + Math.cos(ang) * rad;
        const py = dst.y + Math.sin(ang) * rad * 0.72;
        if (i % 3 === 0) drawMacaron(ctx, px, py, 14, ang + p * 3, macCols[i % macCols.length], ta);
        else drawGardenia(ctx, px, py, 13 + hash(s + 1) * 8, ang + p * 2, ta);
      }
      waveFn(ctx, dst.x, dst.y + 10, 72 + easeOutCubic(teaT) * 295, ta, '#f59e0b');
    }
    return true;
  }

  /* ---------- 13. 貂蝉 · 堕落之翼（碎裂金棘光环 + 三段堕羽绯绫交斩 + 暗金彩窗翼涡） ---------- */
  if (goldKey === 'diaochan_fallen') {
    const ultIm = getGoldUltImg('diaochan_fallen');
    const atkIm = getGoldAtkImg('diaochan_fallen');

    // 碎裂金棘光环在敌方头顶展开缓转并滴落金芒
    const haloA = Math.sin(clamp01(p / 0.90) * Math.PI);
    drawShatteredHalo(ctx, dst.x, dst.y - 116, 108 + easeOutCubic(clamp01(p * 1.5)) * 42, p * 0.55 * dir, haloA * 0.92);

    // 三段堕羽交叉掠斩（呼应闭月莲华 3 段伤害）
    const slashes = [
      { t0: 0.10, rot: -0.42 * dir, ox: -22, oy: -34, flipY: false },
      { t0: 0.30, rot: 0.38 * dir, ox: 20, oy: 18, flipY: true },
      { t0: 0.50, rot: -0.10 * dir, ox: 0, oy: -4, flipY: false },
    ];
    for (const sl of slashes) {
      const ct = clamp01((p - sl.t0) / 0.28);
      if (ct <= 0 || ct >= 1) continue;
      const ca = Math.sin(ct * Math.PI);
      if (atkIm) {
        drawSpriteFit(ctx, atkIm, dst.x + sl.ox + dir * (ct - 0.5) * 95, dst.y + sl.oy, 450 + ct * 90, {
          flipX: flip, flipY: sl.flipY, rot: sl.rot, alpha: ca, glow: 'rgba(225, 29, 72, 0.88)',
        });
      } else {
        for (let k = -3; k <= 3; k++) {
          const fx = dst.x + sl.ox + Math.cos(sl.rot) * (k * 44 + (ct - 0.5) * 140 * dir);
          const fy = dst.y + sl.oy + Math.sin(sl.rot) * (k * 44 + (ct - 0.5) * 140 * dir);
          drawObsidianFeather(ctx, fx, fy, 34 - Math.abs(k) * 3, sl.rot + (k * 0.14), k % 2 === 0, ca * 0.95);
        }
      }
      waveFn(ctx, dst.x, dst.y, 52 + easeOutCubic(ct) * 175, ca * 0.78, '#e11d48');
    }

    // 主体：堕落羽翼暗金风暴在敌方中心骤然绽放
    const bloomT = clamp01((p - 0.24) / 0.72);
    if (bloomT > 0 && bloomT < 1) {
      const ba = bloomT < 0.22 ? bloomT / 0.22 : (bloomT > 0.74 ? (1 - bloomT) / 0.26 : 1);
      const sc = easeOutBack(Math.min(1, bloomT * 1.9));
      if (ultIm) {
        drawSpriteFit(ctx, ultIm, dst.x, dst.y - 10, 580 + sc * 195, {
          flipX: flip, rot: bloomT * 1.15 * dir, alpha: ba * 0.96, glow: 'rgba(245, 158, 11, 0.72)', glowBlur: 24,
        });
      }
      for (let i = 0; i < 26; i++) {
        const s = i * 6.41;
        const ang = (i / 26) * Math.PI * 2 + p * 2.4 * dir;
        const rad = 52 + easeOutCubic(bloomT) * (155 + hash(s) * 155);
        const px = dst.x + Math.cos(ang) * rad;
        const py = dst.y + Math.sin(ang) * rad * 0.78;
        if (i % 5 === 0) drawFourPointStar(ctx, px, py, 10 + hash(s + 1) * 7, p * 4 + s, '#fef08a', ba);
        else drawObsidianFeather(ctx, px, py, 24 + hash(s + 2) * 16, ang + p * 2.5, i % 3 === 0, ba);
      }
      waveFn(ctx, dst.x, dst.y, 70 + easeOutCubic(bloomT) * 280, ba * 0.85, '#fbbf24');
    }
    return true;
  }

  /* ---------- 14. 杨玉环 · 精灵仙踪（掷出金苹果 → 群精灵四面飞来 → 化作璀璨金色漩涡吞没目标） ---------- */
  if (goldKey === 'yangyuhuan_elf') {
    const ultIm = getGoldUltImg('yangyuhuan_elf');
    const appleX = dst.x;
    const appleY = dst.y - 26;

    // 阶段一（0.00 ~ 0.36）：自杨玉环掌心高抛掷出璀璨金苹果，拖曳香槟星尘弧光
    const tossT = clamp01(p / 0.34);
    if (p < 0.52) {
      const startX = src.x + dir * 70;
      const startY = src.y - 42;
      const u = easeOutCubic(tossT);
      const ax = startX + (appleX - startX) * u;
      const ay = startY + (appleY - startY) * u - Math.sin(tossT * Math.PI) * 195;

      // 抛物线金粉星尘拖尾
      if (tossT < 1) {
        for (let k = 1; k <= 12; k++) {
          const tu = Math.max(0, tossT - k * 0.028);
          const eu = easeOutCubic(tu);
          const tx = startX + (appleX - startX) * eu;
          const ty = startY + (appleY - startY) * eu - Math.sin(tu * Math.PI) * 195;
          drawFourPointStar(ctx, tx, ty, (13 - k * 0.8), p * 6 + k, k % 2 ? '#fef08a' : '#fffbeb', (1 - k / 13) * 0.88);
        }
      }

      // 落点召唤金环：苹果到位悬停并绽放召唤圣光，唤来满屏精灵
      const hoverT = clamp01((p - 0.30) / 0.22);
      const apAlpha = p < 0.42 ? 1 : clamp01((0.52 - p) / 0.10);
      drawGoldenApple(ctx, ax, ay, 24 + hoverT * 12, tossT * 4.5 * dir, hoverT, apAlpha);
      if (hoverT > 0) {
        waveFn(ctx, appleX, appleY, 30 + easeOutCubic(hoverT) * 210, (1 - hoverT) * 0.92, '#fef08a');
      }
    }

    // 阶段二（0.22 ~ 0.66）：26 只发光林间小精灵从四面八方振翅疾飞汇聚向金苹果
    const swarmT = clamp01((p - 0.20) / 0.44);
    if (swarmT > 0 && swarmT < 1) {
      for (let i = 0; i < 26; i++) {
        const s = i * 7.31;
        const delay = hash(s) * 0.24;
        const ft = clamp01((swarmT - delay) / (1 - delay));
        if (ft <= 0 || ft >= 1) continue;
        // 环绕整个画布边缘起飞
        const edgeAng = (i / 26) * Math.PI * 2 + hash(s + 1) * 0.35;
        const startR = 520 + hash(s + 2) * 320;
        const sx = dst.x + Math.cos(edgeAng) * startR;
        const sy = dst.y + Math.sin(edgeAng) * startR * 0.68;
        // 弧线向内旋卷汇入目标
        const u = easeInOutQuad(ft);
        const swirlAng = edgeAng + u * 2.1 * dir;
        const curR = startR * (1 - u) + (32 + hash(s + 3) * 58) * u;
        const fx = dst.x + Math.cos(swirlAng) * curR;
        const fy = dst.y - 12 + Math.sin(swirlAng) * curR * 0.72;
        const fa = ft < 0.15 ? ft / 0.15 : (ft > 0.85 ? (1 - ft) / 0.15 : 1);

        // 精灵身后飞洒 3 粒星尘光点
        for (let d = 1; d <= 3; d++) {
          const du = Math.max(0, u - d * 0.045);
          const da = edgeAng + du * 2.1 * dir;
          const dr = startR * (1 - du) + (32 + hash(s + 3) * 58) * du;
          drawFourPointStar(ctx, dst.x + Math.cos(da) * dr, dst.y - 12 + Math.sin(da) * dr * 0.72, 6 - d * 1.1, p * 5 + d, '#fef9c3', fa * (0.72 - d * 0.18));
        }
        drawWoodlandFairy(ctx, fx, fy, 15 + hash(s + 4) * 8, p * 34 + s, swirlAng * 0.15, fa * 0.96);
      }
    }

    // 阶段三（0.42 ~ 1.00）：群精灵汇合化作巨大璀璨金色漩涡将敌方彻底吞没！
    const vorT = clamp01((p - 0.42) / 0.58);
    if (vorT > 0 && vorT < 1) {
      const va = vorT < 0.16 ? vorT / 0.16 : (vorT > 0.74 ? (1 - vorT) / 0.26 : 1);
      const expand = easeOutBack(Math.min(1, vorT * 1.9));
      const vorR = 130 + expand * 195;

      // 核心流金丝光螺旋漩涡
      drawGoldenVortex(ctx, dst.x, dst.y - 10, vorR, vorT * 5.8, dir, va * 0.96);

      // 叠加高清黄金圣果花冠贴图在漩涡正中旋转绽放
      if (ultIm) {
        drawSpriteFit(ctx, ultIm, dst.x, dst.y - 10, 420 + expand * 210, {
          rot: vorT * 1.85 * dir, alpha: va * 0.92, glow: 'rgba(254, 240, 138, 0.88)', glowBlur: 28,
        });
      }

      // 24 只小精灵与香槟金蝶化入高速旋转的漩涡外环吞噬目标
      for (let i = 0; i < 24; i++) {
        const s = i * 5.19;
        const ring = i % 3;
        const ang = (i / 24) * Math.PI * 2 + vorT * (5.2 + ring * 1.8) * dir;
        const rad = (72 + ring * 68 + hash(s) * 42) * (0.55 + expand * 0.55);
        const px = dst.x + Math.cos(ang) * rad;
        const py = dst.y - 10 + Math.sin(ang) * rad * 0.74;
        if (i % 2 === 0) {
          drawWoodlandFairy(ctx, px, py, 14 + hash(s + 1) * 7, p * 38 + s, ang + Math.PI * 0.5 * dir, va);
        } else if (i % 4 === 1) {
          drawGoldButterfly(ctx, px, py, 16 + hash(s + 2) * 8, p * 26 + s, ang * 0.25, va * 0.94);
        } else {
          drawFourPointStar(ctx, px, py, 9 + hash(s + 3) * 6, p * 5 + s, '#fffbeb', va);
        }
      }

      // 呼应霓裳羽衣 2 段爆发的金色双脉冲光波
      const hit1 = clamp01((vorT - 0.14) / 0.36);
      if (hit1 > 0 && hit1 < 1) {
        waveFn(ctx, dst.x, dst.y - 10, 60 + easeOutCubic(hit1) * 285, (1 - hit1) * 0.92, '#fde047');
      }
      const hit2 = clamp01((vorT - 0.48) / 0.44);
      if (hit2 > 0 && hit2 < 1) {
        waveFn(ctx, dst.x, dst.y - 10, 75 + easeOutCubic(hit2) * 340, (1 - hit2) * 0.95, '#fef08a');
      }
    }
    return true;
  }

  /* ---------- 15. 诸葛亮 · 御龙九霄（金雨墨岚 + 鎏金八卦大阵 + 玄金神龙扑击 + 满天银杏） ---------- */
  if (goldKey === 'zhugeliang_dragon') {
    const ultIm = getGoldUltImg('zhugeliang_dragon');

    // 细密斜落金雨丝
    const rainA = Math.sin(clamp01(p / 0.92) * Math.PI) * 0.42;
    ctx.save();
    ctx.globalAlpha = rainA;
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 36; i++) {
      const s = i * 7.13;
      const u = (p * 1.8 + hash(s)) % 1;
      const rx = hash(s + 1) * W;
      const ry = u * (H + 120) - 60;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 18 * dir, ry + 54);
      ctx.stroke();
    }
    ctx.restore();

    // 敌方脚下展开旋转玄金八卦龙印大阵 + 自身护盾金环
    const arrA = Math.sin(clamp01(p / 0.90) * Math.PI);
    drawImperialBagua(ctx, dst.x, dst.y + 74, 150 + easeOutCubic(clamp01(p * 1.5)) * 70, 52 + easeOutCubic(clamp01(p * 1.5)) * 22, p * 1.35 * dir, arrA * 0.92);
    drawImperialBagua(ctx, src.x, src.y + 78, 92, 30, -p * 1.6 * dir, arrA * 0.56);

    // 主体：玄金九霄神龙自诸葛亮方向盘旋呼啸扑杀敌方
    const lungeT = clamp01((p - 0.08) / 0.80);
    if (lungeT > 0 && lungeT < 1) {
      const la = lungeT < 0.16 ? lungeT / 0.16 : (lungeT > 0.76 ? (1 - lungeT) / 0.24 : 1);
      const dx = src.x + dir * 180 + (dst.x - (src.x + dir * 180)) * easeOutCubic(Math.min(1, lungeT * 1.45));
      if (ultIm) {
        drawSpriteFit(ctx, ultIm, dx, dst.y - 26, 740 + lungeT * 135, {
          flipX: flip, alpha: la * 0.98, glow: 'rgba(245, 158, 11, 0.80)', glowBlur: 24,
        });
      }
      if (lungeT > 0.24 && lungeT < 0.78) {
        const boltA = Math.sin(((lungeT - 0.24) / 0.54) * Math.PI);
        drawLightningBolt(ctx, dst.x - dir * 110, dst.y - 290, dst.x + dir * 20, dst.y + 52, 41 + Math.floor(p * 16), 3.6, '#fffbeb', '#f59e0b', boltA * 0.92, 11);
      }
      waveFn(ctx, dst.x, dst.y + 10, 72 + easeOutCubic(lungeT) * 295, la * 0.82, '#f59e0b');
    }

    // 28 枚满天飞舞黄金银杏叶
    for (let i = 0; i < 28; i++) {
      const s = i * 4.91;
      const u = clamp01((p - hash(s) * 0.18) / 0.82);
      if (u <= 0 || u >= 1) continue;
      const gx = src.x + (dst.x - src.x) * easeOutCubic(u) + (hash(s + 1) - 0.5) * 340 + Math.sin(u * 6 + s) * 40;
      const gy = 95 + hash(s + 2) * 520 + u * 110;
      drawGinkgoLeaf(ctx, gx, gy, 14 + hash(s + 3) * 10, p * 4.5 + s, Math.sin(u * Math.PI) * 0.94);
    }
    return true;
  }

  /* ---------- 16. 刘秀 · 王牌特工（战术锁敌 + 导弹升空俯冲发射 + 剧烈核爆升起蘑菇云） ---------- */
  if (goldKey === 'liuxiu_agent') {
    const missileIm = getGoldUltImg('liuxiu_agent_missile');
    const nukeIm = getGoldUltImg('liuxiu_agent_nuke');
    const impactY = dst.y + 72;

    // 阶段一（0.00 ~ 0.46）：红点战术锁敌准星收束 + 导弹从己方上空拉出滚滚尾烟俯冲轰向目标
    const lockT = clamp01(p / 0.45);
    if (lockT < 1) {
      const la = Math.sin(lockT * Math.PI);
      drawTacticalReticle(ctx, dst.x, dst.y + 8, 152 - easeOutCubic(lockT) * 92, lockT * 2.4 * dir, la * 0.96);
    }

    const flyT = clamp01((p - 0.03) / 0.42);
    if (flyT > 0 && flyT < 1) {
      const u = easeInQuad(flyT);
      const sx = src.x - dir * 130;
      const sy = -120;
      const cx = (sx + dst.x) * 0.5 + dir * 70;
      const cy = 65;
      const mt = 1 - u;
      const mx = mt * mt * sx + 2 * mt * u * cx + u * u * dst.x;
      const my = mt * mt * sy + 2 * mt * u * cy + u * u * impactY;
      // 沿速度切线精准计算导弹俯冲角度
      const vx = 2 * mt * (cx - sx) + 2 * u * (dst.x - cx);
      const vy = 2 * mt * (cy - sy) + 2 * u * (impactY - cy);
      const ang = Math.atan2(vy, vx);

      // 浓密白色导弹尾迹烟云
      for (let i = 1; i <= 14; i++) {
        const tu = Math.max(0, u - i * 0.036);
        const tmt = 1 - tu;
        const tx = tmt * tmt * sx + 2 * tmt * tu * cx + tu * tu * dst.x;
        const ty = tmt * tmt * sy + 2 * tmt * tu * cy + tu * tu * impactY;
        const sa = clamp01((1 - i / 15) * 0.62) * (1 - flyT * 0.25);
        drawCloudWisp(ctx, tx, ty, 16 + i * 3.8, i < 4 ? 'rgba(254, 215, 170, 0.78)' : 'rgba(226, 232, 240, 0.65)', sa);
      }

      if (missileIm) {
        drawSpriteFit(ctx, missileIm, mx, my, 490, {
          rot: ang, flipY: dir < 0, alpha: 1, glow: 'rgba(249, 115, 22, 0.85)', glowBlur: 20,
        });
      } else {
        drawTacticalMissile(ctx, mx, my, ang, 1.35, p * 60, 1);
      }
    }

    // 阶段二（0.42 ~ 0.60）：命瞬间白炽核闪 + 地表横向冲击波
    const flashT = clamp01((p - 0.42) / 0.18);
    if (flashT > 0 && flashT < 1) {
      const fa = Math.sin(flashT * Math.PI);
      const fg = ctx.createRadialGradient(dst.x, impactY - 12, 12, dst.x, impactY - 12, 260 + flashT * 190);
      fg.addColorStop(0, `rgba(255, 255, 245, ${fa * 0.95})`);
      fg.addColorStop(0.4, `rgba(253, 224, 71, ${fa * 0.72})`);
      fg.addColorStop(0.75, `rgba(234, 88, 12, ${fa * 0.35})`);
      fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(dst.x, impactY - 12, 260 + flashT * 190, 0, Math.PI * 2); ctx.fill();
    }

    // 阶段三（0.44 ~ 1.00）：剧烈爆炸轰然升起蘑菇云 + 漫天火星余烬 + 双重地表气浪
    const nukeT = clamp01((p - 0.44) / 0.56);
    if (nukeT > 0 && nukeT < 1) {
      const na = nukeT < 0.14 ? nukeT / 0.14 : (nukeT > 0.74 ? (1 - nukeT) / 0.26 : 1);
      if (nukeIm) {
        const rise = easeOutCubic(clamp01(nukeT * 1.25));
        const h = 380 + rise * 310;
        drawSpriteFit(ctx, nukeIm, dst.x, impactY - h * 0.45 + 34, 0, {
          targetH: h, alpha: na * 0.98, glow: 'rgba(249, 115, 22, 0.78)', glowBlur: 24,
        });
      } else {
        drawMushroomCloud(ctx, dst.x, impactY, nukeT, na);
      }

      // 地表扁平扩张冲击波圈
      ctx.save();
      ctx.globalAlpha = clamp01((1 - nukeT) * 0.85);
      ctx.strokeStyle = '#fed7aa';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 16;
      ctx.lineWidth = Math.max(1.8, 6 * (1 - nukeT));
      const gr = 75 + easeOutCubic(nukeT) * 420;
      ctx.beginPath();
      ctx.ellipse(dst.x, impactY + 6, gr, gr * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 26 颗爆炸火星与暗灰余烬随蘑菇云翻涌飞散
      for (let i = 0; i < 26; i++) {
        const s = i * 6.17;
        const ang = -Math.PI * 0.12 - hash(s) * Math.PI * 0.76;
        const dist = 50 + easeOutCubic(nukeT) * (160 + hash(s + 1) * 260);
        const ex = dst.x + Math.cos(ang) * dist * 1.15;
        const ey = impactY + Math.sin(ang) * dist - nukeT * 75;
        drawFourPointStar(ctx, ex, ey, 7 + hash(s + 2) * 8, nukeT * 5 + s, i % 2 === 0 ? '#fef08a' : '#fb923c', na * (1 - nukeT * 0.35));
      }
      waveFn(ctx, dst.x, impactY - 40, 75 + easeOutCubic(nukeT) * 350, (1 - nukeT) * 0.88, '#f97316');
    }
    return true;
  }

  /* ---------- 17. 蒙恬 · 曜沙法老（沙漠太阳神阵 → 阿努比斯破沙扑袭 → 悬浮黄金金字塔镇压 + 自身太阳圣甲虫护盾） ---------- */
  if (goldKey === 'mengtian_pharaoh') {
    const pyrIm = getGoldUltImg('mengtian_pharaoh');
    const anubisIm = getGoldUltImg('mengtian_pharaoh_anubis');
    const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.06);

    // 漫天金砂风暴斜流
    ctx.save();
    ctx.globalAlpha = fade * 0.44;
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.0;
    for (let i = 0; i < 32; i++) {
      const s = i * 5.71;
      const u = (p * 1.9 + hash(s)) % 1;
      const sx = dir > 0 ? u * (W + 240) - 120 : W + 120 - u * (W + 240);
      const sy = 120 + hash(s + 1) * 560 + Math.sin(u * 6 + s) * 24;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 92 * dir, sy + 20);
      ctx.stroke();
    }
    ctx.restore();

    // 敌方脚下展开古埃及烈日神轮镇压阵
    const sealT = clamp01(p / 0.88);
    const sealR = 148 + easeOutCubic(clamp01(p * 1.8)) * 78;
    drawSolarDiskRing(ctx, dst.x, dst.y + 78, sealR, sealR * 0.30, p * 1.4 * dir, Math.sin(sealT * Math.PI) * 0.94);

    // 阶段一（0.04 ~ 0.54）：阿努比斯黑金砂灵自法老身后破沙咆哮扑杀敌方
    const anT = clamp01((p - 0.04) / 0.50);
    if (anT > 0 && anT < 1) {
      const aa = anT < 0.18 ? anT / 0.18 : (anT > 0.72 ? (1 - anT) / 0.28 : 1);
      const ax = src.x + dir * 130 + (dst.x - (src.x + dir * 130)) * easeOutCubic(Math.min(1, anT * 1.38));
      const ay = dst.y - 26 - Math.sin(anT * Math.PI) * 32;
      if (anubisIm) {
        drawSpriteFit(ctx, anubisIm, ax, ay, 660 + anT * 110, {
          flipX: flip, alpha: aa * 0.96, glow: 'rgba(245, 158, 11, 0.82)', glowBlur: 22,
        });
      } else {
        drawPharaohAxeArc(ctx, ax, ay, dir, 1.35 + anT * 0.35, aa * 0.92);
      }
      if (anT > 0.36 && anT < 0.86) {
        const hitU = clamp01((anT - 0.36) / 0.50);
        waveFn(ctx, dst.x, dst.y - 10, 56 + easeOutCubic(hitU) * 245, (1 - hitU) * fade * 0.88, '#fbbf24');
      }
    }

    // 阶段二（0.24 ~ 0.94）：悬浮裂解黄金金字塔自九霄降临镇压敌方 + 青金石神光柱 + 双重烈日裂地波
    const pyT = clamp01((p - 0.24) / 0.70);
    if (pyT > 0 && pyT < 1) {
      const pa = pyT < 0.16 ? pyT / 0.16 : (pyT > 0.76 ? (1 - pyT) / 0.24 : 1);
      const drop = easeOutBack(clamp01(pyT * 1.75));
      const pyY = -120 + (dst.y - 125 + 120) * drop;

      // 塔底垂直倾泻的青金石-鎏金太阳神光柱
      ctx.save();
      ctx.globalAlpha = pa * 0.58;
      const colW = 148 + Math.sin(pyT * Math.PI) * 58;
      const bg = ctx.createLinearGradient(dst.x, pyY + 40, dst.x, dst.y + 110);
      bg.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      bg.addColorStop(0.55, 'rgba(45, 212, 191, 0.55)');
      bg.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(dst.x - colW * 0.5, pyY + 36, colW, dst.y + 110 - (pyY + 36));
      ctx.restore();

      if (pyrIm) {
        drawSpriteFit(ctx, pyrIm, dst.x, pyY, 540 + pyT * 60, {
          alpha: pa * 0.98, glow: 'rgba(251, 191, 36, 0.88)', glowBlur: 24,
        });
      } else {
        drawFloatingPyramid(ctx, dst.x, pyY + 30, 165 + pyT * 20, Math.sin(pyT * Math.PI * 3) * 0.5 + 0.5, pa);
      }

      if (pyT >= 0.26) {
        const it = clamp01((pyT - 0.26) / 0.68);
        waveFn(ctx, dst.x, dst.y + 36, 70 + easeOutCubic(it) * 350, (1 - it) * fade * 0.95, '#fde047');
        waveFn(ctx, dst.x, dst.y + 36, 48 + easeOutCubic(it) * 255, (1 - it) * fade * 0.86, '#2dd4bf');
      }
    }

    // 阶段三（0.34 ~ 1.00）：呼应蒙恬坚韧壁垒 + 回血，在己方身周升起烈日圣甲虫黄金神盾
    const shT = clamp01((p - 0.34) / 0.66);
    if (shT > 0 && shT < 1) {
      const sa = Math.sin(shT * Math.PI);
      drawSolarDiskRing(ctx, src.x, src.y + 74, 108 + shT * 34, 34 + shT * 10, -p * 1.9 * dir, sa * 0.90);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + shT * 3.6 * dir;
        drawGoldenScarab(ctx, src.x + Math.cos(ang) * 116, src.y - 8 + Math.sin(ang) * 84, 16, ang + Math.PI * 0.5, sa * 0.92);
      }
    }

    // 26 枚飞散圣甲虫、浮石金砂菱晶与太阳星芒
    for (let i = 0; i < 26; i++) {
      const s = i * 6.37;
      const u = clamp01((p - hash(s) * 0.22) / 0.78);
      if (u <= 0 || u >= 1) continue;
      const ang = (i / 26) * Math.PI * 2 + hash(s + 1) * 0.4;
      const dist = 35 + easeOutCubic(u) * (175 + hash(s + 2) * 210);
      const px = dst.x + Math.cos(ang) * dist;
      const py = dst.y + Math.sin(ang) * dist * 0.72 - u * 44;
      const a = Math.sin(u * Math.PI) * fade;
      if (i % 4 === 0) drawGoldenScarab(ctx, px, py, 14 + hash(s + 3) * 6, ang, a);
      else if (i % 3 === 0) drawFourPointStar(ctx, px, py, 9 + hash(s + 3) * 6, p * 5 + s, i % 2 ? '#fef08a' : '#5eead4', a);
      else drawSandShard(ctx, px, py, 10 + hash(s + 3) * 7, p * 4 + s, a);
    }
    return true;
  }

  /* ---------- 18. 赵云 · 苍穹龙骑（圣殿光环托举 → 七段龙翼蓝晶圣枪/龙骑残影交叉穿袭 → 苍穹琉璃水晶圣龙俯冲砸地） ---------- */
  if (goldKey === 'zhaoyun_knight') {
    const dragonIm = getGoldUltImg('zhaoyun_knight');
    const dashIm = getGoldUltImg('zhaoyun_knight_dash');
    const lanceIm = getGoldAtkImg('zhaoyun_knight');
    const fade = p > 0.89 ? clamp01((1 - p) / 0.11) : clamp01(p / 0.04);

    // 1) 敌方身周展开哥特圣殿黄金光环柱与棱镜晶旋（托举敌方浮空）
    const coilA = fade * (p < 0.76 ? Math.sin(clamp01(p / 0.76) * Math.PI) * 0.88 : 0);
    if (coilA > 0.02) {
      drawSanctuaryHalo(ctx, dst.x, dst.y + 82, 136, 38, p * 2.2 * dir, coilA);
      drawSanctuaryHalo(ctx, dst.x, dst.y - 120, 104, 28, -p * 2.8 * dir, coilA * 0.78);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + p * 7.5 * dir;
        const ry = dst.y + 72 - ((p * 2.0 + i * 0.09) % 1) * 265;
        const rr = 82 + (i % 3) * 24;
        drawPrismCrystal(ctx, dst.x + Math.cos(ang) * rr, ry, 10 + (i % 3) * 3, ang, coilA * 0.90);
      }
    }

    // 2) 七探龙枪 7 段高速错角穿袭（奇偶交替：龙骑冲刺残影 + 龙翼蓝晶圣枪 + 圣殿金羽，严格防倒立！）
    const thrusts = [
      { t0: 0.04, ang: -0.44, oy: -48, sc: 0.92, fromSame: true  },
      { t0: 0.13, ang: 0.42,  oy: 18,  sc: 0.96, fromSame: false },
      { t0: 0.22, ang: -0.20, oy: -28, sc: 1.00, fromSame: true  },
      { t0: 0.31, ang: 0.50,  oy: -54, sc: 0.98, fromSame: false },
      { t0: 0.40, ang: -0.52, oy: 10,  sc: 1.04, fromSame: true  },
      { t0: 0.49, ang: 0.20,  oy: -24, sc: 1.08, fromSame: false },
      { t0: 0.58, ang: -0.06, oy: -12, sc: 1.16, fromSame: true  },
    ];
    for (let i = 0; i < thrusts.length; i++) {
      const th = thrusts[i];
      const lt = clamp01((p - th.t0) / 0.22);
      if (lt <= 0 || lt >= 1) continue;
      const ease = easeOutCubic(lt);
      const a = (lt < 0.16 ? lt / 0.16 : (lt > 0.68 ? (1 - lt) / 0.32 : 1)) * fade;
      const moveDir = th.fromSame ? dir : -dir;
      const ang = th.ang * moveDir + (moveDir < 0 ? Math.PI : 0);
      const travel = -215 + ease * 375;
      const cx = dst.x + Math.cos(ang) * travel;
      const cy = dst.y + th.oy + Math.sin(ang) * travel;
      const uprightFlipY = Math.cos(ang) < -0.01;

      if (dashIm) {
        drawSpriteFit(ctx, dashIm, cx - Math.cos(ang) * 46, cy - Math.sin(ang) * 46, 480 * th.sc, {
          rot: ang, flipX: false, flipY: uprightFlipY, alpha: a * 0.92, glow: 'rgba(96, 165, 250, 0.85)',
        });
      }
      if (lanceIm) {
        drawSpriteFit(ctx, lanceIm, cx + Math.cos(ang) * 40, cy + Math.sin(ang) * 40, 440 * th.sc * (0.74 + 0.34 * ease), {
          rot: ang, flipX: false, flipY: uprightFlipY, alpha: a * 0.98, glow: 'rgba(147, 197, 253, 0.92)',
        });
      } else {
        drawDragonLanceBeam(ctx, cx, cy, ang, 430 * th.sc, 32 * th.sc, a);
      }

      if (lt >= 0.22 && lt <= 0.72) {
        const bt = clamp01((lt - 0.22) / 0.50);
        waveFn(ctx, dst.x, dst.y + th.oy * 0.5, 34 + easeOutCubic(bt) * 195, (1 - bt) * fade * 0.82, i % 2 === 0 ? '#93c5fd' : '#fde047');
      }
    }

    // 3) 终结苍穹琉璃水晶圣龙九霄俯冲砸地（0.66 -> 1.00）
    if (p >= 0.66) {
      const st = clamp01((p - 0.66) / 0.34);
      const diveT = clamp01(st / 0.42);
      const slamFade = st > 0.68 ? clamp01((1 - st) / 0.32) : 1;
      const dy = -155 + (dst.y + 8 + 155) * easeInQuad(diveT);
      const downAng = Math.PI * 0.5;

      if (dragonIm) {
        drawSpriteFit(ctx, dragonIm, dst.x, dy - 42, 660 * (0.86 + 0.22 * diveT), {
          rot: 0, flipX: flip, alpha: slamFade * fade * 0.98, glow: 'rgba(125, 211, 252, 0.92)', glowBlur: 24,
        });
      }
      if (lanceIm) {
        drawSpriteFit(ctx, lanceIm, dst.x, dy + 24, 510 * (0.82 + 0.26 * diveT), {
          rot: downAng, flipX: false, flipY: dir < 0, alpha: slamFade * fade, glow: 'rgba(253, 224, 71, 0.90)',
        });
      } else {
        drawDragonLanceBeam(ctx, dst.x, dy + 16, downAng, 520, 44, slamFade * fade);
      }

      if (st >= 0.32) {
        const it = clamp01((st - 0.32) / 0.68);
        const ia = (1 - it) * fade;
        drawSanctuaryHalo(ctx, dst.x, dst.y + 82, 95 + easeOutCubic(it) * 280, 28 + easeOutCubic(it) * 76, it * 1.6 * dir, ia * 0.95);
        waveFn(ctx, dst.x, dst.y + 38, 72 + easeOutCubic(it) * 380, ia, '#ffffff');
        waveFn(ctx, dst.x, dst.y + 38, 48 + easeOutCubic(it) * 285, ia * 0.95, '#60a5fa');
        waveFn(ctx, dst.x, dst.y + 38, 36 + easeOutCubic(it) * 210, ia * 0.90, '#fde047');
        // 24 枚炫彩棱镜水晶碎片与圣殿金羽四散爆开
        for (let i = 0; i < 24; i++) {
          const s = i * 5.29;
          const ang = (i / 24) * Math.PI * 2 + 0.15;
          const dist = 42 + easeOutCubic(it) * (220 + hash(s) * 140);
          const px = dst.x + Math.cos(ang) * dist;
          const py = dst.y + 24 + Math.sin(ang) * dist * 0.68 - it * 45;
          if (i % 3 === 0) drawGoldenFeather(ctx, px, py, 24 + hash(s + 1) * 10, ang + it * 2.4, ia * 0.96);
          else drawPrismCrystal(ctx, px, py, 12 + hash(s + 1) * 8, ang + it * 4.0, ia * 0.96);
        }
      }
    }

    // 全程飘洒的圣殿金羽氛围层
    for (let i = 0; i < 16; i++) {
      const s = i * 8.11;
      const u = clamp01((p - hash(s) * 0.25) / 0.75);
      if (u <= 0 || u >= 1) continue;
      const fx = dst.x + (hash(s + 1) - 0.5) * 520 + Math.sin(u * 5 + s) * 35;
      const fy = 80 + hash(s + 2) * 480 + u * 120;
      drawGoldenFeather(ctx, fx, fy, 20 + hash(s + 3) * 10, u * 3.2 + s, Math.sin(u * Math.PI) * fade * 0.85);
    }
    return true;
  }

  /* ---------- 19. 阴丽华 · 星翼机蝶（四幕科幻机神降临：赛博全息星域展开 → 巨翼超载制空中场 + 全息禁锢牢笼与量子跃迁门瞬移布阵 → 交叉离子点射 + 天基星穹离子主炮贯顶轰击！） ---------- */
  if (goldKey === 'yinlihua_seraph') {
    const droneIm = getGoldAtkImg('yinlihua_seraph_drone');
    const beamIm = getGoldAtkImg('yinlihua_seraph_beam');
    const gateIm = getGoldUltImg('yinlihua_seraph_gate');
    const wingsIm = getGoldUltImg('yinlihua_seraph_wings');
    const haloIm = getGoldUltImg('yinlihua_seraph_halo');
    const pillarIm = getGoldUltImg('yinlihua_seraph_pillar');

    const isPreview = !!extra.isPreview;
    const willFire = isPreview || !!extra.yinlihuaWillFire;
    const afterCnt = isPreview ? 4 : Math.max(3, Math.min(4, extra.yinlihuaAfterCount || 3));
    const fade = p > 0.91 ? clamp01((1 - p) / 0.09) : clamp01(p / 0.04);

    // 0) 全场切入「赛博星穹全息星域」（透视网格地板 + HUD 战术标尺 + 敌方角标 + 横扫量子扫描波）
    drawSeraphCyberArena(ctx, p, dir, dst, fade);

    // 严格同步阴丽华 4 幕制空轨迹（实战跨越中场高空 +235~280px/-138px，预览窗适配 +155/-88px 防裁边）
    const maxX = isPreview ? 155 : 265;
    const maxY = isPreview ? -88 : -138;
    let liftX = 0;
    let liftY = 0;
    if (p < 0.10) {
      const t = easeOutCubic(p / 0.10);
      liftX = -32 * dir * t;
      liftY = -18 * t;
    } else if (p < 0.25) {
      const t = easeInOutQuad((p - 0.10) / 0.15);
      liftX = (-32 + (maxX + 32) * t) * dir;
      liftY = -18 + (maxY + 18) * t;
    } else if (p < 0.84) {
      const t = (p - 0.25) / 0.59;
      liftX = (maxX + Math.sin(t * Math.PI) * (isPreview ? 22 : 34)) * dir;
      liftY = maxY + Math.sin(t * Math.PI * 2.2) * 10;
    } else {
      const t = easeInOutQuad((p - 0.84) / 0.16);
      liftX = maxX * (1 - t) * dir;
      liftY = maxY * (1 - t);
    }
    const anchorX = src.x + liftX;
    const anchorY = src.y + liftY;
    const handX = anchorX + 82 * dir;
    const handY = anchorY - 10;

    // 第一幕（0.00 ~ 0.90）：推进器加速光轨 + 脚下星穹起翼神环 + 背后 640px 巨幅星翼机神圣翼全开！
    if (p >= 0.08 && p <= 0.34) {
      const trT = clamp01((p - 0.08) / 0.26);
      const trA = Math.sin(trT * Math.PI) * fade;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const oy of [-38, 12]) {
        ctx.globalAlpha = trA * 0.55;
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(src.x - 24 * dir, src.y + oy);
        ctx.quadraticCurveTo((src.x + anchorX) * 0.5, src.y + oy - 40, anchorX - 24 * dir, anchorY + oy);
        ctx.stroke();
        ctx.globalAlpha = trA * 0.92;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.restore();
    }

    const wingPop = easeOutBack(clamp01(p / 0.22));
    const wingAlpha = fade * (p < 0.80 ? 0.96 : clamp01((0.94 - p) / 0.14) * 0.96);
    if (haloIm) {
      ctx.save();
      ctx.translate(anchorX, anchorY + 118);
      ctx.scale(1, 0.28);
      drawSpriteFit(ctx, haloIm, 0, 0, 340 + wingPop * 95, { rot: p * 2.2 * dir, alpha: wingAlpha * 0.90 });
      ctx.restore();
    } else {
      drawSeraphHaloRing(ctx, anchorX, anchorY + 118, 148 + wingPop * 46, 42 + wingPop * 13, p * 2.2 * dir, wingAlpha * 0.90);
    }
    if (wingAlpha > 0.02) {
      const flapSc = 1 + Math.sin(p * 16) * 0.045;
      if (wingsIm) {
        drawSpriteFit(ctx, wingsIm, anchorX - 10 * dir, anchorY - 26, 680 * wingPop * flapSc, {
          flipX: flip, alpha: wingAlpha * 0.92,
        });
      } else {
        drawSeraphMechaWingsFallback(ctx, anchorX - 12 * dir, anchorY - 24, 590 * wingPop, p * 16, wingAlpha * 0.92);
      }
    }
    // 阴丽华高空身前展开半透明全息战术操控环（0.18 ~ 0.82）
    if (p >= 0.18 && p <= 0.84) {
      const ct = clamp01((p - 0.18) / 0.66);
      drawSeraphTacticalConsole(ctx, handX + 26 * dir, handY, dir, 86 * easeOutCubic(Math.min(1, ct * 3.5)), p, Math.sin(ct * Math.PI) * fade * 0.88);
    }

    // 第二幕（0.14 ~ 0.88）：敌方展开「六边形全息禁锢牢笼」+ 穹顶巨型天基星穹轨道炮台双神环！
    const orbT = clamp01((p - 0.12) / 0.80);
    if (orbT > 0 && orbT < 1) {
      const oa = Math.sin(orbT * Math.PI) * fade;
      const chargeZoom = (willFire && p >= 0.48 && p <= 0.72) ? (1 + Math.sin(((p - 0.48) / 0.24) * Math.PI) * 0.18) : 1;
      const haloW = (willFire ? 480 : 380) * (0.72 + 0.30 * easeOutCubic(Math.min(1, orbT * 2.4))) * chargeZoom;

      // 六边形全息禁锢能量牢笼柱锁死对手
      drawSeraphHoloCage(ctx, dst.x, dst.y, 152, dst.y - 210, dst.y + 112, p * 1.8 * dir, oa * 0.85);

      if (haloIm) {
        ctx.save();
        ctx.translate(dst.x, dst.y - 218);
        ctx.scale(1, 0.28);
        drawSpriteFit(ctx, haloIm, 0, 0, haloW, { rot: -p * 2.8 * dir, alpha: oa * 0.96 });
        ctx.restore();
        ctx.save();
        ctx.translate(dst.x, dst.y + 102);
        ctx.scale(1, 0.26);
        drawSpriteFit(ctx, haloIm, 0, 0, haloW * 0.86, { rot: p * 2.0 * dir, alpha: oa * 0.80 });
        ctx.restore();
      } else {
        drawSeraphHaloRing(ctx, dst.x, dst.y - 218, haloW * 0.48, haloW * 0.135, -p * 2.8 * dir, oa * 0.96);
        drawSeraphHaloRing(ctx, dst.x, dst.y + 102, haloW * 0.40, haloW * 0.11, p * 2.0 * dir, oa * 0.74);
      }

      // 实战未齐射（仅召唤 3 蝶）时，轨道环降下一道半透明青金「天基扫描锁定光幕」，依然展现星穹压迫感！
      if (!willFire && p >= 0.36 && p <= 0.82) {
        const st = clamp01((p - 0.36) / 0.46);
        const sa = Math.sin(st * Math.PI) * fade * 0.48;
        const sg = ctx.createLinearGradient(dst.x - 110, 0, dst.x + 110, 0);
        sg.addColorStop(0, 'rgba(56, 189, 248, 0)');
        sg.addColorStop(0.5, `rgba(103, 232, 249, ${sa})`);
        sg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(dst.x - 110, dst.y - 215, 220, 325);
      }
    }

    // 严格对齐敌方 .bf-orbit 四象限常驻坐标：机蝶不再慢飞，而是直接撕开「六边形量子跃迁传送门」瞬移空降！
    const funnels = [
      { ox: -130, oy: -113, delay: 0.00, phase: 0.0 },
      { ox: 130,  oy: -105, delay: 0.045, phase: 1.6 },
      { ox: -144, oy: 73,   delay: 0.090, phase: 3.1 },
      { ox: 144,  oy: 81,   delay: 0.135, phase: 4.7 },
    ].slice(0, afterCnt);

    const posOf = (fn) => {
      const hover = Math.sin(p * 11 + fn.phase) * 6;
      return { x: dst.x + fn.ox, y: dst.y + fn.oy + hover };
    };

    // 量子跃迁门撕裂开启（0.16 ~ 0.62）+ 全息神经操纵丝线直连阴丽华高空指尖！
    for (let i = 0; i < funnels.length; i++) {
      const fn = funnels[i];
      const pt = posOf(fn);
      const warpT = clamp01((p - (0.14 + fn.delay)) / 0.16);
      if (warpT <= 0) continue;

      // 神经操纵光丝（从高空全息控制台直连每只瞬移就位的机蝶）
      if (p < 0.78) {
        const wa = clamp01(warpT * 1.8) * (p > 0.64 ? clamp01((0.78 - p) / 0.14) : 1) * fade * 0.90;
        const midX = (handX + pt.x) * 0.5;
        const midY = Math.min(handY, pt.y) - 68 - (i % 2) * 32;
        drawSeraphFilament(ctx, handX, handY, midX, midY, pt.x, pt.y, wa, p * 3.8 + i * 0.24);
      }

      // 量子跃迁传送门扩张与锁定（0.14+delay -> 0.58）
      const gateT = clamp01((p - (0.14 + fn.delay)) / 0.42);
      if (gateT > 0 && gateT < 1) {
        const ga = (gateT < 0.22 ? gateT / 0.22 : (1 - gateT) / 0.78) * fade;
        const gSize = 114 * (0.42 + 0.68 * easeOutBack(Math.min(1, gateT * 2.8)));
        if (gateIm) {
          drawSpriteFit(ctx, gateIm, pt.x, pt.y, gSize, { rot: gateT * 1.8 * (i % 2 ? -1 : 1), alpha: ga * 0.96 });
        } else {
          drawHexEmitterGate(ctx, pt.x, pt.y, gSize * 0.44, gateT * 2.2 * (i % 2 ? -1 : 1), ga);
        }
        // 跃迁瞬间的空间撕裂波
        if (gateT < 0.45) {
          const wt = gateT / 0.45;
          waveFn(ctx, pt.x, pt.y, 16 + easeOutCubic(wt) * 76, (1 - wt) * fade * 0.78, '#67e8f9');
        }
      }
    }

    // 实战部署到位（p >= 0.34）后无缝交接给敌方常驻机蝶，杜绝双影；预览模式全程绘制
    const showCanvasDrones = isPreview || p < 0.36;
    if (showCanvasDrones) {
      const dFade = isPreview ? fade * 0.98 : clamp01((0.36 - p) / 0.08) * fade * 0.98;
      for (let i = 0; i < funnels.length; i++) {
        const fn = funnels[i];
        const popT = clamp01((p - (0.17 + fn.delay)) / 0.14);
        if (popT <= 0) continue;
        const pt = posOf(fn);
        const faceLeft = pt.x > dst.x;
        const tilt = Math.sin(p * 11 + fn.phase) * 0.10 * (faceLeft ? -1 : 1);
        const w = 86 * easeOutBack(popT);
        if (droneIm) {
          drawSpriteFit(ctx, droneIm, pt.x, pt.y, w, { flipX: faceLeft, rot: tilt, alpha: dFade * popT });
        } else {
          drawSeraphDroneFallback(ctx, pt.x, pt.y, w * 0.56, faceLeft, p * 24 + fn.phase, dFade * popT);
        }
      }
    }

    // 第三幕（0.38 ~ 0.72）：预览模式完整呈现 4 发高速交叉棱镜离子激光点射（实战由 battle-ui.js 精确逐发触发）
    if (isPreview) {
      for (let i = 0; i < funnels.length; i++) {
        const fn = funnels[i];
        const pt = posOf(fn);
        const shotU = clamp01((p - (0.36 + fn.delay * 1.15)) / 0.25);
        if (shotU > 0 && shotU < 1) {
          drawSeraphBeamShot(ctx, beamIm, gateIm, pt.x, pt.y, dst.x, dst.y, shotU, fade);
        }
      }
    }

    // 第四幕高潮终结（0.58 ~ 0.96）：四只机蝶能量汇聚天顶轨道环 → 轰然降下贯穿天地的「天基星穹离子主炮」！
    if (willFire && p >= 0.54) {
      // 短暂汇聚光束：四方浮游炮能量抽向头顶轨道环中心（0.54 ~ 0.64）
      if (p < 0.66) {
        const ct = (p - 0.54) / 0.12;
        const ca = Math.sin(ct * Math.PI) * fade;
        for (let i = 0; i < funnels.length; i++) {
          const pt = posOf(funnels[i]);
          drawSeraphFilament(ctx, pt.x, pt.y, (pt.x + dst.x) * 0.5, dst.y - 165, dst.x, dst.y - 218, ca, ct * 2.2);
        }
      }
      // 天基星穹离子主炮轰顶贯地（0.60 ~ 0.96；topY=8 完整展现顶部天基环形轨道炮口）
      const pilT = clamp01((p - 0.60) / 0.36);
      if (pilT > 0 && pilT < 1) {
        drawSeraphOrbitalPillar(ctx, pillarIm, dst.x, 8, dst.y + 104, pilT, fade, 1.04);
        // 轰击瞬间极短白青高光全屏闪光（极具毁灭终结爽感！）
        if (pilT >= 0.08 && pilT <= 0.26) {
          const fa = Math.sin(((pilT - 0.08) / 0.18) * Math.PI) * 0.26;
          ctx.fillStyle = `rgba(224, 242, 254, ${fa})`;
          ctx.fillRect(0, 0, W, H);
        }
        // 22 枚炫彩棱镜结晶与香槟金星芒四散爆飞
        const shT = clamp01((pilT - 0.10) / 0.90);
        const sa = (1 - shT) * fade;
        for (let i = 0; i < 22; i++) {
          const s = i * 5.47;
          const ang = (i / 22) * Math.PI * 2 + 0.22;
          const dist = 36 + easeOutCubic(shT) * (250 + hash(s) * 145);
          const px = dst.x + Math.cos(ang) * dist;
          const py = dst.y + 18 + Math.sin(ang) * dist * 0.68 - shT * 52;
          if (i % 3 === 0) drawFourPointStar(ctx, px, py, 9 + hash(s + 1) * 6, p * 5 + s, '#fef08a', sa);
          else drawPrismCrystal(ctx, px, py, 10 + hash(s + 1) * 6, ang + shT * 4.2, sa * 0.95);
        }
      }
    }
    return true;
  }

  /* ---------- 20. 牛顿 · 神明与我（奇幻异界传说金皮：常规质量莫比乌斯双带+倒悬神明托举圣果演算 | 满质量+30 火影手游级「神明与我·创世合一」全屏异空间化神奥义！） ---------- */
  if (goldKey === 'newton_deity') {
    const W = 1440;
    const H = 810;
    const appleIm = getDeityWebp('newton_deity_apple');
    const cosmicIm = getDeityWebp('newton_deity_cosmic_apple') || appleIm;
    const haloIm = getDeityWebp('newton_deity_halo');
    const ribbonIm = getDeityWebp('newton_deity_ribbon');
    const godIm = getDeityWebp('newton_deity_godform');
    const burstIm = getDeityWebp('newton_deity_burst');
    const bgIm = getDeityWebp('newton_deity_domain_bg');
    const fusionIm = getDeityWebp('newton_deity_fusion');
    const superIm = getDeityWebp('newton_deity_supernova') || burstIm;

    const isPv = !!(extra && extra.isPreview);
    const isFullMass = !!(extra && extra.newtonFullMass);
    const massRatio = clamp01((extra && extra.newtonMass != null ? extra.newtonMass : 15) / 30);

    // 1) 神圣青金石×描金公式演算卡片（与原皮暗靛科技感彻底区分，60fps 零重度 shadowBlur）
    const drawDeityFormula = (x, y, formula, reading, alpha, opts = {}) => {
      if (alpha <= 0.02) return;
      const {
        size = 19,
        color = '#fffbeb',
        readColor = '#fde047',
        align = 'left',
        critical = false,
        scale = 1,
        pill = false,
      } = opts;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = clamp01(alpha);
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';

      if (pill) {
        ctx.font = `italic 700 ${size}px "Georgia", "Cambria Math", "Times New Roman", serif`;
        const w1 = ctx.measureText(formula).width;
        ctx.font = `700 ${Math.round(size * 0.78)}px "Consolas", "Courier New", monospace`;
        const w2 = reading ? ctx.measureText(reading).width : 0;
        const bw = Math.max(w1, w2) + 28;
        const bh = reading ? (size * 2.34) : (size * 1.54);
        const bx = align === 'right' ? -bw + 12 : (align === 'center' ? -bw * 0.5 : -12);
        const by = -size * 0.70;
        ctx.fillStyle = critical ? 'rgba(38, 12, 30, 0.84)' : 'rgba(13, 24, 58, 0.82)';
        ctx.strokeStyle = critical ? 'rgba(251, 191, 36, 0.90)' : 'rgba(234, 179, 8, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 6);
        ctx.fill();
        ctx.stroke();
        // 精致金色四角菱点
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(bx + 3, by + 3, 3, 3);
        ctx.fillRect(bx + bw - 6, by + 3, 3, 3);
      }

      ctx.font = `italic 700 ${size}px "Georgia", "Cambria Math", "Times New Roman", serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = critical ? 'rgba(69, 10, 18, 0.92)' : 'rgba(11, 20, 48, 0.94)';
      ctx.strokeText(formula, 0, 0);
      ctx.fillStyle = critical ? '#fef08a' : color;
      ctx.fillText(formula, 0, 0);

      if (reading) {
        ctx.font = `700 ${Math.round(size * 0.78)}px "Consolas", "Courier New", monospace`;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(8, 14, 34, 0.94)';
        ctx.strokeText(reading, 0, size * 1.04);
        ctx.fillStyle = critical ? '#fca5a5' : readColor;
        ctx.fillText(reading, 0, size * 1.04);
      }
      ctx.restore();
    };

    // 2) 天律金线垂线（连接神明、红晶苹果与凡尘）
    const drawPlumbLine = (x, y0, y1, alpha, width = 2.6) => {
      if (alpha <= 0.02 || y1 <= y0) return;
      ctx.save();
      ctx.globalAlpha = clamp01(alpha);
      const grad = ctx.createLinearGradient(x, y0, x, y1);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0)');
      grad.addColorStop(0.18, 'rgba(253, 224, 71, 0.88)');
      grad.addColorStop(0.5, 'rgba(255, 251, 235, 1)');
      grad.addColorStop(0.82, 'rgba(253, 224, 71, 0.88)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = width * 2.8;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = width * 0.75;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
      ctx.restore();
    };

    // 3) 黄金星盘测距游标尺（r → 0.00 m）
    const drawDeityGauge = (gx, topY, botY, distM, alpha, critical) => {
      if (alpha <= 0.02 || botY - topY < 28) return;
      ctx.save();
      ctx.globalAlpha = clamp01(alpha);
      ctx.strokeStyle = critical ? 'rgba(252, 165, 165, 0.94)' : 'rgba(253, 224, 71, 0.88)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(gx, topY); ctx.lineTo(gx, botY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(gx - 11, topY); ctx.lineTo(gx + 11, topY);
      ctx.moveTo(gx - 11, botY); ctx.lineTo(gx + 11, botY);
      ctx.stroke();
      const midY = (topY + botY) * 0.5;
      ctx.font = '700 16px "Consolas", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const txt = `r = ${distM.toFixed(2)} m`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(10, 18, 44, 0.94)';
      ctx.strokeText(txt, gx + 14, midY);
      ctx.fillStyle = critical ? '#fecaca' : '#fef08a';
      ctx.fillText(txt, gx + 14, midY);
      ctx.restore();
    };

    // 4) 预制作精雅程序兜底渲染器（待 10 张高清贴图到位后自动无缝替换为贴图！）
    const drawFallbackHalo = (cx, cy, r, rot, alpha) => {
      if (alpha <= 0.02 || r <= 4) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.globalAlpha = clamp01(alpha);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const longR = i % 2 === 0 ? r : r * 0.84;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? '#fef9c3' : '#eab308';
        ctx.beginPath();
        ctx.moveTo(0, -longR);
        ctx.lineTo(r * 0.045, -r * 0.58);
        ctx.lineTo(0, -r * 0.48);
        ctx.lineTo(-r * 0.045, -r * 0.58);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };

    const drawFallbackRubyApple = (cx, cy, sz, alpha, cosmic = false) => {
      if (alpha <= 0.02) return;
      const r = sz * 0.42;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = clamp01(alpha);
      const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * (cosmic ? 1.85 : 1.50));
      aura.addColorStop(0, 'rgba(255, 248, 214, 0.85)');
      aura.addColorStop(0.45, cosmic ? 'rgba(245, 158, 11, 0.42)' : 'rgba(239, 68, 68, 0.34)');
      aura.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, r * (cosmic ? 1.85 : 1.50), 0, Math.PI * 2); ctx.fill();

      // 多面体红宝石晶切苹果轮廓
      const g = ctx.createRadialGradient(-r * 0.22, -r * 0.25, r * 0.08, 0, 0, r * 1.1);
      g.addColorStop(0, '#fffbeb');
      g.addColorStop(0.28, '#fbbf24');
      g.addColorStop(0.62, '#dc2626');
      g.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.bezierCurveTo(r * 0.62, -r * 1.05, r * 1.12, -r * 0.25, r * 0.76, r * 0.62);
      ctx.bezierCurveTo(r * 0.42, r * 1.02, r * 0.12, r * 0.88, 0, r * 0.78);
      ctx.bezierCurveTo(-r * 0.12, r * 0.88, -r * 0.42, r * 1.02, -r * 0.76, r * 0.62);
      ctx.bezierCurveTo(-r * 1.12, -r * 0.25, -r * 0.62, -r * 1.05, 0, -r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = Math.max(1.8, r * 0.045);
      ctx.stroke();

      // 内部宝石切面折射几何线
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.55)';
      ctx.lineWidth = Math.max(1.1, r * 0.025);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.68); ctx.lineTo(r * 0.36, -r * 0.05); ctx.lineTo(0, r * 0.72); ctx.lineTo(-r * 0.36, -r * 0.05); ctx.closePath();
      ctx.moveTo(-r * 0.72, -r * 0.10); ctx.lineTo(r * 0.72, -r * 0.10);
      ctx.stroke();
      // 金茎与金叶
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(2, r * 0.06);
      ctx.beginPath(); ctx.moveTo(0, -r * 0.72); ctx.quadraticCurveTo(r * 0.08, -r * 1.06, r * 0.24, -r * 1.16); ctx.stroke();
      ctx.restore();
    };

    const drawFallbackMobius = (cx, cy, rx, ry, rot, alpha) => {
      if (alpha <= 0.02) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.globalAlpha = clamp01(alpha);
      // 外层深蓝星河底带 + 内层象牙白金丝带构成无限莫比乌斯环
      const traceLoop = (scaleY) => {
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
          const t = (i / 64) * Math.PI * 2;
          const denom = 1 + Math.sin(t) * Math.sin(t);
          const x = (rx * Math.cos(t)) / denom;
          const y = (ry * Math.sin(t) * Math.cos(t) * 1.85 * scaleY) / denom;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      };
      traceLoop(1);
      ctx.strokeStyle = 'rgba(29, 53, 114, 0.85)';
      ctx.lineWidth = Math.max(12, ry * 0.28);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 244, 226, 0.90)';
      ctx.lineWidth = Math.max(7, ry * 0.16);
      ctx.stroke();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();
    };

    const drawFallbackGodform = (cx, cy, sz, inverted, alpha) => {
      if (alpha <= 0.02) return;
      ctx.save();
      ctx.translate(cx, cy);
      if (inverted) ctx.scale(1, -1);
      ctx.globalAlpha = clamp01(alpha);
      const r = sz * 0.45;
      const ng = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.15);
      ng.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      ng.addColorStop(0.32, 'rgba(59, 130, 246, 0.56)');
      ng.addColorStop(0.70, 'rgba(23, 37, 84, 0.48)');
      ng.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = ng;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2); ctx.fill();
      // 星海浑天烈阳核心
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.46, r * 0.16, 0.42, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.46, r * 0.16, -0.42, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };

    // ===== 分支 A：满质量 (+30) —— 火影手游级全屏异空间奥义【神明与我 · 创世合一】=====
    // 0.00-0.12 圣域展开 | 0.08-0.46 牛顿与星穹神明沿金线交融化神特写 | 0.42-0.67 创世巨果倾天砸落 | 0.64-1.00 白金超新星淡出回场结算！
    if (isFullMass && !isPv) {
      const sceneIn = easeOutCubic(clamp01(p / 0.10));
      const sceneOut = p > 0.69 ? clamp01((0.86 - p) / 0.17) : 1;
      const sceneAl = sceneIn * sceneOut;
      const tailFade = p > 0.88 ? clamp01((1 - p) / 0.12) : 1;

      let camJx = 0;
      let camJy = 0;
      if (p >= 0.42 && p <= 0.78) {
        const amp = p >= 0.64 ? (1 - clamp01((p - 0.64) / 0.14)) * 20 : easeInQuad((p - 0.42) / 0.22) * 10;
        camJx = Math.sin(p * 300) * amp;
        camJy = Math.cos(p * 350) * amp * 0.75;
      }

      // 第 1 幕：全屏异空间【创世莫比乌斯星穹神殿】
      if (sceneAl > 0.01) {
        ctx.save();
        ctx.globalAlpha = sceneAl;
        const sky = ctx.createRadialGradient(W * 0.5, H * 0.46, 40, W * 0.5, H * 0.5, 920);
        sky.addColorStop(0, '#1e3268');
        sky.addColorStop(0.55, '#0d1738');
        sky.addColorStop(1, '#040814');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        if (bgIm) {
          const zoom = 1.0 + clamp01(p / 0.72) * 0.14;
          const bw = W * zoom;
          const bh = H * zoom;
          ctx.drawImage(bgIm, (W - bw) * 0.5 + camJx * 0.55, (H - bh) * 0.5 + camJy * 0.55, bw, bh);
        } else {
          // 预制作神殿星穹光幕兜底
          drawFallbackMobius(W * 0.5 + camJx * 0.3, H * 0.50, 560, 175, Math.sin(p * 2.4) * 0.04, 0.42);
        }

        // 上下电影级描金奥义黑边
        const barH = 38 * sceneAl;
        ctx.fillStyle = 'rgba(4, 7, 18, 0.94)';
        ctx.fillRect(0, 0, W, barH);
        ctx.fillRect(0, H - barH, W, barH);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, barH); ctx.lineTo(W, barH);
        ctx.moveTo(0, H - barH); ctx.lineTo(W, H - barH);
        ctx.stroke();

        // 贯穿全屏中央的天律金线 + 圣殿纵深光柱
        drawPlumbLine(W * 0.5 + camJx * 0.4, barH, H - barH, sceneAl * (0.68 + Math.sin(p * 14) * 0.16), 3.4);

        // 圣殿金蓝引力流线
        const wellP = clamp01((p - 0.10) / 0.55);
        ctx.lineWidth = 2.0;
        for (let i = 0; i < 32; i++) {
          const lx = 48 + ((i * 43) % (W - 96)) + camJx * 0.4;
          const lu = ((p * (2.2 + wellP * 2.4) + i * 0.091) % 1);
          const ly = barH + lu * (H - barH * 2);
          const la = Math.sin(lu * Math.PI) * (0.24 + wellP * 0.54) * sceneAl;
          ctx.strokeStyle = i % 2 === 0 ? `rgba(254, 240, 138, ${la.toFixed(3)})` : `rgba(147, 197, 253, ${la.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(lx, ly - 84);
          ctx.lineTo(lx, ly + 40);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 第 2 幕（0.06 -> 0.50）：叙事核心 —— 牛顿与倒悬星穹神明沿天律金线交汇融合，化作神明！
      if (p >= 0.06 && p <= 0.52) {
        // 2A. 莫比乌斯双圣带自左右舒展交织成无穷符号 ∞
        const rbU = clamp01((p - 0.06) / 0.40);
        const rbAl = Math.sin(clamp01((p - 0.06) / 0.44) * Math.PI) * sceneAl;
        if (ribbonIm) {
          drawSpriteFit(ctx, ribbonIm, W * 0.5 + camJx * 0.4, H * 0.46, 980 + rbU * 140, {
            rot: (-0.12 + rbU * 0.18) * dir, alpha: rbAl * 0.90,
          });
          drawSpriteFit(ctx, ribbonIm, W * 0.5 + camJx * 0.4, H * 0.54, 920 + rbU * 120, {
            flipX: true, flipY: true, rot: (0.14 - rbU * 0.18) * dir, alpha: rbAl * 0.78,
          });
        } else {
          drawFallbackMobius(W * 0.5 + camJx * 0.4, H * 0.50, 420 + rbU * 110, 150 + rbU * 30, rbU * 0.12 * dir, rbAl * 0.92);
        }

        // 2B. 融合前奏 (0.06 -> 0.30)：上方白金神辉与下方倒悬星穹神明沿天律金线向中心急速靠拢！
        if (p < 0.32) {
          const conv = easeInOutQuad(clamp01((p - 0.06) / 0.22));
          const ca = (p < 0.11 ? (p - 0.06) / 0.05 : (p > 0.26 ? clamp01((0.32 - p) / 0.06) : 1)) * sceneAl;
          const lowerY = 675 - conv * 265;
          const upperY = 145 + conv * 255;
          // 下方倒悬星穹神明托阳上涌
          if (godIm) {
            drawSpriteFit(ctx, godIm, W * 0.5, lowerY, 440 + conv * 90, { flipY: true, alpha: ca * 0.94 });
          } else {
            drawFallbackGodform(W * 0.5, lowerY, 340 + conv * 80, true, ca * 0.92);
          }
          // 上方白金圣环下沉交汇
          if (haloIm) {
            drawSpriteFit(ctx, haloIm, W * 0.5, upperY, 380 + conv * 140, { rot: conv * 1.4 * dir, alpha: ca * 0.92 });
          } else {
            drawFallbackHalo(W * 0.5, upperY, 170 + conv * 75, conv * 1.4 * dir, ca * 0.90);
          }
        }

        // 2C. 融合刹那白金十字神圣闪耀 (0.25 -> 0.35)
        if (p >= 0.25 && p <= 0.36) {
          const ft = clamp01((p - 0.25) / 0.11);
          const fa = Math.sin(ft * Math.PI) * 0.88;
          ctx.save();
          ctx.globalAlpha = fa;
          const cg = ctx.createRadialGradient(W * 0.5, H * 0.48, 12, W * 0.5, H * 0.48, 520);
          cg.addColorStop(0, '#ffffff');
          cg.addColorStop(0.35, 'rgba(254, 240, 138, 0.85)');
          cg.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = cg;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }

        // 2D. 化神降临特写圣相 (0.27 -> 0.52)：牛顿与神明彻底合一！背后巨型日轮星盘全开！
        if (p >= 0.27 && p <= 0.52) {
          const fu = clamp01((p - 0.27) / 0.25);
          const fa = (fu < 0.16 ? fu / 0.16 : (fu > 0.72 ? (1 - fu) / 0.28 : 1)) * sceneAl;
          const zoom = 0.92 + easeOutCubic(fu) * 0.14;
          if (haloIm) {
            drawSpriteFit(ctx, haloIm, W * 0.5 + camJx * 0.3, H * 0.45, 760 * zoom, {
              rot: fu * 0.9 * dir, alpha: fa * 0.96,
            });
          } else {
            drawFallbackHalo(W * 0.5 + camJx * 0.3, H * 0.45, 340 * zoom, fu * 0.9 * dir, fa * 0.94);
          }
          if (fusionIm) {
            drawSpriteFit(ctx, fusionIm, W * 0.5 + camJx * 0.2, H * 0.49, 640 * zoom, {
              flipX: dir < 0, alpha: fa * 0.99,
            });
          } else {
            // 预制作阶段优雅呈现：中心融合圣晶核 + 神明光翼符号
            drawFallbackGodform(W * 0.5, H * 0.49, 460 * zoom, false, fa * 0.88);
            drawFallbackRubyApple(W * 0.5, H * 0.49, 190 * zoom, fa * 0.96, true);
          }
          // 融合神谕标题字幕（优雅克制，居底不遮圣像）
          drawDeityFormula(
            W * 0.5, 706,
            'DEUS ET EGO · 神明与我合一',
            'UNIVERSAL LAW ASCENSION',
            fa * 0.95, { size: 22, align: 'center', color: '#fffbeb', readColor: '#fde047', pill: true },
          );
        }
      }

      // 第 3 幕（0.42 -> 0.69）：化神裁决 —— 遮天「创世红晶巨果」背负双层旋转日轮星盘从天国穹顶轰然压顶！
      if (p >= 0.42 && p <= 0.70) {
        const u = clamp01((p - 0.43) / 0.23);
        const grow = easeInQuad(u);
        const aAl = (p < 0.47 ? clamp01((p - 0.42) / 0.05) : (p > 0.64 ? clamp01((0.70 - p) / 0.06) : 1));
        const sz = 230 + easeOutCubic(u) * 320 + grow * 510;
        const ay = -110 + easeInQuad(u) * 635 + camJy;
        const ax = W * 0.5 + camJx;

        // 底部青金圣域压迫暗影
        ctx.save();
        ctx.fillStyle = `rgba(6, 10, 28, ${(0.34 + grow * 0.58) * aAl})`;
        ctx.beginPath();
        ctx.ellipse(ax, 668, 195 + grow * 560, 44 + grow * 102, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 双层反旋日轮星盘神环
        const hSz = sz * 1.48;
        if (haloIm) {
          drawSpriteFit(ctx, haloIm, ax, ay + 10, hSz, { rot: u * 3.2 * dir, alpha: aAl * 0.94 });
          drawSpriteFit(ctx, haloIm, ax, ay + 10, hSz * 0.84, { rot: -u * 4.6 * dir, alpha: aAl * 0.50, blend: 'screen' });
        } else {
          drawFallbackHalo(ax, ay + 10, hSz * 0.48, u * 3.2 * dir, aAl * 0.90);
        }

        drawDeityGauge(ax + sz * 0.34 + 26, Math.max(80, ay + sz * 0.32), 655, Math.max(0.00, 9.80 * (1 - grow)), aAl * (1 - clamp01((u - 0.82) / 0.18)), u > 0.52);

        if (cosmicIm) {
          drawSpriteFit(ctx, cosmicIm, ax, ay, sz, { flipX: dir < 0, rot: (0.05 - u * 0.08) * dir, alpha: aAl * 0.99 });
        } else {
          drawFallbackRubyApple(ax, ay, sz, aAl * 0.99, true);
        }
      }

      // 第 3.5 幕（0.10 -> 0.70）：两侧 6 组神圣鎏金物理学-宇宙法则公式始终置于最前层，绝不被巨果边缘遮挡！
      if (p >= 0.10 && p <= 0.72) {
        const fu = clamp01((p - 0.12) / 0.54);
        const fFade = (p < 0.18 ? clamp01((p - 0.10) / 0.08) : (p > 0.64 ? clamp01((0.72 - p) / 0.08) : 1));
        const distM = Math.max(0.00, 9.80 * Math.pow(1 - fu, 2.2));
        const fPow = 4 + Math.min(6, Math.floor(fu * 6.5));
        const fMant = (1.62 + ((fu * 41.3) % 8.1)).toFixed(2);
        const velVal = Math.round(42 + easeInQuad(fu) * 299750);
        const ekMant = (2.45 + ((fu * 49.7) % 7.3)).toFixed(2);
        const crit = fu > 0.64;
        const plungePill = p >= 0.43;

        drawDeityFormula(62 + camJx * 0.5, 152 + fu * 36 + camJy * 0.5, 'F = G · (M·m) / r²', `F = ${fMant}×10^${fPow} N${crit ? ' [DIVINE]' : ''}`, fFade * 0.96, { size: 22, critical: crit, pill: plungePill });
        drawDeityFormula(54 + camJx * 0.4, 344 + fu * 30 + camJy * 0.4, 'd²r / dt² = −GM / r²', `Φ = −GM/r → −∞`, fFade * 0.90, { size: 19, color: '#fef3c7', readColor: '#93c5fd', critical: crit, pill: plungePill });
        drawDeityFormula(68 + camJx * 0.3, 536 + fu * 24 + camJy * 0.3, '∇²Φ = 4πGρ', `M = Ω · LEX CAELESTIS`, fFade * 0.88, { size: 18, color: '#e0e7ff', readColor: '#fde047', pill: plungePill });

        drawDeityFormula(W - 62 + camJx * 0.5, 156 + fu * 36 + camJy * 0.5, 'Eₖ = ½ m·v²', `Eₖ = ${ekMant}×10^${5 + Math.floor(fu * 5)} J`, fFade * 0.96, { size: 22, align: 'right', critical: crit, pill: plungePill });
        drawDeityFormula(W - 54 + camJx * 0.4, 348 + fu * 30 + camJy * 0.4, 'v(t) = v₀ + ∫ a(t) dt', `v = ${velVal.toLocaleString()} m/s`, fFade * 0.90, { size: 19, align: 'right', color: '#fef3c7', readColor: '#fde047', critical: crit, pill: plungePill });
        drawDeityFormula(W - 68 + camJx * 0.3, 540 + fu * 24 + camJy * 0.3, '∮ g · dA = −4πGM', `r → ${distM.toFixed(2)} m`, fFade * 0.90, { size: 18, align: 'right', color: '#fde68a', readColor: crit ? '#fca5a5' : '#93c5fd', critical: crit, pill: plungePill });
      }

      // 第 4 幕（0.64 -> 1.00）：创世白金红晶超新星全屏大爆 -> 异空间淡出无缝切回真实战场结算高额伤害！
      if (p >= 0.64) {
        const bt = clamp01((p - 0.64) / 0.36);
        if (bt < 0.38) {
          const fl = bt < 0.12 ? (bt / 0.12) * 0.72 : (1 - (bt - 0.12) / 0.26) * 0.72;
          ctx.fillStyle = `rgba(255, 250, 232, ${clamp01(fl).toFixed(3)})`;
          ctx.fillRect(0, 0, W, H);
        }
        if (superIm) {
          const bw = 1040 + easeOutCubic(bt) * 580;
          const bAl = (bt < 0.10 ? bt / 0.10 : (1 - bt) / 0.90) * tailFade;
          drawSpriteFit(ctx, superIm, W * 0.5 + camJx * 0.3, H * 0.48 + camJy * 0.3, bw, { alpha: bAl * 0.98 });
          drawSpriteFit(ctx, superIm, W * 0.5 + camJx * 0.3, H * 0.48 + camJy * 0.3, bw * 1.06, { alpha: bAl * 0.36, blend: 'screen' });
        } else {
          const bAl = (bt < 0.12 ? bt / 0.12 : (1 - bt) / 0.88) * tailFade;
          drawFallbackHalo(W * 0.5, H * 0.49, 260 + easeOutCubic(bt) * 520, bt * 0.8, bAl * 0.85);
        }
        if (bt > 0.16) {
          const impT = clamp01((bt - 0.16) / 0.84);
          waveFn(ctx, dst.x, dst.y + 10, 62 + easeOutCubic(impT) * 380, (1 - impT) * tailFade * 0.72, '#fde047');
        }
        // 四溅创世白金星芒与红宝石晶屑
        for (let i = 0; i < 24; i++) {
          const s = i * 6.13;
          const ang = (i / 24) * Math.PI * 2 + 0.18;
          const d = 48 + easeOutCubic(bt) * (320 + hash(s) * 260);
          const px = W * 0.5 + Math.cos(ang) * d;
          const py = H * 0.5 + Math.sin(ang) * d * 0.62;
          const pa = (1 - bt) * tailFade;
          if (i % 2 === 0) drawFourPointStar(ctx, px, py, 10 + hash(s + 1) * 8, bt * 5 + s, '#fef08a', pa);
          else drawPetal(ctx, px, py, 9 + hash(s + 1) * 5, ang + bt * 4, '#ef4444', '#fde68a', pa);
        }
        if (bt >= 0.08 && bt <= 0.74) {
          const ofAl = (bt < 0.20 ? (bt - 0.08) / 0.12 : (0.74 - bt) / 0.54);
          drawDeityFormula(
            W * 0.5, 620,
            'n₁ · sin θ₁ = n₂ · sin θ₂',
            'LUX ET LEX · 神明与我合一',
            ofAl * 0.96, { size: 22, align: 'center', color: '#fffbeb', readColor: '#fde047', pill: true },
          );
        }
      }
      return true;
    }

    // ===== 分支 B：常规质量 & 首页预览 —— 【莫比乌斯天律 · 圣果降世】=====
    const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.05);

    // 第 1 幕（0.00 -> 0.52）：天律金线贯顶 + 莫比乌斯双圣带自敌方天顶展开交织
    if (p < 0.68) {
      const rbAl = (p < 0.14 ? p / 0.14 : (p > 0.52 ? clamp01((0.68 - p) / 0.16) : 1)) * fade;
      const topLineY = isPv ? 120 : 62;
      drawPlumbLine(dst.x, topLineY, dst.y + 108, rbAl * 0.88, 2.6);
      if (ribbonIm) {
        drawSpriteFit(ctx, ribbonIm, dst.x, isPv ? 255 : 225, (isPv ? 470 : 590) * (0.86 + p * 0.26), {
          flipX: flip, rot: (-0.08 + p * 0.14) * dir, alpha: rbAl * 0.92,
        });
      } else {
        drawFallbackMobius(dst.x, isPv ? 255 : 225, isPv ? 210 : 275, isPv ? 64 : 82, (-0.06 + p * 0.12) * dir, rbAl * 0.86);
      }
    }

    // 第 1.5 幕（0.00 -> 0.20）：红晶圣果从牛顿掌心沿金线飞抵天顶
    if (p < 0.22) {
      const u = easeOutCubic(clamp01(p / 0.20));
      const sx = src.x + 48 * dir;
      const sy = src.y - 38;
      const ty = isPv ? 250 : 196;
      const ax = sx + (dst.x - sx) * u;
      const ay = sy + (ty - sy) * u - Math.sin(u * Math.PI) * (isPv ? 105 : 150);
      const sz = 78 + u * 96;
      const aAl = fade * (p > 0.20 ? clamp01((0.22 - p) / 0.02) : 1);
      if (appleIm) drawSpriteFit(ctx, appleIm, ax, ay, sz, { rot: u * 0.6 * dir, alpha: aAl });
      else drawFallbackRubyApple(ax, ay, sz, aAl, false);
      drawDeityFormula(
        ax + 58 * dir, ay - 22,
        'y(t) = v₀t − ½gt²',
        `h = ${(1.8 + Math.sin(u * Math.PI * 0.65) * 8.0).toFixed(2)} m`,
        fade * (1 - clamp01((p - 0.16) / 0.06)) * 0.90,
        { size: 16, align: dir > 0 ? 'left' : 'right', color: '#fef3c7', readColor: '#fde047' },
      );
    }

    // 第 2 幕（0.18 -> 0.68）：脚下倒悬星穹神明托举牵引 + 苍穹日轮红晶圣果加速砸落 + 鎏金数学公式流！
    if (p >= 0.18 && p <= 0.70) {
      const u = clamp01((p - 0.18) / 0.44);
      const loom = easeInQuad(u);
      const maxApple = isPv ? 345 : (385 + massRatio * 150);
      const aAl = p > 0.60 ? clamp01((0.70 - p) / 0.10) : 1;

      // 敌方脚下深邃星海法阵 + 倒悬星穹神明镜像虚影呼应！
      const gAl = (u < 0.22 ? u / 0.22 : aAl) * fade;
      ctx.save();
      const sGrad = ctx.createRadialGradient(dst.x, dst.y + 62, 22, dst.x, dst.y + 62, 185 + loom * 220);
      sGrad.addColorStop(0, `rgba(18, 32, 78, ${(0.56 * gAl).toFixed(3)})`);
      sGrad.addColorStop(0.65, `rgba(10, 18, 46, ${(0.34 * gAl).toFixed(3)})`);
      sGrad.addColorStop(1, 'rgba(10, 18, 46, 0)');
      ctx.fillStyle = sGrad;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      if (godIm) {
        drawSpriteFit(ctx, godIm, dst.x, dst.y + 92 - loom * 18, isPv ? 260 : 320, {
          flipY: true, alpha: gAl * 0.80, blend: 'screen',
        });
      } else {
        drawFallbackGodform(dst.x, dst.y + 84, isPv ? 200 : 250, true, gAl * 0.74);
      }

      const topY = isPv ? 246 : 194;
      const dropU = easeInQuad(clamp01((u - 0.26) / 0.74));
      const ay = topY + (dst.y + 12 - topY) * dropU;
      const sz = 172 + easeOutCubic(u) * (maxApple - 172);

      // 日轮星盘神环同步下坠旋转
      if (haloIm) {
        drawSpriteFit(ctx, haloIm, dst.x, ay, sz * 1.44, { rot: u * 2.4 * dir, alpha: fade * aAl * 0.90 });
      } else {
        drawFallbackHalo(dst.x, ay, sz * 0.66, u * 2.4 * dir, fade * aAl * 0.86);
      }

      // 创世红晶苹果砸落
      if (appleIm) {
        drawSpriteFit(ctx, appleIm, dst.x, ay, sz, { rot: (0.08 - u * 0.14) * dir, alpha: fade * aAl * 0.99 });
      } else {
        drawFallbackRubyApple(dst.x, ay, sz, fade * aAl * 0.99, false);
      }

      // 实时鎏金数学公式群（严格避让 #qbox）
      const distM = Math.max(0.05, 9.80 * (1 - dropU));
      const forceN = Math.round(1200 / Math.max(0.04, distM * distM));
      const speedMs = (9.81 * (0.6 + u * 34.0)).toFixed(1);
      const ekKj = (0.5 * (12 + massRatio * 30) * Math.pow(Number(speedMs), 2) / 1000).toFixed(1);
      const crit = u > 0.66;
      const sideSign = dst.x > W * 0.5 ? -1 : 1;
      const fBaseX = dst.x + sideSign * (sz * 0.48 + (isPv ? 18 : 30));
      const fAlign = sideSign < 0 ? 'right' : 'left';
      const fAnchorY = isPv ? Math.max(230, Math.min(440, ay)) : Math.max(388, Math.min(480, ay + 120));

      drawDeityFormula(fBaseX, fAnchorY - 6, 'F = G·Mm / r²', `F = ${forceN.toLocaleString()} N`, fade * aAl * 0.96, { size: isPv ? 17 : 20, align: fAlign, critical: crit, pill: true });
      drawDeityFormula(fBaseX + sideSign * 14, fAnchorY + 56, 'v = g·t', `v = ${speedMs} m/s`, fade * aAl * 0.94, { size: isPv ? 15 : 18, align: fAlign, color: '#fef3c7', readColor: '#fde047', critical: crit, pill: true });
      drawDeityFormula(fBaseX + sideSign * 6, fAnchorY + 114, 'Eₖ = ½mv²', `Eₖ = ${ekKj} kJ`, fade * aAl * 0.90, { size: isPv ? 15 : 17, align: fAlign, color: '#e0e7ff', readColor: '#93c5fd', pill: true });

      const gaugeX = dst.x - sideSign * (sz * 0.34 + (isPv ? 6 : 14));
      const gMin = isPv ? 290 : 230;
      const gMax = isPv ? 1085 : (W - 150);
      drawDeityGauge(Math.max(gMin, Math.min(gMax, gaugeX)), ay + sz * 0.30, dst.y + 82, distM, fade * aAl * (1 - clamp01((dropU - 0.82) / 0.18)), crit);
    }

    // 第 3 幕（0.58 -> 1.00）：圣殿日轮红晶爆裂 + 折射神律铭文！
    if (p >= 0.58) {
      const bt = clamp01((p - 0.58) / 0.42);
      const bAl = (bt < 0.15 ? bt / 0.15 : (1 - bt) / 0.85) * fade;
      if (burstIm) {
        const bw = (isPv ? 380 : 320) + easeOutCubic(bt) * (isPv ? 320 : 440);
        drawSpriteFit(ctx, burstIm, dst.x, dst.y + 6, bw, { rot: bt * 0.72 * dir, alpha: bAl, blend: 'screen' });
      } else {
        drawFallbackHalo(dst.x, dst.y + 6, 130 + easeOutCubic(bt) * 230, bt * 1.1 * dir, bAl * 0.92);
      }
      waveFn(ctx, dst.x, dst.y + 18, 54 + easeOutCubic(bt) * 340, (1 - bt) * fade, '#fde047');
      waveFn(ctx, dst.x, dst.y + 18, 38 + easeOutCubic(bt) * 245, (1 - bt) * fade * 0.88, '#f87171');
      for (let i = 0; i < 16; i++) {
        const s = i * 5.71;
        const ang = (i / 16) * Math.PI * 2 + 0.2;
        const d = 32 + easeOutCubic(bt) * (195 + hash(s) * 90);
        const px = dst.x + Math.cos(ang) * d;
        const py = dst.y + 10 + Math.sin(ang) * d * 0.72;
        if (i % 2 === 0) drawFourPointStar(ctx, px, py, 9 + hash(s + 1) * 5, bt * 5 + s, '#fef08a', (1 - bt) * fade);
        else drawPetal(ctx, px, py, 8 + hash(s + 1) * 4, ang + bt * 3, '#ef4444', '#fde68a', (1 - bt) * fade);
      }
      if (bt >= 0.08 && bt <= 0.74) {
        const rfAl = (bt < 0.22 ? (bt - 0.08) / 0.14 : (0.74 - bt) / 0.52) * fade;
        drawDeityFormula(
          dst.x, isPv ? 226 : 584,
          'n₁·sin θ₁ = n₂·sin θ₂',
          'LUX DIVINA · 天律归位',
          rfAl * 0.94, { size: isPv ? 17 : 19, align: 'center', color: '#fffbeb', readColor: '#fde047', pill: true },
        );
      }
    }
    return true;
  }

  return false;
}

/* ============================================================================
 * 三、普攻 / 被动连击 / 受击爆发 60fps 金皮「高清贴图 + 粒子」画布引擎
 * ========================================================================== */

export class GoldStageFxEngine {
  constructor(canvasEl) {
    this._canvas = canvasEl;
    this._ctx = canvasEl ? canvasEl.getContext('2d') : null;
    this._effects = [];
    this._rafId = 0;
    this._running = false;
  }

  clear() {
    this._effects = [];
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
    this._running = false;
    if (this._canvas) {
      const ctx = this._ctx || (this._ctx = this._canvas.getContext('2d'));
      if (ctx) ctx.clearRect(0, 0, 1440, 810);
    }
  }

  _push(durMs, renderFn) {
    if (!this._canvas) return;
    this._effects.push({
      start: performance.now(),
      dur: Math.max(220, durMs),
      render: renderFn,
    });
    if (!this._running) {
      this._running = true;
      this._rafId = requestAnimationFrame(this._tick);
    }
  }

  _tick = (ts) => {
    if (!this._canvas) { this._running = false; return; }
    const ctx = this._ctx || (this._ctx = this._canvas.getContext('2d'));
    if (!ctx) { this._running = false; return; }
    ctx.clearRect(0, 0, 1440, 810);

    const alive = [];
    for (const fx of this._effects) {
      const p = clamp01((ts - fx.start) / fx.dur);
      fx.render(ctx, p);
      if (p < 1) alive.push(fx);
    }
    this._effects = alive;
    if (alive.length > 0) {
      this._rafId = requestAnimationFrame(this._tick);
    } else {
      this._running = false;
      this._rafId = 0;
    }
  };

  /** 播放金皮专属普攻 / 被动追击（高清贴图 + 精细粒子） */
  playAttack(goldKey, fromSide, toSide, extra = {}) {
    if (!GOLD_SKIN_KEYS.has(goldKey) || !this._canvas) return false;
    preloadGoldSkinSprites(goldKey);
    const src = fighterXY(fromSide);
    const dst = fighterXY(toSide);
    const dir = dst.x >= src.x ? 1 : -1;
    const flip = dir < 0;

    if (goldKey === 'libai_dracula') {
      this._push(460, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        const im = getGoldAtkImg('libai_dracula');
        drawSpriteFit(ctx, im, dst.x + dir * (p - 0.4) * 90, dst.y - 6, 460 + p * 75, {
          flipX: flip, rot: -0.18 * dir, alpha: a, glow: 'rgba(225, 29, 72, 0.85)',
        });
        for (let i = 0; i < 8; i++) {
          const s = i * 5.1;
          drawBat(ctx, dst.x + (hash(s) - 0.5) * 220 * p + dir * 45 * p, dst.y + (hash(s + 1) - 0.5) * 180 * p - p * 35, 13 + hash(s + 2) * 8, p * 26 + s, 0.2 * dir, a);
        }
      });
      return true;
    }

    if (goldKey === 'caocao_santa') {
      this._push(520, (ctx, p) => {
        const im = getGoldAtkImg('caocao_santa');
        const fly = clamp01(p / 0.62);
        const gx = src.x + dir * 100 + (dst.x - (src.x + dir * 100)) * easeOutCubic(fly);
        const gy = src.y - 45 - Math.sin(fly * Math.PI) * 135 + (dst.y - (src.y - 45)) * fly;
        if (fly < 1) {
          drawSpriteFit(ctx, im, gx, gy, 320, {
            flipX: flip, rot: (fly * 0.5 - 0.25) * dir, alpha: 1, glow: 'rgba(125, 211, 252, 0.8)',
          });
        }
        const boom = clamp01((p - 0.50) / 0.50);
        if (boom > 0) {
          const ba = 1 - boom;
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2;
            const d = easeOutCubic(boom) * 140;
            if (i % 2 === 0) drawSnowflake(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 11, boom * 4, ba);
            else drawHolly(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 14, ang, ba);
          }
        }
      });
      return true;
    }

    if (goldKey === 'pingyang_gala') {
      this._push(460, (ctx, p) => {
        const im = getGoldAtkImg('pingyang_gala');
        const retIm = getGoldUltImg('pingyang_gala');
        const fly = clamp01(p / 0.48);
        if (fly < 1) {
          const bx = src.x + dir * 120 + (dst.x - (src.x + dir * 120)) * easeOutCubic(fly);
          const by = src.y - 20 + (dst.y - (src.y - 20)) * fly;
          drawSpriteFit(ctx, im, bx, by, 410, { flipX: flip, alpha: Math.sin(fly * Math.PI), glow: 'rgba(253, 224, 138, 0.88)' });
          drawShellCasing(ctx, src.x + dir * 50 - dir * fly * 58, src.y - 36 - Math.sin(fly * Math.PI) * 44, fly * 10, 1 - fly * 0.6);
        }
        const hit = clamp01((p - 0.36) / 0.64);
        if (hit > 0) {
          const ha = 1 - hit;
          drawSpriteFit(ctx, retIm, dst.x, dst.y - 6, 210 + hit * 50, { rot: hit * 1.4, alpha: ha * 0.85, glow: 'rgba(251, 191, 36, 0.78)' });
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2 + 0.3;
            const d = easeOutCubic(hit) * 120;
            if (i % 2 === 0) drawChampagneBubble(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d - hit * 32, 6 + (i % 3) * 2.5, ha);
            else drawPetal(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d - hit * 32, 8, ang + hit * 3, '#fef3c7', '#f59e0b', ha);
          }
        }
      });
      return true;
    }

    if (goldKey === 'huoqubing_erlang') {
      this._push(460, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        const im = getGoldAtkImg('huoqubing_erlang');
        drawSpriteFit(ctx, im, dst.x + dir * (p - 0.4) * 85, dst.y - 8, 470 + p * 70, {
          flipX: flip, rot: 0.14 * dir, alpha: a, glow: 'rgba(45, 212, 191, 0.85)',
        });
        drawLightningBolt(ctx, dst.x - dir * 135, dst.y - 125, dst.x + dir * 95, dst.y + 85, 17 + Math.floor(p * 14), 3.0, '#ffffff', '#facc15', a, 9);
      });
      return true;
    }

    if (goldKey === 'guanyu_odin') {
      this._push(480, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        const im = getGoldAtkImg('guanyu_odin');
        drawSpriteFit(ctx, im, dst.x + dir * (p - 0.45) * 110, dst.y - 6, 520 + p * 75, {
          flipX: flip, alpha: a, glow: 'rgba(56, 189, 248, 0.88)',
        });
        drawNorseRuneRing(ctx, dst.x, dst.y + 68, 86 + p * 44, 28 + p * 14, p * 2.2, a * 0.78);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          const d = easeOutCubic(p) * 140;
          drawIceShard(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 14, 4.5, ang, '#7dd3fc', a);
        }
      });
      return true;
    }

    if (goldKey === 'qinliangyu_racer') {
      this._push(500, (ctx, p) => {
        const im = getGoldAtkImg('qinliangyu_racer');
        const thrusts = [
          { t0: 0.0, oy: -42, rot: -0.14 * dir },
          { t0: 0.22, oy: 16, rot: 0.16 * dir },
          { t0: 0.42, oy: -10, rot: -0.04 * dir },
        ];
        for (const th of thrusts) {
          const u = clamp01((p - th.t0) / 0.48);
          if (u <= 0 || u >= 1) continue;
          const a = Math.sin(u * Math.PI);
          drawSpriteFit(ctx, im, dst.x + dir * (u - 0.5) * 130, dst.y + th.oy, 470, {
            flipX: flip, rot: th.rot, alpha: a, glow: 'rgba(239, 68, 68, 0.85)',
          });
        }
        drawCheckeredRibbon(ctx, dst.x - dir * 165, dst.y + 44, dst.x + dir * 150, dst.y - 46, -34, 15, p * 16, Math.sin(p * Math.PI) * 0.78);
      });
      return true;
    }

    if (goldKey === 'zhouyu_asura') {
      this._push(480, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        const im = getGoldAtkImg('zhouyu_asura');
        drawSpriteFit(ctx, im, dst.x + dir * (p - 0.4) * 90, dst.y - 4, 480 + p * 70, {
          flipX: !flip, alpha: a, glow: 'rgba(220, 38, 38, 0.85)',
        });
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + 0.4;
          const d = easeOutCubic(p) * 125;
          drawSpiderLily(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d - p * 26, 20, p * 2 + i, a);
        }
      });
      return true;
    }

    if (goldKey === 'xiedaoyun_bluerose') {
      this._push(480, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        const im = getGoldAtkImg('xiedaoyun_bluerose');
        drawSpriteFit(ctx, im, dst.x + dir * (p - 0.4) * 85, dst.y - 10, 480 + p * 75, {
          flipX: flip, rot: -0.18 * dir, alpha: a, glow: 'rgba(59, 130, 246, 0.88)',
        });
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2 + p * 2;
          const d = easeOutCubic(p) * 145;
          drawPetal(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 8.5, ang + p * 4, '#2563eb', '#bfdbfe', a);
        }
      });
      return true;
    }

    if (goldKey === 'modu_cowboy') {
      this._push(450, (ctx, p) => {
        const im = getGoldAtkImg('modu_cowboy');
        const fly = clamp01(p / 0.48);
        if (fly < 1) {
          const bx = src.x + dir * 125 + (dst.x - (src.x + dir * 125)) * easeOutCubic(fly);
          const by = src.y - 14 + (dst.y - (src.y - 14)) * fly;
          drawSpriteFit(ctx, im, bx, by, 420, { flipX: flip, alpha: Math.sin(fly * Math.PI), glow: 'rgba(249, 115, 22, 0.88)' });
          drawShellCasing(ctx, src.x + dir * 48 - dir * fly * 62, src.y - 26 - Math.sin(fly * Math.PI) * 44, fly * 12, 1 - fly * 0.5);
        }
        const hit = clamp01((p - 0.36) / 0.64);
        if (hit > 0) {
          const ha = 1 - hit;
          drawFourPointStar(ctx, dst.x, dst.y, 44 * easeOutCubic(hit) + 12, hit * 2.4, '#fde047', ha);
          drawCloudWisp(ctx, dst.x, dst.y - hit * 32, 42, 'rgba(214, 211, 209, 0.52)', ha);
        }
      });
      return true;
    }

    if (goldKey === 'wangzhaojun_witch') {
      const idx = extra.volleyIdx || 0;
      const isVolley = extra.volleyIdx != null;
      const arcOff = [-155, -55, -210, 65][idx % 4];
      this._push(460, (ctx, p) => {
        const owlIm = getGoldAtkImg('wangzhaojun_witch_owl');
        const waveIm = getGoldAtkImg('wangzhaojun_witch');
        const a = Math.sin(p * Math.PI);
        if (!isVolley && waveIm) {
          const wx = src.x + dir * 140 + (dst.x - (src.x + dir * 140)) * easeOutCubic(p);
          drawSpriteFit(ctx, waveIm, wx, dst.y + 8, 520, { flipX: flip, alpha: a * 0.92, glow: 'rgba(192, 132, 252, 0.82)' });
        }
        const ox = src.x + (dst.x + dir * 95 - src.x) * easeInOutQuad(p);
        const oy = src.y + arcOff * Math.sin(p * Math.PI) + (dst.y - src.y) * p;
        drawSpriteFit(ctx, owlIm, ox, oy, isVolley ? 310 : 285, {
          flipX: flip, rot: (arcOff < 0 ? 0.12 : -0.10) * dir * (p - 0.35), alpha: a, glow: 'rgba(216, 180, 254, 0.88)',
        });
        for (let i = 0; i < 6; i++) {
          drawIridescentBubble(ctx, ox - dir * (i * 22 + 12), oy + Math.sin(p * 14 + i) * 18, 5 + (i % 3) * 2.5, p * 8 + i, a * 0.85);
        }
      });
      return true;
    }

    if (goldKey === 'huamulan_maid') {
      if (extra.sub === 'hare') {
        const cnt = Math.max(1, Math.min(2, extra.count || 1));
        const hareIm = getGoldAtkImg('huamulan_maid_hare');
        this._push(480, (ctx, p) => {
          for (let b = 0; b < cnt; b++) {
            const t = clamp01((p - b * 0.14) / 0.86);
            if (t <= 0) continue;
            const sy = b === 0 ? dst.y + 92 : dst.y - 115;
            const ey = b === 0 ? dst.y - 24 : dst.y + 36;
            const bx = dst.x - dir * 320 + dir * 490 * easeInOutQuad(t);
            const by = sy + (ey - sy) * t;
            const a = Math.sin(t * Math.PI);
            drawSpriteFit(ctx, hareIm, bx, by, 300, {
              flipX: flip, rot: (b === 0 ? -0.14 : 0.14) * dir, alpha: a, glow: 'rgba(253, 224, 71, 0.85)',
            });
          }
        });
        return true;
      }
      const teaIm = getGoldAtkImg('huamulan_maid');
      this._push(460, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        drawSpriteFit(ctx, teaIm, dst.x + dir * (p - 0.45) * 110, dst.y - 6, 490 + p * 75, {
          flipX: flip, alpha: a, glow: 'rgba(245, 158, 11, 0.85)',
        });
        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * Math.PI * 2;
          const d = easeOutCubic(p) * 135;
          if (i % 3 === 0) drawStrawberry(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 11, p * 6 + i, a);
          else if (i % 3 === 1) drawIceCube(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 14, p * 5 + i, a);
          else drawMintLeaf(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 11, p * 7 + i, a);
        }
      });
      return true;
    }

    if (goldKey === 'xishi_modern') {
      const isDrown = extra.sub === 'drown';
      const surged = !!extra.surged;
      this._push(480, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        if (isDrown) {
          const ultIm = getGoldUltImg('xishi_modern');
          drawSpriteFit(ctx, ultIm, dst.x - dir * 32, dst.y + 42, surged ? 370 : 300, {
            flipX: !flip, alpha: a * 0.92, glow: surged ? 'rgba(244, 63, 94, 0.92)' : 'rgba(234, 179, 8, 0.78)',
          });
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2 + p * 3;
            const d = 45 + p * 82;
            drawGardenia(ctx, dst.x + Math.cos(ang) * d, dst.y + 42 + Math.sin(ang) * d * 0.45, 11, ang, a);
          }
          return;
        }
        const im = getGoldAtkImg('xishi_modern');
        const rx = src.x + dir * 130 + (dst.x - (src.x + dir * 130)) * easeOutCubic(p);
        drawSpriteFit(ctx, im, rx, dst.y, 500, { flipX: flip, alpha: a, glow: 'rgba(251, 191, 36, 0.85)' });
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + p * 2;
          const d = easeOutCubic(p) * 115;
          if (i % 2 === 0) drawGardenia(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 12, ang, a);
          else drawBrassGear(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 14, 8, p * 4, '#fde047', a);
        }
      });
      return true;
    }

    if (goldKey === 'diaochan_fallen') {
      this._push(460, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        const im = getGoldAtkImg('diaochan_fallen');
        const rx = src.x + dir * 130 + (dst.x - (src.x + dir * 130)) * easeOutCubic(p);
        if (im) {
          drawSpriteFit(ctx, im, rx, dst.y - 6, 480, { flipX: flip, alpha: a, glow: 'rgba(225, 29, 72, 0.85)' });
        }
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2 + p * 2.5;
          const d = easeOutCubic(p) * 130;
          if (i % 3 === 0) drawFourPointStar(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 9, p * 5, '#fef08a', a);
          else drawObsidianFeather(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 24, ang + p * 2, i % 2 === 0, a);
        }
      });
      return true;
    }

    if (goldKey === 'yangyuhuan_elf') {
      this._push(470, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        const im = getGoldAtkImg('yangyuhuan_elf');
        const rx = src.x + dir * 130 + (dst.x - (src.x + dir * 130)) * easeOutCubic(p);
        if (im) {
          drawSpriteFit(ctx, im, rx, dst.y - 8, 500, { flipX: flip, alpha: a, glow: 'rgba(253, 224, 138, 0.86)' });
        }
        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * Math.PI * 2 + p * 2;
          const d = easeOutCubic(p) * 125;
          if (i % 2 === 0) drawGoldButterfly(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d - p * 20, 14, p * 24 + i, 0.2 * dir, a);
          else drawFourPointStar(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 9, p * 4, '#fef9c3', a);
        }
      });
      return true;
    }

    if (goldKey === 'zhugeliang_dragon') {
      this._push(480, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        const im = getGoldAtkImg('zhugeliang_dragon');
        const rx = src.x + dir * 130 + (dst.x - (src.x + dir * 130)) * easeOutCubic(p);
        if (im) {
          drawSpriteFit(ctx, im, rx, dst.y - 6, 510, { flipX: flip, alpha: a, glow: 'rgba(245, 158, 11, 0.86)' });
        }
        drawLightningBolt(ctx, src.x + dir * 95, src.y - 24, dst.x, dst.y - 6, 23 + Math.floor(p * 12), 2.6, '#fffbeb', '#f59e0b', a * 0.85, 8);
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2 + p * 3;
          const d = easeOutCubic(p) * 130;
          drawGinkgoLeaf(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 13, ang + p * 4, a);
        }
      });
      return true;
    }

    if (goldKey === 'liuxiu_agent') {
      this._push(460, (ctx, p) => {
        const im = getGoldAtkImg('liuxiu_agent');
        const fly = clamp01(p / 0.54);
        if (fly < 1) {
          const bx = src.x + dir * 145 + (dst.x - (src.x + dir * 145)) * easeOutCubic(fly);
          const by = src.y - 12 + (dst.y - (src.y - 12)) * fly;
          if (im) {
            drawSpriteFit(ctx, im, bx, by, 520, { flipX: flip, alpha: Math.sin(fly * Math.PI), glow: 'rgba(249, 115, 22, 0.90)' });
          } else {
            drawFourPointStar(ctx, bx, by, 22, fly * 5, '#fde047', Math.sin(fly * Math.PI));
          }
          drawShellCasing(ctx, src.x + dir * 48 - dir * fly * 66, src.y - 34 - Math.sin(fly * Math.PI) * 46, fly * 12, 1 - fly * 0.5);
          drawShellCasing(ctx, src.x + dir * 60 - dir * fly * 54, src.y + 8 - Math.sin(fly * Math.PI) * 34, -fly * 10 + 1, 1 - fly * 0.5);
        }
        const hit = clamp01((p - 0.36) / 0.64);
        if (hit > 0) {
          const ha = 1 - hit;
          for (let i = 0; i < 9; i++) {
            const ang = (i / 9) * Math.PI * 2 + 0.2;
            const d = easeOutCubic(hit) * 125;
            if (i % 3 === 0) drawFourPointStar(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 10, hit * 5, '#fb923c', ha);
            else drawGlassShard(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 14, ang + hit * 3, ha);
          }
        }
      });
      return true;
    }

    if (goldKey === 'mengtian_pharaoh') {
      this._push(520, (ctx, p) => {
        const a = Math.sin(p * Math.PI);
        const im = getGoldAtkImg('mengtian_pharaoh');
        const ax = dst.x + dir * (p - 0.42) * 105;
        if (im) {
          drawSpriteFit(ctx, im, ax, dst.y - 8, 520 + p * 75, {
            flipX: flip, rot: 0.12 * dir, alpha: a, glow: 'rgba(245, 158, 11, 0.88)',
          });
        } else {
          drawPharaohAxeArc(ctx, ax, dst.y - 6, dir, 1.15 + p * 0.25, a);
        }
        drawSolarDiskRing(ctx, dst.x, dst.y + 72, 74 + easeOutCubic(p) * 58, 22 + easeOutCubic(p) * 16, p * 2.4 * dir, a * 0.82);
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2 + 0.2;
          const d = easeOutCubic(p) * 145;
          if (i % 3 === 0) drawGoldenScarab(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d - p * 22, 13, ang, a);
          else drawSandShard(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 11, ang + p * 4, a);
        }
      });
      return true;
    }

    if (goldKey === 'zhaoyun_knight') {
      // 呼应赵云 3 段连击节奏：三道错角蓝晶圣枪贯穿 + 棱镜碎晶与圣殿金羽飞散
      this._push(620, (ctx, p) => {
        const im = getGoldAtkImg('zhaoyun_knight');
        const thrusts = [
          { t0: 0.00, oy: 26,  ang: -0.26, sc: 0.92 },
          { t0: 0.24, oy: -42, ang: 0.24,  sc: 0.98 },
          { t0: 0.48, oy: -6,  ang: -0.05, sc: 1.08 },
        ];
        for (const th of thrusts) {
          const u = clamp01((p - th.t0) / 0.46);
          if (u <= 0 || u >= 1) continue;
          const a = Math.sin(u * Math.PI);
          const ang = th.ang * dir + (dir < 0 ? Math.PI : 0);
          const uprightFlipY = Math.cos(ang) < -0.01;
          const cx = dst.x + dir * (u - 0.48) * 170;
          const cy = dst.y + th.oy + Math.sin(ang) * (u - 0.48) * 110;
          if (im) {
            drawSpriteFit(ctx, im, cx, cy, 460 * th.sc, {
              rot: ang, flipX: false, flipY: uprightFlipY, alpha: a, glow: 'rgba(96, 165, 250, 0.92)',
            });
          } else {
            drawDragonLanceBeam(ctx, cx, cy, ang, 420 * th.sc, 28 * th.sc, a);
          }
        }
        const pa = Math.sin(p * Math.PI);
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + p * 2.2;
          const d = easeOutCubic(p) * 155;
          if (i % 3 === 0) drawGoldenFeather(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d - p * 26, 20, ang + p * 3, pa);
          else drawPrismCrystal(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 11, ang + p * 4, pa);
        }
      });
      return true;
    }

    if (goldKey === 'yinlihua_seraph') {
      // 'beam' 交由 battle-ui.js 精确按每发 78ms 调度伤害飘字，再逐发回呼 'beamShot'
      if (extra.sub === 'beam') return false;

      const droneIm = getGoldAtkImg('yinlihua_seraph_drone');
      const beamIm = getGoldAtkImg('yinlihua_seraph_beam');
      const gateIm = getGoldUltImg('yinlihua_seraph_gate');
      const wingsIm = getGoldUltImg('yinlihua_seraph_wings');
      const haloIm = getGoldUltImg('yinlihua_seraph_halo');
      const pillarIm = getGoldUltImg('yinlihua_seraph_pillar');

      if (extra.sub === 'summon') {
        const slots = [
          { ox: -130, oy: -113 },
          { ox: 130,  oy: -105 },
          { ox: -144, oy: 73 },
          { ox: 144,  oy: 81 },
        ];
        const slot = slots[Math.max(0, Math.min(3, extra.slotIdx || 0))];
        const tx = dst.x + slot.ox;
        const ty = dst.y + slot.oy;
        const midX = src.x + 335 * dir;
        const midY = src.y - 122;

        this._push(700, (ctx, p) => {
          // 1) 光翼推进器点火中场高速斜掠双尾流 + 起翼星环 + 背后巨翼脉冲（0.00 -> 0.56）
          if (p < 0.58) {
            const wt = p / 0.58;
            const wa = Math.sin(wt * Math.PI) * 0.92;
            const px = src.x + (midX - src.x) * easeOutCubic(Math.min(1, wt * 1.45));
            const py = src.y + (midY - src.y) * easeOutCubic(Math.min(1, wt * 1.45));
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';
            for (const oy of [-32, 16]) {
              ctx.globalAlpha = wa * 0.52;
              ctx.strokeStyle = '#67e8f9';
              ctx.lineWidth = 12;
              ctx.beginPath();
              ctx.moveTo(src.x - 16 * dir, src.y + oy);
              ctx.quadraticCurveTo((src.x + px) * 0.5, src.y + oy - 36, px - 18 * dir, py + oy);
              ctx.stroke();
              ctx.globalAlpha = wa * 0.92;
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 3.6;
              ctx.stroke();
            }
            ctx.restore();

            if (wingsIm) {
              drawSpriteFit(ctx, wingsIm, px - 10 * dir, py - 18, 430 + wt * 80, {
                flipX: flip, alpha: wa * 0.88,
              });
            } else {
              drawSeraphMechaWingsFallback(ctx, px - 12 * dir, py - 18, 390 + wt * 65, p * 20, wa * 0.84);
            }
            if (haloIm) {
              ctx.save();
              ctx.translate(src.x, src.y + 82);
              ctx.scale(1, 0.28);
              drawSpriteFit(ctx, haloIm, 0, 0, 240 + wt * 110, { rot: wt * 2.2 * dir, alpha: wa * 0.82 });
              ctx.restore();
            } else {
              drawSeraphHaloRing(ctx, src.x, src.y + 82, 95 + wt * 65, 28 + wt * 18, wt * 2.4 * dir, wa * 0.78);
            }
          }

          // 2) 中场制空指尖展开全息控制台，向敌侧槽位打通神经量子丝并撕开「六边形量子跃迁传送门」！
          if (p >= 0.16 && p <= 0.76) {
            const ct = clamp01((p - 0.16) / 0.60);
            const ca = Math.sin(ct * Math.PI);
            const handX = midX + 74 * dir;
            const handY = midY - 8;
            drawSeraphTacticalConsole(ctx, handX + 18 * dir, handY, dir, 64 * easeOutCubic(Math.min(1, ct * 3)), p, ca * 0.84);
            drawSeraphFilament(ctx, handX, handY, (handX + tx) * 0.5, Math.min(handY, ty) - 72, tx, ty, ca * 0.94, p * 4.5);
          }

          // 3) 敌侧目标槽位开启六边形量子跃迁门，机蝶直接破门跃迁就位 + 空间脉冲波！
          if (p >= 0.26) {
            const lt = clamp01((p - 0.26) / 0.74);
            const la = lt < 0.22 ? lt / 0.22 : (1 - lt) / 0.78;
            const sz = 112 * (0.45 + 0.68 * easeOutBack(Math.min(1, lt * 2.8)));
            if (gateIm) {
              drawSpriteFit(ctx, gateIm, tx, ty, sz, { rot: lt * 2.0 * dir, alpha: la * 0.96 });
            } else {
              drawHexEmitterGate(ctx, tx, ty, sz * 0.44, lt * 2.4 * dir, la);
            }
            // 跃迁破门瞬间显形机蝶（抵达 p>=0.52 后无缝交接给常驻浮游炮）
            if (p >= 0.30 && p < 0.58) {
              const dt = clamp01((p - 0.30) / 0.14);
              const da = p > 0.48 ? clamp01((0.58 - p) / 0.10) : dt;
              const dw = 84 * easeOutBack(dt);
              const faceLeft = tx > dst.x;
              if (droneIm) {
                drawSpriteFit(ctx, droneIm, tx, ty, dw, { flipX: faceLeft, alpha: da });
              } else {
                drawSeraphDroneFallback(ctx, tx, ty, dw * 0.56, faceLeft, p * 26, da);
              }
            }
            for (let i = 0; i < 6; i++) {
              const ang = (i / 6) * Math.PI * 2 + lt * 1.8;
              const r = 18 + easeOutCubic(lt) * 56;
              drawFourPointStar(ctx, tx + Math.cos(ang) * r, ty + Math.sin(ang) * r, 8, lt * 4 + i, i % 2 ? '#67e8f9' : '#fef08a', la * 0.90);
            }
          }
        });
        return true;
      }

      if (extra.sub === 'beamShot') {
        const bx = extra.bx != null ? extra.bx : (dst.x - 130 * dir);
        const by = extra.by != null ? extra.by : (dst.y - 105);
        const isLastBig = !!extra.isLastBig;
        const withPillar = !!extra.withPillar;
        const handX = src.x + 140 * dir;
        const handY = src.y - 68;
        this._push(withPillar ? 540 : (isLastBig ? 390 : 340), (ctx, p) => {
          // 阴丽华指挥浮空全息控制台 + 指令神经丝脉冲直连该只开火机蝶
          if (p < 0.58) {
            const wa = Math.sin((p / 0.58) * Math.PI);
            drawSeraphTacticalConsole(ctx, handX + 12 * dir, handY, dir, 58, p, wa * 0.72);
            drawSeraphFilament(ctx, handX, handY, (handX + bx) * 0.5, Math.min(handY, by) - 52, bx, by, wa * 0.85, p * 5.0);
          }
          const beamU = withPillar ? clamp01(p / 0.68) : p;
          if (beamU > 0 && beamU < 1) {
            drawSeraphBeamShot(ctx, beamIm, gateIm, bx, by, dst.x, dst.y, beamU, 1);
          }
          // 平时满 4 蝶齐射终结发：额外从天顶星环降下一道凌厉「天基轨道裁决光柱（迷你卫星坠击）」！（大招期由 renderGoldUlt 主炮统一终结，零重叠）
          if (withPillar && p >= 0.16) {
            const pt = clamp01((p - 0.16) / 0.84);
            if (haloIm) {
              ctx.save();
              ctx.translate(dst.x, dst.y - 208);
              ctx.scale(1, 0.28);
              drawSpriteFit(ctx, haloIm, 0, 0, 340, { rot: -pt * 2.6 * dir, alpha: Math.sin(pt * Math.PI) * 0.92 });
              ctx.restore();
            } else {
              drawSeraphHaloRing(ctx, dst.x, dst.y - 208, 165, 44, -pt * 2.6 * dir, Math.sin(pt * Math.PI) * 0.92);
            }
            drawSeraphOrbitalPillar(ctx, pillarIm, dst.x, 14, dst.y + 98, pt, 1, 0.82);
            const ba = 1 - pt;
            for (let i = 0; i < 14; i++) {
              const ang = (i / 14) * Math.PI * 2 + 0.2;
              const d = 26 + easeOutCubic(pt) * 185;
              if (i % 2 === 0) drawPrismCrystal(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d * 0.72, 11, ang + pt * 3.8, ba);
              else drawFourPointStar(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d * 0.72, 9, pt * 5 + i, '#fef08a', ba);
            }
          } else if (isLastBig && p >= 0.22) {
            const bt = clamp01((p - 0.22) / 0.78);
            const ba = 1 - bt;
            for (let i = 0; i < 10; i++) {
              const ang = (i / 10) * Math.PI * 2 + 0.2;
              const d = 22 + easeOutCubic(bt) * 145;
              if (i % 2 === 0) drawPrismCrystal(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 10, ang + bt * 3, ba);
              else drawFourPointStar(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 8, bt * 5 + i, '#fef08a', ba);
            }
          }
        });
        return true;
      }

      // 静默状态下被迫普攻：指尖展开六边形全息炮口直贯一道高精度量子棱镜离子炮束
      this._push(440, (ctx, p) => {
        drawSeraphBeamShot(ctx, beamIm, gateIm, src.x + 110 * dir, src.y - 24, dst.x, dst.y, p, 1);
      });
      return true;
    }

    if (goldKey === 'newton_deity') {
      // 牛顿·神明与我普攻【金线垂律·圣晶落界】：敌方天顶展开象牙金莫比乌斯丝带 -> 垂落天律金线 -> 创世红晶圣果急坠贯顶 -> 圣殿日轮晶爆！
      const appleIm = getDeityWebp('newton_deity_apple');
      const ribbonIm = getDeityWebp('newton_deity_ribbon');
      const burstIm = getDeityWebp('newton_deity_burst');
      this._push(560, (ctx, p) => {
        const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.08);
        // 1) 上空莫比乌斯圣带展开 + 天律金线垂落
        if (p < 0.72) {
          const rAl = (p > 0.54 ? clamp01((0.72 - p) / 0.18) : 1) * fade;
          if (ribbonIm) {
            drawSpriteFit(ctx, ribbonIm, dst.x, dst.y - 162, 340 + p * 60, { flipX: flip, alpha: rAl * 0.90 });
          } else {
            ctx.save();
            ctx.globalAlpha = rAl * 0.82;
            ctx.strokeStyle = 'rgba(251, 244, 226, 0.92)';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.ellipse(dst.x, dst.y - 162, 118, 28, -0.08 * dir, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }
          ctx.save();
          ctx.globalAlpha = rAl * 0.92;
          const lg = ctx.createLinearGradient(dst.x, dst.y - 260, dst.x, dst.y + 42);
          lg.addColorStop(0, 'rgba(254, 240, 138, 0)');
          lg.addColorStop(0.3, '#fde047');
          lg.addColorStop(0.7, '#ffffff');
          lg.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.strokeStyle = lg;
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(dst.x, dst.y - 260); ctx.lineTo(dst.x, dst.y + 42); ctx.stroke();
          ctx.restore();
        }
        // 2) 创世红晶苹果沿天律金线自由落体急坠砸顶
        if (p < 0.62) {
          const dropU = easeInQuad(clamp01(p / 0.44));
          const ay = dst.y - 235 + dropU * 245;
          const aAl = (p > 0.46 ? clamp01((0.62 - p) / 0.16) : 1) * fade;
          if (appleIm) {
            drawSpriteFit(ctx, appleIm, dst.x, ay, 152 + dropU * 26, { rot: (-0.12 + dropU * 0.24) * dir, alpha: aAl });
          } else {
            ctx.save();
            ctx.translate(dst.x, ay);
            ctx.globalAlpha = aAl;
            const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, 42);
            g.addColorStop(0, '#fffbeb');
            g.addColorStop(0.35, '#fbbf24');
            g.addColorStop(0.72, '#dc2626');
            g.addColorStop(1, '#7f1d1d');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, 34 + dropU * 8, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.4; ctx.stroke();
            ctx.restore();
          }
          // 伴随下坠闪过的精致黄金公式微标
          ctx.save();
          ctx.globalAlpha = aAl * 0.88;
          ctx.font = 'italic 700 15px "Georgia", serif';
          ctx.textAlign = dir > 0 ? 'right' : 'left';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(11, 20, 48, 0.92)';
          const fTxt = 'F = G·Mm / r²';
          const fx = dst.x - dir * 74;
          ctx.strokeText(fTxt, fx, ay - 6);
          ctx.fillStyle = '#fef08a';
          ctx.fillText(fTxt, fx, ay - 6);
          ctx.restore();
        }
        // 3) 触敌瞬间圣殿日轮红晶爆裂
        if (p >= 0.40) {
          const bt = clamp01((p - 0.40) / 0.60);
          const ba = (1 - bt) * fade;
          if (burstIm) {
            drawSpriteFit(ctx, burstIm, dst.x, dst.y, 190 + easeOutCubic(bt) * 210, { rot: bt * 0.8 * dir, alpha: ba, blend: 'screen' });
          } else {
            ctx.save();
            ctx.globalAlpha = ba * 0.88;
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 3.2;
            ctx.beginPath(); ctx.arc(dst.x, dst.y, 30 + easeOutCubic(bt) * 115, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2 + 0.3;
            const d = easeOutCubic(bt) * 145;
            if (i % 2 === 0) drawFourPointStar(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 10, bt * 5 + i, '#fef08a', ba);
            else drawPetal(ctx, dst.x + Math.cos(ang) * d, dst.y + Math.sin(ang) * d, 8, ang + bt * 3, '#ef4444', '#fde68a', ba);
          }
        }
      });
      return true;
    }

    return false;
  }

  /** 金皮专属受击/暴击散射微粒 */
  playBurst(goldKey, targetSide, isCrit = false) {
    if (!GOLD_SKIN_KEYS.has(goldKey) || !this._canvas) return;
    const dst = fighterXY(targetSide);
    const count = isCrit ? 18 : 10;
    this._push(isCrit ? 520 : 380, (ctx, p) => {
      const a = 1 - p;
      const spread = easeOutCubic(p) * (isCrit ? 195 : 125);
      for (let i = 0; i < count; i++) {
        const s = i * 11.37 + (isCrit ? 5 : 1);
        const ang = (i / count) * Math.PI * 2 + hash(s) * 0.5;
        const d = spread * (0.55 + hash(s + 1) * 0.55);
        const px = dst.x + Math.cos(ang) * d;
        const py = dst.y + Math.sin(ang) * d - p * 24;
        switch (goldKey) {
          case 'libai_dracula':
            if (i % 2 === 0) drawBat(ctx, px, py, 10 + (isCrit ? 5 : 0), p * 24 + i, 0, a);
            else drawPetal(ctx, px, py, 7, ang + p * 4, '#e11d48', '#fda4af', a);
            break;
          case 'caocao_santa':
            if (i % 2 === 0) drawSnowflake(ctx, px, py, 9 + (isCrit ? 4 : 0), p * 5 + i, a);
            else drawHolly(ctx, px, py, 12, ang, a);
            break;
          case 'pingyang_gala':
            if (i % 2 === 0) drawChampagneBubble(ctx, px, py, 6 + (i % 3) * 2.5, a);
            else drawFourPointStar(ctx, px, py, 9, p * 5, '#fef08a', a);
            break;
          case 'huoqubing_erlang':
            drawFourPointStar(ctx, px, py, 11 + (isCrit ? 4 : 0), p * 6, i % 2 ? '#fde047' : '#5eead4', a);
            break;
          case 'guanyu_odin':
            drawIceShard(ctx, px, py, 13 + (isCrit ? 5 : 0), 4.5, ang, i % 3 ? '#7dd3fc' : '#fef08a', a);
            break;
          case 'qinliangyu_racer':
            drawFourPointStar(ctx, px, py, 10, ang, i % 2 ? '#ef4444' : '#fb923c', a);
            break;
          case 'zhouyu_asura':
            drawPetal(ctx, px, py, 9, ang + p * 5, '#dc2626', '#fbbf24', a);
            break;
          case 'xiedaoyun_bluerose':
            drawPetal(ctx, px, py, 9, ang + p * 5, '#2563eb', '#bfdbfe', a);
            break;
          case 'modu_cowboy':
            if (i % 3 === 0) drawShellCasing(ctx, px, py, p * 12 + i, a);
            else drawFourPointStar(ctx, px, py, 9, p * 4, '#fbbf24', a);
            break;
          case 'wangzhaojun_witch':
            if (i % 2 === 0) drawIridescentBubble(ctx, px, py, 7 + (i % 3) * 2, p * 8 + i, a);
            else drawFourPointStar(ctx, px, py, 10, p * 5, '#e879f9', a);
            break;
          case 'huamulan_maid':
            if (i % 3 === 0) drawStrawberry(ctx, px, py, 9, p * 6, a);
            else if (i % 3 === 1) drawIceCube(ctx, px, py, 12, p * 5, a);
            else drawFourPointStar(ctx, px, py, 9, p * 5, '#fde047', a);
            break;
          case 'xishi_modern':
            if (i % 2 === 0) drawGardenia(ctx, px, py, 10, ang + p * 2, a);
            else drawBrassGear(ctx, px, py, 11, 8, p * 5, '#fde047', a);
            break;
          case 'diaochan_fallen':
            if (i % 3 === 0) drawFourPointStar(ctx, px, py, 9 + (isCrit ? 4 : 0), p * 5, '#fef08a', a);
            else drawObsidianFeather(ctx, px, py, 20 + (isCrit ? 6 : 0), ang + p * 3, i % 2 === 0, a);
            break;
          case 'yangyuhuan_elf':
            if (i % 2 === 0) drawGoldButterfly(ctx, px, py, 12 + (isCrit ? 4 : 0), p * 22 + i, 0, a);
            else drawFourPointStar(ctx, px, py, 9, p * 4, '#fef9c3', a);
            break;
          case 'zhugeliang_dragon':
            if (i % 3 === 0) drawFourPointStar(ctx, px, py, 10 + (isCrit ? 4 : 0), p * 5, '#fde047', a);
            else drawGinkgoLeaf(ctx, px, py, 12 + (isCrit ? 4 : 0), ang + p * 4, a);
            break;
          case 'liuxiu_agent':
            if (i % 3 === 0) drawShellCasing(ctx, px, py, p * 12 + i, a);
            else if (i % 3 === 1) drawGlassShard(ctx, px, py, 13 + (isCrit ? 5 : 0), ang + p * 3, a);
            else drawFourPointStar(ctx, px, py, 9, p * 4, '#fb923c', a);
            break;
          case 'mengtian_pharaoh':
            if (i % 3 === 0) drawGoldenScarab(ctx, px, py, 12 + (isCrit ? 4 : 0), ang, a);
            else if (i % 3 === 1) drawSandShard(ctx, px, py, 11 + (isCrit ? 4 : 0), ang + p * 4, a);
            else drawFourPointStar(ctx, px, py, 10, p * 5, i % 2 ? '#fef08a' : '#2dd4bf', a);
            break;
          case 'zhaoyun_knight':
            if (i % 3 === 0) drawGoldenFeather(ctx, px, py, 20 + (isCrit ? 6 : 0), ang + p * 3, a);
            else if (i % 3 === 1) drawPrismCrystal(ctx, px, py, 11 + (isCrit ? 5 : 0), ang + p * 4, a);
            else drawFourPointStar(ctx, px, py, 10, p * 5, i % 2 ? '#93c5fd' : '#fde047', a);
            break;
          case 'yinlihua_seraph':
            if (i % 2 === 0) drawPrismCrystal(ctx, px, py, 9 + (isCrit ? 4 : 0), ang + p * 4, a);
            else drawFourPointStar(ctx, px, py, 8 + (isCrit ? 3 : 0), p * 5, i % 3 ? '#67e8f9' : '#fef08a', a);
            break;
          case 'newton_deity':
            if (i % 2 === 0) drawFourPointStar(ctx, px, py, 10 + (isCrit ? 4 : 0), p * 5 + i, i % 4 ? '#fef08a' : '#fffbeb', a);
            else drawPetal(ctx, px, py, 8 + (isCrit ? 3 : 0), ang + p * 4, '#ef4444', '#fde68a', a);
            break;
        }
      }
    });
  }
}

/* ============================================================================
 * 四、西施「三时茶话」地面时钟贴图 + 实时星尘栀子波纹叠加层
 * ========================================================================== */

export class XishiGoldFieldRenderer {
  constructor(canvasEl) {
    this._canvas = canvasEl;
    this._ctx = canvasEl ? canvasEl.getContext('2d') : null;
    this._surgeGrad = null;
    this._active = false;
    this._surged = false;
    this._rafId = 0;
    this._t = 0;
    this._last = 0;
  }

  setState(active, surged) {
    this._active = !!active;
    this._surged = !!surged;
    if (this._active && !this._rafId && this._canvas) {
      this._last = performance.now();
      this._rafId = requestAnimationFrame(this._loop);
    } else if (!this._active && this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
      const ctx = this._ctx || (this._canvas && (this._ctx = this._canvas.getContext('2d')));
      if (ctx) ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
    }
  }

  _loop = (ts) => {
    if (!this._active || !this._canvas) { this._rafId = 0; return; }
    const dt = Math.min(0.05, Math.max(0.001, (ts - this._last) / 1000));
    this._last = ts;
    this._t += dt * (this._surged ? 2.4 : 1.0);

    const ctx = this._ctx || (this._ctx = this._canvas.getContext('2d'));
    if (ctx) this._draw(ctx, this._canvas.width, this._canvas.height, this._t, this._surged);
    this._rafId = requestAnimationFrame(this._loop);
  };

  _draw(ctx, W, H, t, surged) {
    ctx.clearRect(0, 0, W, H);
    const cx = W * 0.5;
    const cy = H * 0.62;

    // 常驻为暖金茶波涟漪；开大 3× 狂涌瞬间切换为猩红血色时钟波纹与血瓣火星！
    if (surged) {
      if (!this._surgeGrad) {
        const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, W * 0.48);
        bg.addColorStop(0, 'rgba(225, 29, 72, 0.34)');
        bg.addColorStop(0.55, 'rgba(159, 18, 57, 0.16)');
        bg.addColorStop(1, 'rgba(159, 18, 57, 0)');
        this._surgeGrad = bg;
      }
      ctx.fillStyle = this._surgeGrad;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.28);
    for (let w = 0; w < 3; w++) {
      const wt = (t * 0.32 + w / 3) % 1;
      ctx.globalAlpha = (1 - wt) * (surged ? 0.68 : 0.34);
      ctx.strokeStyle = surged ? '#fb7185' : '#eab308';
      ctx.lineWidth = surged ? 4.2 : 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 140 + wt * 490, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 漂浮白栀子（狂涌期转为猩红血瓣与赤金星尘）
    for (let i = 0; i < 18; i++) {
      const s = i * 8.43;
      const px = ((hash(s) * W + t * (surged ? 46 : 18) * (i % 2 ? 1 : -1)) % W + W) % W;
      const py = H * (0.24 + hash(s + 1) * 0.68) + Math.sin(t * 2 + s) * 8;
      if (i % 3 === 0) drawFourPointStar(ctx, px, py, surged ? 9 : 5.5, t + s, surged ? '#fda4af' : '#fef08a', surged ? 0.92 : 0.62);
      else if (surged) drawPetal(ctx, px, py, 9 + hash(s + 2) * 5, t * 1.4 + s, '#e11d48', '#fecdd3', 0.88);
      else drawGardenia(ctx, px, py, 9 + hash(s + 2) * 5, t * 0.8 + s, 0.72);
    }
  }
}
