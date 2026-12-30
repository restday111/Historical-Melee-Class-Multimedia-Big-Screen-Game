import { BOSSES } from './foes.js';
import { bossBgImg } from './id-migration.js';

export const HOME_SCENE = Object.freeze({
  id: 'home',
  name: '华夏千秋殿台',
  img: '../图片/界面/home_bg.webp',
  boss: false,
  home: true,
});

export const SCENES = Object.freeze([
  { id: 'han',         name: '未央宫 · 夜',   img: '../图片/战场/han.webp',         boss: false },
  { id: 'lava',        name: '丹炉地火',      img: '../图片/战场/lava.webp',        boss: false },
  { id: 'space',       name: '大漠边关',      img: '../图片/战场/desert.webp',      boss: false },
  { id: 'neon',        name: '上元灯市',      img: '../图片/战场/lantern.webp',     boss: false },
  { id: 'bamboo',      name: '竹里馆',        img: '../图片/战场/bamboo.webp',      boss: false },
  { id: 'jiangnan',    name: '江南夜雨',      img: '../图片/战场/jiangnan.webp',    boss: false },
  { id: 'snow',        name: '雪岭烽燧',      img: '../图片/战场/snowpeak.webp',    boss: false },
  { id: 'chibi',       name: '赤壁江岸',      img: '../图片/战场/chibi.webp',       boss: false },
  { id: 'changan',     name: '大明宫 · 盛唐', img: '../图片/战场/changan.webp',     boss: false },
  { id: 'peachgarden', name: '桃源古道',      img: '../图片/战场/peachgarden.webp', boss: false },
  { id: 'cliffpass',   name: '剑阁雄关',      img: '../图片/战场/cliffpass.webp',   boss: false },
  { id: 'maple',       name: '枫林古刹',      img: '../图片/战场/maple.webp',       boss: false },
]);

export const BOSS_SCENES = Object.freeze(
  Object.fromEntries(
    BOSSES.map((b) => [
      b.id,
      { id: `boss_${b.id}`, name: `${b.name} · 专属战场`, img: bossBgImg(b.id), boss: true },
    ]),
  ),
);

export const ALL_SCENES = Object.freeze([
  ...SCENES,
  ...Object.values(BOSS_SCENES),
]);
