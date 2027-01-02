// Treat two Huatuo players independently. A normal player's mist and the
// perfumer's mist can coexist without either adopting the other's burst.
export function perfumeSides(state, skins) {
  return [1,2].filter(p=>state.hp[p]>0 && state.fieldHuatuo[p]>0
    && state.chars[p]?.id==='huatuo' && skins[p]==='perfume');
}

// 双方华佗可共享战场。雾带只覆盖下半场，按实际间距循环。
export function drawPerfumeField(c,t,a,bank) {
  c.save();
  const shade=c.createLinearGradient(0,445,0,810);
  shade.addColorStop(0,'#3d0e2b00');
  shade.addColorStop(1,'#340918ad');
  c.globalAlpha=a;
  c.fillStyle=shade;
  c.fillRect(0,445,1440,365);
  if(bank?.width){
    for(const near of [false,true]){
      const w=near?916:861,h=w*bank.height/bank.width,step=w*.77;
      const drift=(t*(near?42:26))%step;
      c.save();
      if(near){ c.translate(1440,0); c.scale(-1,1); }
      c.globalAlpha=a*(near?.72:.54);
      for(let x=drift-step;x<1440+w/2;x+=step){
        const y=(near?661:603)+10*Math.sin(t*1.24+x*.004);
        c.drawImage(bank,x-w/2,y-h/2,w,h);
      }
      c.restore();
    }
  }
  for(let i=0;i<16;i++){
    const p=(t*.23+i*.137)%1;
    c.globalAlpha=a*Math.sin(Math.PI*p)*.82;
    c.fillStyle=i%3?'#ff92a3':'#ffdeb1';
    c.beginPath();
    c.ellipse(40+i*263%1360+38*Math.sin(t+i),719-295*p,4.7,1.8,t*2+i,0,Math.PI*2);
    c.fill();
  }
  c.restore();
}
