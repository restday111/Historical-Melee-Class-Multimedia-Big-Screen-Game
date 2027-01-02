// One camera space for either side. Times are shared with the combat and audio clocks.
export const gallery = Object.freeze({
  zhangsun_lantern: [1950, 0, 1350, 1, procession],
  huatuo_perfume:   [1700, 0, 1430, 0, glasshouse],
  dengsui_auction:  [1115, 377, 1350, 3, appraisal],
  weiqing_orca:     [1550, 0, 1690, 1, breaker],
  liqingzhao_ink:   [2280, 680, 890, 2, inkRain],
  banzhao_ferry:    [1300, 600, 1450, 2, ferry],
});

const {sin,cos,PI}=Math;
function ripple(c,x,y,w,h,color,alpha,weight=3){
  if (w<=0 || h<=0 || alpha<=0) return;
  c.save(); c.globalAlpha*=alpha;
  c.beginPath(); c.ellipse(x,y,w,h,0,0,2*PI);
  c.lineWidth=weight; c.strokeStyle=color; c.stroke(); c.restore();
}

function procession(s){
  const {c,t,key,F,world,art,glow,u,e,enemy,air,fade,strike,spray}=s;
  const travel=e(0,F), lift=e(F,F+950);
  world(key,1800-258*travel,829-151*travel,450-53*travel,0,.32);
  air('#ffc574',-1,58);
  // Votive lights leave vertical, trembling reflections in the canal.
  for(let i=0;i<(s.low?16:37);i++){
    const x=(i*298.5+41*sin(t*.002+i))%1470, y=735-((i*171+t*.114+lift*300)%850);
    const r=4+7*(i%5)/4;
    glow(x,y,4*r,'#ff842c',.52);
    s.layer(()=>{s.fill('#e9632b',1,-r,-r*1.45,2*r,2.45*r);s.fill('#ffe7a0',1,-r*.69,-r,1.38*r,1.56*r)},.85,x,y,.14*sin(i+t*.002));
    glow(x,683+58*sin(i+t*.002),r*4,'#ffbe58',.24,.12);
  }
  enemy(1088,415,465,F,'#ff8640',e(440,890));
  art('@hero',346-145*travel,556-113*travel,914-425*travel,1-e(820,1330));
  const f=u(675,F),x=375+705*f,y=410+214*sin(f*PI*1.25);
  for(let i=0;i<4;i++){
    const v=u(589+141*i,F+160);
    art(key+'_prop',380+795*v,338+212*sin(v*3+i*.49),145-i*13,fade(575+i*143,801+i*143,F-110,F+72),.48*cos(v*3+i*.49));
  }
  ripple(c,662,642,410*e(895,1580),51*e(895,1580),'#ffe6a3',fade(950,1080,1240,1590));
  const a=fade(610,900,F,F+196);
  glow(x,y,304,'#ffb540',.72*a);
  art(key+'_prop',x-133*f,y+41*f,146+519*f,a,.81*cos(f*PI*1.25));
  strike(1080,351,F,'#ff955b',1.3);spray(1080,365,F,'#ffe195',59);
  // The returning lights gather around the caster for cleanse and blessings.
  art('@hero',317,440+38*(1-lift),450,lift);
  for(let i=0;i<2;i++){
    const v=e(F+90+i*124,F+980);
    const X=1070-718*v,Y=394+(i?240:-207)*sin(PI*v);
    glow(X,Y,104,'#fff5af',sin(PI*v));
    s.layer(()=>art(key+'_prop',0,0,110),sin(PI*v),X,Y,0,-1,1);
  }
  glow(335,499,315,'#ffdc79',.61*lift);
}

function glasshouse(s){
  const {key,c,t,F,art,world,glow,u,e,fade,enemy,layer}=s;
  const lens=e(0,F), bloom=e(F-280,F+260);
  world(key,1510+425*lens,722-191*lens,405+44*lens,0,.32);
  s.veil('#032725',0,.58);

  art('@hero',420-216*lens,695-329*lens,1108-579*lens,1-e(660,1190));
  const a=fade(210,570,1140,1470),q=u(410,1180);
  // Five droplets split from one perfume bead, converging exactly on application.
  for(let i=0;i<5;i++){
    const f=u(712+i*65,F),angle=2*PI*i/5+f*2.8;
    const x=613+407*f+cos(angle)*237*sin(PI*f),y=318+94*f+sin(angle)*328*sin(PI*f);
    const r=27+30*sin(PI*f),alpha=fade(712+i*65,900+i*65,F,F+111);
    layer(()=>{
      glow(0,0,r*1.7,'#d5ffee',.62);
      ripple(c,0,0,r,r,'#cefdec',.87,2);
      glow(-r*.36,-r*.5,r*.27,'#ffffff',1,.57,-.4);
      art(key+'_prop',0,2,r*1.42,.94,angle);
    },alpha,x,y);
  }
  glow(612,316,167,'#ff668d',a*(1-q));
  art(key+'_prop',643,322,176*(1-q),a,q*.9);
  // A blossom opens behind the target. Real explosions are driven by plagueDetonate.
  for(let i=0;i<5;i++){
    let angle=i*2.399+t*.00043;
    glow(1012+cos(angle)*224*bloom,441+sin(angle)*177*bloom,220,'#db3070',.53*bloom);
  }
  layer(()=>art(key+'_mist_burst',0,0,385+535*bloom),bloom*.88,1020,423,-.65*bloom);
  layer(()=>{art(key+'_prop',0,0,737,.72)},bloom,1020,423,.34*(1-bloom));
  enemy(1020,413,466,F,'#50ffb8',e(490,1110),0);
  for(let i=0;i<13;i++){
    const f=u(F-12+i*37,F+940+i*16),angle=i*2.4;
    art(key+'_prop',1020+cos(angle)*490*f,431+sin(angle)*380*f+166*f*f,48+35*(i%3),sin(PI*f),angle+2*f);
  }
  for(let i=0;i<5;i++)glow(1020+cos(i*PI*.4+t*.002)*206,417+sin(i*PI*.4+t*.002)*98,44,'#9bfedc',bloom);
}

function appraisal(s){
  const {key,t,F,L,step,n,world,art,mask,fill,fade,e,u,enemy,strike,spray,glow}=s;
  const drop=e(0,F),open=e(0,680);
  world(key,1620-115*drop,708,409,0,.18);
  for(const side of [-1,1])s.layer(()=>{
    fill('#390d1b',1,0,0,735,810);
    for(let j=0;j<14;j++) glow(49*j,260,741,'#dc3449',.27,.027,1.508);
  },1,side<0?-733*open:1440+733*open,0,0,-side,1);
  art('@hero',349,591-181*drop,955-485*drop,.99);
  const hit=F+Math.min(n-1,Math.max(0,Math.floor((t-F)/step)))*step;
  enemy(1032,431,469,hit,'#8edfff',e(369,824));
  for(let i=0;i<n;i++){
    const at=F+step*i,v=u(at-310,at),p=e(at,at+244),a=fade(at-344,at-196,at+36,at+213);
    const x=1033+(i-1)*40, y=405+(i%2)*36;
    // The striking face, not the image centre, meets the plinth.
    const r=-.53+1.18*v*v-.37*p, w=429+i*38;
    const dx=w*.38,dy=-w*.095;
    art(key+'_prop',x-dx*cos(r)+dy*sin(r),y-239*(1-v*v)-p*142-dx*sin(r)-dy*cos(r),w,a,r);
    strike(x,y,at,i===2?'#ff5369':'#ccf4ff',.89+i*.14,.14*(i-1));spray(x,y,at,'#dffaff',22+i*9,.69);
    for(let j=0;j<8;j++){
      const f=u(at,at+600),angle=j*2.4+i;
      s.layer(()=>mask([[0,-30],[16,0],[0,25],[-11,0]],()=>{fill('#c4eeff',.71,-16,-30,32,55);fill('#ffffff',.76,0,-30,15,55)}),
       sin(PI*f),x+380*cos(angle)*f,y+315*sin(angle)*f+142*f*f,angle+3*f);
    }
  }
  const v=e(L+60,L+925);
  const x=1030-v*615,y=423-210*sin(v*PI);
  glow(x,y,130,'#b7f6ff',sin(v*PI));
  s.layer(()=>mask([[0,-55],[43,0],[0,52],[-40,0]],()=>{
    fill('#7ebffa',.89,-46,-60,95,120);fill('#ffffff',.9,0,-60,45,120);
  }),sin(v*PI),x,y,v*PI*2);
}

function breaker(s){
  const {key,t,F,art,world,u,e,fade,glow,line,spray,strike,enemy}=s;
  const rush=e(0,F),dive=u(552,F+346),punch=e(F,F+140);
  world(key,1960-320*rush,944-302*rush,385+42*rush+sin(t*.06)*16*(punch-e(F+140,F+400)),0,.21);
  enemy(1120,439,437,F,'#ff7140',e(568,995));
  art('@hero',281+279*rush,427-87*sin(PI*rush),702-321*rush,1-e(630,1080),-.12+.24*rush);
  const X=136+1191*dive,Y=862-643*sin(PI*dive);
  const turn=Math.atan2(-643*PI*cos(PI*dive),1191)+.68;
  // Molten wakes follow the same arc as the whale and cool as they trail away.
  const wake=fade(540,891,F,F+371);
  for(let i=0;i<(s.low?2:4);i++){
    let px=X,py=Y;
    for(let j=1;j<=32;j++){
      const k=j/32,v=dive-k*(.39+.03*i);
      if(v<0)break;
      const x=136+1191*v, y=862-643*sin(PI*v)+k*((i-1)*63+38*sin(7*k+i+t*.005));
      line(px,py,x,y,'#f3440c',29*(1-k)+2,.19*(1-k)*wake);
      line(px,py,x,y,i%2?'#ff8c23':'#ffda75',6*(1-k)+1,.92*(1-k)*wake);
      if(j%5===0)glow(x,y,40,'#ff5814',.44*(1-k)*wake);
      px=x;py=y;
    }
  }
  glow(X,Y,436,'#ff5a17',.72*sin(dive*PI));
  art(key+'_prop',X,Y,336+487*dive,fade(551,802,F+69,F+350),turn);
  strike(1081,506,F,'#ff8132',1.62,.38);spray(1109,525,F,'#ffcc43',84,1.47);
  for(let i=0;i<20;i++){
    const v=u(F-56+i*9,F+974),x=1110+sin(i*8)*602*v,y=611-(378+280*cos(i*5))*sin(v*PI);
    glow(x,y,74,'#ff5a0c',sin(v*PI));
    line(x,y,x+21,y+61*(1-v),'#ffda67',7*(1-v),sin(v*PI));
  }
  s.air('#ff7817',-1,102);
}

// 3-cut, 12-keyframe 2D ink-wash anime short film (3.85s):
// Cut 1 (f01-f04): Close-up lifting gaze in rain -> Cut 2 (f05-f08): Barefoot raindrop & ink wave ->
// Cut 3 (f09-f12): Ink storm engulfing live enemy (Hit 1 & Hit 2) then clearing into serene mist & drifting petals.
function inkRain(s){
  const {t,key,F,L,art,fill,glow,line,mask,u,e,fade,enemy,drift,low}=s;
  fill('#080b12');

  const drawCut=(base,start,end,alpha,cx,cy,cw)=>{
    if(alpha<=0.01)return;
    const prog=u(start,end)*3;
    const idx=Math.min(2,Math.floor(prog));
    const local=prog-idx;
    const sat=x=>Math.max(0,Math.min(1,x));
    const m=sat((local-.16)/.84), blend=m*m*(3-2*m);
    const id=n=>key+'_f'+String(base+n).padStart(2,'0');
    art(id(idx),cx,cy,cw,alpha);
    if(blend>0.01)art(id(idx+1),cx,cy,cw,alpha*blend);
  };

  // Cut 1 (0..1320ms): Close-up in the rain (f01 -> f04) with unhurried breathing push-in.
  const c1A=1-e(1160,1320);
  if(c1A>0.01){
    const q=e(0,1280);
    drawCut(1,35,1240,c1A,720+18*q,405-6*q,1456+78*q);
  }

  // Cut 2 (1160..2280ms): Barefoot water-level raindrop (1.50s) -> surging ink wave (f05 -> f08).
  const c2A=fade(1160,1280,2140,2280);
  if(c2A>0.01){
    const q=e(1160,2240);
    drawCut(5,1220,2200,c2A,734-28*q,405,1454+98*q);
  }

  // Cut 3 (2120..3850ms): Stormy ink lake arena (f09 -> f12) with live battle opponent centered in splash ring.
  const c3A=e(2120,2260);
  if(c3A>0.01){
    const q=e(2120,3820);
    const sh1=sin(t*.075)*4.2*(e(F,F+65)-e(F+65,F+210));
    const sh2=sin(t*.065)*5.8*(e(L,L+80)-e(L+80,L+260));
    const sh=sh1+sh2;
    // Pace Cut 3 frames directly to Hit 1 (F=2280), Hit 2 (L=2960), and serene mist clearing (f12):
    let prog;
    if(t<2720) prog=u(2140,2720);
    else if(t<3260) prog=1+u(2720,3260);
    else prog=2+u(3260,3720);
    const idx=Math.min(2,Math.floor(prog));
    const m=Math.max(0,Math.min(1,(prog-idx-.14)/.86)), blend=m*m*(3-2*m);
    const cx=720-20*q, cy=405+sh*.5, cw=1456+76*q;
    art(key+'_f'+String(9+idx).padStart(2,'0'),cx,cy,cw,c3A);
    if(blend>0.01)art(key+'_f'+String(10+idx).padStart(2,'0'),cx,cy,cw,c3A*blend);

    // Live battle enemy stands squarely inside the painted ground splash ring (x≈832, floor≈625).
    const ex=832, ey=422;
    const enemyA=fade(2160,2300,3280,3580);
    const blotA=fade(L-110,L+45,L+260,L+560)*c3A;
    if(blotA>0.01){
      const bu=e(L-110,L+320);
      art(key+'_blot',ex,ey+8,310+360*bu,blotA*.48,bu*.14);
    }
    enemy(ex,ey,415,t<L?F:L,t>=L?'#334155':'#cbd5e1',enemyA,.44);

    // Translucent foreground rain & rising ink veil sandwich the enemy inside the storm.
    const rainA=fade(F-110,F+25,F+340,F+580)*c3A;
    if(rainA>0.01){
      const ru=u(F-110,F+580);
      art(key+'_rain_curtain',ex+10+52*ru,320+92*ru,970,rainA*.48);
    }
    const veilA=fade(L-160,L+25,L+300,L+580)*c3A;
    if(veilA>0.01){
      const vu=e(L-160,L+320), vw=480+125*vu, vh=vw*1.258;
      const clipTop=652-680*vu;
      mask([[ex-380,clipTop],[ex+380,clipTop],[ex+380,740],[ex-380,740]],()=>{
        art(key+'_veil_rise',ex,644-vh*.44,vw,veilA*.72);
      });
    }
    drift(key+'_petal',low?4:7,ex,ey+10,480,L+90,44,85);
    // Gentle jade-silver healing breath as the storm clears into f12 mirror calm.
    const calmGlow=e(3300,3660)*c3A;
    if(calmGlow>0.01)glow(720,440,380,'#ccfbf1',calmGlow*.20,.65);
  }

  // Delicate 60fps ambient rain threads softening as the mist clears.
  const rainLife=1-e(3240,3640);
  if(rainLife>0.02){
    const rc=low?14:26;
    for(let i=0;i<rc;i++){
      const seed=i*97.3+13;
      const rx=((seed*41+t*.22)%1680)-120;
      const ry=((seed*29+t*.78)%920)-60;
      const len=22+(i%4)*8;
      line(rx,ry,rx+len*.26,ry+len,'#e2eef8',i%3?.9:1.25,(.09+(i%3)*.035)*rainLife);
    }
  }
}

// Underworld river-ferry 2D scene for Ban Zhao ("Ferrywoman of Primordial Souls"):
// Clean 3-beat staging aligned to fx_banzhao_ferry.wav (Hit 1 at 1300ms, Hit 2 at 1900ms, ms=3350ms).
function ferry(s){
  const {c,t,p,key,F,L,world,art,glow,air,u,e,fade,enemy,strike,spray}=s;
  const pan=e(120,F);
  world(key,1540+190*pan,720-95*pan,405,0,.20);
  air('#fde68a',-.45,36);

  // Ferrywoman drifts gently on the underworld current, easing out as her spirits launch.
  const heroA=1-e(780,1260);
  if(heroA>0.01){
    art('@hero',355-90*pan,488+14*sin(t*.0045)-18*pan,860-200*pan,heroA,-.03+.04*pan);
  }

  const ex=1045, ey=428;
  // Hit 2 aura: glowing cyan ammonite silence seal opens and rotates around the target.
  const seal=e(L-420,L+120), sealA=fade(L-420,L-150,L+820,L+1360);
  if(sealA>0.01){
    glow(ex,ey,440,'#38bdf8',sealA*.36);
    art(key+'_ammonite',ex,ey,320+380*seal,sealA*.92,-.45+1.15*seal+p*.4);
  }

  enemy(ex,ey,472,t<L?F:L,t<L?'#fbbf24':'#38bdf8',e(420,880),.85);

  // Hit 1 (1300ms): golden skeletal plesiosaur spirit arcs from the ferry across the target.
  const swim=u(480,F+260), swimA=fade(480,720,F+10,F+250);
  if(swimA>0.01){
    const px=420+760*swim, py=465-165*sin(PI*swim);
    glow(px,py,190,'#fbbf24',swimA*.46);
    art(key+'_prop',px,py,240+190*swim,swimA,-.28*cos(PI*swim));
  }
  ripple(c,ex,622,120+340*e(F,F+560),20+44*e(F,F+560),'#fde68a',fade(F-20,F+40,F+240,F+560)*.58,2.4);
  strike(ex,ey,F,'#fbbf24',1.15,-.18);
  spray(ex,ey+10,F,'#fde68a',40,.85);

  // Hit 2 (1900ms): primordial skeletal pterosaur dives diagonally across the sealed target.
  const dive=u(L-520,L+320), diveA=fade(L-520,L-260,L+60,L+320);
  if(diveA>0.01){
    const tx=160+1280*dive, ty=105+410*dive-70*sin(PI*dive);
    glow(tx,ty,260,'#67e8f9',diveA*.42);
    art(key+'_pterosaur',tx,ty,520+260*dive,diveA,.22);
  }
  ripple(c,ex,628,160+420*e(L,L+620),24+56*e(L,L+620),'#67e8f9',fade(L-20,L+40,L+280,L+640)*.68,3.0);
  glow(ex,ey-12,380,'#38bdf8',fade(L-40,L+30,L+180,L+520)*.46);
  strike(ex,ey-14,L,'#7dd3fc',1.42,.26);
  spray(ex,ey,L,'#bae6fd',56,1.02);
}



// Local coordinates always point towards the opponent.
export function galleryAttack(key, c, draw, t, impact, D, H, sub) {
  const clamp=x=>Math.min(1,Math.max(0,x));
  const q=clamp(t/impact),v=clamp((t-impact)/365),a=1-v;
  const x=116+(D-116)*q,y=q*H, prop=key+'_prop';
  const shade=['#ffb341','#ff5686','#a4eaff','#ff6614','#cbd5e1'][Object.keys(gallery).indexOf(key)];
  if(sub==='bloom'||sub==='mist'){
    const f=clamp(t/(impact+365));
    if(sub==='bloom')draw(key+'_mist_burst',D,H+12,148+248*f,-f,.62*sin(PI*f));
    else draw(key+'_mist_bank',D,H+112-86*f,307+147*f,0,.83*sin(PI*f));
    return;
  }
  if(key==='zhangsun_lantern'){
    const Y=y-108*sin(q*PI);
    for(let j=0;j<5;j++){
      const f=Math.max(0,q-j*.047);
      ripple(c,116+(D-116)*f,H*f-108*sin(f*PI),11+j,6,'#ffe599',a*(.87-.16*j));
    }
    draw(prop,x+62*v,Y,179,.5*(q-.5),a);
  }else if(key==='huatuo_perfume'){
    for(let j=-2;j<=2;j++){
      const Y=y+(45*j)*sin(q*PI);
      draw(prop,x+j*7,Y,44+13*cos(q*PI),j+t*.007,a);
      ripple(c,x+j*7,Y,33,33,'#85ffd9',a*.7,1.8);
    }
    draw(prop,D,H,255*v,.56*v,sin(v*PI));
  }else if(key==='dengsui_auction'){
    draw(prop,D-90,H-35-191*(1-q*q)-66*v,246,-.77+1.38*q-.46*v,a);
    for(let j=0;j<3;j++)ripple(c,D,H+55+j*12,215*v,36*v,shade,a,4);
  }else if(key==='weiqing_orca'){
    const Y=y+87*sin(PI*q);
    for(let j=0;j<5;j++)ripple(c,x-j*32,Y+31,49-j*6,14,shade,(1-.17*j)*a);
    draw(prop,x+60*v,Y,225,1.12-q*.94,a);
  }else if(key==='liqingzhao_ink'){
    const Y=y-58*sin(PI*q);
    // Quiet starting ink ripple at caster's feet.
    ripple(c,88,28,92*q,20*q,'#cbd5e1',(1-q)*.62,2);
    // Soft liquid ink wisps trailing just behind the gliding lotus.
    const tailQ=Math.max(0,q-.24), tailX=116+(D-116)*tailQ, tailY=H*tailQ-58*sin(PI*tailQ);
    if(q<.98 && a>0){
      for(let i=-1;i<=1;i++){
        c.save(); c.globalAlpha*=a*(1-v)*(i===0?.48:.30);
        c.strokeStyle=i===0?'#1e293b':(i<0?'#64748b':'#e2eef8');
        c.lineWidth=i===0?3.5:1.8; c.beginPath();
        c.moveTo(tailX,tailY+i*8); c.quadraticCurveTo((tailX+x)*.5,(tailY+Y)*.5-14+i*10,x-20,Y+i*3);
        c.stroke(); c.restore();
      }
    }
    for(let j=0;j<3;j++){
      const f=Math.max(0,q-j*.08);
      const tx=116+(D-116)*f, ty=H*f-58*sin(PI*f);
      draw('liqingzhao_ink_petal',tx-22*j,ty+14*sin(j*2+t*.01),32-j*4,j+t*.007,a*(1-v*.7)*.78);
    }
    draw(prop,x+24*v,Y,238,-.10+.22*q,a);
    // On impact: rice-paper ink bloom + ground water-crown splash ring + quiet raindrop & petals.
    if(v>0){
      draw('liqingzhao_ink_blot',D,H,215+265*v,v*.35,a*.90);
      draw('liqingzhao_ink_splash_ring',D,H+52,240+155*v,0,a*.88);
      draw('liqingzhao_ink_raindrop',D,H+22,135+65*v,0,a*.75*(1-v*.4));
      for(let j=0;j<6;j++){
        const ang=j*2.4+.3, dist=(62+110*v);
        draw('liqingzhao_ink_petal',D+cos(ang)*dist,H+sin(ang)*dist*.78+36*v*v,34,ang+v*3,a);
      }
      for(let i=0;i<10;i++){
        const r=2.4*i, d=(64+34*(i%3))*(1-a*a);
        c.beginPath();c.moveTo(D+d*.58*cos(r),H+d*.58*sin(r));
        c.lineTo(D+d*cos(r),H+d*sin(r));c.strokeStyle=i%2?'#334155':'#e2eef8';c.lineWidth=3.2*a;c.globalAlpha=a*.85;c.stroke();
      }
    }
    return;
  }else if(key==='banzhao_ferry'){
    const Y=y-44*sin(PI*q);
    // Subtle spectral underworld water wake beneath the gliding golden plesiosaur spirit.
    for(let j=0;j<4;j++){
      const f=Math.max(0,q-j*.07);
      ripple(c,116+(D-116)*f,H*f-44*sin(PI*f)+26,26-j*4,7,'#67e8f9',a*(.68-.14*j),1.8);
    }
    draw(prop,x+24*v,Y,248,-.06*cos(PI*q),a);
    // On impact: glowing cyan ammonite silence seal expands & locks cleanly around the target.
    if(v>0){
      draw('banzhao_ferry_ammonite',D,H,195+165*v,v*.52,a*.94);
      ripple(c,D,H+48,170*v,32*v,'#67e8f9',a*.76,2.4);
      for(let i=0;i<12;i++){
        const r=2.4*i, d=(68+34*(i%3))*(1-a*a);
        c.beginPath();c.moveTo(D+d*.58*cos(r),H+d*.58*sin(r));
        c.lineTo(D+d*cos(r),H+d*sin(r));c.strokeStyle=i%2?'#67e8f9':'#fde68a';c.lineWidth=3.4*a;c.globalAlpha=a*.9;c.stroke();
      }
    }
    return;
  }
  for(let i=0;i<14&&v>0;i++){
    const r=2.4*i,d=(80+39*(i%3))*(1-a*a);
    c.beginPath();c.moveTo(D+d*.59*cos(r),H+d*.59*sin(r));
    c.lineTo(D+d*cos(r),H+d*sin(r));c.strokeStyle=i%2?shade:'#ffe8c5';c.lineWidth=4*a;c.globalAlpha=a;c.stroke();
  }
}
