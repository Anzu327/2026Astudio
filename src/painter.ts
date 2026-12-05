import * as THREE from 'three';
import {themedOriginalPages as originalPages,allPages,chapters,closingSongTitles,type Page} from './content';
import {chapterVisuals} from './chapterVisuals';
import {paintEditorial,type EditorialPage} from './editorialPainter';
import {reservePaper,type InkSpace} from './printSpace';
import {paintCover} from './coverPainter';
import {thunderExposure} from './thunderExposure';
import {paintPrologueIntroduction} from './nameMorph';
import {assetUrl} from './assetUrl';
export const W=900,H=1240;
export type PaintState={time:number; approach:number; reduced:boolean; nameMorph?:number};
type Assets=Record<string,HTMLImageElement>;
export async function loadAssets(){
 const assets:Assets={};
 const [motion,shelter,roots,thunder,companions]=chapterVisuals;
 const images=new Set([
  'cover-forest-front','cover-forest-back','shell','companion-halftone','gusare-jacket',
  'shell-orbit','shell-current','shell-contact','fossil-response',
  motion.separatorAsset,motion.backgroundAsset!,shelter.openingAsset!,roots.openingAsset!,
  thunder.openingAsset!,thunder.asset,companions.separatorAsset,
 ]);
 for(const page of allPages){
  if(page.layout==='chapter'&&page.chapterNumber)images.add(chapterVisuals[page.chapterNumber-1].separatorAsset);
 }
 const definitions=[['Bodoni','bodoni.ttf'],['Cormorant','cormorant.ttf'],['Paper','paper.woff2'],['Noto Serif JP','noto-jp.ttf'],['Kaisei','kaisei.ttf'],['Shippori','shippori.ttf'],['Zen Old','zen-old.ttf'],['Noto Sans JP','noto-sans-jp.ttf']];
 await Promise.all([
  ...definitions.map(async ([name,file])=>{const f=new FontFace(name,`url('${assetUrl(file)}')`);await f.load();document.fonts.add(f);}),
  ...[...images].map(async name=>{const img=new Image();img.src=assetUrl(`${name}.${name==='gusare-jacket'?'jpg':'png'}`);await img.decode();assets[name]=img;}),
 ]);
 await document.fonts.ready;return assets;
}
let outline='#183b35';
const JP='"Noto Serif JP", serif',KAI='Kaisei, serif',SHIP='Shippori, serif',ZEN='"Zen Old", serif',EN='Bodoni, serif',BODY='Cormorant, serif',MONO='Paper, monospace';
function text(c:CanvasRenderingContext2D,t:string,x:number,y:number,size:number,font=EN,color?:string,angle=0){c.save();if(color)c.fillStyle=color;c.translate(x,y);c.rotate(angle);c.font=`${size}px ${font}`;if(size>=65){c.strokeStyle=outline;c.lineWidth=Math.max(1.5,size*.022);c.lineJoin='round';c.strokeText(t,0,0);}c.fillText(t,0,0);c.restore();}
// Rasterize the actual display face into coarse print cells. The crisp original
// letter remains in front; only its offset pixel rim changes the type treatment.
const pixelRims=new Map<string,HTMLCanvasElement>();
function pixelRim(c:CanvasRenderingContext2D,t:string,x:number,y:number,size:number,font:string,color:string){
 const cell=14,key=[t,x,y,size,font,color].join('|');let plate=pixelRims.get(key);
 if(!plate){plate=document.createElement('canvas');plate.width=Math.ceil(W*2/cell);plate.height=Math.ceil(H/cell);const p=plate.getContext('2d')!;p.scale(1/cell,1/cell);p.textBaseline='top';p.font=`${size}px ${font}`;p.fillStyle=color;p.fillText(t,x,y);pixelRims.set(key,plate);}
 c.save();c.imageSmoothingEnabled=false;c.globalAlpha=.82;c.drawImage(plate,-16,18,W*2,H);c.restore();
}
function paragraph(c:CanvasRenderingContext2D,t:string,x:number,y:number,width:number,size:number,font=BODY,leading=1.35){
 c.save();c.font=`${size}px ${font}`;let yy=y;
 for(const p of t.split('\n')){const tokens=/[\u3040-\u30ff]/.test(p)?[...p]:p.match(/\S+\s*|\s+/g)??[''];let line='';
  for(const token of tokens){if(c.measureText(line+token).width>width&&line&&!/[、。！？）」』]/.test(token)){c.fillText(line.trimEnd(),x,yy);yy+=size*leading;line=token.trimStart();}else line+=token;}
  c.fillText(line.trimEnd(),x,yy);yy+=size*leading;
 }c.restore();return yy;
}
/** Upright Japanese glyphs; long sound marks and brackets rotate as in tategaki. */
function vertical(c:CanvasRenderingContext2D,t:string,x:number,y:number,size:number,font=JP,color?:string){c.save();if(color)c.fillStyle=color;c.font=`${size}px ${font}`;for(const ch of t){if('ー―（）「」『』'.includes(ch)){c.save();c.translate(x+size*.5,y+size*.5);c.rotate(Math.PI/2);c.fillText(ch,-size*.5,-size*.5);c.restore();}else if('、。'.includes(ch)){c.fillText(ch,x+size*.5,y-size*.25);}else c.fillText(ch,x,y);y+=size*1.06;}c.restore();}
let readingSpace:InkSpace[]=[];
const rasterPrints=new Map<string,HTMLCanvasElement>();
function raster(c:CanvasRenderingContext2D,key:string,draw:(t:CanvasRenderingContext2D)=>void,withdraw=true){
 if(!readingSpace.length){draw(c);return;}
 key+=JSON.stringify(readingSpace)+withdraw;let plate=rasterPrints.get(key);
 if(!plate){plate=document.createElement('canvas');plate.width=W*2;plate.height=H;
  const t=plate.getContext('2d')!;draw(t);if(withdraw)reservePaper(t,readingSpace);rasterPrints.set(key,plate);
 }
 c.drawImage(plate,0,0);
}
function image(c:CanvasRenderingContext2D,assets:Assets,name:string,x:number,y:number,w:number,h:number,alpha=1,angle=0){const img=assets[name];if(!img)return;
 raster(c,[name,x,y,w,h,alpha,angle].join('|'),t=>{t.save();t.globalAlpha=alpha;t.translate(x+w/2,y+h/2);t.rotate(angle);const r=Math.min(w/img.width,h/img.height);t.drawImage(img,-img.width*r/2,-img.height*r/2,img.width*r,img.height*r);t.restore();});
}
// Cached spot-ink separation preserves the source's linework and halftone detail.
const separations=new Map<string,HTMLCanvasElement>();
function inkImage(c:CanvasRenderingContext2D,assets:Assets,name:string,x:number,y:number,w:number,h:number,color:string,alpha=1){
 const key=name+color;let plate=separations.get(key);const source=assets[name];if(!source)return;
 if(!plate){plate=document.createElement('canvas');plate.width=source.width;plate.height=source.height;const pc=plate.getContext('2d')!;pc.drawImage(source,0,0);const pixels=pc.getImageData(0,0,plate.width,plate.height),rgb=color.slice(1).match(/../g)!.map(v=>parseInt(v,16));
 for(let i=0;i<pixels.data.length;i+=4){const light=(pixels.data[i]*.299+pixels.data[i+1]*.587+pixels.data[i+2]*.114)/255;pixels.data[i+3]*=Math.pow(1-light,1.2);pixels.data[i]=rgb[0];pixels.data[i+1]=rgb[1];pixels.data[i+2]=rgb[2];}pc.putImageData(pixels,0,0);separations.set(key,plate);}
 raster(c,[key,x,y,w,h,alpha].join('|'),t=>{t.save();t.globalAlpha=alpha;t.drawImage(plate!,x,y,w,h);t.restore();});
}
// Separate generated raster fragments into sharp spot ink. Low-alpha atmospheric
// pixels are not print ink; this keeps the book's hand-pulled material, not a glow.
const fragmentPlates=new Map<string,HTMLCanvasElement>();
function fragment(c:CanvasRenderingContext2D,assets:Assets,name:string,x:number,y:number,w:number,h:number,color:string,alpha=1){
 const key=name+color;let plate=fragmentPlates.get(key);const source=assets[name];if(!source)return;
 if(!plate){
  plate=document.createElement('canvas');plate.width=source.width;plate.height=source.height;
  const pc=plate.getContext('2d')!;pc.drawImage(source,0,0);
  const pixels=pc.getImageData(0,0,plate.width,plate.height),rgb=color.slice(1).match(/../g)!.map(v=>parseInt(v,16));
  for(let i=0;i<pixels.data.length;i+=4){
   const a=pixels.data[i+3]/255;
   pixels.data[i+3]=255*Math.min(1,Math.max(0,(a-.68)/.20));
   pixels.data[i]=rgb[0];pixels.data[i+1]=rgb[1];pixels.data[i+2]=rgb[2];
  }
  pc.putImageData(pixels,0,0);fragmentPlates.set(key,plate);
 }
 c.save();c.globalAlpha*=alpha;
 raster(c,['fragment',key,x,y,w,h].join('|'),t=>t.drawImage(plate!,x,y,w,h));
 c.restore();
}
type Passage={text:string;x:number;y:number;width:number;size:number;font:string;ink:string;leading:number;height:number};
// Opening-only plates retain their spot colors. Reject atmospheric alpha as in
// the existing shell fragments, then reserve native paper for complete copy.
function openingPrint(c:CanvasRenderingContext2D,assets:Assets,name:string,x:number,y:number,w:number,h:number,withdraw=true){
 const key='opening:'+name;let plate=fragmentPlates.get(key);const source=assets[name];if(!source)return;
 if(!plate){
  plate=document.createElement('canvas');plate.width=source.width;plate.height=source.height;
  const pc=plate.getContext('2d')!;pc.drawImage(source,0,0);const pixels=pc.getImageData(0,0,plate.width,plate.height);
  for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=255*Math.min(1,Math.max(0,(pixels.data[i]/255-.68)/.20));
  pc.putImageData(pixels,0,0);fragmentPlates.set(key,plate);
 }
 raster(c,[key,x,y,w,h,withdraw].join('|'),t=>{
  t.drawImage(plate!,x,y,w,h);
  if(!withdraw)return;
  // Extend the existing broad screened withdrawal to an ink-free core without
  // a rectangular cut edge. Complete text is painted afterwards on native paper.
  const mask=document.createElement('canvas');mask.width=W*2;mask.height=H;
  const m=mask.getContext('2d')!;m.fillRect(0,0,mask.width,mask.height);
  m.save();m.globalCompositeOperation='destination-out';m.filter='blur(36px)';
  for(const s of readingSpace){m.beginPath();m.roundRect(s.x-48,s.y-40,s.width+96,s.height+80,50);m.fill();}m.restore();
  const pixels=m.getImageData(0,0,mask.width,mask.height);
  for(let i=3;i<pixels.data.length;i+=4){
   const a=Math.max(0,(pixels.data[i]/255-.3)/.7);
   pixels.data[i]=255*a*a*(3-2*a);
  }
  m.putImageData(pixels,0,0);t.save();t.globalCompositeOperation='destination-in';t.drawImage(mask,0,0);t.restore();
 },false);
}
// Resolve the text before composing any artwork. Keep the requested type size:
// a long passage moves upward into its own paper space instead of shrinking.
function passages(c:CanvasRenderingContext2D,spread:number,left:Page,right:Page,page:Page):Passage[]{
 const result:Passage[]=[];
 const add=(p:Page,x:number,y:number,width:number,size:number,font:string,leading=1.45,t=p.text)=>{
  c.save();c.globalAlpha=0;const height=paragraph(c,t,0,0,width,size,font,leading);c.restore();
  y=Math.min(y,H-85-height);
  if(y<40)throw new Error(`Passage needs reflow on page ${p.id}`);
  result.push({text:t,x,y,width,size,font,ink:p.ink,leading,height});
 };
 switch(spread){
 case 1:add(left,68,200,690,38,JP);add(right,1000,1070,700,38,BODY);break;
 case 2:add(left,65,780,760,36,JP);add(right,1000,745,720,38,BODY);break;
 case 3:add(left,70,1080,720,38,JP);add(right,1000,1080,695,38,BODY);break;
 case 4:add(left,70,980,735,40,SHIP);add(right,990,940,730,38,BODY);break;
 case 5:add(left,65,1050,745,38,JP);add(right,1020,990,690,38,BODY);break;
 case 6:add(left,65,995,740,31,JP);add(right,1020,190,620,44,BODY,1.55);break;
 case 7:add(left,65,885,750,38,JP);add(right,975,1100,720,38,BODY);break;
 case 8:add(left,65,955,750,36,JP);add(right,990,1030,690,38,BODY);break;
 case 9:add(left,85,735,340,38,BODY,1.45,right.text);break;
 case 10:add(left,65,1095,740,35,ZEN);add(right,1010,1035,650,43,BODY);break;
 case 11:for(const b of page.blocks??[])add(page,110,540,650,40,BODY,1.45,b.text);break;
 }
 return result;
}
function printPassages(c:CanvasRenderingContext2D,items:Passage[]){
 for(const p of items){c.save();c.fillStyle=p.ink;paragraph(c,p.text,p.x,p.y,p.width,p.size,p.font,p.leading);c.restore();}
}
// Dense repetitions are laid out as complete lines. Only these two busy art
// spreads use retreating ink; nothing is erased or blurred beneath the body.
function dense(c:CanvasRenderingContext2D,t:string,x:number,y:number,width:number,height:number,color:string,font=JP,retreat=false){
 c.save();c.fillStyle=color;const cols=4,gap=20,col=(width-gap*(cols-1))/cols,size=19,step=29;
 c.font=`${size}px ${font}`;
 const lines:string[]=[];
 for(const p of t.split('\n')){let line='';const tokens=/[\u3040-\u30ff]/.test(p)?[...p]:p.match(/\S+\s*|\s+/g)??[''];for(const token of tokens){if(c.measureText(line+token).width>col&&line){lines.push(line.trimEnd());line=token.trimStart();}else line+=token;}lines.push(line.trimEnd());}
 const alpha=c.globalAlpha;
 for(let k=0;k<cols;k++){let yy=y;let i=k*2;while(yy+size<=y+height){c.globalAlpha=alpha*(retreat?Math.min(1,Math.max(0,(y+height-yy-size)/145)):1);const line=lines[i%lines.length],xx=x+k*(col+gap),lineWidth=c.measureText(line).width;
   const crossesReading=readingSpace.some(s=>xx<s.x+s.width+25&&xx+lineWidth>s.x-25&&yy+size>s.y-25&&yy<s.y+s.height+25);
   if(!crossesReading)c.fillText(line,xx,yy);yy+=step;i++;}}
 c.restore();
}
function arc(c:CanvasRenderingContext2D,t:string,cx:number,cy:number,rx:number,ry:number,size:number,color:string){c.save();c.fillStyle=color;c.font=`${size}px ${ZEN}`;const chars=[...t];chars.forEach((ch,i)=>{const a=-Math.PI*.85+i/(chars.length-1)*Math.PI*1.6;c.save();c.translate(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry);c.rotate(a+Math.PI/2);c.fillText(ch,0,0);c.restore();});c.restore();}
// A separate print plate keeps experimental overprinting out of complete passages.
const companionPlates=new Map<string,HTMLCanvasElement>();
function companionType(c:CanvasRenderingContext2D,p:Page,left:Page,right:Page){
 const key=[p.accent,left.text,right.text].join('|'),cached=companionPlates.get(key);
 if(cached){c.drawImage(cached,0,0);return;}
 const plate=document.createElement('canvas');plate.width=W*2;plate.height=H;
 const t=plate.getContext('2d')!;t.textBaseline='top';t.fillStyle=p.accent!;
 const word=(s:string,x:number,y:number,size:number,font:string)=>{t.font=`800 ${size}px ${font}`;t.fillText(s,x,y);};
 word('味方',70,110,250,SHIP);
 word('味方',70,470,245,SHIP);word('味方',240,695,200,SHIP);
 word('on your',990,110,145,MONO);
 word('side.',990,435,230,MONO);word('on your',990,635,140,MONO);word('side.',1095,720,190,MONO);
 // Knockouts and fine screened ink are clipped to the large letters only.
 t.globalCompositeOperation='source-atop';t.fillStyle='#e9dfb4';
 for(let y=10;y<940;y+=5)for(let x=2;x<W*2;x+=5){t.fillRect(x+(Math.floor(y/5)%2)*2,y,1,1);}
 t.font=`22px ${MONO}`;t.fillStyle='#eee5bd';
 const english=right.text.replace(/\n/g,' '),japanese=left.text.replace(/\n/g,' ');
 for(const y of [280,325,570,615,740,785,850]){
  t.fillText(japanese+'　'+japanese,65,y);
  t.fillText(english,975,y);t.fillText(english,975,y+27);
 }
 companionPlates.set(key,plate);c.drawImage(plate,0,0);
}
function pageNumber(c:CanvasRenderingContext2D,p:Page){text(c,String(p.id).padStart(2,'0'),p.id%2?42:W-70,H-47,18,MONO,p.ink);}
function gallery(c:CanvasRenderingContext2D){
 const colors=['#292b29','#363630','#45443e'],fonts=[KAI,SHIP,ZEN,JP];
 // Each page is a tightly fitted type forme. Alternate the vertical lockup's
 // side, width and rhythm so the two sheets do not read as a repeated grid.
 const bands=[
  [{h:270,v:170,right:true,rows:[0,4,9],cols:[7,6]},
   {h:310,v:190,right:false,rows:[1,8,10],cols:[3,14]},
   {h:270,v:190,right:true,rows:[2,11,12],cols:[5,13]},
   {h:300,v:150,right:false,rows:[15,16,17,18],cols:[23,28]}],
  [{h:275,v:170,right:false,rows:[19,20,21],cols:[25,27]},
   {h:310,v:180,right:true,rows:[22,24,26],cols:[29,30]},
   {h:275,v:155,right:true,rows:[31,35,37],cols:[32,33]},
   {h:290,v:180,right:false,rows:[38,39,40,41],cols:[34,36]}]
 ];
 function horizontal(title:string,x:number,y:number,w:number,h:number,font:string,color:string){
  c.save();c.fillStyle=color;c.font=`100px ${font}`;
  const m=c.measureText(title),height=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
  c.translate(x,y);c.scale(w/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight),h/height);
  c.fillText(title,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);c.restore();
 }
 function upright(title:string,x:number,y:number,w:number,h:number,font:string,color:string){
  const chars=[...title],step=h/chars.length;
  chars.forEach((ch,i)=>horizontal(ch,x,y+i*step,w,step-5,font,color));
 }
 bands.forEach((pageBands,side)=>{
  const x=side*W+18,w=W-36;let y=18;
  const heightScale=(H-36)/1150;
  pageBands.forEach((band,b)=>{
   const gap=12,h=band.h*heightScale-12,vx=band.right?x+w-band.v:x;
   const hx=band.right?x:x+band.v+gap,hw=w-band.v-gap;
   const rowH=h/band.rows.length,colW=band.v/band.cols.length;
   band.rows.forEach((t,i)=>horizontal(closingSongTitles[t],hx,y+i*rowH,hw,rowH-gap,fonts[(b+i+side)%4],colors[(b+i+side)%3]));
   band.cols.forEach((t,i)=>upright(closingSongTitles[t],vx+i*colW,y,colW-gap,h,fonts[(b+i+2)%4],colors[(b+i+side+1)%3]));
   y+=band.h*heightScale;
  });
 });
}
export function paint(page:Page,canvas:HTMLCanvasElement,assets:Assets,state:PaintState){
 if(page.layout)return paintEditorial(page as EditorialPage,canvas,assets,state);
 readingSpace=[];
 const c=canvas.getContext('2d')!;c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.clearRect(0,0,W,H);c.textBaseline='top';c.fillStyle=page.bg;c.fillRect(0,0,W,H);c.fillStyle=page.ink;
 const accent=page.accent??page.ink;outline=page.bg;
 if(page.kind==='cover'||page.kind==='back'){paintCover(c,page.kind==='back',assets);return;}
 const spread=Math.floor(((page.originalId??page.id)-1)/2),left=originalPages[spread*2],right=originalPages[spread*2+1];
 const offset=page.id%2?0:W;
 c.save();c.translate(-offset,0);c.fillStyle=page.ink;
 const body=passages(c,spread,left,right,page);
 const extraRegions:ReturnType<typeof paintEditorial>=[];
 const artBottom=(side:number)=>Math.min(1120,...body.filter(p=>Math.floor(p.x/W)===side&&p.y>300).map(p=>p.y-64));
 // Preserve the v2.1 spread scale; retire only nearby decorative raster ink.
 readingSpace=[1,3,5,7,10].includes(spread)?body.map(p=>({x:p.x,y:p.y,width:p.width,height:p.height})):[];
 if(page.chapterOpening&&![3,5,7,9].includes(spread))readingSpace.push({x:55,y:30,width:775,height:175});
 switch(spread){
 case 0:
  inkImage(c,assets,'shell',70,730,620,620*2/3,page.ink);
  vertical(c,'硬い殻で',635,85,130,SHIP);
  vertical(c,'守ってても',470,145,70,KAI);
  paragraph(c,'中身は 柔く\n震えている',70,455,370,60,ZEN,1.45);
  text(c,'CARAPACE',990,85,100,EN);
  text(c,'A boundary. A beginning.',1030,250,40,BODY);
  {
   let y=320;
   for(const b of right.blocks??[]){
    const start=y;y=paintPrologueIntroduction(c,b.text,state.nameMorph??0,y,970,780);
    if(offset===W)extraRegions.push({page:page.id,role:b.role,size:40,x:70,y:start,width:780,bottom:y});
    y+=25;
   }
  }
  text(c,'01 / INNER WORLDS',990,1140,18,MONO);break;
 case 1:
  image(c,assets,chapterVisuals[0].separatorAsset,0,0,1800,1240,.78);
  fragment(c,assets,'shell-orbit',-120,260,1740,900,accent,.42);
  dense(c,'23:59:57\n23:59:58\n23:59:59',20,310,1760,850,accent,MONO);
  text(c,'秒',-50,310,330,SHIP);text(c,'針',360,440,430,SHIP);
  text(c,'を噛む',65,935,172,KAI);
  text(c,'WILL',940,160,240,EN);text(c,'NOT',1080,450,280,EN);text(c,'STOP.',900,765,262,EN);break;

 case 2:{
  image(c,assets,chapterVisuals[0].backgroundAsset!,-90,-30,2000,1380,.06);
  const density=state.reduced?.6:Math.max(.12,1-state.time/14);
  c.save();c.globalAlpha=density*.65;dense(c,left.text,20,25,840,artBottom(0)-25,left.accent!,JP,true);dense(c,right.text,925,25,850,artBottom(1)-25,left.accent!,BODY,true);c.restore();
  text(c,'吐いて',-55,235,260,SHIP);text(c,'黙って',120,artBottom(0)-250,220,KAI);
  text(c,'HIDE',980,30,242,EN);text(c,'FORGET',780,240,245,EN);
  break;}
 case 3:
  openingPrint(c,assets,chapterVisuals[1].openingAsset!,-80,-20,1960,1300);
  text(c,'上辺の',-30,205,220,KAI,accent);text(c,'私自身',35,450,235,SHIP,accent);
  text(c,'なんだよ',-10,810,185,ZEN,accent);
  text(c,'A HARD',965,100,190,EN,accent);text(c,'SHELL',905,380,290,EN,accent);
  text(c,'SOFT',1040,720,238,EN,accent);break;

 case 4:
  image(c,assets,'companion-halftone',0,0,W*2,H,.7);
  companionType(c,page,left,right);break;

 case 5:
  openingPrint(c,assets,chapterVisuals[2].openingAsset!,-80,-95,1950,1300,false);
  text(c,'奥底',-35,205,280,SHIP);text(c,'に眠る',110,510,190,ZEN,accent);
  text(c,'ルーツ',-35,800,210,KAI);
  text(c,'ROOTS',890,225,240,EN);text(c,'I LIVED',1070,740,155,EN,accent);break;

 case 6:{
  dense(c,left.text,55,100,765,artBottom(0)-100,accent,ZEN,true);
  text(c,'染み',80,410,230,SHIP);text(c,'込みたい',-45,Math.min(700,artBottom(0)-220),172,KAI);
  break;}
 case 7:
  openingPrint(c,assets,chapterVisuals[3].openingAsset!,170,-120,1800,1240,false);
  pixelRim(c,'血',390,380,450,KAI,chapterVisuals[3].pixelInk!);
  pixelRim(c,'SELF',925,635,237,EN,chapterVisuals[3].pixelInk!);
  text(c,'低',-40,170,425,SHIP);text(c,'血',390,380,450,KAI,accent);
  text(c,'ボルト',-40,570,195,ZEN);
  text(c,'FAITH',955,190,225,EN);text(c,'IN THIS',1110,470,137,EN,accent);
  text(c,'SELF',925,635,237,EN);break;

 case 8:{
  const a=thunderExposure(state.time,state.reduced);
  c.save();c.beginPath();c.rect(55,75,790,Math.min(artBottom(0),artBottom(1))-110);c.clip();image(c,assets,chapterVisuals[3].asset,-350,-60,1510,1180,a);
  fragment(c,assets,'shell-current',65,100,770,510,left.ink,a);c.restore();
  c.strokeStyle=accent;c.lineWidth=3;c.strokeRect(55,75,790,Math.min(artBottom(0),artBottom(1))-110);
  for(const x of [44,834])for(const y of [64,Math.min(artBottom(0),artBottom(1))-46]){c.fillStyle=left.bg;c.fillRect(x,y,22,22);c.strokeRect(x,y,22,22);}
  const glyphs=[...'簡単に僕らを表せないように'];
  glyphs.forEach((ch,i)=>{const col=i%5,row=Math.floor(i/5),x=950+col*165,y=75+row*170;if((row+col)%2===0){c.fillStyle=accent;c.globalAlpha=.35+a*.4;c.fillRect(x-10,y-8,158,160);c.globalAlpha=1;}text(c,ch,x,y,151,[SHIP,KAI,JP,ZEN][i%4],(row+col)%2===0?left.bg:left.ink);});

  break;}
 case 9: {
  const jacket=assets['gusare-jacket'];
  // Match the poster's image field: three small grid columns, a quiet inset,
  // a large upper panel and two lower panels. One source plate holds the subject.
  c.save();c.beginPath();
  for(let row=0;row<3;row++)for(let col=0;col<3;col++)if(row!==0||col!==0)c.rect(530+col*100,80+row*100,68,68);
  c.rect(830,80,900,560);c.rect(525,375,275,265);
  c.rect(525,670,575,505);c.rect(1130,670,600,505);c.clip();
  c.drawImage(jacket,0,0,jacket.width,jacket.width*1095/1205,525,80,1205,1095);c.restore();
  // A single hinge crop joins the quiet-companionship introduction to the jacket.
  c.save();c.beginPath();c.rect(530,80,68,68);c.clip();
  const hinge=assets[chapterVisuals[4].separatorAsset];
  c.globalAlpha=.8;c.drawImage(hinge,hinge.width*.50,hinge.height*.15,hinge.width*.25,hinge.height*.25,530,80,68,68);
  fragment(c,assets,'shell-contact',530,80,68,68,left.ink,.9);c.restore();
  // Thin, unoutlined Mincho / book serif instead of the former bold display faces.
  const print=(s:string,x:number,y:number,size:number,font:string,color:string)=>{
   c.save();c.fillStyle=color;c.font=`400 ${size}px ${font}`;c.fillText(s,x,y);c.restore();
  };
  print('寂しさが 心地いい　すぐ 二人ぼっち',60,8,54,JP,left.ink);
  print('Loneliness feels comfortable.',1000,17,40,BODY,right.ink);
  vertical(c,left.text.split('\n')[0],235,285,40,JP,left.ink);
  vertical(c,left.text.split('\n')[1],155,285,40,JP,left.ink);
  // The complete translation lives in the existing left paper margin.
  // Experimental repeats use the poster's white overprinting, separate from
  // the complete reading copy. All words come from this spread's own text.
  vertical(c,'寂しさが心地いい',1635,165,38,JP,'#fffdf9');
  vertical(c,'すぐ二人ぼっち',1690,165,38,JP,'#fffdf9');
  print('Loneliness feels comfortable.',1115,565,43,BODY,'#fffdf9');
  print('Soon, just the two of us,',535,678,73,BODY,'#fffdf9');
  print('alone together.',650,785,91,BODY,'#fffdf9');
  vertical(c,'ろんり',535,845,100,JP,'#fffdf9');
  vertical(c,'ねす',660,952,100,JP,'#fffdf9');
  vertical(c,'ろんりねす',750,405,38,JP,'#fffdf9');
  break;}
 case 10:
  fragment(c,assets,'fossil-response',0,300,1800,820,accent,.72);
  text(c,'分かち合える',75,100,85,SHIP,left.ink);
  vertical(c,'哀愁濃度',590,350,114,ZEN);text(c,'こんなに',35,890,136,KAI,left.ink);
  text(c,'SOMEDAY',975,145,137,EN,right.ink);text(c,'AGAIN',1010,815,185,EN,accent);break;

 case 11:
  paragraph(c,left.text,110,300,700,47,ZEN,1.8);
  image(c,assets,'shell',190,830,210,180,.55);
  text(c,'Let us go',1130,540,75,BODY);text(c,'for a walk.',1210,645,75,BODY);
  image(c,assets,'shell',1530,935,105,100,.7);break;
 case 12:
  gallery(c);break;
 }
 if(page.chapterOpening){
  const ch=chapters[page.chapterNumber!-1],fonts=[EN,BODY,BODY,MONO,BODY];
  c.save();c.fillStyle=page.ink;c.font=`104px ${fonts[ch.number-1]}`;
  c.fillText(String(ch.number).padStart(2,'0'),65,spread===9?110:35);
  c.font=`${ch.number===5?38:52}px ${fonts[ch.number-1]}`;
  const words=ch.label.split(' ');
  c.fillText(words.slice(0,-1).join(' '),215,spread===9?123:50);
  c.fillText(words.at(-1)!,215,spread===9?170:110);
  c.font=`32px ${JP}`;c.fillText(ch.name,65,spread===9?225:160);c.restore();
 }
 printPassages(c,body);
 c.restore();if(page.kind!=='gallery')pageNumber(c,page);
 return [...extraRegions,...body.filter(p=>Math.floor(p.x/W)===offset/W).map(p=>({page:page.id,role:spread===9||spread===11?'translation' as const:page.lang==='ja'?'excerpt' as const:'translation' as const,size:p.size,x:p.x-offset,y:p.y,width:p.width,bottom:p.y+p.height}))];
}
export function pageTexture(page:Page,assets:Assets){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;paint(page,canvas,assets,{time:0,approach:0,reduced:false});const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;return {canvas,texture};}
