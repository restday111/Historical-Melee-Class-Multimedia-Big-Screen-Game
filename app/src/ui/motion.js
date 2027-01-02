// Mouse motion in stage coordinates. Touch stays native, including OS momentum.
const controllers=new WeakMap();
export function glide(node,horizontal=false,step=null){
  if(controllers.has(node))return controllers.get(node);
  const at=horizontal?'scrollLeft':'scrollTop',size=horizontal?'clientWidth':'clientHeight';
  const end=()=>Math.max(0,(horizontal?node.scrollWidth:node.scrollHeight)-node[size]);
  const clip=x=>Math.max(0,Math.min(x,end()));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,target=0,pos=0,last=0,drag=null,block=false,decay=95;
  function stop(){
    cancelAnimationFrame(frame);frame=0;
    node.classList.remove('dragging');
  }
  function tick(now){
    if(!node[size])return stop();
    const dt=Math.max(1,now-last);last=now;
    pos+=(target-pos)*(1-Math.exp(-dt/decay));
    if(Math.abs(target-pos)<.6){node[at]=target;stop();return}
    node[at]=pos;frame=requestAnimationFrame(tick);
  }
  function to(value,ms=96){
    target=clip(value);decay=ms;
    if(reduce.matches||!node[size]){stop();node[at]=target;return}
    if(!frame){
      pos=node[at];last=performance.now();frame=requestAnimationFrame(tick);
    }
  }
  function by(delta){to((frame?target:node[at])+delta)}
  node.addEventListener('wheel',ev=>{
    if(ev.ctrlKey||!end()||drag)return;
    const d=horizontal&&Math.abs(ev.deltaX)>Math.abs(ev.deltaY)?ev.deltaX:ev.deltaY;
    if(!d)return;
    ev.preventDefault();
    const px=d*(ev.deltaMode===1?24:ev.deltaMode===2?node[size]:1);
    by(step&&Math.abs(px)>=60?Math.sign(px)*step()*2:px);
  },{passive:false});
  const coord=e=>horizontal?e.clientX:e.clientY;
  node.addEventListener('pointerdown',ev=>{
    stop();block=false;
    if(ev.button||ev.pointerType==='touch'||!end()||ev.target.closest('input,select,textarea'))return;
    const rect=node.getBoundingClientRect();
    const scale=node[size]/Math.max(1,horizontal?rect.width:rect.height);
    if(!horizontal && ev.clientX>rect.right-12)return;
    drag={id:ev.pointerId,start:coord(ev),base:node[at],t:ev.timeStamp,v:0,scale};
  });
  node.addEventListener('dragstart',e=>{if(drag)e.preventDefault()});
  node.addEventListener('pointermove',ev=>{
    if(!drag||ev.pointerId!==drag.id||!(ev.buttons&1))return;
    const d=drag.start-coord(ev);
    if(!drag.moved&&Math.abs(d)<5)return;
    if(!drag.moved){
      node.setPointerCapture(ev.pointerId);
      node.classList.add('dragging');drag.moved=true;
    }
    const next=clip(drag.base+d*drag.scale),dt=Math.max(5,ev.timeStamp-drag.t);
    drag.v=drag.v*.42+.58*(next-node[at])/dt;
    drag.t=ev.timeStamp;node[at]=next;
  });
  function release(ev){
    if(drag?.id!==ev.pointerId)return;
    const d=drag;drag=null;stop();
    if(!d.moved||ev.type!=='pointerup')return;
    block=true;
    const v=d.v*Math.exp(-Math.max(0,ev.timeStamp-d.t-22)/42);
    const x=node[at]+Math.max(-680,Math.min(680,v*175));
    to(step&&x<end()-step()/2?Math.round(x/step())*step():x,151);
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(name,release);
  node.addEventListener('click',ev=>{
    if(block&&ev.detail){ev.preventDefault();ev.stopImmediatePropagation();block=false}
  },true);
  node.addEventListener('keydown',stop);
  const api={stop,to,by};controllers.set(node,api);return api;
}

