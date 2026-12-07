import * as THREE from 'three';

// Live typography over the source-informed photographic print plates.
// Kept separate so the interior edition's painter remains unchanged.
export function paintCover(c:CanvasRenderingContext2D,back:boolean,assets:Record<string,HTMLImageElement>):THREE.DataTexture|undefined{
 const w=900,h=1240,ivory='#ecedd5',purple='#b5a0cc';
 const plate=assets[back?'cover-forest-back':'cover-forest-front'];
 const scale=Math.max(w/plate.width,h/plate.height);
 c.drawImage(plate,(w-plate.width*scale)/2,(h-plate.height*scale)/2,plate.width*scale,plate.height*scale);
 const inkPlate=document.createElement('canvas');inkPlate.width=w;inkPlate.height=h;
 const t=inkPlate.getContext('2d')!;
 const type=(s:string,y:number,size:number,color:string,width:number,target=t)=>{
  target.save();target.font=`${size}px Bodoni`;target.textBaseline='top';
  const measured=target.measureText(s).width;
  target.translate((w-width)/2,y);target.scale(width/measured,1);
  target.fillStyle=color;target.fillText(s,0,0);target.restore();
 };
 const rule=(y:number,width:number)=>{t.save();t.strokeStyle=ivory;t.globalAlpha=.65;t.lineWidth=1;t.beginPath();t.moveTo((w-width)/2,y);t.lineTo((w+width)/2,y);t.stroke();t.restore();};
 let embossMap:THREE.DataTexture|undefined;
 if(!back){
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;
  const m=mask.getContext('2d',{willReadFrequently:true})!;
  type('CARAPACE',79,132,'#fff',786,m);
  type('AN ATLAS OF INNER WORLDS',225,31,'#fff',748,m);
  type('An Interactive Art Book',1074,48,'#fff',650,m);
  type('VOL. 01 / OPEN TO FEEL',1145,27,'#fff',458,m);
  embossMap=embossCover(c,m,w,h);
  mask.width=0;mask.height=0;
  rule(1051,596);
  rule(1197,596);
 }else{
  rule(1010,594);
  type('THE NIGHT',1042,58,ivory,535);
  type('CONTINUES',1101,58,ivory,535);
  type('CARAPACE',1190,27,purple,226);
 }
 // A lightly broken, softened ink impression rather than crisp digital lettering.
 t.save();t.globalCompositeOperation='destination-out';t.fillStyle='rgba(0,0,0,.22)';
 let seed=417;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<2800;i++)t.fillRect(random()*w,random()*h,.7+random()*1.5,.5+random());
 t.restore();c.save();c.filter='blur(0.8px)';c.globalAlpha=.96;c.drawImage(inkPlate,0,0);c.restore();
 inkPlate.width=0;inkPlate.height=0;
 return embossMap;
}

// A single sheet of paper: deform the cover artwork over a sculpted glyph height
// field and export a true tangent-space normal + burnish mask texture so Three.js
// lights produce dynamic physical reflections and shading as the cover turns.
function embossCover(c:CanvasRenderingContext2D,mask:CanvasRenderingContext2D,w:number,h:number):THREE.DataTexture{
 const glyph=mask.getImageData(0,0,w,h).data;
 const paper=c.getImageData(0,0,w,h);
 const out=c.createImageData(w,h);out.data.set(paper.data);
 // Tangent-space normal map (RGB) + burnished relief mask (A).
 const normalData=new Uint8Array(w*h*4);
 for(let i=0;i<w*h;i++){
  const o=i*4;
  normalData[o]=128;normalData[o+1]=128;normalData[o+2]=255;normalData[o+3]=0;
 }
 const smooth=(a:number)=>{const t=Math.min(1,Math.max(0,a));return t*t*(3-2*t);};
 const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
 // Separate dies for each typographic scale so display stems get a wide,
 // rounded slope while smaller lines stay crisp without baked black shadows.
 const bands=[
  {top:56,bottom:221,depth:8.5,skirt:3.4,bevel:8.2,blur:2,slopeGain:.72,displace:1.15,faceLift:.03,darkLift:.10},
  {top:221,bottom:282,depth:4.6,skirt:1.8,bevel:3.4,blur:1,slopeGain:.82,displace:.80,faceLift:.04,darkLift:.14},
  {top:1056,bottom:1138,depth:5.8,skirt:2.2,bevel:4.4,blur:1,slopeGain:.85,displace:.90,faceLift:.05,darkLift:.18},
  {top:1138,bottom:1196,depth:4.2,skirt:1.6,bevel:3.0,blur:1,slopeGain:.88,displace:.72,faceLift:.05,darkLift:.20},
 ];
 const lightTint=[236,244,240];
 const source=paper.data;
 for(const band of bands){
  const {top,bottom,depth,skirt,bevel,blur,slopeGain,displace,faceLift,darkLift}=band;
  const rows=bottom-top,n=w*rows;
  const inside=new Float32Array(n),outside=new Float32Array(n);
  for(let i=0;i<n;i++){
   const a=glyph[(top*w+i)*4+3]/255;
   // Subpixel coverage anchors the distance at the edge of a hairline.
   inside[i]=a===1?1e4:Math.max(0,a-.5);
   outside[i]=a===0?1e4:Math.max(0,.5-a);
  }
  const diagonal=Math.SQRT2;
  const distances=(d:Float32Array)=>{
   for(let j=0;j<rows;j++)for(let i=0;i<w;i++){
    const p=j*w+i;
    if(i)d[p]=Math.min(d[p],d[p-1]+1);
    if(j){
     d[p]=Math.min(d[p],d[p-w]+1);
     if(i)d[p]=Math.min(d[p],d[p-w-1]+diagonal);
     if(i<w-1)d[p]=Math.min(d[p],d[p-w+1]+diagonal);
    }
   }
   for(let j=rows-1;j>=0;j--)for(let i=w-1;i>=0;i--){
    const p=j*w+i;
    if(i<w-1)d[p]=Math.min(d[p],d[p+1]+1);
    if(j<rows-1){
     d[p]=Math.min(d[p],d[p+w]+1);
     if(i)d[p]=Math.min(d[p],d[p+w-1]+diagonal);
     if(i<w-1)d[p]=Math.min(d[p],d[p+w+1]+diagonal);
    }
   }
  };
  distances(inside);distances(outside);
  const zRaw=new Float32Array(n);
  const span=skirt+bevel;
  for(let p=0;p<n;p++){
   const sdf=inside[p]-outside[p];
   const u=clamp((sdf+skirt)/span,0,1);
   // Combine smooth base transition with a pillowed convex dome so slopes wrap light.
   const s=smooth(u);
   const dome=Math.sqrt(Math.max(0,1-(1-s)*(1-s)));
   zRaw[p]=depth*(.42*s+.58*dome);
  }
  // Separable smoothing softens internal SDF ridges into organic pressed-paper slopes.
  let z=zRaw;
  if(blur>0){
   const tmp=new Float32Array(n);
   const outZ=new Float32Array(n);
   const r=blur,invW=1/(2*r+1);
   for(let y=0;y<rows;y++){
    const rowOff=y*w;
    for(let x=0;x<w;x++){
     let sum=0;
     for(let k=-r;k<=r;k++)sum+=zRaw[rowOff+clamp(x+k,0,w-1)];
     tmp[rowOff+x]=sum*invW;
    }
   }
   for(let y=0;y<rows;y++){
    for(let x=0;x<w;x++){
     let sum=0;
     for(let k=-r;k<=r;k++)sum+=tmp[clamp(y+k,0,rows-1)*w+x];
     outZ[y*w+x]=sum*invW;
    }
   }
   z=outZ;
  }
  for(let y=2;y<rows-2;y++)for(let x=2;x<w-2;x++){
   const p=y*w+x,offset=(top*w+p)*4;
   const relief=z[p];
   const dx=(z[p+1]-z[p-1])*.5,dy=(z[p+w]-z[p-w])*.5;
   const slopeMag=Math.hypot(dx,dy);
   if(relief<1e-3&&slopeMag<1e-3)continue;
   // Tangent-space normal (Three.js PlaneGeometry: +U right, +V up = -canvasY, +Z out).
   const nxRaw=-dx*slopeGain,nyRaw=dy*slopeGain,nzRaw=1;
   const inv=1/Math.hypot(nxRaw,nyRaw,nzRaw);
   const nx=nxRaw*inv,ny=nyRaw*inv,nz=nzRaw*inv;
   const heightNorm=clamp(relief/depth,0,1);
   // Burnish mask covers both the pressed letter face and its sculpted bevel shoulder.
   const burnish=clamp(Math.max(heightNorm*.85,smooth(slopeMag*.95)),0,1);
   normalData[offset]=Math.round((nx*.5+.5)*255);
   normalData[offset+1]=Math.round((ny*.5+.5)*255);
   normalData[offset+2]=Math.round((nz*.5+.5)*255);
   normalData[offset+3]=Math.round(burnish*255);
   // Physically displace the paper surface texture over the raised relief (no baked black shadows).
   const u=clamp(x-dx*displace,0,w-2),v=clamp(y-dy*displace,0,rows-2);
   const x0=Math.floor(u),y0=Math.floor(v),fx=u-x0,fy=v-y0;
   const i0=((top+y0)*w+x0)*4;
   const baseR=source[i0]*(1-fx)*(1-fy)+source[i0+4]*fx*(1-fy)+source[i0+w*4]*(1-fx)*fy+source[i0+w*4+4]*fx*fy;
   const baseG=source[i0+1]*(1-fx)*(1-fy)+source[i0+5]*fx*(1-fy)+source[i0+w*4+1]*(1-fx)*fy+source[i0+w*4+5]*fx*fy;
   const baseB=source[i0+2]*(1-fx)*(1-fy)+source[i0+6]*fx*(1-fy)+source[i0+w*4+2]*(1-fx)*fy+source[i0+w*4+6]*fx*fy;
   const luma=(.299*baseR+.587*baseG+.114*baseB)/255;
   const darkness=1-smooth((luma-.08)/.42);
   const lift=heightNorm*(faceLift+darkLift*darkness);
   const baseArr=[baseR,baseG,baseB];
   for(let ch=0;ch<3;ch++){
    out.data[offset+ch]=clamp(baseArr[ch]+(lightTint[ch]-baseArr[ch])*lift,0,255);
   }
  }
 }
 c.putImageData(out,0,0);
 const normalTex=new THREE.DataTexture(normalData,w,h,THREE.RGBAFormat);
 normalTex.colorSpace=THREE.NoColorSpace;
 normalTex.flipY=true;
 normalTex.generateMipmaps=true;
 normalTex.minFilter=THREE.LinearMipmapLinearFilter;
 normalTex.magFilter=THREE.LinearFilter;
 normalTex.anisotropy=8;
 normalTex.needsUpdate=true;
 return normalTex;
}
