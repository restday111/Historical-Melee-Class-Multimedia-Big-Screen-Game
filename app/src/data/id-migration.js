/**
 * 历史语义资源路径与旧存档兼容迁移层
 * 全部磁盘素材已彻底重命名为历史语义 ID（零漫威文件名残留）。
 * LEGACY_TO_ID 仅用于自动迁移老版本存档文件。
 *
 * 目录分类：
 *   图片/立绘/{常规,反派,废案}/
 *   图片/皮肤/{经典,传说}/
 *   图片/特效/{普攻,大招}/
 */

import { HERO_MAP, resolveHeroSkin } from './characters.js';
import { FOE_MAP } from './foes.js';

export const LEGACY_TO_ID = Object.freeze({
  ironman: 'zhugeliang',
  spider: 'hanxin',
  cap: 'weiqing',
  thor: 'wuzetian',
  widow: 'lvzhi',
  hulk: 'libai',
  thanos: 'caocao',
  rocket: 'zhouyu',
  loki: 'zhuangzi',
  strange: 'dongzhongshu',
  scarlet: 'liqingzhao',
  antman: 'huoqubing',
  qinyuliang: 'qinliangyu',
  chitauri: 'qin_soldier',
  hydra: 'shang_soldier',
  outrider: 'xin_soldier',
  jinwei: 'jin_guard',
  ultron: 'shangzhou',
  dormammu: 'wangmang',
  hela: 'huhai',
  skull: 'jiananfeng',
});

export function normalizeCharId(id) {
  if (!id || typeof id !== 'string') return '';
  return LEGACY_TO_ID[id] || id;
}

const WEBP_VFX_IDS = new Set(['wangxizhi', 'zhangsun']);
const NO_SPRITE_VFX_IDS = new Set([
  'yinlihua', 'songyingxing', 'yuefei', 'shexiang', 'xiaochuo',
  'octavian', 'hammurabi', 'newton', 'cleopatra', 'ashoka', 'saladin', 'hannibal', 'joan',
]);

export function charBodyDir(id) {
  const norm = normalizeCharId(id);
  const hero = HERO_MAP[norm];
  if (hero) {
    if (!hero.enabled && !hero.preview) return '废案';
    if (hero.villain) return '反派';
    return '常规';
  }
  if (FOE_MAP[norm]) return '反派';
  return '常规';
}

export function charSkinDir(id, skinId) {
  const norm = normalizeCharId(id);
  const sk = resolveHeroSkin(norm, skinId, true);
  return (sk && sk.tier === 'gold') ? '传说' : '经典';
}

export function charBodyImg(id, skinId = 'default', form = '') {
  const norm = normalizeCharId(id);
  const key = form === 'captive'
    ? `${norm}_start`
    : (form === 'blue' ? `${norm}_blue` : norm);
  if (skinId && skinId !== 'default') {
    return `../图片/皮肤/${charSkinDir(norm, skinId)}/${key}_${skinId}.webp`;
  }
  return `../图片/立绘/${charBodyDir(norm)}/${key}.webp`;
}

export function charPortraitImg(id, skinId = 'default') {
  const norm = normalizeCharId(id);
  if (skinId && skinId !== 'default') {
    return `../图片/皮肤头像/${norm}_${skinId}.webp`;
  }
  return `../图片/头像/${norm}.webp`;
}

export function ultVfxImg(id) {
  const norm = normalizeCharId(id);
  if (NO_SPRITE_VFX_IDS.has(norm)) return '';
  const ext = WEBP_VFX_IDS.has(norm) ? 'webp' : 'png';
  return `../图片/特效/大招/${norm}.${ext}`;
}

export function atkVfxImg(id) {
  const norm = normalizeCharId(id);
  if (norm === 'shexiang_silk_spider' || norm === 'shexiang_silk_spider_grown' || norm === 'songyingxing_toy_puppet' || norm === 'songyingxing_toy_puppet_broken') return `../图片/特效/大招/${norm}.webp`;
  return `../图片/特效/普攻/${norm}.png`;
}

export function bossBgImg(id) {
  return `../图片/场景/${normalizeCharId(id)}.jpg`;
}
