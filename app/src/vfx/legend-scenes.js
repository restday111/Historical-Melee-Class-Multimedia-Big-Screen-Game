import { chapter } from './legend-chapter.js';
// All times are in milliseconds. One timeline drives hits, portraits, audio and previews.
const scores = {
  ...chapter,
  libai_dracula:         [1080,350,895,4,midnight],
  caocao_santa:          [1930,0,1480,1,presents],
  huoqubing_erlang:      [1090,511,1080,2,skyEye],
  guanyu_odin:           [1470,0,1190,1,thunder],
  qinliangyu_racer:      [1030,425,914,3,circuit],
  modu_cowboy:           [1080,596,1040,2,highNoon],
  huamulan_maid:         [1470,0,1150,1,teaParty],
  liuxiu_agent:          [1450,0,1270,1,protocol],
  mengtian_pharaoh:      [1530,0,1040,1,solarTomb],
  zhaoyun_knight:        [977,152,1064,7,dragonRide],
  yinlihua_seraph:       [1540,0,960,1,starDock],
  zhouyu_asura:       [1320,280,1050,2, inferno],
  wangzhaojun_witch:  [1380,0,1120,1, observatory],
  diaochan_fallen:    [1240,240,1020,3, eclipse],
  yangyuhuan_elf:     [1360,250,1000,2, orchard],
  yangyuhuan_nocturne:[1380,260,1020,2, lookingGlass],
  zhugeliang_dragon:  [1400,0,1100,1, scroll],
  wuzetian_mingtang:  [1400,0,1100,1, palace],
  xishi_modern:       [1490,0,1070,1, teatime],
  xiedaoyun_bluerose: [1020,235,990,4, winter],
  pingyang_gala:      [920,142,875,8, masquerade],
};
export function goldScore(key, count) {
  const row=scores[key];
  if (!row) return null;
  const [first,step,tail,defaultCount,paint]=row;
  const n=(step && count) || defaultCount, last=first+(n-1)*step;
  return {first,step,tail,n,last,ms:last+tail,paint};
}

// Camera space always faces right. Reflect the completed shot once for P2.
// During an impact the caster must be off camera or to the left of the release point.
const TAU=2*Math.PI,{sin,cos}=Math;
const sat=x=>Math.max(0,Math.min(1,x)), ease=x=>x*x*(3-2*x), out=x=>1-(1-x)**3;
const rng=i=>{const f=sin(i*413.13+4)*3817.99;return f-Math.floor(f)};
export function playScene(c,key,p,dir,count,extra,fetchImage,low){
 const score=goldScore(key,count);if(!score)return false;
 const {first:F,last:L,n,step}=score;
 const ms=extra.sceneMs || score.ms,t=ms*p;
 const u=(a,b)=>sat((t-a)/(b-a)),e=(a,b)=>ease(u(a,b)),fade=(a,b,x,y)=>e(a,b)*(1-e(x,y));
 const opacity=fade(0,120,ms-360,ms);
 if(opacity<=0)return true;
 function layer(fn,a=1,x=0,y=0,r=0,sx=1,sy=sx){
   if(a<=.001||!sx||!sy)return;
   c.save();c.globalAlpha*=sat(a);c.translate(x,y);if(r)c.rotate(r);c.scale(sx,sy);
   try{fn()}finally{c.restore()}
 }
 function fill(color,a=1,x=0,y=0,w=1440,h=810){
   if(a<=0)return;const old=c.globalAlpha;c.globalAlpha*=sat(a);c.fillStyle=color;c.fillRect(x,y,w,h);c.globalAlpha=old
 }
 function art(name,x,y,w,a=1,r=0,blend='',sy=1){
   if(w<=0||a<=0)return;
   const im=typeof name==='string'?fetchImage(name):name;
   if(!im?.naturalWidth||!im.complete)return;
   const h=im.naturalHeight/im.naturalWidth*w*sy;
   layer(()=>{if(blend)c.globalCompositeOperation=blend;c.drawImage(im,-w/2,-h/2,w,h)},a,x,y,r)
 }
 function glow(x,y,w,col,a=1,ratio=1,r=0){
   if(w<1||a<.01)return;
   const g=c.createRadialGradient(0,0,0,0,0,w);g.addColorStop(0,col);g.addColorStop(1,col+'00');
   layer(()=>{c.globalCompositeOperation='screen';fill(g,1,-w,-w,w*2,w*2)},a,x,y,r,1,ratio)
 }
 function line(x,y,X,Y,col,w,a=1){
   if(a<=0)return;const old=c.globalAlpha;c.globalAlpha*=sat(a);c.strokeStyle=col;c.lineWidth=w;
   c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();c.globalAlpha=old
 }
 function air(color,v=1,density=82){
   for(let i=0;i<(low?density*.4:density);i++){
     let d=rng(i+87),x=(rng(i)*1550+t*.035*v+3100)%1550-50,y=(rng(i+244)*890+4450-t*.064*v*(1+d))%890-40;
     let a=.4+.36*sin(i+p*8);
     if(i%9===0)glow(x,y,9+15*d,color,a*.55);
     fill(color,a,x,y,1+3*d,1+d*4)
   }
 }
 function field(col,light,x,y){
   fill(col);glow(x,y,1040,light,.74);
   for(let i=0;i<10;i++){
     const X=100+i*160+40*sin(i+p*3);
     glow(X,145,460,light,.11,.071+i%3*.12,-1.12);
   }
 }
 function world(name,width=1530,x=720,y=405,rot=0,shade=.16){
   fill('#0e0c1a');art(name+'_domain_bg',x,y,width,1,rot);fill('#0a0716',shade)
 }
 function veil(color,side=0,alpha=.7){
   const grad=c.createLinearGradient(side?1440:0,0,side?400:1040,0);
   grad.addColorStop(0,color);grad.addColorStop(1,color+'00');fill(grad,alpha)
 }
 function mask(vertices,fn,alpha=1){
   layer(()=>{c.beginPath();vertices.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();fn()},alpha)
 }
 function spray(x,y,h,col,num=55,power=1){
   const k=u(h,h+690);if(k<=0||k>=1)return;
   for(let i=0;i<(low?num*.4:num);i++){
     const a=i*2.399,r=out(k)*(70+520*rng(i))*power;
     const X=x+r*(cos(a)+.26),Y=y+r*sin(a)*.88+k*k*210;
     line(X,Y,X+(cos(a)+.26)*(1-k)*46,Y+sin(a)*(1-k)*39,col,.6+2.6*rng(i+91),1-k)
   }
 }
 function strike(x,y,h,col,scale=1,r=0){
   const a=fade(h-38,h+4,h+44,h+201);
   glow(x,y,268*scale,col,a);glow(x,y,516*scale,'#fff7db',a,.038,r);glow(x,y,104*scale,'#fffbe0',a,.32,r)
 }
 function enemy(x,y,size,h,col,alpha=1,kick=1){
   const im=extra.targetArt||fetchImage('@target');
   if(!im?.complete||!im.naturalWidth||alpha<=0)return;
   const d=u(h,h+385),v=out(u(h,h+83))*(1-e(h+125,h+385));
   const X=x+v*66*kick,Y=y-v*22*kick;
   const w=size*Math.min(1,im.naturalWidth/im.naturalHeight);
   // Keep the landing plane fixed while the body recoils.
   const floor=y+.5*w*im.naturalHeight/im.naturalWidth;
   layer(()=>{
     const shadow=c.createRadialGradient(0,0,0,0,0,size*.39);
     shadow.addColorStop(0,'#070316df');shadow.addColorStop(1,'#07031600');
     fill(shadow,1,-size*.4,-size*.4,size*.8,size*.8);
   },alpha,x,floor,0,1,.14)
   glow(X,Y,size*.69,col,.48*alpha);
   glow(X,floor,size*.58,col,.58*alpha,.043)
   layer(()=>{
     if(!low)c.filter='brightness('+(extra.targetArt ? .94 : .68)+') saturate(.72)';
     art(im,0,0,w,1);
   },alpha,X,Y,v*.12*kick,-1,1)
 }
 function drift(name,num,x,y,r,start,s,fall=0){
   const v=out(u(start,start+880));
   if(!v)return;
   for(let i=0;i<(low?num*.52:num);i++){
     const a=i*2.4,d=v*(.32+.83*rng(i))*r;
     art(name,x+d*cos(a),y+d*sin(a)*.79+fall*v*v,s*(.27+rng(i+66)),v,i+v*4,'',.36+.64*Math.abs(sin(i+p*8)))
   }
 }
 const pv=extra.isPreview, scale=pv?1020/1440:1;
 layer(()=>{
   c.beginPath();c.rect(0,0,1440,810);c.clip();
   score.paint({c,key,ms,t,p,F,L,n,step,u,e,fade,layer,fill,art,glow,line,air,field,world,veil,mask,spray,strike,enemy,drift,extra,low});
   const g=c.createLinearGradient(0,0,0,810);
   for(let [k,v] of [[0,'#06031580'],[.19,'#09031700'],[.74,'#0c071300'],[1,'#030311bc']])g.addColorStop(k,v);
   fill(g);
 },opacity,dir<0?(pv?1230:1440):(pv?210:0),pv?125:0,0,dir<0?-scale:scale,scale);
 return true
}

// A muzzle-anchored profile, followed by the reverse shot through the glass.
function masquerade({t,p,F,L,n,step,e,u,fade,layer,art,field,glow,line,air,enemy,veil,spray,strike}){
 const z=out(u(0,480)),pan=e(515,849),fin=out(u(L,L+370));
 const X=995,Y=424;
 field('#1e101c','#b66c25',1060-360*pan,310)
 for(let i=0;i<33;i++)glow((rng(i)*1870+1700-260*pan)%1840-150,rng(i+55)*700,12+85*rng(i+10),'#ffcc79',.19+.11*sin(i+t*.007))
 art('pingyang_gala_ballroom',796-93*pan,415,1670-190*pan)
 veil('#130a21',0,.6)
 air('#ffdb97',.45)
 let idx=Math.max(0,Math.min(n-1,Math.floor((t-F+70)/step))),h=F+idx*step;
 const recoil=fade(h-72,h-48,h-32,h+59);
 enemy(X,Y,406,h,'#ffc36f',pan*(1-fin),.38)
 // Artwork: muzzle is 87.5% across and 43% down the transparent canvas.
 const w=2880-z*520-pan*790,px=1240-z*150-pan*414-recoil*16,py=361-32*z+34*pan-8*recoil;
 glow(px-.182*w,py+87,466,'#ffe6a8',.35)
 art('pingyang_gala_cutin',px-.375*w,py+.046*w,w,1-fin)
 for(let i=0;i<n;i++){
   const at=F+i*step,v=u(at-65,at),a=fade(at-75,at-52,at-29,at+28);
   const x=X+54*sin(i*4.7),y=Y+76*cos(i*2.4)-46;
   if(a>0){
     art('pingyang_gala_muzzle',px+127,py,364,a,Math.atan2(y-py,x-px),'screen')
     line(px,py,px+(x-px)*v,py+(y-py)*v,'#fff8d2',3,a)
   }
   spray(x,y,at,'#ffe3a5',16,.46);strike(x,y,at,'#ffbe58',.51)
 }
 if(fin>0){
   glow(X,Y,600,'#ffb954',.68*fin)
   art('pingyang_gala_fracture',X,Y,760+530*fin,1,0,'screen')
   spray(X,Y,L,'#ffecb5',85,1.3)
 }
}

// A still at three, one suspended drop, then the entire room is carried away.
function teatime({t,p,F,L,u,e,fade,art,field,layer,air,glow,line,enemy,strike,spray,veil}){
 const wind=e(0,920),release=e(1000,1460),wave=out(u(1110,1800)),wash=e(1430,2160);
 field('#03262a','#508472',980,350);veil('#022421',0)
 let dx=992-205*release,dy=379,sz=605+105*wind+380*release;
 layer(()=>{
   art('xishi_modern_dial',0,0,sz,1,-.88+.88*wind)
   const a=wind*TAU-Math.PI/2;
   for(const [s,l] of [[a,.373],[0,.245]]){
     line(0,0,sz*l*cos(s),sz*l*sin(s),'#693813',11);line(0,0,sz*l*cos(s),sz*l*sin(s),'#ffefb5',4)
   }
   glow(0,0,32,'#ffe891',.8)
 },1-.7*release,dx,dy)
 art('xishi_modern_gallery',720-220*release,411,1470+445*release,.97)
 air('#ffe5a9',.28)
 const W=966-124*wind,X=315+12*wind-900*release,Y=579-70*wind;
 art('xishi_modern_cutin',X,Y,W,1-release)
 const xp=X+.35*W,yp=Y-.252*W;
 for(let i=0;i<9;i++){
   let v=(i+1)/10;
   glow(xp+v*128,yp+175*v*v,8+7*sin(i),'#ffcf65',wind*(1-release),1.38)
 }
 enemy(1050,425,468,L,'#ffcc85',fade(1080,1320,F+103,F+456))
 for(let i=0;i<3;i++){
   const a=fade(1060+90*i,1210+90*i,1750+80*i,2240+50*i);
   const k=out(u(1070+90*i,1730+120*i));
   art('xishi_modern_tea',-710+1720*k,672-198*k+113*i-245*wash,1760+260*i,a,-.21+.125*i)
 }
 for(let i=0;i<39;i++){
   let v=u(1210+rng(i)*420,2130+rng(i)*310);
   if(v>0)glow(765+850*v+100*sin(i),580-490*sin(v*3.14)*rng(i+61),4+13*rng(i),'#ffda7b',.9,1.42)
 }
 strike(1040,448,L,'#ffd078',1.14,-.21);spray(1040,440,L,'#fff9cc',69)
}

// Hold the sword point beyond the hand. Only the right side receives a cut.
function winter({p,t,F,L,u,e,fade,art,field,glow,veil,air,enemy,line,spray,strike,drift,layer,mask}){
 const aim=out(u(0,660)),rush=e(670,996),b=out(u(L,L+392));
 field('#050e2a','#4d86bb',925,264)
 art('xiedaoyun_bluerose_glasshouse',810-95*rush,407,1730-240*rush)
 veil('#030b26',0,.55)
 air('#c1efff',-.77)
 const x=1048,y=409;
 art('xiedaoyun_bluerose_crystal',x,y,643+132*aim,(.18+.33*rush)*(1-e(1480,1790)),p*.34)
 enemy(x,y,422,F+235*Math.max(0,Math.floor((t-F)/235)),'#9bcfff',rush*(1-b),.48)
 // Push in on her eyes, then pull back for the lunge.
 const w=1970-362*aim-519*rush;
 art('xiedaoyun_bluerose_cutin',482-120*aim+81*rush,774-107*aim-33*rush,w,1-e(991,1075),.06)
 for(let i=0;i<4;i++){
   const at=F+235*i,f=out(u(at-114,at+71)),a=fade(at-138,at-46,at+22,at+195);
   if(a>0){
     layer(()=>{
       const start=i===0?-165:-859,end=start+(371-start)*f;
       line(start,0,end,0,'#7ee5fe',10,.74);line(start,0,end,0,'#fffaff',3)
       glow(end,0,194,'#baedff',.92,.11)
       if(i>0)art('+',end-428,47,1044,.78,0,'screen')
     },a,x,y,[-.22,.37,-.61,.1][i])
   }
   strike(x,y,at,'#acdcff',.84,[-.22,.37,-.61,.1][i])
   spray(x,y,at,'#d5faff',21,.8)
 }
 const close=out(u(1310,L));
 if(close>0){
  const size=681+214*close, X=x-270*b;
  // Split a frozen bloom into solid, separating facets.
  for(let i=0;i<12;i++){
    const A=i*TAU/12,B=(i+1)*TAU/12;
    layer(()=>mask([[X,y],[X+740*cos(A),y+740*sin(A)],[X+740*cos(B),y+740*sin(B)]],()=>{
       art('xiedaoyun_bluerose_crystal',X,y,size)
    }),close*(1-e(L+48,L+430)),cos(A+.26)*b*298,sin(A+.26)*b*298)
  }
 }
 drift('xiedaoyun_bluerose_shard',32,905,405,715,L,159,94)
}

// Sword exits the close-up. The cut opens a fault under the opponent, not the caster.
function inferno({F,L,t,p,u,e,fade,world,art,glow,air,enemy,veil,spray,strike,drift,line,layer,fill}){
 const roam=out(u(0,930)),whip=e(850,1190),s=out(u(F-176,F+95)),b=out(u(L-30,L+447));
 world('zy_asura',1850+274*whip,900-439*whip,410,-.055+.055*whip)
 veil('#240409',0);air('#ff9545',2.3)
 glow(554,428,667,'#ff3c12',.51*(1-whip))
 art('zy_asura_cutin',724-140*roam-1160*whip,674-152*roam,1495-358*roam,1-whip,-.08+.08*roam)
 enemy(965,442,470,t<L?F:L,'#ff541f',whip*(1-b))
 if(s>0){
   const a=1-e(F+55,F+370);
   art('zy_asura_cleave',-843+1740*s,759-437*s,1560,a,-.28,'screen')
   glow(920,431,938,'#ff4111',a,.09,-.28)
   line(50,685,1440*s,685-399*s,'#ffdf8e',3,a)
 }
 strike(969,426,F,'#ff7121',1.6,-.28)
 spray(948,453,F,'#ff8d45')
 if(b>0){
   glow(946,688,870,'#ff4611',.95*b,.25)
   art('zy_asura_eruption',910,904-524*b,580+610*b,b)
   drift('zy_asura_lily',15,897,636,870,L,184,-240)
   spray(926,608,L,'#ffcb6d',85,1.5)
 }
}

// A celestial map follows the owl. The dive traces the tangent to its flight path.
function observatory({p,t,F,e,u,extra,fade,world,art,glow,air,enemy,line,layer,veil,strike,spray}){
 const pull=out(u(0,811)),tilt=e(690,1110),b=out(u(F,F+516));
 world('wzj_witch',2018-198*pull+380*b,860-318*tilt,486-97*tilt,.135-.23*tilt)
 veil('#170f30',0)
 art('wzj_witch_circle',593+407*tilt,330+94*tilt,1080-360*tilt+540*b,.84*(1-b),p*1.6)
 art('wzj_witch_cutin',665-190*pull-756*tilt,684-168*pull,1370-431*pull,1-tilt)
 air('#cbcfff',-.68,128)
 enemy(1026,432,401,F,'#a69aff',tilt*(1-b))
 for(let i=0;i<(extra.wangFrenzyVolley?4:1);i++){
   const h=F+i*68,v=u(729+i*90,h+134),x=-250+1750*v,y=116+586*v*v+i*23;
   const a=fade(h-693,h-506,h+30,h+220);
   if(!a)continue;
   for(let k=0;k<22;k++){
     const q=v-k*.016;
     glow(-250+1750*q,116+586*q*q+i*23+14*sin(k),6+k%7,'#fff1c9',a*(1-k/22))
   }
   art('wzj_witch_comet',x-227,y-92,i?490:820,a,Math.atan(.67*v)+.17,'screen')
 }
 art('wzj_witch_burst',1010-201*b,401,1290*b,b,p*.32)
 glow(917,419,640,'#8063fe',.29*b)
 strike(1010,406,F,'#c2faff',1.1,.49);spray(1010,406,F,'#ffe9ae',84)
}

// Wings close to black, then three precisely spaced feather strikes.
function eclipse({F,L,t,p,e,u,fade,art,world,layer,enemy,glow,air,veil,spray,strike,drift,fill}){
 const q=out(u(0,668)),fold=e(614,945),open=e(907,1160),b=out(u(L,L+389))
 world('dc_fallen',1640+348*fold,738-115*open,422,0,.31)
 glow(720,268,620,'#bd031a',.96*(1-fold))
 art('dc_fallen_cutin',720,664-153*q,1488-475*q,1-fold)
 if(open<.99)for(let k of [-1,1])layer(()=>{
   for(let i=0;i<7;i++)art('dc_fallen_feather',474+46*i-340*fold,491-i*67+94*fold,490+390*fold,.96,i*.08-.68+fold*1.6)
 },1,720,0,0,k,1)
 fill('#080510',fade(662,864,954,1140))
 veil('#130213',0,.82)
 enemy(956,420,472,F+240*Math.max(0,Math.floor((t-F)/240)),'#ed4056',open*(1-b))
 for(let i=0;i<3;i++){
   const h=F+i*240,v=out(u(h-147,h+176)),r=[-.43,.48,-.13][i],a=fade(h-155,h-67,h+39,h+309);
   if(a>0)layer(()=>{
     art('dc_fallen_slash',-1550+2090*v,0,1510,1)
     glow(-207,0,724,'#e11224',.62,.04)
   },a,959,419,r)
   spray(945,416,h,'#f3c49b',25);strike(955,418,h,'#ff7357',.89,r)
 }
 art('dc_fallen_halo_burst',951-161*b,397,1240*b,b,-p*.29)
 drift('dc_fallen_feather',22,917,414,909,L,206,40);air('#fc7377',.54,44)
}

// Only one golden fruit: it lifts off her palm, crossing the lens into the glade.
function orchard({F,L,p,t,e,u,fade,art,world,layer,glow,air,enemy,veil,strike,spray,extra,c}){
 const q=out(u(0,690)),fly=e(706,F),b=out(u(L,L+579)),close=e(980,1280)
 world('yyh_elf',1820-245*q+240*fly,858-298*fly,401,0,.075)
 veil('#233524',0,.49)
 art('yyh_elf_cutin',609-180*q-960*fly,616-136*q,1210-333*q,1-e(768,1090))
 air('#fff5ae',.94)
 enemy(1020,443,433,F,'#ffe681',close*(1-e(F+110,L+137)))
 const x=630+402*fly,y=312-175*sin(fly*Math.PI)+90*fly;
 glow(x,y,239,'#ffe88d',fade(330,675,F,F+390))
 art('yyh_elf_apple',x,y,127+239*fly,fade(723,910,F-10,F+200),.54*fly)
 art('yyh_elf_swarm',-544+1390*fly,533-142*fly,1230,fade(791,1080,F+65,L+148),-.205,'screen')
 strike(1020,414,F,'#ffe896',.87,-.33)
 glow(997,433,786,'#fbc947',.42*b)
 art('yyh_elf_burst',1000-173*b,417,(extra.yangFullBurst?1460:1190)*b,b,p*.16)
 spray(960,425,L,'#fffdd5',73)
 for(let i=0;i<24;i++){
   const k=(rng(i)+.39*p+.11*fly)%1;
   const X=1680*k-130,Y=645+156*sin(i+t*.0027)-399*k;
   if(t<951&&X<790)continue;
   layer(()=>{
     for(let wing of [-1,1]){c.beginPath();c.ellipse(wing*8,-3,7,14,wing*.68,0,TAU);c.fillStyle=i%2?'#fff4be':'#ffc25a';c.fill()}
   },.9,X,Y,-.3+sin(i)*.5,Math.abs(cos(t*.013+i))*1.07,.38+rng(i))
 }
}

// A chandelier swings on a fixed pivot. Its reflection breaks with the second hit.
function lookingGlass({F,L,p,t,e,u,fade,art,world,layer,glow,air,enemy,veil,strike,spray,extra,c,mask,drift,low,fill}){
 const q=out(u(0,782)),cut=e(765,1090),b=out(u(L,L+474)),v=u(L,L+817)
 world('yyh_nocturne',1780+243*cut,846-324*cut,423,-.05+.10*cut,.12)
 veil('#170923',0)
 const portrait=()=>art('yyh_nocturne_cutin',786-130*q-993*cut,486,973-210*q,1-cut)
 layer(portrait,.53,0,1320,0,1,-1)
 portrait()
 fill('#201333',.42,0,659,1440,151)
 enemy(985,435,437,F,'#ab76f7',cut*(1-b))
 const sw=e(772,F+122)
 layer(()=>{art('yyh_nocturne_crescent',0,557,693)},1-b,1154,-278,-.14+.57*sw)
 art('yyh_nocturne_atk',-650+1710*sw,518-60*sw,1170,fade(874,1150,F,F+205),-.09,'screen')
 strike(983,416,F,'#ffe4ff',.76)
 if(v>0&&!low){
   for(let i=0;i<13;i++){
     const a=i*TAU/13,A=a+TAU/13,d=b*(193+530*rng(i));
     layer(()=>mask([[0,0],[cos(a)*1020,sin(a)*1020],[cos(A)*1020,sin(A)*1020]],()=>{
       art('yyh_nocturne_domain_bg',-197,0,1840)
       art('yyh_nocturne_crescent',-19,4,794)
     }),1-e(L+69,L+530),971+cos(a)*d,422+sin(a)*d+v*v*416,(i%2?1:-1)*v*.77)
   }
 }
 art('yyh_nocturne_burst',961-146*b,422,(extra.yangFullBurst?1330:1060)*b,b,p*.28)
 drift('yyh_nocturne_shard',22,955,412,834,L,153,170)
 drift('yyh_nocturne_rose',10,945,405,978,L+75,125,185)
 air('#edc2ff',-.41,53)
}

// The rain slants across the open fan. The camera follows the dragon, not the caster.
function scroll({F,t,p,e,u,fade,art,world,glow,enemy,veil,strike,spray,line,mask,fill}){
 const q=out(u(0,808)),chase=e(785,1270),b=out(u(F,F+544))
 world('zgl_dragon',2140,1022-631*chase,418,0,.08)
 veil('#100e0e',0,.56)
 art('zgl_dragon_bagua',547,421,1027,.73*(1-chase),p*1.5)
 art('zgl_dragon_cutin',706-206*q-966*chase,568-138*q,1300-360*q,1-chase)
 for(let i=0;i<101;i++){
   const X=(rng(i)*1900+1900-t*.24)%1900,Y=(rng(i+74)*1040+t*.88)%1040-90;
   line(X,Y,X-14,Y+33,'#ffe5b4',1.4,.3)
 }
 const v=u(648,F+92);
 enemy(1098,455,462,F,'#f6d77a',e(884,1184)*(1-b))
 art('zgl_dragon_sweep',-907+1880*v,146+344*v-134*sin(v*3.14),1440,fade(641,964,F+19,F+382),-.15+.58*v)
 strike(1078,419,F,'#f9cf7b',1.1,.31)
 spray(1078,419,F,'#fcdc9e',74,1.2)
 art('zgl_dragon_burst',1057-243*b,418,1326*b,b,-.08)
 const opening=out(u(0,420))
 if(opening<1)for(let k of [-1,1]){
   const x=720+k*opening*740;
   fill('#100f0d',1,x,0,k*762,810);fill('#b59658',1,x,0,k*6,810)
 }
}

// Her raised tower match-cuts to a low angle shot of the descending seal.
function palace({F,p,t,e,u,fade,art,world,glow,air,enemy,veil,strike,spray,drift,fill}){
 const rise=out(u(0,871)),cut=e(781,1050),drop=u(918,F)**2,b=out(u(F,F+530))
 world('wuzetian_mingtang',1870-345*rise+288*cut,720,452-49*rise,0,.14)
 art('wuzetian_mingtang_halo',720,319,1010,.97*(1-cut),.45*p)
 art('wuzetian_mingtang_cutin',720,678-227*rise,1230-250*rise,1-cut)
 glow(720,395,718,'#ffb851',fade(734,916,961,1093))
 // Ground plane stays horizontal. A fixed-height seal opens into a low shock wave.
 const plane=fade(824,1070,F-45,F+85),shock=out(u(F,F+395));
 glow(948,625,430,'#ffbe48',plane*.52,.115)
 art('wuzetian_mingtang_halo',948,625,738,plane*.77,0,'source-over',.188)
 if(shock>0)glow(948,625,260+860*shock,'#ffca58',1-shock,.074)
 enemy(948,472,345,F,'#ffce76',cut*(1-e(F-38,F+84)))
 // The sprite is 616×818. Anchor the base instead of rotating or scaling its floor.
 const baseY=625-802*(1-drop),width=500+33*(1-drop);
 art('wuzetian_mingtang_pagoda',948,baseY-width*818/1232+26,width,cut*(1-e(F+138,F+470)))
 art('wuzetian_mingtang_beam',948,362,886,fade(1040,1250,F-15,F+32)*.44,Math.PI/2,'screen')
 strike(948,601,F,'#ffcf55',1.75);spray(948,598,F,'#fff2c0',86,1.39)
 art('wuzetian_mingtang_burst',948,605,1230*b,b*(1-e(F+179,F+804)))
 drift('wuzetian_mingtang_petal',38,910,540,999,F,112,-126)
 air('#ffce87',1.07)
}

// The camera faces right throughout. Travel and recoil are mirrored by playScene.
function ellipse(c,x,y,w,h,color,alpha=1,r=0,lw=3){
 if(alpha<=0||w<=0||h<=0)return;
 c.save();c.globalAlpha*=sat(alpha);c.strokeStyle=color;c.lineWidth=lw;
 c.beginPath();c.ellipse(x,y,w,h,r,0,TAU);c.stroke();c.restore()
}
function blizzard({t,low,line},count,dx,dy,color){
 for(let i=0;i<(low?count/2:count);i++){
  const k=.17+rng(i),x=(1700*rng(i+80)+t*k*dx+6800)%1700-130,y=(990*rng(i+180)+t*k*dy+1980)%990-90;
  line(x,y,x+dx*18*k,y+dy*18*k,color,k*2,.25+k*.31)
 }
}
function midnight(s){
 const {world,art,key,t,p,F,L,n,step,fade,glow,enemy,layer,c,veil,e,u,spray,strike,line}=s;
 world(key,1710-130*p,785-100*p,423,0,.28);
 veil('#270319',0,.83);
 const vanish=e(560,929);
 art('@hero',360-195*vanish,585-140*p,845+120*p,1-vanish);
 for(let i=0;i<32;i++){
  let q=u(480+i*12,1250+i*13),x=240+q*(1350*rng(i+3)+270),y=420+sin(i*8)*205-q*420;
  layer(()=>{c.fillStyle='#140615';c.beginPath();c.moveTo(-1,-.26);c.quadraticCurveTo(-.6,-.42,0,0);c.quadraticCurveTo(.4,-.4,1,-.26);c.lineTo(.4,.21);c.lineTo(0,.54);c.lineTo(-.36,.15);c.fill()},sin(q*Math.PI),x,y,-.4,14+i%9,29*sin(t*.026+i))
 }
 let j=Math.max(0,Math.min(n-1,Math.floor((t-F+30)/step))),h=F+j*step;
 enemy(969,422,477,h,'#fc3555',e(584,900));
 for(let i=0;i<n;i++){
  let a=F+i*step,v=u(a-173,a+126),r=i%2?.62:-.65;
  let x=952+(v-.58)*810,y=418+Math.tan(r)*(x-952);
  art(i===n-1?'@ult':'+',x,y,i===n-1?870:542,fade(a-180,a-70,a+20,a+147),r,'screen');
  strike(966,411,a,'#fc1740',i===n-1?1.5:.7,r);spray(940,421,a,'#ff9aa0',25);
  line(617,416-335*Math.tan(r),1290,416+335*Math.tan(r),'#fff1dd',4,fade(a-42,a,a+30,a+200))
 }
 const q=e(L,L+696);
 for(let i=0;i<27;i++)glow(940-730*q+70*sin(i),424+125*sin(i+q*6),6+i%9,'#ff1748',sin(q*3.14))
 art('@hero',108+167*q,434,501,e(L+120,L+574));
}
function presents(s){
 const {key,world,art,t,p,F,u,e,fade,enemy,strike,spray,glow}=s;
 world(key,1660,791-149*p,392,0,.14);
 blizzard(s,186,.15,.31,'#ffffff');
 enemy(1030,491,357,F,'#ffe497',e(610,890));
 const a=u(20,1650),x=-400+a*2320;
 art('@ult',x,226+86*cos(a*6),570+150*a,1,-.19*sin(a*6));
 art('@hero',276,558,586,1-e(355,824));
 for(let i=0;i<4;i++){
   const h=F+(i-3)*190,q=u(h-592,h),d=i===3?1.8:.74;
   art('+',993+(i-1)*46-475*(1-q),499-385*(1-q*q),288*d,fade(h-597,h-396,h,h+110),q*1.4);
   strike(1025,461,h,'#ffcf3c',d);spray(1024,478,h,'#fff389',36,d)
 }
 for(let i=0;i<7;i++){
  const h=F+95*i,q=u(h,h+683),X=220+155*i,Y=100+187*rng(i)
  glow(X,Y,159,'#ffbd22',sin(q*3.14)*.7);spray(X,Y,h,i%2?'#83ffff':'#ffd978',52,.45)
 }
}
function skyEye(s){
 const {key,world,art,F,L,t,p,e,u,fade,enemy,glow,line,spray,strike,c}=s;
 world(key,1620,780-98*p,405,0,.16);
 art('@hero',341,432-95*p,742,1-e(F-341,F+42));
 enemy(990,481,387,t<L-30?F:L,'#ffc365',e(400,777));
 const q=u(F-519,F+162);
 art('a:hound',30+1480*q,499-122*sin(q*3.14),513,fade(F-513,F-320,F,F+175),-.39+.69*q);
 strike(965,445,F,'#75fff0');spray(977,429,F,'#9bfffb');
 let a=fade(270,832,L-162,L-10);
 glow(993,146,380,'#ffd950',a,.23);
 ellipse(c,993,146,197,58*a,'#fff5ac',a,0,5);
 ellipse(c,993,146,22,50,'#fffad6',a,0,14);
 const v=fade(L-222,L-31,L+159,L+528);
 art('@ult',993,322,470*v,v);
 line(993,144,993,145+506*e(L-134,L),'#ffffe6',17,v);
 strike(987,531,L,'#ffc326',1.6);spray(978,564,L,'#ffeeb3',78)
}
function thunder(s){
 const {key,world,art,F,t,p,u,fade,enemy,glow,line,spray,strike,e,fill}=s;
 world(key,1760-230*p,721,420,0,.34);
 art('@hero',389-191*e(490,1060),450,817,1-e(667,1050));
 blizzard(s,112,-.56,.87,'#b1dafa');
 enemy(1007,486,410,F,'#768aff',e(574,838));
 for(let h of [328,684,F]){
  const a=fade(h-69,h,h+32,h+213);
  fill('#cfe9ff',.21*a);let X=h===F?1007:510+h*.47,Y=h===F?523:180;
  for(let i=1;i<=16;i++){
    let x=X+125*(rng(i+h)-.5)+11,y=Y-42;
    line(X,Y,x,y,'#8976ff',16,a*.6);line(X,Y,x,y,'#fcfeff',3,a);X=x;Y=y
  }
 }
 let q=u(F-632,F+45),a=fade(527,863,F+84,F+414);
 art('@ult',87+698*q*q,-84+429*q*q,752,a,.025);
 glow(990,517,480,'#68ceff',fade(F-70,F,F+147,F+604),.57);
 strike(1001,494,F,'#76daff',1.53);spray(998,546,F,'#b2efff',106)
}
function circuit(s){
 const {world,key,t,F,n,step,p,art,e,u,fade,line,enemy,strike,spray,fill,layer}=s;
 world(key,1760+120*sin(p*8),806-181*p,392,-.042,.12);
 art('@hero',482-490*e(420,771),422,790,1-e(467,750));
 for(let i=0;i<n;i++){
  let h=F+step*i,q=u(h-319,h+197),x=290+1190*q,y=368+291*q*q+(i%2)*62;
  if(i===0){x+=320*(1-q)**2;y-=53*sin(q*3.14)}
  if(i===1){x-=359*(1-q)**2;y+=136*(1-q)**2}
  if((t>=h-step/2&&t<h+step/2)||(i===n-1&&t>=h+step/2))enemy(1008,442,362,h,'#abdeff',1);
  spray(990,506,h,'#f2fdff',43);
  if(q<=0||q>=1)continue;
  for(let j=0;j<8;j++)line(0,y-153+j*5,x,y-38+j*5,j%2?'#ff3851':'#feecff',3,sin(q*3.14)*.74)
  art('@ult',x,y,146+(417+128*i)*q,fade(h-302,h-158,h+46,h+134),.18-.42*q-.14*(i%2));
  strike(981,491,h,'#9ae3ff')
 }
 let cut=e(s.L+166,s.L+757);
 if(cut>0&&cut<1)layer(()=>{for(let i=0;i<5;i++)for(let j=0;j<14;j++)fill((i+j)%2?'#fafcfc':'#101222',1,i*74,j*74+16*sin(i+t*.016),75,76)},.87,-580+2377*cut,-78,.22)
}

function highNoon(s){
 const {key,world,art,c,t,p,F,L,enemy,e,u,fade,spray,strike,line,air,fill}=s;
 world(key,1550+240*e(500,1100),716,413,0,.21);
 s.veil('#3a160d',0,1-e(508,991));
 air('#ffc575',3,72);
 const open=1-e(323,843);
 art('@hero',354,405+273*open,684+521*open,1-e(721,994));
 fill('#1e0b13',1,0,0,1440,149*open);fill('#1e0b13',1,0,810-149*open,1440,150*open);
 enemy(1009,451,424,t<L-24?F:L,'#ffb237',e(618,931));
 const a=fade(585,918,F,F+197);
 const smoke=u(L,L+750);
 for(let i=0;i<8;i++)s.glow(888-365*smoke+i*25,472-264*smoke+70*sin(i),73+i*8,'#ffd193',.17*sin(smoke*3.14),.54);
 art('@ult',741+160*e(641,996),401,650,a);
 for(let i=0;i<3;i++)ellipse(c,1017,421+i*21,352-230*e(737,F),48,'#ffc451',a,-.16+i*.06,4);
 for(let i=0;i<6;i++){
  let h=F+i*(L-F)/5,d=i%2?1:-1,y=420+71*cos(i*7.5),q=u(h-146,h+33);
  let X=100+995*q,Y=y+d*185*(1-q);
  line(X-435,Y+d*80,X,Y,'#ffe393',3,fade(h-152,h-43,h,h+66));
  art('+',X,Y,392,fade(h-142,h-67,h,h+60),-d*.19);
  strike(1000,y,h,'#ff9429',i===5?1.5:.51,-d*.18);
  spray(984,y,h,'#ffda77',19,.68)
 }
}
function teaParty(s){
 const {world,key,t,F,art,enemy,u,e,fade,spray,strike,glow,layer,fill}=s;
 world(key,1660-170*e(100,1240),730,419,0,.19);
 art('@hero',368,461-73*sin(t*.005),685,1-e(636,1024));
 enemy(991,453,403,F,'#ffab9a',e(511,826));
 let w=e(536,F);
 art('+',450+537*w,432,851*w,fade(581,956,F,F+363),.25-.65*w);
 for(let i of [-1,1]){
  let q=u(F-615,F),v=u(F,F+610),X=981+i*(1-q)*822+i*v*436;
  layer(()=>art('a:hare',0,0,335,1,cos(t*.006)*.15),fade(F-604,F-366,F+100,F+577),X,460-217*sin(Math.PI*q)-348*v+425*v*v,0,-i,1)
 }
 strike(979,437,F,'#ff9952',1.4);spray(983,450,F,'#ffd18f',95);
 const q=u(F,F+943);
 for(let i=0;i<47;i++){
  let X=990+out(q)*1153*(rng(i+81)-.52),Y=445-q*(622+840*rng(i+21))+q*q*1410;
  glow(X,Y,15,'#fff195',sin(q*3.14));
  layer(()=>fill(i%2?'#ff607d':'#fff3cc',1,-4,-10,8,20),sin(q*3.14),X,Y,i+q*8)
 }
}
function protocol(s){
 const {world,key,t,p,F,art,c,enemy,e,u,fade,strike,line,glow,spray,fill}=s;
 world(key,1620+212*p,790-211*p,405,0,.25);
 blizzard(s,185,-.19,1.36,'#c0e4ff');
 art('@hero',440-363*e(580,935),434,931,1-e(562,920));
 enemy(1002,463,390,F,'#ffc166',e(526,832),1.37);
 let a=fade(445,709,F-210,F-40),r=386-248*e(485,F-430);
 for(let i=0;i<4;i++){
  let b=t*.003+i*TAU/4;
  line(1002+cos(b)*r,456+sin(b)*r,1002+cos(b)*(r+52),456+sin(b)*(r+52),'#ff5944',5,a)
 }
 ellipse(c,1002,456,r,r,'#ff7662',a,0,2);
 let q=u(F-541,F+30);
 art('u:missile',179+742*q,-115+487*q*q,412,fade(F-542,F-419,F,F+42),Math.atan(974*q/742));
 strike(1007,461,F,'#ffae43',2);
 fill('#ffedc2',.46*fade(F-24,F,F+22,F+174));
 art('@ult',1004,498,929*out(u(F,F+375)),fade(F-30,F+42,F+124,F+517));
 let v=out(u(F,F+789));
 art('u:nuke',969,656-291*v,483*v,fade(F,F+174,F+591,F+1136));
 glow(976,610,798,'#ff7e22',.76*sin(v*3.14),.21);spray(995,608,F,'#ffd684',124,1.49)
}
function solarTomb(s){
 const {world,key,p,t,F,e,u,art,c,enemy,fade,strike,air,spray,glow,line}=s;
 world(key,1750-246*p,720,418,0,.25);
 air('#ffd464',3,139);
 art('@hero',311,441,698,1-e(513,947));
 const q=e(430,F-157);
 art('u:anubis',193+451*q,520-181*sin(q*3.14),730,fade(417,700,F-158,F+95));
 enemy(991,457,412,F,'#ffc930',e(645,920));
 let d=u(F-419,F),w=fade(582,960,F+311,F+819);
 for(let i=0;i<3;i++){
  ellipse(c,985,647,283+i*48,37+i*9,'#ffc542',w,0,3);
  line(981+i*180-180,0,981+i*180-180,658,'#ffd86a',3,w*.47)
 }
 art('@ult',983,74+384*d*d,572,w);
 strike(981,605,F,'#ffb300',1.77);
 glow(988,615,789,'#ffaf22',fade(F-42,F,F+123,F+668),.23);
 spray(981,611,F,'#ffd98f',115,1.18)
}
function dragonRide(s){
 const {world,key,p,t,F,L,step,n,e,u,art,enemy,fade,strike,spray,line,glow}=s;
 world(key,1880,868-268*p,364+105*p,-.066,.21);
 art('@ult',353+240*p,355-135*e(502,1043),803,1-e(636,1024),-.16);
 art('@hero',319+87*p,429,659,1-e(440,879));
 let j=Math.max(0,Math.min(n-1,Math.floor((t-F+24)/step)));
 enemy(975,509-248*e(F,L)+277*e(L,L+218),379,t>L+168?L+220:F+j*step,'#70dfff',e(615,917),.52);
 for(let i=0;i<n;i++){
   let h=F+i*step,r=i%2?.26:-.36,y=490-i*239/Math.max(1,n-1),q=u(h-149,h+122),x=-104+1724*q;
   let a=fade(h-148,h-58,h+18,h+114);
   line(0,y-975*Math.tan(r),x,y+(x-975)*Math.tan(r),'#c4faff',6,a);
   art(i%3===0?'u:dash':'+',x,y+(x-975)*Math.tan(r),623,a,r);
   strike(976,y,h,'#61d6ff',.67,r);spray(986,y,h,'#fffad0',21,.72)
 }
 art('@ult',939,81+324*e(L-99,L+213),784,fade(L-70,L+136,L+252,L+671));
 strike(992,586,L+220,'#76baff',1.56);spray(989,584,L+220,'#fffab7',92)
}
function starDock(s){
 const {key,world,p,t,extra,art,enemy,fade,e,u,layer,strike,glow,spray}=s;
 const fire=extra.isPreview||extra.yinlihuaWillFire!==false;
 const hit=s.ms*.616, x=fire?368:720;
 world(key,1650,720,410,0,.23);
 layer(()=>world(key+'_orbit',1614+104*p,722,411,0,.19),e(501,989));
 art('u:halo',x,374,727*e(0,530),.83,p*2);
 art('u:wings',x,348,889*e(43,618),.99);
 art('@hero',x,529-133*e(0,668)+14*sin(t*.005),588);
 if(fire)enemy(1096,449,409,hit,'#7dfbff',e(558,892));
 const count=extra.yinlihuaAfterCount||3;
 for(let i=0;i<count;i++){
  let b=i*TAU/count+t*.0021,X=x+cos(b)*319,Y=429+sin(b)*214;
  let a=e(311+i*92,720+i*73);
  art('a:drone',X,Y,135+36*sin(b),a);
 }
 if(fire){
  if(!extra.sceneMs||extra.isPreview){
   for(let i=0;i<4;i++){
     const z=822+127*i,r=i%2?230:580;
     art('a:beam',811,r+(449-r)*.5,601,fade(z-42,z,z+41,z+124),Math.atan((449-r)/570))
   }
  }
  let a=fade(hit-551,hit-128,hit+144,hit+552);
  art('u:gate',1095,137,241,a,t*.002);
  art('u:pillar',1094,400,392,fade(hit-86,hit,hit+174,hit+494));
  strike(1093,510,hit,'#9af6ff',1.45);spray(1095,517,hit,'#98e1ff',75)
 }else glow(x,640,421,'#a6deff',.51,.08)
}
