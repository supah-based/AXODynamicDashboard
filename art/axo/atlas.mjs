// Build the runtime atlas and its first-frame portrait from the generated
// production sheets. No account or running game server required.
import {chromium} from 'playwright';
import path from 'node:path';
import {readFile,writeFile} from 'node:fs/promises';
const [source,...selected]=process.argv.slice(2);
if(!source)throw Error('Supply the folder containing the input PNG sheets and optional pet names.');
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
try{
 const page=await browser.newPage();
 if(!selected.length)for(const key of ['launch','tank']){
  const name='venue-'+key;
  const bytes=await readFile(path.join(source,name+'.png'));
  const src=await page.evaluate(async data=>{
   const img=new Image();img.src=data;await img.decode();
   const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
   c.getContext('2d').drawImage(img,0,0);
   return c.toDataURL('image/webp',.94);
  },'data:image/png;base64,'+bytes.toString('base64'));
  await writeFile('outputs/axo-pet/'+name+'.webp',Buffer.from(src.split(',')[1],'base64'));
 }
 for(const key of selected.length?selected:['axo','runner','cat','pup','frog'])for(const set of ['arena','motion','action']){
  const name=set+'-'+key;
  const bytes=await readFile(path.join(source,name+'.png'));
  const {atlas,portrait,limits}=await page.evaluate(async src=>{
   const img=new Image();img.src=src;await img.decode();
   if(img.width!==1536||img.height!==1024)throw Error('Expected 3 × 2 frames at 512 pixels.');
   const surface=document.createElement('canvas');
   surface.width=img.width;surface.height=img.height;
   const c=surface.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0);
   const atlas=surface.toDataURL('image/webp',.964),limits=[];
   for(let i=0;i<6;i++){
    const {data}=c.getImageData(i%3*512,i<3?0:512,512,512);
    let x0=512,y0=512,x1=0,y1=0,coverage=0;
    for(let n=0;n<512*512;n++)if(data[4*n+3]>125){
     const x=n%512,y=n>>9;
     x0=Math.min(x,x0);x1=Math.max(x,x1);
     y0=Math.min(y,y0);y1=Math.max(y,y1);coverage++;
    }
    if(coverage<32000||coverage>204800)throw Error('Invalid alpha channel for pose '+i);
    limits.push([x0,y0,x1,y1]);
   }
   surface.width=surface.height=384;
   c.imageSmoothingQuality='high';
   c.drawImage(img,0,0,512,508,0,0,384,381);
   return {atlas,portrait:surface.toDataURL('image/webp',.956),limits};
  },'data:image/png;base64,'+bytes.toString('base64'));
  for(const [suffix,src] of set!=='arena'?[['',atlas]]:[['',atlas],['-idle',portrait]]){
   if(!src.startsWith('data:image/webp;base64,'))throw Error('WebP required');
   await writeFile('outputs/axo-pet/'+name+suffix+'.webp',Buffer.from(src.split(',')[1],'base64'));
  }
  console.log(name,JSON.stringify(limits));
 }
}finally{await browser.close();}
