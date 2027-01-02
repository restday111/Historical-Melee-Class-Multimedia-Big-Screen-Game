/**
 * 华夏英杰角色定义（单一数据源）
 *
 * enabled 标记可出战角色，preview 标记仅供预览的角色。
 */

export const ALL_HEROES = [
  {
    id: 'libai', name: '李白', en: 'LI BAI', era: '盛唐 · 诗仙剑客', tag: '暴击·吸血',
    enabled: true, accent: '#3bb39b',
    art: { stageScale: 1.00, cardScale: 1.00, cardY: 0, porPos: '50% 42%' },
    bio: '唐代伟大浪漫主义诗人，号青莲居士，后世尊称“诗仙”。',
    ult: {
      n: '青莲剑歌', l: '十步杀一人，千里不留行！',
      d: '造成 4 段共 28 点伤害，每段附带 40% 暴击率。',
      e: { hits: [{ k: 0.25 }, { k: 0.25 }, { k: 0.25 }, { k: 0.25 }], crit: 0.40 },
    },
    pas: {
      n: '醉意', d: '造成伤害时回复 50% 生命。',
      drainRate: 0.50,
    },
  },
  {
    id: 'caocao', name: '曹操', en: 'CAO CAO', era: '汉末 · 魏武枭雄', tag: '湮灭·斩杀',
    enabled: true, accent: '#b87ce6',
    art: { stageScale: 1.00, cardScale: 1.00, cardY: 0, porPos: '50% 42%' },
    bio: '东汉末年杰出政治家、军事家、文学家，统一中国北方，奠定曹魏基业。',
    ult: {
      n: '挟令天下', l: '天下英雄，皆入吾彀中。',
      d: '造成 19 点伤害，吸血 20%，施加 4 层湮灭（每层 +5% 斩杀线）。',
      e: { hits: [{ k: 0.65 }], anni: 4, drain: 0.20 },
    },
    pas: {
      n: '奸雄', d: '普攻叠 1 层湮灭（目标无湮灭时改为 3 层）；对湮灭目标普攻伤害 +25%。',
      anniBonusMul: 1.25, anniOnAtk: 1, anniExtraIfNone: 2,
    },
  },
  {
    id: 'pingyang', name: '平阳昭公主', en: 'PRINCESS PINGYANG', era: '初唐 · 巾帼统帅', tag: '箭雨·超能',
    enabled: true, accent: '#e05368',
    art: { stageScale: 1.06, cardScale: 1.08, cardY: -4, porPos: '50% 42%' },
    bio: '唐高祖李渊之女，起兵组建“娘子军”助唐开国，以军礼下葬的传奇公主。',
    ult: {
      n: '万箭齐发', l: '轻骑逐鹿，军情如火，万箭破敌！',
      d: '造成 5 段共 35 点伤害并返还 1 点能量；每溢出 1 点能量追加 1 段 7 点伤害。',
      e: {
        hits: [{ k: 0.18 }, { k: 0.18 }, { k: 0.18 }, { k: 0.18 }, { k: 0.18 }],
        guaranteedCharge: 1,
        overchargeHit: { k: 0.18, maxExtra: 5 },
      },
    },
    pas: {
      n: '娘子军', d: '能量上限提升至 6 点；普攻与绝招每段 50% 概率获得 1 点能量。',
      chargeCap: { vs: 6, endless: 10 },
      chargeOnAtkChance: 0.50,
      chargeOnUltHitChance: 0.50,
    },
  },
  {
    id: 'hanxin', name: '韩信', en: 'HAN XIN', era: '西汉 · 国士兵仙', tag: '背水·兵势',
    enabled: true, accent: '#38bdf8',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 42%' },
    bio: '西汉开国功臣、汉初三杰之一，以明修栈道、背水一战等战例闻名于世。',
    ult: {
      n: '囊沙决水', l: '囊沙壅水，决堤破敌！',
      d: '造成 27 点伤害；自身生命低于 55% 时伤害 +25% 并回复 10% 生命。',
      e: { hits: [{ k: 0.85 }], lowBonus: { threshold: 0.55, dmgMul: 1.25, heal: 0.10 } },
    },
    pas: {
      n: '背水一战', d: '受到伤害 +15%；答对获得 1 层兵势（伤害 +20%，上限 4 层，答错 -2 层）。',
      takenDmgMul: 1.15, dmgStackStep: 0.20, dmgStackMax: 4, dmgStackOnFirst: true, dmgStackLoseOnMiss: 2,
    },
  },
  {
    id: 'weiqing', name: '卫青', en: 'WEI QING', era: '西汉 · 铁壁司马', tag: '铁壁·盾击',
    enabled: true, accent: '#60a5fa',
    art: { stageScale: 1.02, cardScale: 1.02, cardY: 0, porPos: '50% 42%' },
    bio: '西汉名将，七出漠北击破匈奴主力，官至大司马大将军，战功赫赫。',
    ult: {
      n: '铁壁车骑', l: '铁骑所至，胡马不敢南窥。',
      d: '获得 12 点护盾，随后造成 14 + 当前护盾值的伤害。',
      e: { hits: [{ k: 1 }], flat: 14, preShield: 12, addShieldDmg: true },
    },
    pas: {
      n: '武刚车阵', d: '普攻获得 7 点护盾。',
      shieldOnAtk: 7,
    },
  },
  {
    id: 'huoqubing', name: '霍去病', en: 'HUO QUBING', era: '西汉 · 冠军侯', tag: '突袭·残血',
    enabled: true, accent: '#e05a47',
    art: { stageScale: 1.04, cardScale: 1.06, cardY: -6, porPos: '50% 42%' },
    bio: '西汉少年名将，官至骠骑将军，率轻骑深入大漠，封狼居胥而还。',
    ult: {
      n: '封狼居胥', l: '匈奴未灭，何以家为！',
      d: '造成 2 段共 24 点伤害，自身每损失 1% 生命伤害 +1%。',
      e: { hits: [{ k: 0.30 }, { k: 0.35 }], lostHpRate: 0.01 },
    },
    pas: {
      n: '逐北', d: '对生命低于 50% 的目标伤害 +45%。',
      lowTargetThreshold: 0.5, lowTargetMul: 1.45, lowTargetAllDmg: true,
    },
  },
  {
    id: 'wuzetian', name: '武则天', en: 'WU ZETIAN', era: '武周 · 日月女帝', tag: '控制·夺势',
    enabled: true, accent: '#e6a23c',
    art: { stageScale: 1.00, cardScale: 1.00, cardY: 0, porPos: '50% 46%' },
    bio: '中国历史上唯一正统女皇帝，建立武周，在位期间推动科举与农桑发展。',
    ult: {
      n: '日月当空', l: '日月当空，四海臣服！',
      d: '造成 29 点伤害，施加 1 层麻痹（禁充能）并夺取 1 点能量。',
      e: { hits: [{ k: 0.68 }], para: 1, steal: 1 },
    },
    pas: {
      n: '天威', d: '攻击 35% 概率施加 1 层麻痹；对麻痹目标伤害 +50%。',
      paraBonusMul: 1.50, paraBonusAllDmg: true, paraOnAtkChance: 0.35, paraOnUltHit: true,
    },
  },
  {
    id: 'liuxiu', name: '刘秀', en: 'LIU XIU', era: '东汉 · 光武天命', tag: '天命·陨星',
    enabled: true, accent: '#d97742',
    art: { stageScale: 1.04, cardScale: 1.06, cardY: -6, porPos: '50% 48%' },
    bio: '东汉开国皇帝汉光武帝，昆阳之战以少胜多，终结乱世开创光武中兴。',
    ult: {
      n: '昆阳天陨', l: '天命所归，星陨昆阳！',
      d: '造成 51 点伤害，自身眩晕 1 回合。',
      e: { hits: [{ k: 1.18 }], selfStun: 1 },
    },
    pas: {
      n: '天命所归', d: '每局前 3 次答错或超时免疫反噬伤害。',
      firstMissGrace: 3,
    },
  },
  {
    id: 'guanyu', name: '关羽', en: 'GUAN YU', era: '蜀汉 · 千古武圣', tag: '爆发·气势',
    enabled: true, accent: '#36b37e',
    art: { stageScale: 1.02, cardScale: 1.04, cardY: 0, porPos: '50% 38%' },
    bio: '东汉末年蜀汉名将，忠义刚烈，威震华夏，后世尊为“武圣”。',
    ult: {
      n: '一刀断岳', l: '青龙所指，一刀断岳！',
      d: '造成 32 点伤害，获得 2 层气势（每层 +30% 暴击率，答错 -1 层）。',
      e: { hits: [{ k: 0.95 }], momentum: 2 },
    },
    pas: {
      n: '武圣', d: '暴击率 +45%（溢出转为暴击伤害）。',
      critBonus: 0.45,
    },
  },
  {
    id: 'qinliangyu', name: '秦良玉', en: 'QIN LIANGYU', era: '明末 · 白杆女将', tag: '速答·连刺',
    enabled: true, accent: '#e05368',
    art: { stageScale: 1.04, cardScale: 1.06, cardY: -4, porPos: '50% 42%' },
    bio: '明末著名女将，率白杆兵转战各地，是中国正史中唯一单独立传的女将军。',
    ult: {
      n: '穿云三连', l: '白杆疾枪，三刺破阵！',
      d: '造成 3 段共 36 点伤害，下 2 次普攻必定追击 2 次。',
      e: {
        hits: [{ k: 0.24 }, { k: 0.30 }, { k: 0.42 }],
        lance: 2,
      },
    },
    pas: {
      n: '疾枪连刺', d: '普攻追击 1 次（20% 伤害）；解冻后 2 秒内作答改为追击 2 次。',
      followHitRate: 0.20,
      baseFollowHits: 1,
      fastFollowHits: 2,
    },
  },
  {
    id: 'liqingzhao', name: '李清照', en: 'LI QINGZHAO', era: '两宋 · 婉约词宗', tag: '削弱·续航',
    enabled: true, accent: '#5eead4',
    art: { stageScale: 1.02, cardScale: 1.04, cardY: 0, porPos: '50% 42%' },
    bio: '宋代著名女词人，婉约词派代表，有“千古第一才女”之称。',
    ult: {
      n: '声声慢', l: '寻寻觅觅，怎一个愁字了得！',
      d: '造成 2 段共 25 点伤害，回复 10% 生命并施加 1 层虚弱（下次伤害减半）。',
      e: { hits: [{ k: 0.36 }, { k: 0.40 }], weak: 1, heal: 0.10 },
    },
    pas: {
      n: '词锋', d: '攻击 45% 概率施加 1 层虚弱；对虚弱目标伤害 +20%。',
      weakBonusMul: 1.20, weakBonusAllDmg: true, weakOnAtkChance: 0.45, weakOnUltHit: true,
    },
  },
  {
    id: 'lvzhi', name: '吕雉', en: 'LYU ZHI', era: '西汉 · 临朝太后', tag: '玄蛇·剧毒',
    enabled: true, accent: '#dc2626',
    art: { stageScale: 1.02, cardScale: 1.04, cardY: 0, porPos: '50% 42%' },
    bio: '汉高祖刘邦皇后，汉初临朝称制，推行黄老休养生息之策稳固汉室。',
    ult: {
      n: '椒房蛇影', l: '玄蛇盘殿，步步噬心！',
      d: '造成 3 段共 27 点伤害并施加 2 层剧毒；目标每层剧毒使本招伤害 +6%。',
      e: { hits: [{ k: 0.24 }, { k: 0.26 }, { k: 0.30 }], poison: 2, poisonBonusStep: 0.06 },
    },
    pas: {
      n: '玄蛇噬心', d: '普攻施加 1 层剧毒（行动扣 3% 生命）；每层剧毒使普攻伤害 +5%（上限 +25%）。',
      poisonAtkStep: 0.05, poisonAtkCap: 5, poisonOnAtkChance: 1.0,
    },
  },
  {
    id: 'dugujialuo', name: '独孤伽罗', en: 'EMPRESS DUGU', era: '大隋 · 文献皇后', tag: '蓄力·护盾',
    enabled: true, accent: '#c084fc',
    art: { stageScale: 1.02, cardScale: 1.04, cardY: 0, porPos: '50% 42%' },
    bio: '隋文帝杨坚文献皇后，深度参与朝政与“开皇之治”，与文帝并称“二圣”。',
    ult: {
      n: '二圣凤诏', l: '二圣同尊，蓄势待发，诏镇山河！',
      d: '造成 25 点伤害，消耗全部蓄力。',
      e: { hits: [{ k: 1.0 }], consumeFocus: true },
    },
    pas: {
      n: '文献蓄势', d: '普攻伤害 -40%；每次行动获得 1 层蓄力（每层绝招伤害 +50%）。',
      atkMul: 0.6, focusOnAction: 1,
    },
  },
  {
    id: 'zhugeliang', name: '诸葛亮', en: 'ZHUGE LIANG', era: '蜀汉 · 卧龙丞相', tag: '奇谋·反转',
    enabled: true, accent: '#38bdf8',
    art: { stageScale: 1.06, cardScale: 1.08, cardY: 0, porPos: '50% 42%' },
    bio: '三国时期蜀汉丞相，杰出政治家、军事家，辅佐刘备建立蜀汉并五次北伐。',
    ult: {
      n: '卧龙八阵', l: '风后八阵，攻守易位！',
      d: '造成 18 点伤害，获得 8 点护盾，施加 1 层阴阳反转（敌下次攻击转为治疗我方且禁绝招）。',
      e: { hits: [{ k: 0.62 }], yinyang: 1, shield: 8 },
    },
    pas: {
      n: '卧龙神算', d: '普攻 30% 概率夺取 1 点能量，成功时追加 7 点伤害。',
      stealOnAtkChance: 0.30, stealBonusDmg: 7,
    },
  },
  {
    id: 'zhouyu', name: '周瑜', en: 'ZHOU YU', era: '东吴 · 江东都督', tag: '烈焰·引爆',
    enabled: true, accent: '#f97316',
    art: { stageScale: 1.04, cardScale: 1.06, cardY: 0, porPos: '50% 42%' },
    bio: '东汉末年东吴名将，少时精研音律兵法，于赤壁之战大破曹军。',
    ult: {
      n: '赤壁焚江', l: '东风已至，烈焰焚江！',
      d: '造成 2 段共 24 点伤害，施加 2 层灼烧并立即引爆，随后清除全部灼烧。',
      e: { hits: [{ k: 0.34 }, { k: 0.36 }], burn: 2, detonateBurn: true },
    },
    pas: {
      n: '借东风', d: '普攻叠 1 层灼烧（目标无灼烧时改为 2 层）。',
      burnOnAtk: 1, burnExtraIfNone: 1,
    },
  },
  {
    id: 'zhangsun', name: '长孙皇后', en: 'EMPRESS ZHANGSUN', era: '初唐 · 贞观贤后', tag: '暖灯·赐福',
    enabled: true, accent: '#fbbf24',
    art: { stageScale: 1.02, cardScale: 1.04, cardY: 0, porPos: '50% 42%' },
    bio: '唐太宗李世民皇后，贤明仁厚、善谏劝勉，与唐太宗共创“贞观之治”，史称一代贤后。',
    ult: {
      n: '贞观暖灯', l: '暖灯照夜，国泰民安。',
      d: '造成 29 点伤害，净化全部负面并回复 16% 生命，随机获得 2 项增益（蓄力/25%攻强/气势/2点能量）。',
      e: { hits: [{ k: 0.75 }], heal: 0.16, cleanseAll: true, randBless: 2 },
    },
    pas: {
      n: '母仪天下', d: '每次行动移除自身 1 层随机减益；若无减益，回复 4% 最大生命。',
      cleanseOnAction: 1, healIfNoDebuffRate: 0.04,
    },
  },
  {
    id: 'jifa', name: '姬发', en: 'JI FA', era: '西周 · 开国武王', tag: '战车·不屈',
    enabled: true, accent: '#f59e0b',
    art: { stageScale: 1.04, cardScale: 1.06, cardY: 0, porPos: '50% 42%' },
    bio: '周朝开国君主周武王，率诸侯联军于牧野伐商灭纣，建立西周王朝。',
    ult: {
      n: '牧野鹰扬', l: '吊民伐罪，战车冲阵，天命维新！',
      d: '造成 3 段共 28 点伤害。',
      e: { hits: [{ k: 0.30 }, { k: 0.34 }, { k: 0.42 }] },
    },
    pas: {
      n: '天命维新', d: '首次受致命伤保留 1 点生命，本回合免疫伤害并永久伤害 +40%。',
      firstFatalHold: true, fatalAtkBonus: 0.40,
    },
  },
  {
    id: 'xiedaoyun', name: '谢道韫', en: 'XIE DAOYUN', era: '东晋 · 咏絮才女', tag: '瞬影·冰封',
    enabled: true, accent: '#67e8f9',
    art: { stageScale: 1.04, cardScale: 1.06, cardY: 0, porPos: '50% 42%' },
    bio: '东晋才女，以“未若柳絮因风起”名垂青史，孙恩之乱中执剑御敌显凛然风骨。',
    ult: {
      n: '飞絮四影斩', l: '未若柳絮因风起，四影寒刃封江雪！',
      d: '造成 4 段共 24 点伤害，每段 27% 概率施加冻结（无法行动）。',
      e: { hits: [{ k: 0.22 }, { k: 0.22 }, { k: 0.22 }, { k: 0.22 }], hitBuff: { kind: 'freeze', chance: 0.27, n: 1 } },
    },
    pas: {
      n: '咏絮寒刃', d: '敌方每持有 1 点能量，自身伤害 +20%。',
      enemyEnergyStep: 0.20,
    },
  },
  {
    id: 'banzhao', name: '班昭', en: 'BAN ZHAO', era: '东汉 · 汉书女史', tag: '史笔·静默',
    enabled: true, accent: '#f59e0b',
    art: { stageScale: 1.02, cardScale: 1.04, cardY: 0, porPos: '50% 42%' },
    bio: '东汉著名女史学家、文学家，续成中国第一部纪传体断代史《汉书》。',
    ult: {
      n: '汉书浑天', l: '续史定是非，浑天观星象！',
      d: '造成 2 段共 33 点伤害，施加 2 层静默（封禁被动）并回复 10% 生命。',
      e: { hits: [{ k: 0.40 }, { k: 0.44 }], silence: 2, heal: 0.10 },
    },
    pas: {
      n: '续史明鉴', d: '每累计答对 2 题施加 2 层静默；对静默目标伤害 +30%。',
      silenceEveryRight: 2, silenceAmount: 2, silenceBonusMul: 1.30, silenceBonusAllDmg: true,
    },
  },
  {
    id: 'mozi', name: '墨子', en: 'MO ZI', era: '战国 · 墨家宗师', tag: '护盾·反击',
    enabled: true, accent: '#34d399',
    art: { stageScale: 1.02, cardScale: 1.04, cardY: 0, porPos: '50% 42%' },
    bio: '战国时期墨家学派创始人，主张兼爱非攻，精研机械守城之道。',
    ult: {
      n: '墨守玄盾', l: '兼爱非攻，九设九距，坚不可摧！',
      d: '获得 30 点护盾，3 回合内反击概率提升至 100% 且伤害 +150%。',
      e: { hits: [], shield: 30, counterStance: 3 },
    },
    pas: {
      n: '非攻反制', d: '受击时 50% 概率反击 9 点伤害（计为 1 次行动，不获能量）。',
      counterChance: 0.50, counterDmg: 9,
    },
  },
  {
    id: 'modu', name: '冒顿单于', en: 'MODU CHANYU', era: '秦汉 · 匈奴雄主', tag: '鸣镝·易伤',
    enabled: true, accent: '#dc2626',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 38%' },
    bio: '匈奴帝国奠基者，以鸣镝练兵统一草原，建立首个横跨漠北的游牧汗国。',
    ult: {
      n: '鸣镝破阵', l: '鸣镝所指，万骑齐发！',
      d: '先施加 2 层易伤，再造成 2 段共 24 点基础伤害。',
      e: { hits: [{ k: 0.36 }, { k: 0.42 }], preVuln: 2 },
    },
    pas: {
      n: '鸣镝猎杀', d: '普攻 40% 概率施加 1 层易伤（受击 +50%）；普攻易伤目标吸血 25%。',
      vulnOnAtkChance: 0.40, vulnDrainRate: 0.25,
    },
  },
  {
    id: 'mengtian', name: '蒙恬', en: 'MENG TIAN', era: '大秦 · 镇边名将', tag: '长城·坚韧',
    enabled: true, accent: '#d97706',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 38%' },
    bio: '秦朝著名将领，率三十万大军北击匈奴、收复河套并主持修筑万里长城，威震匈奴。',
    ult: {
      n: '筑城御胡', l: '大秦铁骑在此，万里长城不倒！',
      d: '造成 25 点伤害，获得 2 层坚韧（下次受击减半）并回复 8% 生命。',
      e: { hits: [{ k: 0.76 }], tough: 2, heal: 0.08 },
    },
    pas: {
      n: '万里长城', d: '每累计答对 2 题获得 1 层坚韧；坚韧被移除后，永久获得 20% 攻击力。',
      toughEveryRight: 2, toughAmount: 1, toughLostAtkStep: 0.20,
    },
  },
  {
    id: 'goujian', name: '勾践', en: 'GOU JIAN', era: '春秋 · 卧薪越王', tag: '隐忍·觉醒',
    enabled: true, accent: '#f59e0b',
    art: { stageScale: 1.04, cardScale: 1.06, cardY: 0, porPos: '50% 38%' },
    bio: '春秋时期越国君主，兵败会稽后卧薪尝胆、十年生聚，最终反败为胜吞并吴国。',
    ult: {
      n: '剑吞三吴', l: '三千越甲，可吞吴！',
      d: '造成 41 点伤害。',
      e: { hits: [{ k: 1.0 }] },
    },
    pas: {
      n: '卧薪尝胆', d: '俘虏态无法攻击且受伤 -30%，答对/开大/答错获 2/3/1 层隐忍（每层伤害 +10%）；生命低于 50% 觉醒并获 35 护盾。',
      captiveStart: true, captiveDmgTakenMul: 0.70, endureOnRight: 2, captiveUltEndure: 3, endureOnWrong: 1, captiveBreakHp: 0.5, captiveBreakShield: 35,
    },
  },
  {
    id: 'dengsui', name: '邓绥', en: 'DENG SUI', era: '东汉 · 和熹太后', tag: '临朝·夺势',
    enabled: true, accent: '#34d399',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 38%' },
    bio: '东汉和熹皇后，临朝称制十六年，赈灾安民、兴办儒学、力挽东汉危局，史称“政非一己，克己奉公”。',
    ult: {
      n: '玉璧临朝', l: '临朝称制，权衡天下！',
      d: '造成 3 段共 23 点伤害，复制敌方 1 层随机增益。',
      e: { hits: [{ k: 0.24 }, { k: 0.25 }, { k: 0.25 }], copyBuff: 1 },
    },
    pas: {
      n: '和熹明察', d: '每段伤害随机施加 1 层减益，30% 概率额外施加 1 层。',
      randomDebuffOnHit: ['poison', 'burn', 'vuln', 'para', 'silence', 'anni', 'weak'],
      extraDebuffChance: 0.30,
    },
  },
  {
    id: 'tuobahong', name: '元宏', en: 'YUAN HONG', era: '北魏 · 孝文帝', tag: '变法·进阶',
    enabled: true, accent: '#f59e0b',
    art: { stageScale: 0.96, cardScale: 0.96, cardY: 0, porPos: '50% 34%' },
    bio: '北魏第七位皇帝（原姓拓跋，汉化改姓元），推行均田制、迁都洛阳、易服汉化，奠定民族交融大势。',
    ult: {
      n: '革故鼎新', l: '易服改制，天下一统！',
      d: '造成 40 点伤害。',
      e: { hits: [{ k: 1.0 }], advanceReform: 1 },
    },
    pas: {
      n: '汉化新政', d: '每次开大永久进阶（上限 3 阶）：① 能耗 -1、受伤 -35%；② 伤害与暴击 +25%；③ 二阶翻倍并获 25% 吸血。',
      reformPassive: true,
    },
  },
  {
    id: 'guojia', name: '郭嘉', en: 'GUO JIA', era: '三国 · 鬼才军师', tag: '燃命·遗计',
    enabled: true, accent: '#2dd4bf',
    art: { stageScale: 0.92, cardScale: 0.92, cardY: 0, porPos: '50% 30%' },
    bio: '曹操麾下顶级谋士，料事如神、提出十胜十败论，临终遗计平定辽东，世称“鬼才”。',
    ult: {
      n: '遗计', l: '十胜已定，遗计在此。',
      d: '造成 24 点伤害，2 回合后引爆 30 点无视护盾伤害（期间敌答错立刻双倍引爆）。',
      e: { hits: [{ k: 1.0 }], yiji: { turns: 2, dmg: 30 } },
    },
    pas: {
      n: '天妒', d: '每次攻击前自损 6% 当前生命（不致死），本次伤害 +50%。',
      selfHpCostRate: 0.06, selfHpCostDmgMul: 1.50,
    },
  },
  {
    id: 'dayu', name: '大禹', en: 'DA YU', era: '上古 · 治水圣王', tag: '蓄洪·疏导',
    enabled: true, accent: '#38bdf8',
    art: { stageScale: 1.38, cardScale: 1.32, cardY: 4, porPos: '56% 42%' },
    bio: '夏朝开国君主，改堵为疏治理洪水十三年、三过家门而不入，划定九州铸造九鼎。',
    ult: {
      n: '九州定鼎', l: '疏川导滞，九州永固！',
      d: '造成 24 点伤害，清空洪势并追加等额伤害。',
      e: { hits: [{ k: 1.0 }], floodMul: 1.0 },
    },
    pas: {
      n: '以疏代堵', d: '受击 25% 伤害存为洪势；普攻清空并追加 75% 洪势伤害，答错则反噬自身。',
      floodStoreRate: 0.25, floodAtkReleaseRate: 0.75,
    },
  },
  {
    id: 'mifei', name: '宓妃', en: 'MI FEI', era: '上古 · 洛水之神', tag: '水月·镜像',
    enabled: true, accent: '#67e8f9',
    art: { stageScale: 0.84, cardScale: 0.85, cardY: 4, porPos: '50% 30%' },
    bio: '华夏神话中的洛水女神，曹植《洛神赋》赞其“翩若惊鸿，婉若游龙”。',
    ult: {
      n: '洛神赋', l: '翩若惊鸿，婉若游龙。',
      d: '造成 2 段共 20 点伤害，本次镜像重演伤害提升至 100%。',
      e: { hits: [{ k: 0.50 }, { k: 0.50 }], echoMul: 1.0 },
    },
    pas: {
      n: '水月镜像', d: '每次攻击会在下回合初重演 1 次（25% 伤害，不触发暴击与异常）。',
      echoRate: 0.25,
    },
  },
  {
    id: 'shangguan', name: '上官婉儿', en: 'SHANGGUAN WANER', era: '盛唐 · 巾帼宰相', tag: '朱批·清算',
    enabled: true, accent: '#f43f5e',
    art: { stageScale: 0.92, cardScale: 0.92, cardY: 0, porPos: '50% 34%' },
    bio: '唐代才女与政治家，掌管宫廷诏命、朱笔批红、称量天下诗文，有“巾帼宰相”之誉。',
    ult: {
      n: '诏书宣判', l: '朱笔落纸，称量天下！',
      d: '造成 22 点伤害，追加已记录伤害 50% 的无视护盾伤害并清零。',
      e: { hits: [{ k: 1.0 }], ledgerRate: 0.50 },
    },
    pas: {
      n: '朱笔录卷', d: '持续记录敌方受到的全部伤害（含答错扣血）。',
      recordEnemyDmg: true,
    },
  },
  {
    id: 'wangzhaojun', name: '王昭君', en: 'WANG ZHAOJUN', era: '西汉 · 出塞明妃', tag: '雁羽·狂奏',
    enabled: true, accent: '#fb7185',
    art: { stageScale: 0.91, cardScale: 0.91, cardY: 0, porPos: '50% 32%' },
    bio: '西汉时期和亲匈奴的传奇女性，一曲琵琶出塞换得边疆数十载和平，名列四大美人。',
    ult: {
      n: '昭君出塞', l: '一曲出塞，雁影惊弦！',
      d: '造成 26 点伤害并进入狂奏；若已在狂奏中，改为齐射 4 雁（每雁 7 伤）。',
      e: { hits: [{ k: 1.0 }], gooseUlt: { frenzyTurns: 2, bonusVolleyHits: 4, volleyDmg: 7 } },
    },
    pas: {
      n: '落雁猎音', d: '双方每次攻击获 1 雁羽，满 4 进入 2 次狂奏：普攻追加 3 雁（每雁 7 伤）。',
      gooseHunter: { max: 4, frenzyTurns: 2, volleyHits: 3, volleyDmg: 7 },
    },
  },
  {
    id: 'huamulan', name: '花木兰', en: 'HUA MULAN', era: '北朝 · 巾帼传奇', tag: '双兔·协战',
    enabled: true, accent: '#93c5fd',
    art: { stageScale: 1.02, cardScale: 1.02, cardY: 0, porPos: '50% 32%' },
    bio: '北朝巾帼英雄，代父从军十二载，万里赴戎机、策勋十二转，归乡仍不改飒爽本色。',
    ult: {
      n: '策勋十二转', l: '万里赴戎机，关山度若飞！',
      d: '召满 2 只灵兔，造成 20 点伤害，每只灵兔追加 7 点伤害。',
      e: { hits: [{ k: 1.0 }], hareUlt: { fillTo: 2, chargeDmg: 7 } },
    },
    pas: {
      n: '双兔傍地', d: '普攻召 1 只灵兔（上限 2 只）；每只普攻追击 4 点伤害，受击消耗 1 只挡 5 伤。',
      hareSummon: { max: 2, atkDmg: 4, blockDmg: 5 },
    },
  },
  {
    id: 'wangxizhi', name: '王羲之', en: 'WANG XIZHI', era: '东晋 · 兰亭书圣', tag: '连笔·墨龙',
    enabled: true, accent: '#2dd4bf',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 36%' },
    bio: '东晋著名书法家，有“书圣”之称，代表作《兰亭集序》被誉为“天下第一行书”。',
    ult: {
      n: '兰亭墨龙', l: '群贤毕至，笔走龙蛇！',
      d: '造成 24 点伤害，70% 概率连笔追击（每笔衰减 40%，上限 8 笔）。',
      e: { hits: [{ k: 1 }], inkUlt: { firstDmg: 24, chainChance: 0.70, decay: 0.40, maxHits: 8 } },
    },
    pas: {
      n: '行云流水', d: '普攻首笔 15 点伤害，70% 概率连笔（每笔衰减 40%，上限 7 笔）。',
      inkChain: { firstDmg: 15, chainChance: 0.70, decay: 0.40, maxHits: 7 },
    },
  },
  {
    id: 'wangmang', name: '王莽', en: 'WANG MANG', era: '新朝 · 篡汉新帝', tag: '篡位·偷大',
    enabled: true, villain: true, accent: '#eab308',
    art: { stageScale: 1.02, cardScale: 1.02, cardY: 0, porPos: '50% 32%' },
    bio: '新朝开国皇帝，托古改制推行王田与币制改革，以充满超前构想的政令与篡汉争议闻名史册。',
    ult: {
      n: '篡位称帝', l: '天命易主，尔之绝技，归吾所用！',
      d: '复制施放敌方绝招（115% 威力；内战改为造成 34 点伤害）。',
      e: { hits: [{ k: 1.0 }], stealUlt: { mul: 1.15, fallbackDmg: 34 } },
    },
    pas: {
      n: '假托天命', d: '每次行动（含答错）永久窃取敌方 3% 攻击力（上限 8 层）。',
      usurpOnAction: { max: 8 },
    },
  },
  {
    id: 'moxi', name: '妺喜', en: 'MO XI', era: '夏朝 · 裂帛妖妃', tag: '红蓝·裂帛',
    enabled: true, villain: true, accent: '#f43f5e',
    art: { stageScale: 1.06, cardScale: 1.04, cardY: 0, porPos: '50% 34%' },
    bio: '夏末传奇女子，相传喜听裂帛之声，红蓝双帛流转间惑乱敌势、颠覆旧邦。',
    ult: {
      n: '倾城裂帛', l: '锦帛既裂，红蓝易色！',
      d: '造成 32 点伤害并切换红蓝态：红切蓝叠 3 层裂帛，蓝切红引爆裂帛（每层 10 伤）。',
      e: { hits: [{ k: 1.0 }], moxiDualUlt: { base: 32, redAddSilk: 3, blueDetonatePerSilk: 10 } },
    },
    pas: {
      n: '红蓝双帛', d: '红态普攻伤害 +40% 并叠 1 层裂帛；蓝态普攻每层裂帛追加 7 伤并回 6 血。',
      moxiDual: { redAtkMul: 1.40, blueSilkDmg: 7, blueSilkHeal: 6 },
    },
  },
  {
    id: 'sushi', name: '苏轼', en: 'SU SHI', era: '北宋 · 东坡居士', tag: '身轻·闪避',
    enabled: true, accent: '#34d399',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 34%' },
    bio: '北宋大文豪，号东坡居士，诗词书画皆臻化境，一生豁达豪放，吟啸徐行任平生。',
    ult: {
      n: '定风波', l: '竹杖芒鞋轻胜马，谁怕？一蓑烟雨任平生！',
      d: '造成 22 点伤害并获 2 层身轻；若已有身轻，改为消耗 1 层打 35 点伤害。',
      e: { hits: [{ k: 1.0 }], sushiUlt: { base: 22, boosted: 35, dodgeGain: 2 } },
    },
    pas: {
      n: '一蓑烟雨', d: '开局及每受击 2 次获 1 层身轻（上限 2 层），可闪避敌方普攻。',
      rainDodge: { start: 1, everyHits: 2, riposteDmg: 0 },
    },
  },
  {
    id: 'xishi', name: '西施', en: 'XI SHI', era: '春秋 · 浣纱沉鱼', tag: '场地·沉溺',
    enabled: true, accent: '#a5b4fc',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 32%' },
    bio: '春秋越国浣纱女，位列中国古代四大美人之首，沉鱼之姿隐于烟波，润物无声而倾吴邦。',
    ult: {
      n: '沉鱼落渊', l: '烟波浣纱，沉鱼落渊。',
      d: '造成 20 点伤害，接下来 3 次浣纱渊施加的沉溺层数 ×3。',
      e: { hits: [{ k: 1.0 }], xishiFieldUlt: { surgeTurns: 3, surgeMul: 3 } },
    },
    pas: {
      n: '浣纱渊', d: '开局展开浣纱渊：双方每次行动使敌叠 1 层沉溺并失等额生命（敌开大时清除）。',
      xishiField: { baseStack: 1, dmgPerStack: 1 },
    },
  },
  {
    id: 'wanhu', name: '万户', en: 'WAN HU', era: '明代 · 飞天星灵', tag: '蓄箭·星陨',
    enabled: true, accent: '#60a5fa',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 30%' },
    bio: '明代传说中世界航天先驱，缚四十七支火箭执双风筝冲霄逐星，化为群星永耀苍穹。',
    ult: {
      n: '万户飞天', l: '四十七箭破长空，群星皆为吾归处！',
      d: '造成 22 + 全部蓄能伤害。',
      e: { hits: [{ k: 1.0 }], wanhuUlt: { base: 22, stolenFallback: 38 } },
    },
    pas: {
      n: '四十七箭', d: '不普攻，答对蓄能 +22、获 10 盾；答错损失一半蓄能。',
      rocketLaunch: { chargeGain: 22, launchShield: 10 },
    },
  },
  {
    id: 'huatuo', name: '华佗', en: 'HUA TUO', era: '东汉 · 青囊神医', tag: '领域·疫爆',
    enabled: true, accent: '#34d399',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 30%' },
    bio: '东汉末年神医，创麻沸散、编五禽戏，行针济世，亦通百草毒理与疫瘴之道。',
    ult: {
      n: '青囊散疫', l: '百草成瘴，五禽催疫，病入膏肓！',
      d: '不造成直接伤害，立即施加 5 层疫毒。',
      e: { hits: [], huatuoUlt: { addPlague: 5, detonateDmg: 18 } },
    },
    pas: {
      n: '青囊瘴', d: '开局展开青囊瘴：敌方每次行动后叠 1 层疫毒，满 3 层引爆造成 18 点伤害；受治疗清除疫毒，每层使回复 -35%。',
      huatuoField: { addOnEnemyAction: 1, threshold: 3, detonateDmg: 18, healReducePerStack: 0.35 },
    },
  },
  {
    id: 'diaochan', name: '貂蝉', en: 'DIAO CHAN', era: '东汉 · 闭月舞姬', tag: '离间·反噬',
    enabled: true, accent: '#f472b6',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 30%' },
    bio: '中国古代四大美人之一，闭月之姿轻舞连环计，令强敌猜忌反目、自相倾轧。',
    ult: {
      n: '闭月莲华', l: '连环既成，轻舞一笑，自相残害！',
      d: '造成 3 段共 24 点伤害并叠 2 层离间；若敌已有离间，额外自伤 14 点。',
      e: { hits: [{ k: 0.30 }, { k: 0.33 }, { k: 0.37 }], diaochanUlt: { addCharm: 2, selfStrikeDmg: 14 } },
    },
    pas: {
      n: '连环计', d: '普攻叠 1 层离间（上限 3 层）；敌攻击时每层反噬 20% 伤害，攻击后 -1 层。',
      charmReflect: { max: 3, ratePerStack: 0.20 },
    },
  },
  {
    id: 'yangyuhuan', name: '杨玉环', en: 'YANG YUHUAN', era: '盛唐 · 霓裳贵妃', tag: '红尘·霓裳',
    enabled: true, accent: '#fb923c',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 30%' },
    bio: '中国古代四大美人之一，善音律、工《霓裳羽衣舞》，一骑红尘芳华映盛唐。',
    ult: {
      n: '霓裳羽衣', l: '云想衣裳花想容，一曲霓裳动长安！',
      d: '造成 2 段共 28 点伤害并获 1 枚鲜荔；若已满 3 枚，改为消耗 1 枚回 16% 血且伤害 +40%。',
      e: { hits: [{ k: 0.46 }, { k: 0.54 }], yangUlt: { fullBonusMul: 1.40, fullHealRate: 0.16 } },
    },
    pas: {
      n: '一骑红尘', d: '双方每行动 2 次获 1 枚鲜荔（上限 3 枚），每枚伤害 +12%。',
      lycheeCourier: { everyActions: 2, max: 3, dmgPer: 0.12, defPer: 0 },
    },
  },
  {
    id: 'zhaoyun', name: '赵云', en: 'ZHAO YUN', era: '蜀汉 · 常山虎将', tag: '连击·击飞',
    enabled: true, accent: '#7dd3fc',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 34%' },
    bio: '三国蜀汉名将，字子龙，长坂坡单骑救主、七进七出，一身是胆，世称常山赵子龙。',
    ult: {
      n: '七探盘蛇', l: '常山赵子龙在此，七进七出！',
      d: '造成 7 段共 28 点伤害并使目标坠落，每层击飞额外造成 10 点真实伤害。',
      e: {
        hits: [{ k: 0.14 }, { k: 0.14 }, { k: 0.14 }, { k: 0.14 }, { k: 0.14 }, { k: 0.15 }, { k: 0.15 }],
        zhaoyunUlt: { hits: 7, perHit: 4, fallDmgPerStack: 10 },
      },
    },
    pas: {
      n: '龙胆', d: '普攻 3 段共 18 点伤害；每次攻击 20% 概率叠 1 层击飞（上限 5 层）。',
      zhaoyun: { atkHits: 3, atkPerHit: 6, airChance: 0.20, airCap: 5, fallDmgPerStack: 10 },
    },
  },
  {
    id: 'liubei', name: '刘备', en: 'LIU BEI', era: '蜀汉 · 仁德先主', tag: '双剑·印记',
    enabled: true, accent: '#2dd4bf',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 34%' },
    bio: '蜀汉开国皇帝，字玄德，桃园结义、三顾茅庐，以仁义立身、执雌雄双股剑开创季汉基业。',
    ult: {
      n: '仁义无双', l: '以仁为本，以义立身，双剑合璧！',
      d: '造成 4 段共 20 点伤害，印记增伤翻倍并同步叠印，随后清除全部印记。',
      e: {
        hits: [{ k: 0.25 }, { k: 0.25 }, { k: 0.25 }, { k: 0.25 }],
        liubeiUlt: { hits: 4, perHit: 5, markBonus: 0.30, ultMarkMul: 2.0, markCap: 5 },
      },
    },
    pas: {
      n: '雌雄双股', d: '普攻 2 段共 16 点伤害，随机以仁/义剑叠 1 层印记（各上限 5）；击中相反印记时每层伤害 +30%。',
      liubei: { atkHits: 2, atkPerHit: 8, markBonus: 0.30, markCap: 5 },
    },
  },
  {
    id: 'sunquan', name: '孙权', en: 'SUN QUAN', era: '东吴 · 碧眼紫髯', tag: '锐气·重盾',
    enabled: true, accent: '#a855f7',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 4, porPos: '50% 32%' },
    bio: '东吴开国皇帝，字仲谋，年少承父兄基业、赤壁联刘破曹，坐断东南称雄江表。',
    ult: {
      n: '坐断东南', l: '年少万兜鍪，坐断东南战未休！',
      d: '获得 30 点护盾并重置少年锐气。',
      e: { hits: [], shield: 30, sunquanReset: true },
    },
    pas: {
      n: '少年锐气', d: '入场攻击 +120%，每次行动（含答错）衰减 60%，最低 -90%。',
      sunquan: { startBonus: 120, step: 60, minBonus: -90 },
    },
  },
  {
    id: 'yinlihua', name: '阴丽华', en: 'YIN LIHUA', era: '东汉 · 光烈皇后', tag: '幽蝶·射线',
    enabled: true, accent: '#a78bfa',
    art: { stageScale: 1.04, cardScale: 1.04, cardY: 0, porPos: '50% 32%' },
    bio: '东汉光武帝刘秀皇后，恭谨仁厚、雅性宽仁，辅佐光武中兴，谥号光烈皇后。',
    ult: {
      n: '蝶影齐鸣', l: '幽蝶翩跹，千光齐聚，破影成虹！',
      d: '召唤 3 只幽蝶。',
      e: { hits: [], yinlihuaUlt: { add: 3, dmgPerButterfly: 6 } },
    },
    pas: {
      n: '幽蝶引光', d: '开局自动召唤 1 只幽蝶；不普攻，答对改为召唤 1 只幽蝶（上限 4 只）；每次触及上限或敌方答错时，所有幽蝶齐射光束（每只 6 伤）。',
      yinlihua: { cap: 4, dmgPerButterfly: 6, startCount: 1 },
    },
  },
  {
    id: 'songyingxing', name: '宋应星', en: 'SONG YINGXING', era: '明代 · 天工巨匠', tag: '木傀·暴走',
    enabled: true, accent: '#f59e0b',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: '50% 30%' },
    bio: '明末科学家、思想家，著有《天工开物》，总结农工百艺，格物致知、巧夺天工。',
    ult: {
      n: '巧夺天工', l: '百工机巧，过载奔雷，开物成务！',
      d: '天工木傀暴走冲锋，造成 2 段共 58 点伤害后散架。',
      e: {
        hits: [{ k: 0.40 }, { k: 0.60 }],
        songyingxingUlt: { base: 58 },
      },
    },
    pas: {
      n: '天工开物', d: '入场召唤 48 血天工木傀，替本体承受全部伤害；本体行动（含答错）后木傀攻击敌人（10 伤）。不普攻，改为修复木傀 20 血（散架后可重修）；木傀散架时本体受 3 倍伤害。',
      songyingxing: { maxHp: 48, atkDmg: 10, repairHp: 20, brokenDmgMul: 3, attackOnRebuild: true },
    },
  },
  {
    id: 'yuefei', name: '岳飞', en: 'YUE FEI', era: '南宋 · 精忠武穆', tag: '撼山·鹏举',
    enabled: true, accent: '#ef4444',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: '50% 28%' },
    bio: '南宋抗金名将、民族英雄，字鹏举，率岳家军北伐中原，“撼山易，撼岳家军难”，一曲《满江红》传唱千古。',
    ult: {
      n: '满江红', l: '怒发冲冠，壮怀激烈，直捣黄龙！',
      d: '沥泉枪与金翅大鹏造成 2 段共 26 点伤害；若生命低于对手，追加大鹏天降造成 14 点伤害并回 8 血。',
      e: {
        hits: [{ k: 0.46 }, { k: 0.54 }],
        yuefeiUlt: { base: 26, underdogDmg: 14, underdogHeal: 8 },
      },
    },
    pas: {
      n: '撼山难', d: '单次受到的外来伤害超过 20 的部分减免 75%；每次受到敌方攻击叠 1 层怒发（上限 4 层），下一次普攻或绝招消耗全部怒发，每层伤害 +15%。',
      yuefei: { dmgCap: 20, excessReduce: 0.75, nufaCap: 4, nufaStep: 0.15 },
    },
  },
  {
    id: 'shexiang', name: '奢香夫人', en: 'LADY SHEXIANG', era: '明初 · 彝族英杰', tag: '灵蛊·噬生',
    enabled: true, accent: '#ea580c',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: 'center 42%' },
    bio: '明初水西土司奢香夫人，开九驿、通西南、兴文教、护统一，被誉为巾帼奇才。',
    ult: {
      n: '引蛊归巢', l: '灵蛊归巢，火把照驿，生息相通！',
      d: '召回灵蛊，造成等同于当前成长值的伤害并回复等量生命，随后重置成长值重新寄生。',
      e: {
        hits: [{ k: 1.0 }],
        shexiangUlt: { stolenFallback: 24 },
      },
    },
    pas: {
      n: '九驿灵蛊', d: '入场在敌身种下 1 只灵蛊（初始成长 14）；敌方每次掉血时，灵蛊额外吸食 5 点生命并使成长 +6（上限 56）。',
      shexiang: { startGrowth: 14, drainDmg: 5, growStep: 6, maxGrowth: 56 },
    },
  },
  {
    id: 'xiaochuo', name: '萧绰', en: 'XIAO CHUO', era: '大辽 · 承天太后', tag: '海东青·猎杀',
    enabled: true, accent: '#e11d48',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: 'center 46%' },
    bio: '辽朝承天太后萧燕燕，摄政二十七载，亲征澶渊、整饬军政，开创大辽中兴盛世。',
    ult: {
      n: '御驾亲征', l: '承天御驾，海东青落，霜鞭裂阵！',
      d: '长鞭与海东青造成 2 段共 30 点伤害，并消耗全部猎物，每层额外俯冲造成 7 点伤害。',
      e: {
        hits: [{ k: 0.46 }, { k: 0.54 }],
        xiaochuoUlt: { base: 30, diveDmg: 7 },
      },
    },
    pas: {
      n: '海东青', d: '敌方答错或解冻后超过 6 秒才答对时，海东青俯冲造成 5 点伤害并叠 1 层猎物（上限 3 层，每层使萧绰对其伤害 +12%）。',
      xiaochuo: { slowSec: 6, peckDmg: 5, preyCap: 3, preyStep: 0.12 },
    },
  },

  /* ==================== 暂藏角色（保留完整数据，随时可置 enabled: true 开放） ==================== */
  {
    id: 'zhuangzi', name: '庄子', en: 'ZHUANG ZI', era: '战国 · 逍遥道家', tag: '幻术·易伤',
    enabled: false, accent: '#a78bfa',
    bio: '战国时期宋国人，道家学派代表人物，著有《庄子》，主张齐物逍遥。',
    ult: {
      n: '齐物蝶梦·四重幻影', l: '不知周之梦为胡蝶与，胡蝶之梦为周与？',
      d: '造成 4 段伤害，每段 55% 概率施加 1 层易伤（每层受击伤害 +50%，上限 2 层）。',
      e: { hits: [{ k: 0.20 }, { k: 0.20 }, { k: 0.20 }, { k: 0.20 }], hitBuff: { kind: 'vuln', chance: 0.55, n: 1 } },
    },
    pas: {
      n: '蝶梦', d: '普攻 35% 概率施加 1 层易伤；绝招每段命中易伤目标时回复 2% 最大生命。',
      vulnOnAtkChance: 0.35, ultHitVulnHealRate: 0.02,
    },
  },
  {
    id: 'dongzhongshu', name: '董仲舒', en: 'DONG ZHONGSHU', era: '西汉 · 醇儒大宗', tag: '儒道·控守',
    enabled: false, accent: '#eab308',
    bio: '西汉著名儒家学者、思想家，提出“天人感应”与“罢黜百家，尊崇儒术”。',
    ult: {
      n: '天人三策·礼法镇心', l: '道之大原出于天，万物循轨。',
      d: '造成 1 段重击，施加 1 层麻痹（下次行动无法充能），自身获得 1 层坚韧（下次受击伤害减半）。',
      e: { hits: [{ k: 0.60 }], para: 1, tough: 1 },
    },
    pas: {
      n: '天人', d: '受击掉血时 30% 概率获得 1 层坚韧；对麻痹目标普攻伤害 +30%。',
      paraBonusMul: 1.30, toughOnHurtChance: 0.30,
    },
  },
  {
    id: 'wentianxiang', name: '文天祥', en: 'WEN TIANXIANG', era: '南宋 · 丹心状元', tag: '正气·免疫',
    enabled: false, accent: '#fbbf24',
    bio: '南宋状元、政治家与民族英雄，兵败被俘仍坚贞不屈，著有《正气歌》。',
    ult: {
      n: '正气歌·丹心照汗青', l: '留取丹心照汗青！',
      d: '造成 1 段伤害，自身获得 1 层免疫（完全抵挡下一次外来伤害）。',
      e: { hits: [{ k: 0.65 }], immune: 1 },
    },
    pas: {
      n: '丹心', d: '免疫抵挡伤害时，回复 10% 最大生命并 +1 能量。',
      immuneHealRate: 0.10, immuneCharge: 1,
    },
  },

  /* ==================== 待开发预注册角色（preview: true 仅在选人界面展示立绘，不可出战/不可随机） ==================== */
  { id: 'xuetao', name: '薛涛', en: 'XUE TAO', enabled: false, draft: true },
  { id: 'liue', name: '刘娥', en: 'LIU E', enabled: false, draft: true },
  { id: 'guandaosheng', name: '管道昇', en: 'GUAN DAOSHENG', enabled: false, draft: true },
  { id: 'wanganshi', name: '王安石', en: 'WANG ANSHI', enabled: false, draft: true },
  { id: 'wangyangming', name: '王阳明', en: 'WANG YANGMING', enabled: false, draft: true },
  { id: 'zhangjuzheng', name: '张居正', en: 'ZHANG JUZHENG', enabled: false, draft: true },
  { id: 'hongli', name: '弘历', en: 'HONG LI', enabled: false, draft: true },

  /* ==================== 世界史英杰（world: true 标识世界史，蓝实线框置底陈列） ==================== */
  {
    id: 'octavian', name: '屋大维', en: 'OCTAVIAN', era: '古罗马 · 奥古斯都', tag: '鹰旗·凯旋',
    world: true, enabled: true, accent: '#eab308',
    bio: '罗马帝国首位元首，获尊号“奥古斯都”，终结共和国百年内战、开启“罗马和平”盛世。',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: 'center 48%' },
    ult: {
      n: '奥古斯都', l: '鹰旗所指，四海归心，罗马永恒！',
      d: '造成 28 点伤害，并使罗马鹰旗直接前进 2 格（溢出格数保留至下一轮）。',
      e: {
        hits: [{ k: 1.0 }],
        octavianUlt: { base: 28, push: 2, stolenBonus: 12 },
      },
    },
    pas: {
      n: '罗马鹰旗', d: '屋大维答对使鹰旗前进 1 格，敌方答对使鹰旗后退 1 格（最低 0）；推满 3 格触发罗马凯旋，造成 24 点伤害并回复 14 点生命。',
      octavian: { target: 3, triumphDmg: 24, triumphHeal: 14 },
    },
  },
  {
    id: 'hammurabi', name: '汉谟拉比', en: 'HAMMURABI', era: '古巴比伦 · 立法之王', tag: '法典·债契',
    world: true, enabled: true, accent: '#3b82f6',
    bio: '古巴比伦王国第六代国王，统一两河流域，颁布《汉谟拉比法典》，开成文法典之先河。',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: 'center 42%' },
    ult: {
      n: '法典宣判', l: '以眼还眼，以牙还牙，法碑为证！',
      d: '造成 27 点伤害，清空全部未还债务并 1:1 转化为额外宣判伤害（上限 +30）。',
      e: {
        hits: [{ k: 1.0 }],
        hammurabiUlt: { base: 27, bonusCap: 30, stolenFallback: 34 },
      },
    },
    pas: {
      n: '黑石契约', d: '受到的外来直接伤害仅立刻承受 50%，其余 50% 记入法典债务（每题开始自动偿还 7 点）；汉谟拉比答对普攻可勾销 12 点债务。',
      hammurabi: { deferRate: 0.50, repayPerRound: 7, cancelOnRight: 12, maxDebt: 80 },
    },
  },
  {
    id: 'newton', name: '牛顿', en: 'ISAAC NEWTON', era: '近世英国 · 科学巨匠', tag: '领域·引力',
    world: true, enabled: true, accent: '#38bdf8',
    bio: '英国物理学家、数学家，发现万有引力定律与运动三定律，创立经典力学与微积分，著有《自然哲学的数学原理》。',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: 'center 34%' },
    ult: {
      n: '万有引力', l: '万物相吸，星轨同律，落地有声！',
      d: '投下引力苹果造成 22 点基础伤害并附加全部已蓄质量（满质量 +50 时总伤 72 且无视护盾与坚韧），随后重置质量。',
      e: {
        hits: [{ k: 1.0 }],
        newtonUlt: { base: 22, fullPierce: true, stolenFallback: 34 },
      },
    },
    pas: {
      n: '万有引力场', d: '入场展开引力场，双方大招所需能量 -1，敌方大招伤害 -30%；敌方每次释放大招后，苹果质量 +25（上限 +50）。',
      newton: { ultCostReduce: 1, enemyUltDmgReduce: 0.30, startMass: 0, massPerUlt: 25, maxMass: 50 },
    },
  },
  {
    id: 'cleopatra', name: '克娄巴特拉七世', en: 'CLEOPATRA VII', era: '古埃及 · 尼罗河女王', tag: '圣蛇·传花',
    world: true, enabled: true, accent: '#10b981',
    bio: '托勒密埃及末代女王，聪慧多才、通晓多语，周旋于罗马豪强之间，留下尼罗河畔的传奇篇章。',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: 'center 36%' },
    ult: {
      n: '尼罗之吻', l: '圣蛇所指，王冠所向，尼罗河见证胜负！',
      d: '造成 26 点伤害，强行将圣蛇甩至敌方并立刻推进 2 格倒计时（归零当场撕咬）。',
      e: {
        hits: [{ k: 1.0 }],
        cleopatraUlt: { base: 26, advance: 2, stolenFallback: 32 },
      },
    },
    pas: {
      n: '金蛇戏珠', d: '入场在敌身召出倒计时 3 题的圣蛇，归零时咬伤宿主 30 点（咬中自身降至 12 点）；每题答对者若被缠身则将圣蛇甩给对手，随后倒计时 -1。',
      cleopatra: { countdown: 3, biteDmg: 30, selfMul: 0.4 },
    },
  },
  {
    id: 'ashoka', name: '阿育王', en: 'ASHOKA', era: '古印度 · 孔雀大帝', tag: '立柱·皈依',
    world: true, enabled: true, accent: '#f59e0b',
    bio: '印度孔雀王朝第三代君主，统一南亚次大陆后皈依佛法，广立石柱法敕，弘扬正法与仁政。',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: 'center 36%' },
    ult: {
      n: '四狮石柱', l: '四狮镇邦，石柱昭世，正法永存！',
      d: '立刻立起 1 座石柱并引动全部石柱镇压敌阵，造成 17 点基础伤害（每座石柱额外 +7 伤，满 3 座共 38 伤）。',
      e: {
        hits: [{ k: 1.0 }],
        ashokaUlt: { base: 17, perPillar: 7, stolenFallback: 32 },
      },
    },
    pas: {
      n: '立柱皈依', d: '每次答对立起 1 座石柱（上限 3 座）；立满前为【征伐】，普攻额外 +5 伤；立满 3 座触发【皈依正法】立刻回 12 血，此后每次答对获 7 盾、回 5 血。',
      ashoka: { maxPillars: 3, conquestDmg: 5, enlightenHeal: 12, dharmaShield: 7, dharmaHeal: 5 },
    },
  },
  {
    id: 'saladin', name: '萨拉丁', en: 'SALADIN', era: '中世纪 · 阿尤布苏丹', tag: '弯刀·破阵',
    world: true, enabled: true, accent: '#14b8a6',
    bio: '阿尤布王朝开国苏丹，收复耶路撒冷，以卓越军事谋略与宽厚骑士风度闻名东西方史册。',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: 'center 38%' },
    ult: {
      n: '新月圣战', l: '新月如霜，弯刀破阵，风沙席卷！',
      d: '三段弯刀连斩共造成 27 点伤害，并直接削减敌方 2 格架势（溢出带入下一轮）。',
      e: {
        hits: [{ k: 0.34 }, { k: 0.33 }, { k: 0.33 }],
        saladinUlt: { base: 27, poiseBreak: 2 },
      },
    },
    pas: {
      n: '弯刀破阵', d: '敌方获得 3 格架势条；萨拉丁普攻削减 1 格，架势归零时触发破阵，额外造成 20 点伤害并施加 1 层虚弱，随后重置架势。',
      saladin: { poiseMax: 3, breakDmg: 20, breakWeak: 1 },
    },
  },
  {
    id: 'hannibal', name: '汉尼拔·巴卡', en: 'HANNIBAL BARCA', era: '古迦太基 · 战略之父', tag: '战象·象潮',
    world: true, enabled: true, accent: '#a855f7',
    bio: '古迦太基传奇统帅，率战象翻越阿尔卑斯山突袭罗马，坎尼一战成千古包围歼灭典范，被誉为“战略之父”。',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: 'center 38%' },
    ult: {
      n: '战象越山', l: '越阿尔卑斯雪岭，战象踏碎铁阵！',
      d: '造成 22 点伤害，召回 1 头战象入备，并立刻命令场上所有奔踏中的战象额外践踏 1 次。',
      e: {
        hits: [{ k: 1.0 }],
        hannibalUlt: { base: 22, recall: 1, stolenStomp: 8 },
      },
    },
    pas: {
      n: '阿尔卑斯象群', d: '入场拥有 2 头战象（上限 2）；普攻伤害为 16 并派出 1 头战象持续奔踏 2 题，每题开始造成 8 点践踏伤害（多头可叠加）。',
      hannibal: { maxElephants: 2, atkDmg: 16, stampedeTurns: 2, stampedeDmg: 8 },
    },
  },
  {
    id: 'joan', name: '贞德', en: 'JOAN OF ARC', era: '法兰西 · 奥尔良圣女', tag: '圣旗·决胜',
    world: true, enabled: true, accent: '#f97316',
    bio: '英法百年战争传奇女英雄，高举百合战旗率军解奥尔良之围，以炽烈信念扭转法兰西国运。',
    art: { stageScale: 1.06, cardScale: 1.06, cardY: 2, porPos: 'center 34%' },
    ult: {
      n: '百合圣旗', l: '高举百合圣旗，圣火不灭，寸步不退！',
      d: '造成 24 点伤害，并使贞德下一次普通攻击的伤害提升 60%。',
      e: {
        hits: [{ k: 1.0 }],
        joanUlt: { base: 24, nextAtkMul: 1.6 },
      },
    },
    pas: {
      n: '圣女绝境', d: '首次受到致命伤害时以 1 血锁住并开启「生死决胜题」（每局 1 次）：下一题率先答对则重生回复 32 血并反击 14 伤；失误或被抢答则直接败北。',
      joan: { reviveHp: 32, reviveDmg: 14 },
    },
  },
];

/** 角色扩展皮肤表（key 为英雄 ID；未来给任何角色新增皮肤，只需在此加 1 项并放入 图片/皮肤 & 图片/皮肤头像） */
export const HERO_SKINS = Object.freeze({
  libai: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '大魔术师', series: '现代风云' },
    { id: 'dracula', name: '永夜诗爵', series: '奇幻异界', tier: 'gold', art: { stageScale: 1.06, cardScale: 1.06, cardY: 0 } },
  ],
  caocao: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '暗夜教父', series: '现代风云' },
    { id: 'santa', name: '圣诞送礼', series: '趣玩奇遇', tier: 'gold', art: { stageScale: 1.06, cardScale: 1.06, cardY: 0 } },
  ],
  pingyang: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '弓道社长', series: '校园风云' },
    { id: 'gala', name: '金宴暗锋', series: '现代风云', tier: 'gold', art: { stageScale: 1.08, cardScale: 1.06, cardY: 4 } },
  ],
  hanxin: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '泳队王牌', series: '校园风云' },
  ],
  weiqing: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '球场控卫', series: '校园风云' },
    { id: 'orca', name: '熔海逐鲸', series: '奇幻异界', tier: 'gold', art: { wide: true, stageScale: 1.05, cardScale: 0.98, cardX: 19, cardY: 5 } },
  ],
  huoqubing: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '足球队长', series: '校园风云' },
    { id: 'erlang', name: '二郎真君', series: '神话典藏', tier: 'gold', art: { stageScale: 1.06, cardScale: 1.06, cardY: 0 } },
  ],
  wuzetian: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '摩登女皇', series: '现代风云' },
    { id: 'mingtang', name: '万象明堂', series: '国风典藏', tier: 'gold', art: { stageScale: 1.12, cardScale: 1.10, cardY: 2 } },
  ],
  liuxiu: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '学生会长', series: '校园风云' },
    { id: 'agent', name: '王牌特工', series: '现代风云', tier: 'gold', art: { stageScale: 1.12, cardScale: 1.10, cardY: 0 } },
  ],
  guanyu: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '夜行武圣', series: '现代风云', art: { stageScale: 1.18, cardScale: 1.15, cardY: 4 } },
    { id: 'odin', name: '奥丁圣战', series: '神话典藏', tier: 'gold', art: { stageScale: 1.12, cardScale: 1.10, cardY: 2 } },
  ],
  qinliangyu: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '网球主将', series: '校园风云' },
    { id: 'racer', name: '雪狐领航', series: '现代风云', tier: 'gold', art: { stageScale: 1.16, cardScale: 1.14, cardY: 4 } },
  ],
  liqingzhao: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '文学社长', series: '校园风云' },
    { id: 'ink', name: '水墨晕染', series: '奇幻异界', tier: 'gold', art: { wide: true, stageScale: 1.05, cardScale: 0.98, cardX: 19, cardY: 5 } },
  ],
  lvzhi: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '黑金歌姬', series: '现代风云', art: { stageScale: 0.94, cardScale: 0.94, cardY: 0 } },
    { id: 'plume', name: '鸩羽', series: '现代风云', tier: 'gold', art: { wide: true, stageScale: 1.19, stageY: 4, cardScale: 1.11, cardX: 15, cardY: 13 } },
  ],
  dugujialuo: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '推理名探', series: '现代风云' },
    { id: 'queen', name: '红心女皇', series: '奇幻异界', tier: 'gold', art: { stageScale: 1.12, cardScale: 1.10, cardY: 4 } },
  ],
  zhugeliang: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '白龙琴师', series: '现代风云' },
    { id: 'dragon', name: '御龙九霄', series: '神话典藏', tier: 'gold', art: { stageScale: 1.12, cardScale: 1.10, cardY: 2 } },
  ],
  zhouyu: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '赤焰主音', series: '现代风云' },
    { id: 'asura', name: '修罗炼狱', series: '奇幻异界', tier: 'gold', art: { stageScale: 1.06, cardScale: 1.06, cardY: 0 } },
  ],
  zhangsun: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '晨光圣翼', series: '奇幻异界', art: { stageScale: 1.00, cardScale: 1.00, cardY: 0 } },
    { id: 'lantern', name: '锦夜游灯', series: '奇幻异界', tier: 'gold', art: { wide: true, stageScale: 1.05, cardScale: 0.98, cardX: 19, cardY: 5 } },
  ],
  jifa: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '怒海船长', series: '现代风云' },
  ],
  xiedaoyun: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '霜月名伶', series: '现代风云' },
    { id: 'bluerose', name: '蓝蔷薇', series: '现代风云', tier: 'gold', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
  ],
  banzhao: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '红枫作家', series: '现代风云' },
    { id: 'ferry', name: '亡灵摆渡', series: '奇幻异界', tier: 'gold', art: { wide: true, stageScale: 1.05, cardScale: 0.98, cardX: 19, cardY: 5 } },
  ],
  mozi: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '机甲宗师', series: '现代风云' },
  ],
  modu: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '炎魔猎手', series: '奇幻异界' },
    { id: 'cowboy', name: '西部牛仔', series: '现代风云', tier: 'gold', art: { stageScale: 1.06, cardScale: 1.06, cardY: 0 } },
  ],
  mengtian: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '甜筒巨熊', series: '趣玩奇遇' },
    { id: 'pharaoh', name: '曜沙法老', series: '神话典藏', tier: 'gold', art: { stageScale: 1.12, cardScale: 1.10, cardY: 2 } },
  ],
  goujian: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '悬丝傀儡', series: '奇幻异界' },
    { id: 'ruin', name: '末日囚王', series: '奇幻异界', tier: 'gold', art: { wide: true, stageScale: 1.33, stageY: 20, cardScale: 1.14, cardX: 26, cardY: 19, captiveScale: 1.12, captiveY: 17 } },
  ],
  dengsui: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '星穹占星', series: '奇幻异界', art: { stageScale: 1.06, cardScale: 1.06, cardY: 0 } },
    { id: 'auction', name: '第零号拍品', series: '现代风云', tier: 'gold', art: { wide: true, stageScale: 1.05, cardScale: 0.98, cardX: 19, cardY: 5 } },
  ],
  tuobahong: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '街头滑手', series: '现代风云', art: { stageScale: 0.90, cardScale: 0.90, cardY: 0 } },
  ],
  guojia: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '暗夜弈者', series: '奇幻异界', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
  ],
  dayu: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '机甲九州', series: '奇幻异界', art: { stageScale: 0.94, cardScale: 0.94, cardY: 0 } },
  ],
  mifei: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '海妖塞壬', series: '奇幻异界', art: { stageScale: 0.88, cardScale: 0.88, cardY: 0 } },
    { id: 'abyss', name: '深海公主', series: '奇幻异界', tier: 'gold', art: { wide: true, stageScale: 1.4, stageY: 21, cardScale: 1.21, cardX: 6, cardY: 5 } },
  ],
  shangguan: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '蔷薇羽笔', series: '奇幻异界', art: { stageScale: 1.08, cardScale: 1.08, cardY: 0 } },
    { id: 'cinema', name: '最终剪辑', series: '现代风云', tier: 'gold', art: { wide: true, stageScale: 1.18, stageY: 0, cardScale: 1.21, cardX: 34, cardY: 3 } },
  ],
  wangzhaojun: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '敦煌飞天', series: '国风典藏', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
    { id: 'witch', name: '紫夜魔女', series: '奇幻异界', tier: 'gold', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
  ],
  huamulan: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '雪域飞板', series: '现代风云', art: { stageScale: 1.00, cardScale: 1.00, cardY: 0 } },
    { id: 'maid', name: '兔子女仆', series: '现代风云', tier: 'gold', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
  ],
  wangxizhi: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '兰亭涂鸦', series: '现代风云', art: { stageScale: 1.08, cardScale: 1.06, cardY: 0 } },
    { id: 'fold', name: '折界行者', series: '奇幻异界', tier: 'gold', art: { wide: true, stageScale: 1.24, stageY: 13, cardScale: 1.24, cardX: 52, cardY: 13 } },
  ],
  wangmang: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '千古异客', series: '奇幻异界', art: { stageScale: 1.02, cardScale: 1.02, cardY: 0 } },
  ],
  moxi: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '骸骨圆舞', series: '奇幻异界', art: { stageScale: 1.02, cardScale: 1.02, cardY: 0 } },
  ],
  sushi: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '星宴赏味', series: '现代风云', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
    { id: 'lunar', name: '偷月大盗', series: '奇幻异界', tier: 'gold', art: { wide: true, stageScale: 1.37, stageY: 22, cardScale: 1.12, cardX: 17, cardY: 8 } },
  ],
  xishi: [
    { id: 'default', name: '经典原皮' },
    { id: 'date', name: '微光赴约', series: '现代风云', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
    { id: 'modern', name: '三时茶话', series: '奇幻异界', tier: 'gold', art: { stageScale: 1.06, cardScale: 1.04, cardY: 0 } },
  ],
  wanhu: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '星渊行者', series: '奇幻异界', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
  ],
  huatuo: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '暗夜鸦医', series: '奇幻异界', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
    { id: 'perfume', name: '致命尾调', series: '现代风云', tier: 'gold', art: { wide: true, stageScale: 1.05, cardScale: 0.98, cardX: 19, cardY: 5 } },
  ],
  diaochan: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '红心仙境', series: '趣玩奇遇', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
    { id: 'fallen', name: '堕落之翼', series: '奇幻异界', tier: 'gold', art: { stageScale: 1.06, cardScale: 1.06, cardY: 0 } },
  ],
  yangyuhuan: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '塞纳画师', series: '现代风云', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
    { id: 'elf', name: '精灵仙踪', series: '奇幻异界', tier: 'gold', art: { stageScale: 1.06, cardScale: 1.06, cardY: 0 } },
    { id: 'nocturne', name: '紫月夜宴', series: '奇幻异界', tier: 'gold', art: { stageScale: 1.06, cardScale: 1.06, cardY: 0 } },
  ],
  zhaoyun: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '龙吟特调', series: '现代风云', art: { stageScale: 1.04, cardScale: 1.04, cardY: 0 } },
    { id: 'knight', name: '苍穹龙骑', series: '奇幻异界', tier: 'gold', art: { stageScale: 1.10, cardScale: 1.08, cardY: 2 } },
  ],
  liubei: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '横行蟹王', series: '趣玩奇遇', art: { stageScale: 1.06, cardScale: 1.06, cardY: 2 } },
  ],
  sunquan: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '碧海提督', series: '现代风云', art: { stageScale: 1.08, cardScale: 1.08, cardY: 4 } },
  ],
  yinlihua: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '晴空魔蝶', series: '奇幻异界', art: { stageScale: 1.12, cardScale: 1.10, cardY: 2 } },
    { id: 'seraph', name: '星翼机蝶', series: '科幻未来', tier: 'gold', art: { stageScale: 1.12, cardScale: 1.10, cardY: 2 } },
  ],
  songyingxing: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '怪杰博士', series: '科幻未来', art: { stageScale: 1.06, cardScale: 1.06, cardY: 2 } },
    { id: 'toy', name: '噩梦玩具师', series: '奇幻异界', tier: 'gold', art: { wide: true, stageScale: 1.28, stageY: 23, cardScale: 1.14, cardX: 19, cardY: 22 } },
  ],
  yuefei: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '铁壁特警', series: '现代风云', art: { stageScale: 1.06, cardScale: 1.06, cardY: 2 } },
  ],
  xiaochuo: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '盛装骑术', series: '现代风云', art: { stageScale: 1.06, cardScale: 1.06, cardY: 2 } },
  ],
  shexiang: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '火舞马戏', series: '趣玩奇遇', art: { stageScale: 1.06, cardScale: 1.06, cardY: 2 } },
    { id: 'silk', name: '盘丝艳后', series: '奇幻异界', tier: 'gold', art: { wide: true, stageScale: 1.32, stageY: 26, cardScale: 1.1, cardX: 21, cardY: 10 } },
  ],
  newton: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '天启神学', series: '历史典藏', art: { stageScale: 1.16, cardScale: 1.12, cardY: 0 } },
    { id: 'deity', name: '神明与我', series: '奇幻异界', tier: 'gold', art: { stageScale: 1.18, cardScale: 1.08, cardY: 16 } },
  ],
  octavian: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '加冕典礼', series: '历史典藏', art: { stageScale: 1.14, cardScale: 1.12, cardY: 0 } },
  ],
  cleopatra: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '阿努比斯', series: '奇幻异界', art: { stageScale: 1.10, cardScale: 1.08, cardY: 2 } },
  ],
  hammurabi: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '法庭审判', series: '现代风云', art: { stageScale: 1.12, cardScale: 1.10, cardY: 4 } },
  ],
  joan: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '少女祈祷', series: '奇幻异界', art: { stageScale: 0.96, cardScale: 0.92, cardY: 0 } },
  ],
  hannibal: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '战争巨械', series: '奇幻异界', art: { stageScale: 1.16, cardScale: 1.14, cardY: 4 } },
  ],
  saladin: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '兰州拉面', series: '现代风云', art: { stageScale: 1.10, cardScale: 1.08, cardY: 2 } },
  ],
  ashoka: [
    { id: 'default', name: '经典原皮' },
    { id: 'modern', name: '在宝莱坞', series: '现代风云', art: { stageScale: 1.12, cardScale: 1.10, cardY: 2 } },
  ],
});

export function getHeroSkins(heroId, includeHidden = false) {
  const list = HERO_SKINS[heroId] || [{ id: 'default', name: '经典原皮' }];
  return includeHidden ? list : list.filter((s) => !s.hidden);
}

export function resolveHeroSkin(heroId, skinId, includeHidden = false) {
  const list = getHeroSkins(heroId, includeHidden);
  return list.find((s) => s.id === skinId) || list[0];
}

/** 当前对外开放的精选英雄列表（普通中国史在前，反派红框次之，世界史蓝框置底；绝不含开发中预览角色） */
export const HEROES = Object.freeze(
  ALL_HEROES.filter((h) => h.enabled)
    .sort((a, b) => {
      const rank = (h) => (h.world ? 2 : (h.villain ? 1 : 0));
      return rank(a) - rank(b);
    })
);

/** 选人界面仅供预览的开发中角色（不可开始游戏，也不会被随机抽取） */
export const PREVIEW_HEROES = Object.freeze(
  ALL_HEROES.filter((h) => !h.enabled && h.preview)
);

/** 选人界面网格完整陈列（可出战角色在前，开发中预览角色置底） */
export const ROSTER_HEROES = Object.freeze([...HEROES, ...PREVIEW_HEROES]);

/** 全量英雄索引（兼容历史存档与未来复开） */
export const HERO_MAP = Object.freeze(Object.fromEntries(ALL_HEROES.map((h) => [h.id, h])));

/** 仅限当前开放的可出战英雄索引 */
export const ACTIVE_HERO_MAP = Object.freeze(Object.fromEntries(HEROES.map((h) => [h.id, h])));

/** 开发中仅预览英雄索引 */
export const PREVIEW_HERO_MAP = Object.freeze(Object.fromEntries(PREVIEW_HEROES.map((h) => [h.id, h])));
