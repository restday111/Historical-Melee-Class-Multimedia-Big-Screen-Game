/**
 * 无尽挑战对手池：4 位杂兵 + 8 位历史反派 Boss
 */

export const FOES = [
  {
    id: 'qin_soldier', name: '秦代士兵', en: 'QIN SOLDIER', kind: 'minion', tag: '杂兵',
    bio: '秦代关中步卒，身披玄甲、手持戈矛。',
    ult: null, pas: null,
  },
  {
    id: 'shang_soldier', name: '商代士兵', en: 'SHANG SOLDIER', kind: 'minion', tag: '杂兵',
    bio: '殷商青铜军士，持戈执盾的商代常备兵。',
    ult: null, pas: null,
  },
  {
    id: 'xin_soldier', name: '新朝士兵', en: 'XIN SOLDIER', kind: 'minion', tag: '杂兵',
    bio: '王莽新朝征召的边防与郡县兵卒。',
    ult: null, pas: null,
  },
  {
    id: 'jin_guard', name: '西晋女卫', en: 'JIN GUARD', kind: 'minion', tag: '杂兵',
    bio: '西晋宫廷禁卫女兵，负责宫闱警备。',
    ult: null, pas: null,
  },
  {
    id: 'shangzhou', name: '商纣王', en: 'KING ZHOU', kind: 'boss', tag: '暴君·抽能',
    bio: '商朝末代君主帝辛，荒淫残暴、滥施酷刑，最终在牧野之战兵败自焚。',
    ult: {
      n: '酒池肉林·炮烙催魂', l: '天下皆我猎场，谁敢不奉觞？',
      d: '造成 3 段伤害，扣除目标 1 点绝招能量并施加 1 层剧毒。',
      e: { hits: [{ k: 0.18 }, { k: 0.18 }, { k: 0.24 }], chargeCut: 1, poison: 1 },
    },
    pas: {
      n: '炮烙', d: '每次反击 40% 概率扣除目标 1 点绝招能量。',
      cutChargeOnAtkChance: 0.40,
    },
  },
  {
    id: 'wangmang', name: '王莽', en: 'WANG MANG', kind: 'boss', tag: '篡位·汲取',
    bio: '西汉外戚，代汉建立新朝，托古改制激化社会矛盾，终致天下大乱。',
    ult: {
      n: '符命篡鼎·吞汉自立', l: '受禅于汉，天下归新。',
      d: '造成 1 段伤害并按实伤吸血 18%，自身获得 16 层护盾。',
      e: { hits: [{ k: 0.50 }], drain: 0.18, shield: 16 },
    },
    pas: {
      n: '伪禅', d: '每次反击获得 6 层护盾；自身有护盾时反击伤害 +15%。',
      shieldBonusMul: 1.15, shieldOnAtk: 6,
    },
  },
  {
    id: 'huhai', name: '胡亥', en: 'HU HAI', kind: 'boss', tag: '诡谋·易伤',
    bio: '秦朝第二位皇帝秦二世，宠信赵高、严刑峻法，加速了秦朝的覆灭。',
    ult: {
      n: '指鹿为马·四连诛心', l: '说它是马，它便是马。',
      d: '造成 4 段伤害，每段 50% 概率施加 1 层易伤。',
      e: { hits: [{ k: 0.15 }, { k: 0.15 }, { k: 0.15 }, { k: 0.15 }], hitBuff: { kind: 'vuln', chance: 0.50, n: 1 } },
    },
    pas: {
      n: '指鹿为马', d: '目标每有 1 层易伤，自身反击伤害 +8%。',
      vulnAtkStep: 0.08,
    },
  },
  {
    id: 'jiananfeng', name: '贾南风', en: 'JIA NANFENG', kind: 'boss', tag: '残暴·收割',
    bio: '晋惠帝皇后，干政专权、诛杀宗室大臣，成为西晋“八王之乱”的导火索。',
    ult: {
      n: '专擅宫闱·乘危索命', l: '你越撑不住，我越要添一把火。',
      d: '造成 1 段斩杀伤害，目标已损生命比例越高伤害越高（基准倍率 35%～80%）。',
      e: { hits: [{ k: 1 }], speed: { k: 0.35, bonus: 0.45 } },
    },
    pas: {
      n: '乘危', d: '目标生命低于 50% 时反击伤害 +35%；每次反击 30% 概率施加 1 层湮灭。',
      lowTargetThreshold: 0.5, lowTargetMul: 1.35, anniOnAtkChance: 0.30,
    },
  },
  {
    id: 'dongzhuo', name: '董卓', en: 'DONG ZHUO', kind: 'boss', tag: '暴虐·湮灭',
    bio: '东汉末年西凉军阀，废立皇帝、火烧洛阳，开启汉末群雄割据乱世。',
    ult: {
      n: '焚宫迁鼎·暴虐无道', l: '顺我者昌，逆我者亡。',
      d: '造成 1 段重击并施加 2 层湮灭（抬升 10% 斩杀线）。',
      e: { hits: [{ k: 0.62 }], anni: 2 },
    },
    pas: {
      n: '暴虐', d: '每次反击 40% 概率施加 1 层湮灭。',
      anniOnAtkChance: 0.40,
    },
  },
  {
    id: 'anlushan', name: '安禄山', en: 'AN LUSHAN', kind: 'boss', tag: '反噬·荆棘',
    bio: '唐代范阳节度使，发动“安史之乱”，使盛唐由盛转衰。',
    ult: {
      n: '范阳铁骑·甲刺反噬', l: '渔阳鼙鼓动地来。',
      d: '造成 1 段伤害并获得 2 层荆棘（受实际扣血时反弹伤害）。',
      e: { hits: [{ k: 0.45 }], thorns: 2 },
    },
    pas: {
      n: '甲刺', d: '受到玩家伤害时 25% 概率获得 1 层荆棘；自身荆棘反弹伤害 +50%。',
      thornsMul: 1.5, thornsOnHurtChance: 0.25,
    },
  },
  {
    id: 'chenshubao', name: '陈叔宝', en: 'CHEN SHUBAO', kind: 'boss', tag: '颓靡·虚弱',
    bio: '南朝陈最后一位皇帝陈后主，沉溺声色词赋，荒废政事致陈朝灭亡。',
    ult: {
      n: '玉树后庭·醉生梦死', l: '玉树流光照后庭，只管今朝。',
      d: '造成 1 段伤害并施加 2 层虚弱，自身回复 4% 最大生命。',
      e: { hits: [{ k: 0.45 }], weak: 2, selfHeal: 0.04 },
    },
    pas: {
      n: '醉生', d: '每次反击回复 3% 最大生命；目标处于虚弱状态时反击伤害 +20%。',
      weakBonusMul: 1.20, healOnAtkRate: 0.03,
    },
  },
  {
    id: 'moxi', name: '妺喜', en: 'MO XI', kind: 'boss', tag: '妖妃·剧毒',
    bio: '夏朝末代君主夏桀宠妃，相传喜听裂帛之声，与夏朝覆灭的传说相连。',
    ult: {
      n: '裂帛倾觞·鸩酒蚀骨', l: '裂帛一声，倾尽天下。',
      d: '造成 2 段伤害并施加 2 层剧毒。',
      e: { hits: [{ k: 0.20 }, { k: 0.20 }], poison: 2 },
    },
    pas: {
      n: '裂帛', d: '目标每有 2 层剧毒，自身反击伤害 +10%（最高 +40%）。',
      poisonPairStep: 0.10, poisonPairCap: 4,
    },
  },
];

export const FOE_MAP = Object.freeze(Object.fromEntries(FOES.map((f) => [f.id, f])));
export const MINIONS = Object.freeze(FOES.filter((f) => f.kind === 'minion'));
export const BOSSES = Object.freeze(FOES.filter((f) => f.kind === 'boss'));
