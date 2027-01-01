// Camera space is always left-to-right. The scene player mirrors the final composite.
export const chapter = {
  songyingxing_toy:[1210,585,1080,2,playroom],
  mifei_abyss:[1370,515,1110,2,tide],
  shexiang_silk:[1720,0,1170,1,snare],
  goujian_ruin:[1850,0,1130,1,judgment],
  sushi_lunar:[1580,0,1290,1,heist],
  shangguan_cinema:[1660,0,1260,1,finalCut],
  lvzhi_plume:[1180,318,1150,3,venom],
  wangxizhi_fold:[1290,151,1130,4,origami]
};
export const chapterArt=Object.freeze([
 ...Object.keys(chapter).flatMap(k=>[k+'_domain_bg',k+'_prop']),
 'mifei_abyss_wave','songyingxing_toy_puppet','songyingxing_toy_puppet_broken'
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
function playroom(s){
 const {c,key,F,L,art,world,e,u,fade,enemy,glow,layer,air,strike,spray,drift}=s;
 const pull=e(110,940),jump=u(1060,L),bounce=sin(PI*jump),hit=e(L,L+130);
 world(key,1860-335*pull,688+32*pull,404,0,.38);
 air('#ffe68e',-1);
 art('@hero',400-208*pull,675-242*pull,1510-731*pull,1-e(745,1040));
 enemy(1070,433,540,s.t<L?F:L,'#edaaff',e(480,860));
 const x=389+pull*253+353*jump,y=521-382*bounce;
 for(let i=0;i<3;i++)thread(c,153,319+i*12,x,y,(-170+i*100)*sin(pull*PI),i===1?'#fff6b4':'#ffba43',4,fade(245,576,913,1152));
 art(key+'_puppet',x,y,365+235*bounce+85*jump,fade(530,810,L,L+100),-.22*bounce+.22*jump);
 for(let i=0;i<5;i++){
  const v=u(641+i*72,F+i*37);
  art(key+'_prop',495+595*v,424-172*sin(v*PI)+i*15,74,fade(631+i*71,702+i*71,F,F+90),i+v*6);
 }
 glow(1050,665,450,'#ffd376',hit,.17);
 strike(1050,443,F,'#ffcc47');spray(1050,447,F,'#fff28a',24);
 strike(1050,509,L,'#ff9ded',1.5);spray(1050,550,L,'#ffdd84',64);
 art(key+'_puppet_broken',978,566+51*hit,575,hit,.18*(hit-1));
 drift(key+'_prop',14,938,482,623,L,96,256);
 for(let i=0;i<13;i++)star(s,956+408*cos(i*2.4)*hit,499+240*sin(i*2.4)*hit,26+i%3*13,'#fff3a1',hit);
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
function snare(s){
 const {t,key,c,F,art,world,e,u,fade,enemy,glow,line,air,strike,spray}=s;
 let spin=e(470,1510),snap=e(F-123,F+36),take=e(F+54,F+859);
 world(key,1620+124*spin,710,409,0,.47);air('#ff7254',.42);
 glow(318,415,540,'#cb0e3d',.52);
 art('@hero',336,690-238*spin,1390-512*spin);
 enemy(1040,415-98*spin+107*snap,505,F,'#fb3064',e(254,684));
 web(c,1040,343,(648-418*snap)*spin,.23*spin,spin*(1-take));
 for(let i=0;i<19;i++){
  const q=e(435+i*39,958+i*29),y=142+i*24,x=1040+cos(i*PI)*184;
  thread(c,545,314,x*q+545*(1-q),314+(y-314)*q,177*sin(q*PI),'#ffb6a6',1.6,1-take);
  line(x,y,2080-x,650-y,'#ff2547',6,q*(1-take)*.76);
  glow(1025-(503+43*sin(i))*take,318+cos(i)*190*(1-take),21,'#ff4469',snap);
 }
 const y=-175+322*e(235,1040)+203*snap;
 line(1040,0,1040,y,'#ffd49a',3,1-take);
 art(key+'_prop',1040,y,236+312*snap,1-take);
 strike(1040,348,F,'#fd205f',1.35);spray(1040,365,F,'#fd4262');
 glow(414,342,305,'#ffbb75',take*.86);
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
function judgment(s){
 const {key,c,F,world,art,e,u,fade,fill,mask,enemy,line,strike,spray,glow,air}=s;
 const split=e(468,902),drop=u(F-378,F)**3,breaks=e(F,F+478);
 world(key,1620+126*split,706,407,0,.32);air('#ff8726',2.6);
 art('@hero',348,511-88*split,1056-285*split);
 enemy(1030,470,496,F,'#fa5021',e(592,920));
 for(let i=0;i<4;i++){
  const x=i%2?1510:480,y=i<2?-48:879,v=e(535+i*94,1050+i*65)*(1-breaks);
  chain(c,x,y,x+(1060-x)*v,y+(446-y)*v,15,v);
 }
 glow(1020,164,369,'#ff7613',split,.56);
 const swordY=-477+137*split+551*drop;
 mask([[700,swordY-500],[1360,swordY-500],[1360,swordY+95],[1030,swordY+504],[700,swordY+95]],()=>art(key+'_prop',1030,swordY,653,fade(700,1078,F+220,F+580)));
 fill('#ffd595',.34*fade(F,F+15,F+25,F+102));
 for(let i=0;i<22;i++){
  let x=1032+cos(i*17)*580*breaks;
  line(1030,566,x,560+sin(i*13)*221*breaks,'#ff9d31',5,breaks*(1-breaks)*3);
 }
 strike(1030,465,F,'#ff6414',1.8,1.57);spray(1030,565,F,'#ffa440',105,1.45);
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
function venom(s){
 const {key,c,t,p,F,L,n,step,world,art,enemy,glow,air,e,u,fade,layer,strike,spray,drift}=s;
 const pan=e(416,1106);
 world(key,1712-226*pan,732,414,0,.39);
 air('#b798ff',.46);
 const X=1041,Y=426;
 for(let j=-7;j<=7;j++){
  const a=j*.243,b=e(625+Math.abs(j)*57,L);
  art(key+'_prop',X+sin(a)*316*b,Y+104-cos(a)*289*b,357*b,.88*b,a+.77);
 }
 enemy(X,Y,492,Math.min(L,F+Math.max(0,Math.floor((t-F)/step))*step),'#9c58ff',pan);
 art('@hero',334,742-310*pan,1486-663*pan);
 for(let j=0;j<n;j++){
  const h=F+j*step,d=u(h-456,h),x=722+320*d,y=224+(209+j*34)*d*d;
  glow(x,y,54,'#d989ff',fade(h-500,h-340,h,h+61),1.4);
  star(s,x,y,46,'#ffffff',fade(h-490,h-340,h,h+90));
  const burst=e(h,h+558);
  arc(c,X,Y+93-77*j,267*burst,'#93edff',7,1-burst,.31,j*.24-.24);
  strike(X,Y,h,'#ac5cff',.8+.3*j,j*.69-.82);spray(X,Y,h,j===1?'#91f3ff':'#d5aeff',32);
 }
 drift(key+'_prop',17,X,Y,649,L,181,195);
 glow(X,680,447,'#af64ff',e(L,L+330),.19);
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
    if(sub==='echo')bend=-bend;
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


