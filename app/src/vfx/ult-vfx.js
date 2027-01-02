/**
 * Canvas 2D 专属绝招特效引擎（1440×810 舞台）
 *
 * 改进亮点：
 *   1. 按需懒加载 + LRU 上限（最多常驻 10 张已解码贴图）；
 *   2. 使用真实帧间隔 dt（带上限钳制），在高刷屏与软件渲染机上速度完全一致；
 */

import { normalizeCharId, ultVfxImg, atkVfxImg } from '../data/id-migration.js';
import { getGoldSkinKey, preloadGoldSkinSprites, renderGoldUlt, stopAllGoldVideos, startGoldVideo, hasCinemaGoldVideo } from './gold-skin-vfx.js';

const MAX_CACHED_SPRITES = 10;
const MAX_ATK_SPRITES = 20;

function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeInQuad(t) { return t * t; }
function easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export class UltVfxEngine {
  constructor(canvasEl) {
    this._canvas = canvasEl;
    this._ctx = canvasEl ? canvasEl.getContext('2d') : null;
    this._rafId = 0;
    this._running = false;
    this._startTs = 0;
    this._lastTs = 0;
    this._durMs = 1500;
    this._charId = '';
    this._srcSide = 1;
    this._dstSide = 2;
    this._hitCount = 5;
    this._extra = {};
    this._spriteLru = new Map(); // charId -> HTMLImageElement
    this._atkSprites = new Map(); // charId -> HTMLImageElement (辅助高清攻击精灵)
    this._webpSprites = new Map(); // name -> HTMLImageElement (新高清 WebP 贴图)
  }

  preload(rawIds) {
    for (const rawId of rawIds || []) {
      const nid = normalizeCharId(rawId);
      this._ensureSprite(nid);
      if (nid === 'wangzhaojun' || nid === 'guojia' || nid === 'shangguan') this._ensureAtkSprite(nid);
      if (nid === 'mifei') {
        this._ensureSprite('mifei_mirror');
        this._ensureSprite('mifei_koi');
      }
      if (nid === 'huamulan') this._ensureAtkSprite('huamulan_hare');
      if (nid === 'wangxizhi') {
        this._ensureAtkSprite('wangxizhi_stroke');
        this._ensureAtkSprite('wangxizhi_seal');
      }
      if (nid === 'wangmang') this._ensureAtkSprite('wangmang_skull');
      if (nid === 'moxi') {
        this._ensureAtkSprite('moxi');
        this._ensureAtkSprite('moxi_blue');
      }
      if (nid === 'sushi') {
        this._ensureAtkSprite('sushi');
        this._ensureAtkSprite('sushi_shadow');
      }
      if (nid === 'xishi') {
        this._ensureAtkSprite('xishi');
        this._ensureSprite('xishi_field');
        this._ensureSprite('xishi_field_surge');
      }
      if (nid === 'huatuo') {
        this._ensureAtkSprite('huatuo');
        this._ensureWebpSprite('huatuo_mist_bank');
        this._ensureWebpSprite('huatuo_mist_burst');
      }
      if (nid === 'octavian') {
        ['octavian_pilum', 'octavian_encircle_wall', 'octavian_legion_silhouette', 'octavian_flag', 'octavian_arch'].forEach((k) => this._ensureWebpSprite(k));
      } else if (nid === 'hammurabi') {
        ['hammurabi_seal', 'hammurabi_stele', 'hammurabi_chain'].forEach((k) => this._ensureWebpSprite(k));
      } else if (nid === 'newton') {
        ['newton_apple', 'newton_cosmic_apple', 'newton_singularity_aura', 'newton_ult_domain_bg', 'newton_prism_burst', 'newton_prism_supernova'].forEach((k) => this._ensureWebpSprite(k));
      } else if (nid === 'cleopatra') {
        ['cleopatra_coil_snake', 'cleopatra_curse_ring', 'cleopatra_bite', 'cleopatra_staff'].forEach((k) => this._ensureWebpSprite(k));
      } else if (nid === 'ashoka') {
        ['ashoka_pillar', 'ashoka_lotus', 'ashoka_enlighten_halo'].forEach((k) => this._ensureWebpSprite(k));
      } else if (nid === 'saladin') {
        ['saladin_scimitar_arc', 'saladin_shatter', 'saladin_crescent_slash'].forEach((k) => this._ensureWebpSprite(k));
      } else if (nid === 'hannibal') {
        ['hannibal_elephant', 'hannibal_blizzard_stomp'].forEach((k) => this._ensureWebpSprite(k));
      } else if (nid === 'joan') {
        ['joan_banner', 'joan_phoenix_flame'].forEach((k) => this._ensureWebpSprite(k));
      }
      if (nid === 'wanhu' || nid === 'diaochan' || nid === 'yangyuhuan'
        || nid === 'zhaoyun' || nid === 'sunquan') {
        this._ensureAtkSprite(nid);
      }
      if (nid === 'liubei') {
        this._ensureAtkSprite('liubei_ren');
        this._ensureAtkSprite('liubei_yi');
      }
      if (nid === 'yinlihua') {
        this._ensureAtkSprite('yinlihua_butterfly');
        this._ensureAtkSprite('yinlihua_beam');
      }
      if (nid === 'songyingxing') {
        this._ensureAtkSprite('songyingxing_puppet');
        this._ensureAtkSprite('songyingxing_puppet_broken');
        this._ensureAtkSprite('songyingxing_modern_puppet');
        this._ensureAtkSprite('songyingxing_modern_puppet_broken');
        this._ensureAtkSprite('songyingxing_slam');
        this._ensureSprite('songyingxing_ult');
      }
      if (nid === 'yuefei') {
        this._ensureAtkSprite('yuefei');
        this._ensureSprite('yuefei_roc');
        this._ensureSprite('yuefei_ult');
      }
      if (nid === 'shexiang') {
        this._ensureAtkSprite('shexiang');
        this._ensureAtkSprite('shexiang_gu');
        this._ensureSprite('shexiang_ult');
      }
      if (nid === 'xiaochuo') {
        this._ensureAtkSprite('xiaochuo');
        this._ensureSprite('xiaochuo_falcon');
        this._ensureSprite('xiaochuo_ult');
      }
    }
  }

  _ensureAtkSprite(id) {
    if (!id) return null;
    if (this._atkSprites.has(id)) {
      const im = this._atkSprites.get(id);
      this._atkSprites.delete(id);
      this._atkSprites.set(id, im);
      return im;
    }
    const im = new Image();
    im.decoding = 'async';
    im.src = atkVfxImg(id);
    this._atkSprites.set(id, im);
    while (this._atkSprites.size > MAX_ATK_SPRITES) {
      const oldest = this._atkSprites.keys().next().value;
      this._atkSprites.delete(oldest);
    }
    return im;
  }

  _getAtkSprite(id) {
    const im = this._ensureAtkSprite(id);
    return (im && im.complete && im.naturalWidth > 0) ? im : null;
  }

  _ensureSprite(id) {
    if (!id) return null;
    if (this._spriteLru.has(id)) {
      const im = this._spriteLru.get(id);
      this._spriteLru.delete(id);
      this._spriteLru.set(id, im);
      return im;
    }
    const url = ultVfxImg(id);
    if (!url) return null;
    const im = new Image();
    im.decoding = 'async';
    im.src = url;
    this._spriteLru.set(id, im);
    while (this._spriteLru.size > MAX_CACHED_SPRITES) {
      const oldest = this._spriteLru.keys().next().value;
      this._spriteLru.delete(oldest);
    }
    return im;
  }

  _getSprite(id) {
    const im = this._ensureSprite(id);
    return (im && im.complete && im.naturalWidth > 0) ? im : null;
  }

  _ensureWebpSprite(name) {
    if (!name) return null;
    if (this._webpSprites.has(name)) {
      const im = this._webpSprites.get(name);
      this._webpSprites.delete(name);
      this._webpSprites.set(name, im);
      return im;
    }
    const im = new Image();
    im.decoding = 'async';
    im.src = `../图片/特效/大招/${name}.webp`;
    this._webpSprites.set(name, im);
    while (this._webpSprites.size > 32) {
      const oldest = this._webpSprites.keys().next().value;
      this._webpSprites.delete(oldest);
    }
    return im;
  }

  _getWebpSprite(name) {
    const im = this._ensureWebpSprite(name);
    return (im && im.complete && im.naturalWidth > 0) ? im : null;
  }

  _fighterXY(side) {
    // 预览弹窗精确对齐 .vp-stage 左右立绘中心；实战适配主战场坐标
    if (this._extra && this._extra.isPreview) {
      return side === 1 ? { x: 426, y: 472 } : { x: 1014, y: 472 };
    }
    return side === 1 ? { x: 256, y: 458 } : { x: 1184, y: 458 };
  }

  _drawSprite(ctx, im, x, y, w, h, opts = {}) {
    if (!im) return;
    ctx.save();
    ctx.globalCompositeOperation = opts.blend || 'source-over';
    ctx.globalAlpha = opts.alpha != null ? opts.alpha : 1;
    ctx.translate(x, y);
    if (opts.rot) ctx.rotate(opts.rot);
    ctx.scale(opts.flipX ? -1 : 1, opts.flipY ? -1 : 1);
    ctx.drawImage(im, -w * 0.5, -h * 0.5, w, h);
    ctx.restore();
  }

  _drawShockwave(ctx, x, y, radius, alpha, innerCol, outerCol) {
    if (alpha <= 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = clamp01(alpha) * 0.34;
    ctx.strokeStyle = outerCol || innerCol;
    ctx.lineWidth = Math.max(1.5, 4.5 * alpha);
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _renderEffect(ctx, id, p, src, dst, dir) {
    const W = 1440;
    const H = 810;
    const goldKey = getGoldSkinKey(id, this._extra && this._extra.skinId);
    if (goldKey && renderGoldUlt(ctx, goldKey, p, src, dst, dir, this._hitCount, this._extra, (c, x, y, r, a, col) => this._drawShockwave(c, x, y, r, a, col, col))) {
      return;
    }
    const im = this._getSprite(id);
    const flip = dir < 0;

    const dimAlpha = Math.sin(clamp01(p) * Math.PI) * 0.22;
    ctx.fillStyle = `rgba(6, 4, 14, ${dimAlpha})`;
    ctx.fillRect(0, 0, W, H);

    // 1. 刘秀：熔岩陨石天降轰击
    if (id === 'liuxiu') {
      const fallT = clamp01((p - 0.04) / 0.50);
      const startX = dst.x - dir * 420;
      const startY = -170;
      const mx = startX + (dst.x - startX) * easeInQuad(fallT);
      const my = startY + (dst.y + 18 - startY) * easeInQuad(fallT);
      if (p >= 0.04 && p <= 0.62) {
        const scale = 0.72 + 0.46 * fallT;
        this._drawSprite(ctx, im, mx, my, 520 * scale, 520 * scale, {
          flipX: dir > 0, alpha: p > 0.56 ? clamp01((0.62 - p) / 0.06) : 1,
        });
      }
      if (p >= 0.50) {
        const bt = clamp01((p - 0.50) / 0.46);
        const rad = 70 + easeOutCubic(bt) * 320;
        this._drawShockwave(ctx, dst.x, dst.y + 20, rad, 1 - bt, '#f59e0b', 'rgba(234,88,12,0.75)');
        ctx.save();
        ctx.strokeStyle = `rgba(234,138,56,${(1 - bt) * 0.42})`;
        ctx.lineWidth = 4 * (1 - bt * 0.6);
        ctx.beginPath();
        ctx.ellipse(dst.x, dst.y + 82, rad * 1.1, rad * 0.26, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    // 2. 诸葛亮：旋转八卦大阵
    if (id === 'zhugeliang') {
      const cx = (src.x + dst.x) * 0.5;
      const enter = easeOutBack(clamp01(p / 0.28));
      const fade = p > 0.78 ? clamp01((1 - p) / 0.22) : 1;
      const sz = 520 * Math.min(1.12, enter);
      this._drawSprite(ctx, im, cx, src.y - 12, sz, sz, { rot: p * Math.PI * 1.45, alpha: fade });
      return;
    }

    // 3. 周瑜：赤壁烈焰龙头战船（对齐战场人物高度横扫焚江）
    if (id === 'zhouyu') {
      const fade = p > 0.85 ? clamp01((1 - p) / 0.15) : 1;
      ctx.save();
      ctx.globalAlpha = fade * 0.28;
      const wg = ctx.createLinearGradient(0, dst.y - 55, 0, dst.y + 85);
      wg.addColorStop(0, 'rgba(210,80,20,0)');
      wg.addColorStop(0.5, 'rgba(220,68,18,0.62)');
      wg.addColorStop(1, 'rgba(140,20,0,0)');
      ctx.fillStyle = wg;
      ctx.fillRect(0, dst.y - 55, W, 140);
      ctx.restore();
      const charge = clamp01((p - 0.03) / 0.58);
      const sx = src.x - dir * 160;
      const ex = dst.x + dir * 110;
      const bx = sx + (ex - sx) * easeInQuad(charge);
      const by = dst.y - 26 + Math.sin(p * 26) * 8;
      if (p <= 0.74) {
        this._drawSprite(ctx, im, bx - dir * 175, by - 34, 460, 260, { flipX: flip, alpha: fade * 0.62 });
        this._drawSprite(ctx, im, bx, by + 10, 720, 405, { flipX: flip, alpha: fade });
      }
      if (p >= 0.46) {
        const et = clamp01((p - 0.46) / 0.50);
        this._drawShockwave(ctx, dst.x, dst.y + 10, 75 + easeOutCubic(et) * 300, 1 - et, '#f59e0b', 'rgba(234,88,12,0.85)');
      }
      return;
    }

    // 4. 关羽：青龙缠刃翠绿刀气
    if (id === 'guanyu') {
      const t = clamp01((p - 0.06) / 0.68);
      const fade = p > 0.76 ? clamp01((1 - p) / 0.24) : clamp01(p / 0.14);
      const x = src.x + (dst.x + dir * 70 - src.x) * easeOutCubic(t);
      this._drawSprite(ctx, im, x, dst.y - 6, 780, 440, { flipX: flip, alpha: fade });
      if (p > 0.42) {
        const bt = clamp01((p - 0.42) / 0.50);
        this._drawShockwave(ctx, dst.x, dst.y, 60 + easeOutCubic(bt) * 240, 1 - bt, '#34d399', 'rgba(16,185,129,0.75)');
      }
      return;
    }

    // 5. 武则天：烈焰金凤俯冲 + 传国玉玺天雷（适配 1024×576 横版金凤玉玺，支持 P1/P2 自动镜像）
    if (id === 'wuzetian') {
      const diveT = clamp01((p - 0.03) / 0.50);
      const fade = p > 0.80 ? clamp01((1 - p) / 0.20) : clamp01(p / 0.10);
      const sx = src.x - dir * 60;
      const sy = dst.y - 150;
      const ex = dst.x + dir * 20;
      const ey = dst.y - 12;
      const fx = sx + (ex - sx) * easeOutCubic(diveT);
      const fy = sy + (ey - sy) * easeOutCubic(diveT);
      const sc = 0.78 + 0.28 * easeOutCubic(diveT);
      const w = 880 * sc;
      const h = w * (576 / 1024);
      const diveRot = (1 - easeOutCubic(diveT)) * 0.14 * dir;
      this._drawSprite(ctx, im, fx, fy, w, h, { flipX: flip, rot: diveRot, alpha: fade });

      if (p >= 0.44) {
        const bt = clamp01((p - 0.44) / 0.48);
        this._drawShockwave(ctx, dst.x, dst.y, 70 + easeOutCubic(bt) * 290, (1 - bt) * fade, '#fde047', 'rgba(245,158,11,0.88)');
        this._drawShockwave(ctx, dst.x, dst.y, 40 + easeOutCubic(bt) * 190, (1 - bt) * fade, '#ffffff', 'rgba(251,146,60,0.82)');
      }
      // 夺取蓄力金光球自敌方飞回武则天
      if (p > 0.48) {
        const gt = clamp01((p - 0.48) / 0.46);
        const ox = dst.x + (src.x - dst.x) * easeOutCubic(gt);
        const oy = dst.y - Math.sin(gt * Math.PI) * 135;
        ctx.save();
        ctx.globalAlpha = 0.82 * (1 - gt * 0.35);
        ctx.fillStyle = '#fde047';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(ox, oy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    // 6. 李白：水墨青莲剑气
    if (id === 'libai') {
      const fade = p > 0.80 ? clamp01((1 - p) / 0.20) : clamp01(p / 0.14);
      const scale = 0.75 + 0.45 * easeOutCubic(clamp01(p / 0.55));
      this._drawSprite(ctx, im, dst.x, dst.y, 540 * scale, 540 * scale, { rot: p * 1.15 * dir, alpha: fade });
      return;
    }

    // 7. 韩信：囊沙决水（贴合战场人物高度横扫）
    if (id === 'hanxin') {
      const t = clamp01((p - 0.03) / 0.62);
      const fade = p > 0.78 ? clamp01((1 - p) / 0.22) : clamp01(p / 0.12);
      const sx = src.x - dir * 120;
      const ex = dst.x + dir * 90;
      const wx = sx + (ex - sx) * easeOutCubic(t);
      const wy = dst.y - 16 + Math.sin(p * 14) * 8;
      this._drawSprite(ctx, im, wx - dir * 150, wy + 18, 560, 314, { flipX: flip, alpha: fade * 0.58 });
      this._drawSprite(ctx, im, wx, wy, 820, 460, { flipX: flip, alpha: fade });
      if (p > 0.42) {
        const bt = clamp01((p - 0.42) / 0.50);
        this._drawShockwave(ctx, dst.x, dst.y + 12, 65 + easeOutCubic(bt) * 250, (1 - bt) * fade, '#38bdf8', 'rgba(14,116,144,0.78)');
      }
      return;
    }

    // 8. 卫青：铁壁神盾（对齐卫青身位并向前推出盾击冲击波）
    if (id === 'weiqing') {
      const enter = easeOutBack(clamp01(p / 0.26));
      const fade = p > 0.78 ? clamp01((1 - p) / 0.22) : 1;
      const sz = 440 * Math.min(1.12, enter);
      this._drawSprite(ctx, im, src.x + dir * 70, src.y - 10, sz, sz, { flipX: flip, alpha: fade });
      const ct = clamp01((p - 0.16) / 0.58);
      this._drawShockwave(ctx, src.x + (dst.x - src.x) * easeOutCubic(ct), dst.y, 130, (1 - ct) * 0.88, '#60a5fa', 'rgba(59,130,246,0.82)');
      return;
    }

    // 9. 吕雉：玄黑赤金巨蟒毒牙扑杀（适配 1024×481 横版巨蟒原画，游弋扑击 + P1/P2 自动镜像）
    if (id === 'lvzhi') {
      const lunge = clamp01((p - 0.03) / 0.56);
      const fade = p > 0.82 ? clamp01((1 - p) / 0.18) : clamp01(p / 0.10);
      const sx = src.x - dir * 50;
      const ex = dst.x + dir * 110;
      const x = sx + (ex - sx) * easeOutCubic(lunge);
      const slitherY = Math.sin(lunge * Math.PI * 2.2) * 28 * (1 - lunge * 0.45);
      const sc = 0.86 + 0.24 * easeOutCubic(lunge);
      const sw = 920 * sc;
      const sh = sw * (481 / 1024);
      const rot = Math.cos(lunge * Math.PI * 2.2) * 0.07 * dir;
      this._drawSprite(ctx, im, x, dst.y - 8 + slitherY, sw, sh, { flipX: flip, rot, alpha: fade });
      if (p >= 0.36) {
        const bt = clamp01((p - 0.36) / 0.56);
        this._drawShockwave(ctx, dst.x, dst.y + 6, 65 + easeOutCubic(bt) * 250, (1 - bt) * fade, '#dc2626', 'rgba(185,28,28,0.88)');
        this._drawShockwave(ctx, dst.x, dst.y + 6, 40 + easeOutCubic(bt) * 165, (1 - bt) * fade, '#fbbf24', 'rgba(245,158,11,0.80)');
      }
      return;
    }

    // 10. 曹操：紫金雷电暗影黑虎扑杀（适配 1024×436 横版黑虎，支持 P1/P2 自动镜像）
    if (id === 'caocao') {
      const pounce = clamp01((p - 0.04) / 0.54);
      const fade = p > 0.80 ? clamp01((1 - p) / 0.20) : clamp01(p / 0.10);
      const sx = src.x - dir * 40;
      const ex = dst.x + dir * 95;
      const tx = sx + (ex - sx) * easeOutCubic(pounce);
      const ty = dst.y - 10 - Math.sin(pounce * Math.PI) * 58;
      const sc = 0.84 + 0.26 * easeOutCubic(pounce);
      const w = 900 * sc;
      const h = w * (436 / 1024);
      const rot = (0.42 - pounce) * 0.14 * dir;
      this._drawSprite(ctx, im, tx, ty, w, h, { flipX: flip, rot, alpha: fade });
      if (p >= 0.40) {
        const bt = clamp01((p - 0.40) / 0.52);
        this._drawShockwave(ctx, dst.x, dst.y + 8, 70 + easeOutCubic(bt) * 260, (1 - bt) * fade, '#c084fc', 'rgba(147,51,234,0.85)');
        this._drawShockwave(ctx, dst.x, dst.y + 8, 45 + easeOutCubic(bt) * 170, (1 - bt) * fade, '#f5d38c', 'rgba(234,179,8,0.75)');
      }
      return;
    }

    // 11. 庄子：翠金灵蝶
    if (id === 'zhuangzi') {
      const t = clamp01(p / 0.65);
      const fade = p > 0.78 ? clamp01((1 - p) / 0.22) : clamp01(p / 0.15);
      const x = src.x + (dst.x - src.x) * easeOutCubic(t);
      this._drawSprite(ctx, im, x, 286, 540, 540, { rot: p * 1.4 * dir, alpha: fade });
      return;
    }

    // 12. 董仲舒：竹简天幕
    if (id === 'dongzhongshu') {
      const enter = easeOutCubic(clamp01(p / 0.28));
      const fade = p > 0.78 ? clamp01((1 - p) / 0.22) : 1;
      const cx = (src.x + dst.x) * 0.5;
      this._drawSprite(ctx, im, cx, 268, 760 * enter, 428 * enter, { alpha: fade });
      if (p > 0.35) this._drawShockwave(ctx, dst.x, dst.y, 160 * clamp01((p - 0.35) * 2), fade * 0.7, '#f59e0b', 'rgba(217,119,6,0.7)');
      return;
    }

    // 13. 李清照：水墨词卷飞雁破空（适配 987×411 横版水墨长卷，双段横扫 + 治愈回光 + 自动镜像）
    if (id === 'liqingzhao') {
      const fade = p > 0.84 ? clamp01((1 - p) / 0.16) : 1;
      const waves = [
        { dly: 0.02, dur: 0.48, dy: 20, sc: 0.90 },
        { dly: 0.28, dur: 0.58, dy: -16, sc: 1.06 },
      ];
      for (const wv of waves) {
        const wt = clamp01((p - wv.dly) / wv.dur);
        if (wt <= 0 || wt >= 1) continue;
        const sx = src.x + dir * 20;
        const ex = dst.x + dir * 85;
        const x = sx + (ex - sx) * easeOutCubic(wt);
        const y = dst.y + wv.dy - Math.sin(wt * Math.PI) * 26;
        const al = fade * (wt > 0.80 ? (1 - wt) / 0.20 : (wt < 0.12 ? wt / 0.12 : 1));
        const sw = 880 * wv.sc;
        const sh = sw * (411 / 987);
        this._drawSprite(ctx, im, x, y, sw, sh, { flipX: flip, alpha: al });
        if (wt > 0.50) {
          const bt = clamp01((wt - 0.50) / 0.50);
          this._drawShockwave(ctx, dst.x, dst.y + wv.dy * 0.4, 55 + easeOutCubic(bt) * 225, (1 - bt) * fade, '#5eead4', 'rgba(20,184,166,0.82)');
        }
      }
      // 温润回血青金光环（施法者身周）
      if (p > 0.30 && p < 0.85) {
        const ht = clamp01((p - 0.30) / 0.55);
        this._drawShockwave(ctx, src.x, src.y, 45 + easeOutCubic(ht) * 160, (1 - ht) * 0.82, '#fde68a', 'rgba(94,234,212,0.75)');
      }
      return;
    }

    // 14. 霍去病：赤金巨狼
    if (id === 'huoqubing') {
      const t = clamp01((p - 0.04) / 0.60);
      const fade = p > 0.78 ? clamp01((1 - p) / 0.22) : 1;
      const x = src.x + (dst.x + dir * 70 - src.x) * easeOutCubic(t);
      this._drawSprite(ctx, im, x, dst.y - 6, 780, 440, { flipX: flip, alpha: fade });
      if (p > 0.45) {
        const bt = clamp01((p - 0.45) / 0.5);
        this._drawShockwave(ctx, dst.x, dst.y, 70 + easeOutCubic(bt) * 240, 1 - bt, '#f87171', 'rgba(220,38,38,0.75)');
      }
      return;
    }

    // 15. 文天祥：浩然护罩
    if (id === 'wentianxiang') {
      const enter = easeOutBack(clamp01(p / 0.25));
      const fade = p > 0.78 ? clamp01((1 - p) / 0.22) : 1;
      const sz = 480 * Math.min(1.1, enter);
      this._drawSprite(ctx, im, src.x, 286, sz, sz, { rot: p * 0.6, alpha: fade });
      const bt = clamp01((p - 0.18) / 0.60);
      this._drawShockwave(ctx, dst.x, dst.y, 70 + easeOutCubic(bt) * 220, (1 - bt) * fade, '#eab308', 'rgba(202,138,4,0.7)');
      return;
    }

    // 16. 姬发：牧野鹰扬（适配 1120×522 横版西周兵马青铜战车大军冲阵 + P1/P2 自动镜像 + 三段撞击尘浪）
    if (id === 'jifa') {
      const fade = p > 0.84 ? clamp01((1 - p) / 0.16) : clamp01(p / 0.08);
      const rush = clamp01((p - 0.02) / 0.72);
      if (p < 0.24) {
        const ct = clamp01(p / 0.24);
        this._drawShockwave(ctx, src.x + dir * 30, src.y + 10, 45 + easeOutCubic(ct) * 185, (1 - ct) * 0.88, '#fbbf24', 'rgba(217,119,6,0.85)');
      }
      const sx = src.x - dir * 180;
      const ex = dst.x + dir * 140;
      const x = sx + (ex - sx) * easeOutCubic(rush);
      const rumble = Math.sin(p * 46) * 5 * (1 - p * 0.4);
      const y = dst.y - 16 + rumble;
      const sc = 0.88 + 0.24 * easeOutCubic(rush);
      const sw = 1040 * sc;
      const sh = sw * (522 / 1120);
      this._drawSprite(ctx, im, x, y, sw, sh, { flipX: flip, alpha: fade });

      // 三段战车冲阵重击波（匹配 3 段伤害节拍）
      for (const hitAt of [0.28, 0.50, 0.70]) {
        if (p >= hitAt) {
          const bt = clamp01((p - hitAt) / 0.28);
          this._drawShockwave(ctx, dst.x, dst.y + 10, 56 + easeOutCubic(bt) * 265, (1 - bt) * fade, '#fde047', 'rgba(234,88,12,0.85)');
        }
      }
      return;
    }

    // 17. 秦良玉：白杆突骑·穿云三连（适配 1024×521 三枪气爆原画，三段递增疾刺 + 自动镜像）
    if (id === 'qinliangyu') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : 1;
      const waves = [
        { dly: 0.02, dur: 0.30, dy: 26, sc: 0.78, col: '#38bdf8', ring: 'rgba(56,189,248,0.78)' },
        { dly: 0.28, dur: 0.30, dy: -24, sc: 0.90, col: '#fb7185', ring: 'rgba(244,63,94,0.84)' },
        { dly: 0.54, dur: 0.42, dy: 0, sc: 1.08, col: '#fde68a', ring: 'rgba(245,158,11,0.92)' },
      ];
      for (const wv of waves) {
        const wt = clamp01((p - wv.dly) / wv.dur);
        if (wt <= 0 || wt >= 1) continue;
        const sx = src.x + dir * 20;
        const ex = dst.x + dir * 95;
        const x = sx + (ex - sx) * easeOutCubic(wt);
        const al = fade * (wt > 0.78 ? (1 - wt) / 0.22 : (wt < 0.10 ? wt / 0.10 : 1));
        const sw = 840 * wv.sc;
        const sh = sw * (521 / 1024);
        this._drawSprite(ctx, im, x, dst.y + wv.dy, sw, sh, {
          flipX: flip,
          alpha: al,
        });
        if (wt > 0.48) {
          const bt = clamp01((wt - 0.48) / 0.52);
          this._drawShockwave(ctx, dst.x, dst.y + wv.dy * 0.5, 55 + easeOutCubic(bt) * 240 * wv.sc, (1 - bt) * 0.92, wv.col, wv.ring);
        }
      }
      return;
    }

    // 18. 平阳昭公主：绯红万箭齐发（适配 1024×447 水平万箭原画，从公主弓口直线横扫全场 + 自动镜像）
    if (id === 'pingyang') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : 1;
      const waves = Math.max(5, Math.min(10, this._hitCount || 5));

      // 1) 开弓蓄势绯红光环（起手阶段）
      if (p < 0.34) {
        const bt = clamp01(p / 0.34);
        this._drawShockwave(ctx, src.x + dir * 48, src.y - 18, 36 + easeOutCubic(bt) * 145, (1 - bt) * 0.9, '#fb7185', 'rgba(225,29,72,0.85)');
      }

      // 2) 多波水平高速万箭齐射（箭尖朝向与飞行方向 100% 一致）
      for (let idx = 0; idx < waves; idx++) {
        const dly = 0.04 + (idx / waves) * 0.46;
        const at = clamp01((p - dly) / 0.38);
        if (at <= 0 || at >= 1) continue;
        const spreadY = ((idx % 3) - 1) * 32;
        const sx = src.x + dir * 70;
        const ex = dst.x + dir * 85;
        const ax = sx + (ex - sx) * easeInQuad(at);
        const ay = dst.y - 12 + spreadY;
        const wScale = 0.80 + (idx % 3) * 0.08;
        const sw = 760 * wScale;
        const sh = sw * (447 / 1024);
        this._drawSprite(ctx, im, ax, ay, sw, sh, {
          flipX: flip,
          alpha: fade * (at > 0.84 ? (1 - at) / 0.16 : 0.95),
        });
        if (at > 0.68) {
          const bt = clamp01((at - 0.68) / 0.32);
          this._drawShockwave(ctx, dst.x, dst.y + spreadY * 0.5, 42 + bt * 155, (1 - bt) * 0.88, '#fb7185', 'rgba(244,63,94,0.85)');
        }
      }

      // 3) 娘子军回能流光（中后段自敌方飞回施法者）
      if (p > 0.42) {
        const gt = clamp01((p - 0.42) / 0.50);
        for (let k = 0; k < 2; k++) {
          const lt = clamp01(gt - k * 0.16);
          if (lt <= 0 || lt >= 1) continue;
          const ox = dst.x + (src.x - dst.x) * easeOutCubic(lt);
          const oy = dst.y - Math.sin(lt * Math.PI) * (120 + k * 42);
          ctx.save();
          ctx.globalAlpha = 0.8 * (1 - lt * 0.35);
          ctx.fillStyle = k === 0 ? '#f43f5e' : '#fbbf24';
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(ox, oy, 11 - k * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      return;
    }

    // 19. 王羲之：兰亭墨龙（3~10 笔狂草实时在敌方身上交叉挥毫 + 末尾重盖朱砂红篆印）
    if (id === 'wangxizhi') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.06);
      const strokeIm = this._getAtkSprite('wangxizhi_stroke');
      const sealIm = this._getAtkSprite('wangxizhi_seal');
      const count = Math.max(3, Math.min(10, this._hitCount || 4));

      // 第 1 拍：兰亭墨龙卷轴铺底旋转淡入
      if (im) {
        const enter = easeOutBack(clamp01(p / 0.22));
        const sz = 490 * Math.min(1.06, enter);
        this._drawSprite(ctx, im, dst.x, dst.y - 16, sz, sz, {
          flipX: flip, rot: p * 0.25 * dir, alpha: fade * 0.42,
        });
      }

      // 第 2 拍：按实际连笔段数（3~10 笔）在敌方身上按真实书法横竖撇捺连续狂草挥毫！
      const strokePresets = [
        { ox: -18, oy: -66, ang: -0.06, flipX: false, sc: 0.92 }, // 横 一
        { ox: 12, oy: -4, ang: 1.48, flipX: false, sc: 0.90 },    // 竖 丨
        { ox: -24, oy: 12, ang: 2.38, flipX: false, sc: 0.96 },   // 撇 丿
        { ox: 26, oy: 24, ang: 0.62, flipX: false, sc: 0.98 },    // 捺 ㇏
        { ox: 0, oy: -32, ang: -0.42, flipX: true, sc: 1.04 },    // 狂草挑锋
        { ox: -14, oy: 42, ang: 0.18, flipX: false, sc: 1.06 },   // 狂草长横
        { ox: 18, oy: -18, ang: -1.12, flipX: true, sc: 1.08 },   // 逆锋飞白
        { ox: -8, oy: 4, ang: 0.88, flipX: false, sc: 1.12 },     // 龙蛇盘折
        { ox: 10, oy: -48, ang: -0.26, flipX: false, sc: 1.15 },  // 凌空回锋
        { ox: 0, oy: 0, ang: 0.34, flipX: true, sc: 1.24 },       // 终极收笔
      ];
      if (strokeIm) {
        const sRatio = strokeIm.height / (strokeIm.width || 1);
        const span = 0.62;
        const step = span / Math.max(1, count);
        for (let i = 0; i < count; i++) {
          const dly = 0.06 + i * step;
          const st = clamp01((p - dly) / Math.max(0.18, step * 1.45));
          if (st <= 0) continue;
          const pr = strokePresets[i % strokePresets.length];
          const wDraw = 520 * pr.sc * (0.68 + 0.36 * easeOutCubic(st));
          const stayAlpha = p > 0.80 ? clamp01((0.94 - p) / 0.14) : 1;
          const al = (st < 0.25 ? st / 0.25 : 0.92) * stayAlpha * fade;
          this._drawSprite(ctx, strokeIm, dst.x + pr.ox * dir, dst.y + pr.oy, wDraw, wDraw * sRatio, {
            flipX: pr.flipX ? !flip : flip,
            rot: pr.ang * dir,
            alpha: al,
          });
          if (st >= 0.18 && st <= 0.65) {
            const bt = clamp01((st - 0.18) / 0.47);
            this._drawShockwave(ctx, dst.x + pr.ox * dir, dst.y + pr.oy, 32 + easeOutCubic(bt) * 165, (1 - bt) * fade * 0.72, '#5eead4', 'rgba(20,184,166,0.82)');
          }
        }
      }

      // 第 3 拍：收笔重重盖下一枚血红发光朱砂篆书印章！
      if (sealIm && p >= 0.68) {
        const slt = clamp01((p - 0.68) / 0.14);
        const slamScale = 1.95 - 0.95 * easeInQuad(slt);
        const holdShake = (p >= 0.82 && p <= 0.90) ? Math.sin(p * 130) * 5 : 0;
        const sw = 235 * slamScale;
        this._drawSprite(ctx, sealIm, dst.x + 86 * dir + holdShake, dst.y + 52, sw, sw, {
          rot: -0.08 * dir,
          alpha: (slt < 0.3 ? slt / 0.3 : 1) * fade * 0.96,
        });
        if (p >= 0.78) {
          const bt = clamp01((p - 0.78) / 0.22);
          this._drawShockwave(ctx, dst.x + 86 * dir, dst.y + 52, 42 + easeOutCubic(bt) * 230, (1 - bt) * fade * 0.92, '#f43f5e', 'rgba(220,38,38,0.88)');
        }
      }
      return;
    }

    // 20. 勾践：俘虏态【卧薪尝胆·蓄势隐忍】 / 觉醒态【剑吞三吴】
    if (id === 'goujian') {
      if (this._extra && this._extra.goujianCaptive) {
        const t = clamp01(p);
        const fade = t > 0.80 ? clamp01((1 - t) / 0.20) : clamp01(t / 0.12);
        const cx = src.x;
        const cy = src.y - 12;
        const pulse = Math.sin(t * Math.PI);

        // 暗金青铜枷锁圆环紧锁蓄势 + 隐忍赤金火息凝聚
        ctx.save();
        ctx.globalAlpha = fade * 0.85;
        const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 178 + pulse * 44);
        aura.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
        aura.addColorStop(0.5, 'rgba(180, 83, 9, 0.24)');
        aura.addColorStop(1, 'rgba(120, 53, 15, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, 178 + pulse * 44, 0, Math.PI * 2);
        ctx.fill();

        // 双重反旋铁链符环（向内收紧，象征卧薪隐忍）
        for (let ring = 0; ring < 2; ring++) {
          const r = (144 - ring * 30) - easeOutCubic(t) * 26 + Math.sin(t * Math.PI * 4) * 4;
          const rot = (ring === 0 ? 1 : -1) * (t * 1.45 + ring * 0.8);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.strokeStyle = ring === 0 ? 'rgba(245, 158, 11, 0.88)' : 'rgba(220, 38, 38, 0.78)';
          ctx.lineWidth = ring === 0 ? 4.2 : 2.8;
          ctx.setLineDash(ring === 0 ? [18, 10] : [10, 12]);
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(24, r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          // 铁链锁扣节点
          ctx.fillStyle = '#fde68a';
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 三道隐忍赤金气焰自下而上升腾（呼应 +3 层隐忍）
        for (let i = 0; i < 12; i++) {
          const u = (t * 1.6 + i * 0.13) % 1;
          const ang = (i / 12) * Math.PI * 2 + t * 1.8;
          const dist = (1 - u) * 118 + 18;
          const px = cx + Math.cos(ang) * dist;
          const py = cy + 68 - u * 165;
          const pa = Math.sin(u * Math.PI) * fade * 0.92;
          ctx.fillStyle = i % 2 === 0 ? `rgba(253, 224, 71, ${pa.toFixed(3)})` : `rgba(248, 113, 113, ${pa.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, 3.2 + (i % 3) * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (t > 0.34) {
          const bt = clamp01((t - 0.34) / 0.56);
          this._drawShockwave(ctx, cx, cy, 42 + easeOutCubic(bt) * 185, (1 - bt) * fade * 0.86, '#fbbf24', 'rgba(220,38,38,0.72)');
        }
        return;
      }
      const t = clamp01(p);
      const fade = t > 0.82 ? clamp01((1 - t) / 0.18) : clamp01(t / 0.08);
      const rush = easeOutCubic(clamp01((t - 0.03) / 0.56));
      const x = src.x + (dst.x + dir * 40 - src.x) * (0.14 + rush * 0.86);
      const y = src.y + (dst.y - src.y) * rush - 12;
      const ratio = (im && im.width) ? (im.height / im.width) : 0.54;
      const sw = 860 * (0.86 + rush * 0.18);
      const sh = sw * ratio;
      this._drawSprite(ctx, im, x, y, sw, sh, { flipX: flip, alpha: fade });
      if (t > 0.36) {
        const bt = clamp01((t - 0.36) / 0.52);
        this._drawShockwave(ctx, dst.x, dst.y, 65 + easeOutCubic(bt) * 300, (1 - bt) * fade * 0.94, '#fbbf24', 'rgba(220,38,38,0.82)');
      }
      return;
    }

    // 21. 长孙皇后：贞观祥光（对齐战场高度居中绽放）
    if (id === 'zhangsun') {
      const t = clamp01(p);
      const fade = t > 0.78 ? clamp01((1 - t) / 0.22) : 1;
      const enter = easeOutBack(clamp01(t / 0.32));
      const cx = (src.x + dst.x) * 0.5;
      const cy = dst.y - 24 - easeOutCubic(t) * 32;
      const pulse = 1 + Math.sin(t * Math.PI * 3) * 0.04;
      const sz = 520 * Math.min(1.1, enter) * pulse;
      this._drawSprite(ctx, im, cx, cy, sz, sz, { alpha: fade });
      if (t > 0.28) {
        const bt = clamp01((t - 0.28) / 0.62);
        this._drawShockwave(ctx, src.x, src.y, 50 + easeOutCubic(bt) * 230, (1 - bt) * 0.78, '#fde68a', 'rgba(45,212,191,0.55)');
      }
      return;
    }

    // 22. 独孤伽罗：二圣凤诏（适配 1024×500 横版紫金龙凤金诏能量浪潮 + 自动镜像 + 冰蓝晶盾回流）
    if (id === 'dugujialuo') {
      const fade = p > 0.82 ? clamp01((1 - p) / 0.18) : clamp01(p / 0.10);
      const surge = clamp01((p - 0.04) / 0.56);

      // 1) 起手紫金蓄力聚能环
      if (p < 0.30) {
        const ct = clamp01(p / 0.30);
        this._drawShockwave(ctx, src.x + dir * 40, src.y - 10, 40 + easeOutCubic(ct) * 165, (1 - ct) * 0.9, '#c084fc', 'rgba(168,85,247,0.88)');
      }

      // 2) 紫金龙凤诏卷冲击波横扫全场（锋芒严格朝向目标，P1/P2 自动 flipX 镜像）
      const sx = src.x - dir * 30;
      const ex = dst.x + dir * 85;
      const x = sx + (ex - sx) * easeOutCubic(surge);
      const y = dst.y - 12 - Math.sin(surge * Math.PI) * 18;
      const sc = 0.82 + 0.26 * easeOutCubic(surge);
      const sw = 940 * sc;
      const sh = sw * (500 / 1024);
      const rot = (0.35 - surge) * 0.06 * dir;
      this._drawSprite(ctx, im, x, y, sw, sh, { flipX: flip, rot, alpha: fade });

      // 3) 敌方命中紫金炽芒爆裂波
      if (p >= 0.38) {
        const bt = clamp01((p - 0.38) / 0.52);
        this._drawShockwave(ctx, dst.x, dst.y, 70 + easeOutCubic(bt) * 290, (1 - bt) * fade, '#fde047', 'rgba(234,179,8,0.88)');
        this._drawShockwave(ctx, dst.x, dst.y, 44 + easeOutCubic(bt) * 205, (1 - bt) * fade, '#e879f9', 'rgba(168,85,247,0.86)');
      }

      // 4) 清蓄力转护盾：冰蓝晶盾流光自敌方回流至独孤伽罗并展开结界
      if (p >= 0.42) {
        const gt = clamp01((p - 0.42) / 0.46);
        for (let k = 0; k < 2; k++) {
          const lt = clamp01(gt - k * 0.14);
          if (lt <= 0 || lt >= 1) continue;
          const ox = dst.x + (src.x - dst.x) * easeOutCubic(lt);
          const oy = dst.y - Math.sin(lt * Math.PI) * (115 + k * 42);
          ctx.save();
          ctx.globalAlpha = 0.88 * (1 - lt * 0.3);
          ctx.fillStyle = k === 0 ? '#7dd3fc' : '#fde68a';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(ox, oy, 12 - k * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      if (p >= 0.56) {
        const st = clamp01((p - 0.56) / 0.40);
        this._drawShockwave(ctx, src.x, src.y, 50 + easeOutCubic(st) * 210, (1 - st) * 0.92, '#7dd3fc', 'rgba(56,189,248,0.92)');
        this._drawShockwave(ctx, src.x, src.y, 32 + easeOutCubic(st) * 140, (1 - st) * 0.85, '#fde68a', 'rgba(250,204,21,0.82)');
      }
      return;
    }

    // 23. 谢道韫：飞絮四影斩（4 道冰封虚影沿「×」字四条对角路径高速交叉斩击 + 冰封结晶爆裂）
    if (id === 'xiedaoyun') {
      const passes = [
        // 1) 左上 -> 右下
        { dly: 0.03, dur: 0.30, sx: -340, sy: -210, ex: 340, ey: 210, rot: 0.54, flipX: false },
        // 2) 右上 -> 左下（水平镜像保持虚影正立）
        { dly: 0.21, dur: 0.30, sx: 340, sy: -210, ex: -340, ey: 210, rot: -0.54, flipX: true },
        // 3) 左下 -> 右上
        { dly: 0.39, dur: 0.30, sx: -340, sy: 210, ex: 340, ey: -210, rot: -0.54, flipX: false },
        // 4) 右下 -> 左上（水平镜像保持虚影正立）
        { dly: 0.57, dur: 0.32, sx: 340, sy: 210, ex: -340, ey: -210, rot: 0.54, flipX: true },
      ];
      for (const ps of passes) {
        const pt = clamp01((p - ps.dly) / ps.dur);
        if (pt <= 0) continue;
        // 斩痕留影（构成清晰的「×」字冰晶剑痕）
        const trailAlpha = pt < 1 ? Math.sin(pt * Math.PI) * 0.92 : clamp01(1 - (p - (ps.dly + ps.dur)) / 0.32) * 0.65;
        if (trailAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = trailAlpha;
          ctx.strokeStyle = '#e0f2fe';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 18;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(dst.x + ps.sx * 0.68, dst.y + ps.sy * 0.68);
          ctx.lineTo(dst.x + ps.ex * 0.68, dst.y + ps.ey * 0.68);
          ctx.stroke();
          ctx.restore();
        }
        if (pt >= 1) continue;
        const ease = easeOutCubic(pt);
        const x = dst.x + ps.sx + (ps.ex - ps.sx) * ease;
        const y = dst.y + ps.sy + (ps.ey - ps.sy) * ease;
        const alpha = pt < 0.18 ? pt / 0.18 : (pt > 0.72 ? (1 - pt) / 0.28 : 1);
        const sw = 680;
        const sh = sw * (475 / 1024);
        this._drawSprite(ctx, im, x, y, sw, sh, { flipX: ps.flipX, rot: ps.rot, alpha });
        if (pt >= 0.36 && pt <= 0.78) {
          const bt = clamp01((pt - 0.36) / 0.42);
          this._drawShockwave(ctx, dst.x, dst.y, 35 + easeOutCubic(bt) * 190, (1 - bt) * 0.82, '#e0f2fe', 'rgba(56,189,248,0.88)');
        }
      }
      // 终结冰封晶环
      if (p >= 0.68) {
        const ft = clamp01((p - 0.68) / 0.32);
        this._drawShockwave(ctx, dst.x, dst.y, 48 + easeOutCubic(ft) * 265, (1 - ft) * 0.95, '#ffffff', 'rgba(103,232,249,0.92)');
      }
      return;
    }

    // 24. 班昭：汉书浑天（适配 885×905 青铜鎏金浑天仪居中旋展 + 星轨光束打击敌方 + 暖金回春光环）
    if (id === 'banzhao') {
      const fade = p > 0.82 ? clamp01((1 - p) / 0.18) : clamp01(p / 0.12);
      const enter = easeOutBack(clamp01(p / 0.30));
      const cx = (src.x + dst.x) * 0.5;
      const cy = dst.y - 34;
      const sz = 540 * Math.min(1.08, enter);
      this._drawSprite(ctx, im, cx, cy, sz, sz * (905 / 885), { rot: p * 0.72 * dir, alpha: fade });

      // 两道金色星轨射线从浑天仪射向敌方
      for (const hitAt of [0.34, 0.60]) {
        if (p >= hitAt) {
          const bt = clamp01((p - hitAt) / 0.32);
          ctx.save();
          ctx.globalAlpha = (1 - bt) * fade * 0.92;
          ctx.strokeStyle = '#fef08a';
          ctx.shadowColor = '#f59e0b';
          ctx.shadowBlur = 20;
          ctx.lineWidth = 10 * (1 - bt * 0.5);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(dst.x, dst.y);
          ctx.stroke();
          ctx.restore();
          this._drawShockwave(ctx, dst.x, dst.y, 45 + easeOutCubic(bt) * 235, (1 - bt) * fade, '#fde68a', 'rgba(245,158,11,0.85)');
        }
      }
      if (p >= 0.45) {
        const ht = clamp01((p - 0.45) / 0.45);
        this._drawShockwave(ctx, src.x, src.y, 40 + easeOutCubic(ht) * 175, (1 - ht) * fade * 0.78, '#5eead4', 'rgba(250,204,21,0.65)');
      }
      return;
    }

    // 25. 墨子：墨守玄盾（全游戏首个零主动伤害纯防反大招：在墨子自身位置轰然展开六边形金玉玄盾大阵！）
    if (id === 'mozi') {
      const fade = p > 0.82 ? clamp01((1 - p) / 0.18) : clamp01(p / 0.12);
      const enter = easeOutBack(clamp01(p / 0.32));
      const pulse = 1 + Math.sin(p * Math.PI * 4) * 0.035;
      const sx = src.x;
      const sy = src.y - 16;
      const sw = 540 * Math.min(1.08, enter) * pulse;
      const sh = sw * (859 / 960);
      this._drawSprite(ctx, im, sx, sy, sw, sh, { rot: p * 0.45 * dir, alpha: fade });
      // 双层玄玉反守震荡环在墨子周身展开
      for (const ringAt of [0.14, 0.44]) {
        if (p >= ringAt) {
          const rt = clamp01((p - ringAt) / 0.48);
          this._drawShockwave(ctx, sx, sy, 60 + easeOutCubic(rt) * 270, (1 - rt) * fade * 0.92, '#6ee7b7', 'rgba(250,204,21,0.85)');
        }
      }
      return;
    }

    // 26. 冒顿单于：鸣镝破阵（烈焰鸣镝主箭与赤金兽魂齐射贯空，两段爆发冲击波）
    if (id === 'modu') {
      const fade = p > 0.84 ? clamp01((1 - p) / 0.16) : clamp01(p / 0.10);
      const fly = easeOutCubic(clamp01((p - 0.04) / 0.66));
      const x = src.x + (dst.x - src.x) * (0.18 + fly * 0.82);
      const y = src.y - 16 + (dst.y - src.y) * fly;
      const ratio = (im && im.width) ? (im.height / im.width) : 0.52;
      const sw = 680 * (0.86 + fly * 0.18);
      const sh = sw * ratio;
      if (im) {
        this._drawSprite(ctx, im, x, y, sw, sh, { flipX: dir < 0, alpha: fade });
      }
      for (const hitAt of [0.34, 0.64]) {
        if (p >= hitAt) {
          const bt = clamp01((p - hitAt) / 0.34);
          this._drawShockwave(ctx, dst.x, dst.y, 45 + easeOutCubic(bt) * 245, (1 - bt) * fade, '#fca5a5', 'rgba(220,38,38,0.88)');
        }
      }
      return;
    }

    // 27. 蒙恬：筑城御胡（黑金重戈斩击与万里长城壁垒贴图宏大展开 + 坚韧金环）
    if (id === 'mengtian') {
      const fade = p > 0.84 ? clamp01((1 - p) / 0.16) : clamp01(p / 0.10);
      const enter = easeOutBack(clamp01(p / 0.32));
      const ratio = (im && im.width) ? (im.height / im.width) : 0.56;
      const cx = src.x + (dst.x - src.x) * 0.56;
      const cy = dst.y - 20;
      const sw = 720 * Math.min(1.06, enter);
      const sh = sw * ratio;
      if (im) {
        this._drawSprite(ctx, im, cx, cy, sw, sh, { flipX: dir < 0, alpha: fade });
      }
      if (p >= 0.24) {
        const bt = clamp01((p - 0.24) / 0.48);
        this._drawShockwave(ctx, dst.x, dst.y, 50 + easeOutCubic(bt) * 255, (1 - bt) * fade, '#fef08a', 'rgba(217,119,6,0.88)');
      }
      if (p >= 0.34) {
        const st = clamp01((p - 0.34) / 0.50);
        this._drawShockwave(ctx, src.x, src.y, 44 + easeOutCubic(st) * 210, (1 - st) * fade * 0.85, '#fde68a', 'rgba(56,189,248,0.65)');
      }
      return;
    }

    // 28. 邓绥：玉璧临朝（翡翠玉璧双段旋斩 + 夺取敌方增益金翠流光飞回）
    if (id === 'dengsui') {
      const fade = p > 0.84 ? clamp01((1 - p) / 0.16) : clamp01(p / 0.10);
      if (im) {
        const fly = easeOutCubic(clamp01((p - 0.04) / 0.60));
        const x = src.x + (dst.x + dir * 30 - src.x) * (0.16 + fly * 0.84);
        const y = dst.y - 14;
        const ratio = im.width ? (im.height / im.width) : 0.54;
        const sw = 840 * (0.86 + fly * 0.16);
        this._drawSprite(ctx, im, x, y, sw, sw * ratio, { flipX: dir < 0, alpha: fade });
      } else {
        // 双翡翠玉璧弧线飞旋打击
        const discs = [
          { dly: 0.03, dur: 0.46, arc: -95, r: 54 },
          { dly: 0.24, dur: 0.48, arc: 85, r: 62 },
        ];
        for (const ds of discs) {
          const dt = clamp01((p - ds.dly) / ds.dur);
          if (dt <= 0 || dt >= 1) continue;
          const ease = easeOutCubic(dt);
          const x = src.x + (dst.x - src.x) * ease;
          const y = dst.y - 10 + Math.sin(dt * Math.PI) * ds.arc;
          const al = fade * (dt > 0.80 ? (1 - dt) / 0.20 : 1);
          ctx.save();
          ctx.globalAlpha = al;
          ctx.translate(x, y);
          ctx.rotate(dt * Math.PI * 3.5 * dir);
          ctx.shadowColor = '#34d399';
          ctx.shadowBlur = 24;
          ctx.strokeStyle = '#6ee7b7';
          ctx.lineWidth = 16;
          ctx.beginPath();
          ctx.arc(0, 0, ds.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, ds.r + 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      for (const hitAt of [0.34, 0.58]) {
        if (p >= hitAt) {
          const bt = clamp01((p - hitAt) / 0.34);
          this._drawShockwave(ctx, dst.x, dst.y, 44 + easeOutCubic(bt) * 235, (1 - bt) * fade, '#6ee7b7', 'rgba(16,185,129,0.88)');
        }
      }
      // 夺取增益流光球自敌方飞回邓绥
      if (p > 0.48) {
        const gt = clamp01((p - 0.48) / 0.46);
        for (let k = 0; k < 2; k++) {
          const lt = clamp01(gt - k * 0.14);
          if (lt <= 0 || lt >= 1) continue;
          const ox = dst.x + (src.x - dst.x) * easeOutCubic(lt);
          const oy = dst.y - Math.sin(lt * Math.PI) * (120 + k * 45);
          ctx.save();
          ctx.globalAlpha = 0.9 * (1 - lt * 0.3);
          ctx.fillStyle = k === 0 ? '#fde047' : '#6ee7b7';
          ctx.shadowColor = '#34d399';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(ox, oy, 14 - k * 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      if (p > 0.72) {
        const st = clamp01((p - 0.72) / 0.28);
        this._drawShockwave(ctx, src.x, src.y, 40 + easeOutCubic(st) * 180, (1 - st) * fade * 0.9, '#fef08a', 'rgba(52,211,153,0.85)');
      }
      return;
    }

    // 29. 元宏：革故鼎新（3 拍破界裂碑：蓝金垂直空间裂缝撕裂 -> 顿帧破界贯入巨剑裂碑+碎石 -> 铭文流光倒卷晋阶）
    if (id === 'tuobahong') {
      const fade = p > 0.85 ? clamp01((1 - p) / 0.15) : clamp01(p / 0.06);
      // 第 1 拍：空间被一刀垂直撕开（蓝金裂缝骤扩）
      if (p < 0.42) {
        const rt = clamp01(p / 0.28);
        const wCrack = 4 + easeOutCubic(rt) * 44 * (p > 0.28 ? (1 - (p - 0.28) / 0.14) : 1);
        ctx.save();
        ctx.globalAlpha = fade * 0.92;
        const grad = ctx.createLinearGradient(dst.x - wCrack, 0, dst.x + wCrack, 0);
        grad.addColorStop(0, 'rgba(56,189,248,0)');
        grad.addColorStop(0.28, 'rgba(125,211,252,0.95)');
        grad.addColorStop(0.5, '#ffffff');
        grad.addColorStop(0.72, 'rgba(250,204,21,0.95)');
        grad.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(dst.x - wCrack, 0, wCrack * 2, H);
        ctx.restore();
      }
      // 第 2 拍：裂缝炸开，巨剑裂碑带着顿帧冲击破界显形
      if (p >= 0.20) {
        const gt = clamp01((p - 0.20) / 0.16);
        const hold = p >= 0.36 && p <= 0.56;
        const shakeX = hold ? Math.sin(p * 110) * 8 : 0;
        const ratio = (im && im.width) ? (im.height / im.width) : 1.32;
        const sw = 480 * (0.72 + 0.32 * easeOutBack(gt));
        const sh = sw * ratio;
        if (im) {
          this._drawSprite(ctx, im, dst.x + shakeX, dst.y - 28, sw, sh, { alpha: fade });
        }
      }
      if (p >= 0.32) {
        const bt = clamp01((p - 0.32) / 0.46);
        this._drawShockwave(ctx, dst.x, dst.y + 42, 56 + easeOutCubic(bt) * 310, (1 - bt) * fade, '#fde047', 'rgba(239,68,68,0.9)');
        this._drawShockwave(ctx, dst.x, dst.y + 10, 34 + easeOutCubic(bt) * 230, (1 - bt) * fade * 0.88, '#7dd3fc', 'rgba(56,189,248,0.85)');
      }
      // 第 3 拍：北魏石碑金色铭文流光倒卷回元宏完成变法进阶
      if (p >= 0.46) {
        const rt = clamp01((p - 0.46) / 0.46);
        for (let k = 0; k < 5; k++) {
          const lt = clamp01(rt - k * 0.08);
          if (lt <= 0 || lt >= 1) continue;
          const ox = dst.x + (src.x - dst.x) * easeOutCubic(lt);
          const oy = dst.y - Math.sin(lt * Math.PI) * (95 + k * 28) + (k - 2) * 14;
          ctx.save();
          ctx.globalAlpha = (1 - lt * 0.25) * fade;
          ctx.fillStyle = k % 2 === 0 ? '#fde047' : '#7dd3fc';
          ctx.shadowColor = '#f59e0b';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(ox, oy, 10 - k * 1.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (rt > 0.45) {
          const st = clamp01((rt - 0.45) / 0.55);
          this._drawShockwave(ctx, src.x, src.y, 44 + easeOutCubic(st) * 210, (1 - st) * fade * 0.92, '#fef08a', 'rgba(245,158,11,0.88)');
        }
      }
      return;
    }

    // 30. 郭嘉：遗计（3 拍八卦锁魂：四角黑铁链射出交叉锁敌 -> 锦囊透视压境炸裂+4 只高清鬼火黑鸦扑杀 -> 烙印寄生）
    if (id === 'guojia') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.08);
      const chainT = easeOutCubic(clamp01(p / 0.24));
      // 第 1 拍：四角暗黑锁链骤然交叉射出封锁敌方
      const corners = [
        { x: dst.x - 420, y: dst.y - 290 },
        { x: dst.x + 420, y: dst.y - 290 },
        { x: dst.x - 420, y: dst.y + 260 },
        { x: dst.x + 420, y: dst.y + 260 },
      ];
      ctx.save();
      ctx.globalAlpha = fade * (p > 0.72 ? (1 - (p - 0.72) / 0.28) : 0.88);
      ctx.strokeStyle = '#1e293b';
      ctx.shadowColor = '#2dd4bf';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 10;
      ctx.setLineDash([18, 10]);
      for (const c of corners) {
        const tx = c.x + (dst.x - c.x) * chainT;
        const ty = c.y + (dst.y - c.y) * chainT;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      ctx.restore();
      // 第 2 拍：八卦锦囊透视急旋压境破封炸裂
      if (p >= 0.14) {
        const lt = clamp01((p - 0.14) / 0.26);
        const bt = clamp01((p - 0.40) / 0.46);
        const scale = p < 0.40 ? (1.45 - 0.52 * easeInQuad(lt)) : (0.93 + 0.28 * easeOutCubic(bt));
        const rot = (p < 0.40 ? lt * 0.45 : 0.45 + bt * 0.25) * dir;
        const ratio = (im && im.width) ? (im.height / im.width) : 1.0;
        const sw = 560 * scale;
        if (im) this._drawSprite(ctx, im, dst.x, dst.y - 8, sw, sw * ratio, { rot, alpha: fade });
      }
      // 同步：4 只高清黑鸦鬼火 PNG 沿四条锁链路径高速俯冲撕咬
      const ravenIm = this._getAtkSprite('guojia');
      if (ravenIm && p >= 0.26) {
        const rRatio = ravenIm.height / (ravenIm.width || 1);
        for (let i = 0; i < 4; i++) {
          const rt = clamp01((p - (0.26 + i * 0.06)) / 0.34);
          if (rt <= 0 || rt >= 1) continue;
          const c = corners[i];
          const ease = easeOutCubic(rt);
          const rx = c.x + (dst.x - c.x) * (0.25 + ease * 0.95);
          const ry = c.y + (dst.y - c.y) * (0.25 + ease * 0.95);
          const rw = 240;
          const flipX = c.x > dst.x;
          const rot = Math.atan2(dst.y - c.y, Math.abs(dst.x - c.x)) * (flipX ? -1 : 1) * 0.65;
          const al = Math.sin(rt * Math.PI) * fade;
          this._drawSprite(ctx, ravenIm, rx, ry, rw, rw * rRatio, { flipX, rot, alpha: al });
        }
      }
      if (p >= 0.38) {
        const bt = clamp01((p - 0.38) / 0.48);
        this._drawShockwave(ctx, dst.x, dst.y, 48 + easeOutCubic(bt) * 295, (1 - bt) * fade, '#5eead4', 'rgba(13,148,136,0.92)');
        this._drawShockwave(ctx, dst.x, dst.y, 30 + easeOutCubic(bt) * 200, (1 - bt) * fade * 0.85, '#fca5a5', 'rgba(220,38,38,0.8)');
      }
      return;
    }

    // 31. 大禹：九州定鼎（3 拍沧龙掀海：脚下金色河图洛书漩涡吸扯 -> 沧龙托青铜巨鼎破水升腾前倾重镇 -> 碧蓝洪峰荡开）
    if (id === 'dayu') {
      const fade = p > 0.85 ? clamp01((1 - p) / 0.15) : clamp01(p / 0.08);
      // 第 1 拍：敌方脚下展开旋转的金色河图洛书星盘漩涡（双层透视椭圆急旋）
      const vt = easeOutCubic(clamp01(p / 0.30));
      ctx.save();
      ctx.globalAlpha = fade * 0.86;
      ctx.translate(dst.x, dst.y + 84);
      ctx.scale(1, 0.32);
      ctx.rotate(p * Math.PI * 3.2 * dir);
      ctx.strokeStyle = '#fde047';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 24;
      ctx.lineWidth = 7;
      ctx.setLineDash([28, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, 235 * vt, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 12;
      ctx.setLineDash([42, 22]);
      ctx.beginPath();
      ctx.arc(0, 0, 165 * vt, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // 第 2 拍：沧龙托青铜巨鼎从漩涡中破浪升腾 -> 最高点停顿前倾重镇
      const riseT = clamp01((p - 0.08) / 0.30);
      const slamT = clamp01((p - 0.38) / 0.14);
      const ratio = (im && im.width) ? (im.height / im.width) : 1.0;
      const sw = 590 * (0.64 + 0.42 * easeOutBack(riseT) + (slamT > 0 ? 0.08 * Math.sin(slamT * Math.PI) : 0));
      const sy = p < 0.38
        ? (dst.y + 210 - 255 * easeOutCubic(riseT))
        : (dst.y - 45 + 48 * easeInQuad(slamT));
      const rot = (p < 0.38 ? (1 - riseT) * -0.14 : Math.sin(slamT * Math.PI) * 0.10) * dir;
      if (im) {
        this._drawSprite(ctx, im, dst.x, sy, sw, sw * ratio, { flipX: dir < 0, rot, alpha: fade });
      }
      // 第 3 拍：镇鼎瞬间水金双环震波横扫
      if (p >= 0.44) {
        const bt = clamp01((p - 0.44) / 0.44);
        this._drawShockwave(ctx, dst.x, dst.y + 42, 56 + easeOutCubic(bt) * 320, (1 - bt) * fade, '#7dd3fc', 'rgba(2,132,199,0.92)');
        this._drawShockwave(ctx, dst.x, dst.y + 22, 38 + easeOutCubic(bt) * 240, (1 - bt) * fade * 0.88, '#fde047', 'rgba(217,119,6,0.88)');
      }
      return;
    }

    // 32. 宓妃：洛神赋（双镜跃鲤：左右双莲花水月古镜夹立敌侧 -> 晶蓝灵鲤自左镜破水跃出撞敌穿入右镜 -> 翻转自右镜折返穿回左镜二段连击 -> 银月回流预告下回合镜像重演）
    if (id === 'mifei') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.06);
      const mirrorIm = this._getSprite('mifei_mirror');
      const koiIm = this._getSprite('mifei_koi');

      if (mirrorIm && koiIm) {
        const lx = dst.x - 245;
        const rx = dst.x + 245;
        const my = dst.y - 10;
        const mRatio = mirrorIm.height / (mirrorIm.width || 1);
        const kRatio = koiIm.height / (koiIm.width || 1);
        const openT = easeOutBack(clamp01(p / 0.18));
        const closeFade = p > 0.84 ? clamp01((1 - p) / 0.16) : 1;
        const mw = 236 * Math.min(1.06, openT);
        const mh = mw * mRatio;

        // 1) 左右两面实景水月莲花古镜（左镜朝右、右镜水平镜像朝左，形成对称水月通道）
        const shimmer = 1 + Math.sin(p * Math.PI * 6) * 0.02;
        this._drawSprite(ctx, mirrorIm, lx, my, mw * shimmer, mh * shimmer, {
          flipX: false, alpha: fade * closeFade * 0.96,
        });
        this._drawSprite(ctx, mirrorIm, rx, my, mw * shimmer, mh * shimmer, {
          flipX: true, alpha: fade * closeFade * 0.96,
        });

        // 2) 晶蓝灵鲤在双镜水面之间来回穿梭跃击（精确裁剪在双镜口之间，呈现“破镜而出、入镜而逝”的空间穿越感）
        ctx.save();
        ctx.beginPath();
        ctx.rect(lx + 10, 0, (rx - lx) - 20, H);
        ctx.clip();

        // 第一段跃击：左镜 -> 跃弧撞击敌方 -> 潜入右镜（0.14 -> 0.52）
        if (p >= 0.14 && p <= 0.54) {
          const t1 = clamp01((p - 0.14) / 0.38);
          const ease1 = t1 < 0.5 ? 2 * t1 * t1 : 1 - Math.pow(-2 * t1 + 2, 2) / 2;
          const kx = (lx - 95) + ((rx + 95) - (lx - 95)) * ease1;
          const ky = my - 12 - Math.sin(t1 * Math.PI) * 84;
          const kw = 385 * (0.92 + 0.16 * Math.sin(t1 * Math.PI));
          const rot1 = -0.10 + t1 * 0.50;
          const al1 = (t1 < 0.10 ? t1 / 0.10 : (t1 > 0.88 ? (1 - t1) / 0.12 : 1)) * fade;
          this._drawSprite(ctx, koiIm, kx, ky, kw, kw * kRatio, {
            flipX: false, rot: rot1, alpha: al1,
          });
        }

        // 第二段折返：右镜水平镜像跃出 -> 反向弧线重撞敌方 -> 潜回左镜（0.44 -> 0.84）
        if (p >= 0.44 && p <= 0.86) {
          const t2 = clamp01((p - 0.44) / 0.40);
          const ease2 = t2 < 0.5 ? 2 * t2 * t2 : 1 - Math.pow(-2 * t2 + 2, 2) / 2;
          const kx = (rx + 95) + ((lx - 95) - (rx + 95)) * ease2;
          const ky = my + 24 - Math.sin(t2 * Math.PI) * 62;
          const kw = 405 * (0.94 + 0.16 * Math.sin(t2 * Math.PI));
          const rot2 = 0.10 - t2 * 0.50;
          const al2 = (t2 < 0.10 ? t2 / 0.10 : (t2 > 0.88 ? (1 - t2) / 0.12 : 1)) * fade;
          this._drawSprite(ctx, koiIm, kx, ky, kw, kw * kRatio, {
            flipX: true, rot: rot2, alpha: al2,
          });
        }
        ctx.restore();

        // 镜面破水/入水涟漪波纹
        for (const rip of [
          { x: lx + 16, at: 0.16 },
          { x: rx - 16, at: 0.44 },
          { x: rx - 16, at: 0.48 },
          { x: lx + 16, at: 0.74 },
        ]) {
          if (p >= rip.at) {
            const rt = clamp01((p - rip.at) / 0.24);
            if (rt < 1) {
              this._drawShockwave(ctx, rip.x, my, 24 + easeOutCubic(rt) * 115, (1 - rt) * fade * 0.88, '#a5f3fc', 'rgba(56,189,248,0.85)');
            }
          }
        }
      } else if (im) {
        const ratio = im.width ? (im.height / im.width) : 0.74;
        const sw = 760 * (0.5 + 0.55 * easeOutBack(clamp01(p / 0.34)));
        this._drawSprite(ctx, im, dst.x, dst.y - 8, sw, sw * ratio, { flipX: dir < 0, alpha: fade });
      }

      // 两段灵鲤贯敌命中水月震波
      for (const hitAt of [0.30, 0.62]) {
        if (p >= hitAt) {
          const bt = clamp01((p - hitAt) / 0.34);
          this._drawShockwave(ctx, dst.x, dst.y, 46 + easeOutCubic(bt) * 285, (1 - bt) * fade * 0.95, '#a5f3fc', 'rgba(244,114,182,0.85)');
          this._drawShockwave(ctx, dst.x, dst.y, 28 + easeOutCubic(bt) * 195, (1 - bt) * fade * 0.88, '#e0f2fe', 'rgba(56,189,248,0.82)');
        }
      }

      // 飘落莲瓣微光
      ctx.save();
      ctx.globalAlpha = fade * 0.82;
      for (let i = 0; i < 16; i++) {
        const ang = i * 0.85 + p * 2.6 * dir;
        const rad = 95 + (i % 4) * 58 + easeOutCubic(p) * 75;
        const px = dst.x + Math.cos(ang) * rad;
        const py = dst.y + Math.sin(ang) * rad * 0.62;
        ctx.fillStyle = i % 2 === 0 ? '#fbcfe8' : '#a5f3fc';
        ctx.beginPath();
        ctx.ellipse(px, py, 7.5, 3.6, ang + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 第 3 拍：银月流光自敌方回卷至宓妃，预告下回合 100% 镜像重演
      if (p >= 0.58) {
        const rt = clamp01((p - 0.58) / 0.38);
        for (let k = 0; k < 3; k++) {
          const lt = clamp01(rt - k * 0.10);
          if (lt <= 0 || lt >= 1) continue;
          const ox = dst.x + (src.x - dst.x) * easeOutCubic(lt);
          const oy = dst.y - Math.sin(lt * Math.PI) * (90 + k * 34);
          ctx.save();
          ctx.globalAlpha = (1 - lt * 0.25) * fade;
          ctx.fillStyle = k === 1 ? '#fbcfe8' : '#7dd3fc';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(ox, oy, 10 - k * 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      return;
    }

    // 33. 上官婉儿：诏书宣判（3 拍展卷清算：赤红录卷流光自敌抽离汇入 -> 玉玺高空纵深俯冲顿帧狠盖 -> 斜贯全屏炽金大红批斩裂）
    if (id === 'shangguan') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.08);
      // 第 1 拍：赤红罪状流光从敌方倒抽汇聚至卷轴中心
      if (p < 0.38) {
        const st = clamp01(p / 0.34);
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + st * 2.2;
          const r = 240 * (1 - easeOutCubic(st));
          const ox = dst.x + Math.cos(ang) * r;
          const oy = dst.y + Math.sin(ang) * r * 0.72;
          ctx.save();
          ctx.globalAlpha = fade * (1 - st * 0.3);
          ctx.fillStyle = k % 2 === 0 ? '#f43f5e' : '#fde047';
          ctx.shadowColor = '#dc2626';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(ox, oy, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      // 第 2 拍：玉玺高空纵深俯冲（1.78 -> 1.00）+ 0.12s 震撼顿帧盖印
      const slamT = clamp01((p - 0.14) / 0.24);
      const scale = p < 0.14
        ? (0.68 + 1.10 * easeOutCubic(p / 0.14))
        : (1.78 - 0.78 * easeInQuad(slamT));
      const holdShake = (p >= 0.38 && p <= 0.50) ? Math.sin(p * 120) * 7 : 0;
      const ratio = (im && im.width) ? (im.height / im.width) : 1.0;
      const sw = 590 * scale;
      if (im) {
        this._drawSprite(ctx, im, dst.x + holdShake, dst.y - 10, sw, sw * ratio, { alpha: fade });
      }
      // 第 3 拍：盖印后以高清朱砂金墨大笔锋斜贯劈斩敌方完成清算
      if (p >= 0.42 && p <= 0.86) {
        const ct = clamp01((p - 0.42) / 0.24);
        const cal = p > 0.68 ? clamp01((0.86 - p) / 0.18) : 1;
        const brushIm = this._getAtkSprite('shangguan');
        if (brushIm) {
          const bRatio = brushIm.height / (brushIm.width || 1);
          const bw = 640 * (0.72 + 0.38 * easeOutCubic(ct));
          const bx = dst.x + (-70 + 110 * easeOutCubic(ct)) * dir;
          const by = dst.y - 34 + 44 * easeOutCubic(ct);
          this._drawSprite(ctx, brushIm, bx, by, bw, bw * bRatio, {
            flipX: dir < 0, rot: -0.06 * dir, alpha: cal * fade * 0.96,
          });
        }
      }
      if (p >= 0.38) {
        const bt = clamp01((p - 0.38) / 0.46);
        this._drawShockwave(ctx, dst.x, dst.y, 52 + easeOutCubic(bt) * 305, (1 - bt) * fade, '#fb7185', 'rgba(245,158,11,0.92)');
        this._drawShockwave(ctx, dst.x, dst.y, 34 + easeOutCubic(bt) * 210, (1 - bt) * fade * 0.88, '#fef08a', 'rgba(225,29,72,0.88)');
      }
      return;
    }

    // 34. 王昭君：昭君出塞（2 拍狂奏万雁齐射：起手昭君周身骤展旋转琵琶雪阵 -> 高清霜雪灵雁群铺天盖地高低错落穿射敌方！）
    if (id === 'wangzhaojun') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.08);
      // 第 1 拍：琵琶雪花法阵在王昭君身侧骤然展开高速旋转（不再呆板放中场慢转）
      const arrEnter = easeOutBack(clamp01(p / 0.24));
      const arrFade = p > 0.72 ? clamp01((0.88 - p) / 0.16) : 1;
      const ratio = (im && im.width) ? (im.height / im.width) : 1.0;
      const sw = 440 * Math.min(1.06, arrEnter);
      if (im && arrFade > 0.02) {
        this._drawSprite(ctx, im, src.x + dir * 48, src.y - 12, sw, sw * ratio, {
          rot: p * 1.4 * dir, alpha: fade * arrFade * 0.92,
        });
      }
      // 第 2 拍：从乐阵呼啸射出 6 只高清霜雪灵雁（高低错落、弧线交错、逐只贯穿敌方！）
      const gooseIm = this._getAtkSprite('wangzhaojun');
      const flock = [
        { dly: 0.10, dur: 0.42, sy: -155, ey: -32, arc: -55, w: 280 },
        { dly: 0.17, dur: 0.40, sy: 65, ey: 18, arc: 48, w: 260 },
        { dly: 0.24, dur: 0.42, sy: -45, ey: -4, arc: -24, w: 320 },
        { dly: 0.31, dur: 0.40, sy: -215, ey: 24, arc: -42, w: 270 },
        { dly: 0.38, dur: 0.42, sy: 120, ey: -40, arc: 62, w: 285 },
        { dly: 0.45, dur: 0.44, sy: -20, ey: 0, arc: 0, w: 365 },
      ];
      if (gooseIm) {
        const gRatio = gooseIm.height / (gooseIm.width || 1);
        for (const g of flock) {
          const gt = clamp01((p - g.dly) / g.dur);
          if (gt <= 0 || gt >= 1) continue;
          const ease = easeOutCubic(gt);
          const gx = src.x + (dst.x + dir * 165 - src.x) * ease;
          const gy = (src.y + g.sy) + ((dst.y + g.ey) - (src.y + g.sy)) * ease + Math.sin(gt * Math.PI) * g.arc;
          const rot = Math.atan2((dst.y + g.ey) - (src.y + g.sy), Math.abs(dst.x - src.x)) * dir * 0.55;
          const al = (gt < 0.14 ? gt / 0.14 : (gt > 0.78 ? (1 - gt) / 0.22 : 1)) * fade;
          this._drawSprite(ctx, gooseIm, gx, gy, g.w, g.w * gRatio, { flipX: flip, rot, alpha: al });
        }
      }
      // 漫天飞雪微光 + 多拍命中金红音律震波
      ctx.save();
      ctx.globalAlpha = fade * 0.75;
      ctx.fillStyle = '#fff8eb';
      for (let i = 0; i < 20; i++) {
        const sx = ((i * 97 + p * 320 * dir) % W + W) % W;
        const sy = ((i * 53 + p * (220 + (i % 4) * 55)) % H);
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5 + (i % 3) * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      for (const hitAt of [0.34, 0.52, 0.68]) {
        if (p >= hitAt) {
          const bt = clamp01((p - hitAt) / 0.34);
          this._drawShockwave(ctx, dst.x, dst.y, 44 + easeOutCubic(bt) * 265, (1 - bt) * fade, '#fde68a', 'rgba(251,113,133,0.82)');
        }
      }
      return;
    }

    // 35. 花木兰：策勋十二转（冷银霜月在敌后升起 -> 双银兔绕月交叉冲刺 -> 寒月刀光劈裂满月，触发先登追加逆向二段斩！）
    if (id === 'huamulan') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.06);
      const hareIm = this._getAtkSprite('huamulan_hare');
      const hasBonus = !!(this._extra && this._extra.mulanFirstStrike) || (this._hitCount >= 2);

      // 第 1 拍：敌方身后骤然升起冷银霜月冰纹阵（劈裂前完整、0.48 后左右裂开飘散！）
      if (im) {
        const riseT = easeOutBack(clamp01(p / 0.24));
        const sz = 510 * Math.min(1.06, riseT);
        const my = dst.y - 22 + (1 - clamp01(p / 0.22)) * 90;
        if (p < 0.48) {
          this._drawSprite(ctx, im, dst.x, my, sz, sz, { rot: p * 0.35 * dir, alpha: fade * 0.94 });
        } else {
          // 满月被一刀居中斜劈成左右两半滑开！
          const splitT = easeOutCubic(clamp01((p - 0.48) / 0.38));
          const sep = splitT * 78;
          const alSplit = fade * (1 - splitT * 0.65);
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, dst.x, H);
          ctx.clip();
          this._drawSprite(ctx, im, dst.x - sep, my - sep * 0.32, sz, sz, { rot: (0.48 * 0.35 - splitT * 0.16) * dir, alpha: alSplit });
          ctx.restore();
          ctx.save();
          ctx.beginPath();
          ctx.rect(dst.x, 0, W - dst.x, H);
          ctx.clip();
          this._drawSprite(ctx, im, dst.x + sep, my + sep * 0.32, sz, sz, { rot: (0.48 * 0.35 + splitT * 0.16) * dir, alpha: alSplit });
          ctx.restore();
        }
      }

      // 第 2 拍：两只独立银白月兔绕月高速交叉冲刺锁敌
      if (hareIm) {
        const hRatio = hareIm.height / (hareIm.width || 1);
        const passes = [
          { dly: 0.12, dur: 0.38, sx: -370, sy: -150, ex: 340, ey: 120, flipX: false, rot: 0.26, w: 310 },
          { dly: 0.24, dur: 0.38, sx: 370, sy: -135, ex: -340, ey: 135, flipX: true, rot: -0.26, w: 310 },
        ];
        for (const ps of passes) {
          const ht = clamp01((p - ps.dly) / ps.dur);
          if (ht <= 0 || ht >= 1) continue;
          const ease = easeOutCubic(ht);
          const hx = dst.x + ps.sx + (ps.ex - ps.sx) * ease;
          const hy = dst.y + ps.sy + (ps.ey - ps.sy) * ease - Math.sin(ht * Math.PI) * 34;
          const al = Math.sin(ht * Math.PI) * fade * 0.96;
          this._drawSprite(ctx, hareIm, hx, hy, ps.w, ps.w * hRatio, { flipX: ps.flipX, rot: ps.rot, alpha: al });
        }
      }

      // 第 3 拍：雪白寒月巨刃斜劈满月（若触发先登，追加第二道逆向金银大回斩！）
      const cleaves = hasBonus
        ? [
          { at: 0.44, sx: -310 * dir, sy: -230, ex: 310 * dir, ey: 230, col: '#e0f2fe', glow: '#38bdf8' },
          { at: 0.64, sx: 310 * dir, sy: -220, ex: -310 * dir, ey: 220, col: '#fef08a', glow: '#60a5fa' },
        ]
        : [{ at: 0.44, sx: -310 * dir, sy: -230, ex: 310 * dir, ey: 230, col: '#e0f2fe', glow: '#38bdf8' }];
      for (const cl of cleaves) {
        if (p >= cl.at && p <= cl.at + 0.34) {
          const ct = clamp01((p - cl.at) / 0.16);
          const outA = p > cl.at + 0.16 ? clamp01((cl.at + 0.34 - p) / 0.18) : 1;
          ctx.save();
          ctx.globalAlpha = outA * fade;
          ctx.strokeStyle = cl.col;
          ctx.shadowColor = cl.glow;
          ctx.shadowBlur = 32;
          ctx.lineWidth = 22 * (1 - ct * 0.2);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(dst.x + cl.sx, dst.y + cl.sy);
          ctx.lineTo(dst.x + cl.sx + (cl.ex - cl.sx) * easeOutCubic(ct), dst.y + cl.sy + (cl.ey - cl.sy) * easeOutCubic(ct));
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 7;
          ctx.stroke();
          ctx.restore();
          const bt = clamp01((p - cl.at) / 0.34);
          this._drawShockwave(ctx, dst.x, dst.y, 48 + easeOutCubic(bt) * 305, (1 - bt) * fade, cl.col, cl.glow);
        }
      }
      return;
    }

    // 36. 王莽：篡位称帝（先展青铜篡印夺取敌方绝招 -> 直接无缝播放敌方大招特效反砸回去！内战/预览则为四向鎏金骨蛇合围噬咬）
    if (id === 'wangmang') {
      const stolenId = this._extra && this._extra.stolenFromId;
      if (stolenId && stolenId !== 'wangmang') {
        if(this._extra.matchedTimeline){
          const before=this._extra;
          this._extra={...before,skinId:before.stolenSkinId};
          try { this._renderEffect(ctx,stolenId,p,src,dst,dir) } finally { this._extra=before }
          return;
        }
        // 第 1 拍（0~0.26）：青铜古鼎篡印骤闪 + 金色篡位锁链从敌方扯出绝招核心
        if (p < 0.28) {
          const st = clamp01(p / 0.22);
          const outA = p > 0.20 ? clamp01((0.28 - p) / 0.08) : 1;
          const cx = (src.x + dst.x) * 0.5;
          const sz = 440 * easeOutBack(st);
          if (im) this._drawSprite(ctx, im, cx, dst.y - 20, sz, sz, { rot: st * 0.6 * dir, alpha: outA * 0.94 });
          this._drawShockwave(ctx, cx, dst.y - 20, 44 + st * 260, (1 - st) * 0.95, '#fde047', 'rgba(217,119,6,0.9)');
        }
        // 第 2 拍（0.18~1.00）：以彼之道还施彼身——直接播放被窃取的敌方原版/金皮大招特效！
        if (p >= 0.18) {
          const subP = clamp01((p - 0.18) / 0.82);
          const prevExtra = this._extra;
          this._extra = { skinId: prevExtra.stolenSkinId || 'default' };
          this._renderEffect(ctx, stolenId, subP, src, dst, dir);
          this._extra = prevExtra;
        }
        return;
      }

      // 预览或王莽内战：青铜古鼎居中震慑 + 4 条鎏金骸骨巨蛇头从四角合围破空噬咬！
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.08);
      const skullIm = this._getAtkSprite('wangmang_skull');
      if (im) {
        const enter = easeOutBack(clamp01(p / 0.26));
        const sz = 440 * Math.min(1.06, enter);
        this._drawSprite(ctx, im, dst.x, dst.y - 14, sz, sz, { alpha: fade * 0.72 });
      }
      if (skullIm) {
        const kRatio = skullIm.height / (skullIm.width || 1);
        const bites = [
          { dly: 0.12, sx: -330, sy: 150, ex: -20, ey: 10, flipX: false, rot: -0.22 },
          { dly: 0.22, sx: 330, sy: 150, ex: 20, ey: 10, flipX: true, rot: 0.22 },
          { dly: 0.34, sx: -310, sy: -175, ex: -12, ey: -14, flipX: false, rot: 0.28 },
          { dly: 0.44, sx: 310, sy: -175, ex: 12, ey: -14, flipX: true, rot: -0.28 },
        ];
        for (const b of bites) {
          const bt = clamp01((p - b.dly) / 0.44);
          if (bt <= 0 || bt >= 1) continue;
          const ease = easeOutCubic(bt);
          const bx = dst.x + b.sx + (b.ex - b.sx) * ease;
          const by = dst.y + b.sy + (b.ey - b.sy) * ease;
          const bw = 390 * (0.78 + 0.30 * ease);
          const al = (bt < 0.18 ? bt / 0.18 : (bt > 0.76 ? (1 - bt) / 0.24 : 1)) * fade;
          this._drawSprite(ctx, skullIm, bx, by, bw, bw * kRatio, { flipX: b.flipX, rot: b.rot, alpha: al });
        }
      }
      if (p >= 0.36) {
        const bt = clamp01((p - 0.36) / 0.50);
        this._drawShockwave(ctx, dst.x, dst.y, 52 + easeOutCubic(bt) * 290, (1 - bt) * fade, '#fde047', 'rgba(217,119,6,0.90)');
      }
      return;
    }

    // 37. 妺喜：倾城裂帛（红蓝双帛太极漩涡：红→蓝先在敌身炸裂撕碎能量再卷蓝风回身蜕变；蓝→红反转重击染红能量槽再卷红暴返绯！）
    if (id === 'moxi') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.06);
      const toRed = this._extra && this._extra.moxiTransformTo === 'red';
      const spinSign = toRed ? -1 : 1;

      // 第 1 拍（0.00 -> 0.58）：红蓝双帛漩涡在敌方身前急旋膨胀撕裂爆碎
      if (im && p <= 0.68) {
        const t1 = clamp01(p / 0.34);
        const out1 = p > 0.50 ? clamp01((0.68 - p) / 0.18) : 1;
        const sz1 = 620 * (0.48 + 0.62 * easeOutBack(t1));
        this._drawSprite(ctx, im, dst.x, dst.y - 6, sz1, sz1, {
          rot: p * Math.PI * 2.1 * spinSign * dir,
          alpha: fade * out1 * 0.96,
        });
      }
      if (p >= 0.26) {
        const bt = clamp01((p - 0.26) / 0.44);
        this._drawShockwave(ctx, dst.x, dst.y, 50 + easeOutCubic(bt) * 305, (1 - bt) * fade, toRed ? '#60a5fa' : '#f43f5e', toRed ? 'rgba(37,99,235,0.88)' : 'rgba(225,29,72,0.90)');
        this._drawShockwave(ctx, dst.x, dst.y, 34 + easeOutCubic(bt) * 220, (1 - bt) * fade * 0.88, toRed ? '#fb7185' : '#38bdf8', toRed ? 'rgba(244,63,94,0.85)' : 'rgba(14,165,233,0.88)');
      }

      // 第 2 拍（0.48 -> 1.00）：双帛漩涡化作流光回卷至妺喜本体，完成红 ↔ 蓝华丽变身！
      if (im && p >= 0.48) {
        const t2 = clamp01((p - 0.48) / 0.44);
        const vx = dst.x + (src.x - dst.x) * easeOutCubic(Math.min(1, t2 * 1.35));
        const vy = dst.y - Math.sin(Math.min(1, t2 * 1.35) * Math.PI) * 85;
        const sz2 = 520 * (0.65 + 0.45 * Math.sin(t2 * Math.PI));
        this._drawSprite(ctx, im, vx, vy, sz2, sz2, {
          rot: (p * Math.PI * 3.0) * spinSign * dir,
          alpha: fade * (t2 < 0.2 ? t2 / 0.2 : 1) * 0.94,
        });
        if (p >= 0.68) {
          const st = clamp01((p - 0.68) / 0.32);
          this._drawShockwave(ctx, src.x, src.y, 44 + easeOutCubic(st) * 245, (1 - st) * fade * 0.95, toRed ? '#fb7185' : '#60a5fa', toRed ? 'rgba(225,29,72,0.92)' : 'rgba(56,189,248,0.92)');
        }
      }
      return;
    }

    // 38. 苏轼：定风波（本体化作墨影消散 -> 全场横贯拔起大片水墨翠竹林 -> 斗笠黑影自苏轼位一路踏竹高速五连穿梭、每蹬竹爆风环飞叶与三层墨影拖尾 -> 悬空正上方骤然俯冲垂直重斩！）
    if (id === 'sushi') {
      const fade = p > 0.90 ? clamp01((1 - p) / 0.10) : clamp01(p / 0.05);
      const shadowIm = this._getAtkSprite('sushi_shadow');
      const slashIm = this._getAtkSprite('sushi');
      const boosted = !!(this._extra && this._extra.sushiBoosted);

      // 舞台氛围压暗与水墨雨雾（若身轻放晴，0.78 后雨散天明）
      const rainFade = boosted && p > 0.78 ? clamp01((0.88 - p) / 0.10) : fade;
      if (rainFade > 0.02) {
        ctx.save();
        ctx.fillStyle = `rgba(6, 16, 20, ${0.34 * rainFade})`;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = rainFade * 0.46;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        for (let i = 0; i < 42; i++) {
          // P2 时 dir = -1 会让取模结果为负，须先归正到 [0, W+220) 再平移，否则雨丝会跑到屏幕外、右侧雨幕变稀
          const rx = (((i * 71 + p * 740 * dir) % (W + 220)) + (W + 220)) % (W + 220) - 110;
          const ry = ((i * 43 + p * 1240) % (H + 180)) - 90;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 34 * dir, ry + 84);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 第 0 拍（0.00 -> 0.22）：苏轼本体所在位置骤然化作一团水墨青烟！
      if (p <= 0.24) {
        const vt = clamp01(p / 0.24);
        this._drawShockwave(ctx, src.x, src.y, 26 + easeOutCubic(vt) * 165, (1 - vt) * 0.95, '#6ee7b7', 'rgba(15, 23, 42, 0.92)');
        this._drawShockwave(ctx, src.x, src.y, 16 + easeOutCubic(vt) * 115, (1 - vt) * 0.85, '#cbd5e1', 'rgba(16, 185, 129, 0.75)');
      }

      // 第 1 拍（0.02 -> 0.94）：一整片横贯全场的纵深翠竹林错落拔地而起！
      const span = dst.x - src.x;
      const groves = [
        { x: src.x + span * 0.12, sc: 0.74, yOff: 22, delay: 0.00, flipX: false, al: 0.56 },
        { x: src.x + span * 0.36, sc: 0.88, yOff: 12, delay: 0.02, flipX: true,  al: 0.72 },
        { x: src.x + span * 0.62, sc: 0.96, yOff: 4,  delay: 0.04, flipX: false, al: 0.82 },
        { x: src.x + span * 0.85, sc: 0.82, yOff: 18, delay: 0.05, flipX: true,  al: 0.68 },
        { x: dst.x,               sc: 1.04, yOff: 0,  delay: 0.06, flipX: flip,  al: 0.95 },
        { x: dst.x + 150 * dir,   sc: 0.86, yOff: 14, delay: 0.07, flipX: !flip, al: 0.74 },
      ];
      if (im) {
        const bRatio = im.height / (im.width || 1);
        const baseW = 355;
        const baseY = dst.y + 188;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, dst.y + 178);
        ctx.clip();
        for (const g of groves) {
          const rise = easeOutCubic(clamp01((p - g.delay) / 0.18));
          if (rise <= 0.01) continue;
          const bw = baseW * g.sc;
          const bh = bw * bRatio;
          const curY = baseY + g.yOff - (bh * 0.56) * rise;
          // 轻微风摆
          const sway = Math.sin(p * 14 + g.x * 0.01) * 0.018;
          this._drawSprite(ctx, im, g.x, curY, bw, bh, {
            flipX: g.flipX,
            rot: sway,
            alpha: fade * g.al,
          });
        }
        ctx.restore();
      }

      // 第 2 拍（0.08 -> 0.70）：斗笠黑影从苏轼原位出发，在竹林间一路高速五连踏竹穿梭！
      const hops = [
        { t0: 0.08, t1: 0.21, x0: src.x,               y0: src.y - 10,  x1: src.x + span * 0.34, y1: dst.y - 75,  arc: -95, flipX: dir < 0 },
        { t0: 0.21, t1: 0.34, x0: src.x + span * 0.34, y0: dst.y - 75,  x1: src.x + span * 0.64, y1: dst.y - 135, arc: -90, flipX: dir < 0 },
        { t0: 0.34, t1: 0.46, x0: src.x + span * 0.64, y0: dst.y - 135, x1: src.x + span * 0.88, y1: dst.y - 55,  arc: -65, flipX: dir < 0 },
        { t0: 0.46, t1: 0.58, x0: src.x + span * 0.88, y0: dst.y - 55,  x1: dst.x + 145 * dir,   y1: dst.y - 155, arc: -85, flipX: dir < 0 },
        { t0: 0.58, t1: 0.70, x0: dst.x + 145 * dir,   y0: dst.y - 155, x1: dst.x,               y1: dst.y - 265, arc: -60, flipX: dir > 0 },
      ];
      const evalHop = (h, t) => {
        const ct = clamp01(t);
        const e = easeOutCubic(ct);
        return {
          x: h.x0 + (h.x1 - h.x0) * e,
          y: h.y0 + (h.y1 - h.y0) * e + Math.sin(ct * Math.PI) * h.arc,
        };
      };

      // 绘制高速墨影穿梭轨迹弧线 + 每次踏竹蹬点风环 & 惊飞竹叶！
      ctx.save();
      for (const h of hops) {
        if (p < h.t0) continue;
        const localT = clamp01((p - h.t0) / (h.t1 - h.t0));
        const trailFade = p > h.t1 ? clamp01(1 - (p - h.t1) / 0.22) : 1;
        if (trailFade > 0.02) {
          ctx.beginPath();
          const steps = 10;
          for (let s = 0; s <= steps; s++) {
            const pt = evalHop(h, (s / steps) * localT);
            if (s === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.strokeStyle = `rgba(110, 231, 183, ${0.42 * trailFade * fade})`;
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.strokeStyle = `rgba(15, 23, 42, ${0.58 * trailFade * fade})`;
          ctx.lineWidth = 14;
          ctx.stroke();
        }
        // 踏竹蹬点白色轻功气环 + 飞散翠竹叶
        if (p >= h.t0 && p <= h.t0 + 0.24) {
          const kt = clamp01((p - h.t0) / 0.24);
          this._drawShockwave(ctx, h.x0, h.y0 + 18, 18 + easeOutCubic(kt) * 105, (1 - kt) * fade * 0.90, '#a7f3d0', 'rgba(16,185,129,0.82)');
          for (let li = 0; li < 6; li++) {
            const ang = (li / 6) * Math.PI * 2 + h.t0 * 17;
            const dist = 16 + easeOutCubic(kt) * (72 + (li % 3) * 26);
            const lx = h.x0 + Math.cos(ang) * dist;
            const ly = h.y0 + 14 + Math.sin(ang) * dist * 0.65 - kt * 18;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(ang + kt * 3.2);
            ctx.fillStyle = li % 2 === 0 ? `rgba(52, 211, 153, ${(1 - kt) * fade * 0.92})` : `rgba(16, 185, 129, ${(1 - kt) * fade * 0.85})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, 12, 3.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      ctx.restore();

      // 斗笠蓑衣水墨黑影本体 + 三重墨影残像 + 俯冲落地重斩
      if (shadowIm && p >= 0.08 && p <= 0.88) {
        const sRatio = shadowIm.height / (shadowIm.width || 1);
        const sw = 265;
        let sx = dst.x;
        let sy = dst.y - 265;
        let sFlip = flip;
        let sRot = 0;
        let sAlpha = fade;

        if (p < 0.70) {
          for (const h of hops) {
            if (p >= h.t0 && p <= h.t1) {
              const ht = clamp01((p - h.t0) / (h.t1 - h.t0));
              const pos = evalHop(h, ht);
              sx = pos.x; sy = pos.y;
              sFlip = h.flipX;
              sRot = (h.flipX ? -1 : 1) * (-0.22 + ht * 0.30);
              // 三重水墨轻功残影
              for (let ghost = 3; ghost >= 1; ghost--) {
                const gt = ht - ghost * 0.14;
                if (gt <= 0) continue;
                const gp = evalHop(h, gt);
                this._drawSprite(ctx, shadowIm, gp.x, gp.y, sw * (1 - ghost * 0.06), sw * (1 - ghost * 0.06) * sRatio, {
                  flipX: sFlip,
                  rot: sRot,
                  alpha: fade * (0.42 - ghost * 0.10),
                });
              }
              break;
            }
          }
        } else if (p < 0.74) {
          // 敌方正上方高空悬停蓄势 + 寒芒一闪！
          sx = dst.x;
          sy = dst.y - 268;
          sFlip = flip;
          sRot = -0.15 * dir;
          const glt = clamp01((p - 0.70) / 0.04);
          this._drawShockwave(ctx, sx, sy + 10, 12 + glt * 88, (1 - glt * 0.5) * fade, '#ffffff', 'rgba(110, 231, 183, 0.95)');
        } else {
          // 第 3 拍（0.74 -> 0.88）：如苍鹰搏兔自敌方头顶垂直极速俯冲重斩！
          const pt = clamp01((p - 0.74) / 0.10);
          sx = dst.x;
          sy = (dst.y - 268) + 295 * easeInQuad(pt);
          sFlip = flip;
          sRot = 0.62 * dir;
          sAlpha = fade * (p > 0.82 ? clamp01((0.88 - p) / 0.06) : 1);
          // 俯冲残影柱
          for (let g = 1; g <= 2; g++) {
            this._drawSprite(ctx, shadowIm, sx, sy - g * 58, sw * 0.94, sw * 0.94 * sRatio, {
              flipX: sFlip, rot: sRot, alpha: sAlpha * (0.34 - g * 0.10),
            });
          }
        }
        this._drawSprite(ctx, shadowIm, sx, sy, sw, sw * sRatio, { flipX: sFlip, rot: sRot, alpha: sAlpha });
      }

      // 终结头顶垂直重斩（巨幅光刃劈落 + 青墨竹叶斩弧 + 飞溅竹叶暴！）
      if (p >= 0.74) {
        const ct = clamp01((p - 0.74) / 0.24);
        // 贯天垂直白绿斩击刀光柱
        ctx.save();
        const beamAl = fade * (ct > 0.55 ? clamp01((1 - ct) / 0.45) : 1);
        const grad = ctx.createLinearGradient(dst.x - 36, 0, dst.x + 36, 0);
        grad.addColorStop(0, 'rgba(16,185,129,0)');
        grad.addColorStop(0.32, `rgba(52,211,153,${0.72 * beamAl})`);
        grad.addColorStop(0.5, `rgba(255,255,255,${0.98 * beamAl})`);
        grad.addColorStop(0.68, `rgba(52,211,153,${0.72 * beamAl})`);
        grad.addColorStop(1, 'rgba(16,185,129,0)');
        ctx.fillStyle = grad;
        const beamH = (dst.y + 160) * Math.min(1, ct * 3.2);
        ctx.fillRect(dst.x - 36, 0, 72, beamH);
        ctx.restore();

        if (slashIm) {
          const slRatio = slashIm.height / (slashIm.width || 1);
          const sw = 580 * (0.76 + 0.38 * easeOutCubic(ct));
          this._drawSprite(ctx, slashIm, dst.x, dst.y - 12, sw, sw * slRatio, {
            flipX: flip, rot: 1.24 * dir, alpha: fade * (ct > 0.72 ? (1 - ct) / 0.28 : 0.98),
          });
          if (boosted && p >= 0.80) {
            const bt2 = clamp01((p - 0.80) / 0.20);
            this._drawSprite(ctx, slashIm, dst.x, dst.y - 6, sw * 1.15, sw * 1.15 * slRatio, {
              flipX: !flip, rot: -1.10 * dir, alpha: fade * (1 - bt2 * 0.35),
            });
          }
        }
        this._drawShockwave(ctx, dst.x, dst.y + 20, 56 + easeOutCubic(ct) * 340, (1 - ct) * fade, '#6ee7b7', 'rgba(16,185,129,0.92)');
        if (boosted) {
          this._drawShockwave(ctx, dst.x, dst.y + 20, 38 + easeOutCubic(ct) * 280, (1 - ct) * fade, '#fef08a', 'rgba(250,204,21,0.92)');
        }
        // 斩击爆散的满屏翠竹叶
        ctx.save();
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2 + 0.3;
          const dist = 40 + easeOutCubic(ct) * (220 + (i % 4) * 55);
          const lx = dst.x + Math.cos(ang) * dist;
          const ly = dst.y + Math.sin(ang) * dist * 0.72;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(ang + ct * 4.5);
          ctx.fillStyle = (boosted && i % 3 === 0)
            ? `rgba(253, 224, 71, ${(1 - ct) * fade * 0.92})`
            : `rgba(52, 211, 153, ${(1 - ct) * fade * 0.92})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, 15, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
      return;
    }

    // 39. 西施：沉鱼落渊（全景浣纱水渊随双鱼潜渊由青月水面渐染为金色潮涌水面 -> 月白浣纱水帛螺旋展开 -> 双尾水墨银鱼太极弧线环绕俯冲潜渊！）
    if (id === 'xishi') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.06);
      const ribbonIm = this._getAtkSprite('xishi');
      const fieldIm = this._getSprite('xishi_field');
      const surgeIm = this._getSprite('xishi_field_surge');

      // 底部全景「浣纱渊」大场地随大招推进由原水面渐染切换为翻倍金色潮涌水面
      const surgeMix = clamp01((p - 0.42) / 0.34);
      const ft = easeOutCubic(clamp01(p / 0.30));
      const fw = W * (0.98 + 0.04 * ft);
      if (fieldIm && surgeMix < 0.99) {
        this._drawSprite(ctx, fieldIm, W * 0.5, H - 230, fw, 350, {
          alpha: fade * (1 - surgeMix) * (0.55 + 0.32 * Math.sin(p * Math.PI)),
        });
      }
      if (surgeIm && surgeMix > 0.01) {
        this._drawSprite(ctx, surgeIm, W * 0.5, H - 230, fw, 350, {
          alpha: fade * surgeMix * 0.90,
        });
      }

      // 第 1 拍（0.04 -> 0.58）：月白烟荷浣纱水帛如流动溪雾铺扫敌方半场
      if (ribbonIm && p >= 0.04 && p <= 0.68) {
        const rt = clamp01((p - 0.04) / 0.50);
        const rRatio = ribbonIm.height / (ribbonIm.width || 1);
        const rx = src.x + (dst.x - src.x) * easeOutCubic(Math.min(1, rt * 1.15));
        const ry = dst.y - 24 + Math.sin(rt * Math.PI * 2) * 22;
        const rw = 680 * (0.76 + 0.32 * easeOutCubic(rt));
        const al = (p > 0.52 ? clamp01((0.68 - p) / 0.16) : 1) * fade * 0.92;
        this._drawSprite(ctx, ribbonIm, rx, ry, rw, rw * rRatio, { flipX: flip, rot: -0.06 * dir, alpha: al });
      }

      // 第 2 拍（0.16 -> 0.86）：双尾水墨银鱼自敌方上下两侧呈太极螺旋弧线环绕俯冲交汇！
      if (im && p >= 0.16 && p <= 0.88) {
        const kt = clamp01((p - 0.16) / 0.68);
        const kRatio = im.height / (im.width || 1);
        const rad = 250 * (1 - easeInQuad(kt) * 0.86);
        for (let i = 0; i < 2; i++) {
          const baseAng = (i === 0 ? -Math.PI * 0.78 : Math.PI * 0.22) + kt * Math.PI * 1.65 * dir;
          const fx = dst.x + Math.cos(baseAng) * rad * 1.15;
          const fy = dst.y - 10 + Math.sin(baseAng) * rad * 0.78;
          const tang = baseAng + (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
          const fw = 350 * (0.82 + 0.26 * Math.sin(kt * Math.PI));
          const al = (kt < 0.14 ? kt / 0.14 : (kt > 0.82 ? (1 - kt) / 0.18 : 1)) * fade;
          this._drawSprite(ctx, im, fx, fy, fw, fw * kRatio, { flipX: false, flipY: flip, rot: tang, alpha: al });
        }
      }

      // 第 3 拍：双鱼交汇潜渊炸开烟荷月白水幕涟漪 + 飘落淡莲花瓣
      if (p >= 0.44) {
        const bt = clamp01((p - 0.44) / 0.50);
        this._drawShockwave(ctx, dst.x, dst.y + 12, 48 + easeOutCubic(bt) * 320, (1 - bt) * fade, '#c7d2fe', 'rgba(99,102,241,0.88)');
        this._drawShockwave(ctx, dst.x, dst.y + 12, 32 + easeOutCubic(bt) * 230, (1 - bt) * fade * 0.90, '#e0f2fe', 'rgba(165,180,252,0.88)');
      }
      ctx.save();
      ctx.globalAlpha = fade * 0.82;
      for (let i = 0; i < 16; i++) {
        const ang = i * 0.92 + p * 2.4;
        const r = 70 + (i % 4) * 62 + easeOutCubic(p) * 80;
        const px = dst.x + Math.cos(ang) * r;
        const py = dst.y + Math.sin(ang) * r * 0.58;
        ctx.fillStyle = i % 2 === 0 ? '#e0e7ff' : '#bae6fd';
        ctx.beginPath();
        ctx.ellipse(px, py, 7.5, 3.4, ang + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // 40. 万户：万户飞天（四十七箭冲霄入轨 -> 苍穹星陨裹挟银河与二十八宿星环斜坠核爆 -> 群星漫天迸散！）
    if (id === 'wanhu') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.05);
      const rocketIm = this._getAtkSprite('wanhu');
      const chargeScale = 1 + Math.min(0.28, (this._extra.wanhuChargeUsed || 0) / 140);

      // 第 1 拍（0.00 -> 0.36）：4 束古明竹筒星箭自万户脚下喷火齐射直冲苍穹！
      if (rocketIm && p < 0.42) {
        const lt = clamp01(p / 0.36);
        const rRatio = rocketIm.height / (rocketIm.width || 1);
        const offsets = [-64, -18, 28, 72];
        offsets.forEach((ox, i) => {
          const st = clamp01((lt - i * 0.06) / 0.78);
          if (st <= 0) return;
          const rx = src.x + ox + dir * st * 140;
          const ry = src.y + 40 - easeInQuad(st) * 760;
          const rw = 290 * (0.82 + 0.25 * st);
          const al = (st > 0.78 ? clamp01((1 - st) / 0.22) : 1) * fade;
          this._drawSprite(ctx, rocketIm, rx, ry, rw, rw * rRatio, {
            flipX: false, rot: -Math.PI * 0.5 + dir * 0.18, alpha: al,
          });
        });
      }

      // 第 2 拍（0.24 -> 0.88）：巨型苍穹星陨自高空斜坠轰砸敌方！
      if (im && p >= 0.22) {
        const mt = clamp01((p - 0.22) / 0.38);
        const sx = dst.x - dir * 560;
        const sy = -220;
        const cx = sx + (dst.x - sx) * easeInQuad(mt);
        const cy = sy + (dst.y + 12 - sy) * easeInQuad(mt);
        const hitStay = p >= 0.60 ? clamp01((p - 0.60) / 0.40) : 0;
        const sz = 540 * chargeScale * (0.68 + 0.42 * easeOutCubic(mt) + 0.16 * hitStay);
        const al = (hitStay > 0.55 ? clamp01((1 - hitStay) / 0.45) : clamp01((p - 0.22) / 0.08)) * fade;
        this._drawSprite(ctx, im, cx, cy, sz, sz, { flipX: flip, alpha: al });
      }

      // 第 3 拍（0.56 -> 1.00）：星陨坠地双层鎏金星环冲击波 + 满天星尘迸裂！
      if (p >= 0.56) {
        const bt = clamp01((p - 0.56) / 0.44);
        this._drawShockwave(ctx, dst.x, dst.y + 14, 65 + easeOutCubic(bt) * 390 * chargeScale, (1 - bt) * fade, '#fde047', 'rgba(249,115,22,0.92)');
        this._drawShockwave(ctx, dst.x, dst.y + 14, 42 + easeOutCubic(bt) * 290 * chargeScale, (1 - bt) * fade * 0.92, '#93c5fd', 'rgba(59,130,246,0.88)');
        ctx.save();
        for (let i = 0; i < 22; i++) {
          const ang = (i / 22) * Math.PI * 2 + 0.25;
          const dist = 48 + easeOutCubic(bt) * (250 + (i % 4) * 65);
          const px = dst.x + Math.cos(ang) * dist;
          const py = dst.y + Math.sin(ang) * dist * 0.68;
          ctx.fillStyle = i % 3 === 0
            ? `rgba(253,224,71,${(1 - bt) * fade})`
            : (i % 3 === 1 ? `rgba(251,146,60,${(1 - bt) * fade})` : `rgba(147,197,253,${(1 - bt) * fade})`);
          ctx.beginPath();
          ctx.arc(px, py, 3.2 + (i % 3) * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    // 41. 华佗：青囊散疫（三层翡翠紫毒雾翻滚席卷 -> 5 枚疫毒灵印收束灌体 -> 巨型翡翠毒雾漩涡轰然炸裂！）
    if (id === 'huatuo') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.05);
      const needleIm = this._getAtkSprite('huatuo');
      const mistIm = this._getWebpSprite('huatuo_mist_bank');
      const burstIm = this._getWebpSprite('huatuo_mist_burst');

      // 底部双层翻滚翡翠紫毒雾潮（彻底区别于西施水镜）
      if (mistIm) {
        const mw = 920;
        const mh = mw * (mistIm.height / (mistIm.width || 1));
        const shift = p * 220 * dir;
        this._drawSprite(ctx, mistIm, W * 0.34 + shift * 0.5, H - 190, mw, mh, { alpha: fade * 0.72 });
        this._drawSprite(ctx, mistIm, W * 0.68 - shift * 0.65, H - 165, mw * 1.05, mh, { flipX: true, alpha: fade * 0.82 });
      }

      // 第 1 拍（0.00 -> 0.40）：华佗脚下升起青金悬壶起阵涟漪 + 三枚翡翠毒针先导破空
      if (p < 0.44) {
        const ct = clamp01(p / 0.38);
        this._drawShockwave(ctx, src.x, src.y + 34, 46 + easeOutCubic(ct) * 225, (1 - ct) * fade * 0.92, '#6ee7b7', 'rgba(16,185,129,0.85)');
        if (needleIm) {
          const nRatio = needleIm.height / (needleIm.width || 1);
          const nx = src.x + (dst.x - src.x) * easeOutCubic(ct);
          this._drawSprite(ctx, needleIm, nx, src.y - 16, 430, 430 * nRatio, {
            flipX: flip, alpha: (1 - ct * 0.58) * fade,
          });
        }
      }

      // 第 2 拍（0.18 -> 0.62）：5 枚翡翠疫毒灵印环绕敌心急速收束灌体
      if (p >= 0.18 && p <= 0.66) {
        const ot = clamp01((p - 0.18) / 0.42);
        const rad = 220 * (1 - easeInQuad(ot) * 0.84);
        const orbAl = (ot < 0.18 ? ot / 0.18 : (p > 0.56 ? clamp01((0.66 - p) / 0.10) : 1)) * fade;
        ctx.save();
        for (let i = 0; i < 5; i++) {
          const ang = (i / 5) * Math.PI * 2 + ot * Math.PI * 2.4 * dir - Math.PI * 0.5;
          const ox = dst.x + Math.cos(ang) * rad;
          const oy = dst.y - 10 + Math.sin(ang) * rad * 0.72;
          const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, 26);
          g.addColorStop(0, `rgba(236, 253, 245, ${orbAl})`);
          g.addColorStop(0.45, `rgba(52, 211, 153, ${orbAl * 0.92})`);
          g.addColorStop(1, 'rgba(5, 150, 105, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(ox, oy, 26, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 第 3 拍（0.40 -> 1.00）：巨型翡翠紫毒雾漩涡（huatuo_mist_burst.webp）在敌身轰然绽爆！
      if (burstIm && p >= 0.40) {
        const bt = clamp01((p - 0.40) / 0.56);
        const bsz = 260 + easeOutCubic(bt) * 440;
        const bAl = (bt < 0.15 ? bt / 0.15 : (bt > 0.72 ? (1 - bt) / 0.28 : 1)) * fade;
        this._drawSprite(ctx, burstIm, dst.x, dst.y - 4, bsz, bsz, {
          rot: bt * 1.9 * dir,
          alpha: bAl * 0.96,
        });
      }
      if (p >= 0.46) {
        const b1 = clamp01((p - 0.46) / 0.44);
        this._drawShockwave(ctx, dst.x, dst.y + 8, 52 + easeOutCubic(b1) * 350, (1 - b1) * fade, '#6ee7b7', 'rgba(16,185,129,0.92)');
        this._drawShockwave(ctx, dst.x, dst.y + 8, 34 + easeOutCubic(b1) * 255, (1 - b1) * fade * 0.92, '#c084fc', 'rgba(168,85,247,0.82)');
      }
      if (p >= 0.62) {
        const b2 = clamp01((p - 0.62) / 0.36);
        this._drawShockwave(ctx, dst.x, dst.y - 4, 48 + easeOutCubic(b2) * 330, (1 - b2) * fade * 0.94, '#34d399', 'rgba(5,150,105,0.92)');
      }
      ctx.save();
      ctx.globalAlpha = fade * 0.88;
      for (let i = 0; i < 20; i++) {
        const ang = i * 1.05 + p * 3.4 * dir;
        const r = 56 + (i % 4) * 62 + easeOutCubic(p) * 96;
        const px = dst.x + Math.cos(ang) * r;
        const py = dst.y + Math.sin(ang) * r * 0.62;
        ctx.fillStyle = i % 3 === 0 ? '#fde68a' : (i % 3 === 1 ? '#6ee7b7' : '#34d399');
        ctx.beginPath();
        ctx.ellipse(px, py, 7.5, 3.6, ang + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // 42. 貂蝉：闭月莲华（樱粉团扇水袖双弧掠入 -> 绯粉琉璃莲华旋舞大阵 3 拍收束切割 -> 反目魅惑绯红震波！）
    if (id === 'diaochan') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.06);
      const fanIm = this._getAtkSprite('diaochan');

      // 第 1 拍（0.02 -> 0.42）：樱粉团扇水袖弧线疾掠
      if (fanIm && p < 0.48) {
        const ft = clamp01((p - 0.02) / 0.40);
        const fRatio = fanIm.height / (fanIm.width || 1);
        const fx = src.x + (dst.x - src.x) * easeOutCubic(ft);
        const fy = dst.y - 45 + Math.sin(ft * Math.PI) * 55;
        const fw = 520 * (0.72 + 0.30 * ft);
        this._drawSprite(ctx, fanIm, fx, fy, fw, fw * fRatio, {
          flipX: flip, rot: -0.10 * dir, alpha: (ft > 0.72 ? (1 - ft) / 0.28 : 1) * fade,
        });
      }

      // 第 2 拍（0.16 -> 0.94）：绯粉水袖琉璃莲华大阵旋转绽放并分 3 拍向内收束
      if (im && p >= 0.14) {
        const vt = clamp01((p - 0.14) / 0.80);
        const pulse = 1 + 0.08 * Math.sin(vt * Math.PI * 6);
        const sz = 560 * (0.58 + 0.50 * easeOutCubic(Math.min(1, vt * 1.35))) * pulse;
        const al = (vt < 0.12 ? vt / 0.12 : (vt > 0.84 ? (1 - vt) / 0.16 : 1)) * fade;
        this._drawSprite(ctx, im, dst.x, dst.y - 6, sz, sz, {
          rot: vt * 2.1 * dir, alpha: al,
        });
        const beat = Math.floor(vt * 3);
        const sub = vt * 3 - beat;
        if (beat < 3 && sub < 0.42) {
          const bt = sub / 0.42;
          this._drawShockwave(ctx, dst.x, dst.y, 46 + easeOutCubic(bt) * 280, (1 - bt) * fade, '#f9a8d4', 'rgba(236,72,153,0.86)');
        }
      }

      // 飘散樱粉花瓣
      ctx.save();
      ctx.globalAlpha = fade * 0.88;
      for (let i = 0; i < 18; i++) {
        const ang = i * 0.85 + p * 3.1 * dir;
        const r = 65 + (i % 4) * 60 + easeOutCubic(p) * 75;
        const px = dst.x + Math.cos(ang) * r;
        const py = dst.y + Math.sin(ang) * r * 0.72;
        ctx.fillStyle = i % 2 === 0 ? '#fbcfe8' : '#f472b6';
        ctx.beginPath();
        ctx.ellipse(px, py, 8.5, 4.0, ang + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // 43. 杨玉环：霓裳羽衣（金线霓裳彩霞横扫铺卷 -> 盛唐鎏金重瓣牡丹云霞大阵盛放 -> 满果品荔赤金花雨！）
    if (id === 'yangyuhuan') {
      const fade = p > 0.86 ? clamp01((1 - p) / 0.14) : clamp01(p / 0.06);
      const silkIm = this._getAtkSprite('yangyuhuan');
      const fullBurst = !!this._extra.yangFullBurst;

      // 第 1 拍（0.02 -> 0.56）：杏金绯霞霓裳披帛自杨玉环周身优雅铺扫至敌方
      if (silkIm && p < 0.62) {
        const st = clamp01((p - 0.02) / 0.50);
        const sRatio = silkIm.height / (silkIm.width || 1);
        const sx = src.x + (dst.x - src.x) * easeOutCubic(Math.min(1, st * 1.15));
        const sy = dst.y - 12 + Math.sin(st * Math.PI * 2) * 24;
        const sw = 720 * (0.76 + 0.30 * easeOutCubic(st));
        const al = (p > 0.46 ? clamp01((0.62 - p) / 0.16) : 1) * fade * 0.95;
        this._drawSprite(ctx, silkIm, sx, sy, sw, sw * sRatio, { flipX: flip, rot: -0.04 * dir, alpha: al });
      }

      // 第 2 拍（0.24 -> 0.96）：盛唐鎏金重瓣大牡丹云霞光阵轰然绽放！
      if (im && p >= 0.24) {
        const pt = clamp01((p - 0.24) / 0.72);
        const boost = fullBurst ? 1.20 : 1.0;
        const sz = 550 * boost * (0.48 + 0.58 * easeOutBack(Math.min(1, pt * 1.55)));
        const al = (pt < 0.14 ? pt / 0.14 : (pt > 0.82 ? (1 - pt) / 0.18 : 1)) * fade;
        this._drawSprite(ctx, im, dst.x, dst.y - 6, sz, sz, {
          rot: pt * 0.45 * dir, alpha: al,
        });
        if (pt >= 0.18) {
          const bt = clamp01((pt - 0.18) / 0.62);
          this._drawShockwave(ctx, dst.x, dst.y, 54 + easeOutCubic(bt) * 320 * boost, (1 - bt) * fade, '#fde68a', 'rgba(251,146,60,0.90)');
          if (fullBurst) {
            this._drawShockwave(ctx, dst.x, dst.y, 38 + easeOutCubic(bt) * 250, (1 - bt) * fade, '#fda4af', 'rgba(244,63,94,0.88)');
          }
        }
      }

      // 飘落鎏金牡丹花瓣与暖金星尘
      ctx.save();
      ctx.globalAlpha = fade * 0.88;
      const cnt = fullBurst ? 24 : 16;
      for (let i = 0; i < cnt; i++) {
        const ang = i * 0.78 + p * 2.2 * dir;
        const r = 68 + (i % 4) * 58 + easeOutCubic(p) * 85;
        const px = dst.x + Math.cos(ang) * r;
        const py = dst.y + Math.sin(ang) * r * 0.68;
        ctx.fillStyle = i % 3 === 0 ? '#fde047' : (i % 3 === 1 ? '#fb923c' : '#fda4af');
        ctx.beginPath();
        ctx.ellipse(px, py, 8.5, 4.4, ang + 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // 44. 赵云：七探盘蛇（高清银龙残影七向高速穿袭 + 龙枪钻风罡气 -> 九霄垂直俯冲砸地真伤震波！）
    if (id === 'zhaoyun') {
      const fade = p > 0.89 ? clamp01((1 - p) / 0.11) : clamp01(p / 0.04);
      const spearIm = this._getAtkSprite('zhaoyun');
      const ultIm = im; // 高清赵云银龙冲刺多残影立绘（左->右）
      const spearRatio = spearIm ? (spearIm.height / (spearIm.width || 1)) : 0.38;
      const ultRatio = ultIm ? (ultIm.height / (ultIm.width || 1)) : 0.44;

      // 1) 敌方身周银龙盘旋罡风气柱（托举敌方浮空）
      ctx.save();
      const coilAl = fade * (p < 0.76 ? Math.sin(clamp01(p / 0.76) * Math.PI) * 0.78 : 0);
      if (coilAl > 0.02) {
        for (let ring = 0; ring < 3; ring++) {
          const ry = dst.y + 68 - ((p * 2.4 + ring * 0.33) % 1) * 265;
          const rr = 88 + ring * 28;
          ctx.strokeStyle = ring === 1 ? `rgba(224,242,254,${coilAl})` : `rgba(125,211,252,${coilAl * 0.72})`;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.ellipse(dst.x, ry, rr, rr * 0.26, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 2) 七探龙枪 7 段错角高速穿刺（奇偶交替：高清银龙赵云残影 + 高清龙枪旋风双叠穿击，严格校验 P1/P2 镜像不倒立）
      const thrusts = [
        { t0: 0.05, ang: -0.44, oy: -48, sc: 0.90, fromSame: true  },
        { t0: 0.14, ang: 0.40,  oy: 18,  sc: 0.94, fromSame: false },
        { t0: 0.23, ang: -0.22, oy: -28, sc: 0.98, fromSame: true  },
        { t0: 0.32, ang: 0.52,  oy: -56, sc: 0.95, fromSame: false },
        { t0: 0.41, ang: -0.54, oy: 8,   sc: 1.02, fromSame: true  },
        { t0: 0.50, ang: 0.18,  oy: -24, sc: 1.06, fromSame: false },
        { t0: 0.59, ang: -0.08, oy: -12, sc: 1.14, fromSame: true  },
      ];
      for (let i = 0; i < thrusts.length; i++) {
        const th = thrusts[i];
        const lt = clamp01((p - th.t0) / 0.22);
        if (lt <= 0 || lt >= 1) continue;
        const ease = easeOutCubic(lt);
        const alpha = (lt < 0.16 ? lt / 0.16 : (lt > 0.68 ? (1 - lt) / 0.32 : 1)) * fade;
        const moveDir = th.fromSame ? dir : -dir;
        const ang = th.ang * moveDir + (moveDir < 0 ? Math.PI : 0);
        const travel = -210 + ease * 365;
        const cx = dst.x + Math.cos(ang) * travel;
        const cy = dst.y + th.oy + Math.sin(ang) * travel;
        const uprightFlipY = Math.cos(ang) < -0.01;

        if (ultIm) {
          const uw = 470 * th.sc;
          this._drawSprite(ctx, ultIm, cx - Math.cos(ang) * 48, cy - Math.sin(ang) * 48, uw, uw * ultRatio, {
            rot: ang, flipX: false, flipY: uprightFlipY, alpha: alpha * 0.90,
          });
        }
        if (spearIm) {
          const sw = 430 * th.sc * (0.72 + 0.36 * ease);
          this._drawSprite(ctx, spearIm, cx + Math.cos(ang) * 42, cy + Math.sin(ang) * 42, sw, sw * spearRatio, {
            rot: ang, flipX: false, flipY: uprightFlipY, alpha: alpha * 0.96,
          });
        }

        if (lt >= 0.22 && lt <= 0.72) {
          const bt = clamp01((lt - 0.22) / 0.50);
          this._drawShockwave(ctx, dst.x, dst.y + th.oy * 0.5, 32 + easeOutCubic(bt) * 185, (1 - bt) * fade * 0.78, '#e0f2fe', 'rgba(56,189,248,0.90)');
        }
      }

      // 3) 终结九霄坠落砸地（0.68 -> 1.00）：赵云龙影垂直俯冲贯地 + 银龙旋风钻击 + 冰蓝红缨裂地震波
      if (p >= 0.68) {
        const st = clamp01((p - 0.68) / 0.32);
        const diveT = clamp01(st / 0.42);
        const slamFade = st > 0.68 ? clamp01((1 - st) / 0.32) : 1;
        const dy = -140 + (dst.y + 8 + 140) * easeInQuad(diveT);
        const downAng = Math.PI * 0.5;

        if (ultIm) {
          const uw = 540 * (0.86 + 0.22 * diveT);
          this._drawSprite(ctx, ultIm, dst.x, dy - 75, uw, uw * ultRatio, {
            rot: downAng, flipX: false, flipY: dir < 0, alpha: slamFade * fade * 0.96,
          });
        }
        if (spearIm) {
          const sw = 480 * (0.82 + 0.26 * diveT);
          this._drawSprite(ctx, spearIm, dst.x, dy + 22, sw, sw * spearRatio, {
            rot: downAng, flipX: false, flipY: dir < 0, alpha: slamFade * fade,
          });
        }

        if (st >= 0.32) {
          const it = clamp01((st - 0.32) / 0.68);
          this._drawShockwave(ctx, dst.x, dst.y + 42, 65 + easeOutCubic(it) * 370, (1 - it) * fade, '#ffffff', 'rgba(56,189,248,0.96)');
          this._drawShockwave(ctx, dst.x, dst.y + 42, 42 + easeOutCubic(it) * 260, (1 - it) * fade, '#fb7185', 'rgba(186,230,253,0.92)');
          ctx.save();
          ctx.strokeStyle = `rgba(186,230,253,${(1 - it) * fade * 0.82})`;
          ctx.lineWidth = 4.5 * (1 - it * 0.5);
          ctx.beginPath();
          ctx.ellipse(dst.x, dst.y + 88, 72 + easeOutCubic(it) * 300, (72 + easeOutCubic(it) * 300) * 0.24, 0, 0, Math.PI * 2);
          ctx.stroke();
          for (let i = 0; i < 18; i++) {
            const ang = (i / 18) * Math.PI * 2 + 0.2;
            const dist = 42 + easeOutCubic(it) * (235 + (i % 4) * 55);
            ctx.fillStyle = i % 3 === 0
              ? `rgba(244,63,94,${(1 - it) * fade * 0.92})`
              : `rgba(224,242,254,${(1 - it) * fade * 0.94})`;
            ctx.beginPath();
            ctx.ellipse(dst.x + Math.cos(ang) * dist, dst.y + 24 + Math.sin(ang) * dist * 0.62, 9.5, 3.8, ang + it * 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
      return;
    }

    // 45. 刘备：仁义无双（高清青碧「仁之剑」与赤金「义之剑」左右包夹四连月牙剑气 -> 正中绽放高清双剑合璧太极纹章！）
    if (id === 'liubei') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.04);
      const renIm = this._getAtkSprite('liubei_ren');
      const yiIm = this._getAtkSprite('liubei_yi');
      const crestIm = im; // 高清双剑交叉青金太极纹章

      const slashes = [
        { t0: 0.04, isRen: true,  fromLeft: dir > 0, oy: -46, rot: 0.18,  sc: 0.94 },
        { t0: 0.21, isRen: false, fromLeft: dir < 0, oy: 24,  rot: -0.22, sc: 0.98 },
        { t0: 0.38, isRen: true,  fromLeft: dir > 0, oy: 30,  rot: -0.20, sc: 1.04 },
        { t0: 0.54, isRen: false, fromLeft: dir < 0, oy: -38, rot: 0.24,  sc: 1.10 },
      ];
      for (const sl of slashes) {
        const lt = clamp01((p - sl.t0) / 0.28);
        if (lt <= 0 || lt >= 1) continue;
        const ease = easeOutCubic(lt);
        const alpha = (lt < 0.18 ? lt / 0.18 : (lt > 0.68 ? (1 - lt) / 0.32 : 1)) * fade;
        const sp = sl.isRen ? renIm : yiIm;
        const sdir = sl.fromLeft ? 1 : -1;
        const sx = dst.x - sdir * 230;
        const ex = dst.x + sdir * 95;
        const cx = sx + (ex - sx) * ease;
        const cy = dst.y + sl.oy + Math.sin(ease * Math.PI) * (sl.isRen ? -14 : 14);
        if (sp) {
          const r = sp.height / (sp.width || 1);
          const sw = 510 * sl.sc * (0.76 + 0.32 * ease);
          this._drawSprite(ctx, sp, cx, cy, sw, sw * r, {
            flipX: sdir < 0, rot: sl.rot * sdir, alpha,
          });
        }
        if (lt >= 0.22 && lt <= 0.74) {
          const bt = clamp01((lt - 0.22) / 0.52);
          this._drawShockwave(ctx, dst.x, dst.y, 44 + easeOutCubic(bt) * 245, (1 - bt) * fade * 0.85,
            sl.isRen ? '#5eead4' : '#fde047',
            sl.isRen ? 'rgba(20,184,166,0.90)' : 'rgba(245,158,11,0.92)');
        }
      }

      // 终结双剑合璧清印纹章（0.60 -> 1.00）
      if (p >= 0.58) {
        const ft = clamp01((p - 0.58) / 0.42);
        const enter = easeOutBack(Math.min(1, ft * 2.1));
        const crestAl = (ft > 0.72 ? clamp01((1 - ft) / 0.28) : 1) * fade;
        if (crestIm) {
          const r = crestIm.height / (crestIm.width || 1);
          const cw = 490 * Math.min(1.12, enter);
          this._drawSprite(ctx, crestIm, dst.x, dst.y - 6, cw, cw * r, {
            rot: ft * 0.42 * dir, alpha: crestAl,
          });
        }
        if (ft >= 0.16) {
          const bt = clamp01((ft - 0.16) / 0.84);
          this._drawShockwave(ctx, dst.x, dst.y, 54 + easeOutCubic(bt) * 340, (1 - bt) * fade, '#5eead4', 'rgba(20,184,166,0.92)');
          this._drawShockwave(ctx, dst.x, dst.y, 38 + easeOutCubic(bt) * 270, (1 - bt) * fade, '#fde68a', 'rgba(245,158,11,0.94)');
        }
      }

      // 飘飞青碧竹叶与鎏金剑屑
      ctx.save();
      ctx.globalAlpha = fade * 0.86;
      for (let i = 0; i < 18; i++) {
        const ang = i * 0.82 + p * 2.9 * dir;
        const r = 68 + (i % 4) * 58 + easeOutCubic(p) * 86;
        ctx.fillStyle = i % 2 === 0 ? '#5eead4' : '#fde047';
        ctx.beginPath();
        ctx.ellipse(dst.x + Math.cos(ang) * r, dst.y + Math.sin(ang) * r * 0.68, 9, 3.4, ang + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // 46. 孙权：坐断东南（高清金紫咆哮虎灵 + 六棱青铜护盾 + 碧绿江涛拔地而起 + 冲天紫金光柱重燃「少年锐气」！）
    if (id === 'sunquan') {
      const fade = p > 0.87 ? clamp01((1 - p) / 0.13) : clamp01(p / 0.05);
      const enter = easeOutBack(clamp01(p / 0.28));
      const tigerShieldIm = im; // 高清金紫猛虎+六棱铜盾+大江波涛（朝右，P2 自动镜像）
      const clawIm = this._getAtkSprite('sunquan');

      // 1) 脚下大江紫金阵纹水光
      ctx.save();
      const baseR = 205 * Math.min(1.08, enter);
      ctx.globalAlpha = fade * 0.80;
      const floorG = ctx.createRadialGradient(src.x, src.y + 88, 18, src.x, src.y + 88, baseR);
      floorG.addColorStop(0, 'rgba(253,224,71,0.58)');
      floorG.addColorStop(0.50, 'rgba(168,85,247,0.44)');
      floorG.addColorStop(1, 'rgba(88,28,135,0)');
      ctx.fillStyle = floorG;
      ctx.beginPath();
      ctx.ellipse(src.x, src.y + 88, baseR, baseR * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2) 少年锐气重燃冲天金紫帝王光柱（0.16 -> 0.92）
      if (p >= 0.16) {
        const rt = clamp01((p - 0.16) / 0.76);
        const colAl = fade * Math.sin(rt * Math.PI) * 0.86;
        ctx.save();
        const cg = ctx.createLinearGradient(src.x - 125, 0, src.x + 125, 0);
        cg.addColorStop(0, 'rgba(168,85,247,0)');
        cg.addColorStop(0.30, `rgba(168,85,247,${colAl * 0.56})`);
        cg.addColorStop(0.5, `rgba(254,240,138,${colAl * 0.92})`);
        cg.addColorStop(0.70, `rgba(168,85,247,${colAl * 0.56})`);
        cg.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.fillStyle = cg;
        ctx.fillRect(src.x - 125, 0, 250, src.y + 115);
        ctx.restore();
      }

      // 3) 高清咆哮猛虎六棱玄盾拔地立阵（孙权身前威镇东南）
      if (tigerShieldIm) {
        const r = tigerShieldIm.height / (tigerShieldIm.width || 1);
        const pulse = 1 + 0.025 * Math.sin(p * Math.PI * 5);
        const tw = 415 * Math.min(1.08, enter) * pulse;
        const th = tw * r;
        const riseY = (1 - Math.min(1, enter)) * 55;
        this._drawSprite(ctx, tigerShieldIm, src.x + dir * 72, src.y - 26 + riseY, tw, th, {
          flipX: flip, alpha: fade * 0.98,
        });
      }

      // 4) 锐气满溢外扩紫金虎爪气浪震波（0.30 -> 0.94）
      if (p >= 0.28) {
        const rt = clamp01((p - 0.28) / 0.64);
        if (clawIm && rt < 0.65) {
          const ct = rt / 0.65;
          const r = clawIm.height / (clawIm.width || 1);
          const cw = 360 * (0.72 + 0.45 * easeOutCubic(ct));
          this._drawSprite(ctx, clawIm, src.x + dir * (115 + easeOutCubic(ct) * 145), src.y - 16, cw, cw * r, {
            flipX: flip, alpha: (1 - ct) * fade * 0.85,
          });
        }
        this._drawShockwave(ctx, src.x + dir * 32, src.y, 70 + easeOutCubic(rt) * 310, (1 - rt) * fade, '#fde047', 'rgba(168,85,247,0.92)');
        this._drawShockwave(ctx, src.x + dir * 32, src.y, 44 + easeOutCubic(rt) * 220, (1 - rt) * fade, '#e9d5ff', 'rgba(245,158,11,0.88)');
      }

      // 上升金紫火星与碧浪水珠粒子
      ctx.save();
      ctx.globalAlpha = fade * 0.92;
      for (let i = 0; i < 22; i++) {
        const px = src.x + Math.sin(i * 2.1 + p * 5) * (105 + (i % 4) * 38);
        const py = src.y + 92 - ((p * 1.45 + i * 0.13) % 1) * 400;
        ctx.fillStyle = i % 3 === 0 ? '#fde047' : (i % 3 === 1 ? '#c084fc' : '#5eead4');
        ctx.beginPath();
        ctx.arc(px, py, 2.8 + (i % 3) * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // 47. 阴丽华：蝶影齐鸣（精巧浮游炮幽蝶自阴丽华身侧掠出、拖星轨合围锁定敌方四方；预览或触发齐射时同步炫耀高能交叉星光！）
    if (id === 'yinlihua') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.05);
      const bfIm = this._getAtkSprite('yinlihua_butterfly');
      const beamIm = this._getAtkSprite('yinlihua_beam');
      const bfRatio = bfIm ? (bfIm.height / (bfIm.width || 1)) : 0.94;
      const isPreview = !!(this._canvas && this._canvas.classList.contains('preview-mode'));
      const willFire = isPreview || !!(this._extra && this._extra.yinlihuaWillFire);
      const deployCnt = (this._extra && this._extra.yinlihuaAfterCount) ? Math.min(4, this._extra.yinlihuaAfterCount) : (willFire ? 4 : 3);

      // 浮游炮幽蝶最终环绕锁定在敌方（dst）身周四象限
      const allFunnels = [
        { ox: -150, oy: -125, arcY: -115, sc: 0.96, phase: 0.0, delay: 0.00 },
        { ox: 150,  oy: -115, arcY: -150, sc: 1.02, phase: 1.1, delay: 0.04 },
        { ox: -162, oy: 84,   arcY: 92,   sc: 0.98, phase: 2.2, delay: 0.08 },
        { ox: 162,  oy: 92,   arcY: 118,  sc: 0.94, phase: 3.3, delay: 0.12 },
      ];
      const funnels = allFunnels.slice(0, deployCnt);
      const deployT = easeOutCubic(clamp01(p / 0.30));
      const posOf = (fn) => {
        const sx = src.x + 62 * dir;
        const sy = src.y - 22;
        const tx = dst.x + fn.ox;
        const ty = dst.y + fn.oy;
        const curveLift = Math.sin(deployT * Math.PI) * fn.arcY;
        const hoverX = deployT > 0.8 ? Math.sin(p * 11 + fn.phase) * 6 : 0;
        const hoverY = deployT > 0.8 ? Math.cos(p * 9.5 + fn.phase) * 7 : 0;
        return {
          x: sx + (tx - sx) * deployT + hoverX,
          y: sy + (ty - sy) * deployT + curveLift + hoverY,
        };
      };

      // 1) 部署阶段星光弧线尾迹 + 敌侧菱形锁定阵（0.02 -> 0.50）
      if (p < 0.48) {
        const trAl = (p > 0.28 ? clamp01((0.48 - p) / 0.20) : clamp01(p / 0.10)) * fade * 0.56;
        ctx.save();
        ctx.globalAlpha = trAl;
        ctx.strokeStyle = 'rgba(216,180,254,0.92)';
        ctx.lineWidth = 2.6;
        for (const fn of funnels) {
          const cur = posOf(fn);
          ctx.beginPath();
          ctx.moveTo(src.x + 62 * dir, src.y - 22);
          ctx.quadraticCurveTo((src.x + dst.x) * 0.5, src.y + fn.arcY * 1.05, cur.x, cur.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2) 到位锁定金色星环（0.24 -> 0.55）：无论是否立即齐射，均清晰展现「浮游炮展开锁定敌方」！
      if (p >= 0.22 && p <= 0.62) {
        const lt = clamp01((p - 0.22) / 0.40);
        const lAl = (lt < 0.25 ? lt / 0.25 : 1 - (lt - 0.25) / 0.75) * fade;
        ctx.save();
        ctx.globalAlpha = lAl;
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.2;
        for (const fn of funnels) {
          const pt = posOf(fn);
          const sz = 28 * (1.55 - 0.55 * easeOutCubic(Math.min(1, lt * 1.8)));
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(Math.PI * 0.25);
          ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // 3) 仅在预览模式（isPreview）于 Canvas 绘制示范性四向点射激光；实战齐射由 DOM 浮游炮精准同步每一发伤害数字！
      if (isPreview) {
        for (let i = 0; i < funnels.length; i++) {
          const fn = funnels[i];
          const pt = posOf(fn);
          const beamT = clamp01((p - (0.34 + fn.delay)) / 0.36);
          if (beamIm && beamT > 0 && beamT < 1) {
            const bAl = (beamT < 0.16 ? beamT / 0.16 : (beamT > 0.68 ? (1 - beamT) / 0.32 : 1)) * fade;
            const reach = easeOutCubic(Math.min(1, beamT * 3.4));
            const dx = dst.x - pt.x;
            const dy = dst.y - pt.y;
            const dist = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);
            const bw = ((dist + 96) / 0.78) * reach;
            const bh = 96 * (1.06 - beamT * 0.22);
            ctx.save();
            ctx.globalAlpha = bAl;
            ctx.translate(pt.x, pt.y);
            ctx.rotate(ang);
            ctx.scale(1, Math.cos(ang) < -0.01 ? -1 : 1);
            ctx.drawImage(beamIm, -bw * 0.16, -bh * 0.5, bw, bh);
            ctx.restore();
          }
        }
      }

      // 4) 部署过程中的精巧缩小幽蝶（实战到位后无缝交接给敌方身周常驻浮游炮，避免重叠双影）
      const showCanvasBf = isPreview || p < 0.36;
      if (showCanvasBf && bfIm) {
        const bfAl = isPreview ? fade * 0.98 : clamp01((0.36 - p) / 0.08) * fade * 0.98;
        for (let i = 0; i < funnels.length; i++) {
          const fn = funnels[i];
          const pt = posOf(fn);
          const flutter = 0.86 + 0.18 * Math.abs(Math.sin(p * 20 + fn.phase));
          const bw = 60 * fn.sc * (0.68 + 0.34 * deployT);
          const bh = bw * bfRatio * flutter;
          const faceLeft = pt.x > dst.x;
          const sway = Math.sin(p * 8.5 + fn.phase) * 0.10 * (faceLeft ? -1 : 1);
          this._drawSprite(ctx, bfIm, pt.x, pt.y, bw, bh, {
            flipX: faceLeft, rot: sway, alpha: bfAl,
          });
        }
      }

      // 5) 敌心合围星环与荧光鳞粉（未齐射时仅展示优雅锁敌星环，齐射时爆发强棱镜星爆）
      if (p >= 0.30) {
        const hitT = clamp01((p - 0.30) / 0.62);
        this._drawShockwave(ctx, dst.x, dst.y, 40 + easeOutCubic(hitT) * (willFire ? 275 : 190), (1 - hitT) * fade * (willFire ? 0.92 : 0.55), '#c4b5fd', 'rgba(139,92,246,0.92)');
        if (willFire) {
          this._drawShockwave(ctx, dst.x, dst.y, 26 + easeOutCubic(hitT) * 205, (1 - hitT) * fade, '#fef08a', 'rgba(147,197,253,0.92)');
        }
        ctx.save();
        const dustN = willFire ? 24 : 14;
        for (let i = 0; i < dustN; i++) {
          const ang = (i / dustN) * Math.PI * 2 + 0.4;
          const dist = 34 + easeOutCubic(hitT) * ((willFire ? 220 : 155) + (i % 4) * 40);
          ctx.fillStyle = i % 3 === 0
            ? `rgba(254,240,138,${(1 - hitT) * fade})`
            : (i % 3 === 1 ? `rgba(196,181,253,${(1 - hitT) * fade})` : `rgba(147,197,253,${(1 - hitT) * fade})`);
          ctx.beginPath();
          ctx.arc(dst.x + Math.cos(ang) * dist, dst.y + Math.sin(ang) * dist * 0.72, 2.5 + (i % 3) * 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    // 48. 宋应星：巧夺天工（0.00->0.38 机关木傀伏身蓄力+齿轮加速+水平冲撞轨道锁定 → 0.38->0.48 猛烈直线冲撞贯穿敌阵 → 0.48->0.60 过载顿帧碾压 → 0.60->0.98 核心熔毁爆裂散架！）
    if (id === 'songyingxing') {
      const fade = p > 0.90 ? clamp01((1 - p) / 0.10) : clamp01(p / 0.04);
      const isModern = !!(this._extra && this._extra.skinId === 'modern');
      const puppetIm = this._getAtkSprite(isModern ? 'songyingxing_modern_puppet' : 'songyingxing_puppet');
      const brokenIm = this._getAtkSprite(isModern ? 'songyingxing_modern_puppet_broken' : 'songyingxing_puppet_broken');
      const slamIm = this._getAtkSprite('songyingxing_slam');
      const ultIm = this._getSprite('songyingxing_ult');
      const cHi = isModern ? '#a7f3d0' : '#fef08a';
      const cMid = isModern ? '#34d399' : '#fbbf24';
      const cHot = isModern ? '#22d3ee' : '#f97316';
      const cDeep = isModern ? 'rgba(6,182,212,0.92)' : 'rgba(249,115,22,0.92)';
      const cBlast = isModern ? 'rgba(16,185,129,0.95)' : 'rgba(245,158,11,0.95)';
      const cRed = isModern ? 'rgba(34,211,238,0.92)' : 'rgba(239,68,68,0.92)';
      const flip = dir < 0;
      const isPreview = !!(this._canvas && this._canvas.classList.contains('preview-mode'));
      const pupStartX = src.x + (isPreview ? 95 : 115) * dir;
      const ramY = src.y + 42;
      const launchX = pupStartX - 38 * dir;
      const impactX = dst.x - 16 * dir;

      // 辅助：精致明代黄铜水车齿轮（零 shadowBlur，60fps 轻盈锐利）
      const drawCog = (cx, cy, r, teeth, rot, col, a) => {
        if (a <= 0.02 || r <= 6) return;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.globalAlpha = clamp01(a);
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(2, r * 0.09);
        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
          const ang = (i / (teeth * 2)) * Math.PI * 2;
          const rad = i % 2 === 0 ? r : r * 0.84;
          const vx = Math.cos(ang) * rad;
          const vy = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const a4 = (k / 4) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a4) * r * 0.18, Math.sin(a4) * r * 0.18);
          ctx.lineTo(Math.cos(a4) * r * 0.56, Math.sin(a4) * r * 0.56);
          ctx.stroke();
        }
        ctx.restore();
      };

      // 辅助：高清矢量天工木傀（支持蓄力压缩/直线前冲拉伸/过载发光）
      const drawPuppetFallback = (x, y, sx, sy, tilt, overdrive, a) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.scale((flip ? -1 : 1) * sx, sy);
        ctx.globalAlpha = clamp01(a);
        if (overdrive > 0.08) {
          const gg = ctx.createRadialGradient(4, -6, 12, 4, -6, 128);
          gg.addColorStop(0, `rgba(254, 240, 138, ${0.72 * overdrive})`);
          gg.addColorStop(0.45, `rgba(249, 115, 22, ${0.46 * overdrive})`);
          gg.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = gg;
          ctx.beginPath(); ctx.arc(4, -6, 128, 0, Math.PI * 2); ctx.fill();
        }
        // 双足与重木护胫
        ctx.fillStyle = '#5c3a21';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-42, 26, 26, 48, 6);
        ctx.roundRect(14, 26, 26, 48, 6);
        ctx.fill(); ctx.stroke();
        // 躯干榫卯重木甲匣
        ctx.fillStyle = '#784824';
        ctx.beginPath();
        ctx.roundRect(-54, -52, 108, 86, 13);
        ctx.fill(); ctx.stroke();
        // 青铜护肩
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.roundRect(-64, -48, 24, 38, 8);
        ctx.roundRect(38, -50, 26, 36, 8);
        ctx.fill(); ctx.stroke();
        // 机关头盔与炽亮目镜
        ctx.fillStyle = '#472c18';
        ctx.beginPath();
        ctx.roundRect(-30, -90, 62, 40, 10);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = overdrive > 0.35 ? '#fef08a' : '#38bdf8';
        ctx.fillRect(-14, -74, 38, 10);
        // 前伸重型破城撞拳
        ctx.fillStyle = overdrive > 0.5 ? '#b45309' : '#92400e';
        ctx.beginPath();
        ctx.roundRect(38, -28, 60, 44, 11);
        ctx.fill(); ctx.stroke();
        ctx.restore();
        // 胸口高速旋转青铜炉芯齿轮
        const cogSpd = p < 0.38 ? (p * p * 95) : (0.38 * 0.38 * 95 + (p - 0.38) * 36);
        drawCog(x + (flip ? -6 : 6) * sx, y - 8 * sy, 26 * Math.min(sx, sy), 8, cogSpd * dir, overdrive > 0.45 ? '#fef08a' : '#fbbf24', a);
      };

      // 1) 暖褐工坊氛围（或怪杰博士生化蓝图实验室氛围） + 蓝图网格 + 三连加速咬合齿轮（0.00 -> 0.88）
      ctx.save();
      ctx.fillStyle = isModern ? `rgba(6, 20, 24, ${0.46 * fade})` : `rgba(24, 15, 8, ${0.42 * fade})`;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = isModern ? `rgba(52, 211, 153, ${0.16 * fade})` : `rgba(245, 194, 107, ${0.14 * fade})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let gx = 90; gx < W; gx += 90) { ctx.moveTo(gx, 80); ctx.lineTo(gx, H - 80); }
      for (let gy = 110; gy < H; gy += 90) { ctx.moveTo(60, gy); ctx.lineTo(W - 60, gy); }
      ctx.stroke();
      ctx.restore();

      const gearAl = fade * (p < 0.64 ? 0.86 : clamp01((0.86 - p) / 0.22) * 0.86);
      const gearPop = easeOutBack(clamp01(p / 0.16));
      const gearAng = p < 0.40 ? (p * p * 34) : (0.40 * 0.40 * 34 + (p - 0.40) * 14);
      const gearCol = isModern
        ? (p > 0.24 && p < 0.56 ? 'rgba(167, 243, 208, 0.90)' : 'rgba(52, 211, 153, 0.80)')
        : (p > 0.24 && p < 0.56 ? 'rgba(254, 240, 138, 0.88)' : 'rgba(251, 191, 36, 0.78)');
      drawCog(pupStartX - 24 * dir, ramY - 12, 152 * gearPop, 14, gearAng * dir, gearCol, gearAl * 0.72);
      drawCog(pupStartX + 106 * dir, ramY - 108, 84 * gearPop, 10, -gearAng * 1.55 * dir, isModern ? 'rgba(34, 211, 238, 0.86)' : 'rgba(245, 158, 11, 0.84)', gearAl * 0.68);
      drawCog(pupStartX - 134 * dir, ramY + 76, 72 * gearPop, 9, -gearAng * 1.45 * dir, isModern ? 'rgba(110, 231, 183, 0.76)' : 'rgba(253, 224, 71, 0.74)', gearAl * 0.62);

      // 2) 水平直线冲撞锁定轨道（0.05 -> 0.52）：双轨光束 + 疾驰箭头预告直线撞击方向！
      if (p >= 0.04 && p <= 0.54) {
        const railIn = clamp01((p - 0.04) / 0.12);
        const railOut = p > 0.44 ? clamp01((0.54 - p) / 0.10) : 1;
        const rAl = railIn * railOut * fade;
        const rStart = launchX;
        const rEnd = dst.x + 70 * dir;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bandG = ctx.createLinearGradient(rStart, ramY, rEnd, ramY);
        bandG.addColorStop(0, isModern ? `rgba(52, 211, 153, ${rAl * 0.08})` : `rgba(251, 191, 36, ${rAl * 0.08})`);
        bandG.addColorStop(0.35, isModern ? `rgba(34, 211, 238, ${rAl * 0.24})` : `rgba(249, 115, 22, ${rAl * 0.24})`);
        bandG.addColorStop(1, isModern ? `rgba(16, 185, 129, ${rAl * 0.06})` : `rgba(239, 68, 68, ${rAl * 0.06})`);
        ctx.fillStyle = bandG;
        ctx.fillRect(Math.min(rStart, rEnd), ramY - 48, Math.abs(rEnd - rStart), 96);

        ctx.strokeStyle = isModern ? `rgba(167, 243, 208, ${rAl * 0.66})` : `rgba(254, 240, 138, ${rAl * 0.62})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([22, 12]);
        ctx.beginPath();
        ctx.moveTo(rStart, ramY - 46); ctx.lineTo(rEnd, ramY - 46);
        ctx.moveTo(rStart, ramY + 46); ctx.lineTo(rEnd, ramY + 46);
        ctx.stroke();
        ctx.setLineDash([]);

        // 沿直线轨道疾驰的方向箭头 >>>
        const span = rEnd - rStart;
        ctx.strokeStyle = isModern ? `rgba(167, 243, 208, ${rAl * 0.82})` : `rgba(254, 240, 138, ${rAl * 0.78})`;
        ctx.lineWidth = 3.5;
        for (let k = 0; k < 6; k++) {
          const u = (k / 6 + p * 3.8) % 1;
          const cx = rStart + span * u;
          const ca = Math.sin(u * Math.PI) * rAl * 0.85;
          ctx.globalAlpha = ca;
          ctx.beginPath();
          ctx.moveTo(cx - 18 * dir, ramY - 22);
          ctx.lineTo(cx + 8 * dir, ramY);
          ctx.lineTo(cx - 18 * dir, ramY + 22);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3) 蓄力阶段（0.00 -> 0.38）+ 猛烈直线撞击阶段（0.38 -> 0.48）+ 过载顿帧碾压（0.48 -> 0.62）
      if (p < 0.63) {
        const chargeT = clamp01(p / 0.38);
        const dashT = clamp01((p - 0.38) / 0.10);
        const grindT = clamp01((p - 0.48) / 0.14);
        const pa = p > 0.58 ? clamp01((0.63 - p) / 0.05) : clamp01(p / 0.05);

        let px = pupStartX;
        let py = ramY;
        let sx = 1;
        let sy = 1;
        let tilt = 0;
        let overdrive = 0.25 + chargeT * 0.75;

        if (p < 0.38) {
          // 伏身回拉蓄力 + 越来越剧烈的高频蓄能颤抖！
          const vib = Math.sin(p * 130) * (1.5 + chargeT * 7.5);
          px = pupStartX - 38 * dir * easeOutCubic(chargeT) + vib;
          py = ramY + 6 * chargeT + Math.cos(p * 112) * (chargeT * 2.4);
          sx = 1 + 0.14 * chargeT;
          sy = 1 - 0.11 * chargeT;
          tilt = -0.10 * dir * chargeT;

          // 向机器人炉芯急速聚拢的 14 条蓄力金焰流 + 收缩蓄能环
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 14; i++) {
            const u = (chargeT * 2.6 + i / 14) % 1;
            const inv = 1 - u;
            const ang = (i / 14) * Math.PI * 2 + chargeT * 1.4;
            const rOut = 210 * inv + 18;
            const rIn = Math.max(8, rOut - 46 * (0.4 + chargeT * 0.6));
            ctx.globalAlpha = Math.sin(u * Math.PI) * (0.45 + chargeT * 0.55) * fade;
            ctx.strokeStyle = i % 2 === 0 ? cHi : cHot;
            ctx.lineWidth = 2.5 + chargeT * 2.2;
            ctx.beginPath();
            ctx.moveTo(px + Math.cos(ang) * rOut, py - 8 + Math.sin(ang) * rOut * 0.82);
            ctx.lineTo(px + Math.cos(ang) * rIn, py - 8 + Math.sin(ang) * rIn * 0.82);
            ctx.stroke();
          }
          // 双重向内收缩聚能光环
          for (let rIdx = 0; rIdx < 2; rIdx++) {
            const ru = (chargeT * 2.4 + rIdx * 0.5) % 1;
            const rad = 165 * (1 - ru) + 22;
            ctx.globalAlpha = Math.sin(ru * Math.PI) * (0.52 + chargeT * 0.42) * fade;
            ctx.strokeStyle = rIdx === 0 ? cHi : cHot;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(px, py - 8, rad, 0, Math.PI * 2);
            ctx.stroke();
          }
          // 背后高压蒸汽/电浆喷射尾焰
          for (let sIdx = 0; sIdx < 5; sIdx++) {
            const su = (chargeT * 3.2 + sIdx * 0.2) % 1;
            const ex = px - (58 + su * 135) * dir;
            const ey = py - 24 + (sIdx - 2) * 16;
            ctx.globalAlpha = (1 - su) * chargeT * 0.72 * fade;
            ctx.fillStyle = sIdx % 2 === 0 ? cHi : cHot;
            ctx.beginPath();
            ctx.ellipse(ex, ey, 16 + su * 24, 5 + su * 7, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (p < 0.48) {
          // 猛烈直线撞击！纯水平零抛物线直线爆射！
          const dEase = Math.pow(dashT, 1.25);
          px = launchX + (impactX - launchX) * dEase;
          py = ramY;
          sx = 1.26;
          sy = 0.88;
          tilt = 0.11 * dir;
          overdrive = 1.0;

          // 发射口爆震环 + 沿水平直线贯穿全场的炽热尾焰与音爆锥环！
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          // 1) 发射点火冲击环（垂直扁椭圆）
          const ignAl = (1 - dashT) * fade;
          if (ignAl > 0.04) {
            ctx.save();
            ctx.translate(launchX, ramY);
            ctx.scale(0.32, 1);
            ctx.globalAlpha = ignAl * 0.92;
            ctx.strokeStyle = cHi;
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.arc(0, 0, 48 + easeOutCubic(dashT) * 170, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          // 2) 全程直线推进光束主轴（从起爆点直连机器人尾部）
          const trailX0 = Math.min(launchX, px);
          const trailW = Math.max(12, Math.abs(px - launchX));
          const beamG = ctx.createLinearGradient(launchX, ramY, px, ramY);
          beamG.addColorStop(0, isModern ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.06)');
          beamG.addColorStop(0.55, isModern ? 'rgba(34, 211, 238, 0.65)' : 'rgba(249, 115, 22, 0.65)');
          beamG.addColorStop(1, isModern ? 'rgba(167, 243, 208, 0.96)' : 'rgba(254, 240, 138, 0.96)');
          ctx.fillStyle = beamG;
          ctx.globalAlpha = pa * 0.86;
          ctx.fillRect(trailX0, ramY - 46, trailW, 92);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
          ctx.fillRect(trailX0, ramY - 14, trailW, 28);

          // 3) 14 条高速水平突破速度线
          for (let k = 0; k < 14; k++) {
            const ly = ramY - 82 + k * 12.6;
            const len = 180 + (k % 4) * 95;
            ctx.globalAlpha = pa * (k % 2 === 0 ? 0.88 : 0.56);
            ctx.strokeStyle = k % 3 === 0 ? '#ffffff' : (k % 2 === 0 ? cHi : cHot);
            ctx.lineWidth = k % 3 === 0 ? 4 : 2.2;
            ctx.beginPath();
            ctx.moveTo(px - len * dir, ly);
            ctx.lineTo(px + 34 * dir, ly);
            ctx.stroke();
          }

          // 4) 3 道沿途音爆破空椭圆环（垂直于直线冲撞轴）
          for (let m = 0; m < 3; m++) {
            const mt = clamp01(dashT - m * 0.22);
            if (mt <= 0) continue;
            const mx = launchX + (impactX - launchX) * (0.24 + m * 0.28);
            if ((dir > 0 && px < mx) || (dir < 0 && px > mx)) continue;
            ctx.save();
            ctx.translate(mx, ramY);
            ctx.scale(0.28, 1);
            ctx.globalAlpha = (1 - mt) * 0.88 * fade;
            ctx.strokeStyle = m === 2 ? '#ffffff' : cHi;
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.arc(0, 0, 56 + easeOutCubic(mt) * 145, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();

          // 3 个直线残影紧随机器人背后
          for (let g = 3; g >= 1; g--) {
            const gx = px - g * 58 * dir;
            const ga = pa * (0.34 - g * 0.08);
            if (puppetIm) {
              const r = puppetIm.height / (puppetIm.width || 1);
              const w = 264 * sx;
              this._drawSprite(ctx, puppetIm, gx, py, w, w * r * (sy / sx), { flipX: flip, rot: tilt, alpha: ga });
            } else {
              drawPuppetFallback(gx, py, sx, sy, tilt, 1.0, ga);
            }
          }
        } else {
          // 撞击顿帧 + 过载碾压死死顶在敌方身前，炉芯过载龟裂发白！
          const jitterX = Math.sin(p * 165) * (10 + grindT * 5);
          const jitterY = Math.cos(p * 148) * 5;
          px = impactX + jitterX;
          py = ramY + jitterY;
          sx = 1.16 + grindT * 0.20;
          sy = 0.94 + grindT * 0.16;
          tilt = 0.06 * dir;
          overdrive = 1.0;

          // 过载裂纹电弧从炉芯向外炸射
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = pa * (0.65 + grindT * 0.35);
          for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2 + grindT * 1.1;
            const rLen = 75 + grindT * 125;
            ctx.strokeStyle = a % 2 === 0 ? '#ffffff' : cHi;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(px, py - 8);
            ctx.lineTo(px + Math.cos(ang + 0.14) * rLen * 0.52, py - 8 + Math.sin(ang - 0.12) * rLen * 0.52);
            ctx.lineTo(px + Math.cos(ang) * rLen, py - 8 + Math.sin(ang) * rLen);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 绘制天工木傀主体（优先高清贴图，source-over 清晰锐利）
        if (puppetIm) {
          const r = puppetIm.height / (puppetIm.width || 1);
          const w = 264 * sx;
          const h = 264 * r * sy;
          this._drawSprite(ctx, puppetIm, px, py, w, h, { flipX: flip, rot: tilt, alpha: pa });
        } else {
          drawPuppetFallback(px, py, sx, sy, tilt, overdrive, pa);
        }

        // 直线冲撞贴图与撞击瞬间冲击波（对应 Hit 1 @ p ≈ 0.465）
        if (p >= 0.43) {
          const ht = clamp01((p - 0.43) / 0.22);
          if (slamIm && !isModern) {
            const sr = slamIm.height / (slamIm.width || 1);
            const sw = 560 * (0.76 + 0.34 * easeOutCubic(ht));
            this._drawSprite(ctx, slamIm, dst.x - 16 * dir, ramY, sw, sw * sr, { flipX: flip, alpha: Math.sin(ht * Math.PI) });
          }
          // 垂直重撞破空冲击波
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(dst.x, ramY);
          ctx.scale(0.36, 1.15);
          ctx.globalAlpha = (1 - ht) * fade * 0.92;
          ctx.strokeStyle = cHi;
          ctx.lineWidth = 10 * (1 - ht * 0.5);
          ctx.beginPath();
          ctx.arc(0, 0, 52 + easeOutCubic(ht) * 235, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          this._drawShockwave(ctx, dst.x, ramY, 48 + easeOutCubic(ht) * 270, (1 - ht) * fade, cMid, cDeep);
        }
      }

      // 4) 第二阶段高潮（0.59 -> 0.98）：过载核心熔毁大爆炸 + 天工木傀彻底散架，30 枚甲片/齿轮/蓝图页漫天飞溅！（对应 Hit 2 + 散架）
      if (p >= 0.59) {
        const bt = clamp01((p - 0.59) / 0.39);
        const ba = (bt < 0.14 ? bt / 0.14 : clamp01((1 - bt) / 0.86)) * fade;
        if (ultIm && !isModern) {
          const ur = ultIm.height / (ultIm.width || 1);
          const uw = 600 * (0.64 + 0.48 * easeOutCubic(Math.min(1, bt * 2.1)));
          this._drawSprite(ctx, ultIm, dst.x, ramY - 12, uw, uw * ur, { rot: bt * 0.22 * dir, alpha: ba });
        } else {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const bg = ctx.createRadialGradient(dst.x, ramY, 12, dst.x, ramY, 315 * easeOutCubic(Math.min(1, bt * 2.0)));
          bg.addColorStop(0, isModern ? `rgba(236, 253, 245, ${ba * 0.98})` : `rgba(255, 251, 235, ${ba * 0.98})`);
          bg.addColorStop(0.30, isModern ? `rgba(52, 211, 153, ${ba * 0.84})` : `rgba(251, 191, 36, ${ba * 0.84})`);
          bg.addColorStop(0.65, isModern ? `rgba(6, 182, 212, ${ba * 0.50})` : `rgba(234, 88, 12, ${ba * 0.50})`);
          bg.addColorStop(1, isModern ? 'rgba(6, 95, 70, 0)' : 'rgba(180, 83, 9, 0)');
          ctx.fillStyle = bg;
          ctx.beginPath(); ctx.arc(dst.x, ramY, 315, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        this._drawShockwave(ctx, dst.x, ramY, 62 + easeOutCubic(bt) * 375, (1 - bt) * fade, cHi, cBlast);
        this._drawShockwave(ctx, dst.x, ramY, 40 + easeOutCubic(bt) * 265, (1 - bt) * fade * 0.92, cHot, cRed);

        // 爆裂后清晰显形的高清散架残骸坠落定格（随后由舞台常驻散架木傀无缝接管！）
        if (brokenIm && bt > 0.08) {
          const dt = clamp01((bt - 0.08) / 0.88);
          const fall = easeOutCubic(Math.min(1, dt * 2.4));
          const bounce = dt > 0.35 && dt < 0.65 ? -Math.sin(((dt - 0.35) / 0.30) * Math.PI) * 14 : 0;
          const bx = dst.x - (16 + fall * 28) * dir;
          const by = ramY - 14 + fall * 68 + bounce;
          const br = brokenIm.height / (brokenIm.width || 1);
          const bw = 270 * (0.86 + 0.16 * fall);
          const bAl = (dt < 0.14 ? dt / 0.14 : (dt > 0.72 ? clamp01((1 - dt) / 0.28) : 1)) * fade;
          this._drawSprite(ctx, brokenIm, bx, by, bw, bw * br, { flipX: flip, alpha: bAl });
        }

        // 30 枚散架飞溅的重木/白钛甲板、旋转齿轮与图页！
        const sAl = (1 - bt) * fade;
        for (let i = 0; i < 30; i++) {
          const ang = (i / 30) * Math.PI * 2 + 0.14;
          const spd = 135 + (i % 5) * 68;
          const dist = 36 + easeOutCubic(bt) * spd;
          const sx = dst.x + Math.cos(ang) * dist;
          const sy = ramY + Math.sin(ang) * dist * 0.78 - Math.sin(bt * Math.PI) * 64 + bt * bt * 108;
          if (i % 3 === 0) {
            drawCog(sx, sy, 14 + (i % 3) * 5, 6, bt * 10 + i, cMid, sAl);
          } else if (i % 3 === 1) {
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(ang + bt * 7.2);
            ctx.globalAlpha = sAl;
            ctx.fillStyle = isModern ? '#e2e8f0' : '#78350f';
            ctx.strokeStyle = isModern ? '#22d3ee' : '#f59e0b';
            ctx.lineWidth = 1.6;
            ctx.fillRect(-17, -6, 34, 12);
            ctx.strokeRect(-17, -6, 34, 12);
            ctx.restore();
          } else {
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(ang - bt * 4.6);
            ctx.globalAlpha = sAl * 0.92;
            ctx.fillStyle = isModern ? '#a7f3d0' : '#fef3c7';
            ctx.strokeStyle = isModern ? '#059669' : '#b45309';
            ctx.lineWidth = 1.2;
            ctx.fillRect(-11, -14, 22, 28);
            ctx.strokeRect(-11, -14, 22, 28);
            ctx.restore();
          }
        }
      }
      return;
    }

    // 49. 岳飞：满江红（水墨山河长卷 + 赤梅漫天 → 一段沥泉神枪破阵 → 二段金翅大鹏裂云掠袭 → 逆风/预览三段「直捣黄龙」大鹏天降崩山 + 精忠回春！）
    if (id === 'yuefei') {
      const fade = p > 0.90 ? clamp01((1 - p) / 0.10) : clamp01(p / 0.05);
      const spearIm = this._getAtkSprite('yuefei');
      const rocIm = this._getSprite('yuefei_roc');
      const ultIm = this._getSprite('yuefei_ult');
      const flip = dir < 0;
      const isPreview = !!(this._canvas && this._canvas.classList.contains('preview-mode'));
      const hasThirdDive = isPreview || !!(this._extra && this._extra.yuefeiUnderdog);

      // 1) 水墨山河长卷 + 满江红赤霞气场（0.00 -> 0.94）
      ctx.save();
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, `rgba(28, 12, 16, ${0.58 * fade})`);
      sky.addColorStop(0.55, `rgba(74, 18, 22, ${0.30 * fade})`);
      sky.addColorStop(1, `rgba(15, 17, 23, ${0.46 * fade})`);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 远近两重水墨群峰轮廓
      const mAl = fade * 0.42;
      ctx.fillStyle = `rgba(15, 23, 42, ${mAl})`;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, 560);
      ctx.lineTo(220, 420);
      ctx.lineTo(440, 520);
      ctx.lineTo(720, 355);
      ctx.lineTo(980, 490);
      ctx.lineTo(1220, 390);
      ctx.lineTo(W, 510);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // 水墨云环绕战圈
      ctx.strokeStyle = `rgba(226, 232, 240, ${0.24 * fade})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(dst.x, dst.y - 10, 265 + easeOutCubic(p) * 75, -Math.PI * 0.8, Math.PI * 0.65);
      ctx.stroke();
      ctx.restore();

      // 辅助：威严黑金大鹏展翅（无贴图时呈现极具识别度的展翼黑金大鹏法相）
      const drawGoldenRocFallback = (cx, cy, sc, ang, flapPhase, a) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.scale((flip ? -1 : 1) * sc, sc);
        ctx.globalAlpha = clamp01(a);
        const wingY = Math.sin(flapPhase) * 18;
        // 双翼黑金主羽
        for (const sy of [-1, 1]) {
          const wg = ctx.createLinearGradient(-40, 0, -140, sy * 125);
          wg.addColorStop(0, '#18181b');
          wg.addColorStop(0.55, '#78350f');
          wg.addColorStop(1, '#facc15');
          ctx.fillStyle = wg;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(46, sy * 8);
          ctx.quadraticCurveTo(-18, sy * (112 + wingY * sy), -138, sy * (132 + wingY));
          ctx.lineTo(-104, sy * (64 + wingY * 0.5));
          ctx.lineTo(-124, sy * (42 + wingY * 0.4));
          ctx.lineTo(-64, sy * 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // 鹏首、鹰喙与尾羽
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(98, 0);
        ctx.lineTo(54, -18);
        ctx.lineTo(-76, -12);
        ctx.lineTo(-118, -28);
        ctx.lineTo(-96, 0);
        ctx.lineTo(-118, 28);
        ctx.lineTo(-76, 12);
        ctx.lineTo(54, 18);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(64, -4, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };

      // 2) 第一段（0.08 -> 0.48）：沥泉神枪破云斜贯，寒银枪芒裹挟赤红枪缨与水墨劲风！
      const t1 = clamp01((p - 0.08) / 0.38);
      if (t1 > 0 && t1 < 1) {
        const a1 = Math.sin(t1 * Math.PI) * fade;
        const sx = src.x + 80 * dir + (dst.x + 85 * dir - (src.x + 80 * dir)) * easeOutCubic(t1);
        const sy = src.y - 36 + (dst.y + 10 - (src.y - 36)) * easeOutCubic(t1);
        if (spearIm) {
          const sr = spearIm.height / (spearIm.width || 1);
          const sw = 600;
          this._drawSprite(ctx, spearIm, sx, sy, sw, sw * sr, { flipX: flip, rot: 0.06 * dir, alpha: a1 });
        } else {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(sx, sy);
          ctx.rotate(0.08 * dir);
          ctx.scale(flip ? -1 : 1, 1);
          ctx.globalAlpha = a1;
          // 银金沥泉龙枪光束 + 赤红长缨
          const lg = ctx.createLinearGradient(-260, 0, 220, 0);
          lg.addColorStop(0, 'rgba(220, 38, 38, 0)');
          lg.addColorStop(0.45, 'rgba(239, 68, 68, 0.85)');
          lg.addColorStop(0.75, 'rgba(254, 240, 138, 0.96)');
          lg.addColorStop(1, '#ffffff');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.moveTo(230, 0);
          ctx.lineTo(-40, -24);
          ctx.lineTo(-270, -5);
          ctx.lineTo(-270, 5);
          ctx.lineTo(-40, 24);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        if (t1 > 0.36) {
          const ht = clamp01((t1 - 0.36) / 0.64);
          this._drawShockwave(ctx, dst.x, dst.y, 40 + easeOutCubic(ht) * 235, (1 - ht) * fade, '#ef4444', 'rgba(251,191,36,0.92)');
        }
      }

      // 3) 第二段（0.34 -> 0.72）：金翅大鹏自九霄斜俯冲掠袭敌阵，卷起满天金羽与水墨风暴！
      const t2 = clamp01((p - 0.34) / 0.38);
      if (t2 > 0 && t2 < 1) {
        const a2 = Math.sin(t2 * Math.PI) * fade;
        const rx = src.x - 90 * dir + (dst.x + 210 * dir - (src.x - 90 * dir)) * easeOutCubic(t2);
        const ry = 135 + (dst.y + 18 - 135) * easeInQuad(Math.min(1, t2 * 1.15)) - Math.sin(t2 * Math.PI) * 55;
        const swoopAng = (0.20 - t2 * 0.30) * dir;
        if (rocIm) {
          const rr = rocIm.height / (rocIm.width || 1);
          const rw = 540;
          this._drawSprite(ctx, rocIm, rx, ry, rw, rw * rr, { flipX: flip, rot: swoopAng, alpha: a2 });
        } else {
          drawGoldenRocFallback(rx, ry, 1.38, swoopAng, p * 22, a2);
        }
        if (t2 > 0.42) {
          const ht2 = clamp01((t2 - 0.42) / 0.58);
          this._drawShockwave(ctx, dst.x, dst.y, 50 + easeOutCubic(ht2) * 285, (1 - ht2) * fade, '#facc15', 'rgba(239,68,68,0.92)');
        }
      }

      // 4) 第三段高潮（逆风触发或预览模式：0.60 -> 0.98）「直捣黄龙」墨云旋涡开天 + 金羽赤柱垂直天降崩山 + 精忠回春金环！
      if (hasThirdDive && p >= 0.60) {
        const t3 = clamp01((p - 0.60) / 0.38);
        const a3 = (t3 < 0.14 ? t3 / 0.14 : clamp01((1 - t3) / 0.86)) * fade;
        const drop = easeOutCubic(Math.min(1, t3 * 3.4));
        const diveY = -40 + (dst.y + 30) * drop;
        if (ultIm) {
          const ur = ultIm.height / (ultIm.width || 1);
          const uh = 626 * (0.94 + 0.08 * drop);
          const uw = uh / ur;
          const centerY = 334;
          const topY = centerY - uh * 0.5;
          const revealH = Math.max(48, uh * Math.min(1, 0.24 + drop * 0.76));
          const shakeX = drop >= 0.85 ? Math.sin(t3 * 92) * 4.5 * (1 - t3) : 0;
          ctx.save();
          ctx.beginPath();
          ctx.rect(dst.x - uw * 0.62, topY - 16, uw * 1.24, revealH + 24);
          ctx.clip();
          this._drawSprite(ctx, ultIm, dst.x + shakeX, centerY, uw, uh, { flipX: flip, alpha: a3 });
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const pg = ctx.createLinearGradient(dst.x - 125, 0, dst.x + 125, 0);
          pg.addColorStop(0, 'rgba(220, 38, 38, 0)');
          pg.addColorStop(0.32, `rgba(239, 68, 68, ${a3 * 0.72})`);
          pg.addColorStop(0.50, `rgba(254, 240, 138, ${a3 * 0.98})`);
          pg.addColorStop(0.68, `rgba(239, 68, 68, ${a3 * 0.72})`);
          pg.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = pg;
          ctx.fillRect(dst.x - 125, 0, 250, diveY + 45);
          ctx.restore();
        }
        if (drop > 0.75) {
          const st = clamp01((t3 - 0.22) / 0.78);
          this._drawShockwave(ctx, dst.x, dst.y + 24, 65 + easeOutCubic(st) * 355, (1 - st) * fade, '#fde047', 'rgba(220,38,38,0.95)');
          this._drawShockwave(ctx, dst.x, dst.y + 24, 40 + easeOutCubic(st) * 245, (1 - st) * fade, '#ef4444', 'rgba(254,240,138,0.90)');
          // 岳飞脚下精忠回春暖金护光环
          this._drawShockwave(ctx, src.x, src.y + 42, 36 + easeOutCubic(st) * 145, (1 - st) * fade * 0.85, '#4ade80', 'rgba(253,224,71,0.85)');
        }
      }

      // 全程漫天飞舞的赤红梅花瓣与金翅落羽
      ctx.save();
      for (let i = 0; i < 26; i++) {
        const u = ((p * 1.45 + i * 0.073) % 1);
        const px = ((i * 197) % W) + dir * u * 260;
        const py = 70 + ((i * 89) % 520) + Math.sin(u * Math.PI * 2 + i) * 34 + u * 85;
        const pa = Math.sin(u * Math.PI) * fade * 0.88;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(u * 5.2 + i);
        ctx.globalAlpha = pa;
        ctx.fillStyle = i % 3 === 0 ? '#facc15' : '#ef4444';
        ctx.beginPath();
        ctx.ellipse(0, 0, i % 3 === 0 ? 11 : 7, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 45. 奢香夫人：引蛊归巢（彝族银铃火舞法阵在敌身绽放 -> 巨大碧金灵蛊噬血冲出并沿翡翠金丝弧线飞回奢香身边 -> 治愈光环盛放，新蛊重落敌身！）
    if (id === 'shexiang') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.06);
      const mandalaIm = this._getSprite('shexiang_ult');
      const guIm = this._getAtkSprite('shexiang_gu');
      const torchIm = this._getAtkSprite('shexiang');

      // 背景暖焰翡翠微晕（纯径向渐变，零 shadowBlur）
      ctx.save();
      const bgGlow = ctx.createRadialGradient(dst.x, dst.y, 20, dst.x, dst.y, 380);
      bgGlow.addColorStop(0, `rgba(16, 185, 129, ${0.34 * fade})`);
      bgGlow.addColorStop(0.55, `rgba(234, 88, 12, ${0.18 * fade})`);
      bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      // 第 1 拍（0.02 -> 0.56）：敌身绽放旋转彝族银铃灵蛊大阵（shexiang_ult.png）
      if (mandalaIm && p >= 0.02 && p <= 0.62) {
        const mt = clamp01((p - 0.02) / 0.24);
        const mFade = p > 0.48 ? clamp01((0.62 - p) / 0.14) : 1;
        const sz = 490 * (0.45 + 0.62 * easeOutBack(mt));
        this._drawSprite(ctx, mandalaIm, dst.x, dst.y - 6, sz, sz, {
          rot: p * 0.85 * dir,
          alpha: fade * mFade * 0.94,
        });
      }

      // 第 1.5 拍（0.04 -> 0.42）：奢香高举火把甩出焰带召蛊
      if (torchIm && p >= 0.04 && p <= 0.46) {
        const tt = clamp01((p - 0.04) / 0.36);
        const tRatio = torchIm.height / (torchIm.width || 1);
        const tw = 460 * (0.72 + 0.34 * easeOutCubic(tt));
        const tx = src.x + (dst.x - src.x) * easeOutCubic(tt) * 0.46;
        const ty = src.y - 28 - Math.sin(tt * Math.PI) * 44;
        const tFade = p > 0.34 ? clamp01((0.46 - p) / 0.12) : 1;
        this._drawSprite(ctx, torchIm, tx, ty, tw, tw * tRatio, {
          flipX: flip,
          rot: -0.10 * dir,
          alpha: fade * tFade * 0.90,
        });
      }

      // 第 2 拍（0.34 -> 0.52）：灵蛊噬血爆发冲击波（精准卡 0.40 伤害落地帧）
      if (p >= 0.36 && p <= 0.66) {
        const bt = clamp01((p - 0.36) / 0.30);
        this._drawShockwave(ctx, dst.x, dst.y, 44 + easeOutCubic(bt) * 265, (1 - bt) * fade, '#34d399', 'rgba(249, 115, 22, 0.88)');
        this._drawShockwave(ctx, dst.x, dst.y, 26 + easeOutCubic(bt) * 195, (1 - bt) * fade * 0.9, '#fef08a', 'rgba(16, 185, 129, 0.85)');
      }

      // 第 3 拍（0.36 -> 0.78）：巨大碧金灵蛊吸饱生机，拖曳双股翡翠金丝从敌方飞回奢香！
      if (p >= 0.36 && p <= 0.80) {
        const rt = clamp01((p - 0.36) / 0.38);
        const rEase = easeOutCubic(rt);
        const gx = dst.x + (src.x - dst.x) * rEase;
        const gy = dst.y - 16 + (src.y - dst.y) * rEase - Math.sin(rt * Math.PI) * 155;

        // 翡翠与炽金双股生命汲取光带
        ctx.save();
        const beamAl = (p > 0.70 ? clamp01((0.80 - p) / 0.10) : 1) * fade;
        const midX = (dst.x + src.x) * 0.5;
        const midY = Math.min(dst.y, src.y) - 175;
        ctx.beginPath();
        ctx.moveTo(dst.x, dst.y - 12);
        ctx.quadraticCurveTo(midX, midY, gx, gy);
        ctx.strokeStyle = `rgba(52, 211, 153, ${0.82 * beamAl})`;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.90 * beamAl})`;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();

        if (guIm) {
          const gRatio = guIm.height / (guIm.width || 1);
          // 灵蛊从敌方飞回奢香方向与 dir 相反，严格校验朝向防倒立
          const backFlip = dir > 0;
          const gw = 235 * (0.92 + 0.28 * Math.sin(rt * Math.PI));
          const gFade = p > 0.72 ? clamp01((0.80 - p) / 0.08) : 1;
          this._drawSprite(ctx, guIm, gx, gy, gw, gw * gRatio, {
            flipX: backFlip,
            rot: (backFlip ? 1 : -1) * (0.24 - rt * 0.42),
            alpha: fade * gFade,
          });
        }
      }

      // 第 4 拍（0.66 -> 0.98）：奢香脚下盛放翡翠回春莲环，并弹射 1 只新灵蛊重新飞落敌身！
      if (p >= 0.66) {
        const ht = clamp01((p - 0.66) / 0.32);
        this._drawShockwave(ctx, src.x, src.y + 18, 38 + easeOutCubic(ht) * 215, (1 - ht) * fade, '#4ade80', 'rgba(253, 224, 71, 0.85)');
        if (mandalaIm && p <= 0.92) {
          const hSz = 340 * (0.65 + 0.40 * easeOutCubic(ht));
          this._drawSprite(ctx, mandalaIm, src.x, src.y - 6, hSz, hSz, {
            rot: -p * 1.1 * dir,
            alpha: (1 - ht) * fade * 0.78,
          });
        }
        if (guIm && p >= 0.74) {
          const pt = clamp01((p - 0.74) / 0.22);
          const nx = src.x + (dst.x - src.x) * easeOutCubic(pt);
          const ny = src.y - 24 - Math.sin(pt * Math.PI) * 115;
          const gRatio = guIm.height / (guIm.width || 1);
          const nw = 135 * (0.72 + 0.30 * pt);
          this._drawSprite(ctx, guIm, nx, ny, nw, nw * gRatio, {
            flipX: flip,
            rot: -0.14 * dir,
            alpha: fade * (pt > 0.85 ? (1 - pt) / 0.15 : 1),
          });
        }
      }

      // 全程飞舞红花瓣与翡翠萤火
      ctx.save();
      for (let i = 0; i < 22; i++) {
        const u = ((p * 1.35 + i * 0.083) % 1);
        const px = dst.x + (src.x - dst.x) * u + Math.sin(u * Math.PI * 3 + i) * 65;
        const py = dst.y - 30 + Math.cos(u * Math.PI * 2 + i * 1.7) * 95 - Math.sin(u * Math.PI) * 85;
        const pa = Math.sin(u * Math.PI) * fade * 0.86;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(u * 4.8 + i);
        ctx.globalAlpha = pa;
        ctx.fillStyle = i % 2 === 0 ? '#34d399' : '#f43f5e';
        ctx.beginPath();
        ctx.ellipse(0, 0, i % 2 === 0 ? 6 : 9, i % 2 === 0 ? 6 : 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 46. 萧绰：御驾亲征（大辽霜风扫场 -> 霜红凤翼长鞭光枪贯阵 -> 海东青携冰羽自苍穹连环俯冲撕裂猎物！）
    if (id === 'xiaochuo') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.06);
      const spearIm = this._getSprite('xiaochuo_ult');
      const falconIm = this._getSprite('xiaochuo_falcon');
      const whipIm = this._getAtkSprite('xiaochuo');
      const extraDives = Math.max(0, Math.min(3, this._extra.xiaochuoPreyConsumed || (this._extra.isPreview ? 2 : 0)));

      // 全屏霜蓝绯红极风速度线
      ctx.save();
      const windAl = Math.sin(p * Math.PI) * fade * 0.48;
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 18; i++) {
        const ly = 75 + ((i * 41) % 620);
        const shift = ((p * 2200 + i * 163) % (W + 360)) - 180;
        const lx = dir > 0 ? shift : (W - shift);
        ctx.strokeStyle = i % 3 === 0 ? `rgba(251, 113, 133, ${windAl})` : `rgba(186, 230, 253, ${windAl})`;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx - 130 * dir, ly + 18);
        ctx.stroke();
      }
      ctx.restore();

      // 第 1 拍（0.04 -> 0.44）：萧绰挥动绯红霜鞭疾抽破阵（xiaochuo.png）
      if (whipIm && p >= 0.04 && p <= 0.48) {
        const wt = clamp01((p - 0.04) / 0.34);
        const wRatio = whipIm.height / (whipIm.width || 1);
        const ww = 660 * (0.76 + 0.34 * easeOutCubic(wt));
        const wx = src.x + (dst.x - src.x) * easeOutCubic(Math.min(1, wt * 1.15));
        const wy = dst.y - 16;
        const wFade = p > 0.36 ? clamp01((0.48 - p) / 0.12) : 1;
        this._drawSprite(ctx, whipIm, wx, wy, ww, ww * wRatio, {
          flipX: flip,
          rot: -0.05 * dir,
          alpha: fade * wFade * 0.96,
        });
      }

      // 第 2 拍（0.24 -> 0.70）：御驾亲征巨幅金红冰漩鹰枪横贯战场（xiaochuo_ult.png）
      if (spearIm && p >= 0.24 && p <= 0.74) {
        const st = clamp01((p - 0.24) / 0.38);
        const sRatio = spearIm.height / (spearIm.width || 1);
        const sw = 820 * (0.82 + 0.26 * easeOutCubic(st));
        const sx = src.x - 40 * dir + (dst.x - src.x + 120 * dir) * easeOutCubic(st);
        const sy = dst.y - 10;
        const sFade = p > 0.58 ? clamp01((0.74 - p) / 0.16) : 1;
        this._drawSprite(ctx, spearIm, sx, sy, sw, sw * sRatio, {
          flipX: flip,
          rot: 0,
          alpha: fade * sFade * 0.98,
        });
        if (p >= 0.36 && p <= 0.62) {
          const bt = clamp01((p - 0.36) / 0.26);
          this._drawShockwave(ctx, dst.x, dst.y, 48 + easeOutCubic(bt) * 260, (1 - bt) * fade, '#fb7185', 'rgba(125, 211, 252, 0.92)');
        }
      }

      // 第 3 拍（0.40 -> 0.96）：海东青白隼携冰羽自苍穹连环俯冲撕裂敌阵（基础 1 次 + 每层猎物追加 1 次，严格防倒立）
      if (falconIm && p >= 0.40) {
        const totalDives = 1 + extraDives;
        const fRatio = falconIm.height / (falconIm.width || 1);
        for (let k = 0; k < totalDives; k++) {
          const t0 = 0.40 + k * 0.11;
          const dur = 0.28;
          if (p < t0 || p > t0 + dur) continue;
          const dt = clamp01((p - t0) / dur);
          const fromLeft = (k % 2 === 0) ? (dir > 0) : (dir < 0);
          const diveDir = fromLeft ? 1 : -1;
          const startX = dst.x - diveDir * 440;
          const startY = dst.y - 310 - (k % 2) * 36;
          const endX = dst.x + diveDir * 240;
          const endY = dst.y + 85;
          const e = easeInQuad(Math.min(1, dt * 1.15));
          const fx = startX + (endX - startX) * e;
          const fy = startY + (endY - startY) * e;
          const fw = 360 * (0.88 + 0.22 * Math.sin(dt * Math.PI));
          const fAl = (dt < 0.14 ? dt / 0.14 : (dt > 0.78 ? (1 - dt) / 0.22 : 1)) * fade;
          // xiaochuo_falcon.png 原本朝右下俯冲：从左往右俯冲不翻转，从右往左俯冲水平镜像（绝不倒立）
          this._drawSprite(ctx, falconIm, fx, fy, fw, fw * fRatio, {
            flipX: !fromLeft,
            rot: 0.12 * diveDir,
            alpha: fAl,
          });
          if (dt >= 0.48 && dt <= 0.88) {
            const bt = clamp01((dt - 0.48) / 0.40);
            this._drawShockwave(ctx, dst.x, dst.y, 32 + easeOutCubic(bt) * 210, (1 - bt) * fade, '#bae6fd', 'rgba(251, 191, 36, 0.90)');
          }
        }
      }

      // 全程飘散银白鹰羽与霜晶
      ctx.save();
      for (let i = 0; i < 24; i++) {
        const u = ((p * 1.55 + i * 0.071) % 1);
        const px = ((i * 193) % W) + dir * u * 280;
        const py = 50 + ((i * 97) % 540) + u * 120;
        const pa = Math.sin(u * Math.PI) * fade * 0.88;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(u * 4.6 + i);
        ctx.globalAlpha = pa;
        ctx.fillStyle = i % 3 === 0 ? '#f8fafc' : (i % 3 === 1 ? '#7dd3fc' : '#fda4af');
        ctx.beginPath();
        ctx.ellipse(0, 0, i % 3 === 0 ? 12 : 7, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 49. 屋大维：奥古斯都（漆黑高大罗马盾墙矛林合围压暗 + 凯旋门显圣 + 三支燃金投枪抛物线齐射 + 鹰旗轰然插地！）
    if (id === 'octavian') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.06);
      const wallIm = this._getWebpSprite('octavian_encircle_wall') || this._getWebpSprite('octavian_legion_silhouette');
      const archIm = this._getWebpSprite('octavian_arch');
      const pilIm = this._getWebpSprite('octavian_pilum');
      const flagIm = this._getWebpSprite('octavian_flag');
      const isPv = !!(this._extra && this._extra.isPreview);

      // 敌方亮区急剧收缩的罗马窒息暗幕
      const enc = easeOutCubic(clamp01(p / 0.42));
      const grad = ctx.createRadialGradient(dst.x, dst.y, 130, dst.x, dst.y, 460);
      grad.addColorStop(0, 'rgba(10, 2, 4, 0)');
      grad.addColorStop(0.62, `rgba(18, 4, 8, ${(0.72 * enc * fade).toFixed(3)})`);
      grad.addColorStop(1, `rgba(6, 1, 3, ${(0.88 * enc * fade).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // 金色凯旋门在中央远景浮现
      if (archIm && p >= 0.06) {
        const at = clamp01((p - 0.06) / 0.34);
        const aw = (isPv ? 520 : 680) * (0.86 + 0.18 * easeOutCubic(at));
        const ah = aw * (archIm.height / (archIm.width || 1));
        this._drawSprite(ctx, archIm, W * 0.5, isPv ? 445 : 425, aw, ah, { alpha: fade * at * 0.86 });
      }

      // 两侧高大漆黑罗马盾墙矛林合围逼近
      if (wallIm) {
        const lt = easeOutCubic(clamp01(p / 0.48));
        const lw = isPv ? 540 : 760;
        const lh = lw * (wallIm.height / (wallIm.width || 1));
        const leftX = isPv ? (220 + lt * 195) : (40 + lt * 330);
        const rightX = isPv ? (W - 220 - lt * 195) : (W - 40 - lt * 330);
        const wy = isPv ? 525 : 532;
        this._drawSprite(ctx, wallIm, leftX, wy, lw, lh, { flipX: false, alpha: fade * lt * 0.94 });
        this._drawSprite(ctx, wallIm, rightX, wy, lw, lh, { flipX: true, alpha: fade * lt * 0.94 });
      }

      // 第 1 拍（0.10 -> 0.56）：三支燃金投枪高抛物线依次扎入敌阵
      if (pilIm) {
        for (let k = 0; k < 3; k++) {
          const t0 = 0.10 + k * 0.09;
          const dur = 0.30;
          if (p < t0 || p > t0 + dur + 0.12) continue;
          const u = clamp01((p - t0) / dur);
          const sx = src.x + 40 * dir;
          const sy = src.y - 60 - k * 20;
          const ex = dst.x + (k - 1) * 40 * dir;
          const ey = dst.y + 34;
          const arcH = (isPv ? 155 : 210) + k * 22;
          const px = sx + (ex - sx) * u;
          const py = sy + (ey - sy) * u - Math.sin(u * Math.PI) * arcH;
          const dx = ex - sx;
          const dy = (ey - sy) - Math.cos(u * Math.PI) * Math.PI * arcH;
          const ang = Math.atan2(dy, dx);
          const pw = isPv ? 250 : 300;
          const ph = pw * (pilIm.height / (pilIm.width || 1));
          const pAl = p > t0 + dur ? clamp01((t0 + dur + 0.12 - p) / 0.12) : 1;
          this._drawSprite(ctx, pilIm, px, py, pw, ph, {
            rot: ang,
            flipY: dx < 0,
            alpha: fade * pAl * 0.96,
          });
        }
      }

      // 第 2 拍（0.42 -> 0.96）：巨幅罗马金鹰红旌旗自正上方轰然竖直插地！
      if (flagIm && p >= 0.42) {
        const ft = clamp01((p - 0.42) / 0.18);
        const topY = isPv ? 120 : -180;
        const fy = topY + (dst.y - 26 - topY) * easeInQuad(ft);
        const fh = isPv ? 350 : 470;
        const fw = fh * (flagIm.width / (flagIm.height || 1));
        this._drawSprite(ctx, flagIm, dst.x, fy, fw, fh, { flipX: flip, alpha: fade * 0.98 });
        if (p >= 0.58) {
          const bt = clamp01((p - 0.58) / 0.36);
          this._drawShockwave(ctx, dst.x, dst.y + 60, 50 + easeOutCubic(bt) * 290, (1 - bt) * fade, '#fde047', 'rgba(220, 38, 38, 0.90)');
        }
      }
      return;
    }

    // 50. 汉谟拉比：法典宣判（青金圆印悬顶锁定 + 双道赤金锁链斜绷束缚 + 黑石法典碑垂直镇压砸地！）
    if (id === 'hammurabi') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.06);
      const sealIm = this._getWebpSprite('hammurabi_seal');
      const chainIm = this._getWebpSprite('hammurabi_chain');
      const steleIm = this._getWebpSprite('hammurabi_stele');
      const isPv = !!(this._extra && this._extra.isPreview);

      if (sealIm) {
        const st = easeOutBack(clamp01(p / 0.24));
        const sz = (isPv ? 340 : 430) * Math.min(1.08, st);
        this._drawSprite(ctx, sealIm, dst.x, dst.y + 6, sz, sz, {
          rot: p * 1.45 * dir,
          alpha: fade * 0.88,
        });
      }

      if (chainIm && p >= 0.14 && p <= 0.74) {
        const ct = clamp01((p - 0.14) / 0.22);
        const cFade = p > 0.60 ? clamp01((0.74 - p) / 0.14) : 1;
        const cw = (isPv ? 480 : 620) * easeOutCubic(ct);
        const ch = cw * (chainIm.height / (chainIm.width || 1));
        this._drawSprite(ctx, chainIm, dst.x, dst.y - 6, cw, ch, { rot: 0.42, alpha: fade * cFade * 0.94 });
        this._drawSprite(ctx, chainIm, dst.x, dst.y + 8, cw, ch, { rot: -0.42, alpha: fade * cFade * 0.94 });
      }

      if (steleIm && p >= 0.38) {
        const dt = clamp01((p - 0.38) / 0.19);
        const topY = isPv ? 90 : -220;
        const sy = topY + (dst.y - 10 - topY) * easeInQuad(dt);
        const sh = isPv ? 370 : 500;
        const sw = sh * (steleIm.width / (steleIm.height || 1));
        this._drawSprite(ctx, steleIm, dst.x, sy, sw, sh, { alpha: fade * 0.98 });
        if (p >= 0.56) {
          const bt = clamp01((p - 0.56) / 0.38);
          this._drawShockwave(ctx, dst.x, dst.y + 68, 55 + easeOutCubic(bt) * 300, (1 - bt) * fade, '#60a5fa', 'rgba(250, 204, 21, 0.92)');
        }
      }
      return;
    }

    // 51. 牛顿：万有引力（动态物理公式实时演算 + 满重力火影手游级「全屏异空间星穹奥义」切场轰砸淡出结算！）
    if (id === 'newton') {
      const apIm = this._getWebpSprite('newton_apple');
      const cosmicIm = this._getWebpSprite('newton_cosmic_apple') || apIm;
      const auraIm = this._getWebpSprite('newton_singularity_aura');
      const bgIm = this._getWebpSprite('newton_ult_domain_bg');
      const prIm = this._getWebpSprite('newton_prism_burst');
      const superIm = this._getWebpSprite('newton_prism_supernova');
      const isPv = !!(this._extra && this._extra.isPreview);
      const isFullMass = !!((this._extra && this._extra.newtonFullMass));
      const massRatio = clamp01((this._extra && this._extra.newtonMass != null ? this._extra.newtonMass : 15) / 30);

      // 实时物理公式流绘制器（60fps 零重度 shadowBlur，随苹果运动实时重算距离/引力/速度/动能/微积分）
      const drawFormulaTag = (x, y, formula, reading, alpha, opts = {}) => {
        if (alpha <= 0.02) return;
        const {
          size = 19,
          color = '#e0f2fe',
          readColor = '#fde047',
          align = 'left',
          critical = false,
          scale = 1,
        } = opts;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.globalAlpha = clamp01(alpha);
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';

        // 可选半透明暗靛科技底板（常规模式下彻底隔绝底层题板/背景干扰，字字清晰）
        if (opts.pill) {
          ctx.font = `italic 700 ${size}px "Georgia", "Cambria Math", "Times New Roman", serif`;
          const w1 = ctx.measureText(formula).width;
          ctx.font = `700 ${Math.round(size * 0.78)}px "Consolas", "Courier New", monospace`;
          const w2 = reading ? ctx.measureText(reading).width : 0;
          const bw = Math.max(w1, w2) + 24;
          const bh = reading ? (size * 2.28) : (size * 1.48);
          const bx = align === 'right' ? -bw + 10 : (align === 'center' ? -bw * 0.5 : -10);
          const by = -size * 0.68;
          ctx.fillStyle = critical ? 'rgba(42, 8, 22, 0.80)' : 'rgba(6, 12, 34, 0.78)';
          ctx.strokeStyle = critical ? 'rgba(251, 113, 133, 0.62)' : 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 7);
          ctx.fill();
          ctx.stroke();
        }

        // 主公式（古典数学衬线斜体 + 深邃描边，清晰锐利）
        ctx.font = `italic 700 ${size}px "Georgia", "Cambria Math", "Times New Roman", serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = critical ? 'rgba(69, 10, 10, 0.92)' : 'rgba(6, 12, 34, 0.92)';
        ctx.strokeText(formula, 0, 0);
        ctx.fillStyle = critical ? '#fef08a' : color;
        ctx.fillText(formula, 0, 0);

        // 实时跳动数字演算读数（等宽数字字体，绝不抖动错位）
        if (reading) {
          ctx.font = `700 ${Math.round(size * 0.78)}px "Consolas", "Courier New", monospace`;
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = 'rgba(4, 8, 22, 0.92)';
          ctx.strokeText(reading, 0, size * 1.02);
          ctx.fillStyle = critical ? '#fb7185' : readColor;
          ctx.fillText(reading, 0, size * 1.02);
        }
        ctx.restore();
      };

      // 苹果与目标之间的竖直测距游标尺（r 实时归零）
      const drawDistanceGauge = (gx, topY, botY, distM, alpha, critical) => {
        if (alpha <= 0.02 || botY - topY < 26) return;
        ctx.save();
        ctx.globalAlpha = clamp01(alpha);
        ctx.strokeStyle = critical ? 'rgba(251, 113, 133, 0.92)' : 'rgba(125, 211, 252, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(gx, topY);
        ctx.lineTo(gx, botY);
        ctx.stroke();
        ctx.setLineDash([]);

        // 上下端游标横杠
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
        ctx.strokeStyle = 'rgba(4, 8, 22, 0.94)';
        ctx.strokeText(txt, gx + 14, midY);
        ctx.fillStyle = critical ? '#fda4af' : '#bae6fd';
        ctx.fillText(txt, gx + 14, midY);
        ctx.restore();
      };

      // ===== 分支 A：满重力 (+50) —— 火影手游级「全屏异空间星穹奥义」切场 -> 公式演算暴走 -> 行星奇点巨果砸下 -> 闪爆淡出结算！ =====
      if (isFullMass) {
        const pvScale = isPv ? (1020 / 1440) : 1;
        const localDstX = isPv ? (dst.x - 210) / pvScale : dst.x;
        const localDstY = isPv ? (dst.y - 125) / pvScale : dst.y;
        ctx.save();
        if (isPv) {
          ctx.translate(210, 125);
          ctx.scale(pvScale, pvScale);
        }
        // 奥义转场包络：0.00->0.10 切入全屏星穹 | 0.10->0.70 完全接管全屏 | 0.70->0.86 华丽淡出回战场！
        const sceneIn = easeOutCubic(clamp01(p / 0.10));
        const sceneOut = p > 0.70 ? clamp01((0.86 - p) / 0.16) : 1;
        const sceneAl = sceneIn * sceneOut;
        const tailFade = p > 0.88 ? clamp01((1 - p) / 0.12) : 1;

        // 巨果逼近与撞击期的电影级高频微震（增强行星压顶冲击力）
        let camJx = 0;
        let camJy = 0;
        if (p >= 0.36 && p <= 0.78) {
          const shakeAmp = p >= 0.62 ? (1 - clamp01((p - 0.62) / 0.16)) * 18 : easeInQuad((p - 0.36) / 0.26) * 9;
          camJx = Math.sin(p * 290) * shakeAmp;
          camJy = Math.cos(p * 340) * shakeAmp * 0.75;
        }

        // 第 1 幕：全屏异空间「绝对引力星穹」宇宙场景（随时间缓慢镜头推进 zoom-in）
        if (sceneAl > 0.01) {
          ctx.save();
          ctx.globalAlpha = sceneAl;
          ctx.fillStyle = '#03040c';
          ctx.fillRect(0, 0, W, H);
          if (bgIm) {
            const zoom = 1.0 + clamp01(p / 0.74) * 0.13;
            const bw = W * zoom;
            const bh = H * zoom;
            ctx.drawImage(bgIm, (W - bw) * 0.5 + camJx * 0.6, (H - bh) * 0.5 + camJy * 0.6, bw, bh);
          }

          // 上下电影级奥义黑边压迫感（0.08 -> 0.70）
          const barH = 38 * sceneAl;
          ctx.fillStyle = 'rgba(2, 3, 10, 0.92)';
          ctx.fillRect(0, 0, W, barH);
          ctx.fillRect(0, H - barH, W, barH);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, barH); ctx.lineTo(W, barH);
          ctx.moveTo(0, H - barH); ctx.lineTo(W, H - barH);
          ctx.stroke();

          // 底部引力井冲天坐标光柱 + 全屏高速引力下拽流线
          const wellP = clamp01((p - 0.08) / 0.56);
          const colGrad = ctx.createLinearGradient(W * 0.5 - 240, 0, W * 0.5 + 240, 0);
          colGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          colGrad.addColorStop(0.35, `rgba(99, 102, 241, ${(0.18 + wellP * 0.24).toFixed(3)})`);
          colGrad.addColorStop(0.5, `rgba(186, 230, 253, ${(0.26 + wellP * 0.34).toFixed(3)})`);
          colGrad.addColorStop(0.65, `rgba(99, 102, 241, ${(0.18 + wellP * 0.24).toFixed(3)})`);
          colGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = colGrad;
          ctx.fillRect(W * 0.5 - 240 + camJx, barH, 480, H - barH * 2);

          // 竖直速度线（行星级重力狂飙）
          ctx.lineWidth = 2.2;
          for (let i = 0; i < 34; i++) {
            const lx = 50 + ((i * 41) % (W - 100)) + camJx * 0.5;
            const lu = ((p * (2.6 + wellP * 2.2) + i * 0.097) % 1);
            const ly = barH + lu * (H - barH * 2);
            const la = Math.sin(lu * Math.PI) * (0.28 + wellP * 0.58) * sceneAl;
            ctx.strokeStyle = i % 3 === 0 ? `rgba(253, 224, 71, ${la.toFixed(3)})` : `rgba(125, 211, 252, ${la.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(lx, ly - 88);
            ctx.lineTo(lx, ly + 42);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 第 2 幕（0.08 -> 0.72）：全屏宇宙牛顿公式演算矩阵实时狂飙！
        if (p >= 0.08 && p <= 0.74) {
          const fu = clamp01((p - 0.10) / 0.54);
          const fFade = (p < 0.16 ? clamp01((p - 0.08) / 0.08) : (p > 0.64 ? clamp01((0.74 - p) / 0.10) : 1));
          const distM = Math.max(0.01, 9.80 * Math.pow(1 - fu, 2.15));
          const forcePow = 4 + Math.min(5, Math.floor(fu * 5.8));
          const forceMant = (1.35 + ((fu * 37.3) % 8.4)).toFixed(2);
          const velVal = Math.round(34 + easeInQuad(fu) * 299758);
          const ekMant = (2.10 + ((fu * 51.7) % 7.6)).toFixed(2);
          const gVal = (9.81 * Math.pow(10, fu * 5)).toExponential(2).replace('e+', '×10^');
          const crit = fu > 0.62;

          // 左侧三组核心力学与引力公式（随镜头推进向内汇聚微移）
          const shiftX = easeInQuad(fu) * 58;
          drawFormulaTag(
            138 + shiftX + camJx, 168 + fu * 54 + camJy,
            'F = G · (M·m) / r²',
            crit ? `F = ${forceMant}×10^${forcePow} N  [CRITICAL]` : `F = ${forceMant}×10^${forcePow} N`,
            fFade * 0.96, { size: 25, critical: crit, scale: 1 + fu * 0.12 },
          );
          drawFormulaTag(
            106 + shiftX * 0.7 + camJx, 342 + fu * 44 + camJy,
            'd²r / dt² = −GM / r²',
            `g = ${gVal} m/s²`,
            fFade * 0.90, { size: 21, color: '#bae6fd', readColor: '#38bdf8', critical: crit },
          );
          drawFormulaTag(
            154 + shiftX * 0.5 + camJx, 514 + fu * 36 + camJy,
            '∫ F dt = Δp',
            `Δp = ${(4.8 + fu * 94.2).toFixed(1)}×10^6 kg·m/s`,
            fFade * 0.86, { size: 20, color: '#e9d5ff', readColor: '#f5d0fe' },
          );

          // 右侧三组运动、能量与光学公式（镜像呼应）
          drawFormulaTag(
            W - 138 - shiftX + camJx, 174 + fu * 54 + camJy,
            'Eₖ = ½ m·v²',
            `Eₖ = ${ekMant}×10^${5 + Math.floor(fu * 4)} J`,
            fFade * 0.96, { size: 25, align: 'right', critical: crit, scale: 1 + fu * 0.12 },
          );
          drawFormulaTag(
            W - 108 - shiftX * 0.7 + camJx, 346 + fu * 44 + camJy,
            'v(t) = v₀ + ∫ a(t) dt',
            `v = ${velVal.toLocaleString()} m/s`,
            fFade * 0.90, { size: 21, align: 'right', color: '#bae6fd', readColor: '#fde047', critical: crit },
          );
          drawFormulaTag(
            W - 152 - shiftX * 0.5 + camJx, 518 + fu * 36 + camJy,
            'ΣF = m · a  (M = MAX)',
            `r → ${distM.toFixed(2)} m`,
            fFade * 0.88, { size: 20, align: 'right', color: '#fde68a', readColor: crit ? '#fb7185' : '#7dd3fc', critical: crit },
          );
        }

        // 第 3 幕（0.18 -> 0.68）：遮天行星级「奇点圣果」背负旋转浑天仪破云俯冲轰砸！
        if (cosmicIm && p >= 0.16 && p <= 0.70) {
          const u = clamp01((p - 0.18) / 0.46);
          const grow = easeInQuad(u);
          const aAl = p < 0.22 ? clamp01((p - 0.16) / 0.06) : (p > 0.63 ? clamp01((0.70 - p) / 0.07) : 1);

          // 巨果尺寸从 220px 恐怖膨胀到 1040px，从星穹高空垂直俯冲压穿全屏！
          const sz = 220 + easeOutCubic(u) * 320 + grow * 520;
          const aspect = cosmicIm.height / (cosmicIm.width || 1);
          const ay = -110 + easeInQuad(u) * 635 + camJy;
          const ax = W * 0.5 + camJx;

          // 1) 底部引力井内越来越漆黑巨大的行星吞噬暗影
          ctx.save();
          ctx.fillStyle = `rgba(2, 2, 10, ${(0.32 + grow * 0.62) * aAl})`;
          ctx.beginPath();
          ctx.ellipse(ax, 668, 190 + grow * 580, 42 + grow * 105, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 2) 巨果背后同步下坠并疯狂旋转的黄金浑天仪黑洞奇点光环
          if (auraIm) {
            const auraSz = sz * 1.48;
            this._drawSprite(ctx, auraIm, ax, ay + 12, auraSz, auraSz, {
              rot: u * 3.8 * dir,
              alpha: aAl * 0.92,
            });
            this._drawSprite(ctx, auraIm, ax, ay + 12, auraSz * 0.86, auraSz * 0.86, {
              rot: -u * 5.2 * dir,
              alpha: aAl * 0.48,
              blend: 'screen',
            });
          }

          // 3) 伴随巨果底部同步压缩的动态测距游标尺
          const gaugeTop = ay + sz * 0.34;
          const gaugeBot = 655;
          drawDistanceGauge(ax + sz * 0.34 + 26, Math.max(80, gaugeTop), gaugeBot, Math.max(0.01, 9.80 * (1 - grow)), aAl * (1 - clamp01((u - 0.82) / 0.18)), u > 0.55);

          // 4) 行星奇点巨果本体轰然压顶！
          this._drawSprite(ctx, cosmicIm, ax, ay, sz, sz * aspect, {
            flipX: dir < 0,
            rot: (0.06 - u * 0.10) * dir,
            alpha: aAl * 0.99,
          });
        }

        // 第 4 & 5 幕（0.62 -> 1.00）：全屏超新星白炽引爆 + 棱镜折射公式炸现 -> 宇宙淡出回真实战场结算超高额伤害！
        if (p >= 0.62) {
          const bt = clamp01((p - 0.62) / 0.38);
          // 撞击瞬间全屏强光白炽闪爆（衔接宇宙星穹淡出切回真实战场！）
          if (bt < 0.40) {
            const flashAl = bt < 0.14
              ? (bt / 0.14) * 0.96
              : (1 - (bt - 0.14) / 0.26) * 0.96;
            ctx.fillStyle = `rgba(255, 252, 240, ${clamp01(flashAl).toFixed(3)})`;
            ctx.fillRect(0, 0, W, H);
          }

          const boomIm = superIm || prIm;
          if (boomIm) {
            const bw = 960 + easeOutCubic(bt) * 760;
            const bh = bw * (boomIm.height / (boomIm.width || 1));
            const bAl = (bt < 0.12 ? bt / 0.12 : (1 - bt) / 0.88) * tailFade;
            this._drawSprite(ctx, boomIm, W * 0.5 + camJx * 0.4, H * 0.49 + camJy * 0.4, bw, bh, {
              alpha: bAl,
              blend: 'screen',
            });
          }

          // 双重棱镜星爆冲击波在真实战场上荡开
          this._drawShockwave(ctx, W * 0.5, H * 0.50, 110 + easeOutCubic(bt) * 740, (1 - bt) * tailFade, '#7dd3fc', 'rgba(253, 224, 71, 0.96)');
          this._drawShockwave(ctx, localDstX, localDstY + 10, 60 + easeOutCubic(bt) * 420, (1 - bt) * tailFade * 0.9, '#f0abfc', 'rgba(125, 211, 252, 0.95)');

          // 撞击后光学三棱镜折射公式在下方开阔星域闪现（避开淡出后露出的 #qbox 题板）
          if (bt >= 0.08 && bt <= 0.72) {
            const ofAl = (bt < 0.20 ? (bt - 0.08) / 0.12 : (0.72 - bt) / 0.52);
            drawFormulaTag(
              W * 0.5, 592,
              'n₁ · sin θ₁ = n₂ · sin θ₂',
              'SPECTRUM COLLAPSE · ΔE = MAX',
              ofAl * 0.94, { size: 22, align: 'center', color: '#ffffff', readColor: '#fde047', pill: true },
            );
          }
        }
        ctx.restore();
        return;
      }

      // ===== 分支 B：常规质量（含首页预览窗）—— 抛苹果 -> 巨物暗影越压越大 + 伴随苹果同运动的动态公式实时演算 -> 轰砸爆发！ =====
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.05);

      // 1) 第 1 拍（0.00 -> 0.20）：苹果从牛顿掌心沿抛物线飞向敌方正上空，同时起算抛体轨迹公式
      if (apIm && p < 0.22) {
        const u = easeOutCubic(clamp01(p / 0.20));
        const sx = src.x + 52 * dir;
        const sy = src.y - 36;
        const tx = dst.x;
        const ty = isPv ? 250 : 192;
        const ax = sx + (tx - sx) * u;
        const ay = sy + (ty - sy) * u - Math.sin(u * Math.PI) * (isPv ? 115 : 160);
        const sz = 78 + u * 98;
        this._drawSprite(ctx, apIm, ax, ay, sz, sz, {
          rot: u * 0.85 * dir,
          alpha: fade * (p > 0.20 ? clamp01((0.22 - p) / 0.02) : 1),
        });
        drawFormulaTag(
          ax + 64 * dir, ay - 22,
          'y(t) = v₀t − ½gt²',
          `h = ${(1.8 + Math.sin(u * Math.PI * 0.65) * 8.0).toFixed(2)} m`,
          fade * (1 - clamp01((p - 0.16) / 0.06)) * 0.90,
          { size: 16, align: dir > 0 ? 'left' : 'right', color: '#bae6fd', readColor: '#fde047' },
        );
      }

      // 2) 第 2 拍（0.20 -> 0.66）：敌方被巨物暗影越压越暗，苹果加速膨胀砸落，伴随紧贴苹果同运动的实时动态物理公式流！
      if (p >= 0.20 && p <= 0.70) {
        const u = clamp01((p - 0.20) / 0.42);
        const loom = easeInQuad(u);
        const maxApple = isPv ? 355 : (395 + massRatio * 155);

        // 敌方头顶天光骤暗 + 脚下越压越漆黑的巨物投影
        const shadowAl = (p > 0.62 ? clamp01((0.70 - p) / 0.08) : (0.18 + loom * 0.68)) * fade;
        const sGrad = ctx.createRadialGradient(dst.x, dst.y + 40, 24, dst.x, dst.y + 40, 175 + loom * 265);
        sGrad.addColorStop(0, `rgba(2, 4, 12, ${shadowAl.toFixed(3)})`);
        sGrad.addColorStop(0.65, `rgba(4, 8, 22, ${(shadowAl * 0.65).toFixed(3)})`);
        sGrad.addColorStop(1, 'rgba(4, 8, 22, 0)');
        ctx.fillStyle = sGrad;
        ctx.fillRect(0, 0, W, H);

        ctx.save();
        ctx.fillStyle = `rgba(0, 0, 0, ${(shadowAl * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(dst.x, dst.y + 92, 68 + loom * 220, 22 + loom * 54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 垂直重力空气流线向下压迫
        ctx.save();
        ctx.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
          const lx = dst.x + (i - 6.5) * 40;
          const lu = ((u * 2.6 + i * 0.17) % 1);
          const ly = (isPv ? 185 : 88) + lu * (dst.y + 62 - (isPv ? 185 : 88));
          ctx.strokeStyle = `rgba(186, 230, 253, ${(Math.sin(lu * Math.PI) * loom * 0.56 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(lx, ly - 54);
          ctx.lineTo(lx, ly + 24);
          ctx.stroke();
        }
        ctx.restore();

        const topY = isPv ? 246 : 192;
        const dropU = easeInQuad(clamp01((u - 0.28) / 0.72));
        const ay = topY + (dst.y + 12 - topY) * dropU;
        const sz = 176 + easeOutCubic(u) * (maxApple - 176);
        const aAl = p > 0.60 ? clamp01((0.70 - p) / 0.10) : 1;

        // 苹果背后旋转淡淡星轨环（让常规砸落也具天体质感）
        if (auraIm) {
          this._drawSprite(ctx, auraIm, dst.x, ay, sz * 1.32, sz * 1.32, {
            rot: u * 2.6 * dir,
            alpha: fade * aAl * (0.28 + loom * 0.42),
            blend: 'screen',
          });
        }

        // 巨型苹果轰砸本体
        if (apIm) {
          this._drawSprite(ctx, apIm, dst.x, ay, sz, sz, {
            rot: (0.12 - u * 0.20) * dir,
            alpha: fade * aAl * 0.98,
          });
        }

        // 伴随苹果同运动的实时数字化公式演算群（严格避开 #qbox 题板，落在 y=368..555 开阔星域！）
        const distM = Math.max(0.05, 9.80 * (1 - dropU));
        const forceN = Math.round(1200 / Math.max(0.04, distM * distM));
        const speedMs = (9.81 * (0.6 + u * 34.0)).toFixed(1);
        const ekKj = (0.5 * (12 + massRatio * 30) * Math.pow(Number(speedMs), 2) / 1000).toFixed(1);
        const crit = u > 0.68;
        const sideSign = dst.x > W * 0.5 ? -1 : 1; // 自动朝舞台中央空旷侧排布，绝不裁出屏幕边缘！
        const fBaseX = dst.x + sideSign * (sz * 0.46 + (isPv ? 18 : 30));
        const fAlign = sideSign < 0 ? 'right' : 'left';
        const fAnchorY = isPv
          ? Math.max(230, Math.min(440, ay))
          : Math.max(388, Math.min(480, ay + 120));

        drawFormulaTag(
          fBaseX, fAnchorY - 6,
          'F = G·Mm / r²',
          `F = ${forceN.toLocaleString()} N`,
          fade * aAl * 0.96, { size: isPv ? 17 : 20, align: fAlign, critical: crit, pill: true },
        );
        drawFormulaTag(
          fBaseX + sideSign * 14, fAnchorY + 56,
          'v = g·t',
          `v = ${speedMs} m/s`,
          fade * aAl * 0.94, { size: isPv ? 15 : 18, align: fAlign, color: '#bae6fd', readColor: '#fde047', critical: crit, pill: true },
        );
        drawFormulaTag(
          fBaseX + sideSign * 6, fAnchorY + 114,
          'Eₖ = ½mv²',
          `Eₖ = ${ekKj} kJ`,
          fade * aAl * 0.90, { size: isPv ? 15 : 17, align: fAlign, color: '#e9d5ff', readColor: '#7dd3fc', pill: true },
        );

        // 另一侧实时压缩的竖直测距游标尺（连接苹果底缘与目标脚底）
        const gaugeX = dst.x - sideSign * (sz * 0.34 + 14);
        drawDistanceGauge(
          Math.max(230, Math.min(W - 150, gaugeX)),
          ay + sz * 0.30,
          dst.y + 82,
          distM,
          fade * aAl * (1 - clamp01((dropU - 0.82) / 0.18)),
          crit,
        );
      }

      // 3) 第 3 拍（0.58 -> 1.00）：砸落瞬闪 + 三棱镜七彩光谱星芒爆发 + 折射公式闪现！
      if (p >= 0.58) {
        const bt = clamp01((p - 0.58) / 0.42);
        const burstIm = isPv ? (superIm || prIm) : prIm;
        if (burstIm) {
          const bw = (isPv ? 350 : 295) + easeOutCubic(bt) * (isPv ? 340 : 440);
          const bh = bw * (burstIm.height / (burstIm.width || 1));
          const bAl = (bt < 0.15 ? bt / 0.15 : (1 - bt) / 0.85) * fade;
          this._drawSprite(ctx, burstIm, dst.x, dst.y + 6, bw, bh, {
            rot: burstIm === prIm ? bt * 0.95 : 0,
            alpha: bAl,
            blend: 'screen',
          });
        }
        this._drawShockwave(ctx, dst.x, dst.y + 22, 54 + easeOutCubic(bt) * 330, (1 - bt) * fade, '#7dd3fc', 'rgba(253, 224, 71, 0.94)');

        if (bt >= 0.08 && bt <= 0.72) {
          const rfAl = (bt < 0.22 ? (bt - 0.08) / 0.14 : (0.72 - bt) / 0.50) * fade;
          drawFormulaTag(
            dst.x, Math.max(isPv ? 220 : 185, dst.y - 165),
            'n₁·sin θ₁ = n₂·sin θ₂',
            'Δp = ∫ F dt',
            rfAl * 0.92, { size: isPv ? 17 : 19, align: 'center', color: '#ffffff', readColor: '#fde047' },
          );
        }
      }
      return;
    }

    // 52. 克娄巴特拉七世：尼罗之吻（双蛇日轮权杖辉耀 + 古埃及诅咒法阵套牢敌身 + 凶戾毒蛇凌空扑袭撕裂！）
    if (id === 'cleopatra') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.06);
      const stfIm = this._getWebpSprite('cleopatra_staff');
      const ringIm = this._getWebpSprite('cleopatra_curse_ring');
      const snIm = this._getWebpSprite('cleopatra_coil_snake');
      const btIm = this._getWebpSprite('cleopatra_bite');
      const isPv = !!(this._extra && this._extra.isPreview);

      // 敌身展开古埃及诅咒法阵锁命
      if (ringIm) {
        const rt = easeOutBack(clamp01(p / 0.28));
        const rsz = (isPv ? 330 : 410) * Math.min(1.06, rt);
        this._drawSprite(ctx, ringIm, dst.x, dst.y + 12, rsz, rsz, {
          rot: p * 1.9 * dir,
          alpha: fade * 0.88,
        });
      }

      if (stfIm && p <= 0.56) {
        const st = easeOutBack(clamp01(p / 0.24));
        const sFade = p > 0.40 ? clamp01((0.56 - p) / 0.16) : 1;
        const sh = (isPv ? 310 : 380) * Math.min(1.06, st);
        const sw = sh * (stfIm.width / (stfIm.height || 1));
        this._drawSprite(ctx, stfIm, src.x + 105 * dir, src.y - 20, sw, sh, {
          rot: 0.12 * dir,
          alpha: fade * sFade * 0.96,
        });
      }

      if (snIm && p >= 0.10 && p <= 0.58) {
        const u = easeOutCubic(clamp01((p - 0.10) / 0.44));
        const sx = src.x + 80 * dir + (dst.x - 110 * dir - (src.x + 80 * dir)) * u;
        const sy = src.y - 24 - Math.sin(u * Math.PI) * (isPv ? 145 : 195) + Math.sin(u * Math.PI * 2) * 28;
        const sw = (isPv ? 220 : 265) * (0.85 + 0.25 * Math.sin(u * Math.PI));
        const sh = sw * (snIm.height / (snIm.width || 1));
        this._drawSprite(ctx, snIm, sx, sy, sw, sh, { flipX: flip, alpha: fade * (1 - Math.max(0, (p - 0.48) / 0.10)) });
      }

      if (btIm && p >= 0.42) {
        const kt = clamp01((p - 0.42) / 0.48);
        const lunge = easeOutCubic(Math.min(1, kt * 1.55));
        const bx = dst.x - 155 * dir + lunge * 180 * dir;
        const by = dst.y - 16;
        const bw = (isPv ? 470 : 590) * (0.84 + 0.22 * Math.sin(kt * Math.PI));
        const bh = bw * (btIm.height / (btIm.width || 1));
        const bAl = (kt < 0.14 ? kt / 0.14 : (kt > 0.72 ? (1 - kt) / 0.28 : 1)) * fade;
        this._drawSprite(ctx, btIm, bx, by, bw, bh, { flipX: flip, alpha: bAl * 0.98 });
        if (kt >= 0.22) {
          const wt = clamp01((kt - 0.22) / 0.65);
          this._drawShockwave(ctx, dst.x, dst.y, 48 + easeOutCubic(wt) * 290, (1 - wt) * fade, '#34d399', 'rgba(250, 204, 21, 0.92)');
        }
      }
      return;
    }

    // 53. 阿育王：四狮石柱（立柱皈依重构版：按实立柱数 1~3 座通天四狮金石柱依次轰然镇落敌阵 + 满柱绽放皈依圣光曼荼罗与圣莲！）
    if (id === 'ashoka') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.06);
      const haloIm = this._getWebpSprite('ashoka_enlighten_halo');
      const ltIm = this._getWebpSprite('ashoka_lotus');
      const plIm = this._getWebpSprite('ashoka_pillar');
      const isPv = !!(this._extra && this._extra.isPreview);
      const pillars = isPv ? 3 : Math.max(1, Math.min(3, (this._extra && this._extra.ashokaPillars) || 2));

      // 第 1 拍（0.02 -> 0.82）：璀璨金莲曼荼罗圣光轮在敌阵苍穹展开旋转
      if (haloIm) {
        const ht = easeOutBack(clamp01(p / 0.26));
        const hFade = p > 0.70 ? clamp01((0.92 - p) / 0.22) : 1;
        const sz = (isPv ? 390 : 510) * Math.min(1.06, ht);
        this._drawSprite(ctx, haloIm, dst.x, dst.y - 26, sz, sz, {
          rot: p * 1.45 * dir,
          alpha: fade * hFade * (pillars >= 3 ? 0.95 : 0.76),
          blend: 'screen',
        });
      }

      // 第 2 拍（0.16 -> 0.96）：1~3 座炽焰四狮阿育王石柱分批自九天垂直砸落敌阵！
      if (plIm) {
        const layouts = pillars === 1
          ? [{ ox: 0, t0: 0.26, sc: 1.05 }]
          : (pillars === 2
            ? [{ ox: -78, t0: 0.20, sc: 0.92 }, { ox: 72, t0: 0.34, sc: 1.06 }]
            : [{ ox: -112, t0: 0.16, sc: 0.88 }, { ox: 112, t0: 0.26, sc: 0.88 }, { ox: 0, t0: 0.38, sc: 1.12 }]);
        const topY = isPv ? 80 : -220;
        for (const item of layouts) {
          if (p < item.t0) continue;
          const pt = clamp01((p - item.t0) / 0.18);
          const py = topY + (dst.y - 22 - topY) * easeInQuad(pt);
          const ph = (isPv ? 340 : 475) * item.sc;
          const pw = ph * (plIm.width / (plIm.height || 1));
          this._drawSprite(ctx, plIm, dst.x + item.ox * (isPv ? 0.82 : 1), py, pw, ph, { alpha: fade * 0.98 });
          if (p >= item.t0 + 0.17) {
            const bt = clamp01((p - (item.t0 + 0.17)) / 0.34);
            this._drawShockwave(ctx, dst.x + item.ox * 0.7, dst.y + 68, 48 + easeOutCubic(bt) * 290, (1 - bt) * fade, '#fbbf24', 'rgba(249, 115, 22, 0.92)');
          }
        }
      }

      // 第 3 拍（0.48 -> 0.96）：圣洁金白莲花在敌方脚底与阿育王身旁盛放（满 3 柱尤为璀璨）
      if (ltIm && p >= 0.44) {
        const lt = easeOutCubic(clamp01((p - 0.44) / 0.30));
        const lsz = (isPv ? 220 : 285) * (0.65 + 0.42 * lt);
        this._drawSprite(ctx, ltIm, src.x, src.y + 46, lsz * 0.82, lsz * 0.65, { alpha: fade * lt * 0.88 });
        this._drawSprite(ctx, ltIm, dst.x, dst.y + 68, lsz * 1.15, lsz * 0.76, { alpha: fade * lt * 0.92 });
      }
      return;
    }

    // 54. 萨拉丁：新月圣战（沙漠疾风掠影 -> 3 段大马士革弯刀左右交错瞬斩 -> 新月横斩劈碎黄金架势盾！）
    if (id === 'saladin') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.05);
      const arcIm = this._getWebpSprite('saladin_scimitar_arc');
      const cresIm = this._getWebpSprite('saladin_crescent_slash');
      const shatIm = this._getWebpSprite('saladin_shatter');

      // 沙漠青金风沙速度线
      ctx.save();
      const wal = Math.sin(p * Math.PI) * fade * 0.44;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 16; i++) {
        const ly = 110 + ((i * 39) % 540);
        const shift = ((p * 2400 + i * 171) % (W + 320)) - 160;
        const lx = dir > 0 ? shift : (W - shift);
        ctx.strokeStyle = i % 2 === 0 ? `rgba(45, 212, 191, ${wal})` : `rgba(253, 224, 71, ${wal})`;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx - 140 * dir, ly + 10);
        ctx.stroke();
      }
      ctx.restore();

      // 第 1、2 段（0.08->0.40, 0.28->0.60）：左右交错大马士革弯刀宽弧斩
      if (arcIm) {
        const slashes = [
          { t0: 0.08, dur: 0.30, sdir: dir, rot: -0.26 * dir, oy: -28 },
          { t0: 0.28, dur: 0.30, sdir: -dir, rot: 0.28 * dir, oy: 20 },
        ];
        for (const sl of slashes) {
          if (p < sl.t0 || p > sl.t0 + sl.dur) continue;
          const u = clamp01((p - sl.t0) / sl.dur);
          const sz = 430 * (0.78 + 0.34 * easeOutCubic(u));
          const sx = dst.x - 45 * sl.sdir + u * 85 * sl.sdir;
          const al = (u < 0.16 ? u / 0.16 : (1 - u) / 0.84) * fade;
          this._drawSprite(ctx, arcIm, sx, dst.y + sl.oy, sz, sz, {
            flipX: sl.sdir < 0,
            rot: sl.rot,
            alpha: al * 0.96,
          });
        }
      }

      // 第 3 段（0.48 -> 0.94）：青玉鎏金巨型新月横斩 + 黄金架势盾轰然劈碎！
      if (cresIm && p >= 0.48) {
        const u = clamp01((p - 0.48) / 0.42);
        const cw = 720 * (0.78 + 0.30 * easeOutCubic(u));
        const ch = cw * (cresIm.height / (cresIm.width || 1));
        const cx = dst.x - 160 * dir + easeOutCubic(u) * 260 * dir;
        const al = (u < 0.14 ? u / 0.14 : (u > 0.70 ? (1 - u) / 0.30 : 1)) * fade;
        this._drawSprite(ctx, cresIm, cx, dst.y - 4, cw, ch, { flipX: flip, alpha: al * 0.98 });
      }
      if (shatIm && p >= 0.54) {
        const bt = clamp01((p - 0.54) / 0.42);
        const sz = 290 + easeOutCubic(bt) * 180;
        const al = (bt < 0.15 ? bt / 0.15 : (1 - bt) / 0.85) * fade;
        this._drawSprite(ctx, shatIm, dst.x, dst.y, sz, sz, { alpha: al * 0.96 });
        this._drawShockwave(ctx, dst.x, dst.y, 50 + easeOutCubic(bt) * 320, (1 - bt) * fade, '#2dd4bf', 'rgba(250, 204, 21, 0.92)');
      }
      return;
    }

    // 55. 汉尼拔·巴卡：战象越山（阿尔卑斯暴雪怒卷 + 3 头披甲战象错落狂奔踏阵 + 冰晶碎石巨浪冲天！）
    if (id === 'hannibal') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.06);
      const eleIm = this._getWebpSprite('hannibal_elephant');
      const stpIm = this._getWebpSprite('hannibal_blizzard_stomp');

      // 阿尔卑斯斜飞暴雪粒子
      ctx.save();
      for (let i = 0; i < 34; i++) {
        const u = ((p * 2.1 + i * 0.061) % 1);
        const sx = dir > 0 ? (u * (W + 200) - 100) : (W + 100 - u * (W + 200));
        const sy = ((i * 89) % 620) + u * 180;
        ctx.fillStyle = `rgba(224, 242, 254, ${(Math.sin(u * Math.PI) * fade * 0.78).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 3 === 0 ? 4.2 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 三头迦太基披甲战象梯次冲锋跨过战场！
      if (eleIm) {
        const waves = [
          { t0: 0.06, dur: 0.52, y: dst.y - 34, sc: 0.86 },
          { t0: 0.18, dur: 0.54, y: dst.y + 42, sc: 0.94 },
          { t0: 0.30, dur: 0.56, y: dst.y + 8, sc: 1.18 },
        ];
        const eRatio = eleIm.height / (eleIm.width || 1);
        for (const wv of waves) {
          if (p < wv.t0 || p > wv.t0 + wv.dur) continue;
          const u = clamp01((p - wv.t0) / wv.dur);
          const sx = src.x - 240 * dir;
          const ex = dst.x + 280 * dir;
          const x = sx + (ex - sx) * easeOutCubic(u);
          const bounce = Math.abs(Math.sin(u * Math.PI * 4.5)) * 16;
          const ew = 410 * wv.sc;
          const al = (u < 0.12 ? u / 0.12 : (u > 0.78 ? (1 - u) / 0.22 : 1)) * fade;
          this._drawSprite(ctx, eleIm, x, wv.y - bounce, ew, ew * eRatio, { flipX: flip, alpha: al * 0.98 });
        }
      }

      // 敌方脚下双波冰晶碎石践踏巨浪炸裂！
      if (stpIm) {
        const sRatio = stpIm.height / (stpIm.width || 1);
        for (const t0 of [0.34, 0.56]) {
          if (p < t0 || p > t0 + 0.38) continue;
          const bt = clamp01((p - t0) / 0.38);
          const sw = 320 + easeOutCubic(bt) * 280;
          const al = (bt < 0.14 ? bt / 0.14 : (1 - bt) / 0.86) * fade;
          this._drawSprite(ctx, stpIm, dst.x, dst.y + 58, sw, sw * sRatio, { alpha: al * 0.96 });
          this._drawShockwave(ctx, dst.x, dst.y + 60, 50 + easeOutCubic(bt) * 320, (1 - bt) * fade, '#bae6fd', 'rgba(168, 85, 247, 0.88)');
        }
      }
      return;
    }

    // 56. 贞德：百合圣旗（神圣金幕降临 + 燃火百合圣旗斜插入地烈焰升腾 + 炽金火凤昂扬展翅俯冲轰爆！）
    if (id === 'joan') {
      const fade = p > 0.88 ? clamp01((1 - p) / 0.12) : clamp01(p / 0.05);
      const banIm = this._getWebpSprite('joan_banner');
      const phxIm = this._getWebpSprite('joan_phoenix_flame');

      // 圣光金幕照耀舞台
      ctx.save();
      const sGrad = ctx.createRadialGradient(src.x, src.y - 80, 40, src.x, src.y - 40, 760);
      sGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.34 * Math.sin(p * Math.PI) * fade).toFixed(3)})`);
      sGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = sGrad;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      // 第 1 拍（0.04 -> 0.72）：百合圣旗在贞德身前高举插地、旗面圣火猎猎翻涌
      if (banIm && p >= 0.04 && p <= 0.78) {
        const bt = easeOutBack(clamp01((p - 0.04) / 0.22));
        const bFade = p > 0.60 ? clamp01((0.78 - p) / 0.18) : 1;
        const bh = 440 * Math.min(1.06, bt);
        const bw = bh * (banIm.width / (banIm.height || 1));
        this._drawSprite(ctx, banIm, src.x + 128 * dir, src.y - 26, bw, bh, {
          flipX: flip,
          rot: 0.08 * dir,
          alpha: fade * bFade * 0.98,
        });
      }

      // 第 2 拍（0.24 -> 0.94）：巨翼烈焰凤凰振翅冲霄，沿昂扬高弧俯冲轰爆敌阵！
      if (phxIm && p >= 0.24) {
        const u = clamp01((p - 0.24) / 0.56);
        const sx = src.x + 70 * dir;
        const sy = src.y - 40;
        const ex = dst.x + 65 * dir;
        const ey = dst.y + 10;
        const px = sx + (ex - sx) * easeInOutQuad(u);
        const py = sy + (ey - sy) * u - Math.sin(u * Math.PI) * 185;
        const pw = 560 * (0.76 + 0.34 * Math.sin(u * Math.PI * 0.85));
        const ph = pw * (phxIm.height / (phxIm.width || 1));
        const pAl = (u < 0.12 ? u / 0.12 : (u > 0.76 ? (1 - u) / 0.24 : 1)) * fade;
        this._drawSprite(ctx, phxIm, px, py, pw, ph, {
          flipX: flip,
          rot: (-0.18 + u * 0.38) * dir,
          alpha: pAl * 0.98,
        });
        if (p >= 0.58) {
          const wt = clamp01((p - 0.58) / 0.36);
          this._drawShockwave(ctx, dst.x, dst.y + 10, 58 + easeOutCubic(wt) * 350, (1 - wt) * fade, '#fde047', 'rgba(249, 115, 22, 0.94)');
        }
      }
      return;
    }

    // Boss 1. 商纣王
    if (id === 'shangzhou') {
      const rise = clamp01((p - 0.04) / 0.38);
      const fade = p > 0.80 ? clamp01((1 - p) / 0.20) : 1;
      const py = (dst.y + 260) - 295 * easeOutCubic(rise);
      const tremor = p > 0.42 && p < 0.78 ? Math.sin(p * 42) * 3 : 0;
      this._drawSprite(ctx, im, dst.x + tremor, py, 390, 520, { alpha: fade });
      if (p >= 0.36) {
        const bt = clamp01((p - 0.36) / 0.54);
        this._drawShockwave(ctx, dst.x, dst.y + 72, 60 + easeOutCubic(bt) * 220, (1 - bt) * fade, '#ef4444', 'rgba(220,68,38,0.72)');
      }
      return;
    }

    // Boss 2. 王莽（已升级转正至上方 36 号英杰专属分支）
    if (id === 'wangmang_boss') {
      const enter = easeOutBack(clamp01(p / 0.28));
      const fade = p > 0.80 ? clamp01((1 - p) / 0.20) : 1;
      const siphon = clamp01((p - 0.45) / 0.48);
      const dx = dst.x + (src.x - dst.x) * easeOutCubic(siphon) * 0.42;
      const dy = dst.y - 12 + Math.sin(p * 10) * 6;
      const sz = 470 * Math.min(1.08, enter);
      this._drawSprite(ctx, im, dx, dy, sz, sz, { alpha: fade });
      if (p >= 0.32) {
        const bt = clamp01((p - 0.32) / 0.52);
        this._drawShockwave(ctx, dst.x, dst.y + 20, 65 + easeOutCubic(bt) * 210, (1 - bt) * fade, '#f59e0b', 'rgba(217,119,6,0.70)');
      }
      return;
    }

    // Boss 3. 胡亥
    if (id === 'huhai') {
      const fade = p > 0.82 ? clamp01((1 - p) / 0.18) : clamp01(p / 0.10);
      const beat = Math.floor(clamp01(p / 0.78) * 4);
      const sub = (clamp01(p / 0.78) * 4) - beat;
      const pop = 0.86 + 0.22 * easeOutCubic(sub);
      const rot = (beat % 2 === 0 ? 1 : -1) * 0.08 * sub;
      this._drawSprite(ctx, im, dst.x, dst.y, 490 * pop, 490 * pop, { rot, alpha: fade });
      if (sub < 0.35 && p < 0.78) {
        this._drawShockwave(ctx, dst.x, dst.y, 50 + sub * 360, (1 - sub / 0.35) * 0.7, '#34d399', 'rgba(16,185,129,0.68)');
      }
      return;
    }

    // Boss 4. 贾南风
    if (id === 'jiananfeng') {
      const t = clamp01((p - 0.04) / 0.60);
      const fade = p > 0.78 ? clamp01((1 - p) / 0.22) : clamp01(p / 0.12);
      const x = src.x + (dst.x + dir * 40 - src.x) * easeOutCubic(t);
      this._drawSprite(ctx, im, x, dst.y, 740, 415, { flipX: flip, rot: -0.06 * dir * (1 - t), alpha: fade });
      if (p > 0.42) {
        const bt = clamp01((p - 0.42) / 0.50);
        this._drawShockwave(ctx, dst.x, dst.y, 60 + easeOutCubic(bt) * 230, (1 - bt) * fade, '#ef4444', 'rgba(185,28,28,0.72)');
      }
      return;
    }

    // Boss 5. 董卓
    if (id === 'dongzhuo') {
      const fall = clamp01((p - 0.04) / 0.44);
      const fade = p > 0.80 ? clamp01((1 - p) / 0.20) : 1;
      const sx = dst.x - dir * 180;
      const cx = sx + (dst.x - sx) * easeInQuad(fall);
      const cy = -150 + (dst.y + 8 + 150) * easeInQuad(fall);
      this._drawSprite(ctx, im, cx, cy, 510, 510, { flipX: flip, alpha: fade });
      if (p >= 0.46) {
        const bt = clamp01((p - 0.46) / 0.48);
        this._drawShockwave(ctx, dst.x, dst.y + 36, 75 + easeOutCubic(bt) * 260, (1 - bt) * fade, '#f97316', 'rgba(168,85,247,0.72)');
      }
      return;
    }

    // Boss 6. 安禄山
    if (id === 'anlushan') {
      const enter = easeOutBack(clamp01(p / 0.24));
      const fade = p > 0.80 ? clamp01((1 - p) / 0.20) : 1;
      const thump = 1 + 0.08 * Math.abs(Math.sin(p * Math.PI * 3));
      const cx = src.x + (dst.x - src.x) * 0.46;
      const sz = 460 * Math.min(1.06, enter) * thump;
      this._drawSprite(ctx, im, cx, dst.y, sz, sz, { alpha: fade });
      const bt = clamp01((p - 0.20) / 0.65);
      if (bt > 0) this._drawShockwave(ctx, dst.x, dst.y + 10, 60 + easeOutCubic(bt) * 230, (1 - bt) * fade, '#84cc16', 'rgba(101,163,13,0.70)');
      return;
    }

    // Boss 7. 陈叔宝
    if (id === 'chenshubao') {
      const t = clamp01((p - 0.04) / 0.66);
      const fade = p > 0.78 ? clamp01((1 - p) / 0.22) : clamp01(p / 0.16);
      const x = src.x + (dst.x - src.x) * easeOutCubic(t);
      const y = dst.y - 8 + Math.sin(p * 10) * 10;
      this._drawSprite(ctx, im, x, y, 740, 415, { flipX: flip, alpha: fade });
      if (p > 0.40) {
        const bt = clamp01((p - 0.40) / 0.52);
        this._drawShockwave(ctx, dst.x, dst.y, 55 + easeOutCubic(bt) * 200, (1 - bt) * fade * 0.85, '#5eead4', 'rgba(15,118,110,0.68)');
      }
      return;
    }

    // Boss 8. 妺喜（已升级转正至上方 37 号英杰专属分支）
    if (id === 'moxi_boss') {
      const enter = easeOutCubic(clamp01(p / 0.25));
      const fade = p > 0.80 ? clamp01((1 - p) / 0.20) : clamp01(p / 0.14);
      const sz = 490 * (0.82 + 0.24 * enter);
      this._drawSprite(ctx, im, dst.x, dst.y, sz, sz, { rot: p * 1.15 * dir, alpha: fade });
      if (p > 0.36) {
        const bt = clamp01((p - 0.36) / 0.54);
        this._drawShockwave(ctx, dst.x, dst.y + 10, 60 + easeOutCubic(bt) * 220, (1 - bt) * fade, '#f43f5e', 'rgba(147,51,234,0.72)');
      }
      return;
    }

    // 兜底冲击波
    this._drawShockwave(ctx, dst.x, dst.y, 70 + easeOutCubic(p) * 240, Math.sin(p * Math.PI), '#ff4a3a', 'rgba(255,183,3,0.72)');
  }

  _loop = (ts) => {
    if (!this._running || !this._canvas) return;
    const ctx = this._ctx || (this._ctx = this._canvas.getContext('2d'));
    if (!ctx) { this._running = false; return; }

    // 真实帧间隔钳制（避免切后台后 dt 暴涨）
    const _dt = Math.min(0.05, Math.max(0.001, (ts - this._lastTs) / 1000));
    this._lastTs = ts;
    const elapsed = ts - this._startTs;
    const p = clamp01(elapsed / this._durMs);

    ctx.clearRect(0, 0, 1440, 810);
    const src = this._fighterXY(this._srcSide);
    const dst = this._fighterXY(this._dstSide);
    const dir = dst.x >= src.x ? 1 : -1;

    if (this._extra && this._extra.isPreview) {
      // 预览弹窗严密裁剪在 .vp-stage 舞台区，绝不溢出盖住关闭或重播按钮！
      ctx.save();
      ctx.beginPath();
      ctx.rect(210, 173, 1020, 478);
      ctx.clip();
      this._renderEffect(ctx, this._charId, p, src, dst, dir);
      ctx.restore();
    } else {
      this._renderEffect(ctx, this._charId, p, src, dst, dir);
    }

    if (elapsed < this._durMs) {
      this._rafId = requestAnimationFrame(this._loop);
    } else {
      this.stop();
    }
  };

  play(rawCharId, attackerSide = 1, foeSide = 2, durationMs = 1650, isPreview = false, hitCount = 5, extra = {}) {
    this.stop();
    if (!this._canvas) return;
    this._charId = normalizeCharId(rawCharId);
    this._extra = { ...(extra || {}), isPreview: !!isPreview };
    if(!isPreview && typeof document!=='undefined') {
      const target = document.querySelector('#f'+foeSide+' img.art');
      if(target?.complete && target.naturalWidth)this._extra.targetArt=target;
    }
    const goldKey = getGoldSkinKey(this._charId, this._extra.skinId);
    if (goldKey) preloadGoldSkinSprites(goldKey);
    const stolenGoldKey = getGoldSkinKey(this._extra.stolenFromId, this._extra.stolenSkinId);
    if (stolenGoldKey) preloadGoldSkinSprites(stolenGoldKey);
    const activeVideoGoldKey = stolenGoldKey && hasCinemaGoldVideo(stolenGoldKey)
      ? stolenGoldKey
      : (goldKey && hasCinemaGoldVideo(goldKey) ? goldKey : '');
    if (activeVideoGoldKey) startGoldVideo(activeVideoGoldKey);
    this._ensureSprite(this._charId);
    if (this._charId === 'mifei') {
      this._ensureSprite('mifei_mirror');
      this._ensureSprite('mifei_koi');
    } else if (this._charId === 'wangzhaojun' || this._charId === 'guojia' || this._charId === 'shangguan') {
      this._ensureAtkSprite(this._charId);
    } else if (this._charId === 'huamulan') {
      this._ensureAtkSprite('huamulan_hare');
    } else if (this._charId === 'wangxizhi') {
      this._ensureAtkSprite('wangxizhi_stroke');
      this._ensureAtkSprite('wangxizhi_seal');
    } else if (this._charId === 'wangmang') {
      this._ensureAtkSprite('wangmang_skull');
      if (this._extra.stolenFromId) this.preload([this._extra.stolenFromId]);
    } else if (this._charId === 'moxi') {
      this._ensureAtkSprite('moxi');
      this._ensureAtkSprite('moxi_blue');
    } else if (this._charId === 'sushi') {
      this._ensureAtkSprite('sushi');
      this._ensureAtkSprite('sushi_shadow');
    } else if (this._charId === 'xishi') {
      this._ensureAtkSprite('xishi');
      this._ensureSprite('xishi_field');
      this._ensureSprite('xishi_field_surge');
    } else if (this._charId === 'huatuo') {
      this._ensureAtkSprite('huatuo');
      this._ensureWebpSprite('huatuo_mist_bank');
      this._ensureWebpSprite('huatuo_mist_burst');
    } else if (this._charId === 'octavian') {
      ['octavian_pilum', 'octavian_encircle_wall', 'octavian_legion_silhouette', 'octavian_flag', 'octavian_arch'].forEach((k) => this._ensureWebpSprite(k));
    } else if (this._charId === 'hammurabi') {
      ['hammurabi_seal', 'hammurabi_stele', 'hammurabi_chain'].forEach((k) => this._ensureWebpSprite(k));
    } else if (this._charId === 'newton') {
      ['newton_apple', 'newton_prism_burst', 'newton_prism_supernova'].forEach((k) => this._ensureWebpSprite(k));
    } else if (this._charId === 'cleopatra') {
      ['cleopatra_coil_snake', 'cleopatra_curse_ring', 'cleopatra_bite', 'cleopatra_staff'].forEach((k) => this._ensureWebpSprite(k));
    } else if (this._charId === 'ashoka') {
      ['ashoka_pillar', 'ashoka_lotus', 'ashoka_enlighten_halo'].forEach((k) => this._ensureWebpSprite(k));
    } else if (this._charId === 'saladin') {
      ['saladin_scimitar_arc', 'saladin_shatter', 'saladin_crescent_slash'].forEach((k) => this._ensureWebpSprite(k));
    } else if (this._charId === 'hannibal') {
      ['hannibal_elephant', 'hannibal_blizzard_stomp'].forEach((k) => this._ensureWebpSprite(k));
    } else if (this._charId === 'joan') {
      ['joan_banner', 'joan_phoenix_flame'].forEach((k) => this._ensureWebpSprite(k));
    } else if (this._charId === 'wanhu' || this._charId === 'diaochan' || this._charId === 'yangyuhuan'
      || this._charId === 'zhaoyun' || this._charId === 'sunquan') {
      this._ensureAtkSprite(this._charId);
    } else if (this._charId === 'liubei') {
      this._ensureAtkSprite('liubei_ren');
      this._ensureAtkSprite('liubei_yi');
    } else if (this._charId === 'yinlihua') {
      this._ensureAtkSprite('yinlihua_butterfly');
      this._ensureAtkSprite('yinlihua_beam');
    } else if (this._charId === 'songyingxing') {
      this._ensureAtkSprite('songyingxing_puppet');
      this._ensureAtkSprite('songyingxing_puppet_broken');
      this._ensureAtkSprite('songyingxing_modern_puppet');
      this._ensureAtkSprite('songyingxing_modern_puppet_broken');
      this._ensureAtkSprite('songyingxing_slam');
      this._ensureSprite('songyingxing_ult');
    } else if (this._charId === 'yuefei') {
      this._ensureAtkSprite('yuefei');
      this._ensureSprite('yuefei_roc');
      this._ensureSprite('yuefei_ult');
    } else if (this._charId === 'shexiang') {
      this._ensureAtkSprite('shexiang');
      this._ensureAtkSprite('shexiang_gu');
      this._ensureSprite('shexiang_ult');
    } else if (this._charId === 'xiaochuo') {
      this._ensureAtkSprite('xiaochuo');
      this._ensureSprite('xiaochuo_falcon');
      this._ensureSprite('xiaochuo_ult');
    }
    this._srcSide = attackerSide;
    this._dstSide = foeSide;
    this._hitCount = hitCount || 5;
    this._durMs = Math.max(1250, durationMs || 1650);
    this._startTs = performance.now();
    this._lastTs = this._startTs;
    this._running = true;
    this._canvas.classList.add('active');
    if (isPreview) this._canvas.classList.add('preview-mode');
    this._rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    this._running = false;
    stopAllGoldVideos();
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
    if (this._canvas) {
      this._canvas.classList.remove('active', 'preview-mode');
      const ctx = this._ctx || (this._ctx = this._canvas.getContext('2d'));
      if (ctx) ctx.clearRect(0, 0, 1440, 810);
    }
  }
}
