/**
 * 全真棚录战斗音效库、实测波形静音裁剪表、12 英杰普攻/绝招多轨编排与实录战鼓 BGM 配置
 * 彻底告别低质电子合成音（biubiubiu），所有 SFX_TRIM 均由 Electron 实测波形 startAt 精确标定。
 */

export const BGM_URLS = Object.freeze([
  '../音效/音乐/battle_bgm.mp3',
  '../音效/音乐/battle_bgm2.mp3',
]);

export const SFX_URLS = Object.freeze({
  sword_strike:    '../音效/新音效/sword_strike.mp3',
  sword_whoosh:    '../音效/新音效/sword_whoosh.mp3',
  metal_whoosh:    '../音效/新音效/metal_whoosh.mp3',
  dagger_whoosh:   '../音效/新音效/dagger_whoosh.mp3',
  arrow_shot:      '../音效/新音效/arrow_shot.mp3',
  arrow_whoosh:    '../音效/新音效/arrow_whoosh.mp3',
  arrow_hit:       '../音效/新音效/arrow_hit.mp3',
  explosion_hit:   '../音效/新音效/explosion_hit.mp3',
  epic_explosion:  '../音效/新音效/epic_explosion.mp3',
  metal_explosion: '../音效/新音效/metal_explosion.mp3',
  thunder_boom:    '../音效/新音效/thunder_boom.mp3',
  meteor_whoosh:   '../音效/新音效/meteor_whoosh.mp3',
  lion_roar:       '../音效/新音效/lion_roar.mp3',
  eagle_call:      '../音效/新音效/eagle_call.mp3',
  wolf_howl:       '../音效/新音效/wolf_howl.mp3',
  fire_whoosh:     '../音效/新音效/fire_whoosh.mp3',
  fire_burn:       '../音效/新音效/fire_burn.mp3',
  water_splash:    '../音效/新音效/water_splash.mp3',
  water_plunge:    '../音效/新音效/water_plunge.mp3',
  snake_venom:     '../音效/新音效/snake_venom.mp3',
  ink_magic:       '../音效/新音效/ink_magic.mp3',
  wind_swoosh:     '../音效/新音效/wind_swoosh.mp3',
  gong_hit:        '../音效/新音效/gong_hit.mp3',
  shield_clang:    '../音效/新音效/shield_clang.mp3',
  deep_impact:     '../音效/新音效/deep_impact.mp3',
  big_impact:      '../音效/新音效/big_impact.mp3',
  bass_hit:        '../音效/新音效/bass_hit.mp3',
  wood_hit:        '../音效/新音效/wood_hit.mp3',
  ui_click:        '../音效/新音效/ui_click.mp3',
  ui_bell:         '../音效/新音效/ui_bell.mp3',
  ui_chime:        '../音效/新音效/ui_chime.mp3',
  crowd_win:       '../音效/新音效/crowd_win.mp3',
  war_drum:        '../音效/战斗/warDrum.mp3',
  pistol_shot:     '../音效/新音效/pistol_shot.mp3',
  deagle_shot:     '../音效/新音效/deagle_shot.mp3',
  revolver_shot:   '../音效/新音效/revolver_shot.mp3',
  revolver_fan:    '../音效/新音效/revolver_fan.mp3',
  revolver_spin:   '../音效/新音效/revolver_spin.mp3',
  santa_sleigh:    '../音效/新音效/santa_sleigh.mp3',
  jingle_bells:    '../音效/新音效/jingle_bells_chorus.wav',
  westminster:     '../音效/新音效/westminster_strike.wav',
  racer_driveby:   '../音效/新音效/racer_driveby.mp3',
  clock_tick:      '../音效/新音效/clock_tick.mp3',
  tea_clink:       '../音效/新音效/tea_clink.mp3',
  maid_ice_drop:   '../音效/新音效/maid_ice_drop.mp3',
  maid_ice_pour:   '../音效/新音效/maid_ice_pour.mp3',
  maid_service:    '../音效/新音效/maid_service.mp3',
  witch_wand:      '../音效/新音效/witch_wand.mp3',
  witch_fairy:     '../音效/新音效/witch_fairy.mp3',
  lightning_blast: '../音效/新音效/lightning_blast.mp3',
  lightning_whip:  '../音效/新音效/lightning_whip.mp3',
  crystal_glitter: '../音效/新音效/crystal_glitter.mp3',
  bluerose_violin: '../音效/新音效/bluerose_violin.wav',
  saber_cut:       '../音效/新音效/saber_cut.mp3',
  asura_fireball:  '../音效/新音效/asura_fireball.mp3',
  asura_smash:     '../音效/新音效/asura_smash.mp3',
  asura_hit:       '../音效/新音效/asura_hit.mp3',
  yyh_elf_atk:     '../音效/新音效/yangyuhuan_elf_atk.wav',
  yyh_elf_ult:     '../音效/新音效/yangyuhuan_elf_ult.wav',
  dc_fallen_atk:   '../音效/新音效/diaochan_fallen_atk.wav',
  dc_fallen_ult:   '../音效/新音效/diaochan_fallen_ult.wav',
  zg_dragon_atk:   '../音效/新音效/zhugeliang_dragon_atk.wav',
  zg_dragon_ult:   '../音效/新音效/zhugeliang_dragon_ult.wav',
  lx_agent_ult:    '../音效/新音效/liuxiu_agent_ult.wav',
  mt_pharaoh_atk:  '../音效/新音效/mengtian_pharaoh_atk.wav',
  mt_pharaoh_ult:  '../音效/新音效/mengtian_pharaoh_ult.wav',
  zy_knight_atk:   '../音效/新音效/zhaoyun_knight_atk.wav',
  zy_knight_ult:   '../音效/新音效/zhaoyun_knight_ult.wav',
  ylh_seraph_atk:  '../音效/新音效/yinlihua_seraph_atk.wav',
  ylh_seraph_beam: '../音效/新音效/yinlihua_seraph_beam.wav',
  ylh_seraph_pillar: '../音效/新音效/yinlihua_seraph_pillar.wav',
  ylh_seraph_ult:  '../音效/新音效/yinlihua_seraph_ult.wav',
  nw_deity_atk:      '../音效/新音效/newton_deity_atk.wav',
  nw_deity_ult:      '../音效/新音效/newton_deity_ult.wav',
  nw_deity_ult_full: '../音效/新音效/newton_deity_ult_full.wav',
});

/** 实测前导静音与主锤起音裁剪偏移（秒），确保每条音效 0ms 瞬发且自然收尾 */
export const SFX_TRIM = Object.freeze({
  sword_strike: 0.01,
  sword_whoosh: 0.00,
  metal_whoosh: 0.03,
  dagger_whoosh: 0.04,
  arrow_shot: 0.06,
  arrow_whoosh: 0.19,
  arrow_hit: 0.05,
  explosion_hit: 0.04,
  epic_explosion: 0.00,
  metal_explosion: 0.00,
  thunder_boom: 0.07,
  meteor_whoosh: 0.58,
  lion_roar: 0.03,
  eagle_call: 0.10,
  wolf_howl: 0.25,
  fire_whoosh: 0.24,
  fire_burn: 0.74,
  water_splash: 0.17,
  water_plunge: 0.00,
  snake_venom: 0.00,
  ink_magic: 0.08,
  wind_swoosh: 0.34,
  // 精准定位到最后一记重锤单响起音（2.93s），完整释放 4.0s 悠长钟锣自然余韵
  gong_hit: 2.93,
  shield_clang: 0.14,
  deep_impact: 0.24,
  // 直接切入重击爆发主峰（1.85s），自然衰完 3.4s 震撼余波
  big_impact: 1.85,
  bass_hit: 0.04,
  wood_hit: 0.04,
  ui_click: 0.00,
  ui_bell: 0.00,
  ui_chime: 0.03,
  crowd_win: 0.48,
  war_drum: 0.01,
  pistol_shot: 0.00,
  deagle_shot: 0.00,
  revolver_shot: 0.00,
  revolver_fan: 0.00,
  revolver_spin: 0.00,
  santa_sleigh: 0.06,
  jingle_bells: 0.00,
  westminster: 0.00,
  racer_driveby: 0.72,
  clock_tick: 0.17,
  tea_clink: 0.00,
  maid_ice_drop: 0.01,
  maid_ice_pour: 0.03,
  maid_service: 0.00,
  witch_wand: 0.02,
  witch_fairy: 0.88,
  lightning_blast: 2.08,
  lightning_whip: 0.06,
  crystal_glitter: 0.80,
  bluerose_violin: 0.00,
  saber_cut: 0.02,
  asura_fireball: 0.20,
  asura_smash: 0.06,
  asura_hit: 0.05,
  yyh_elf_atk: 0.00,
  yyh_elf_ult: 0.00,
  dc_fallen_atk: 0.00,
  dc_fallen_ult: 0.00,
  zg_dragon_atk: 0.00,
  zg_dragon_ult: 0.00,
  lx_agent_ult: 0.00,
  mt_pharaoh_atk: 0.00,
  mt_pharaoh_ult: 0.00,
  zy_knight_atk: 0.00,
  zy_knight_ult: 0.00,
  ylh_seraph_atk: 0.00,
  ylh_seraph_beam: 0.00,
  ylh_seraph_pillar: 0.00,
  ylh_seraph_ult: 0.00,
  nw_deity_atk: 0.00,
  nw_deity_ult: 0.00,
  nw_deity_ult_full: 0.00,
});

/**
 * 12 英杰专属普攻棚录多轨编排：[sfxKey, delayMs, vol, rate, maxDurMs, fadeMs?]
 * maxDurMs = 0 表示完整自然播放到底绝不截断；仅超长素材设 maxDurMs 并配长柔和淡出。
 */
export const ATK_REAL_LAYERS = Object.freeze({
  // 李白：瞬步闪斩（真钢破风 + 脆利剑锋金属鸣响）
  libai:      [['sword_whoosh', 0, 1.15, 1.15, 0], ['sword_strike', 110, 1.25, 1.16, 0]],
  // 曹操：暗影剑气横扫 + 低沉震荡
  caocao:     [['metal_whoosh', 0, 1.15, 0.84, 0], ['bass_hit', 165, 1.20, 0.78, 0]],
  // 平阳昭公主：拉弓放箭破空 + 箭矢贯靶
  pingyang:   [['arrow_shot', 60, 1.25, 1.05, 0], ['arrow_hit', 230, 1.15, 1.08, 0]],
  // 韩信：腾空跃起龙枪俯冲 + 惊涛砸水
  hanxin:     [['dagger_whoosh', 20, 1.10, 0.92, 0], ['water_plunge', 180, 1.18, 1.05, 0], ['sword_strike', 220, 1.05, 0.94, 0]],
  // 卫青：战鼓震响 + 玄铁重盾猛撞
  weiqing:    [['war_drum', 0, 1.05, 1.06, 1500, 700], ['shield_clang', 150, 1.35, 0.80, 0], ['bass_hit', 180, 1.22, 0.82, 0]],
  // 霍去病：轻骑烈焰枪突刺
  huoqubing:  [['fire_whoosh', 0, 1.15, 1.15, 0], ['dagger_whoosh', 120, 1.15, 1.05, 0], ['bass_hit', 180, 1.12, 1.00, 0]],
  // 武则天：金凤神光 + 天雷脆劈
  wuzetian:   [['ink_magic', 0, 1.30, 1.18, 0], ['thunder_boom', 140, 0.95, 1.28, 1550, 750]],
  // 刘秀：赤焰小陨星尖啸坠地炸响
  liuxiu:     [['meteor_whoosh', 0, 1.10, 1.22, 1300, 600], ['explosion_hit', 200, 1.18, 1.10, 1650, 780]],
  // 关羽：重刀破风 + 沉重青龙大刀劈斩
  guanyu:     [['metal_whoosh', 0, 1.18, 0.76, 0], ['sword_strike', 145, 1.32, 0.74, 0], ['bass_hit', 165, 1.15, 0.78, 0]],
  // 秦良玉：白杆疾枪连点穿刺
  qinliangyu: [['dagger_whoosh', 0, 1.18, 1.18, 0], ['arrow_hit', 120, 1.10, 1.20, 0], ['sword_whoosh', 165, 1.18, 1.24, 0]],
  // 李清照：青墨词卷飞扫 + 玉磬轻鸣
  liqingzhao: [['wind_swoosh', 0, 1.02, 1.25, 1350, 620], ['ink_magic', 60, 1.38, 1.08, 0], ['ui_chime', 170, 1.15, 1.10, 0]],
  // 吕雉：玄蛇毒牙迅猛噬咬
  lvzhi:      [['snake_venom', 0, 1.22, 1.06, 0], ['dagger_whoosh', 90, 1.08, 1.10, 0], ['bass_hit', 180, 1.05, 0.88, 0]],
  // 独孤伽罗：紫金凤诏流光蓄势 + 玉磬清鸣
  dugujialuo: [['wind_swoosh', 0, 1.00, 1.24, 1300, 600], ['ink_magic', 60, 1.35, 1.12, 0], ['ui_chime', 175, 1.15, 1.15, 0]],
  // 诸葛亮：羽扇青岚 + 八卦星雷轻劈
  zhugeliang: [['wind_swoosh', 0, 1.08, 1.14, 1350, 620], ['ink_magic', 70, 1.32, 1.18, 0], ['thunder_boom', 160, 0.85, 1.32, 1450, 720]],
  // 周瑜：赤壁烈焰剑气横斩
  zhouyu:     [['fire_whoosh', 0, 1.22, 1.10, 0], ['sword_strike', 135, 1.20, 0.96, 0]],
  // 长孙皇后：贞观暖灯金光灵韵
  zhangsun:   [['ink_magic', 0, 1.32, 1.05, 0], ['ui_chime', 110, 1.22, 1.06, 0], ['ui_bell', 200, 0.85, 1.12, 0]],
  // 姬发：青铜战剑破风 + 牧野战鼓重击
  jifa:       [['war_drum', 0, 1.10, 1.08, 1300, 620], ['metal_whoosh', 50, 1.20, 0.90, 0], ['sword_strike', 160, 1.30, 0.88, 0]],
  // 谢道韫：瞬影闪身敌后 + 寒霜居合剑斩
  xiedaoyun:  [['wind_swoosh', 0, 1.08, 1.48, 1100, 540], ['dagger_whoosh', 120, 1.24, 1.28, 0], ['sword_strike', 235, 1.30, 1.32, 0], ['ui_chime', 260, 1.08, 1.42, 0]],
  // 班昭：汉书竹简飞卷 + 浑天星轨清鸣
  banzhao:    [['ink_magic', 0, 1.32, 1.06, 0], ['ui_chime', 100, 1.22, 1.14, 0], ['wind_swoosh', 140, 0.92, 1.22, 1200, 560]],
  // 墨子：墨家机关重弩/齿轮震击
  mozi:       [['metal_whoosh', 0, 1.16, 0.96, 0], ['shield_clang', 110, 1.26, 0.92, 0], ['wood_hit', 170, 1.18, 0.94, 0]],
  // 冒顿单于：反曲角弓拉弦 + 骨制鸣镝破空尖啸 + 烈焰箭矢命中
  modu:       [['arrow_shot', 0, 1.25, 0.94, 0], ['arrow_whoosh', 65, 1.22, 1.18, 0], ['arrow_hit', 180, 1.30, 0.92, 0], ['fire_whoosh', 190, 0.90, 1.16, 900, 420]],
  // 蒙恬：秦式重戈横扫破风 + 青铜重刃劈斩 + 金石壁垒震响
  mengtian:   [['metal_whoosh', 0, 1.24, 0.80, 0], ['sword_strike', 140, 1.34, 0.78, 0], ['shield_clang', 175, 1.18, 0.86, 0]],
  // 勾践：越王青铜古剑破空重斩 + 低沉战意震荡
  goujian:    [['metal_whoosh', 0, 1.22, 0.86, 0], ['sword_strike', 135, 1.36, 0.82, 0], ['bass_hit', 165, 1.15, 0.84, 0]],
  // 邓绥：翠玉璧破空灵光 + 清雅玉磬回响
  dengsui:    [['wind_swoosh', 0, 1.00, 1.28, 1200, 560], ['ink_magic', 55, 1.35, 1.10, 0], ['ui_chime', 165, 1.25, 1.18, 0]],
  // 元宏：腾空瞬踏斩（疾风破空 + 环首重剑交叉斩）
  tuobahong:  [['wind_swoosh', 0, 1.05, 1.32, 1100, 520], ['sword_whoosh', 95, 1.22, 1.08, 0], ['sword_strike', 210, 1.34, 0.96, 0]],
  // 郭嘉：敌下破地墨鸦幽火阵
  guojia:     [['ink_magic', 0, 1.30, 0.90, 0], ['wind_swoosh', 70, 1.05, 1.25, 1200, 560], ['fire_whoosh', 150, 1.08, 1.18, 900, 420]],
  // 大禹：踏地引水 + 冲天水柱喷涌
  dayu:       [['bass_hit', 0, 1.22, 0.78, 0], ['water_plunge', 120, 1.35, 0.94, 0], ['water_splash', 210, 1.20, 0.96, 0]],
  // 宓妃：水月镜面灵鲤掠击
  mifei:      [['ui_chime', 0, 1.18, 1.22, 0], ['water_splash', 95, 1.26, 1.16, 0], ['ink_magic', 140, 1.18, 1.14, 0]],
  // 上官婉儿：凌空朱笔批红锋刃
  shangguan:  [['dagger_whoosh', 0, 1.18, 1.28, 0], ['ink_magic', 60, 1.36, 1.18, 0], ['ui_chime', 175, 1.18, 1.24, 0]],
  // 王昭君：琵琶清弦 + 银雁高空俯冲
  wangzhaojun:[['ui_chime', 0, 1.28, 1.08, 0], ['wind_swoosh', 90, 1.05, 1.32, 1150, 520], ['ui_bell', 200, 0.96, 1.22, 0]],
  // 苏轼：竹杖破雨轻斩（翠竹疾风 + 墨雨斜斩）
  sushi:      [['wind_swoosh', 0, 1.08, 1.34, 1100, 520], ['dagger_whoosh', 90, 1.22, 1.18, 0], ['water_splash', 190, 1.14, 1.24, 0]],
  // 西施：浣纱水帛轻拂（溪水涟漪 + 清雅玉磬）
  xishi:      [['water_splash', 0, 1.24, 1.22, 0], ['ink_magic', 80, 1.32, 1.16, 0], ['ui_chime', 175, 1.22, 1.28, 0]],
  // 万户：四十七箭点火升空（炽焰喷射 + 星箭破空 + 星辉清鸣）
  wanhu:      [['fire_whoosh', 0, 1.24, 1.12, 950, 420], ['arrow_whoosh', 70, 1.28, 1.16, 0], ['ui_chime', 190, 1.16, 1.34, 0]],
  // 华佗：三连寒光飞针淬毒（疾针破空 + 银针贯入 + 清越药雾）
  huatuo:     [['dagger_whoosh', 0, 1.22, 1.34, 0], ['arrow_hit', 110, 1.18, 1.28, 0], ['snake_venom', 145, 0.88, 1.22, 850, 380]],
  // 貂蝉：闭月团扇旋舞樱绫（轻风卷袖 + 清灵银铃玉磬）
  diaochan:   [['wind_swoosh', 0, 1.10, 1.36, 950, 450], ['dagger_whoosh', 85, 1.16, 1.28, 0], ['ui_chime', 155, 1.30, 1.34, 0]],
  // 杨玉环：盛唐霓裳彩霞轻拂（锦霞灵韵 + 宫廷玉磬清响）
  yangyuhuan: [['ink_magic', 0, 1.34, 1.12, 0], ['ui_chime', 95, 1.32, 1.18, 0], ['ui_bell', 180, 1.08, 1.16, 0]],
  // 赵云：常山银龙三连疾枪穿刺
  zhaoyun:    [['dagger_whoosh', 0, 1.18, 1.24, 0], ['sword_strike', 65, 1.20, 1.28, 0], ['dagger_whoosh', 145, 1.20, 1.16, 0], ['sword_strike', 205, 1.24, 1.18, 0], ['sword_strike', 310, 1.30, 1.08, 0]],
  // 刘备：雌雄双股剑仁义二连交错斩
  liubei:     [['sword_whoosh', 0, 1.18, 1.12, 0], ['sword_strike', 95, 1.26, 1.14, 0], ['metal_whoosh', 175, 1.16, 1.02, 0], ['sword_strike', 255, 1.28, 0.98, 0]],
  // 孙权：江东紫金剑锋重劈 + 威势震荡
  sunquan:    [['metal_whoosh', 0, 1.22, 0.88, 0], ['sword_strike', 135, 1.32, 0.84, 0], ['bass_hit', 170, 1.16, 0.86, 0]],
  // 阴丽华：幽蝶振翅星芒召唤（空灵晶韵 + 清雅玉磬）
  yinlihua:   [['crystal_glitter', 0, 1.30, 1.12, 820, 340], ['ui_chime', 95, 1.28, 1.24, 0], ['ink_magic', 140, 1.18, 1.18, 0]],
  // 宋应星：天工木傀弹簧起跳破空 → 高空跃起砸地重击
  songyingxing: [
    ['clock_tick', 0, 1.24, 1.32, 320, 120],
    ['wind_swoosh', 70, 1.12, 1.24, 520, 220],
    ['wood_hit', 420, 1.46, 0.84, 0],
    ['big_impact', 440, 1.26, 1.04, 0],
    ['shield_clang', 455, 1.16, 0.88, 0],
  ],
  // 岳飞：岳家军战鼓震响 + 沥泉神枪凌厉破空贯刺
  yuefei:     [['war_drum', 0, 1.18, 1.04, 1200, 560], ['dagger_whoosh', 70, 1.24, 1.06, 0], ['sword_strike', 165, 1.36, 0.94, 0]],
  // 奢香夫人：银饰清铃 + 彝族火把炽焰挥扫 + 灵焰燃响
  shexiang:   [['ui_chime', 0, 1.18, 1.24, 0], ['fire_whoosh', 45, 1.30, 1.08, 950, 420], ['fire_burn', 155, 1.18, 1.06, 780, 340]],
  // 萧绰：霜红御鞭凌空炸响 + 朔风破空 + 冰晶脆击
  xiaochuo:   [['lightning_whip', 0, 1.28, 1.16, 0], ['wind_swoosh', 55, 1.12, 1.26, 900, 420], ['sword_strike', 160, 1.24, 1.18, 0]],
  // 屋大维：罗马三连投枪破空 + 盾牌齐鸣
  octavian:   [['arrow_whoosh', 0, 1.24, 1.06, 0], ['arrow_whoosh', 80, 1.22, 1.12, 0], ['shield_clang', 175, 1.32, 0.94, 0], ['arrow_hit', 220, 1.26, 0.98, 0]],
  // 汉谟拉比：黑石法印沉凝落锤 + 古铜法钟震鸣
  hammurabi:  [['deep_impact', 0, 1.22, 0.88, 0], ['shield_clang', 120, 1.28, 0.78, 0], ['gong_hit', 165, 1.12, 1.04, 1400, 620]],
  // 牛顿：引力苹果自由落体破风 + 棱镜晶芒脆响
  newton:     [['wind_swoosh', 0, 1.06, 1.22, 950, 420], ['wood_hit', 190, 1.34, 0.92, 0], ['crystal_glitter', 210, 1.30, 1.12, 850, 360]],
  // 克娄巴特拉七世：尼罗圣蛇迅疾噬咬 + 金饰清铃
  cleopatra:  [['snake_venom', 0, 1.26, 1.04, 0], ['dagger_whoosh', 75, 1.16, 1.18, 0], ['ui_chime', 155, 1.22, 1.22, 0]],
  // 阿育王：24 辐金法轮高速旋切 + 梵钟清磬
  ashoka:     [['metal_whoosh', 0, 1.22, 1.12, 0], ['ui_chime', 90, 1.32, 1.06, 0], ['ui_bell', 180, 1.18, 1.12, 0]],
  // 萨拉丁：大马士革弯刀风沙疾斩 + 利刃脆击
  saladin:    [['wind_swoosh', 0, 1.06, 1.36, 950, 420], ['saber_cut', 90, 1.36, 1.08, 0], ['sword_strike', 160, 1.28, 1.12, 0]],
  // 汉尼拔·巴卡：阿尔卑斯战鼓震地 + 披甲战象沉重践踏
  hannibal:   [['war_drum', 0, 1.26, 0.88, 1300, 560], ['bass_hit', 120, 1.34, 0.74, 0], ['big_impact', 195, 1.26, 0.86, 0]],
  // 贞德：百合圣旗破风突刺 + 圣焰燃响
  joan:       [['fire_whoosh', 0, 1.24, 1.08, 950, 420], ['metal_whoosh', 65, 1.22, 1.04, 0], ['sword_strike', 165, 1.32, 1.02, 0]],
});

/**
 * 12 英杰专属大招棚录多轨编排：[sfxKey, delayMs, vol, rate, maxDurMs, fadeMs?]
 * 全部短中音轨自然播完不强截，长音轨配 1.0s~1.6s 柔和渐弱淡出。
 */
export const ULT_REAL_LAYERS = Object.freeze({
  // 李白 · 青莲剑歌：四连清脆真钢剑锋疾斩 + 重斩收尾
  libai: [
    ['sword_whoosh', 0, 1.18, 1.18, 0],
    ['sword_strike', 40, 1.28, 1.22, 0],
    ['sword_whoosh', 200, 1.18, 1.26, 0],
    ['sword_strike', 240, 1.30, 1.12, 0],
    ['sword_strike', 420, 1.35, 1.00, 0],
    ['metal_whoosh', 560, 1.25, 0.86, 0],
    ['sword_strike', 600, 1.42, 0.84, 0],
    ['deep_impact', 620, 1.18, 1.06, 0],
  ],
  // 刘秀 · 昆阳天陨：炽烈陨星高空尖啸坠落 + 毁天灭地双层大爆炸 + 滚雷重钟
  liuxiu: [
    ['meteor_whoosh', 0, 1.30, 0.96, 1850, 780],
    ['fire_whoosh', 120, 1.15, 0.92, 0],
    ['epic_explosion', 380, 1.55, 0.88, 0],
    ['explosion_hit', 420, 1.35, 0.86, 3600, 1300],
    ['thunder_boom', 480, 1.12, 0.85, 3600, 1300],
    ['gong_hit', 520, 1.45, 0.90, 0],
  ],
  // 曹操 · 挟令天下：黑虎震天狂啸 + 紫雷撕裂 + 湮灭重爆
  caocao: [
    ['lion_roar', 0, 1.35, 0.88, 0],
    ['thunder_boom', 140, 1.22, 0.96, 3400, 1250],
    ['metal_explosion', 320, 1.38, 0.86, 0],
    ['deep_impact', 380, 1.30, 0.90, 0],
  ],
  // 武则天 · 日月当空：烈焰金凤清越长啸 + 九天惊雷 + 皇权大钟玉玺镇压
  wuzetian: [
    ['eagle_call', 0, 1.35, 0.96, 0],
    ['ink_magic', 80, 1.35, 1.15, 0],
    ['thunder_boom', 220, 1.30, 0.98, 3500, 1300],
    ['epic_explosion', 360, 1.25, 0.96, 0],
    ['gong_hit', 380, 1.55, 0.96, 0],
  ],
  // 平阳昭公主 · 万箭齐发：战鼓催征 + 密集连发真弓箭破空齐射 + 穿阵重击
  pingyang: [
    ['war_drum', 0, 1.15, 1.10, 0],
    ['arrow_shot', 40, 1.28, 1.12, 0],
    ['arrow_whoosh', 120, 1.22, 1.18, 0],
    ['arrow_shot', 200, 1.28, 1.02, 0],
    ['arrow_whoosh', 280, 1.22, 1.24, 0],
    ['arrow_hit', 340, 1.20, 1.08, 0],
    ['arrow_shot', 370, 1.30, 0.96, 0],
    ['arrow_hit', 460, 1.25, 0.98, 0],
    ['deep_impact', 520, 1.20, 1.08, 0],
  ],
  // 韩信 · 囊沙决水：狂风决堤 + 双重洪涛巨浪拍击 + 战鼓重创
  hanxin: [
    ['war_drum', 0, 1.20, 1.02, 0],
    ['wind_swoosh', 40, 1.15, 0.96, 0],
    ['water_plunge', 160, 1.42, 0.94, 0],
    ['water_splash', 320, 1.38, 0.88, 0],
    ['deep_impact', 380, 1.28, 0.92, 0],
    ['water_plunge', 520, 1.20, 0.80, 0],
  ],
  // 卫青 · 铁壁车骑：震天战鼓 + 玄铁神盾轰然展开 + 铁骑冲阵爆裂
  weiqing: [
    ['war_drum', 0, 1.35, 0.96, 0],
    ['shield_clang', 120, 1.50, 0.76, 0],
    ['metal_explosion', 320, 1.40, 0.86, 0],
    ['big_impact', 380, 1.32, 0.94, 0],
  ],
  // 霍去病 · 封狼居胥：大漠狼王狂啸 + 熊熊烈焰冲锋 + 烈焰狼矛轰爆
  huoqubing: [
    ['wolf_howl', 0, 1.22, 1.10, 3200, 1200],
    ['fire_burn', 120, 1.35, 1.04, 0],
    ['sword_strike', 260, 1.28, 1.02, 0],
    ['fire_whoosh', 340, 1.25, 1.08, 0],
    ['epic_explosion', 440, 1.38, 0.96, 0],
  ],
  // 关羽 · 一刀断岳：狂风蓄刀 + 青龙偃月重刃断山劈斩 + 震天大钟
  guanyu: [
    ['wind_swoosh', 0, 1.18, 0.88, 0],
    ['metal_whoosh', 150, 1.28, 0.72, 0],
    ['sword_strike', 280, 1.45, 0.68, 0],
    ['metal_explosion', 330, 1.38, 0.84, 0],
    ['gong_hit', 360, 1.55, 0.92, 0],
  ],
  // 秦良玉 · 穿云三连：三段递增白杆枪破空穿刺 + 破阵金爆
  qinliangyu: [
    ['dagger_whoosh', 0, 1.22, 1.16, 0],
    ['sword_strike', 45, 1.26, 1.24, 0],
    ['dagger_whoosh', 230, 1.25, 1.06, 0],
    ['sword_strike', 275, 1.30, 1.12, 0],
    ['metal_whoosh', 450, 1.30, 0.92, 0],
    ['sword_strike', 495, 1.40, 0.92, 0],
    ['metal_explosion', 520, 1.30, 0.98, 0],
  ],
  // 李清照 · 声声慢：水墨词卷狂澜 + 清雅玉磬回春 + 墨浪席卷
  liqingzhao: [
    ['ink_magic', 0, 1.55, 1.02, 0],
    ['wind_swoosh', 120, 1.20, 1.06, 0],
    ['ui_chime', 220, 1.40, 1.00, 0],
    ['ink_magic', 380, 1.50, 1.16, 0],
    ['deep_impact', 460, 0.95, 1.12, 0],
  ],
  // 吕雉 · 椒房蛇影：玄蛇喷毒厉嘶 + 凶蟒狂扑噬咬 + 毒爆重创
  lvzhi: [
    ['snake_venom', 0, 1.38, 0.98, 0],
    ['lion_roar', 120, 0.95, 0.74, 0],
    ['snake_venom', 260, 1.35, 0.86, 0],
    ['metal_explosion', 360, 1.28, 0.92, 0],
    ['deep_impact', 420, 1.25, 0.90, 0],
  ],
  // 独孤伽罗 · 二圣凤诏：紫金凤诏聚势 + 玉磬共鸣 + 蓄力倾泻重爆 + 玄盾轰然展开 + 古钟回响
  dugujialuo: [
    ['ink_magic', 0, 1.48, 1.04, 0],
    ['ui_chime', 90, 1.32, 1.06, 0],
    ['metal_explosion', 300, 1.40, 0.90, 0],
    ['shield_clang', 430, 1.45, 0.88, 0],
    ['gong_hit', 460, 1.65, 0.96, 0],
  ],
  // 诸葛亮 · 卧龙八阵：狂风起阵 + 卧龙八卦玄光 + 九天星雷震裂 + 白龙护盾 + 镇阵大钟
  zhugeliang: [
    ['wind_swoosh', 0, 1.22, 0.96, 0],
    ['ink_magic', 90, 1.48, 1.08, 0],
    ['thunder_boom', 240, 1.30, 0.96, 3500, 1300],
    ['shield_clang', 380, 1.35, 0.95, 0],
    ['gong_hit', 420, 1.55, 0.94, 0],
  ],
  // 周瑜 · 赤壁焚江：东风呼啸 + 战鼓催征 + 熊熊烈焰冲天 + 赤壁火船连环引爆
  zhouyu: [
    ['wind_swoosh', 0, 1.18, 0.92, 0],
    ['war_drum', 40, 1.25, 1.02, 0],
    ['fire_burn', 120, 1.45, 0.96, 0],
    ['fire_whoosh', 260, 1.32, 0.98, 0],
    ['epic_explosion', 380, 1.50, 0.90, 0],
    ['explosion_hit', 520, 1.30, 0.94, 3400, 1250],
  ],
  // 长孙皇后 · 贞观暖灯：暖灯灵韵 + 玉磬铃鸣齐响 + 圣光涤荡 + 祥瑞赐福余韵
  zhangsun: [
    ['ink_magic', 0, 1.45, 1.00, 0],
    ['ui_chime', 100, 1.40, 1.02, 0],
    ['ui_bell', 240, 1.15, 1.06, 0],
    ['deep_impact', 340, 1.08, 1.08, 0],
    ['gong_hit', 380, 1.55, 1.04, 0],
  ],
  // 姬发 · 牧野鹰扬：西周战鼓震天 + 千军战车轰隆三连冲撞 + 青铜大钟
  jifa: [
    ['war_drum', 0, 1.40, 0.96, 0],
    ['metal_whoosh', 90, 1.25, 0.82, 0],
    ['big_impact', 220, 1.38, 0.92, 0],
    ['metal_explosion', 420, 1.36, 0.88, 0],
    ['epic_explosion', 620, 1.46, 0.84, 0],
    ['gong_hit', 680, 1.55, 0.92, 0],
  ],
  // 谢道韫 · 飞絮四影斩：寒风起势 + 四道冰封剑影高速「×」字连闪 + 晶霜冰封鸣响
  xiedaoyun: [
    ['wind_swoosh', 0, 1.25, 1.35, 1500, 680],
    ['dagger_whoosh', 80, 1.24, 1.36, 0],
    ['sword_strike', 120, 1.28, 1.34, 0],
    ['dagger_whoosh', 270, 1.24, 1.26, 0],
    ['sword_strike', 310, 1.30, 1.24, 0],
    ['dagger_whoosh', 460, 1.26, 1.18, 0],
    ['sword_strike', 500, 1.32, 1.15, 0],
    ['sword_whoosh', 650, 1.30, 1.12, 0],
    ['sword_strike', 690, 1.40, 1.06, 0],
    ['ui_chime', 730, 1.48, 1.38, 0],
  ],
  // 班昭 · 汉书浑天：墨韵流光 + 浑天仪星轨共振 + 双重星束落定 + 古钟余韵
  banzhao: [
    ['ink_magic', 0, 1.50, 1.02, 0],
    ['ui_chime', 110, 1.38, 1.12, 0],
    ['ui_bell', 240, 1.22, 1.04, 0],
    ['deep_impact', 400, 1.24, 1.02, 0],
    ['metal_explosion', 560, 1.18, 1.06, 0],
    ['gong_hit', 600, 1.50, 1.02, 0],
  ],
  // 墨子 · 墨守玄盾：青铜机关展开 + 双重玄盾鸣金 + 墨守大阵镇守钟声
  mozi: [
    ['wood_hit', 0, 1.22, 0.86, 0],
    ['shield_clang', 80, 1.48, 0.88, 0],
    ['ui_bell', 220, 1.28, 0.96, 0],
    ['shield_clang', 360, 1.55, 0.78, 0],
    ['deep_impact', 440, 1.32, 0.86, 0],
    ['gong_hit', 480, 1.65, 0.90, 0],
  ],
  // 冒顿单于 · 鸣镝破阵：草原狼嚎 + 战鼓催阵 + 两段烈焰鸣镝连射破甲爆裂
  modu: [
    ['wolf_howl', 0, 1.12, 1.02, 1400, 620],
    ['war_drum', 40, 1.30, 0.96, 0],
    ['arrow_shot', 140, 1.38, 0.92, 0],
    ['fire_whoosh', 180, 1.28, 1.08, 0],
    ['explosion_hit', 310, 1.32, 0.98, 2200, 900],
    ['arrow_shot', 420, 1.42, 0.88, 0],
    ['epic_explosion', 560, 1.46, 0.92, 0],
  ],
  // 蒙恬 · 筑城御胡：秦军战鼓 + 重戈轰裂山河 + 金石长城盾壁轰然升起 + 古钟镇边
  mengtian: [
    ['war_drum', 0, 1.38, 0.92, 0],
    ['metal_whoosh', 100, 1.32, 0.76, 0],
    ['big_impact', 260, 1.48, 0.86, 0],
    ['shield_clang', 360, 1.52, 0.82, 0],
    ['deep_impact', 460, 1.36, 0.84, 0],
    ['gong_hit', 520, 1.60, 0.90, 0],
  ],
  // 勾践 · 剑吞三吴：越军战鼓催阵 + 蓄势重剑破空一击 + 金属轰爆 + 越王古钟
  goujian: [
    ['war_drum', 0, 1.34, 0.96, 0],
    ['metal_whoosh', 120, 1.30, 0.78, 0],
    ['sword_strike', 260, 1.48, 0.74, 0],
    ['metal_explosion', 320, 1.42, 0.86, 0],
    ['big_impact', 380, 1.38, 0.88, 0],
    ['gong_hit', 420, 1.55, 0.92, 0],
  ],
  // 邓绥 · 玉璧临朝：翡翠灵韵流光 + 双玉璧清磬连击 + 夺势吸能共鸣 + 宫廷古钟
  dengsui: [
    ['ink_magic', 0, 1.48, 1.06, 0],
    ['ui_chime', 100, 1.42, 1.16, 0],
    ['wind_swoosh', 200, 1.15, 1.24, 1500, 680],
    ['ui_bell', 320, 1.30, 1.08, 0],
    ['deep_impact', 420, 1.20, 1.04, 0],
    ['ui_chime', 540, 1.45, 1.26, 0],
    ['gong_hit', 580, 1.50, 1.02, 0],
  ],
  // 元宏 · 革故鼎新：苍狼长啸 + 巨剑天降劈石 + 龙吟轰爆 + 改制古钟
  tuobahong: [
    ['wolf_howl', 0, 1.10, 1.06, 1500, 680],
    ['metal_whoosh', 120, 1.32, 0.80, 0],
    ['sword_strike', 290, 1.48, 0.74, 0],
    ['epic_explosion', 340, 1.42, 0.88, 0],
    ['gong_hit', 420, 1.55, 0.94, 0],
  ],
  // 郭嘉 · 遗计：幽火风啸 + 封印锁链绷断 + 幽青冥火炸裂
  guojia: [
    ['ink_magic', 0, 1.48, 0.88, 0],
    ['wind_swoosh', 110, 1.22, 1.12, 1600, 720],
    ['fire_whoosh', 240, 1.32, 1.08, 0],
    ['metal_explosion', 350, 1.36, 0.94, 0],
    ['deep_impact', 430, 1.28, 0.90, 0],
  ],
  // 大禹 · 九州定鼎：合围洪涛奔涌 + 上古青铜巨鼎天降镇压 + 惊涛拍岸 + 古钟
  dayu: [
    ['water_plunge', 0, 1.44, 0.86, 0],
    ['water_splash', 160, 1.38, 0.88, 0],
    ['big_impact', 320, 1.52, 0.82, 0],
    ['shield_clang', 360, 1.35, 0.72, 0],
    ['gong_hit', 440, 1.62, 0.86, 0],
  ],
  // 宓妃 · 洛神赋：水月清磬 + 双镜碧波穿梭 + 灵鲤跃水回响
  mifei: [
    ['ui_chime', 0, 1.44, 1.18, 0],
    ['water_splash', 110, 1.36, 1.12, 0],
    ['ink_magic', 240, 1.42, 1.16, 0],
    ['water_plunge', 390, 1.32, 1.18, 0],
    ['ui_chime', 520, 1.48, 1.28, 0],
  ],
  // 上官婉儿 · 诏书宣判：展卷清风 + 朱笔凌厉疾划 + 女相玉印重重盖章镇压
  shangguan: [
    ['wind_swoosh', 0, 1.15, 1.22, 1400, 620],
    ['dagger_whoosh', 120, 1.30, 1.18, 0],
    ['ink_magic', 210, 1.45, 1.08, 0],
    ['big_impact', 370, 1.48, 0.92, 0],
    ['gong_hit', 420, 1.55, 0.98, 0],
  ],
  // 王昭君 · 和亲止戈：清越琵琶玉磬 + 雪雁振翅长风 + 和亲古钟结界余韵
  wangzhaojun: [
    ['ui_chime', 0, 1.48, 1.06, 0],
    ['ui_bell', 140, 1.34, 1.08, 0],
    ['wind_swoosh', 240, 1.18, 1.15, 1800, 820],
    ['ui_chime', 420, 1.46, 1.22, 0],
    ['gong_hit', 480, 1.52, 1.00, 0],
  ],
  // 苏轼 · 定风波：竹林狂风起势 + 踏竹三连轻功破风 + 头顶重斩断雨放晴
  sushi: [
    ['wind_swoosh', 0, 1.28, 1.18, 1800, 780],
    ['wood_hit', 140, 1.18, 1.35, 0],
    ['dagger_whoosh', 280, 1.22, 1.32, 0],
    ['wood_hit', 420, 1.20, 1.42, 0],
    ['sword_whoosh', 560, 1.30, 1.04, 0],
    ['sword_strike', 680, 1.48, 0.88, 0],
    ['water_splash', 720, 1.26, 1.05, 0],
    ['ui_chime', 820, 1.28, 1.16, 0],
  ],
  // 西施 · 沉鱼落渊：溪流涨潮水涌 + 双鱼潜渊入水 + 清越月华玉磬
  xishi: [
    ['water_splash', 0, 1.36, 1.06, 0],
    ['ink_magic', 120, 1.44, 1.14, 0],
    ['water_plunge', 320, 1.42, 1.02, 0],
    ['ui_chime', 460, 1.46, 1.22, 0],
    ['water_splash', 580, 1.32, 0.94, 0],
  ],
  // 万户 · 万户飞天：四十七箭烈焰冲霄 + 陨星划破苍穹 + 天外巨星坠地核爆 + 星穹大钟
  wanhu: [
    ['fire_whoosh', 0, 1.32, 1.04, 1100, 480],
    ['meteor_whoosh', 120, 1.36, 0.98, 1650, 720],
    ['epic_explosion', 480, 1.52, 0.90, 0],
    ['explosion_hit', 540, 1.34, 0.88, 2800, 1100],
    ['gong_hit', 600, 1.46, 0.96, 0],
  ],
  // 华佗 · 青囊散疫：玉磬起阵 + 青碧水墨药雾翻涌 + 疾风卷瘴 + 疫毒灌体与双重毒爆重震
  huatuo: [
    ['ui_chime', 0, 1.38, 1.18, 0],
    ['ink_magic', 90, 1.44, 1.08, 0],
    ['wind_swoosh', 200, 1.24, 1.12, 1300, 560],
    ['snake_venom', 360, 1.30, 1.04, 0],
    ['deep_impact', 640, 1.38, 0.96, 0],
    ['explosion_hit', 840, 1.24, 1.04, 2100, 920],
  ],
  // 貂蝉 · 闭月莲华：旋舞樱绫起风 + 三拍轻盈团扇水袖连切 + 魅惑银铃余韵
  diaochan: [
    ['wind_swoosh', 0, 1.18, 1.32, 1350, 580],
    ['dagger_whoosh', 120, 1.22, 1.34, 0],
    ['ui_chime', 200, 1.34, 1.28, 0],
    ['dagger_whoosh', 360, 1.24, 1.26, 0],
    ['ui_chime', 460, 1.38, 1.38, 0],
    ['dagger_whoosh', 600, 1.28, 1.18, 0],
    ['ui_bell', 690, 1.36, 1.22, 0],
  ],
  // 杨玉环 · 霓裳羽衣：霓裳羽衣锦霞灵韵 + 盛唐清磬与钟铃齐鸣 + 牡丹盛放古钟回响
  yangyuhuan: [
    ['ink_magic', 0, 1.48, 1.08, 0],
    ['wind_swoosh', 90, 1.16, 1.12, 1400, 620],
    ['ui_chime', 220, 1.44, 1.14, 0],
    ['ui_bell', 400, 1.32, 1.08, 0],
    ['gong_hit', 480, 1.50, 1.02, 0],
  ],
  // 赵云 · 七探盘蛇：银龙破风 + 七段迅捷递增枪刺连击 + 坠落震天重砸
  zhaoyun: [
    ['wind_swoosh', 0, 1.22, 1.24, 1300, 560],
    ['dagger_whoosh', 90, 1.20, 1.28, 0],
    ['sword_strike', 140, 1.24, 1.30, 0],
    ['dagger_whoosh', 270, 1.22, 1.22, 0],
    ['sword_strike', 320, 1.26, 1.20, 0],
    ['dagger_whoosh', 450, 1.24, 1.14, 0],
    ['sword_strike', 500, 1.30, 1.10, 0],
    ['metal_whoosh', 630, 1.28, 0.96, 0],
    ['sword_strike', 690, 1.38, 0.92, 0],
    ['big_impact', 920, 1.48, 0.94, 0],
    ['gong_hit', 980, 1.42, 0.98, 0],
  ],
  // 刘备 · 仁义无双：四连雌雄双股剑交错合璧斩 + 清越玉磬 + 仁义归一重震
  liubei: [
    ['sword_whoosh', 0, 1.24, 1.16, 0],
    ['sword_strike', 80, 1.28, 1.20, 0],
    ['sword_whoosh', 240, 1.24, 1.04, 0],
    ['sword_strike', 310, 1.32, 1.06, 0],
    ['metal_whoosh', 470, 1.28, 0.96, 0],
    ['sword_strike', 540, 1.36, 0.94, 0],
    ['sword_strike', 730, 1.44, 0.86, 0],
    ['ui_chime', 780, 1.36, 1.12, 0],
    ['deep_impact', 810, 1.26, 0.96, 0],
  ],
  // 孙权 · 坐断东南：江东战鼓 + 虎啸震威 + 金铁玄盾重展 + 霸主古钟
  sunquan: [
    ['war_drum', 0, 1.34, 0.96, 0],
    ['lion_roar', 70, 1.28, 0.94, 0],
    ['shield_clang', 220, 1.50, 0.82, 0],
    ['shield_clang', 430, 1.46, 0.92, 0],
    ['deep_impact', 480, 1.28, 0.90, 0],
    ['gong_hit', 520, 1.58, 0.92, 0],
  ],
  // 阴丽华 · 蝶影齐鸣：空灵星尘振翅 + 玉磬铃鸣共鸣 + 幽蝶光束齐射贯击
  yinlihua: [
    ['crystal_glitter', 0, 1.38, 1.08, 1100, 440],
    ['ui_chime', 110, 1.40, 1.18, 0],
    ['ui_bell', 240, 1.26, 1.22, 0],
    ['ink_magic', 340, 1.44, 1.16, 0],
    ['lightning_whip', 500, 1.26, 1.32, 0],
    ['deep_impact', 560, 1.18, 1.10, 0],
  ],
  // 宋应星 · 巧夺天工：机关齿轮三段加速蓄力 → 猛烈直线冲撞 → 过载熔毁爆裂散架
  songyingxing: [
    ['clock_tick', 0, 1.32, 1.12, 320, 120],
    ['clock_tick', 210, 1.38, 1.38, 320, 120],
    ['clock_tick', 430, 1.44, 1.72, 320, 120],
    ['fire_whoosh', 460, 1.20, 1.16, 620, 240],
    ['meteor_whoosh', 740, 1.30, 1.18, 620, 220],
    ['metal_whoosh', 760, 1.36, 0.86, 0],
    ['big_impact', 930, 1.50, 0.94, 0],
    ['wood_hit', 945, 1.46, 0.80, 0],
    ['epic_explosion', 1190, 1.48, 0.96, 0],
    ['metal_explosion', 1205, 1.40, 0.94, 0],
    ['wood_hit', 1240, 1.36, 1.14, 0],
  ],
  // 岳飞 · 满江红：岳家军震天战鼓 + 金翅大鹏长鸣破云 + 沥泉神枪贯阵 + 直捣黄龙古钟轰鸣
  yuefei: [
    ['war_drum', 0, 1.42, 0.96, 0],
    ['eagle_call', 80, 1.38, 0.96, 0],
    ['metal_whoosh', 360, 1.32, 0.94, 0],
    ['sword_strike', 460, 1.42, 0.92, 0],
    ['wind_swoosh', 680, 1.24, 1.18, 1100, 480],
    ['big_impact', 860, 1.48, 0.92, 0],
    ['gong_hit', 940, 1.56, 0.94, 0],
  ],
  // 奢香夫人 · 引蛊归巢：彝族银铃清响 + 灵蛊法阵共鸣 + 炽焰噬生爆发 + 翡翠回春归巢钟鸣
  shexiang: [
    ['ui_chime', 0, 1.34, 1.24, 0],
    ['ink_magic', 90, 1.42, 1.06, 0],
    ['fire_whoosh', 280, 1.32, 1.04, 1050, 460],
    ['snake_venom', 480, 1.12, 1.14, 900, 380],
    ['epic_explosion', 740, 1.34, 1.04, 0],
    ['ui_bell', 1120, 1.30, 1.18, 0],
    ['ui_chime', 1180, 1.44, 1.30, 0],
  ],
  // 萧绰 · 御驾亲征：大辽战鼓催阵 + 海东青清越长鸣 + 霜鞭破风爆裂 + 苍穹连环俯冲重击 + 霸主古钟
  xiaochuo: [
    ['war_drum', 0, 1.36, 1.00, 0],
    ['eagle_call', 95, 1.36, 1.08, 0],
    ['lightning_whip', 260, 1.34, 1.12, 0],
    ['wind_swoosh', 440, 1.26, 1.24, 1150, 480],
    ['metal_explosion', 720, 1.36, 0.96, 0],
    ['dagger_whoosh', 940, 1.24, 1.26, 0],
    ['big_impact', 1020, 1.42, 0.96, 0],
    ['gong_hit', 1100, 1.48, 0.98, 0],
  ],
  // 屋大维 · 奥古斯都：罗马军团齐步战鼓 + 三连投枪破空 + 金鹰战旗插地震天古钟
  octavian: [
    ['war_drum', 0, 1.40, 0.96, 0],
    ['shield_clang', 120, 1.32, 0.90, 0],
    ['arrow_whoosh', 240, 1.26, 1.08, 0],
    ['arrow_whoosh', 360, 1.26, 1.14, 0],
    ['arrow_hit', 480, 1.30, 0.98, 0],
    ['big_impact', 760, 1.48, 0.92, 0],
    ['gong_hit', 820, 1.56, 0.96, 0],
  ],
  // 汉谟拉比 · 法典宣判：青金法印共鸣 + 双链锁身金铁铿锵 + 黑玄武岩法碑轰天镇压
  hammurabi: [
    ['ink_magic', 0, 1.38, 0.94, 0],
    ['shield_clang', 220, 1.36, 0.84, 0],
    ['shield_clang', 380, 1.38, 0.94, 0],
    ['deep_impact', 680, 1.46, 0.82, 0],
    ['big_impact', 760, 1.52, 0.84, 0],
    ['gong_hit', 820, 1.58, 0.88, 0],
  ],
  // 牛顿 · 万有引力：星图深渊低鸣 + 巨型引力苹果破空坠落 + 三棱镜七彩光谱星爆
  newton: [
    ['ink_magic', 0, 1.36, 1.06, 0],
    ['crystal_glitter', 120, 1.32, 1.02, 1100, 440],
    ['meteor_whoosh', 340, 1.32, 1.12, 1200, 500],
    ['big_impact', 780, 1.46, 0.96, 0],
    ['crystal_glitter', 820, 1.48, 1.18, 1300, 540],
    ['ui_chime', 880, 1.42, 1.24, 0],
  ],
  // 克娄巴特拉七世 · 尼罗之吻：黄金权杖灵韵 + 圣蛇高弧破风 + 翡翠毒牙猛噬
  cleopatra: [
    ['ui_chime', 0, 1.34, 1.14, 0],
    ['ink_magic', 90, 1.40, 1.08, 0],
    ['wind_swoosh', 260, 1.24, 1.28, 1100, 480],
    ['snake_venom', 580, 1.46, 0.96, 0],
    ['explosion_hit', 740, 1.32, 1.08, 1800, 780],
    ['ui_bell', 840, 1.28, 1.18, 0],
  ],
  // 阿育王 · 四狮石柱：正法转轮梵钟清鸣 + 圣莲绽放 + 烈焰四狮石柱镇压轰鸣
  ashoka: [
    ['ui_bell', 0, 1.38, 1.02, 0],
    ['ui_chime', 140, 1.42, 1.12, 0],
    ['fire_whoosh', 340, 1.28, 1.00, 1150, 480],
    ['big_impact', 740, 1.48, 0.88, 0],
    ['gong_hit', 800, 1.62, 0.92, 0],
  ],
  // 萨拉丁 · 新月圣战：沙漠烈风疾掠 + 三段大马士革弯刀交错瞬斩 + 黄金架势盾碎裂
  saladin: [
    ['wind_swoosh', 0, 1.22, 1.32, 1150, 480],
    ['saber_cut', 160, 1.36, 1.16, 380, 160],
    ['saber_cut', 400, 1.40, 1.04, 380, 160],
    ['saber_cut', 640, 1.48, 0.92, 0],
    ['shield_clang', 780, 1.46, 0.80, 0],
    ['metal_explosion', 820, 1.42, 1.02, 0],
  ],
  // 汉尼拔·巴卡 · 战象越山：阿尔卑斯暴雪怒风 + 战鼓齐鸣 + 披甲象群连环震地轰踏
  hannibal: [
    ['war_drum', 0, 1.44, 0.88, 0],
    ['wind_swoosh', 90, 1.24, 1.10, 1450, 620],
    ['bass_hit', 340, 1.42, 0.72, 0],
    ['big_impact', 560, 1.46, 0.84, 0],
    ['epic_explosion', 800, 1.48, 0.88, 0],
    ['gong_hit', 880, 1.44, 0.86, 0],
  ],
  // 贞德 · 百合圣旗：圣焰战旗猎猎展空 + 烈焰火凤冲霄振翅 + 炽金圣光轰爆与圣堂古钟
  joan: [
    ['fire_whoosh', 0, 1.38, 1.04, 1300, 560],
    ['ui_bell', 120, 1.32, 1.12, 0],
    ['wind_swoosh', 340, 1.28, 1.22, 1150, 480],
    ['epic_explosion', 740, 1.46, 0.96, 0],
    ['gong_hit', 800, 1.56, 1.04, 0],
  ],
});

/**
 * 12 款金皮专属普攻棚录多轨混音（key: `${heroId}_${skinId}`）
 * 纯净战斗爽感原则：全部对齐真枪实录的干脆利落标准，零动物怪叫、零突兀噪音。
 */
export const GOLD_ATK_LAYERS = Object.freeze({
  // 李白·永夜诗爵：极脆西洋银细剑疾斩
  libai_dracula:      [['saber_cut', 20, 1.38, 1.12, 0]],
  // 曹操·圣诞送礼：纯净清脆圣诞雪橇银铃轻摇
  caocao_santa:       [['santa_sleigh', 0, 1.32, 1.08, 650, 260]],
  // 平阳昭公主·金宴暗锋：纯净单发 9mm 现代手枪实录
  pingyang_gala:      [['pistol_shot', 35, 1.42, 1.00, 0]],
  // 霍去病·二郎真君：极脆天眼神雷瞬劈
  huoqubing_erlang:   [['lightning_whip', 25, 1.38, 1.04, 0]],
  // 关羽·奥丁圣战：沉厚雷枪贯刺电鸣
  guanyu_odin:        [['lightning_whip', 30, 1.38, 0.76, 0]],
  // 秦良玉·雪狐领航：纯净超跑高速掠过呼啸
  qinliangyu_racer:   [['racer_driveby', 0, 1.38, 1.16, 900, 340]],
  // 周瑜·修罗炼狱：炼狱火球骤燃 + 重剑金铁劈击
  zhouyu_asura:       [['asura_fireball', 0, 1.24, 1.04, 820, 340], ['asura_smash', 120, 1.34, 0.94, 0]],
  // 谢道韫·蓝蔷薇：纯净清脆的西洋细剑斩击声
  xiedaoyun_bluerose: [['saber_cut', 0, 1.38, 1.28, 0]],
  // 冒顿单于·西部牛仔：纯净单发经典左轮手枪实录
  modu_cowboy:        [['revolver_shot', 35, 1.45, 1.00, 0]],
  // 王昭君·紫夜魔女：纯净梦幻魔杖星尘挥扫
  wangzhaojun_witch:  [['witch_wand', 0, 1.42, 1.04, 880, 340]],
  // 花木兰·兔子女仆：清脆冰块落杯声
  huamulan_maid:      [['maid_ice_drop', 10, 1.32, 1.06, 780, 300]],
  // 西施·三时茶话：古董怀表清脆滴答 + 水晶茶杯轻碰
  xishi_modern:       [['clock_tick', 0, 1.85, 1.04, 0], ['tea_clink', 135, 1.24, 1.06, 0]],
  // 貂蝉·堕落之翼：暗黑羽翼轻拂 + 锋利堕羽银切 + 哥特小调拨弦余韵（零电子音）
  diaochan_fallen:    [['dc_fallen_atk', 0, 1.44, 1.00, 0]],
  // 杨玉环·精灵仙踪：纯原声森林竖琴上行琶音 + 轻柔丝带拂风（零电子音）
  yangyuhuan_elf:     [['yyh_elf_atk', 0, 1.46, 1.00, 0]],
  // 诸葛亮·御龙九霄：折扇黑金岚风 + 古筝五声疾扫 + 金雷脆劈
  zhugeliang_dragon:  [['zg_dragon_atk', 0, 1.44, 1.00, 0]],
  // 刘秀·王牌特工：干脆利落的双枪二连点射
  liuxiu_agent:       [['pistol_shot', 15, 1.38, 1.02, 360, 160], ['pistol_shot', 135, 1.40, 0.98, 0]],
  // 蒙恬·曜沙法老：埃及弗里吉亚乌德/竖琴急扫 + 黄金双刃战斧破风重劈 + 青铜圣盾余鸣
  mengtian_pharaoh:   [['mt_pharaoh_atk', 0, 1.46, 1.00, 0]],
  // 赵云·苍穹龙骑：三连龙翼蓝晶圣枪贯穿 + 棱镜水晶泛音琶音
  zhaoyun_knight:     [['zy_knight_atk', 0, 1.46, 1.00, 0]],
  // 阴丽华·星翼机蝶：光翼推进升空 + 机蝶全息航迹晶鸣 + 六边形炮口锁定音
  yinlihua_seraph:    [['ylh_seraph_atk', 0, 1.46, 1.00, 0]],
  // 牛顿·神明与我：宏伟教堂管风琴与唱诗班属五度起手 → 辉煌大调全音栓+巴黎圣母院级青铜主钟+定音鼓重落
  newton_deity:       [['nw_deity_atk', 0, 1.48, 1.00, 0]],
});

/**
 * 12 款金皮专属大招棚录多轨混音（key: `${heroId}_${skinId}`）
 * 干净、精准卡拍、纯正适配：无怪异低噪、无违和过门音乐、无动物怪叫。
 */
export const GOLD_ULT_LAYERS = Object.freeze({
  // 李白·永夜诗爵：极度干脆的四连西洋银细剑高速交叉连斩 + 终结重斩
  libai_dracula: [
    ['saber_cut', 80, 1.26, 1.14, 380, 160],
    ['saber_cut', 280, 1.30, 1.22, 380, 160],
    ['saber_cut', 480, 1.34, 1.30, 380, 160],
    ['saber_cut', 700, 1.46, 0.96, 0],
  ],
  // 曹操·圣诞送礼：正宗《铃儿响叮当》「叮叮当、叮叮当、铃儿响叮当」经典副歌旋律！
  caocao_santa: [
    ['jingle_bells', 0, 1.46, 1.00, 0],
  ],
  // 平阳昭公主·金宴暗锋：纯净四连发 9mm 手枪精准点射 + 沙漠之鹰重弹收尾
  pingyang_gala: [
    ['pistol_shot', 120, 1.34, 1.00, 420, 220],
    ['pistol_shot', 270, 1.36, 1.03, 420, 220],
    ['pistol_shot', 420, 1.38, 0.98, 420, 220],
    ['pistol_shot', 570, 1.40, 1.04, 420, 220],
    ['deagle_shot', 740, 1.48, 1.00, 0],
  ],
  // 霍去病·二郎真君：两记极脆天眼神雷鞭劈 + 九霄高压神雷轰顶劈爆
  huoqubing_erlang: [
    ['lightning_whip', 80, 1.34, 1.12, 420, 180],
    ['lightning_whip', 380, 1.38, 1.00, 420, 180],
    ['lightning_blast', 680, 1.50, 1.04, 1800, 720],
  ],
  // 关羽·奥丁圣战：神枪破空蓄力疾啸 + 永恒之枪苍穹神雷贯地劈爆
  guanyu_odin: [
    ['metal_whoosh', 60, 1.30, 0.84, 0],
    ['lightning_blast', 560, 1.52, 0.92, 1850, 760],
    ['metal_explosion', 680, 1.24, 0.88, 1400, 620],
  ],
  // 秦良玉·雪狐领航：三段干净凌厉、速度递进的超跑疾驰音爆漂移掠过
  qinliangyu_racer: [
    ['racer_driveby', 0, 1.28, 1.24, 700, 260],
    ['racer_driveby', 330, 1.34, 1.12, 740, 280],
    ['racer_driveby', 660, 1.46, 0.96, 1550, 580],
  ],
  // 周瑜·修罗炼狱：炼狱火海爆燃 + 修罗巨剑劈裂金铁 + 震撼炼狱重爆
  zhouyu_asura: [
    ['asura_fireball', 60, 1.34, 0.96, 1150, 450],
    ['asura_smash', 560, 1.48, 0.88, 0],
    ['asura_hit', 620, 1.44, 0.92, 1600, 660],
  ],
  // 谢道韫·蓝蔷薇：维瓦尔第《四季·冬》优雅冷艳独奏小提琴 + 初版四连极脆西洋细剑斩击 + 空灵晶鸣收尾
  xiedaoyun_bluerose: [
    ['bluerose_violin', 0, 1.46, 1.00, 0],
    ['saber_cut', 80, 1.06, 1.28, 340, 150],
    ['saber_cut', 280, 1.12, 1.36, 340, 150],
    ['saber_cut', 480, 1.18, 1.24, 340, 150],
    ['saber_cut', 680, 1.28, 1.42, 380, 160],
    ['ui_chime', 820, 1.32, 1.44, 0],
  ],
  // 冒顿单于·西部牛仔：极短左轮拨仓起手 + 五连左轮扇击 + 经典左轮荒野回声终结弹
  modu_cowboy: [
    ['revolver_spin', 0, 1.18, 1.00, 0],
    ['revolver_fan', 190, 1.34, 1.02, 380, 200],
    ['revolver_fan', 310, 1.36, 0.99, 380, 200],
    ['revolver_fan', 430, 1.38, 1.03, 380, 200],
    ['revolver_fan', 550, 1.40, 0.98, 380, 200],
    ['revolver_fan', 670, 1.42, 1.01, 380, 200],
    ['revolver_shot', 810, 1.52, 0.98, 0],
  ],
  // 王昭君·紫夜魔女：纯净梦幻魔杖星辉凝聚 + 璀璨水晶魔法星尘绽放
  wangzhaojun_witch: [
    ['witch_wand', 0, 1.36, 1.04, 860, 340],
    ['crystal_glitter', 340, 1.38, 1.08, 1100, 440],
    ['witch_fairy', 680, 1.44, 1.04, 1750, 720],
  ],
  // 花木兰·兔子女仆：琥珀冰茶畅快倾倒 + 清脆冰块落杯 + 俏皮咖啡厅服务铃「叮！」收尾
  huamulan_maid: [
    ['maid_ice_pour', 0, 1.36, 1.04, 1150, 400],
    ['maid_ice_drop', 520, 1.34, 1.06, 860, 320],
    ['maid_service', 820, 1.36, 1.02, 0],
  ],
  // 西施·三时茶话：经典威斯敏斯特大本钟到点报时旋律 → 沉浑压迫整点大钟「当——！」
  xishi_modern: [
    ['westminster', 0, 1.50, 1.00, 0],
  ],
  // 貂蝉·堕落之翼：哥特和声小调暗黑竖琴 + 堕落巨翼破风 → 三段锋利堕羽交叉斩 → 深沉大教堂古铜镇钟
  diaochan_fallen: [
    ['dc_fallen_ult', 0, 1.48, 1.00, 0],
  ],
  // 杨玉环·精灵仙踪：纯原声竖琴掷出金苹果 → 两个八度仙境竖琴滑音唤来群精灵 → 暖金童话和弦漩涡绽放（零电子音）
  yangyuhuan_elf: [
    ['yyh_elf_ult', 0, 1.50, 1.00, 0],
  ],
  // 诸葛亮·御龙九霄：帝王战鼓 + 五声古筝风暴疾扫 → 九霄黑金神雷轰击 → 恢宏青铜古钟余韵
  zhugeliang_dragon: [
    ['zg_dragon_ult', 0, 1.48, 1.00, 0],
  ],
  // 刘秀·王牌特工：全新独立电影级战术电台女声「Missile away!」+ 现代导弹弹射喷射多普勒俯冲 → 独立核爆冲击波与蘑菇云气浪（零复用原皮爆炸与回声）
  liuxiu_agent: [
    ['lx_agent_ult', 0, 1.52, 1.00, 0],
  ],
  // 蒙恬·曜沙法老：埃及神殿战鼓与弗里吉亚竖琴大琶音 → 阿努比斯破沙扑袭 → 黄金金字塔镇压与太阳神钟长鸣
  mengtian_pharaoh: [
    ['mt_pharaoh_ult', 0, 1.50, 1.00, 0],
  ],
  // 赵云·苍穹龙骑：圣殿竖琴辉煌起手 → 七段蓝晶圣枪左右交错音爆穿刺 → 琉璃圣龙俯冲砸地晶爆与大圣堂钟鸣
  zhaoyun_knight: [
    ['zy_knight_ult', 0, 1.50, 1.00, 0],
  ],
  // 阴丽华·星翼机蝶：光翼超载升空竖琴扫弦 → 三机蝶立体锁定清鸣 → 四连粒子激光交叉点射与棱镜星爆钟鸣
  yinlihua_seraph: [
    ['ylh_seraph_ult', 0, 1.50, 1.00, 0],
  ],
  // 牛顿·神明与我（常规质量 & 试看）：哥特大教堂32尺管风琴全音栓 + 48人教堂混声唱诗班四步圣咏 → 皮卡第大调双青铜主钟震落
  newton_deity: [
    ['nw_deity_ult', 0, 1.52, 1.00, 0],
  ],
  // 牛顿·神明与我（满质量+30 全屏奥义）：修道院低声圣咏展开 → 神谕钟融合合唱冲顶 + 定音鼓滚奏 → 65ms抽真空静默 → 创世满栓管风琴与大合唱超新星轰鸣
  newton_deity_full: [
    ['nw_deity_ult_full', 0, 1.56, 1.00, 0],
  ],
});
