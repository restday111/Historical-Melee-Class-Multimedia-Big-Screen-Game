import { glide } from './motion.js';
import { catalogSkins, periodOf } from './catalog.js';
import { goldScore } from '../vfx/legend-scenes.js';
/**
 * 首页选人、模式说明与角色图鉴（适配 8 英雄精品展陈 + 绝招直览）
 */

import {
  APP_TITLE,
  ENDLESS_RULES,
  RATES,
  SHIELD_CAP,
  ULT_SCALE,
  escHtml,
} from '../core/constants.js';
import {
  ACTIVE_HERO_MAP,
  HERO_MAP,
  HEROES,
  PREVIEW_HERO_MAP,
  ROSTER_HEROES,
  getHeroSkins,
  resolveHeroSkin,
} from '../data/characters.js';
import { getGoldSkinKey, preloadGoldSkinSprites } from '../vfx/gold-skin-vfx.js';
import { FOE_MAP, FOES } from '../data/foes.js';
import { charBodyImg, charPortraitImg } from '../data/id-migration.js';
import { IS_PURE_TOUCH } from './viewport.js';
import { toggleOverlay } from './modals.js';

export const RANDOM_HERO_ID = 'random';

export function randomSilhouetteSvg(full = false) {
  const uid = full ? 'rf' : 'rt';
  if (full) {
    return `<div class="art-scale rand-art-scale"><svg class="art rand-hero-svg" viewBox="0 0 360 520" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="${uid}_aura" cx="50%" cy="38%" r="54%">
          <stop offset="0%" stop-color="#f5d38c" stop-opacity="0.32"/>
          <stop offset="55%" stop-color="#8b6b35" stop-opacity="0.10"/>
          <stop offset="100%" stop-color="#090b10" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${uid}_body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1b202e"/>
          <stop offset="55%" stop-color="#0d1018"/>
          <stop offset="100%" stop-color="#07080d" stop-opacity="0.94"/>
        </linearGradient>
        <linearGradient id="${uid}_rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffe7ad" stop-opacity="0.88"/>
          <stop offset="50%" stop-color="#d49e42" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#7c5a23" stop-opacity="0.22"/>
        </linearGradient>
        <linearGradient id="${uid}_q" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fff8dc"/>
          <stop offset="55%" stop-color="#f5cc74"/>
          <stop offset="100%" stop-color="#c4872c"/>
        </linearGradient>
        <filter id="${uid}_glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <ellipse cx="180" cy="215" rx="158" ry="198" fill="url(#${uid}_aura)"/>
      <!-- 神秘古风侠影轮廓（宽袖战袍 + 束冠头影） -->
      <path d="M180 62 C196 62 212 72 218 89 C226 108 224 134 216 154 C211 167 204 176 204 185 C204 194 226 202 252 218 C286 238 308 274 316 336 C322 384 312 448 300 502 L60 502 C48 448 38 384 44 336 C52 274 74 238 108 218 C134 202 156 194 156 185 C156 176 149 167 144 154 C136 134 134 108 142 89 C148 72 164 62 180 62 Z" fill="url(#${uid}_body)" stroke="url(#${uid}_rim)" stroke-width="2.6"/>
      <!-- 束发高冠与飘带剪影 -->
      <path d="M164 64 L170 40 L190 40 L196 64 Z" fill="#121622" stroke="url(#${uid}_rim)" stroke-width="1.8"/>
      <path d="M196 56 C224 58 248 76 266 106 C248 92 224 82 204 82 Z" fill="#121622" opacity="0.82"/>
      <!-- 衣襟交领暗纹 -->
      <path d="M148 200 L180 262 L212 200" fill="none" stroke="rgba(245,211,140,0.34)" stroke-width="2.2"/>
      <path d="M138 206 L180 282 L222 206" fill="none" stroke="rgba(245,211,140,0.16)" stroke-width="1.4"/>
      <!-- 脸上发光问号 -->
      <text x="180" y="156" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="94" font-weight="900" fill="url(#${uid}_q)" filter="url(#${uid}_glow)">?</text>
    </svg></div>`;
  }
  return `<svg class="rand-thumb-svg" viewBox="0 0 80 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${uid}_a" cx="50%" cy="38%" r="55%">
        <stop offset="0%" stop-color="#f5d38c" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#090b10" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${uid}_b" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#22283a"/>
        <stop offset="100%" stop-color="#090b10"/>
      </linearGradient>
    </defs>
    <rect width="80" height="140" fill="url(#${uid}_a)"/>
    <path d="M40 24 C49 24 56 32 56 44 C56 54 51 62 49 67 C59 72 70 84 74 110 L76 138 L4 138 L6 110 C10 84 21 72 31 67 C29 62 24 54 24 44 C24 32 31 24 40 24 Z" fill="url(#${uid}_b)" stroke="rgba(245,211,140,0.52)" stroke-width="1.6"/>
    <text x="40" y="59" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="36" font-weight="900" fill="#f7d98c">?</text>
  </svg>`;
}

// Presentation only. Values refer to the subject, not the full prop silhouette.
// [scale, horizontal offset, vertical offset] in percent of the viewing window.
const presentation={
  default:{
    dayu:[1.36],guanyu:[1.23,2,4],hanxin:[1.14,4,0],huoqubing:[1.18],
    liubei:[1.13],liqingzhao:[1.12],liuxiu:[1.21],mozi:[1.12],modu:[1.17],
    qinliangyu:[1.12],saladin:[1.17],tuobahong:[1.13],weiqing:[1.27],
    wuzetian:[1.13],xiaochuo:[1.16],yuefei:[1.15],zhouyu:[1.2],zhugeliang:[1.24]
  },
  modern:{
    dayu:[1.14],dugujialuo:[1.5,-3,-2],guanyu:[1.25,6,5],guojia:[1.11],
    hammurabi:[1.11],hannibal:[1.17],hanxin:[1.21],huoqubing:[1.13],
    jifa:[1.13],joan:[.92,-5,1],liqingzhao:[1.14],liubei:[1.15],mozi:[1.09],
    newton:[1.17],qinliangyu:[1.08],saladin:[1.17],shexiang:[1.14],
    sushi:[1.18],wangmang:[1.13],wangxizhi:[1.22],wanhu:[1.16],
    weiqing:[1.23],wuzetian:[1.16],yangyuhuan:[1.2],zhugeliang:[1.14]
  },
  gold:{
    caocao:[1.15],dengsui:[.99],diaochan:[1.17],dugujialuo:[1.14],
    goujian:[1.26,2,3],guanyu:[1.32,0,5],huamulan:[1.19,-3,3],
    huatuo:[.99],huoqubing:[1.11],libai:[1.06],liuxiu:[1.2,0,3],
    lvzhi:[1.13,-3,3],mengtian:[1.21],mifei:[1.38,-4,2],modu:[1.13],
    newton:[1.03],pingyang:[1.06],qinliangyu:[1.26,-6],shangguan:[1.15,0,5],
    shexiang:[1.26,1,2],songyingxing:[1.25,0,4],sushi:[1.36],
    wangxizhi:[1.28],wangzhaojun:[1.12],weiqing:[1.14],wuzetian:[1.11],
    xiedaoyun:[1.1],xishi:[1.06],yangyuhuan:[1.09],yinlihua:[1.13],
    zhangsun:[1.09],zhaoyun:[1.23],zhouyu:[1.14],zhugeliang:[1.31,0,-4]
  }
};
function framing(c,id){
  const type=id==='default'?'default':resolveHeroSkin(c.id,id)?.tier==='gold'?'gold':'modern';
  const [z,x=0,y=0]=presentation[type][c.id]||[1.03];
  return '--focus-scale:'+z+';--focus-x:'+x+'%;--focus-y:'+y+'%';
}

export function charImgHtml(c, skinId = 'default', form = '') {
  const skinObj = (c && skinId && skinId !== 'default')
    ? getHeroSkins(c.id).find((s) => s.id === skinId)
    : null;
  const art = Object.assign({}, (c && c.art) || {}, (skinObj && skinObj.art) || {});
  const captive = form === 'captive';
  const k = captive ? (art.captiveScale || 0.96) : (art.stageScale || 1);
  const oy = (captive ? art.captiveY : art.stageY) || 0;
  const ck = art.cardScale || k;
  const cy = art.cardY || 0;
  return `<div class="art-scale${art.wide ? ' wide-art' : ''}" style="${framing(c,skinId)};--k:${k};--oy:${oy}px;--ck:${ck};--cx:${art.cardX || 0}px;--cy:${cy}px"><img class="art" draggable="false" decoding="async" alt="${escHtml(c.name)}" src="${charBodyImg(c.id, skinId, form)}"></div>`;
}

export function portraitImgHtml(c, skinId = 'default') {
  const pos = (skinId && skinId !== 'default') ? 'center center' : ((c && c.art && c.art.porPos) || 'center 25%');
  return `<img draggable="false" decoding="async" alt="${escHtml(c.name)}" src="${charPortraitImg(c.id, skinId)}" style="object-position:${pos}">`;
}

export function createHomeUI(ctx) {
  let previewCharId = '';
  let previewSide = 1;
  let previewIsBoss = false;
  let previewSkinId = 'default';
  let previewFromDex = false;
  let previewUltVariant = '';
  let previewFormTimer = null;
  let previewAtkTimer = null;
  const dexSkinMap = Object.create(null);

  const PREVIEW_ULT_VARIANTS = {
    goujian: {
      defaultVariant: 'awakened',
      alt: {
        id: 'captive',
        label: '⛓ 俘虏蓄势',
        title: '卧薪尝胆 · 俘虏蓄势',
        desc: '俘虏态无法攻击且受伤 -30%，满能时改为蓄势隐忍获得 3 层隐忍（每层伤害 +10%）；生命低于 50% 破枷觉醒。',
        form: 'captive',
      },
      main: {
        id: 'awakened',
        label: '✦ 觉醒绝招',
        title: '剑吞三吴 · 觉醒绝招',
        desc: '觉醒后发动剑吞三吴，造成 41 点基础伤害（每层隐忍额外 +10% 伤害）。',
        form: '',
      },
    },
    newton: {
      defaultVariant: 'base',
      alt: {
        id: 'base',
        label: '✦ 常规绝招',
        title: '万有引力 · 常规绝招',
        desc: '常规质量下投下引力苹果，造成 22 点基础伤害并附加已蓄质量，随后重置质量。',
        form: '',
      },
      main: {
        id: 'full',
        label: '☄ 满重力奥义',
        title: '万有引力 · 满重力奥义',
        desc: '满质量（+50）触发全屏异空间奥义，总伤 72 且无视护盾与坚韧；传说皮【神明与我】解锁专属全屏化神奥义。',
        form: '',
      },
    },
  };

  const VP_ANIM_CLASSES = [
    'moxi-blue-aura', 'captive-form', 'skin-pop', 'sushi-vanish', 'wanhu-ascend',
    'zhaoyun-vanish', 'zhaoyun-knight-vanish', 'mengtian-pharaoh-ult',
    'liubei-ult-stance', 'sunquan-ult-rise', 'yinlihua-levitate',
    'yinlihua-seraph-ult', 'huatuo-ult-cast', 'songyingxing-ult',
    'yuefei-ult', 'shexiang-ult', 'xiaochuo-ult', 'newton-deity-ult',
    'airborne-lift', 'airborne-slam',
    'vp-atk-melee', 'vp-atk-leap', 'vp-atk-blink', 'vp-atk-backstab',
    'vp-atk-arrow', 'vp-atk-cast', 'vp-dummy-hit',
  ];

  function getDexSkin(heroId) {
    return resolveHeroSkin(heroId, dexSkinMap[heroId] || 'default').id;
  }

  function resolveHero(id, fallbackIdx = 0) {
    return ACTIVE_HERO_MAP[id] || HEROES[fallbackIdx] || HEROES[0];
  }

  function ultNumRow(c) {
    const e = c.ult && c.ult.e;
    if (!e) return '';
    const hits = Array.isArray(e.hits) ? e.hits : [{ k: 1 }];
    const sumBase = hits.filter((h) => !h.ifLow).reduce((a, h) => a + (h.k || 0), 0);
    const sumFull = hits.reduce((a, h) => a + (h.k || 0), 0)
      + (e.overchargeHit ? (e.overchargeHit.k || 0.16) * (e.overchargeHit.maxExtra || 5) : 0);
    const base = e.fromAtk ? (ctx.cfg.dmg || 20) : (ctx.cfg.ult || 45);
    const scale = e.fromAtk ? 1 : (ULT_SCALE[c.id] || 1);
    const flat = typeof e.flat === 'number' ? e.flat : null;
    const fmt = (sum) => {
      let t = flat != null ? flat * sum : base * scale * sum;
      if (e.crit) t *= 1 + e.crit * (RATES.critMul - 1);
      return Math.round(t);
    };
    const lo = fmt(sumBase);
    const txt = hits.length === 0
      ? '—'
      : ((sumFull > sumBase + 1e-6 ? `${lo}~${fmt(sumFull)}` : String(lo)) + (e.addShieldDmg ? '+护盾层数' : ''));
    const line = e.anni ? Math.round(RATES.anni * e.anni * 100) : 0;
    const burn = e.burn ? Math.round(RATES.burn * e.burn * 100) : 0;
    const sh = (e.preShield || 0) + (e.shield || 0);
    const tags = txt
      + (e.guaranteedCharge ? `<u>(保底回能 +${e.guaranteedCharge})</u>` : '')
      + (e.overchargeHit ? `<u>(超能最多+${e.overchargeHit.maxExtra}箭)</u>` : '')
      + (e.lance ? `<u>(下 ${e.lance} 次普攻三连刺)</u>` : '')
      + (e.counterStance ? `<u>(墨守 ${e.counterStance}回合 · 100%反击+${Math.round(RATES.moziCounterBoost * 100)}%)</u>` : '')
      + (e.hitBuff && e.hitBuff.kind === 'freeze' ? `<u>(每段${Math.round(e.hitBuff.chance * 100)}%冻结)</u>` : '')
      + (line ? `<u>(斩杀 ${line}%)</u>` : '')
      + (burn ? `<u>(灼烧 ${burn}%)</u>` : '')
      + (sh ? `<u>(护盾 ${Math.min(SHIELD_CAP, sh)})</u>` : '')
      + (e.poison ? `<u>(剧毒 ${e.poison}层)</u>` : '')
      + (e.momentum ? `<u>(气势暴击 +${Math.round(RATES.momentum * 100)}%)</u>` : '')
      + (e.thorns ? `<u>(荆棘 ${Math.round(RATES.thorns * 100)}%×${e.thorns})</u>` : '')
      + (e.yinyang ? `<u>(反转 ${e.yinyang})</u>` : '')
      + (e.steal ? `<u>(夺能 ${e.steal})</u>` : '')
      + (e.stealBuff ? `<u>(夺取增益 ${e.stealBuff}层)</u>` : '')
      + (e.copyBuff ? `<u>(复制增益 ${e.copyBuff}层)</u>` : '')
      + (e.weak ? `<u>(虚弱 ${e.weak})</u>` : '')
      + (e.para ? `<u>(麻痹 ${e.para})</u>` : '')
      + (e.selfStun ? `<u>(自眩晕 ${e.selfStun}回合)</u>` : '')
      + (e.silence ? `<u>(静默 ${e.silence})</u>` : '')
      + (e.randBless ? `<u>(随机增益×${e.randBless})</u>` : '')
      + (e.tough ? `<u>(坚韧 ${e.tough})</u>` : '')
      + (e.heal ? `<u>(回复 ${Math.round(e.heal * 100)}%)</u>` : '')
      + (e.drain ? `<u>(吸血 ${Math.round(e.drain * 100)}%)</u>` : '')
      + (e.immune ? `<u>(免疫 ${e.immune})</u>` : '')
      + (e.advanceReform ? '<u>(推进汉化新政)</u>' : '')
      + (e.yiji ? `<u>(遗计 ${e.yiji.turns}回合 · ${e.yiji.dmg}真伤)</u>` : '')
      + (e.floodMul ? `<u>(泄洪 ×${e.floodMul})</u>` : '')
      + (e.echoMul ? `<u>(水影重演 ${Math.round(e.echoMul * 100)}%)</u>` : '')
      + (e.ledgerRate ? `<u>(清算录卷 ${Math.round(e.ledgerRate * 100)}%真伤)</u>` : '')
      + (e.gooseUlt ? `<u>(进狂奏 / 狂奏中+${e.gooseUlt.bonusVolleyHits}雁)</u>` : '')
      + (e.hareUlt ? `<u>(召满${e.hareUlt.fillTo}灵兔 · 每只冲锋+${e.hareUlt.chargeDmg}伤)</u>` : '')
      + (e.inkUlt ? `<u>(首笔${e.inkUlt.firstDmg} · 70%衰减连笔至多${e.inkUlt.maxHits}笔)</u>` : '')
      + (e.stealUlt ? `<u>(窃取敌大招 ${Math.round((e.stealUlt.mul || 1.15) * 100)}%威力)</u>` : '')
      + (e.moxiDualUlt ? `<u>(红切蓝+${e.moxiDualUlt.redAddSilk || 3}裂帛 / 蓝切红引爆裂帛)</u>` : '')
      + (e.sushiUlt ? `<u>(获身轻 / 持身轻时伤害升至${e.sushiUlt.boosted || 44})</u>` : '')
      + (e.xishiFieldUlt ? `<u>(接下来${e.xishiFieldUlt.surgeTurns || 3}次沉溺层数×${e.xishiFieldUlt.surgeMul || 3})</u>` : '')
      + (e.wanhuUlt ? `<u>(基础${e.wanhuUlt.base || 22} + 全部星箭蓄能，2题连对可达70)</u>` : '')
      + (e.huatuoUlt ? `<u>(立即施加${e.huatuoUlt.addPlague || 5}层疫毒 · 满3层引爆${e.huatuoUlt.detonateDmg || 18}伤)</u>` : '')
      + (e.diaochanUlt ? `<u>(施加${e.diaochanUlt.addCharm || 2}层离间 / 已有离间额外自伤${e.diaochanUlt.selfStrikeDmg || 14})</u>` : '')
      + (e.yangUlt ? `<u>(送达1枚鲜荔 / 满3枚品荔伤+40%且回16%血)</u>` : '')
      + (e.zhaoyunUlt ? `<u>(7段共28伤 · 坠落每层击飞+${e.zhaoyunUlt.fallDmgPerStack || 10}真实伤害)</u>` : '')
      + (e.liubeiUlt ? `<u>(4段共20伤 · 印记增伤翻倍并同步叠印，随后清印)</u>` : '')
      + (e.sunquanReset ? `<u>(重置少年锐气至 +${(c.pas && c.pas.sunquan && c.pas.sunquan.startBonus) || 120}%)</u>` : '')
      + (e.yinlihuaUlt ? `<u>(召唤${e.yinlihuaUlt.add || 3}只幽蝶 · 满盈溢出触发齐射)</u>` : '')
      + (e.songyingxingUlt ? `<u>(木傀暴走 2 段共 ${e.songyingxingUlt.base || 58} 伤后散架)</u>` : '')
      + (e.yuefeiUlt ? `<u>(2 段共 ${e.yuefeiUlt.base || 26} 伤 · 逆风追加 ${e.yuefeiUlt.underdogDmg || 14} 伤并回 ${e.yuefeiUlt.underdogHeal || 8} 血)</u>` : '')
      + (e.shexiangUlt ? '<u>(召回灵蛊造成等同成长值伤害并回复等量生命，随后重置重种)</u>' : '')
      + (e.xiaochuoUlt ? `<u>(2 段共 ${e.xiaochuoUlt.base || 30} 伤 · 每层猎物追加 ${e.xiaochuoUlt.diveDmg || 7} 伤海东青俯冲)</u>` : '')
      + (e.octavianUlt ? `<u>(${e.octavianUlt.base || 28} 伤 · 鹰旗前进 ${e.octavianUlt.push || 2} 格)</u>` : '')
      + (e.hammurabiUlt ? `<u>(${e.hammurabiUlt.base || 26} 伤 · 未还债务 1:1 转伤上限 +${e.hammurabiUlt.bonusCap || 30})</u>` : '')
      + (e.newtonUlt ? `<u>(基础 ${e.newtonUlt.base || 28} 伤 + 全部苹果质量伤害)</u>` : '')
      + (e.cleopatraUlt ? `<u>(${e.cleopatraUlt.base || 26} 伤 · 圣蛇甩敌并推进 ${e.cleopatraUlt.advance || 2} 格)</u>` : '')
      + (e.ashokaUlt ? `<u>(立1柱 · 基础 ${e.ashokaUlt.base || 17} + 每柱 ${e.ashokaUlt.perPillar || 7} 伤，满3柱共 ${(e.ashokaUlt.base || 17) + 3 * (e.ashokaUlt.perPillar || 7)} 伤)</u>` : '')
      + (e.saladinUlt ? `<u>(3 段共 ${e.saladinUlt.base || 24} 伤 · 削减 ${e.saladinUlt.poiseBreak || 2} 格架势)</u>` : '')
      + (e.hannibalUlt ? `<u>(${e.hannibalUlt.base || 22} 伤 · 召回战象并令奔踏象群立刻齐踏)</u>` : '')
      + (e.joanUlt ? `<u>(${e.joanUlt.base || 24} 伤 · 下次普攻伤害 +${Math.round(((e.joanUlt.nextAtkMul || 1.6) - 1) * 100)}%)</u>` : '');
    return `<div class="dex-num"><i>预估伤害</i>${tags}</div>`;
  }

  function dexCard(c, kind) {
    const skins = kind === 'hero' ? getHeroSkins(c.id) : [];
    const curSkinId = kind === 'hero' ? getDexSkin(c.id) : 'default';
    const curSkin = kind === 'hero' ? resolveHeroSkin(c.id, curSkinId) : null;
    const isGoldSel = !!(curSkin && curSkin.tier === 'gold');
    const skinBar = (kind === 'hero' && skins.length > 1)
      ? `<div class="dex-skins">${skins.map((sk) => {
        const isGold = sk.tier === 'gold';
        const cls = `dex-skin-pill${sk.id === curSkin.id ? ' on' : ''}${isGold ? ' is-gold' : ''}`;
        return `<button type="button" class="${cls}" data-dex-skin="${escHtml(sk.id)}" data-hero="${escHtml(c.id)}" title="${escHtml(sk.name)}${isGold ? '（传说金皮）' : ''}">${sk.id !== 'default' ? '<i class="sk-star">✦</i>' : ''}<span>${escHtml(sk.name)}</span></button>`;
      }).join('')}</div>`
      : '';
    const pasBox = c.pas
      ? `<div class="dex-pas"><em>被动</em><b>${escHtml(c.pas.n)}</b><p>${escHtml(c.pas.d)}</p></div>`
      : '';
    const ultBox = c.ult
      ? `<div class="dex-ult"><div class="dex-ult-head"><em>绝招</em><b>${escHtml(c.ult.n)}</b>`
        + '<div class="dex-vfx-acts">'
        + (kind === 'hero' ? `<button type="button" class="dex-vfx-btn atk" data-vfx-atk="${escHtml(c.id)}">⚔ 普攻</button>` : '')
        + `<button type="button" class="dex-vfx-btn" data-vfx="${escHtml(c.id)}" data-kind="${escHtml(kind)}">▶ 绝招</button>`
        + '</div></div>'
        + `<p>${escHtml(c.ult.d || '')}</p>`
        + (kind === 'hero' ? ultNumRow(c) : '') + '</div>'
      : '<div class="dex-ult"><em>杂兵</em><b>无绝招</b><p>仅普通反击，充能 2 次释放「猛攻」（2 倍伤害）。</p></div>';
    return `<div class="dex-item ${kind}${c.villain ? ' is-villain' : ''}${c.world ? ' is-world' : ''}${isGoldSel ? ' is-gold-sel' : ''}" data-dex-card="${escHtml(c.id)}">`
      + '<div class="dex-left">'
      + `<div class="dex-por${kind === 'hero' ? ' clickable' : ''}"${kind === 'hero' ? ` data-dex-preview="${escHtml(c.id)}" title="点击查看立绘与皮肤预览"` : ''}>${portraitImgHtml(c, curSkinId)}</div>`
      + (kind === 'hero' ? `<button type="button" class="dex-skin-view-btn" data-dex-preview="${escHtml(c.id)}">皮肤预览</button>` : '')
      + '</div>'
      + '<div class="dex-main">'
      + `<div class="dex-name"><b>${escHtml(c.name)}</b>`
      + (c.villain ? '<span class="dex-villain">反派</span>' : '')
      + (c.world ? '<span class="dex-world">世界史</span>' : '')
      + (c.era ? `<span>${escHtml(c.era)}</span>` : (c.en ? `<span>${escHtml(c.en)}</span>` : ''))
      + (c.tag ? `<i class="dex-tag">${escHtml(c.tag)}</i>` : '') + '</div>'
      + (c.bio ? `<div class="dex-bio">${escHtml(c.bio)}</div>` : '')
      + skinBar + pasBox + ultBox + '</div></div>';
  }

  let activeEntry='';
  const dexOptions=new Map();
  function showEntry(id){
    const h=document.getElementById('dexHero'),detail=h.querySelector('.collection-page');
    if(!detail)return;
    const old=h.querySelector('.collection-tile[aria-pressed=true]');
    old?.setAttribute('aria-pressed','false');
    activeEntry=id;
    if(!id){detail.replaceChildren();return}
    h.querySelector('[data-entry="'+id+'"]').setAttribute('aria-pressed','true');
    const hero=HERO_MAP[id],skin=getDexSkin(id);
    detail.innerHTML=dexCard(hero,'hero');
    for(const btn of detail.querySelectorAll('[data-dex-skin]')){
      btn.hidden=!dexOptions.get(id).includes(btn.dataset.dexSkin);
    }
    const por=detail.querySelector('.dex-por');
    const art=new Image();
    art.draggable=false;art.alt=hero.name;art.src=charBodyImg(id,skin);
    art.style.cssText=framing(hero,skin);por.replaceChildren(art);
    detail.scrollTop=0;
  }
  function updateDexCardSkin(heroId, skinId) {
    const c=HERO_MAP[heroId];
    if(!c)return;
    const resolved=resolveHeroSkin(heroId,skinId);
    dexSkinMap[heroId]=resolved.id;
    const tile=document.querySelector('#dexHero [data-entry="'+heroId+'"]');
    if(tile)tile.querySelector('img').outerHTML=portraitImgHtml(c,resolved.id);
    if(activeEntry===heroId)showEntry(heroId);
  }
  function buildDex(){
    const h=document.getElementById('dexHero');
    if(h.querySelector('.collection'))return;
    h.innerHTML='<div class="collection"><div class="collection-list"></div><div class="collection-page"></div></div>';
    const list=h.querySelector('.collection-list');
    list.innerHTML=HEROES.map(c=>'<button type="button" aria-pressed="false" class="collection-tile" data-entry="'+c.id+'">'+portraitImgHtml(c,getDexSkin(c.id))+'<span>'+escHtml(c.name)+'</span></button>').join('');
    glide(list);
    glide(h.querySelector('.collection-page'));
    list.addEventListener('click',ev=>{
      const btn=ev.target.closest('[data-entry]');
      if(!btn||activeEntry===btn.dataset.entry)return;
      showEntry(btn.dataset.entry);ctx.audio.pick();
    });
    const f=document.getElementById('dexFoe');
    if(f)f.innerHTML='<div class="dex-grid">'+FOES.map(c=>dexCard(c,'foe')).join('')+'</div>';
    const select=document.getElementById('dexSeries');
    const series=new Set(HEROES.flatMap(c=>getHeroSkins(c.id).map(s=>s.series)).filter(Boolean));
    select.replaceChildren(new Option('全部系列',''),...[...series].map(v=>new Option(v,v)));
  }

  function refreshDex(){
    const name=document.getElementById('dexTier').value;
    const query=document.getElementById('dexSearch').value.trim().toLowerCase();
    const group=document.querySelector('#dexGroups .on').dataset.group;
    const era=document.getElementById('dexEra').value;
    const series=document.getElementById('dexSeries').value;
    const list=document.querySelector('#dexHero .collection-list');
    if(!list)return;
    dexOptions.clear();
    for(const tile of list.children){
      const id=tile.dataset.entry,hero=HERO_MAP[id];
      const skins=catalogSkins(hero,{name,group,era,series,query});
      tile.hidden=!skins.length;
      if(tile.hidden)continue;
      const ids=skins.map(sk=>sk.id);
      dexOptions.set(id,ids);
      if(!ids.includes(getDexSkin(id))){
        dexSkinMap[id]=ids[0];
        tile.querySelector('img').outerHTML=portraitImgHtml(hero,ids[0]);
      }
    }
    const count=dexOptions.size;
    document.getElementById('dexCount').textContent=count+' 位';
    document.getElementById('dexEmpty').hidden=!!count;
    list.parentElement.hidden=!count;
    glide(list).stop();list.scrollTop=0;
    showEntry(dexOptions.keys().next().value||'');
  }


  function resetDex(){
    document.getElementById('dexSearch').value='';
    document.getElementById('dexSeries').value='';
    document.getElementById('dexEra').value='';
    selectGroup('all');
    document.getElementById('dexTier').value='hero';
    refreshDex();
  }
  function selectGroup(id){
    document.querySelectorAll('#dexGroups button').forEach(b=>{
      b.classList.toggle('on',b.dataset.group===id);
      b.setAttribute('aria-pressed',String(b.dataset.group===id));
    });
  }


  function clearPreviewMotion() {
    if (previewFormTimer) {
      clearTimeout(previewFormTimer);
      previewFormTimer = null;
    }
    if (previewAtkTimer) {
      clearTimeout(previewAtkTimer);
      previewAtkTimer = null;
    }
    document.getElementById('vpLeft')?.classList.remove(...VP_ANIM_CLASSES);
    document.getElementById('vpRight')?.classList.remove(...VP_ANIM_CLASSES);
  }

  function renderPreviewSkinBar(charId, activeSkinId, isBoss) {
    const bar = document.getElementById('vpSkinBar');
    if (!bar) return;
    if (isBoss) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    const skins = getHeroSkins(charId);
    if (skins.length <= 1) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    bar.style.display = 'flex';
    bar.innerHTML = skins.map((sk) => {
      const isGold = sk.tier === 'gold';
      const cls = `vp-skin-pill${sk.id === activeSkinId ? ' on' : ''}${isGold ? ' is-gold' : ''}`;
      return `<button type="button" class="${cls}" data-vp-skin="${escHtml(sk.id)}" title="${escHtml(sk.name)}${isGold ? '（传说金皮）' : ''}">${sk.id !== 'default' ? '<i class="sk-star">✦</i>' : ''}<span>${escHtml(sk.name)}</span></button>`;
    }).join('');
  }

  function mountPreviewStage(charId, side, isBoss, skinId, mode = 'ult', animateSwap = false, ultVariant = '') {
    const c = isBoss ? FOE_MAP[charId] : (HERO_MAP[charId] || FOE_MAP[charId]);
    if (!c) return null;
    const u = c.ult || { n: '绝招', d: '' };
    const resolvedSkin = !isBoss ? resolveHeroSkin(charId, skinId) : null;
    const effSkinId = resolvedSkin ? resolvedSkin.id : 'default';
    const isGoldSkin = !!(resolvedSkin && resolvedSkin.tier === 'gold');
    const isClassicSkin = !!(resolvedSkin && resolvedSkin.id !== 'default' && !isGoldSkin);
    const variantCfg = !isBoss ? PREVIEW_ULT_VARIANTS[charId] : null;
    const activeVariantId = (mode === 'ult' && variantCfg)
      ? (ultVariant || variantCfg.defaultVariant)
      : '';
    const activeVariant = variantCfg && activeVariantId
      ? (variantCfg.alt.id === activeVariantId ? variantCfg.alt : variantCfg.main)
      : null;

    previewCharId = charId;
    previewSide = side;
    previewIsBoss = isBoss;
    previewSkinId = effSkinId;
    previewUltVariant = activeVariantId;

    const skinTag = isGoldSkin
      ? `${resolvedSkin.series || '传说'} · ${resolvedSkin.name}`
      : (isClassicSkin ? `${resolvedSkin.series || '经典'} · ${resolvedSkin.name}` : '原皮');
    const modeLabel = mode === 'atk'
      ? '普攻特效视听预览'
      : (mode === 'skin' ? '立绘与皮肤预览' : (isGoldSkin ? '传说绝招' : '专属绝招视听预览'));

    document.getElementById('vpSub').textContent = isBoss
      ? `${c.name} · ${modeLabel}`
      : `${c.name} · ${skinTag} · ${modeLabel}`;
    document.getElementById('vpTitle').textContent = mode === 'atk'
      ? '普通攻击'
      : (mode === 'skin'
        ? `${c.name} · ${resolvedSkin ? resolvedSkin.name : '原皮'}`
        : (activeVariant ? activeVariant.title : u.n));
    document.getElementById('vpDesc').textContent = mode === 'atk'
      ? (c.pas ? `被动【${c.pas.n}】：${c.pas.d}` : '普通攻击特效与音效演示。')
      : (mode === 'skin'
        ? (c.bio || `${c.name}立绘与皮肤展示，可点击右侧按钮试看普攻或绝招特效。`)
        : (activeVariant ? activeVariant.desc : (u.d || '')));

    const atkBtn = document.getElementById('vpPlayAtk');
    if (atkBtn) {
      atkBtn.style.display = isBoss ? 'none' : '';
      atkBtn.classList.toggle('is-active', mode === 'atk');
    }
    const altBtn = document.getElementById('vpUltAlt');
    const ultBtn = document.getElementById('vpReplay');
    if (variantCfg) {
      if (altBtn) {
        altBtn.hidden = false;
        altBtn.textContent = variantCfg.alt.label;
        altBtn.classList.toggle('is-active', mode === 'ult' && activeVariantId === variantCfg.alt.id);
      }
      if (ultBtn) {
        ultBtn.textContent = variantCfg.main.label;
        ultBtn.classList.toggle('is-active', mode === 'ult' && activeVariantId === variantCfg.main.id);
      }
    } else {
      if (altBtn) {
        altBtn.hidden = true;
        altBtn.classList.remove('is-active');
      }
      if (ultBtn) {
        ultBtn.textContent = mode === 'ult' ? '↻ 重播绝招' : '✦ 绝招特效';
        ultBtn.classList.remove('is-active');
      }
    }

    renderPreviewSkinBar(charId, effSkinId, isBoss);

    const leftNode = document.getElementById('vpLeft');
    const rightNode = document.getElementById('vpRight');
    const actorSide = (isBoss || side === 2) ? 2 : 1;
    const actorNode = actorSide === 2 ? rightNode : leftNode;
    const dummyNode = actorSide === 2 ? leftNode : rightNode;

    clearPreviewMotion();
    actorNode.closest('.vp-stage').classList.toggle('showcase',mode==='skin');
    const artForm = activeVariant ? (activeVariant.form || '') : '';
    actorNode.innerHTML = charImgHtml(c, effSkinId, artForm);
    actorNode.classList.toggle('captive-form', artForm === 'captive');
    dummyNode.innerHTML = '<div class="vp-dummy">木桩目标</div>';
    if (animateSwap) {
      actorNode.classList.remove('skin-pop');
      void actorNode.offsetWidth;
      actorNode.classList.add('skin-pop');
    }

    const gk = !isBoss ? getGoldSkinKey(charId, effSkinId) : '';
    if (gk) preloadGoldSkinSprites(gk);
    ctx.audio.preloadForChars([charId], [effSkinId]);
    toggleOverlay('vfxPreviewModal', true);
    return { c, u, effSkinId, actorSide, actorNode, dummyNode, activeVariantId };
  }

  function mapPreviewAtkClass(anim) {
    if (anim === 'backstab') return 'vp-atk-backstab';
    if (anim === 'blink' || anim === 'sushi' || anim === 'zhaoyun' || anim === 'saladin') return 'vp-atk-blink';
    if (anim === 'leap' || anim === 'behemoth') return 'vp-atk-leap';
    if (anim === 'arrow' || anim === 'pipa' || anim === 'xishi') return 'vp-atk-arrow';
    if (anim === 'charge' || anim === 'wolfdragon' || anim === 'edict' || anim === 'dragblade'
      || anim === 'flurry' || anim === 'raid' || anim === 'shieldbash' || anim === 'vengeance'
      || anim === 'usurp' || anim === 'liubei' || anim === 'sunquan' || anim === 'yuefei'
      || anim === 'hannibal' || anim === 'joan') {
      return 'vp-atk-melee';
    }
    return 'vp-atk-cast';
  }

  function previewSkinShowcase(charId, side = 1, overrideSkinId = null, fromDex = false) {
    const c = HERO_MAP[charId];
    if (!c) return;
    ctx.vfx.stop(); ctx.audio.stopUltAudio();
    ctx.battleUI.stopAttackPreview();
    previewFromDex = !!fromDex;
    const skinId = overrideSkinId != null
      ? overrideSkinId
      : (fromDex ? getDexSkin(charId) : (ctx.getSkin ? ctx.getSkin(side, charId) : 'default'));
    mountPreviewStage(charId, side, false, skinId, 'skin', true);
  }

  function previewAtkVfx(charId, side = 1, overrideSkinId = null, fromDex = false) {
    const c = HERO_MAP[charId];
    if (!c) return;
    ctx.vfx.stop(); ctx.audio.stopUltAudio();
    ctx.battleUI.stopAttackPreview();
    previewFromDex = !!fromDex;
    const skinId = overrideSkinId != null
      ? overrideSkinId
      : (fromDex ? getDexSkin(charId) : (ctx.getSkin ? ctx.getSkin(side, charId) : 'default'));
    const info = mountPreviewStage(charId, side, false, skinId, 'atk', false);
    if (!info) return;
    const { actorSide, actorNode, dummyNode, effSkinId } = info;
    const res = ctx.battleUI.playAttackPreview(charId, effSkinId, actorSide, {
      onImpact() {
        dummyNode.classList.remove('vp-dummy-hit');
        void dummyNode.offsetWidth;
        dummyNode.classList.add('vp-dummy-hit');
      },
    });
    const atkCls = mapPreviewAtkClass(res && res.anim);
    actorNode.classList.remove(...VP_ANIM_CLASSES);
    void actorNode.offsetWidth;
    actorNode.classList.add(atkCls);
    previewAtkTimer = setTimeout(() => {
      previewAtkTimer = null;
      actorNode.classList.remove(atkCls);
      dummyNode.classList.remove('vp-dummy-hit');
    }, ((res && res.dur) || 720) + 120);
  }

  function previewUltVfx(charId, side = 1, forceBoss = false, overrideSkinId = null, fromDex = false, ultVariant = '') {
    const isBoss = forceBoss ? !!FOE_MAP[charId] : (!HERO_MAP[charId] && !!FOE_MAP[charId]);
    const c = isBoss ? FOE_MAP[charId] : (HERO_MAP[charId] || FOE_MAP[charId]);
    if (!c) return;
    const prevVariant = previewCharId === charId ? previewUltVariant : '';
    ctx.vfx.stop(); ctx.audio.stopUltAudio();
    ctx.battleUI.stopAttackPreview();
    previewFromDex = !!fromDex;
    const skinId = isBoss
      ? 'default'
      : (overrideSkinId != null
        ? overrideSkinId
        : (fromDex ? getDexSkin(charId) : (ctx.getSkin ? ctx.getSkin(side, charId) : 'default')));
    const animateFormSwap = charId === 'goujian' && !!ultVariant && !!prevVariant && prevVariant !== ultVariant;
    const info = mountPreviewStage(charId, side, isBoss, skinId, 'ult', animateFormSwap, ultVariant);
    if (!info) return;
    const { u, effSkinId, actorSide, actorNode, dummyNode, activeVariantId } = info;
    const foeSide = actorSide === 1 ? 2 : 1;

    // 勾践俘虏态蓄势预览：切换俘虏态立绘，传说皮播铁链锁身蓄势+专属音效，原皮/经典皮播卧薪枷锁蓄势
    if (charId === 'goujian' && !isBoss && activeVariantId === 'captive') {
      if (effSkinId === 'ruin') {
        ctx.goldFx?.setPreviewMode(true);
        ctx.goldFx?.playAttack('goujian_ruin', actorSide, foeSide, { sub: 'endure', impact: 480, isPreview: true });
        ctx.audio.playSfxKey('fx_ruin_lock', 0.89);
        previewFormTimer = setTimeout(() => {
          previewFormTimer = null;
          ctx.goldFx?.setPreviewMode(false);
        }, 980);
      } else {
        ctx.audio.self();
        ctx.vfx.play('goujian', actorSide, foeSide, 1380, true, 1, { skinId: effSkinId, goujianCaptive: true });
      }
      return;
    }

    const isNewtonFullPreview = charId === 'newton' && !isBoss && activeVariantId === 'full';
    const cine = goldScore(charId+'_'+effSkinId);
    const waves = cine ? cine.n : (u.e?.hits?.length || 5);
    ctx.audio.playUlt(charId, effSkinId, { hits: waves, fullMass: isNewtonFullPreview });
    const vfxMs = isNewtonFullPreview
      ? (effSkinId === 'deity' ? 2520 : 2320)
      : (cine?.ms || (charId==='dugujialuo' && effSkinId==='queen' ? 2500 : 0)
        || (charId === 'sushi'
          ? 1960
          : (charId === 'songyingxing'
            ? 2020
            : ((charId === 'yinlihua' && effSkinId === 'seraph')
              ? 2150
              : ((charId === 'newton' && effSkinId === 'deity') ? 1920 : 1850)))));
    ctx.vfx.play(charId, actorSide, foeSide, vfxMs, true, waves, {
      skinId: effSkinId,
      newtonFullMass: isNewtonFullPreview,
      newtonMass: isNewtonFullPreview ? 30 : 15,
    });
    if (isNewtonFullPreview && effSkinId !== 'deity') {
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'newton') return;
        ctx.audio.playSfxKey('metal_explosion', 1.22, 0.88);
      }, Math.round(vfxMs * 0.64));
      return;
    }
    // 妺喜大招试看：在双帛漩涡回卷爆开的瞬间（~1240ms）华丽切换为蓝态立绘！
    if (charId === 'moxi' && !isBoss) {
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'moxi') return;
        actorNode.innerHTML = charImgHtml(c, effSkinId, 'blue');
        actorNode.classList.add('moxi-blue-aura');
        actorNode.classList.remove('skin-pop');
        void actorNode.offsetWidth;
        actorNode.classList.add('skin-pop');
      }, 1240);
    } else if (charId === 'sushi' && !isBoss) {
      // 苏轼大招试看：本体化作黑影隐身穿梭竹林，落地重斩后归位现身
      actorNode.classList.add('sushi-vanish');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'sushi') return;
        actorNode.classList.remove('sushi-vanish');
      }, 1620);
    } else if (charId === 'wanhu' && !isBoss) {
      // 万户大招试看：点火冲出屏幕上沿飞天，星陨坠落后降回原位
      actorNode.classList.add('wanhu-ascend');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'wanhu') return;
        actorNode.classList.remove('wanhu-ascend');
      }, 1480);
    } else if (charId === 'zhaoyun' && !isBoss) {
      // 赵云大招试看：本体化作银影（或苍穹龙骑圣光）隐身七探穿插，木桩挑空后重摔砸地
      const vanishCls = effSkinId === 'knight' ? 'zhaoyun-knight-vanish' : 'zhaoyun-vanish';
      actorNode.classList.add(vanishCls);
      dummyNode.classList.add('airborne-lift');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'zhaoyun') return;
        dummyNode.classList.remove('airborne-lift');
        dummyNode.classList.add('airborne-slam');
        setTimeout(() => {
          dummyNode.classList.remove('airborne-slam');
          actorNode.classList.remove('zhaoyun-vanish', 'zhaoyun-knight-vanish');
        }, 380);
      }, 1340);
    } else if (charId === 'mengtian' && effSkinId === 'pharaoh' && !isBoss) {
      actorNode.classList.add('mengtian-pharaoh-ult');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'mengtian') return;
        actorNode.classList.remove('mengtian-pharaoh-ult');
      }, 1680);
    } else if (charId === 'liubei' && !isBoss) {
      actorNode.classList.add('liubei-ult-stance');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'liubei') return;
        actorNode.classList.remove('liubei-ult-stance');
      }, 1680);
    } else if (charId === 'sunquan' && !isBoss) {
      actorNode.classList.add('sunquan-ult-rise');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'sunquan') return;
        actorNode.classList.remove('sunquan-ult-rise');
      }, 1680);
    } else if (charId === 'yinlihua' && !isBoss) {
      const ylhCls = effSkinId === 'seraph' ? 'yinlihua-seraph-ult' : 'yinlihua-levitate';
      actorNode.classList.add(ylhCls);
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'yinlihua') return;
        actorNode.classList.remove('yinlihua-levitate', 'yinlihua-seraph-ult');
      }, effSkinId === 'seraph' ? 2150 : 1680);
    } else if (charId === 'huatuo' && !isBoss) {
      actorNode.classList.add('huatuo-ult-cast');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'huatuo') return;
        actorNode.classList.remove('huatuo-ult-cast');
      }, 1680);
    } else if (charId === 'songyingxing' && !isBoss) {
      actorNode.classList.add('songyingxing-ult');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'songyingxing') return;
        actorNode.classList.remove('songyingxing-ult');
      }, 2020);
    } else if (charId === 'yuefei' && !isBoss) {
      actorNode.classList.add('yuefei-ult');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'yuefei') return;
        actorNode.classList.remove('yuefei-ult');
      }, 1820);
    } else if (charId === 'shexiang' && !isBoss) {
      actorNode.classList.add('shexiang-ult');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'shexiang') return;
        actorNode.classList.remove('shexiang-ult');
      }, 1850);
    } else if (charId === 'xiaochuo' && !isBoss) {
      actorNode.classList.add('xiaochuo-ult');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'xiaochuo') return;
        actorNode.classList.remove('xiaochuo-ult');
      }, 1850);
    } else if (charId === 'newton' && effSkinId === 'deity' && !isBoss) {
      actorNode.classList.add('newton-deity-ult');
      previewFormTimer = setTimeout(() => {
        previewFormTimer = null;
        if (previewCharId !== 'newton') return;
        actorNode.classList.remove('newton-deity-ult');
      }, vfxMs);
    }
  }

  function closeVfxPreview() {
    clearPreviewMotion();
    ctx.vfx.stop(); ctx.audio.stopUltAudio();
    ctx.battleUI.stopAttackPreview();
    toggleOverlay('vfxPreviewModal', false);
  }

  // Each player's strip retains its own filter and scroll position across selection changes.
  function setupRoster(box) {
    for(const name of box.querySelectorAll('.th-name')){
      if(name.textContent.length>5)name.classList.add('long');
    }
    const dock=box.closest('.dock-roster');
    const tabs=dock.querySelector('.roster-tabs');
    const prev=dock.querySelector('.roster-prev'),next=dock.querySelector('.roster-next');
    const index=dock.querySelector('.roster-index');
    const visible=()=>Array.from(box.querySelectorAll('.thumb:not([hidden])'));
    const stride=()=>box.querySelector('.thumb:not([hidden])')?.offsetWidth+parseFloat(getComputedStyle(box).columnGap)||1;
    const pageSize=()=>Math.max(1,Math.round(box.clientWidth/stride()));
    const motion=glide(box,true,stride);
    function sync(){
      const total=box.querySelectorAll('.thumb:not([hidden])').length;
      if(!box.clientWidth)return;
      const start=box.scrollLeft>=box.scrollWidth-box.clientWidth-1 ? Math.max(0,total-pageSize()) : Math.max(0,Math.round(box.scrollLeft/stride()));
      const end=Math.min(total,start+pageSize());
      index.textContent=total?(start+1)+'–'+end+' / '+total:'0';
      const range=box.scrollWidth-box.clientWidth;
      box.classList.toggle('more-left',box.scrollLeft>1);
      box.classList.toggle('more-right',box.scrollLeft<range-1);
      dock.style.setProperty('--track',range>0?box.scrollLeft/range*100+'%':'0%');
      dock.style.setProperty('--span',range>0?box.clientWidth/box.scrollWidth*100+'%':'100%');
      prev.disabled=box.scrollLeft<1;
      next.disabled=box.scrollLeft>=box.scrollWidth-box.clientWidth-1;
    }
    function reveal(btn){
      if(!btn||btn.hidden||!box.clientWidth)return;
      const left=btn.offsetLeft;
      if(left<box.scrollLeft-1 || left+btn.offsetWidth>box.scrollLeft+box.clientWidth+1)
        motion.to(left-Math.floor(pageSize()/2)*stride());
    }
    function filter(name){
      for(const btn of tabs.children){
        btn.classList.toggle('on',btn.dataset.roster===name);
        btn.setAttribute('aria-pressed',String(btn.dataset.roster===name));
      }
      for(const btn of box.children){
        const c=HERO_MAP[btn.dataset.id];
        const group=c.world?'world':c.villain?'villain':'china';
        btn.hidden=name!=='all' && group!==name;
      }
      motion.stop();box.scrollLeft=0;
      reveal(box.querySelector('.thumb.on'));
      sync();
    }
    if(box.dataset.ready){
      filter(tabs.querySelector('.on').dataset.roster);
      return;
    }
    box.addEventListener('reveal-selection',()=>{reveal(box.querySelector('.thumb.on'));sync()});
    box.dataset.ready='1';
    const side=box.id.slice(-1);
    const panel=document.createElement('section');
    panel.className='quick-picker p'+side;
    panel.setAttribute('aria-label','P'+side+' 快速选人');
    panel.hidden=true;
    const opener=dock.querySelector('.roster-open');
    panel.innerHTML=`<div class="quick-title">
      <strong></strong><input type="search" placeholder="搜索角色、皮肤或技能" aria-label="搜索角色、皮肤或技能" maxlength="30">
      <button class="picker-close" type="button" aria-label="收起选人面板">×</button></div>
      <div class="quick-periods" role="group" aria-label="按时代查找">
        <button data-age="" type="button">全部时代</button>
        <button data-age="early" type="button">上古先秦</button>
        <button data-age="han" type="button">秦汉三国</button>
        <button data-age="tang" type="button">魏晋隋唐</button>
        <button data-age="late" type="button">宋辽至明</button>
        <button data-age="world" type="button">世界史</button>
      </div>
      <div class="quick-grid"></div><div class="quick-none" hidden>未找到匹配角色</div>`;
    const stage=document.querySelector('#start .standoff');
    stage.append(panel);
    const search=panel.querySelector('input'), grid=panel.querySelector('.quick-grid');
    let age='';
    function repaint(){
      const heroes=Array.from(box.children).filter(btn=>!btn.hidden).map(btn=>HERO_MAP[btn.dataset.id]);
      for(const btn of panel.querySelectorAll('[data-age]')){
        btn.hidden=!!btn.dataset.age&&!heroes.some(c=>periodOf(c)===btn.dataset.age);
        btn.setAttribute('aria-pressed',String(btn.dataset.age===age));
      }
      const found=heroes.filter(c=>catalogSkins(c,{era:age,query:search.value}).length);
      panel.querySelector('strong').textContent='P'+side+'   '+tabs.querySelector('.on').textContent+' · '+found.length;
      grid.innerHTML=found.map(c=>{
        const skin=ctx.getSkin?.(+side,c.id)||'default';
        return `<button type="button" class="${c.name.length>5?'long':''}" data-pick="${c.id}" aria-pressed="${ctx.cfg['p'+side]===c.id}" title="${escHtml(c.name+' · '+c.era)}">
          ${portraitImgHtml(c,skin)}<span>${escHtml(c.name)}</span></button>`;
      }).join('');
      glide(grid).stop();grid.scrollTop=0;
      panel.querySelector('.quick-none').hidden=!!found.length;
    }
    function togglePicker(on){
      panel.hidden=!on;
      opener.setAttribute('aria-expanded',String(on));
      opener.querySelector('span').textContent=on?'收起':'总览';
      if(on){
        search.value='';age='';repaint();
        if(!IS_PURE_TOUCH)search.focus({preventScroll:true});
      }
    }
    opener.addEventListener('click',()=>togglePicker(panel.hidden));
    panel.querySelector('.picker-close').onclick=()=>{togglePicker(false);opener.focus()};
    search.addEventListener('input',repaint);
    panel.addEventListener('keydown',ev=>{
      if(ev.key==='Enter' && ev.target===search && !ev.isComposing){
        ev.preventDefault();grid.querySelector('button')?.click();
      }
    });
    panel.addEventListener('click',ev=>{
      const btn=ev.target.closest('button');
      if(!btn)return;
      if(btn.dataset.age!=null){age=btn.dataset.age;repaint()}
      if(btn.dataset.pick){
        const original=box.querySelector('[data-id="'+btn.dataset.pick+'"]');
        original.click();
        original.focus({preventScroll:true});
      }
    });
    dock.querySelector('.roster-row').addEventListener('click',ev=>{
      if(ev.target.closest('.thumb'))togglePicker(false);
    });
    document.getElementById('startBtn').addEventListener('click',()=>togglePicker(false),true);


    tabs.addEventListener('click',e=>{
      const btn=e.target.closest('[data-roster]');
      if(btn){filter(btn.dataset.roster);togglePicker(!panel.hidden||btn.dataset.roster==='china')}
    });
    const shift=n=>motion.by(n*stride());
    prev.addEventListener('click',()=>shift(-pageSize()));
    next.addEventListener('click',()=>shift(pageSize()));
    box.addEventListener('scroll',sync,{passive:true});
    box.addEventListener('keydown',ev=>{
      const items=visible(), at=items.indexOf(ev.target);
      if(at<0)return;
      const to={ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:items.length-1}[ev.key];
      if(to==null)return;
      ev.preventDefault();
      const btn=items[Math.max(0,Math.min(items.length-1,to))];
      btn.focus({preventScroll:true});reveal(btn);
    });
    new ResizeObserver(()=>{reveal(box.querySelector('.thumb.on'));sync()}).observe(box);
    filter('all');
  }

  function syncThumbs(){
    document.querySelectorAll('.dock-roster .thumb').forEach(btn=>{
      const on=ctx.cfg['p'+btn.dataset.p]===btn.dataset.id;
      const changed=on&&!btn.classList.contains('on');
      btn.classList.toggle('on',on);
      if(changed && !btn.hidden)btn.parentElement.dispatchEvent(new Event('reveal-selection'));
      btn.setAttribute('aria-pressed',String(on));
    });
  }



  function renderThumbs() {
    [1, 2].forEach((p) => {
      const box = document.getElementById(`thumbs${p}`);
      if (box) {
        box.innerHTML = ROSTER_HEROES.map((c) => {
          const isWip = !c.enabled && !!c.preview;
          const isWorld = !!c.world;
          const skins = getHeroSkins(c.id);
          const hasSkins = skins.length > 1;
          const curSkin = ctx.getSkin ? ctx.getSkin(p, c.id) : 'default';
          const titleTxt = isWip
            ? `${c.name}${isWorld ? ' [世界史]' : ''} [开发中 · 仅供预览${hasSkins ? ' · 可预览皮肤' : ''}，暂不可出战]`
            : `${c.name}${c.villain ? ' [反派]' : ''}${isWorld ? ' [世界史]' : ''} · ${c.tag || ''}${hasSkins ? ' · 可换肤' : ''}`;
          return `<button type="button" class="thumb${c.villain ? ' is-villain' : ''}${isWorld ? ' is-world' : ''}${isWip ? ' is-wip' : ''}" data-p="${p}" data-id="${c.id}" title="${escHtml(titleTxt)}">`
            + '<span class="th-inner">'
            + portraitImgHtml(c, curSkin)
            + '</span>'
            + `<span class="th-name">${escHtml(c.name)}</span>`
            + '</button>';
        }).join('');
      }
      if(box) setupRoster(box);
      const randBtn = document.getElementById(`randThumb${p}`);
      if (randBtn) {
        randBtn.innerHTML = '<span class="th-inner">'
          + randomSilhouetteSvg(false)
          + '</span>'
          + '<span class="th-name">随机</span>';
      }
    });
  }

  function paintSub1() {
    const box = document.getElementById('sub1');
    const box2 = document.getElementById('sub2');
    if (box) {
      box.textContent = IS_PURE_TOUCH ? '左侧四象限触控作答' : '1   2   3   4　或点击左侧答题区';
    }
    if (box2) {
      box2.textContent = IS_PURE_TOUCH ? '右侧四象限触控作答' : '7   8   9   0　或点击右侧答题区';
    }
  }

  function setHeroTitleName(side, name) {
    const el = document.getElementById(`nm${side}`);
    if (!el) return;
    el.textContent = name;
    const len = Array.from(String(name || '')).length;
    el.classList.remove('nm-len-4', 'nm-len-5', 'nm-len-6', 'nm-len-7');
    if (len >= 7) el.classList.add('nm-len-7');
    else if (len === 6) el.classList.add('nm-len-6');
    else if (len === 5) el.classList.add('nm-len-5');
    else if (len === 4) el.classList.add('nm-len-4');
  }

  function paintRandomCard(side) {
    const colNode = document.getElementById(side === 1 ? 'selA' : 'selB');
    if (colNode) {
      colNode.classList.remove('is-villain', 'is-world', 'is-wip');
      colNode.classList.add('is-random');
    }
    const standoff = document.querySelector('#start .standoff');
    if (standoff) standoff.classList.remove(side === 1 ? 'v-p1' : 'v-p2', side === 1 ? 'w-p1' : 'w-p2');

    const artBox = document.getElementById(`art${side}`);
    if (artBox) {
      delete artBox.dataset.pick;
      artBox.innerHTML = randomSilhouetteSvg(true);

    }
    setHeroTitleName(side, '随机英杰');
    const wm = document.getElementById(`wm${side}`);
    if (wm) wm.textContent = '？';
    const era = document.getElementById(`era${side}`);
    if (era) {
      era.classList.remove('is-gold-skin');
      era.textContent = '命运抉择 · 角色与皮肤随机';
    }
    const tag = document.getElementById(`tag${side}`);
    if (tag) tag.textContent = '全随机';
    document.getElementById(`pas${side}`).textContent = '未知天赋';
    const pd = document.getElementById(`pasDesc${side}`);
    if (pd) pd.textContent = '双方锁定开战后，从全部英杰中随机抽取角色。';
    const un = document.getElementById(`ultNm${side}`);
    if (un) un.textContent = '未知绝招';
    const ud = document.getElementById(`ultDesc${side}`);
    if (ud) ud.textContent = '同时随机抽取该角色已上线皮肤（含经典与传说）。';
    const prevBtn = document.getElementById(`prevUlt${side}`);
    if (prevBtn) prevBtn.style.display = 'none';
    const skinBar = document.getElementById(`skins${side}`);
    if (skinBar) {
      skinBar.style.display = 'none';
      skinBar.innerHTML = '';
    }
  }

  function paintPreviewCard(side, c) {
    const skins = getHeroSkins(c.id);
    const curSkinId = ctx.getSkin ? ctx.getSkin(side, c.id) : 'default';
    const curSkin = resolveHeroSkin(c.id, curSkinId);
    const isWorld = !!c.world;
    const colNode = document.getElementById(side === 1 ? 'selA' : 'selB');
    if (colNode) {
      colNode.classList.remove('is-villain', 'is-random');
      colNode.classList.toggle('is-world', isWorld);
      colNode.classList.add('is-wip');
    }
    const standoff = document.querySelector('#start .standoff');
    if (standoff) {
      standoff.classList.remove(side === 1 ? 'v-p1' : 'v-p2');
      standoff.classList.toggle(side === 1 ? 'w-p1' : 'w-p2', isWorld);
    }

    const artBox = document.getElementById(`art${side}`);
    if (artBox) {
      const pick=c.id+'_'+curSkin.id;
      if(artBox.dataset.pick!==pick){
        artBox.dataset.pick=pick;
        artBox.innerHTML=charImgHtml(c,curSkin.id);
      }

    }
    setHeroTitleName(side, c.name);
    const wm = document.getElementById(`wm${side}`);
    if (wm) wm.textContent = c.name;
    const era = document.getElementById(`era${side}`);
    if (era) {
      era.classList.remove('is-gold-skin');
      era.textContent = curSkin.id !== 'default'
        ? `${curSkin.series || '限定皮肤'} · ${curSkin.name}`
        : (c.era || c.en || '');
    }
    const tag = document.getElementById(`tag${side}`);
    if (tag) tag.textContent = isWorld ? '世界史 · 仅预览' : '开发中 · 仅预览';
    document.getElementById(`pas${side}`).textContent = '开发中';
    const pd = document.getElementById(`pasDesc${side}`);
    if (pd) pd.textContent = '角色技能机制与数值正在制作打磨中，敬请期待。';
    const un = document.getElementById(`ultNm${side}`);
    if (un) un.textContent = '开发中';
    const ud = document.getElementById(`ultDesc${side}`);
    if (ud) ud.textContent = '当前仅开放立绘预览，暂不可出战，也不会被随机抽取。';
    const prevBtn = document.getElementById(`prevUlt${side}`);
    if (prevBtn) prevBtn.style.display = 'none';
    const skinBar = document.getElementById(`skins${side}`);
    if (skinBar) {
      if (skins.length > 1) {
        const cols = skins.length === 3 ? 3 : 2;
        skinBar.style.display = 'flex';
        skinBar.innerHTML = '<div class="skin-head"><span class="skin-lbl">皮肤预览</span><span class="skin-line"></span></div>'
          + `<div class="skin-grid" style="--sc:${cols}">`
          + skins.map((sk) => {
            const isGold = sk.tier === 'gold';
            const cls = `skin-pill${sk.id === curSkin.id ? ' on' : ''}${isGold ? ' is-gold' : ''}`;
            return `<button type="button" class="${cls}" data-skin="${escHtml(sk.id)}" data-hero="${escHtml(c.id)}" title="${escHtml(sk.name)}（仅预览）">${portraitImgHtml(c,sk.id)}<span>${escHtml(sk.name)}</span></button>`;
          }).join('')
          + '</div>';
      } else {
        skinBar.style.display = 'none';
        skinBar.innerHTML = '';
      }
    }

    // 同步该侧选人缩略图上的皮肤头像
    const thumb = document.querySelector(`#thumbs${side} .thumb[data-id="${c.id}"]`);
    if (thumb) {
      const inner = thumb.querySelector('.th-inner');
      if (inner) inner.innerHTML = portraitImgHtml(c, curSkin.id);
    }
  }

  function paintHeroCard(side, c, preload = false) {
    const skins = getHeroSkins(c.id);
    const curSkinId = ctx.getSkin ? ctx.getSkin(side, c.id) : 'default';
    const curSkin = resolveHeroSkin(c.id, curSkinId);
    const gk = getGoldSkinKey(c.id, curSkin.id);
    if (gk) preloadGoldSkinSprites(gk);
    if (preload) ctx.audio.preloadForChars([c.id], [curSkin.id]);
    const isVillain = !!c.villain;
    const isWorld = !!c.world;
    const colNode = document.getElementById(side === 1 ? 'selA' : 'selB');
    if (colNode) {
      colNode.classList.toggle('is-villain', isVillain);
      colNode.classList.toggle('is-world', isWorld);
      colNode.classList.remove('is-random', 'is-wip');
    }
    const prevBtn = document.getElementById(`prevUlt${side}`);
    if (prevBtn) prevBtn.style.display = '';
    const standoff = document.querySelector('#start .standoff');
    if (standoff) {
      standoff.classList.toggle(side === 1 ? 'v-p1' : 'v-p2', isVillain);
      standoff.classList.toggle(side === 1 ? 'w-p1' : 'w-p2', isWorld);
    }

    const artBox = document.getElementById(`art${side}`);
    if (artBox) {
      const pick=c.id+'_'+curSkin.id;
      if(artBox.dataset.pick!==pick){
        artBox.dataset.pick=pick;
        artBox.innerHTML=charImgHtml(c,curSkin.id);
      }

    }
    setHeroTitleName(side, c.name);
    const wm = document.getElementById(`wm${side}`);
    if (wm) wm.textContent = c.name;
    const era = document.getElementById(`era${side}`);
    if (era) {
      const isGoldSkin = curSkin.tier === 'gold';
      era.classList.toggle('is-gold-skin', isGoldSkin);
      era.textContent = curSkin.id !== 'default'
        ? `${curSkin.series || '限定皮肤'} · ${curSkin.name}`
        : (c.era || c.en || '');
    }
    const tag = document.getElementById(`tag${side}`);
    if (tag) tag.textContent = c.tag || '';
    document.getElementById(`pas${side}`).textContent = c.pas ? c.pas.n : '无';
    const pd = document.getElementById(`pasDesc${side}`);
    if (pd) pd.textContent = c.pas ? c.pas.d : '';
    const un = document.getElementById(`ultNm${side}`);
    if (un) un.textContent = c.ult ? c.ult.n : '绝招';
    const ud = document.getElementById(`ultDesc${side}`);
    if (ud) ud.textContent = c.ult ? c.ult.d : '';

    const skinBar = document.getElementById(`skins${side}`);
    if (skinBar) {
      if (skins.length > 1) {
        const cols = skins.length === 3 ? 3 : 2;
        skinBar.style.display = 'flex';
        skinBar.innerHTML = '<div class="skin-head"><span class="skin-lbl">皮肤</span><span class="skin-line"></span></div>'
          + `<div class="skin-grid" style="--sc:${cols}">`
          + skins.map((sk) => {
            const isGold = sk.tier === 'gold';
            const cls = `skin-pill${sk.id === curSkin.id ? ' on' : ''}${isGold ? ' is-gold' : ''}`;
            return `<button type="button" class="${cls}" data-skin="${escHtml(sk.id)}" data-hero="${escHtml(c.id)}" title="${escHtml(sk.name)}${isGold ? '（金皮）' : ''}">${portraitImgHtml(c,sk.id)}<span>${escHtml(sk.name)}</span></button>`;
          }).join('')
          + '</div>';
      } else {
        skinBar.style.display = 'none';
        skinBar.innerHTML = '';
      }
    }

    // 同步该侧选人缩略图上的皮肤头像
    const thumb = document.querySelector(`#thumbs${side} .thumb[data-id="${c.id}"]`);
    if (thumb) {
      const inner = thumb.querySelector('.th-inner');
      if (inner) inner.innerHTML = portraitImgHtml(c, curSkin.id);
    }
  }

  function syncStartBtnState() {
    const wipPicks = [ctx.cfg.p1, ctx.cfg.p2]
      .map((id) => PREVIEW_HERO_MAP[id])
      .filter(Boolean);
    const blocked = wipPicks.length > 0;
    const startBtn = document.getElementById('startBtn');
    const lbl = startBtn?.querySelector('.lb-main') || startBtn;
    if (startBtn) {
      startBtn.classList.toggle('is-wip-blocked', blocked);
      startBtn.setAttribute('aria-disabled', blocked ? 'true' : 'false');
      startBtn.title = blocked ? '已选开发中角色（仅供预览），换选已上线英杰后即可开战' : '';
    }
    if (lbl) lbl.textContent = blocked ? '开发中' : '开始对战';

    const note = document.getElementById('modeNote');
    if (note) {
      if (blocked) {
        const names = [...new Set(wipPicks.map((c) => c.name))].join(' / ');
        note.innerHTML = `<span class="wip-note">${escHtml(names)} · 换选后可开战</span>`;
      } else {
        const poolN = ctx.activeBank.pool || 0;
        const takeN = ctx.cfg.pick > 0 ? Math.min(ctx.cfg.pick, poolN) : poolN;
        const src = (ctx.cfg.pool === 'cart' && ctx.activeBank.mixed)
          ? `混合卷 ${ctx.cfg.cart.length} 课 · <b>${takeN}</b> 题`
          : `《<b>${escHtml(ctx.activeBank.title || '未命名')}</b>》· <b>${takeN}/${poolN}</b> 题`;
        note.innerHTML = src;
      }
    }
  }

  function refreshSelection() {
    const isRand1 = ctx.cfg.p1 === RANDOM_HERO_ID;
    const isRand2 = ctx.cfg.p2 === RANDOM_HERO_ID;
    const wip1 = PREVIEW_HERO_MAP[ctx.cfg.p1];
    const wip2 = PREVIEW_HERO_MAP[ctx.cfg.p2];
    if (isRand1) {
      paintRandomCard(1);
    } else if (wip1) {
      paintPreviewCard(1, wip1);
    } else {
      const c1 = resolveHero(ctx.cfg.p1, 0);
      if (ctx.cfg.p1 !== c1.id) ctx.cfg.p1 = c1.id;
      paintHeroCard(1, c1);
    }
    if (isRand2) {
      paintRandomCard(2);
    } else if (wip2) {
      paintPreviewCard(2, wip2);
    } else {
      const c2 = resolveHero(ctx.cfg.p2, 1);
      if (ctx.cfg.p2 !== c2.id) ctx.cfg.p2 = c2.id;
      paintHeroCard(2, c2);
    }
    paintSub1();
    syncStartBtnState();
    syncThumbs();
    ctx.battleUI.syncIdleChars();
  }

  function refreshRecBadges() {
    renderThumbs();
    syncThumbs();
  }

  function applyModeUI() {
    ctx.cfg.mode = 'vs';
    const card = document.getElementById('start');
    card.classList.remove('endless');

    const stage = document.getElementById('stage');
    stage.classList.remove('endless-mode', 'endless');
    document.getElementById('metaVs')?.classList.remove('hide');
    document.getElementById('metaFoe')?.classList.add('hide');

    syncStartBtnState();

    const lab = document.querySelector('#combo1 em');
    if (lab) lab.textContent = '能量';
    paintSub1();
    ctx.battleUI.syncModeChrome();
  }

  function refreshTitle() {
    document.title = APP_TITLE;
    document.getElementById('titleCn').textContent = APP_TITLE;
    document.getElementById('titleSub').textContent = ctx.activeBank.title || '华夏英杰';
    applyModeUI();
  }

  function bindEvents() {
    // 选人缩略图 + 随机卡委托
    [1, 2].forEach((p) => {
      const onSelectThumb = (e) => {
        const t = e.target.closest('.thumb');
        if (!t) return;
        const id = t.dataset.id;
        if (ctx.cfg[`p${p}`] === id) return;
        ctx.cfg[`p${p}`] = id;
        const isWip = !!PREVIEW_HERO_MAP[id];
        if (!isWip) ctx.saveCfg();
        refreshSelection();
        if (id !== RANDOM_HERO_ID && !isWip) {
          ctx.audio.preloadForChars([id], [ctx.getSkin(p, id)]);
        }
        ctx.audio.pick();
      };
      document.getElementById(`thumbs${p}`)?.addEventListener('click', onSelectThumb);
      document.getElementById(`randThumb${p}`)?.addEventListener('click', onSelectThumb);
    });

    // 选人卡皮肤即时切换委托（P1 / P2 各自独立换装并持久化）
    [1, 2].forEach((side) => {
      const bar = document.getElementById(`skins${side}`);
      bar?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-skin]');
        if (!btn) return;
        const heroId = btn.dataset.hero || ctx.cfg[`p${side}`];
        const skinId = btn.dataset.skin;
        if (ctx.getSkin(side, heroId) === skinId) return;
        ctx.setSkin(side, heroId, skinId);
        const wipHero = PREVIEW_HERO_MAP[heroId];
        if (wipHero) {
          paintPreviewCard(side, wipHero);
        } else {
          const c = resolveHero(heroId, side - 1);
          paintHeroCard(side, c, true);
          ctx.battleUI.syncIdleChars();
        }
        ctx.audio.pick();
      });
    });

    // 选人卡直达绝招预览
    document.getElementById('prevUlt1')?.addEventListener('click', () => {
      if (ctx.cfg.p1 !== RANDOM_HERO_ID && !PREVIEW_HERO_MAP[ctx.cfg.p1]) previewUltVfx(ctx.cfg.p1, 1);
    });
    document.getElementById('prevUlt2')?.addEventListener('click', () => {
      if (ctx.cfg.p2 !== RANDOM_HERO_ID && !PREVIEW_HERO_MAP[ctx.cfg.p2]) previewUltVfx(ctx.cfg.p2, 2);
    });

    // 顶部题库胶囊直达题库管理
    document.getElementById('titleBankPill')?.addEventListener('click', () => {
      ctx.settingsUI.ensureBuilt();
      toggleOverlay('settings', true);
      ctx.settingsUI.switchTab('bank');
    });

    // 图鉴事件委托（皮肤即时切换 / 立绘与皮肤预览 / 普攻与绝招特效预览）
    document.getElementById('openDex')?.addEventListener('click', () => {
      buildDex();
      resetDex();
      toggleOverlay('dex', true);
    });
    document.getElementById('dexTier').addEventListener('change',refreshDex);
    document.getElementById('dexSearch').addEventListener('input',refreshDex);
    document.getElementById('dexReset').addEventListener('click',resetDex);
    document.getElementById('dexSeries').addEventListener('change',refreshDex);
    document.getElementById('dexEra').addEventListener('change',()=>{
      if(document.getElementById('dexEra').value==='world') selectGroup('world');
      else if(document.querySelector('[data-group="world"]').classList.contains('on')) selectGroup('all');
      refreshDex();
    });
    document.querySelectorAll('#dexGroups button').forEach(b=>b.addEventListener('click',()=>{
      selectGroup(b.dataset.group);
      const era=document.getElementById('dexEra');
      if(era.value==='world'||b.dataset.group==='world')era.value='';
      refreshDex();
    }));

    document.getElementById('dex')?.addEventListener('click', (ev) => {
      const skinBtn = ev.target.closest('[data-dex-skin]');
      if (skinBtn) {
        updateDexCardSkin(skinBtn.dataset.hero, skinBtn.dataset.dexSkin);
        ctx.audio.pick();
        return;
      }
      const prevSkinBtn = ev.target.closest('[data-dex-preview]');
      if (prevSkinBtn) {
        const hid = prevSkinBtn.dataset.dexPreview;
        previewSkinShowcase(hid, 1, getDexSkin(hid), true);
        ctx.audio.pick();
        return;
      }
      const atkBtn = ev.target.closest('[data-vfx-atk]');
      if (atkBtn) {
        const hid = atkBtn.dataset.vfxAtk;
        previewAtkVfx(hid, 1, getDexSkin(hid), true);
        return;
      }
      const btn = ev.target.closest('[data-vfx]');
      if (!btn) return;
      const isFoe = btn.dataset.kind === 'foe';
      const hid = btn.dataset.vfx;
      previewUltVfx(hid, 1, isFoe, isFoe ? 'default' : getDexSkin(hid), true);
    });

    // 预览弹窗控制（皮肤切换 / 普攻特效 / 绝招特效 / 关闭）
    document.getElementById('vpSkinBar')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const btn = ev.target.closest('[data-vp-skin]');
      if (!btn || !previewCharId || previewIsBoss) return;
      const nextSkin = btn.dataset.vpSkin;
      if (nextSkin === previewSkinId) return;
      ctx.vfx.stop(); ctx.audio.stopUltAudio();
      ctx.battleUI.stopAttackPreview();
      if (previewFromDex) {
        const card=document.querySelector('#dexHero [data-dex-card="'+previewCharId+'"]');
        const visible=card?.querySelector('[data-dex-skin="'+nextSkin+'"]:not([hidden])');
        if (visible) updateDexCardSkin(previewCharId, nextSkin);
      }
      mountPreviewStage(previewCharId, previewSide, false, nextSkin, 'skin', true);
      ctx.audio.pick();
    });
    document.getElementById('vpPlayAtk')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (previewCharId && !previewIsBoss) {
        previewAtkVfx(previewCharId, previewSide, previewSkinId, previewFromDex);
      }
    });
    document.getElementById('vpUltAlt')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const variantCfg = !previewIsBoss ? PREVIEW_ULT_VARIANTS[previewCharId] : null;
      if (previewCharId && variantCfg) {
        previewUltVfx(previewCharId, previewSide, false, previewSkinId, previewFromDex, variantCfg.alt.id);
      }
    });
    document.getElementById('vpReplay')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (previewCharId) {
        const variantCfg = !previewIsBoss ? PREVIEW_ULT_VARIANTS[previewCharId] : null;
        previewUltVfx(previewCharId, previewSide, previewIsBoss, previewSkinId, previewFromDex, variantCfg ? variantCfg.main.id : '');
      }
    });
    document.getElementById('vpClose')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      closeVfxPreview();
    });
    document.getElementById('vfxPreviewModal')?.addEventListener('click', (ev) => {
      if (ev.target.classList.contains('dim')) closeVfxPreview();
    });
  }

  return {
    bindEvents,
    renderThumbs,
    refreshSelection,
    refreshRecBadges,
    applyModeUI,
    refreshTitle,
    closeVfxPreview,
  };
}
