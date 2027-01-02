import { getHeroSkins } from '../data/characters.js';

const periods = [
  ['early', /^(上古|夏朝|西周|春秋|战国)$/],
  ['han', /^(大秦|秦汉|西汉|新朝|东汉|汉末|蜀汉|东吴|三国)$/],
  ['tang', /^(东晋|北魏|北朝|大隋|初唐|武周|盛唐)$/],
  ['late', /^(大辽|北宋|两宋|南宋|明初|明代|明末)$/],
];

export function periodOf(hero){
  if(hero.world) return 'world';
  const era=hero.era.split('·')[0].trim();
  return periods.find(([,pattern])=>pattern.test(era))?.[0] || '';
}

export function catalogSkins(hero,{name='hero',group='all',era='',series='',query=''}={}){
  const origin=hero.world?'world':hero.villain?'villain':'china';
  if((group!=='all' && group!==origin)||(era && era!==periodOf(hero))) return [];
  const bio=[hero.name,hero.en,hero.era,hero.tag,hero.pas?.n,hero.ult?.n].join(' ').toLowerCase();
  const terms=query.toLowerCase().trim().split(/\s+/);
  return getHeroSkins(hero.id).filter(sk=>{
    if(name==='original' && sk.id!=='default')return false;
    if(name==='normal' && (sk.id==='default'||sk.tier==='gold'))return false;
    if(name==='legend' && sk.tier!=='gold')return false;
    if(series && series!==sk.series)return false;
    const text=biographyWithSkin(bio,sk);
    return terms.every(term=>text.includes(term));
  });
}
function biographyWithSkin(bio,sk){
  return bio+' '+sk.name+' '+(sk.series||'');
}

