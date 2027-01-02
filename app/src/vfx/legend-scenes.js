import { chapter } from './legend-chapter.js';
// All times are in milliseconds. One timeline drives hits, portraits, audio and previews.
const scores = {
  ...chapter,
  libai_dracula:         [3520,180,990,4,midnight],
  caocao_santa:          [4080,0,970,1,presents],
  huoqubing_erlang:      [1090,511,1080,2,skyEye],
  guanyu_odin:           [3550,0,1500,1,thunder],
  qinliangyu_racer:      [2650,700,1000,3,circuit],
  modu_cowboy:           [2510,1440,1100,2,highNoon],
  huamulan_maid:         [1470,0,1150,1,teaParty],
  liuxiu_agent:          [1450,0,1270,1,protocol],
  mengtian_pharaoh:      [1530,0,1040,1,solarTomb],
  zhaoyun_knight:        [977,152,1064,7,dragonRide],
  yinlihua_seraph:       [4180,0,870,1,starDock],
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
let _holdCanvas=null,_holdCtx=null,_holdName='',_holdReady=false;
function _ensureHoldCanvas(vw,vh){
  if(typeof document==='undefined'||!vw||!vh)return null;
  if(!_holdCanvas){
    _holdCanvas=document.createElement('canvas');
    _holdCtx=_holdCanvas.getContext('2d');
  }
  if(_holdCanvas.width!==vw||_holdCanvas.height!==vh){
    _holdCanvas.width=vw;_holdCanvas.height=vh;
  }
  return _holdCtx;
}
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
 function video(name,rate=1,x=720,y=405,w=1440,a=1,startSec=0,targetOverride=null){
   if(w<=0||a<=0)return false;
   const vid=fetchImage('v:'+name);
   if(!vid)return false;
   const dur=Number.isFinite(vid.duration)&&vid.duration>0.1?vid.duration:5.056;
   const rawTarget=typeof targetOverride==='number'?targetOverride:startSec+(t/1000)*rate;
   const target=Math.min(dur-0.04,Math.max(0,rawTarget));
   const muted=!!vid._goldMuted;
   const fadeOut=t>=ms-260?sat((ms-t)/260):1;
   const vol=muted?0:Math.max(0,Math.min(0.96,0.96*fadeOut));
   const now=typeof performance!=='undefined'?performance.now():t;

   if(t>=ms-45||vid.ended){
     vid.muted=true;
     if(!vid.paused){try{vid.pause()}catch{}}
   }else{
     vid.muted=muted;
     if(!muted){try{vid.volume=vol}catch{}}
     // 仅在起播前尚未开始且不处于 seeking 时归零；绝不在播放中途因轻微抖动反复硬 seek 触发 GOP 重解黑屏！
     if(t<150&&!vid.seeking&&vid.readyState>=1&&vid.currentTime>0.25&&now-(vid._lastSeekAt||0)>600){
       vid._lastSeekAt=now;
       try{vid.currentTime=startSec}catch{}
     }else if(!vid.seeking&&vid.readyState>=2){
       const diff=target-vid.currentTime;
       if(Math.abs(diff)>1.5&&now-(vid._lastSeekAt||0)>1200){
         vid._lastSeekAt=now;
         try{vid.currentTime=target}catch{}
       }else if(Math.abs(diff)>0.16){
         // 温和微调播速追帧（0.92x~1.12x），零黑屏、不断音、零 GOP 重解卡顿
         const adj=Math.max(0.92,Math.min(1.12,rate+diff*0.28));
         if(Math.abs((vid.playbackRate||1)-adj)>0.02){try{vid.playbackRate=adj}catch{}}
       }else if(Math.abs((vid.playbackRate||1)-rate)>0.02){
         try{vid.playbackRate=rate}catch{}
       }
     }
     if(vid.paused&&!vid.ended&&!vid.seeking&&target<dur-0.08){
       try{const pr=vid.play();if(pr&&pr.catch)pr.catch(()=>{})}catch{}
     }
   }

   const canDraw=!vid.seeking&&vid.readyState>=2&&vid.videoWidth>0&&vid.videoHeight>0;
   if(canDraw){
     const h=vid.videoHeight/vid.videoWidth*w;
     layer(()=>{c.drawImage(vid,-w/2,-h/2,w,h)},a,x,y,0);
     // 节流（~12fps）缓存最新有效帧：降低 80% 拷贝开销，且任意瞬间掉帧/seek/结尾定格都用上一帧无缝托底，绝不闪黑屏！
     if(!vid._hasFrame||t-(vid._lastHoldT||-999)>=80){
       const hctx=_ensureHoldCanvas(vid.videoWidth,vid.videoHeight);
       if(hctx){
         try{hctx.drawImage(vid,0,0,vid.videoWidth,vid.videoHeight);_holdName=name;_holdReady=true;vid._hasFrame=true;vid._lastHoldT=t}catch{}
       }
     }
     return true;
   }
   if(vid._hasFrame&&_holdReady&&_holdName===name&&_holdCanvas&&_holdCanvas.width>0){
     const h=_holdCanvas.height/_holdCanvas.width*w;
     layer(()=>{c.drawImage(_holdCanvas,-w/2,-h/2,w,h)},a,x,y,0);
     return true;
   }
   // 冷启动首帧未解出前用角色原版高清舞台底图温和托底，绝不露出死黑块
   art(key+'_domain_bg',x,y,w,a*.82,0);
   return false;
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
 const pv=!!extra.isPreview;
 if(pv){
   // Fill .vp-stage (210,173,1020,478) with a cinema matte, then fit exact 16:9 inside with zero cropping.
   fill('#06070d',opacity,210,173,1020,478);
 }
 const scale=pv?478/810:1;
 const pvW=1440*scale;
 const tx=pv?(dir<0?720+pvW*.5:720-pvW*.5):(dir<0?1440:0);
 const ty=pv?173:0;
 layer(()=>{
   c.beginPath();c.rect(0,0,1440,810);c.clip();
   score.paint({c,key,ms,t,p,F,L,n,step,u,e,fade,layer,fill,art,video,glow,line,air,field,world,veil,mask,spray,strike,enemy,drift,extra,low});
   const g=c.createLinearGradient(0,0,0,810);
   for(let [k,v] of [[0,'#06031580'],[.19,'#09031700'],[.74,'#0c071300'],[1,'#030311bc']])g.addColorStop(k,v);
   fill(g);
 },opacity,tx,ty,0,dir<0?-scale:scale,scale);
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
// Native 24fps 5s gothic anime cutscene video for Li Bai ("Count Dracula"):
// 0..3500ms: Blood-moon wine-to-bats dive, cathedral stained-glass dash & rapier glint ->
// 3500..5050ms: Ruined cathedral nave 4-hit crimson cross-slash climax centered on live enemy.
function midnight(s){
 const {t,ms,F,L,n,step,fill,video,fade,glow,enemy,e,spray,strike,line}=s;
 fill('#11040b');

 const j=Math.max(0,Math.min(n-1,Math.floor((t-F+30)/step))), h=F+j*step;
 const sh=sin(t*.11)*5.2*(e(h,h+45)-e(h+45,h+150));
 video('libai_dracula_ult',1,720,405+sh*.45,1444,1,0);

 // Video cuts to the ruined blood-moon cathedral nave at ~3.50s (1.0x native audio & motion).
 const ex=720, ey=460;
 const enemyA=fade(3460,3580,ms-380,ms-100);
 if(enemyA>0.01){
  enemy(ex,ey,404,h,'#fc3555',enemyA,.48);
  for(let i=0;i<n;i++){
   const a=F+i*step, r=i%2?.58:-.60, end=i===n-1;
   const la=fade(a-30,a,a+22,a+160);
   if(la>0.01){
    line(ex-310,ey-310*Math.tan(r),ex+310,ey+310*Math.tan(r),'#ffe4e8',end?5.2:3.2,la);
   }
   strike(ex,ey-18,a,'#fc1740',end?1.48:.76,r);
   spray(ex,ey-10,a,'#ff9aa8',end?48:22,end?1.02:.74);
  }
  glow(ex,ey-14,340,'#ff1c4a',fade(L-30,L+30,L+140,L+440)*.40);
 }
}
// Native 24fps 5s festive anime cutscene video for Cao Cao ("Warlord Santa"):
// 0..3750ms: Moonlit clocktower tiger sleigh, sunglasses smirk & gift-storm dive ->
// 3750..5050ms: Snowy square giant crown gift box fireworks detonation centered on live enemy at F=4080ms.
function presents(s){
 const {t,ms,F,fill,video,e,fade,enemy,strike,spray,glow}=s;
 fill('#0b1024');

 const sh=sin(t*.088)*5.8*(e(F,F+65)-e(F+65,F+240));
 video('caocao_santa_ult',1,720,405+sh*.45,1444,1,0);

 // Video cuts into the snowy Christmas town square at ~3.75s and detonates at ~4.08s (1.0x native).
 const ex=720, ey=458;
 const enemyA=fade(3720,3880,ms-360,ms-100);
 if(enemyA>0.01){
  enemy(ex,ey,392,F,'#ffe497',enemyA,.54);
  glow(ex,ey+14,390,'#ffcf48',fade(F-40,F+35,F+150,F+460)*.46);
  strike(ex,ey-12,F,'#ffd64a',1.42);
  spray(ex,ey+6,F,'#fff39c',58,1.0);
 }
}
function skyEye(s){
 const {key,world,art,F,L,t,e,u,fade,enemy,glow,strike,c,fill}=s;
 // The hound crosses the lens. Its wake opens the eye onto a reverse shot.
 const rush=u(F-630,F+200),open=e(F-10,F+262),shut=e(L+315,L+848);
 world(key,1860+330*rush,885-385*rush,452,0,.11);
 if(t<F+120){
   art('@hero',546-284*rush,508,925,1-e(387,824));
   enemy(1065,451,443,F,'#cdfafa',fade(451,801,F,F+101));
   strike(1050,435,F,'#bfffff',1.24);
 }
 const aperture=Math.sin((open-shut)*Math.PI*.5);
 fill('#041721',open*.93);
 if(aperture>.001){
   const x=720,h=355*aperture;
   c.save();c.beginPath();c.moveTo(-90,406);
   c.bezierCurveTo(315,406-h*1.36,1125,406-h*1.36,1530,406);
   c.bezierCurveTo(1125,406+h*1.36,315,406+h*1.36,-90,406);
   c.closePath();c.clip();
   world(key,2380-565*open,716,441,0,.53);
   glow(x,386,571,'#ffe69b',.42);
   enemy(x,473,388,L,'#ffc365',1-e(L+89,L+385),.24);
   const beam=e(L-188,L);
   art('@ult',x,-156+482*beam,403+158*beam,fade(F+112,L-99,L+193,L+601));
   glow(x,374,320,'#fff4b3',.5*fade(L-104,L,L+69,L+432),2.5);
   strike(x,601,L,'#ffe984',1.8);
   c.restore();
   for(const dir of [-1,1]){
     c.save();c.beginPath();c.moveTo(-90,406);
     c.bezierCurveTo(315,406+dir*h*1.36,1125,406+dir*h*1.36,1530,406);
     c.strokeStyle='#ffeab3';c.lineWidth=5;c.stroke();c.restore();
   }
 }
 const x=-319+2323*rush*rush;
 art('a:hound',x,516-120*sin(Math.PI*rush),520+830*rush*rush,fade(F-630,F-437,F+38,F+200),-.15+.27*rush);
 fill('#f9f1c9',.75*fade(F-58,F,F+16,F+138));
}
// Native 24fps 5s Norse epic anime cutscene video for Guan Yu ("Odin"):
// 0..3550ms: Sleipnir gallop, glowing eyes, airborne throw & Gungnir POV dive ->
// 3550..5050ms: Ancient snow ruins thunder dome detonation & ravens sweeping past live enemy at F=3550ms.
function thunder(s){
 const {t,ms,F,fill,video,e,fade,enemy,glow,spray,strike}=s;
 fill('#0a101b');

 const sh=sin(t*.095)*6.8*(e(F,F+60)-e(F+60,F+240));
 video('guanyu_odin_ult',1,720,405+sh*.45,1444,1,0);

 // Video impacts the ruins at ~3.55s and blooms into the thunder dome at ~3.75s (1.0x native).
 const ex=720, ey=455;
 const enemyA=fade(3500,3660,ms-400,ms-100);
 if(enemyA>0.01){
  enemy(ex,ey,386,F,'#76daff',enemyA,.56);
  fill('#dff5ff',.24*fade(F-20,F+15,F+55,F+170));
  glow(ex,ey+16,420,'#68d4ff',fade(F-30,F+25,F+140,F+440)*.48);
  strike(ex,ey-10,F,'#88e4ff',1.52);
  spray(ex,ey+16,F,'#c8f4ff',64,1.02);
 }
}
// Native 24fps 5s racing anime cutscene video for Qin Liangyu ("Snow Fox Navigator"):
// 0..2500ms: Neon night supercar boost, cockpit visor lock-on & blue nitro ignition ->
// 2500..5050ms: High-speed bridge drift sparks (Hit 1 at 2650ms), red light-trail flyby (Hit 2 at 3350ms) & finish burst (Hit 3 at 4050ms).
function circuit(s){
 const {t,ms,F,L,n,step,fill,video,enemy,e,fade,strike,spray,glow}=s;
 fill('#0a0c18');

 const j=Math.max(0,Math.min(n-1,Math.floor((t-F+30)/step))), h=F+j*step;
 const sh=sin(t*.11)*5.0*(e(h,h+45)-e(h+45,h+170));
 video('qinliangyu_racer_ult',1,720,405+sh*.45,1444,1,0);

 // Video enters wide highway bridge drift & red light-trail sweep from ~2.52s (1.0x native).
 const ex=720, ey=455;
 const enemyA=fade(2520,2720,ms-420,ms-120);
 if(enemyA>0.01){
  enemy(ex,ey,376,h,'#9ae3ff',enemyA,.50);
  for(let i=0;i<n;i++){
   const a=F+i*step, end=i===n-1;
   strike(ex,ey-8,a,end?'#ff4560':'#7dd3fc',end?1.35:.86,i%2?.18:-.22);
   spray(ex,ey+10,a,end?'#ff98a8':'#e0f7ff',end?48:24,end?1.0:.78);
  }
  glow(ex,ey,340,'#ff3851',fade(L-30,L+30,L+150,L+440)*.38);
 }
}

// Native 24fps 5s western anime cutscene video for Modu ("Golden Cowboy"):
// 0..3600ms: Crimson sunset eagle, quick-draw revolver fire (Hit 1 at F=2510ms) & bullet-time canyon tracking ->
// 3600..5050ms: Fiery canyon explosion with rearing stallion centered on live enemy (Hit 2 at L=3950ms).
function highNoon(s){
 const {t,ms,F,L,fill,video,enemy,e,fade,spray,strike,glow}=s;
 fill('#1e0b08');

 const sh1=sin(t*.10)*4.2*(e(F,F+50)-e(F+50,F+160));
 const sh2=sin(t*.09)*6.5*(e(L,L+65)-e(L+65,L+240));
 video('modu_cowboy_ult',1,720,405+(sh1+sh2)*.45,1444,1,0);

 // Video opens onto the red-sunset canyon explosion at ~3.60s; fireball detonates at ~3.95s (1.0x native).
 // Place enemy left-of-center inside the canyon fireball (x=660) leaving the rearing cliff stallion clear on the right.
 const ex=660, ey=460;
 const enemyA=fade(3560,3740,ms-360,ms-100);
 if(enemyA>0.01){
  enemy(ex,ey,384,t<L?F:L,'#ffb237',enemyA,.54);
  glow(ex,ey-12,380,'#ff9429',fade(L-35,L+30,L+150,L+440)*.48);
  strike(ex,ey-10,L,'#ffaa33',1.48);
  spray(ex,ey,L,'#ffda77',56,.96);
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
// 刘秀 · 通讯特写切至目标所在的停机坪。第一枚弹头触地时结算原有的一击。
function protocol(s){
 const {c,t,F,layer,fill,art,line,enemy,glow,mask,e,u,fade}=s;
 const cut=F-693;
 const dusk=(top,middle,base,y)=>{
   const g=c.createLinearGradient(0,0,0,y);
   g.addColorStop(0,top);g.addColorStop(.72,middle);g.addColorStop(1,base);
   fill(g,1,0,0,1440,y);
 };
 const polygon=(points,color)=>mask(points,()=>fill(color));
 if(t<cut){
   const q=e(0,cut);
   dusk('#080f29','#3866a1','#ffc097',810);
   glow(1083,494,550,'#efa078',.74,.25);
   art('liuxiu_agent_domain_bg',662-45*q,657,2490,.74);
   // Foreground parapet with a receding illuminated bevel.
   polygon([[0,698],[1440,631],[1440,810],[0,810]],'#0e1c32');
   line(0,698,1440,631,'#70bdeb',5);
   line(0,735,1440,655,'#293a51',22);
   const width=2610+310*q,x=645-66*q,y=315+width*.275;
   mask([[0,0],[1126,0],[880,810],[0,810]],()=>art('@hero',x,y,width));
   line(1126,0,880,810,'#cae9ff',2,.74);
   // The glove touches the earpiece at this fixed point on the illustration.
   const ex=x-width*.071,ey=y-width*.273;
   glow(ex,ey,31,'#80faff',.85);
   for(let i=0;i<3;i++){
     const v=u(50+118*i,480+118*i);
     if(v<=0||v>=1)continue;
     layer(()=>{c.strokeStyle='#b7efff';c.lineWidth=2.7;
       c.beginPath();c.arc(ex,ey,16+63*v,2.47,3.77);c.stroke()},Math.sin(Math.PI*v));
   }
   for(let i=0;i<33;i++){
     const b=3+Math.abs(sin(i*1.32+t*.017)*sin(i*.52+t*.009))*27*sin(i*3.14/33);
     line(1104+i*7,355-b,1104+i*7,355+b,'#d6f6ff',3,fade(86,200,535,714));
   }
 }else{
   const v=e(cut,F),shock=out(u(F,F+356)),cool=e(F+257,F+920);
   dusk('#050e23','#40618e','#e09e88',588);
   art('liuxiu_agent_domain_bg',520,789,3210+116*v,.69);
   glow(720,541,918,'#6f8cbc',.6,.15);
   fill('#122239',1,0,578,1440,232);
   const deck=c.createLinearGradient(0,578,0,810);
   deck.addColorStop(0,'#7194b7');deck.addColorStop(1,'#09152a');
   fill(deck,.69,0,578,1440,232);
   for(let j=-5;j<=5;j++)line(720+j*88,578,720+j*375,810,'#162d4b',3,.65);
   for(const row of [590,609,655,758])line(0,row,1440,row,'#182d46',3,.75);
   for(const dir of [-1,1]){
     line(720+dir*236,578,720+dir*605,810,'#e09754',9);
     for(let i=1;i<6;i++)glow(720+dir*(325+i*68),576+i*39,32,'#ffc67f',1,.25);
   }
   ellipse(c,720,646,360,71,'#dee7e7',.65,0,8);
   const size=445-91*v;
   enemy(720,652-size/2,size,F,'#ffc477',1-e(F+30,F+246),.57);
   glow(720,646,469,'#ff540d',.93*e(cut+172,F)*(1-cool),.17);
   for(const side of [-1,1,0]){
     const land=F+Math.abs(side)*91+side*34,k=u(land-526,land);
     if(k<=0||k>=1)continue;
     const nose=-85+735*k*k,w=side?369:554;
     const a=side*.18,tx=720+side*299+Math.tan(a)*(650-nose);
     line(tx, nose, tx+Math.tan(a)*950,nose-950,'#ffb65a',side?7:16,.55);
     art('u:missile',tx+sin(a)*w*.49,nose-cos(a)*w*.49,w,1,Math.PI/2+a);
   }
   if(t>=F){
     const tail=1-e(F+742,F+1180);
     glow(720,605,900,'#ff6418',tail,.64);
     for(const dir of [-1,1]){
       const r=out(u(F+91+dir*34,F+458+dir*34));
       glow(720+299*dir,643,342*r,'#ff812e',1-r,.66);
     }
     art('u:nuke',720,682-302*shock,472*shock,tail);
     ellipse(c,720,659,950*shock,139*shock,'#ffe6b1',1-shock,0,15);
     glow(720,618,920,'#fff6bb',1-cool,.075);
     fill('#fff8dc',.89*(1-e(F+38,F+188)));
   }
 }
 fill('#b1eaff',.66*fade(cut-46,cut,cut+7,cut+92));
 fill('#030914',1,0,0,1440,46);fill('#030914',1,0,764,1440,46);
}
function solarTomb(s){
 const {world,key,t,F,e,u,art,c,enemy,fade,strike,glow,line,fill,mask}=s;
 // First see the court through the gates. Then look up at the eclipsed sun.
 const opening=out(u(0,622)),lock=e(F-368,F-102);
 world(key,1594+245*opening,720,432,0,.13);
 for(const dir of [-1,1]){
   const x=720+dir*(164+433*opening);
   fill('#120e1b',1,dir<0?0:x,0,dir<0?x:1440-x,810);
   line(x,0,x,810,'#a7682d',9);
   line(x+dir*26,0,x+dir*26,810,'#ffcf7c',2);
 }
 art('@hero',718-298*opening,480,818,1-e(445,838));
 const leap=e(415,1037);
 art('u:anubis',-393+2428*leap,531-174*sin(leap*Math.PI),700+645*leap,fade(402,561,919,1040));
 if(t>778){
   const r=e(788,988),fall=u(F-471,F),wave=out(u(F,F+653));
   s.layer(()=>{
     world(key,2064+203*fall,720,496,0,.47);
     const targetY=602;
     enemy(720,targetY,232,F,'#ffb847',1-e(F,F+104),.24);
     const shadow=134+533*lock;
     s.layer(()=>{
       const g=c.createRadialGradient(0,0,0,0,0,shadow);
       g.addColorStop(0,'#100a18ec');g.addColorStop(.73,'#100a18a8');g.addColorStop(1,'#100a1800');
       fill(g,1,-shadow,-shadow,2*shadow,2*shadow);
     },1,720,712,0,1,.13);
     glow(720,158,533,'#ffc64a',1-fall);
     art('@ult',720,-186+558*fall*fall,418+444*fall,1-e(F+481,F+884));
     strike(720,674,F,'#ffb300',1.9);
     if(t>=F){
       glow(720,655,1033,'#ff8a2f',1-wave,.4);
       ellipse(c,720,704,107+1110*wave,183*wave,'#ffe68f',1-wave,0,18);
       for(const dir of [-1,1]){
         const reach=wave*836;
         mask([[720,688],[720+dir*reach,654-189*wave],[720+dir*reach,810],[720,810]],()=>fill('#c27a34',.66*(1-wave)));
       }
     }
   },r);
 }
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
// Native 24fps 5s sci-fi goddess anime cutscene video for Yin Lihua ("Seraphic Mecha Butterfly"):
// Deploy-only (!fire): plays 0..3.35s eye-open, crystal wing unfurl & drone release at 1.0x native speed;
// Full salvo / preview (fire): plays full 5.05s at 1.0x native speed with orbital pillar landing at F=4180ms.
function starDock(s){
 const {t,ms,F,extra,fill,video,enemy,fade,e,strike,glow,spray}=s;
 const fire=extra.isPreview||extra.yinlihuaWillFire!==false;
 fill('#070b1e');

 if(!fire){
  // Deploy-only mode: serene eye-open, crystal wing unfurl & 4-butterfly drone launch (0..3.35s at 1.0x native).
  video('yinlihua_seraph_ult',1,720,405,1444,1,0);
  glow(720,400,340,'#a5f3fc',e(ms*.25,ms*.75)*.16);
  return;
 }

 // Full salvo mode: 1.0x native 5s cutscene with orbital pillar landing at F=4180ms!
 const sh=sin(t*.085)*5.2*(e(F,F+60)-e(F+60,F+230));
 video('yinlihua_seraph_ult',1,720,405+sh*.45,1444,1,0);

 // Video cuts to the white marble orbital sanctuary hall at 3.96s & fires pillar at 4.18s (F=4180ms).
 const ex=720, ey=460;
 const enemyA=fade(3940,4080,ms-360,ms-100);
 if(enemyA>0.01){
  enemy(ex,ey,388,F,'#7dfbff',enemyA,.48);
  glow(ex,ey+18,380,'#80f5ff',fade(F-35,F+25,F+160,F+460)*.42);
  strike(ex,ey+32,F,'#9af6ff',1.32);
  spray(ex,ey+60,F,'#c4f1ff',44,.88);
 }
}
