import { gallery, galleryAttack } from './legend-gallery.js';
// Camera space is always left-to-right. The scene player mirrors the final composite.
export const chapter = {
  ...gallery,
  songyingxing_toy:[3440,530,1080,2,playroom],
  mifei_abyss:[1370,515,1110,2,tide],
  shexiang_silk:[3550,0,1500,1,snare],
  goujian_ruin:[3940,0,1110,1,judgment],
  sushi_lunar:[1580,0,1290,1,heist],
  shangguan_cinema:[1660,0,1260,1,finalCut],
  lvzhi_plume:[3120,300,1330,3,venom],
  wangxizhi_fold:[1290,151,1130,4,origami]
};
const liqingzhaoFrames=Array.from({length:12},(_,i)=>'liqingzhao_ink_f'+String(i+1).padStart(2,'0'));
export const chapterArt=Object.freeze([
 ...Object.keys(chapter).flatMap(k=>[k+'_domain_bg',k+'_prop']),
 'huatuo_perfume_mist_bank','huatuo_perfume_mist_burst','shexiang_silk_spider','shexiang_silk_spider_grown',
 'mifei_abyss_wave','songyingxing_toy_puppet','songyingxing_toy_puppet_broken',
 'liqingzhao_ink_raindrop','liqingzhao_ink_rain_curtain','liqingzhao_ink_splash_ring',
 'liqingzhao_ink_veil_rise','liqingzhao_ink_blot','liqingzhao_ink_petal',
 ...liqingzhaoFrames,
 'banzhao_ferry_ammonite','banzhao_ferry_pterosaur'
]);
const {sin,cos,PI}=Math;
function star(s,x,y,r,color,a){
 s.layer(()=>s.mask([[0,-r],[r*.1,-r*.13],[r*.7,0],[r*.1,r*.13],[0,r],[-r*.1,r*.13],[-r*.7,0],[-r*.1,-r*.13]],()=>s.fill(color,1,-r,-r,2*r,2*r)),a,x,y,.15);
}
function arc(c,x,y,r,color,w,a,sy=1,turn=0,end=2*PI){
 if(a<=0||r<=0)return;
 c.save();c.globalAlpha*=Math.min(1,a);c.translate(x,y);c.rotate(turn);c.scale(1,sy);
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,end);c.stroke();c.restore();
}
function thread(c,x,y,X,Y,bend,col,w,a=1){
 c.save();c.globalAlpha*=a;c.beginPath();c.moveTo(x,y);
 c.quadraticCurveTo((x+X)*.5,(y+Y)*.5+bend,X,Y);c.lineWidth=w;c.strokeStyle=col;c.stroke();c.restore();
}
// Native 24fps 5s dark-fairytale anime cutscene video for Song Yingxing ("Nightmare Toymaker"):
// 0..3900ms: Button eye pull-out, plush purple dinosaur & golden needle weave (Hit 1 at F=3440ms) ->
// 3900..5050ms: Starry playroom golden thread web & plush cotton burst centered on live enemy (Hit 2 at L=3970ms).
function playroom(s){
 const {t,ms,F,L,fill,video,e,fade,enemy,glow,strike,spray}=s;
 fill('#170d26');

 const sh1=sin(t*.09)*4.2*(e(F,F+55)-e(F+55,F+170));
 const sh2=sin(t*.085)*5.8*(e(L,L+65)-e(L+65,L+240));
 video('songyingxing_toy_ult',1,720,405+(sh1+sh2)*.45,1444,1,0);

 // Video opens onto the toy hall cotton & golden star-web burst at ~3.90s, climaxing at L=3970ms (1.0x native).
 const ex=720, ey=460;
 const enemyA=fade(3820,3960,ms-360,ms-100);
 if(enemyA>0.01){
  enemy(ex,ey,384,t<L?F:L,'#edaaff',enemyA,.50);
  glow(ex,ey-10,360,'#ffd376',fade(L-35,L+30,L+150,L+440)*.44);
  strike(ex,ey-12,L,'#ff9ded',1.42);
  spray(ex,ey,L,'#ffdd84',54,.92);
 }
}
function tide(s){
 const {key,t,p,c,F,L,art,world,enemy,mask,layer,line,glow,e,u,fade,strike,spray}=s;
 const dive=e(320,F),water=619-174*dive;
 world(key,1540+295*dive,720-136*dive,409,0,.26);
 const swim=()=>art('@hero',273+82*dive,425-141*dive,1190-405*dive,1-e(F,L+150),-.15+.17*dive);
 swim();
 mask([[0,water],[1440,water],[1440,810],[0,810]],()=>layer(swim,.38,0,2*water,0,1,-1));
 for(let i=0;i<17;i++)line(0,water+i*12,1440,water+i*14+sin(p*12+i)*17,'#a8c7ff',i?1:4,.32);
 enemy(1060,416,506,t<L?F:L,'#6e9bff',e(580,980));
 const v=u(595,F);
 art(key+'_prop',545+483*v,312-98*sin(v*PI)+105*v,80+213*v,fade(335,660,F,F+120),p*9);
 for(let i=0;i<2;i++){
  const h=i?L:F,q=e(h-517,h+88);
  layer(()=>art(key+'_wave',0,0,800*q,fade(h-580,h-160,h+22,h+382),.27*q),1,i?1558-421*q:535+267*q,421,i?PI:0);
  strike(1030,410,h,'#b8d4ff',1.5,i?.59:-.6);spray(1030,410,h,'#d4e4ff',55);
  arc(c,1030,410,536*e(h,h+550),'#c6dcff',6,fade(h,h+40,h+100,h+520),.32);
 }
 for(let i=0;i<38;i++){
  let x=(i*179+p*50)%1440,y=890-(i*113+p*644)%973,r=6+i%7*4;
  arc(c,x,y,r,'#b2ceff',1.3,.63);glow(x-r*.5,y-r*.5,r*.39,'#ffffff',.84);
 }
}
function web(c,x,y,r,turn,a){
 c.save();c.translate(x,y);c.rotate(turn);c.globalAlpha*=a;
 for(let i=0;i<12;i++){
  c.rotate(PI/6);
  thread(c,0,0,r,0,0,'#ffa990',2);
  for(let j=1;j<6;j++){
   const d=r*j/6;
   thread(c,d,0,d*.866,d*.5,d*.075,'#ffe6c8',1.6,.73);
  }
 }
 c.restore();
}
// Native 24fps 5s dark-fantasy anime cutscene video for Lady Shexiang ("Crimson Spider Queen"):
// 0..2850ms: Crimson silk sachet, hypnotic gaze & 8 spider-leg unfurl ->
// 2850..5050ms: Crimson silk web constriction, impact & growth-stage spirit spider recall centered on live enemy at F=3550ms.
function snare(s){
 const {t,ms,key,F,art,fill,video,e,fade,enemy,glow,line,strike,spray}=s;
 fill('#11060b');

 const sh=sin(t*.078)*5.2*(e(F,F+65)-e(F+65,F+240));
 video('shexiang_silk_ult',1,720,405+sh*.45,1444,1,0);

 // Video cuts to crimson silk beams inside the purple-gold hall at ~2.85s & constricts at ~3.55s (1.0x native).
 const ex=720, ey=425;
 const enemyA=fade(2840,3040,ms-400,ms-100);
 if(enemyA>0.01){
  enemy(ex,ey,398,F,'#fb3064',enemyA,.52);

  // Spirit spider (respecting real combat guGrowth >= 32) descends on crimson silk to strike at F, then recalls left.
  const snap=e(F-180,F+35), take=e(F+80,F+920);
  const grown=(s.extra?.guGrowth??32)>=32;
  const dropY=-60+295*e(2850,F-180)+155*snap;
  const sx=ex-640*take, sy=dropY-110*sin(PI*take);
  if(take<0.98){
   if(take<=0.02) line(ex,0,ex,dropY,'#ffd49a',2.2,(1-take)*enemyA*.82);
   else thread(s.c,80,420,sx,sy,-90,'#ffbc96',2.0,(1-take)*enemyA*.82);
   art(key+(grown?'_spider_grown':'_spider'),sx,sy,(grown?205:158)+(grown?145:115)*snap-160*take,(1-take*take)*enemyA);
  }
  glow(ex,ey-8,350,'#ff2b60',fade(F-35,F+25,F+150,F+440)*.44);
  strike(ex,ey-14,F,'#fd205f',1.32);
  spray(ex,ey-6,F,'#ff5c7c',38,.90);
 }
}
function chain(c,x,y,X,Y,count,a){
 c.save();c.translate(x,y);c.rotate(Math.atan2(Y-y,X-x));const dx=Math.hypot(X-x,Y-y)/count;
 for(let j=0;j<count;j++){
  const h=j%2?.19:.55;
  arc(c,j*dx,0,dx*.69,'#28171b',12,a,h);
  arc(c,j*dx,-2,dx*.69,'#ffb454',4,a,h,3.46,2.65);
 }
 c.restore();
}
// Native 24fps 5s dark-epic anime cutscene video for Goujian ("Doomsday Captive King"):
// 0..3850ms: Golden eyes ignite, shattered sun erupts & sky-high molten greatsword swing ->
// 3850..5050ms: Sky-splitting molten pillar cleaving the scorched wasteland centered on live enemy at F=3940ms.
function judgment(s){
 const {t,ms,F,fill,video,e,fade,enemy,strike,spray,glow}=s;
 fill('#140905');

 const sh=sin(t*.092)*7.0*(e(F,F+65)-e(F+65,F+250));
 video('goujian_ruin_ult',1,720,405+sh*.45,1444,1,0);

 // Video cleaves the wasteland into a blazing molten sun pillar at ~3.85s, peaking at F=3940ms (1.0x native).
 const ex=720, ey=470;
 const enemyA=fade(3800,3960,ms-360,ms-100);
 if(enemyA>0.01){
  enemy(ex,ey,386,F,'#fa5021',enemyA,.56);
  fill('#ffd595',.26*fade(F-20,F+15,F+40,F+140));
  glow(ex,ey,400,'#ff7613',fade(F-35,F+25,F+150,F+440)*.48);
  strike(ex,ey-14,F,'#ff6414',1.65,1.57);
  spray(ex,ey+10,F,'#ffa440',76,1.25);
 }
}

function heist(s){
 const {key,c,F,art,world,extra,e,u,fade,enemy,glow,layer,fill,mask,air,strike,spray}=s;
 const zoom=e(0,994),turn=e(969,1349),escape=e(F+97,F+824);
 world(key,1850-363*zoom,557+163*zoom,449-41*zoom,0,.3);
 air('#fff2b0',.7);
 const X=1174-194*turn,Y=197+189*turn,r=159+151*turn;
 glow(X,Y,382,'#ffcd55',.68);
 layer(()=>{
  for(let j=0;j<3;j++)arc(c,0,0,r-j*12,'#ffdc85',j?2:9,1);
  for(let j=0;j<36;j++){c.rotate(PI/18);fill('#ffedb7',.87,-2,-r+29,4,j%3?9:22)}
 },1-escape,X,Y,1.45*turn);
 enemy(987,416,459,F,'#ffe27b',fade(817,1292,F+58,F+432));
 const actorX=306+131*zoom-701*escape;
 art('@hero',actorX,486-134*zoom,1180-373*zoom,1-escape,.08-.11*zoom);
 let q=e(478,1080);
 art(key+'_prop',559+382*q,379-163*sin(q*PI)-122*q,296,fade(343,756,1182,1535),PI+turn*.7);
 if(escape>0)for(let j=0;j<16;j++){
  let a=j*2.4+escape*3,d=128+j*17;
  let x=987+cos(a)*d*escape-773*escape,y=410+sin(a)*d*escape;
  arc(c,x,y,24,'#ffcf55',12,Math.min(1,escape*8)*(1-escape),.24+.75*Math.abs(sin(j+escape*6)),a);
  star(s,x,y,27,'#fff8d6',escape);
 }
 strike(993,388,F,'#ffe5a0',extra.sushiBoosted?1.85:1.31,-.56);
 spray(993,388,F,'#ffcc47',66);
 // The light disappears through the stolen keyhole.
 const iris=1220*(1-e(F+416,F+1030));
 arc(c,984-756*escape,382,iris+1010,'#0a0c20',2020,.92*escape);
}
function film(s,x,y,w,h,r,a,phase){
 const {layer,fill,mask,enemy}=s;
 layer(()=>mask([[0,0],[w,0],[w,h],[0,h]],()=>{
  fill('#170f1b',1,0,0,w,h);
  for(let j=-1;j<w/32+1;j++){
   const u=j*32+phase%32;
   for(let b of [6,h-16])fill('#ffdda4',.94,u,b,19,10);
  }
  for(let j=-2;j<5;j++){
   const u=j*342+phase%342;
   fill('#bb7645',.35,u,24,334,h-48);
   enemy(u+167,h*.5,h*.84,1e5,'#f6b869',.88);
  }
 }),a,x,y,r);
}
function finalCut(s){
 const {key,F,p,e,fade,art,world,fill,mask,enemy,strike,spray,glow}=s;
 const splice=e(735,1290),cut=e(F-99,F+8),part=e(F+64,F+775);
 world(key,1645-153*splice,706,408,0,.37);
 mask([[142,356],[1440,84],[1440,700]],()=>fill('#ffedb4',.16+.045*sin(251*p)));
 film(s,-140,506-375*splice,1880,310,.062,1-part,1450*splice);
 art('@hero',402,786-337*splice,1590-686*splice,1-e(938,1309));
 art(key+'_prop',138,503,340,1-splice,4*p);

 for(let i of [-1,1]){
  const shift=i*part,edge=412+shift*446;
  mask([[0,edge-132],[1440,edge+66],[1440,edge+900*i],[0,edge+900*i]],()=>{
   fill('#100e19',.81*splice);
   enemy(951-185*shift,443+410*shift,626,F,'#ffb25a',splice);
  });
 }
 for(let i=0;i<2;i++){
  film(s,405-400*i,48+i*680,1600,102,i?-.13:.13,splice*(1-part),i?800*p:-800*p);
 }
 s.line(0,280,1440*cut,280+198*cut,'#fff2c9',7,1-part);
 strike(938,409,F,'#ff7d4e',1.6,.138);spray(937,395,F,'#ffc35b',58);
 fill('#fff4ce',.27*fade(F,F+28,F+42,F+114));
 for(let j=0;j<6;j++)s.line(j*305+sin(p*76+j)*8,0,j*305+8,810,'#ffddb1',1,.09);
}
// Native 24fps 5s moonlit dark-glamour anime cutscene video for Lv Zhi ("Venomous Plume"):
// 0..2980ms: Glowing peacock feather venom drop, full-figure reveal & cold flick ->
// 2980..5050ms: Moonlit colonnade triple crescent feather slashes & star-burst climax (3120/3420/3720ms) centered on live enemy.
function venom(s){
 const {t,ms,F,L,n,step,fill,video,enemy,glow,e,fade,strike,spray}=s;
 fill('#0a0818');

 const j=Math.max(0,Math.min(n-1,Math.floor((t-F+30)/step))), h=F+j*step;
 const sh=sin(t*.095)*5.0*(e(h,h+45)-e(h+45,h+165));
 video('lvzhi_plume_ult',1,720,405+sh*.45,1444,1,0);

 // Video cuts to the deep moonlit colonnade at ~2.98s; three purple-white crescent slashes converge through 3.72s (1.0x native).
 const ex=720, ey=450;
 const enemyA=fade(2960,3120,ms-460,ms-120);
 if(enemyA>0.01){
  enemy(ex,ey,386,h,'#b47aff',enemyA,.50);
  for(let i=0;i<n;i++){
   const a=F+i*step, end=i===n-1;
   strike(ex,ey-12,a,end?'#c084fc':'#93e7ff',end?1.45:.86,i*.62-.62);
   spray(ex,ey,a,i===1?'#91f3ff':'#d8b4fe',end?48:24,end?1.0:.78);
  }
  glow(ex,ey-8,360,'#a855f7',fade(L-30,L+30,L+150,L+460)*.42);
 }
}
function origami(s){
 const {key,t,c,F,L,n,step,world,art,e,u,fade,fill,mask,enemy,line,strike,spray,drift}=s;
 const crease=e(0,632),seal=e(L,L+388);
 fill('#fff3d9');
 for(let i=0;i<8;i++){
  const x=i*180,w=180*e(i*44,345+i*44);
  mask([[x,0],[x+w,0],[x+w,810],[x,810]],()=>{
   world(key,1520,720,410,0,.06);
   fill(i%2?'#f3a869':'#6e4637',.08+.3*(1-crease));
  });
 }
 art('@hero',383,581-176*crease,1250-413*crease);
 const recent=Math.max(0,Math.min(n-1,Math.floor((t-F)/step)));
 enemy(1030,426,495,F+step*recent,'#db2d22',e(444,900)*(1-seal));
 for(let j=0;j<n;j++){
  let h=F+j*step,q=u(h-469,h),v=e(h,h+332),side=j%2?1:-1;
  const y=430+side*(180+18*j),x=590+468*q+v*418;
  const Y=y+(418-y)*q-side*212*v;
  line(590,y,x,Y,'#ab1120',3,fade(h-450,h-230,h,h+303));
  art(key+'_prop',x,Y,215+42*q,fade(h-480,h-340,h+64,h+338),-side*.33);
  strike(1035,420,h,'#ff3e25',.81,-side*.42);
  spray(1035,419,h,'#bd1e22',22);
 }
 const r=306*seal;
 mask([[1040-r,420],[1040,420-r],[1040+r,420],[1040,420+r]],()=>{
  fill('#ac0c15');s.line(1040,0,1040,810,'#f4c794',5);
  art(key+'_prop',1040,404,410);
 },seal);
 drift(key+'_prop',12,1052,424,620,L+238,140);
}


const dyes={toy:'#ffa4ea',abyss:'#7da8ff',silk:'#ff4760',ruin:'#ff862c',lunar:'#ffe294',cinema:'#ffd096',plume:'#bc95ff',fold:'#ff4a2d'};
export function chapterAttack(key,src,dst,extra,fetch,push){
 const kind=key.split('_')[1],tint=dyes[kind],dir=src.x<dst.x?1:-1;
 const sub=extra.sub,fold=kind==='fold',toy=kind==='toy';
 const support=toy&&['stitch','pop'].includes(sub),bound=sub==='endure'||sub==='awaken';
 const count=fold?Math.min(7,extra.strokes||1):1;
 const impact=extra.impact??(toy?445:220),duration=impact+365+(count-1)*108;
 push(duration,(c,p)=>{
  const time=p*duration,D=Math.abs(dst.x-src.x),H=dst.y-src.y;
  const sat=v=>Math.min(1,Math.max(0,v));
  const draw=(id,x,y,w,r,a)=>{
   const im=fetch(id);
   if(!im?.complete||!im.naturalWidth||a<=0)return;
   c.save();c.translate(x,y);c.rotate(r);c.globalAlpha*=sat(a);
   const h=w*im.naturalHeight/im.naturalWidth;
   if(kind==='ruin'){ c.beginPath();c.moveTo(-w/2,-h/2);c.lineTo(w/2,-h/2);c.lineTo(w/2,h*.15);c.lineTo(0,h*.5);c.lineTo(-w/2,h*.15);c.closePath();c.clip() }
   c.drawImage(im,-w/2,-h/2,w,h);c.restore();
  };
  c.save();c.translate(src.x,src.y);c.scale(dir,1);
  try{
   if(gallery[key]) return galleryAttack(key,c,draw,time,impact,D,H,sub);
   if(sub==='drain' && kind==='silk'){
    web(c,D,H,144-86*p,.28*p,Math.sin(PI*p)*.87);
    return;
   }
   if(bound){
    const v=sub==='awaken'?1-(1-p)**3:sin(PI*p)*.21;
    for(let i of [-1,1])chain(c,i*187,-175,i*216*v,153,10,1-p*p);
    return;
   }
   if(support){
    c.translate(424-Math.min(src.x,1440-src.x),526-src.y);
    if(sub==='stitch'){
     for(let i=-2;i<=2;i++){
      let z=sat(p*7-i-2);
      for(let sign of [-1,1])thread(c,23*i-10,-13*sign,23*i-10+20*z,sign*(26*z-13),0,'#fff3a5',5,(1-p*p)*z);
     }
     thread(c,-60,-112,-59+122*p,-18,77*sin(p*11),'#ffe081',3,1-p);
     thread(c,-88+122*p,-95,-59+122*p,-18,0,'#fffbd8',6,1-p);
    }else for(let i=0;i<10;i++)draw(key+'_prop',cos(i*2.4)*186*p,sin(i*2.4)*127*p+90*p*p,20+7*(i%3),i+p*5,1-p);
    return;
   }
   for(let j=0;j<count;j++){
    let t=time-j*108;if(t<0)continue;
    let q=sat(t/impact),v=sat((t-impact)/365),a=1-v;
    if(a<=0)continue;
    let bend=({toy:176,abyss:100,silk:-48,ruin:0,lunar:112,cinema:45,plume:62,fold:j%2?115:-85})[kind];
    if(sub==='echo'||sub==='riposte')bend=-bend;
    const x=127+(D-127)*q+68*v,y=H*q-bend*4*q*(1-q)+(j%3-1)*21;
    const prop=(w,r)=>draw(key+'_prop',x,y,w,r,a);
    if(toy){
     if(extra.isPreview)draw(key+'_puppet',x,y,211,q*.22,a);
     for(let i=0;i<6;i++)draw(key+'_prop',x-34*i,y+14*sin(q*7+i),51-i*5,i+q*7,a);
    }else if(kind==='silk'){
     for(let i=-2;i<=2;i++)thread(c,148,0,x,y,32*i,'#ffb6a2',1.9,a);
     web(c,D,H,175*v,.25*v,a);prop(129,-1.55);
    }else if(kind==='ruin'){
     chain(c,170,-30,x,y,18,a);prop(127,-2.36+1.65*q);
    }else if(kind==='cinema'){
     c.save();c.translate(122,8);c.rotate(-.06);c.globalAlpha*=a;c.fillStyle='#26171d';c.fillRect(0,-34,x-122,68);
     for(let i=0;i<x-144;i+=20){
      c.fillStyle='#ffdda1';for(let dy of [-31,23])c.fillRect(i,dy,10,7);
      if(i%60===0){c.fillStyle='#845248';c.fillRect(i,-18,54,36)}
     }
     c.restore();prop(150,q*7);
    }else{
     for(let i=0;i<4;i++)thread(c,127,0,x,y,(-2*bend*q*q+i*8),i===2?'#fff9e8':tint,i===2?3:6,.62*a);
     if(kind==='abyss'){prop(134,4*q);for(let i=0;i<7;i++)arc(c,x-21*i,20*sin(i+q*8)+y,4+i,tint,2,a)}
     if(kind==='lunar'){prop(185,PI-.3+.3*q);arc(c,D,H,v*175,'#ffe587',6,a,.92,1.1,4.8)}
     if(kind==='plume')prop(192,-.72+.34*q);
     if(fold)prop(145,Math.atan2(4*bend*(2*q-1),D));
    }
    if(v>0)for(let i=0;i<13;i++){
     const r=(1-a**3)*(80+43*(i%3)),w=i*2.4;
     thread(c,D+.57*r*cos(w),H+.57*r*sin(w),D+r*cos(w),H+r*sin(w),0,i%2?tint:'#fff2cd',6*a,a);
    }
   }
  }finally{c.restore()}
 });
}


