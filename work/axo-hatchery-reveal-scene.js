// Time-based paths keep the launch arc stable across different frame rates.
const clamp=n=>Math.min(1,Math.max(0,n));
const ease=n=>{const x=clamp(n);return x*x*(3-2*x);};
const tau=2*Math.PI;
function sky(canvas,beam){
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)return ()=>{};
 const samples=Array.from({length:156},(_,i)=>({
  x:(.31+i*.61803399)%1,y:(.13+i*.346264)%1,spread:(.7+i*.414214)%1,
  a:i*2.399963,drift:(i%7-3)*.07,depth:1+i%4*.5
 }));
 const colors=['#dffcff',beam,'#61ffe1','#ffc3c0','#f6f0ff'];
 return (x,y,size,t,u)=>{
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const ratio=Math.min(devicePixelRatio||1,1.6,Math.sqrt(2350000/(w*h||1)));
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
   canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const energy=1-ease((u+.1)*2.1);
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<samples.length;i++){
   const p=samples[i],s=p.depth*(i%9===1?1.6:.74);
   ctx.globalAlpha=.13+.63*(.5+.5*Math.sin(i+t*p.depth));
   ctx.fillStyle=colors[i%colors.length];
   const sx=p.x*w,sy=(p.y*h-t*6*p.depth+h)%h;
   ctx.fillRect(sx,sy,s,s);
   if(i%9===1){
    ctx.globalAlpha*=.6;
    ctx.fillRect(sx-1.6*s,sy+.3*s,4*s,.4*s);
    ctx.fillRect(sx+.3*s,sy-1.6*s,.4*s,4*s);
   }
   if(u<0&&i<70){
    const r=(.26+((p.spread+3-t*.56)%1)*1.12)*size;
    const a=p.a+t*1.6;
    ctx.globalAlpha=.66*(1-ease(r/size))+.14;
    ctx.beginPath();
    ctx.moveTo(x+r*Math.cos(a),y+r*Math.sin(a));
    ctx.lineTo(x+(r+s*6)*Math.cos(a-.05),y+(r+s*6)*Math.sin(a-.05));
    ctx.lineWidth=s*.75;ctx.strokeStyle=ctx.fillStyle;ctx.stroke();
   }
   if(u<=0||u>2.9)continue;
   const v=u*(.55+p.spread*.9),a=p.a+p.drift*v;
   const r=size*(.15+(1-Math.exp(-2*v))*(.48+p.depth*.27));
   const px=x+r*Math.cos(a),py=y+r*Math.sin(a)+size*(v*v*.16-v*.18);
   ctx.globalAlpha=clamp(1.3-v)*.87;
   if(i%3===0){
    ctx.save();ctx.translate(px,py);ctx.rotate(a+v*6);
    ctx.scale(s*2.6,s*(.55+Math.abs(Math.cos(i+v*7))));
    ctx.beginPath();ctx.moveTo(-2,0);ctx.lineTo(1,-2);ctx.lineTo(2,2);
    ctx.closePath();ctx.fill();ctx.restore();
   }else{
    ctx.lineWidth=s;ctx.strokeStyle=ctx.fillStyle;
    ctx.beginPath();ctx.moveTo(px,py);
    ctx.lineTo(px+Math.cos(a)*(energy*32+2),py+Math.sin(a)*(energy*32+2));ctx.stroke();
   }
  }
  if(u>0&&u<.9){
   for(const lag of [0,.14]){
    const f=clamp((u-lag)/.76);
    ctx.globalAlpha=Math.sin(f*Math.PI)*(1-f);
    ctx.strokeStyle=lag?'white':beam;ctx.lineWidth=1+9*(1-f);
    ctx.beginPath();ctx.arc(x,y,size*(.21+f*1.06),0,tau);ctx.stroke();
   }
  }
  ctx.globalAlpha=1;
 };
}
export function playScene(root,view,sound,still,complete){
 const get=name=>root.querySelector('.rv-'+name);
 const evolution=view.kind==='evolution',startAt=performance.now();
 const stage=get('stage'),before=get('before'),hero=get('hero'),flare=get('flare'),ring=get('ring');
 const top=get('shell-top'),base=get('shell-bottom'),seams=root.querySelectorAll('.rv-fissure');
 const traits=Array.from(root.querySelectorAll('[data-slot]'));
 const draw=sky(root.querySelector('canvas'),root.style.getPropertyValue('--beam'));
 const burst=evolution?1.82:2.05;
 const schedule=[
  [0,evolution?'evolve':'charge'],...(!evolution?[[1.03,'crack'],[1.69,'crack']]:[]),
  [burst,'burst'],[burst+.43,'pet',view.form],
  ...view.slots.map((slot,i)=>[burst+1.23+i*.51,'trait',i,slot.tier]),
  [burst+2.84,'finish']
 ];
 const end=burst+3.26;
 let current=0,id=0,stopped=false,finished=false;
 function stop(){stopped=true;cancelAnimationFrame(id);}
 function skip(){
  if(stopped)return;
  sound.stop();cancelAnimationFrame(id);
  if(!finished)render(end,true);
 }
 function tick(time){
  if(stopped)return;
  const t=Math.max(0,(time-startAt)/1000);
  while(current<schedule.length&&t>=schedule[current][0]){
   const [at,...args]=schedule[current++];
   if(t-at<.22)sound.cue(...args);
  }
  render(t,t>=end);
  if(!finished)id=requestAnimationFrame(tick);
 }
 function render(t,done){
  const u=t-burst,charge=ease(t/burst),travel=ease((u-.35)/.92);
  const x=stage.offsetLeft+stage.offsetWidth/2,y=stage.offsetTop+stage.offsetHeight/2;
  const size=stage.offsetHeight;
  const dy=(root.clientHeight*.46-y)*(1-travel);
  const impact=ease((u+.04)/.28);
  const reveal=ease((u+.02)/.36);
  const scale=1+(1-travel)*Math.min(.33,Math.max(0,root.clientWidth/size-1.11));
  const sway=charge*(1-impact);
  const split=clamp(u*1.95);
  const glint=1-ease((u+.03)/.58);
  const grow=ease((u+.24)/.28);
  const rollIn=clamp((u-.02)*2.1);
  const bounce=1-Math.pow(1-rollIn,2.4)*Math.cos(rollIn*4.48);
  stage.style.transform='translateY('+dy+'px) scale('+scale+')';
  ring.style.transform='rotate('+(18*t+charge*88+impact*58)+'deg) scale('+(.88+charge*.12+impact*(1-travel)*.14)+')';
  before.style.opacity=String(ease(t/.48)*(1-ease(u/.53)));
  before.style.transform='rotate('+(Math.sin(t*9)*3+Math.sin(39*t)*4*sway)+'deg) scale('+(.75+charge*.32-grow*.16)+')';
  before.style.filter='brightness('+(.97+sway*(evolution ? .42 : .07)+2*grow*glint)+')';
  if(!evolution){
   for(const seam of seams)seam.style.opacity=String(ease((t-1.03)/.23)*(.76+.24*Math.sin(t*16)));
   top.style.transform='translate('+(split*13)+'%,'+(-split*146)+'%) rotate('+(split*59)+'deg)';
   base.style.transform='translate('+(-split*18)+'%,'+(split*109)+'%) rotate('+(-split*31)+'deg)';
  }
  flare.style.opacity=String(grow*glint);
  flare.style.transform='scale('+(.37+impact*1.14)+')';
  hero.style.opacity=String(reveal);
  hero.style.filter='brightness('+(1+glint*3)+')';
  hero.style.transform='translateY('+((1-bounce)*30)+'%) scale('+(.36+.64*bounce)+') rotate('+((1-bounce)*-11)+'deg)';
  get('anticipate').style.opacity=String(ease(t/.45)*(1-ease((u+.32)/.31)));
  const title=ease((u-.66)/.48);
  get('stamp').style.opacity=String(title);
  get('stamp').style.transform='translateY('+((1-title)*22)+'px)';
  traits.forEach((card,i)=>{
   const f=ease((u-1.11-i*.51)/.38);
   card.style.opacity=String(f);
   card.style.transform='perspective(500px) rotateY('+((1-f)*75)+'deg) translateY('+((1-f)*32)+'px)';
  });
  get('actions').style.opacity=root.querySelector('#rv-info').style.opacity=String(ease((u-2.63)/.52));
  draw(x,y+dy,size*scale,t,u);
  if(done){
   finished=true;
   root.dataset.phase='summary';complete();
  }else root.dataset.phase=u<0?'charge':u<1.1?'emerge':'traits';
 }
 if(still)skip();else tick(startAt);
 return {skip,stop};
}
