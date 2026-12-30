// A single burst of code resolves into the character. Keep the original art
// visible if canvas is unavailable, the user prefers less motion or JS fails.
(() => {
 const seen=new Set();
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const glyphs=['0','1','<>','{','}','/','0','1','=>','[ ]','01','✦'];
 const w=768,h=512;
 class RaidGhost extends HTMLElement {
  connectedCallback(){
   const img=this.querySelector('img'),scene=this.getAttribute('scene');
   if(!img||reduce.matches||seen.has(scene))return;
   const enter=()=>{
    if(!this.isConnected||reduce.matches||seen.has(scene)||document.hidden||!this.offsetWidth)return;
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    // Sample the silhouette once, so the glyphs have actual destinations.
    ctx.drawImage(img,0,0,96,64);
    const pixels=ctx.getImageData(0,0,96,64).data;
    const sparks=[];
    for(let i=0;i<96*64;i++){
     if(pixels[i*4+3]<148||Math.random()>.13)continue;
     const x=i%96*8,y=Math.floor(i/96)*8;
     // Leave the expression clear as the code crosses the portrait.
     const faceX=scene==='dispatch'?316:scene==='rally'?415:390;
     if(((x-faceX)/142)**2+((y-195)/91)**2<1)continue;
     const depth=scene==='rally'?1-x/w:scene==='scribe'?x/w:y/h;
     sparks.push({x,y,delay:depth*.55+Math.random()*.14,drift:(Math.random()-.5)*95,
      mark:glyphs[i%glyphs.length],light:i%3===0});
    }
    ctx.clearRect(0,0,w,h);
    ctx.font='bold 15px monospace';
    const direction=scene==='rally'?'to left':scene==='scribe'?'to right':'to bottom';
    seen.add(scene);
    this.append(canvas);
    let frame,last=-Infinity;
    const start=performance.now();
    const finish=()=>{
     cancelAnimationFrame(frame);
     img.style.removeProperty('mask-image');
     canvas.remove();
     document.removeEventListener('visibilitychange',finish);
     reduce.removeEventListener('change',finish);
     this.finish=null;
    };
    const paint=now=>{
     const t=(now-start)/1900;
     if(t>=1||!this.isConnected){finish();return}
     frame=requestAnimationFrame(paint);
     if(now-last<40)return;
     last=now;
     const edge=(t-.12)*176;
     img.style.maskImage='linear-gradient('+direction+',black '+edge+'%,#0002 '+(edge+24)+'%)';
     ctx.clearRect(0,0,w,h);
     for(const a of sparks){
      const p=(t-a.delay)/.31;
      if(p<=0||p>=1)continue;
      const d=(1-p)**2;
      ctx.globalAlpha=Math.sin(p*Math.PI)*.94;
      ctx.fillStyle=a.light?'#fff5ff':'#fa2583';
      const x=a.x+d*(scene==='rally'?-120:scene==='scribe'?120:a.drift);
      const y=a.y+d*(scene==='dispatch'?115:a.drift);
      if(a.light)ctx.fillRect(x,y,5,5);
      else ctx.fillText(a.mark,x,y);
     }
    };
    this.finish=finish;
    reduce.addEventListener('change',finish);
    document.addEventListener('visibilitychange',finish);
    paint(start);
   };
   if(img.complete&&img.naturalWidth)enter();
   else img.addEventListener('load',enter,{once:true});
  }
  disconnectedCallback(){this.finish?.()}
 }
 customElements.define('axo-raid-ghost',RaidGhost);
})();
