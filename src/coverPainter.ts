// Live typography over the source-informed photographic print plates.
// Kept separate so the interior edition's painter remains unchanged.
export function paintCover(c:CanvasRenderingContext2D,back:boolean,assets:Record<string,HTMLImageElement>){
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
 if(!back){
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;
  const m=mask.getContext('2d')!;
  type('CARAPACE',79,132,'#fff',786,m);
  type('AN ATLAS OF INNER WORLDS',225,31,'#fff',748,m);
  type('An Interactive Art Book',1074,48,'#fff',650,m);
  type('VOL. 01 / OPEN TO FEEL',1145,27,'#fff',458,m);
  embossCover(c,m,w,h);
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
}

// A single sheet of paper: pull the cover pixels over a rounded glyph relief,
// then light the height field. The face keeps the image and grain underneath it.
function embossCover(c:CanvasRenderingContext2D,mask:CanvasRenderingContext2D,w:number,h:number){
 const glyph=mask.getImageData(0,0,w,h).data;
 const paper=c.getImageData(0,0,w,h);
 const out=c.createImageData(w,h);out.data.set(paper.data);
 const smooth=(a:number)=>{const t=Math.min(1,Math.max(0,a));return t*t*(3-2*t);};
 // Separate the title's heavier die from the lettering below. Work only on
 // the printed bands; the central artwork is never sampled or rewritten.
 const bands=[
  {top:65,bottom:218,depth:5.8,bevel:4.5,tint:.24,lavenderInk:true},
  {top:218,bottom:300,depth:2.6,bevel:2.5,tint:.12,lavenderInk:false},
  // The dark forest needs a little more face lift to retain the small copy.
  {top:1060,bottom:1190,depth:3.2,bevel:2.8,tint:.39,lavenderInk:false},
 ];
 const ink=[181,160,204];
 const flatSpecular=Math.pow(.872,12);
 for(const {top,bottom,depth,bevel,tint,lavenderInk} of bands){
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
  const z=new Float32Array(n);
  for(let p=0;p<n;p++)z[p]=depth*smooth((inside[p]-outside[p]+1.65)/bevel);
  const source=paper.data;
  for(let y=8;y<rows-8;y++)for(let x=8;x<w-8;x++){
   const p=y*w+x,offset=(top*w+p)*4;
   const relief=z[p];
   // Trace against the same upper-left light for the short contact shadow.
   let occluded=0;
   for(let k=1;k<=6;k++){
    const upstream=z[p-k*(w+1)]-relief;
    occluded=Math.max(occluded,smooth((upstream-k*.65)/depth)* (1-k/7));
   }
   if(!relief&&!occluded)continue;
   const dx=(z[p+1]-z[p-1])*.5,dy=(z[p+w]-z[p-w])*.5;
   const inv=1/Math.hypot(dx,dy,1);
   const light=(.58*dx+.52*dy+.627*1)*inv;
   const diffuse=.46+.86*Math.max(0,light);
   const halfLight=Math.max(0,(.37*dx+.32*dy+.872)*inv);
   const spec=.34*Math.max(0,Math.pow(halfLight,12)-flatSpecular);
   const u=x-dx*.62,v=y-dy*.62;
   const x0=Math.floor(u),y0=Math.floor(v),fx=u-x0,fy=v-y0;
   const i0=((top+y0)*w+x0)*4;
   const face=tint*smooth((inside[p]-outside[p]+.35)/1.65);
   for(let channel=0;channel<3;channel++){
    const i=i0+channel;
    const a=source[i]*(1-fx)+source[i+4]*fx;
    const b=source[i+w*4]*(1-fx)+source[i+w*4+4]*fx;
    const base=a*(1-fy)+b*fy;
    const tone=lavenderInk?base*.75+ink[channel]*.14:225-109*smooth((base-95)/110);
    const lit=(base+(tone-base)*face)*diffuse*(1-.53*occluded);
    // Screen the highlight into the paper color, rather than drawing a white rim.
    out.data[offset+channel]=lit+(255-lit)*spec;
   }
  }
 }
 c.putImageData(out,0,0);
}
