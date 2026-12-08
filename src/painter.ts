import * as THREE from 'three';
import {themedOriginalPages as originalPages,allPages,chapters,type Page} from './content';
import {chapterVisuals} from './chapterVisuals';
import {paintEditorial,type EditorialPage} from './editorialPainter';
import {reservePaper,type InkSpace} from './printSpace';
import {paintCover} from './coverPainter';
import {thunderExposure} from './thunderExposure';
import {assetUrl} from './assetUrl';
import {paintTextPage} from './textPageLayouts';
import {paintRevisedTextPage} from './revisedTextPages';
import {paintClosingCollage} from './closingCollage';
import {paintFossilSpread} from './fossilSpread';
import {paintSeepSpread} from './seepSpread';
import {applyJacketOffsetPrint,applyPrintCraft} from './printCraft';
import {buildSpreadMaterialCraft,CH3_CRT_SCREEN} from './spreadMaterialCraft';
export const W=900,H=1240;
export type PaintState={time:number; approach:number; reduced:boolean; nameMorph?:number; bittenTick?:number; redactions?:readonly number[]; companionCell?:number; companionReveal?:number; collageSong?:number; collageReveal?:number};

const COMPANION_PAIR=[4,7,6,5,0,3,2,1,0] as const;
export function companionCellAt(u:number,v:number):number{
 const x=u*W,y=(1-v)*H,pad=6;
 for(let row=0;row<3;row++)for(let col=0;col<3;col++){
  const cx=530+col*100,cy=80+row*100;
  if(x>=cx-pad&&x<=cx+68+pad&&y>=cy-pad&&y<=cy+68+pad)return row*3+col;
 }
 return -1;
}

/** Deterministic 4.0s low-voltage discharge bursts for P21–22 (低血ボルト), firing immediately on settle. */
export function lowVoltageBurst(time: number, reduced: boolean) {
 if(reduced||time<=0)return 0;
 const phase=(Math.round(time*1e6)%4_000_000)/1e6;
 const inBurst=(phase>=0&&phase<.42)||(phase>=2.05&&phase<2.38);
 if(!inBurst)return 0;
 const step=Math.floor(phase*24)/24;
 const s=Math.sin(step*97.3+.8)*Math.cos(step*53.1+.5);
 return s>=0?.58+.42*s:-.58+.42*s;
}

/** Smooth 5.5s breathing tide for P31–32 (哀愁濃度), already rising on settle. */
export function fossilConcentrationTide(time: number, reduced: boolean) {
 if(reduced||time<=0)return 0;
 return .5+.5*Math.sin(2*Math.PI*time/5.5);
}
/** Deterministic 1s bitten-second-hand catch for P03–04 (秒針を噛む). */
export function bittenSecondTick(time: number, reduced: boolean) {
 if(reduced||time<=0)return 0;
 const phase=(Math.round(time*1e6)%1_000_000)/1e6;
 if(phase>=.28)return 0;
 if(phase<.045){const t=phase/.045;return 1-(1-t)*(1-t);}
 if(phase<.115){const t=(phase-.045)/.07;return 1-.34*Math.sin(Math.PI*t);}
 const t=(phase-.115)/.165;
 return (1-t)*(1-t);
}

export function getBrokenBulbIntensity(time: number, reduced: boolean) {
 if(reduced)return 1;
 // Start the 5.5s cycle right at the first flicker window so the effect is visible immediately on settle.
 const phase=(Math.round((Math.max(0,time)+1.10)*1e6)%5_500_000)/1e6;
 if(phase>=3.79&&phase<3.94)return 0;
 if(phase>=3.94&&phase<4.07)return 1;

 // Sample at fixed steps so refresh rate does not change the contact chatter.
 const step=Math.floor(phase*30)/30;
 const tau=2*Math.PI;
 const interference=Math.sin(tau*13*step)*Math.sin(tau*17*step+.9)*Math.sin(tau*23*step+1.7);
 if((phase>=1.12&&phase<1.44)||(phase>=3.61&&phase<3.79)){
  if(interference<-.08)return .24;
  return interference>.16?1:.62;
 }
 if((phase>=.91&&phase<1.12)||(phase>=3.40&&phase<3.61))return interference<-.12?.92:.97;
 return .99+.01*interference;
}

type Assets=Record<string,HTMLImageElement>;
export async function loadAssets(){
 const assets:Assets={};
 const [motion,shelter,roots,thunder,companions]=chapterVisuals;
 const images=new Set([
  'cover-forest-front','cover-forest-back','shell','companion-halftone','gusare-jacket','keisoudo-jacket',
  'shell-orbit','shell-current','shell-contact','fossil-response',
  motion.separatorAsset,motion.backgroundAsset!,shelter.openingAsset!,roots.openingAsset!,
  thunder.openingAsset!,thunder.asset,companions.separatorAsset,
 ]);
 for(const page of allPages){
  if(page.layout==='chapter'&&page.chapterNumber)images.add(chapterVisuals[page.chapterNumber-1].separatorAsset);
 }
 const definitions:[string,string,FontFaceDescriptors?][]=[
  ['Bodoni','bodoni.ttf'],
  ['Cormorant','cormorant.ttf'],
  ['Cormorant','cormorant-italic.ttf',{style:'italic',weight:'300 700'}],
  ['Paper','paper.woff2'],
  ['Noto Serif JP','noto-jp.ttf'],
  ['Kaisei','kaisei.ttf'],
  ['Shippori','shippori.ttf'],
  ['Zen Old','zen-old.ttf'],
  ['Noto Sans JP','noto-sans-jp.ttf'],
  ['Anton','anton.ttf'],
  ['Syne','syne.ttf',{weight:'400 800'}],
  ['Playfair','playfair-italic.ttf',{style:'italic',weight:'400 900'}],
  ['Dela Gothic','dela-gothic.ttf'],
 ];
 await Promise.all([
  ...definitions.map(async ([name,file,desc])=>{const f=new FontFace(name,`url('${assetUrl(file)}')`,desc);await f.load();document.fonts.add(f);}),
  ...[...images].map(async name=>{const img=new Image();img.src=assetUrl(`${name}.${name==='gusare-jacket'||name==='keisoudo-jacket'?'jpg':'png'}`);await img.decode();assets[name]=img;}),
 ]);
 await document.fonts.ready;return assets;
}
let outline='#183b35';
const JP='"Noto Serif JP", serif',KAI='Kaisei, serif',SHIP='Shippori, serif',ZEN='"Zen Old", serif',EN='Bodoni, serif',BODY='Cormorant, serif',MONO='Paper, monospace';
const ANTON='Anton, sans-serif',SYNE='Syne, sans-serif',PLAY='Playfair, serif',DELA='"Dela Gothic", sans-serif';
function text(c:CanvasRenderingContext2D,t:string,x:number,y:number,size:number,font=EN,color?:string,angle=0){c.save();if(color)c.fillStyle=color;c.translate(x,y);c.rotate(angle);c.font=`${size}px ${font}`;if(size>=65){c.strokeStyle=outline;c.lineWidth=Math.max(1.5,size*.022);c.lineJoin='round';c.strokeText(t,0,0);}c.fillText(t,0,0);c.restore();}
type DisplayOpts={color?:string;angle?:number;scaleX?:number;scaleY?:number;alpha?:number;tracking?:string;stroke?:string;lineWidth?:number;fill?:boolean;blend?:GlobalCompositeOperation};
function displayType(c:CanvasRenderingContext2D,t:string,x:number,y:number,font:string,opts:DisplayOpts={}){
 c.save();
 c.translate(x,y);
 if(opts.angle)c.rotate(opts.angle*Math.PI/180);
 if(opts.scaleX||opts.scaleY)c.scale(opts.scaleX??1,opts.scaleY??1);
 if(opts.alpha!==undefined)c.globalAlpha*=opts.alpha;
 if(opts.blend)c.globalCompositeOperation=opts.blend;
 c.font=font;
 c.letterSpacing=opts.tracking??'0px';
 if(opts.stroke){c.strokeStyle=opts.stroke;c.lineWidth=opts.lineWidth??2;c.lineJoin='round';c.strokeText(t,0,0);}
 if(opts.fill!==false){if(opts.color)c.fillStyle=opts.color;c.fillText(t,0,0);}
 c.restore();
}
function verticalDisplay(c:CanvasRenderingContext2D,t:string,x:number,y:number,size:number,font:string,opts:DisplayOpts&{step?:number}={}) {
 c.save();
 const step=opts.step??size*1.02;
 let yy=y;
 for(const ch of t){
  if('ー―（）「」『』'.includes(ch)){
   c.save();c.translate(x+size*.5,yy+size*.5);c.rotate(Math.PI/2);
   displayType(c,ch,-size*.5,-size*.5,`${size}px ${font}`,opts);
   c.restore();
  }else{
   displayType(c,ch,x,yy,`${size}px ${font}`,opts);
  }
  yy+=step;
 }
 c.restore();
}
function glitchType(c:CanvasRenderingContext2D,t:string,x:number,y:number,font:string,color:string,echoColor:string,h:number,shifts:[number,number,number][]){
 for(const [y0,y1,dx] of shifts){
  c.save();c.beginPath();c.rect(x-80,y+h*y0,1100,h*(y1-y0));c.clip();
  displayType(c,t,x+dx+12,y+5,font,{color:echoColor,alpha:.86});
  displayType(c,t,x+dx,y,font,{color});
  c.restore();
 }
}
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
 case 1:add(left,265,1035,585,35,JP,1.45);add(right,975,1035,745,38,BODY);break;
 case 2:add(left,65,780,760,36,JP);add(right,1000,745,720,38,BODY);break;
 case 3:add(left,68,1075,740,38,SHIP);add(right,985,1030,740,38,BODY);break;
 case 4:add(left,70,980,735,40,SHIP);add(right,990,940,730,38,BODY);break;
 case 5:add(left,65,1050,745,36,JP);add(right,985,1025,740,38,BODY);break;
 case 6:add(left,65,995,740,31,JP);add(right,1020,190,620,44,BODY,1.55);break;
 case 7:add(left,65,975,750,38,JP);add(right,975,1030,740,38,BODY);break;
 case 8:add(left,78,742,520,36,JP);add(right,965,730,790,37,BODY);break;
 case 9:add(left,85,735,340,38,BODY,1.45,right.text);break;
 case 11:for(const b of page.blocks??[])add(page,92,395,500,38,`italic ${BODY}`,1.48,b.text);break;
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
let incenseRingCache:HTMLCanvasElement|undefined;
function getIncenseRing(ink:string){
 if(incenseRingCache)return incenseRingCache;
 const size=680,half=size/2,r=214;
 const cv=document.createElement('canvas');cv.width=size;cv.height=size;
 const rc=cv.getContext('2d')!;
 let seed=29;
 const rand=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
 rc.fillStyle=ink;
 for(let i=0;i<4200;i++){
  const ang=rand()*Math.PI*2;
  const spread=(rand()+rand()+rand())/3-.5;
  const rad=r+spread*105;
  const sz=1.2+rand()*3.2;
  rc.globalAlpha=.22+(.5-Math.abs(spread))*.95;
  rc.fillRect(half+Math.cos(ang)*rad,half+Math.sin(ang)*rad,sz,sz);
 }
 incenseRingCache=cv;return cv;
}
// A separate print plate keeps experimental overprinting out of complete passages.
const companionMasks=new Map<string,HTMLCanvasElement>();
let companionWork:HTMLCanvasElement|undefined;
let companionWorkStamp='';
let companionMetrics:{jp:string;en:string;jpUnit:number;enUnit:number}|undefined;
function companionType(c:CanvasRenderingContext2D,p:Page,left:Page,right:Page,time:number,reduced:boolean){
 const key=p.accent??p.ink;let mask=companionMasks.get(key);
 if(!mask){
  mask=document.createElement('canvas');mask.width=W*2;mask.height=H;
  const t=mask.getContext('2d')!;t.textBaseline='top';t.fillStyle=key;
  const word=(s:string,x:number,y:number,size:number,font:string)=>{t.font=`800 ${size}px ${font}`;t.fillText(s,x,y);};
  word('味方',70,110,250,SHIP);
  word('味方',70,470,245,SHIP);word('味方',240,695,200,SHIP);
  word('on your',990,110,145,MONO);
  word('side.',990,435,230,MONO);word('on your',990,635,140,MONO);word('side.',1095,720,190,MONO);
  // Halftone dots clipped to the large letters only.
  t.globalCompositeOperation='source-atop';t.fillStyle='#e9dfb4';
  for(let y=10;y<940;y+=5)for(let x=2;x<W*2;x+=5){t.fillRect(x+(Math.floor(y/5)%2)*2,y,1,1);}
  companionMasks.set(key,mask);
 }
 if(!companionWork){companionWork=document.createElement('canvas');companionWork.width=W*2;companionWork.height=H;}
 const stamp=`${key}:${reduced?0:time}`;
 if(companionWorkStamp!==stamp){
  const t=companionWork.getContext('2d')!;
  t.globalCompositeOperation='source-over';t.clearRect(0,0,W*2,H);
  t.drawImage(mask,0,0);
  t.globalCompositeOperation='source-atop';t.textBaseline='top';
  t.font=`22px ${MONO}`;t.fillStyle='#f3ebc8';
  const english=right.text.replace(/\n/g,' ')+'   ·   ',japanese=left.text.replace(/\n/g,' ')+'　・　';
  if(!companionMetrics||companionMetrics.jp!==japanese||companionMetrics.en!==english){
   companionMetrics={jp:japanese,en:english,jpUnit:Math.max(200,t.measureText(japanese).width),enUnit:Math.max(200,t.measureText(english).width)};
  }
  const {jpUnit,enUnit}=companionMetrics;
  const drift=reduced?0:time*44;
  const rows=[280,325,570,615,740,785,850];
  rows.forEach((y,i)=>{
   const dir=i%2?-1:1;
   const jShift=((dir*drift)%jpUnit+jpUnit)%jpUnit;
   const eShift=((dir*drift)%enUnit+enUnit)%enUnit;
   for(let x=65-jpUnit+jShift;x<920;x+=jpUnit)t.fillText(japanese,x,y);
   for(let x=975-enUnit+eShift;x<W*2+enUnit;x+=enUnit){
    t.fillText(english,x,y);t.fillText(english,x,y+27);
   }
  });
  companionWorkStamp=stamp;
 }
 c.drawImage(companionWork,0,0);
}
const keisoudoSpecimens=new Map<string,HTMLCanvasElement>();
function getKeisoudoSpecimen(assets:Assets,key:string,sx:number,sy:number,sr:number){
 const existing=keisoudoSpecimens.get(key);
 if(existing)return existing;
 const src=assets['keisoudo-jacket'];
 const sw=src.naturalWidth||src.width,sh=src.naturalHeight||src.height;
 const out=220;
 const cv=document.createElement('canvas');cv.width=out;cv.height=out;
 const g=cv.getContext('2d')!;
 const radPx=sr*sw;
 g.drawImage(src,sx*sw-radPx,sy*sh-radPx,radPx*2,radPx*2,0,0,out,out);
 // Normalize the jacket's warm cream paper to pure white so multiply blending leaves
 // ZERO visible circular patch or background seam — only the physical relic prints.
 const img=g.getImageData(0,0,out,out);
 const d=img.data;
 const half=out/2;
 for(let y=0;y<out;y++){
  for(let x=0;x<out;x++){
   const dx=(x-half)/half,dy=(y-half)/half;
   const dist=Math.hypot(dx,dy);
   const idx=(y*out+x)*4;
   if(dist>=1){d[idx+3]=0;continue;}
   // White-point lift against jacket stock RGB(232, 222, 208)
   let r=Math.min(255,d[idx]*255/230);
   let gr=Math.min(255,d[idx+1]*255/220);
   let b=Math.min(255,d[idx+2]*255/206);
   const lum=(r*0.299+gr*0.587+b*0.114)/255;
   if(lum>0.88){
    const t=Math.min(1,(lum-0.88)/0.08);
    r=r+(255-r)*t;gr=gr+(255-gr)*t;b=b+(255-b)*t;
   }
   d[idx]=r;d[idx+1]=gr;d[idx+2]=b;
   if(dist>0.74){
    const fade=1-(dist-0.74)/0.26;
    d[idx+3]=Math.round(d[idx+3]*fade*fade);
   }
  }
 }
 g.putImageData(img,0,0);
 keisoudoSpecimens.set(key,cv);
 return cv;
}
function sketchCircle(c:CanvasRenderingContext2D,cx:number,cy:number,r:number,seed:number,stroke:string,alpha:number,width=1.05){
 let s=seed>>>0;
 const rand=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
 c.save();
 c.strokeStyle=stroke;
 for(let pass=0;pass<2;pass++){
  c.globalAlpha=pass===0?alpha:alpha*.38;
  c.lineWidth=pass===0?width:width*.75;
  c.beginPath();
  const steps=48;
  const rx=r*(0.985+rand()*0.03),ry=r*(0.985+rand()*0.03);
  const rot=(rand()-0.5)*0.4;
  for(let i=0;i<=steps;i++){
   const a=(i/steps)*Math.PI*2;
   const wob=1+Math.sin(a*3+seed)*0.012+Math.cos(a*5+pass*2.1)*0.008;
   const lx=Math.cos(a)*rx*wob,ly=Math.sin(a)*ry*wob;
   const px=cx+lx*Math.cos(rot)-ly*Math.sin(rot);
   const py=cy+lx*Math.sin(rot)+ly*Math.cos(rot);
   if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
  }
  c.closePath();c.stroke();
 }
 c.restore();
}
let gusareOpeningGround:HTMLCanvasElement|undefined;
let gusareFrontOverlay:HTMLCanvasElement|undefined;
let jinkouBackBase:HTMLCanvasElement|undefined;
let jinkouFrontOverlay:HTMLCanvasElement|undefined;
function getGusareOpeningGround(){
 if(gusareOpeningGround)return gusareOpeningGround;
 const canvas=document.createElement('canvas');canvas.width=W*2;canvas.height=H;
 const g=canvas.getContext('2d')!;
 // Base ぐされ (Gusare) cosmic cerulean sky
 const base=g.createLinearGradient(0,0,W*2,H);
 base.addColorStop(0,'#09569e');
 base.addColorStop(.38,'#0a6db8');
 base.addColorStop(.72,'#07488a');
 base.addColorStop(1,'#063166');
 g.fillStyle=base;g.fillRect(0,0,W*2,H);

 // Iconic ぐされ diagonal aurora beam (bottom-left -> top-right behind the refrigerator & CRT)
 const aurora=g.createLinearGradient(180,1240,1640,0);
 aurora.addColorStop(0,'rgba(8,52,102,0)');
 aurora.addColorStop(.26,'rgba(22,188,224,0.42)');
 aurora.addColorStop(.39,'rgba(196,192,246,0.52)');
 aurora.addColorStop(.49,'rgba(6,34,74,0.48)');
 aurora.addColorStop(.60,'rgba(22,208,196,0.48)');
 aurora.addColorStop(.74,'rgba(14,150,214,0.34)');
 aurora.addColorStop(1,'rgba(7,46,92,0)');
 g.fillStyle=aurora;g.fillRect(0,0,W*2,H);

 // Subtle luminous prism halo behind the CRT & refrigerator silhouette
 const halo=g.createRadialGradient(900,450,40,900,450,590);
 halo.addColorStop(0,'rgba(226,232,255,0.28)');
 halo.addColorStop(.45,'rgba(36,214,226,0.16)');
 halo.addColorStop(1,'rgba(7,44,88,0)');
 g.fillStyle=halo;g.fillRect(0,0,W*2,H);

 // Quiet deep-cerulean corners so the bottom Japanese & English passages stay razor-sharp
 const leftCalm=g.createRadialGradient(340,1110,40,340,1110,540);
 leftCalm.addColorStop(0,'rgba(5,32,72,0.72)');
 leftCalm.addColorStop(1,'rgba(5,32,72,0)');
 g.fillStyle=leftCalm;g.fillRect(0,680,920,560);

 const rightCalm=g.createRadialGradient(1380,1080,40,1380,1080,560);
 rightCalm.addColorStop(0,'rgba(5,32,72,0.74)');
 rightCalm.addColorStop(1,'rgba(5,32,72,0)');
 g.fillStyle=rightCalm;g.fillRect(880,680,920,560);

 // Deterministic ぐされ cosmic stardust & vinyl-jacket flecks
 let seed=1516>>>0;
 const rand=()=>{seed=(seed+0x6d2b79f5)>>>0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
 for(let i=0;i<1350;i++){
  const x=rand()*W*2,y=rand()*H;
  const bright=rand()>.93;
  const r=bright?1.4+rand()*1.8:.45+rand()*1.05;
  const a=bright?.52+rand()*.42:.12+rand()*.24;
  g.fillStyle=rand()>.25?`rgba(246,251,255,${a.toFixed(3)})`:`rgba(156,242,255,${a.toFixed(3)})`;
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
 }
 gusareOpeningGround=canvas;
 return canvas;
}
function pageNumber(c:CanvasRenderingContext2D,p:Page){text(c,String(p.id).padStart(2,'0'),p.id%2?42:W-70,H-47,18,MONO,p.ink);}
export function paint(page:Page,canvas:HTMLCanvasElement,assets:Assets,state:PaintState){
 const finish=<T>(result:T)=>{applyPrintCraft(canvas.getContext('2d')!,page);return result;};
 if(page.originalId===13||page.originalId===14){
  const leftId=page.originalId===13?page.id:page.id-1;
  return finish(paintSeepSpread(page,canvas,allPages[leftId],allPages[leftId+1],getBrokenBulbIntensity(state.time,state.reduced)));
 }
 const revised=paintRevisedTextPage(page,canvas,state.nameMorph??0);
 if(revised)return finish(revised);
 if(page.layout)return finish(paintTextPage(page,canvas,state.redactions)??paintEditorial(page as EditorialPage,canvas,assets,state));
 readingSpace=[];
 const c=canvas.getContext('2d')!;c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.clearRect(0,0,W,H);c.textBaseline='top';c.fillStyle=page.bg;c.fillRect(0,0,W,H);c.fillStyle=page.ink;
 const accent=page.accent??page.ink;outline=page.bg;
 if(page.kind==='cover'||page.kind==='back'){paintCover(c,page.kind==='back',assets);return;}
 const spread=Math.floor(((page.originalId??page.id)-1)/2),left=originalPages[spread*2],right=originalPages[spread*2+1];
 if(spread===10){
  const leftId=page.id%2?page.id:page.id-1;
  return finish(paintFossilSpread(c,page,allPages[leftId],allPages[leftId+1],
   plate=>fragment(plate,assets,'fossil-response',0,285,W*2,840,'#3be6f5',.62),
   fossilConcentrationTide(state.time,state.reduced)));
 }
 const offset=page.id%2?0:W;
 c.save();c.translate(-offset,0);
 if(spread===5)c.drawImage(getGusareOpeningGround(),0,0);
 c.fillStyle=page.ink;
 const body=passages(c,spread,left,right,page);
 const artBottom=(side:number)=>Math.min(1120,...body.filter(p=>Math.floor(p.x/W)===side&&p.y>300).map(p=>p.y-64));
 // Preserve the v2.1 spread scale; retire only nearby decorative raster ink.
 readingSpace=[1,3,5,7].includes(spread)?body.map(p=>({x:p.x,y:p.y,width:p.width,height:p.height})):[];
 if(page.chapterOpening&&![3,5,7,9].includes(spread))readingSpace.push({x:55,y:30,width:775,height:175});
 switch(spread){
 case 0:
  // Monumental quiet ghost 殻 bleeding across the spine into P02 + cross-gutter y=237 horizon.
  displayType(c,'殻',640,735,`540px ${SHIP}`,{color:page.ink,alpha:.055});
  c.save();c.strokeStyle=page.ink;c.globalAlpha=.38;c.lineWidth=1;
  c.beginPath();c.moveTo(470,237);c.lineTo(900,237);c.stroke();c.restore();
  inkImage(c,assets,'shell',70,730,620,620*2/3,page.ink);
  vertical(c,'硬い殻で',635,85,130,SHIP);
  vertical(c,'守ってても',470,145,70,KAI);
  paragraph(c,'中身は 柔く\n震えている',70,455,370,60,ZEN,1.45);break;
 case 1:{
  // Chapter 01 — 秒針を噛む (正しい偽りからの起床): Clockwork fracture & vertical blade.
  const tick=state.reduced?0:(state.bittenTick??0);
  image(c,assets,chapterVisuals[0].separatorAsset,0,0,1800,1240,.82);
  c.save();c.translate(tick*7,tick*2);
  fragment(c,assets,'shell-orbit',-120,260,1740,900,accent,.36);
  c.restore();
  // Horizontal cross-gutter second-hand ticker rail: lunges forward, gets bitten, snaps back.
  c.save();c.strokeStyle=accent;c.globalAlpha=.52+.38*tick;c.lineWidth=1.2+tick*.8;
  c.beginPath();c.moveTo(270,554);c.lineTo(1760,554);c.moveTo(270,592);c.lineTo(1760,592);c.stroke();
  c.beginPath();c.rect(270,540,1490,16);c.clip();
  for(let tx=208;tx<1760;tx+=36){const x=tx+tick*24;c.beginPath();c.moveTo(x,544);c.lineTo(x,554);c.stroke();}
  c.restore();
  c.save();c.beginPath();c.rect(272,554,1486,38);c.clip();
  displayType(c,'23:59:57   23:59:58   23:59:59   23:59:57   23:59:58   23:59:59   23:59:57',278+tick*28,563,`20px ${MONO}`,{color:accent,tracking:'4px',alpha:.82+.18*tick});
  c.restore();
  // Crisp second-hand stop needle catching near the spine at the peak of each 1s bite.
  if(tick>.05){
   const nx=898+tick*24;
   c.save();c.strokeStyle=page.ink;c.globalAlpha=.85*tick;c.lineWidth=2.5;
   c.beginPath();c.moveTo(nx,532);c.lineTo(nx,612);c.stroke();
   c.fillStyle=accent;c.beginPath();c.arc(nx,554,4.5*tick,0,Math.PI*2);c.fill();
   c.restore();
  }
  // Bespoke horological Chapter 01 index
  displayType(c,'01',360+tick*10,36,`168px ${ANTON}`,{color:accent,stroke:accent,lineWidth:2,fill:false,alpha:.9});
  displayType(c,'01',370,44,`168px ${ANTON}`,{color:page.ink,alpha:.92});
  displayType(c,'ENDLESS',558,64,`25px ${MONO}`,{color:accent,tracking:'7px'});
  displayType(c,'MOTION',558,98,`25px ${MONO}`,{color:page.ink,tracking:'7px'});
  displayType(c,'秒針を噛む',558,136,`24px ${JP}`,{color:accent,alpha:.85});
  c.save();c.strokeStyle=accent;c.globalAlpha=.45;c.lineWidth=1;
  c.beginPath();c.moveTo(558,176);c.lineTo(820,176);c.stroke();c.restore();
  // Monumental vertical blade on left edge: 秒針を噛む
  displayType(c,'秒',-38+tick*9,24,`336px ${DELA}`,{stroke:accent,lineWidth:2.5,fill:false,alpha:.45+.35*tick});
  displayType(c,'秒',-48,16,`336px ${DELA}`,{color:page.ink});
  displayType(c,'針',8,358,`298px ${SHIP}`,{color:accent});
  verticalDisplay(c,'を噛む',68,676,124,KAI,{color:page.ink,step:128});
  // Kinetic stuttering English display on right leaf + cross-gutter NOT
  displayType(c,'WILL',965,48,`246px ${ANTON}`,{color:page.ink,scaleX:1.06,angle:-1.5});
  displayType(c,'NOT',826+tick*12,288,`338px ${ANTON}`,{stroke:accent,lineWidth:2.6,fill:false,alpha:.62+.28*tick});
  displayType(c,'NOT',808,278,`338px ${ANTON}`,{color:page.ink});
  displayType(c,'STOP',938,618,`italic 900 264px ${PLAY}`,{color:accent,tracking:'-6px'});
  displayType(c,'.',1622,612,`290px ${ANTON}`,{color:page.ink});
  break;}

 case 2:{
  // Chapter 01 Response — 吐いて / 黙って / HIDE / FORGET:
  // Claustrophobic misregistered print-plate fracture bridging across the spine.
  image(c,assets,chapterVisuals[0].backgroundAsset!,-90,-30,2000,1380,.08);
  const density=state.reduced?.62:Math.max(.18,1-state.time/14);
  c.save();c.globalAlpha=density*.58;
  dense(c,left.text,20,25,840,artBottom(0)-25,left.accent!,JP,true);
  dense(c,right.text,925,25,850,artBottom(1)-25,left.accent!,BODY,true);
  c.restore();

  // Cross-gutter architectural ink shear locking P07 & P08 together across the spine.
  const shear='M720 0H1168L1042 612H624Z';
  c.save();
  c.fillStyle=left.accent!;
  c.globalAlpha=.14;
  c.fill(new Path2D(shear));
  c.strokeStyle=left.accent!;
  c.globalAlpha=.46;
  c.lineWidth=1.5;
  c.beginPath();c.moveTo(720,0);c.lineTo(624,612);c.moveTo(1168,0);c.lineTo(1042,612);c.stroke();
  c.restore();

  // Claustrophobic press-proof marginalia at top corners
  displayType(c,'01 // COUNTERFEIT LIFE — DO NOT STOP',58,28,`15px ${MONO}`,{color:left.accent!,alpha:.72,tracking:'4px'});
  displayType(c,'「わかった。」× ∞',1465,28,`15px ${JP}`,{color:left.accent!,alpha:.68,tracking:'3px'});

  // Left leaf (P07): Monumental bleeding 吐いて with misregistered accent ghost plate
  displayType(c,'吐いて',-56,158,`298px ${DELA}`,{stroke:left.accent!,lineWidth:2.6,fill:false,alpha:.52});
  displayType(c,'吐いて',-68,148,`298px ${DELA}`,{color:page.ink,alpha:.96});

  // Stark reverse-print gagging band slicing across 黙って
  const gagY=Math.min(486,artBottom(0)-245);
  c.save();
  c.translate(52,gagY+34);
  c.rotate(-2.4*Math.PI/180);
  c.fillStyle=page.ink;
  c.fillRect(-68,0,860,186);
  displayType(c,'黙って',42,14,`182px ${KAI}`,{color:page.bg,tracking:'12px'});
  // Misregistered accent echo bleeding off the gag bar
  displayType(c,'黙って',52,20,`182px ${KAI}`,{stroke:left.accent!,lineWidth:1.8,fill:false,alpha:.45,tracking:'12px'});
  c.restore();

  // Right leaf (P08): Oversized bleeding HIDE colliding with cross-gutter sheared FORGET
  displayType(c,'HIDE',964,-24,`304px ${ANTON}`,{stroke:left.accent!,lineWidth:2.6,fill:false,alpha:.48,tracking:'6px'});
  displayType(c,'HIDE',948,-36,`304px ${ANTON}`,{color:page.ink,alpha:.95,tracking:'6px'});

  // Cross-gutter FORGET with inverted shear zone across the spine
  const drawForget=(color:string,stroke?:string)=>{
   displayType(c,'FORGET',746,274,`italic 900 264px ${PLAY}`,{color,stroke,lineWidth:2.2,fill:!stroke,tracking:'-8px',alpha:stroke?.58:.96});
  };
  c.save();
  c.clip(new Path2D(`M0 0H1800V1240H0Z ${shear}`),'evenodd');
  drawForget(left.accent!,left.accent!);
  c.translate(-8,-6);
  drawForget(page.ink);
  c.restore();

  c.save();
  c.clip(new Path2D(shear));
  c.fillStyle=page.ink;
  c.globalAlpha=.92;
  c.fillRect(620,256,560,262);
  c.globalAlpha=1;
  drawForget(page.bg);
  c.restore();

  // Sharp horizontal editorial cut separating display fracture from complete passages
  c.save();c.strokeStyle=left.accent!;c.globalAlpha=.42;c.lineWidth=1.4;
  c.beginPath();c.moveTo(58,artBottom(0)-22);c.lineTo(1742,artBottom(0)-22);c.stroke();c.restore();
  break;}
 case 3:{
  // Chapter 02 — 上辺の私自身なんだよ (沈香学): David Carson grunge collage × Jinkougaku jacket palette.
  const cyan='#22b5c6',deepTeal='#0d5563',rose='#d96b82',crimson='#8f3046',tape='#e5c9ae',ink='#121c21',paper='#f4f2ec';
  const t=state.reduced?0:state.time;

  if(!jinkouBackBase){
   const cv=document.createElement('canvas');cv.width=W*2;cv.height=H;
   const g=cv.getContext('2d')!;g.textBaseline='top';
   // 0. 沈香学 atmospheric sky-to-horizon ground: aqua-teal mist → blush-rose horizon → warm ivory base
   g.save();
   const sky=g.createLinearGradient(0,0,0,H);
   sky.addColorStop(0,'#a9dde3');
   sky.addColorStop(.26,'#d7eeef');
   sky.addColorStop(.47,'#f2e9e6');
   sky.addColorStop(.58,'#f3c6d0');
   sky.addColorStop(.70,'#e5eff0');
   sky.addColorStop(1,'#eef0ea');
   g.fillStyle=sky;
   g.fillRect(0,0,W*2,H);
   // Subtle halftone sky dots across the upper aqua band (echoing 沈香学 jacket print texture)
   g.fillStyle=deepTeal;
   g.globalAlpha=.10;
   for(let hy=8;hy<420;hy+=14){
    const rDot=Math.max(.6,2.1*(1-hy/420));
    for(let hx=(hy%28?7:0);hx<W*2;hx+=14){g.fillRect(hx,hy,rDot,rDot);}
   }
   g.restore();

   // 1. Diagonal translucent newsprint tape slash
   g.save();
   g.fillStyle='rgba(255,253,248,.48)';
   g.beginPath();g.moveTo(1480,0);g.lineTo(1660,0);g.lineTo(1160,1240);g.lineTo(980,1240);g.closePath();g.fill();
   g.restore();

   // 2. Stepped electric 沈香学 cyan lower field (notched cleanly above bottom reading copy)
   g.save();
   g.fillStyle=cyan;
   g.globalAlpha=.88;
   g.beginPath();
   g.moveTo(0,665);g.lineTo(680,665);g.lineTo(680,745);g.lineTo(990,745);g.lineTo(990,640);
   g.lineTo(1675,640);g.lineTo(1675,985);g.lineTo(945,985);g.lineTo(945,1045);g.lineTo(0,1045);
   g.closePath();g.fill();
   g.restore();

   // 3. Colliding crimson & horizon blush-rose blocks with multiply overprint
   g.save();
   g.globalCompositeOperation='multiply';
   g.fillStyle=crimson;g.globalAlpha=.84;
   g.beginPath();g.moveTo(-20,410);g.lineTo(395,295);g.lineTo(525,655);g.lineTo(40,785);g.closePath();g.fill();
   g.fillStyle=rose;g.globalAlpha=.76;
   g.beginPath();g.moveTo(1560,640);g.lineTo(1715,640);g.lineTo(1715,965);g.lineTo(1625,965);g.closePath();g.fill();
   // Diagonal torn tape slip across lower-left
   g.globalCompositeOperation='source-over';
   g.save();g.translate(390,775);g.rotate(26*Math.PI/180);
   g.fillStyle=tape;g.globalAlpha=.92;g.fillRect(0,0,460,82);
   displayType(g,'上辺の私自身なんだよ  THE CARAPACE',16,24,`22px ${MONO}`,{color:crimson,alpha:.62});
   displayType(g,'EVEN BENEATH A HARD SHELL',16,52,`18px ${MONO}`,{color:ink,alpha:.5});
   g.restore();
   g.restore();
   jinkouBackBase=cv;
  }
  c.drawImage(jinkouBackBase,offset,0,W,H,offset,0,W,H);

  // Dynamic top vertical stripe bar (left leaf only)
  if(offset===0){
   c.save();
   c.fillStyle=deepTeal;
   let si=0;
   for(let sx=640;sx<875;sx+=14,si++){
    c.globalAlpha=t>0?.42+.58*(.5+.5*Math.sin(t*3.8-si*.55)):1;
    c.fillRect(sx,0,6,158);
   }
   c.restore();
  }

  // 4. 沈香学 rising incense-smoke stippled halo ring behind the right mountain peak (right leaf only)
  if(offset===W){
   c.save();
   const ring=getIncenseRing(ink);
   c.translate(1235,345);
   c.rotate(-t*.24);
   c.globalAlpha=t>0?.80+.20*Math.sin(t*1.6):1;
   c.drawImage(ring,-ring.width/2,-ring.height/2);
   c.restore();
  }

  if(!jinkouFrontOverlay){
   const cv=document.createElement('canvas');cv.width=W*2;cv.height=H;
   const g=cv.getContext('2d')!;g.textBaseline='top';
   // 5. Central 沈香学 mountain & scalloped shell basin illustration
   openingPrint(g,assets,chapterVisuals[1].openingAsset!,-80,-20,1960,1300);

   // 5b. Diagonal torn tape slip peeking cleanly over the lower-left cyan block
   g.save();g.translate(310,800);g.rotate(22*Math.PI/180);
   g.fillStyle=tape;g.globalAlpha=.94;g.fillRect(0,0,430,78);
   displayType(g,'上辺の私自身なんだよ  THE CARAPACE',16,20,`20px ${MONO}`,{color:crimson,alpha:.72});
   displayType(g,'EVEN BENEATH A HARD SHELL',16,48,`17px ${MONO}`,{color:ink,alpha:.58});
   g.restore();

   // 7. Deconstructed Chapter 02 stamp at top-left (cleanly separated from stack)
   displayType(g,'02',46,18,`italic 900 128px ${PLAY}`,{color:crimson,angle:-8});
   displayType(g,'02',58,26,`128px ${ANTON}`,{stroke:ink,lineWidth:2.2,fill:false,angle:-8,alpha:.78});
   displayType(g,'THE CARAPACE',192,118,`17px ${MONO}`,{color:ink,tracking:'4px',angle:-3});

   // 8. Wild bouncing / tilting Japanese collage display: 上辺の 私自身 なんだよ
   displayType(g,'上',-16,172,`252px ${DELA}`,{color:ink,angle:-7});
   displayType(g,'辺',196,224,`196px ${SHIP}`,{color:ink,angle:11});
   displayType(g,'の',368,184,`142px ${KAI}`,{color:deepTeal,angle:-15});
   // Cutout white 私 over crimson + crashing black 自 + teal 身
   displayType(g,'私',52,468,`248px ${DELA}`,{color:paper,angle:-10});
   displayType(g,'自',274,430,`222px ${SHIP}`,{color:ink,angle:8});
   displayType(g,'身',454,474,`205px ${DELA}`,{color:deepTeal,angle:-12});
   // Upside-down mirrored ghost echo under 私自身 (Carson "ylppus" motif)
   displayType(g,'私自身',448,748,`74px ${SHIP}`,{color:ink,scaleY:-1,angle:-7,alpha:.9});

   // 9. Colliding multi-font English cleanly in the upper-right sky over the spray ring: A HARD (rigid, motionless)
   displayType(g,'A',1148,38,`182px ${EN}`,{color:ink,angle:-10});
   displayType(g,'HARD',1268,94,`800 116px ${SYNE}`,{color:ink,angle:6,tracking:'-6px'});
   jinkouFrontOverlay=cv;
  }
  c.drawImage(jinkouFrontOverlay,offset,0,W,H,offset,0,W,H);

  // 6. Top overlapping 5-line micro-repeat stack: sequential "上辺" surface sweep (left leaf only)
  if(offset===0){
   const activeRow=t>0?Math.floor((t*2.6)%5):-1;
   for(let i=0;i<5;i++){
    const lit=i===activeRow;
    displayType(c,'上辺の私自身なんだよ',370+(i%2)*4+(lit?5:0),34+i*17,`25px ${SHIP}`,{color:lit?crimson:ink,alpha:t>0?(lit?1:.52):.88});
   }
  }

  // Dynamic right-leaf foreground: drifting なんだよ cascade + trembling "soft." + giant right-edge S
  if(offset===W){
   for(let i=0;i<4;i++){
    const drift=t>0?Math.sin(t*2.1-i*.9):0;
    displayType(c,'なんだよ',1355+i*30+drift*4,368+i*48-drift*6,`52px ${KAI}`,{color:i%2===0?ink:deepTeal,angle:34,alpha:(1-i*.15)*(t>0?.65+.35*(.5+.5*drift):1)});
   }
   const tremPhase=t>0?(t%1.6)/1.6:1;
   const tremEnv=tremPhase<.55?Math.sin(Math.PI*tremPhase/.55):0;
   const jx=(p:number,amp:number)=>tremEnv*Math.sin(t*38+p)*amp;
   const jy=(p:number,amp:number)=>tremEnv*Math.cos(t*43+p)*amp;
   displayType(c,'s',1028+jx(.2,3.4),782+jy(.2,2.2),`172px ${ANTON}`,{color:paper,angle:-5+jx(.2,.7)});
   displayType(c,'o',1124+jx(1.5,3.8),768+jy(1.5,2.4),`italic 900 194px ${PLAY}`,{color:ink,angle:4+jy(1.5,.8)});
   displayType(c,'f',1264+jx(2.9,3.2),752+jy(2.9,2.2),`202px ${EN}`,{color:deepTeal,angle:-8+jx(2.9,.6)});
   displayType(c,'t',1360+jx(4.1,3.8),788+jy(4.1,2.4),`800 162px ${SYNE}`,{color:crimson,angle:9+jy(4.1,.8)});
   displayType(c,'.',1480+jx(5.3,3.0),802+jy(5.3,2.0),`176px ${ANTON}`,{color:ink});
   displayType(c,'S',1515,610,`italic 900 390px ${PLAY}`,{color:ink,angle:-6});
  }
  break;}

 case 4:
  image(c,assets,'companion-halftone',0,0,W*2,H,.7);
  companionType(c,page,left,right,state.time,state.reduced);break;

 case 5:{
  // Chapter 03 — 奥底に眠るルーツ (ぐされ): Gravitational descent & submerged echo.
  const t=state.reduced?0:state.time;
  const breath=t>0?Math.sin(t*1.15):0;
  // Layer 1: Giant ROOTS with submerged vertical reflection breathing behind right side (right leaf only).
  if(offset===W){
   displayType(c,'ROOTS',1092,136,`292px ${ANTON}`,{color:page.ink,alpha:.94,tracking:'4px'});
   displayType(c,'ROOTS',1092,194+breath*12,`292px ${ANTON}`,{stroke:'#38e8f5',lineWidth:2.2,fill:false,alpha:.54+.28*Math.abs(breath),tracking:'4px'});
  }
  // Layers 2–5: Static chain-wrapped refrigerator artwork + typography (cached once to avoid per-frame shadowBlur).
  if(!gusareFrontOverlay){
   const cv=document.createElement('canvas');cv.width=W*2;cv.height=H;
   const g=cv.getContext('2d')!;g.textBaseline='top';
   openingPrint(g,assets,chapterVisuals[2].openingAsset!,-80,-95,1950,1300,false);
   displayType(g,'03',60,34,`78px ${EN}`,{color:page.ink});
   displayType(g,'INWARD DESCENT',162,56,`20px ${MONO}`,{color:accent,tracking:'6px'});
   g.save();g.strokeStyle=accent;g.globalAlpha=.48;g.lineWidth=1.2;
   g.beginPath();g.moveTo(68,128);g.lineTo(68,990);g.moveTo(60,390);g.lineTo(76,390);g.moveTo(60,740);g.lineTo(76,740);g.stroke();
   g.restore();
   displayType(g,'奥底',-12,142,`226px ${DELA}`,{color:page.ink,tracking:'-10px'});
   g.save();g.shadowColor=page.bg;g.shadowBlur=16;
   verticalDisplay(g,'に眠る',84,424,86,SHIP,{color:page.ink,step:92});
   verticalDisplay(g,'ルーツ',218,538,116,KAI,{color:page.ink,step:126,scaleY:1.12});
   g.restore();
   displayType(g,'I LIVED',1165,768,`italic 900 140px ${PLAY}`,{color:accent,tracking:'-2px'});
   g.save();g.strokeStyle=accent;g.globalAlpha=.55;g.lineWidth=1.2;
   g.beginPath();g.moveTo(1170,948);g.lineTo(1715,948);g.stroke();g.restore();
   gusareFrontOverlay=cv;
  }
  c.drawImage(gusareFrontOverlay,offset,0,W,H,offset,0,W,H);
  // ぐされ CRT TV OSD & phosphor refresh clipped cleanly inside the refrigerator-top CRT glass screen.
  if(t>0){
   const {x:screenX,y:screenY,w:screenW,h:screenH,r:screenR}=CH3_CRT_SCREEN;
   const scanY=screenY+((t*68)%(screenH+48))-24;
   const recOn=(t%1.0)<.58;
   c.save();
   c.beginPath();c.roundRect(screenX,screenY,screenW,screenH,screenR);c.clip();
   // Subtle phosphor scanlines & rolling vertical-sync beam inside the CRT glass
   c.fillStyle='rgba(213,232,237,0.09)';
   for(let sy=screenY;sy<screenY+screenH;sy+=5)c.fillRect(screenX,sy,screenW,1.2);
   const grad=c.createLinearGradient(0,scanY-24,0,scanY+24);
   grad.addColorStop(0,'rgba(213,232,237,0)');
   grad.addColorStop(.5,'rgba(213,232,237,0.28)');
   grad.addColorStop(1,'rgba(213,232,237,0)');
   c.fillStyle=grad;c.fillRect(screenX,scanY-24,screenW,48);
   // Retro CRT TV On-Screen Display (CH-03 / blinking ● REC / ぐされ)
   c.font=`700 15px ${MONO}`;c.fillStyle='#e5f4f8';c.globalAlpha=.88;
   c.fillText('CH-03',screenX+22,screenY+16);
   if(recOn){
    c.fillStyle='#ff5a1f';c.beginPath();c.arc(screenX+screenW-66,screenY+24,4.5,0,Math.PI*2);c.fill();
    c.fillStyle='#f2f8fc';c.fillText('REC',screenX+screenW-56,screenY+16);
   }
   c.font=`12px ${MONO}`;c.fillStyle='#d5e8ed';c.globalAlpha=.72;
   c.fillText('GUSARE // 生きた証',screenX+22,screenY+screenH-24);
   c.restore();
   // Tiny CRT power standby LED pulsing softly on the lower-left TV bezel knob
   if(offset===0){
    c.save();
    c.fillStyle='#d8f4ea';c.globalAlpha=.35+.55*(.5+.5*Math.sin(t*3.2));
    c.beginPath();c.arc(808,286,3.4,0,Math.PI*2);c.fill();
    c.restore();
   }
  }
  break;}

 case 6:{
  dense(c,left.text,55,100,765,artBottom(0)-100,accent,ZEN,true);
  text(c,'染み',80,410,230,SHIP);text(c,'込みたい',-45,Math.min(700,artBottom(0)-220),172,KAI);
  break;}
 case 7:{
  // Chapter 04 — 低血ボルト (朗らかな皮膚とて不服): High-voltage CRT signal fracture.
  const phosphor=chapterVisuals[3].pixelInk!;
  const volt=lowVoltageBurst(state.time,state.reduced);
  const spark=Math.abs(volt);
  openingPrint(c,assets,chapterVisuals[3].openingAsset!,170,-120,1800,1240,false);
  // Bespoke telemetry Chapter 04 badge at upper-left.
  c.save();c.fillStyle=page.ink;c.fillRect(58,38,116,96);c.restore();
  displayType(c,'04',72,44,`82px ${ANTON}`,{color:phosphor});
  displayType(c,'INNER THUNDER',192,48,`21px ${MONO}`,{color:page.ink,tracking:'5px'});
  displayType(c,'低血ボルト',192,82,`28px ${JP}`,{color:accent});
  c.save();c.strokeStyle=page.ink;c.globalAlpha=.45;c.lineWidth=1.5;
  c.beginPath();c.moveTo(192,126);c.lineTo(495,126);c.stroke();c.restore();
  // Voltage-sliced giant 低 bleeding left + stepped pixel-rim 血 surging toward spine.
  glitchType(c,'低',-34,175,`348px ${DELA}`,page.ink,phosphor,380,[[0,.34,volt*14],[.34,.66,22-volt*24],[.66,1,-10+volt*18]]);
  c.save();c.translate(volt*14,0);pixelRim(c,'血',372,338,425,SHIP,phosphor);c.restore();
  displayType(c,'血',372,338,`425px ${SHIP}`,{color:accent});
  // Reverse-print electric discharge bar for ボルト (flashes inverted on voltage peak).
  const invertBar=volt>.62;
  c.save();c.translate(22+volt*6,688);c.rotate(-6*Math.PI/180);
  c.fillStyle=invertBar?phosphor:page.ink;c.fillRect(-16,0,505,156);
  displayType(c,'ボルト',14,8,`132px ${DELA}`,{color:invertBar?page.ink:phosphor,tracking:'-4px'});
  c.restore();
  // High-contrast CRT signal English display on right leaf.
  displayType(c,'FAITH',968+volt*12,62,`178px ${ANTON}`,{color:phosphor,alpha:.9});
  displayType(c,'FAITH',958,54,`178px ${ANTON}`,{color:page.ink});
  c.save();c.fillStyle=page.ink;c.fillRect(1015,256,375,54);c.restore();
  displayType(c,'IN THIS',1038,266,`32px ${MONO}`,{color:phosphor,tracking:'10px'});
  c.save();c.translate(-volt*14,0);pixelRim(c,'SELF',948,700,192,SYNE,phosphor);c.restore();
  displayType(c,'SELF',948,700,`800 192px ${SYNE}`,{color:page.ink,tracking:'-6px'});
  // Crisp phosphor CRT discharge scanlines during low-voltage bursts.
  if(spark>.05){
   c.save();c.fillStyle=phosphor;c.globalAlpha=.42*spark;
   c.fillRect(0,290+volt*95,W*2,5);
   c.globalAlpha=.24*spark;
   c.fillRect(0,740-volt*110,W*2,3);
   c.restore();
  }
  // Lower spread composition inspired by 朗らかな皮膚とて不服 retro-OS / CRT telemetry UI.
  // Left leaf (P21): stepped pixel retro-OS terminal window framing the Japanese passage on clean paper.
  c.save();
  // Pixel drop-shadow offset behind the OS window
  c.fillStyle=accent;c.globalAlpha=.42;
  c.fillRect(60,936,784,208);
  c.globalAlpha=1;
  // Clean lavender paper interior + crisp 2px stepped border
  c.fillStyle=page.bg;c.fillRect(52,928,784,208);
  c.strokeStyle=page.ink;c.lineWidth=2.2;c.strokeRect(52,928,784,208);
  // Retro-OS titlebar (y=928..958, well above Japanese text at y=975)
  c.fillStyle=invertBar?phosphor:page.ink;c.fillRect(52,928,784,30);
  c.fillStyle=invertBar?page.ink:phosphor;c.font=`14px ${MONO}`;
  c.fillText('CH.04 // BRAINWAVE.SYS',68,936);
  // Retro-OS striped bar lines & 3 pixel window controls
  c.strokeStyle=invertBar?page.ink:phosphor;c.globalAlpha=.55;c.lineWidth=1.2;
  for(let ly=936;ly<=948;ly+=4){c.beginPath();c.moveTo(318,ly);c.lineTo(575,ly);c.stroke();}
  c.globalAlpha=1;
  // Live low-voltage pixel meter bars inside the OS header
  const litBars=Math.max(2,Math.round(9-spark*6+Math.sin(state.time*5)*1.2));
  for(let b=0;b<10;b++){
   c.fillStyle=b<litBars?(invertBar?page.ink:phosphor):'rgba(203,233,184,0.22)';
   c.fillRect(592+b*14,936,9,14);
  }
  for(let w=0;w<3;w++){
   c.strokeStyle=invertBar?page.ink:phosphor;c.lineWidth=1.5;
   c.strokeRect(758+w*22,936,14,14);
  }
  // Stepped pixel-dot footer strip below the OS window (clears folio 21 at x=42)
  c.fillStyle=page.ink;c.globalAlpha=.55;
  for(let px=118;px<540;px+=12)c.fillRect(px,1164,4,4);
  c.fillStyle=accent;c.globalAlpha=.85;c.font=`13px ${MONO}`;
  c.fillText('VOLT: LOW  //  UNCONTROLLABLE',560,1158);
  c.restore();

  // Right leaf (P22): vertical pixel scatter near spine + open telemetry bracket & live stepped square-wave.
  c.save();
  // Vertical stepped pixel blocks connecting the CRT artwork to the lower reading zone
  const spinePixels=[[916,964],[928,976],[916,994],[928,1018],[916,1046],[928,1082],[916,1112],[928,1136]];
  spinePixels.forEach(([px,py],idx)=>{
   c.fillStyle=idx%3===0?phosphor:page.ink;c.globalAlpha=idx%3===0?.85:.55;
   c.fillRect(px,py,8,8);
  });
  // Crisp open architectural top & side bracket framing the English passage (y=1030..1145)
  c.globalAlpha=.82;c.strokeStyle=page.ink;c.lineWidth=1.8;
  c.beginPath();c.moveTo(955,1016);c.lineTo(955,994);c.lineTo(1736,994);c.lineTo(1736,1016);c.stroke();
  // Phosphor pixel accent tag on upper-right corner of the bracket
  c.fillStyle=page.ink;c.fillRect(1564,974,172,20);
  c.fillStyle=phosphor;c.font=`12px ${MONO}`;c.fillText('OS 2.0 // FAITH.LOG',1574,978);
  // Stepped digital square-wave oscilloscope trace along bottom of P22 (y=1168, clears folio 22 at x=1730)
  c.strokeStyle=spark>.05?phosphor:page.ink;c.globalAlpha=spark>.05?.92:.58;c.lineWidth=1.8;
  c.beginPath();
  let wx=955,wy=1168;c.moveTo(wx,wy);
  for(let s=0;s<36;s++){
   const nx=wx+20;
   const amp=spark>.05?(s%2?14:-14)*spark:(s%5===0?-8:s%3===0?5:0);
   const ny=1168+amp;
   c.lineTo(wx,ny);c.lineTo(nx,ny);wx=nx;
  }
  c.stroke();
  c.restore();
  break;}

 case 8:{
  // Chapter 04 Response — 簡単に僕らを表せないように: Independent art-zine CRT fracture spread.
  const t=state.reduced?2.2:Math.max(0,state.time);
  const a=thunderExposure(t,state.reduced);
  const surge=Math.max(0,(a-.55)/.30);
  // Phase 1 (0..2.2s): immediate CRT power-on, oscilloscope sweep & fault snap-in from page-turn start.
  const intro=state.reduced?1:Math.min(1,t/1.25);
  const easeOut=(u:number)=>1-Math.pow(1-Math.max(0,Math.min(1,u)),3);
  const snapRem=1-easeOut((t-.15)/.95); // 1 -> 0 over 0.15..1.10s
  const sweepProg=state.reduced?1:easeOut((t-.12)/1.18); // oscilloscope left-to-right draw
  const bootJitter=state.reduced||t>=1.15?0:(Math.sin(Math.floor(t*24)*91.7)*snapRem);
  // Phase 2 (>1.8s): frequent 2.35s ambient heartbeat matching the opening sweep's smooth ease-out speed.
  const ambPhase=state.reduced||t<1.8?-1:(t-1.8)%2.35;
  const ambRaw=ambPhase>=0&&ambPhase<1.48?ambPhase/1.48:-1;
  const ambDot=ambRaw>=0?1-Math.pow(1-ambRaw,2.2):-1; // smooth ease-out matching the opening sweep pace
  const ambX=ambDot>=0?ambDot*1018:-1;
  const ambPulse=ambX>=760&&ambX<=890?Math.sin(((ambX-760)/130)*Math.PI):0;
  const ambJitter=ambPulse>0?(Math.sin(Math.floor(t*24)*73.1)*ambPulse):0;
  const crtScanProg=state.reduced?-1:t<1.1?(t/1.1):((t-1.1)%3.8)/3.8;
  const energy=Math.max(surge,ambPulse*.65);
  const plateTop=-8,plateLeft=-8,plateW=1068,plateH=638;
  // Stepped-pixel CRT frame path (referencing 朗らかな皮膚とて不服 stepped cabinet & pixel edge).
  const steppedFrame=(x:number,y:number,w:number,h:number,s=18)=>{
   c.beginPath();
   c.moveTo(x+s*2,y);c.lineTo(x+w-s*2,y);c.lineTo(x+w-s*2,y+s);c.lineTo(x+w-s,y+s);c.lineTo(x+w-s,y+s*2);c.lineTo(x+w,y+s*2);
   c.lineTo(x+w,y+h-s*2);c.lineTo(x+w-s,y+h-s*2);c.lineTo(x+w-s,y+h-s);c.lineTo(x+w-s*2,y+h-s);c.lineTo(x+w-s*2,y+h);
   c.lineTo(x+s*2,y+h);c.lineTo(x+s*2,y+h-s);c.lineTo(x+s,y+h-s);c.lineTo(x+s,y+h-s*2);c.lineTo(x,y+h-s*2);
   c.lineTo(x,y+s*2);c.lineTo(x+s,y+s*2);c.lineTo(x+s,y+s);c.lineTo(x+s*2,y+s);c.closePath();
  };

  // 1. Offset violet misregistration shadow plate behind the cross-gutter CRT artwork.
  c.save();
  steppedFrame(plateLeft+14+energy*6+bootJitter*4,plateTop+14,plateW,plateH,16);
  c.fillStyle=accent;c.globalAlpha=.24+energy*.20;c.fill();
  c.strokeStyle=accent;c.lineWidth=2.5;c.globalAlpha=.62+energy*.28;c.stroke();
  c.restore();

  // 2. Cross-gutter CRT current plate bleeding past top-left trim into P26.
  c.save();
  steppedFrame(plateLeft,plateTop,plateW,plateH,16);
  c.clip();
  image(c,assets,chapterVisuals[3].asset,-260,-70,1620,1260,Math.min(1,a+.18+ambPulse*.12));
  fragment(c,assets,'shell-current',30,55,980,555,left.ink,Math.min(1,a+.32+ambPulse*.22));
  // Subtle CRT phosphor horizontal scanlines inside the image plate only.
  c.fillStyle=left.bg;c.globalAlpha=.22;
  for(let sy=0;sy<plateH;sy+=6)c.fillRect(plateLeft,plateTop+sy,plateW,2);
  // Slow CRT refresh scan band (bright during boot power-on, ultra-subtle during ambient cycle).
  if(crtScanProg>=0){
   const bandY=plateTop+crtScanProg*(plateH+60)-30;
   const isBoot=t<1.1;
   const bandH=isBoot?44:28;
   const g=c.createLinearGradient(0,bandY-bandH/2,0,bandY+bandH/2);
   const peak=isBoot?.32*(1-.4*crtScanProg):.09;
   g.addColorStop(0,'rgba(203,233,184,0)');
   g.addColorStop(.5,`rgba(203,233,184,${peak.toFixed(3)})`);
   g.addColorStop(1,'rgba(203,233,184,0)');
   c.fillStyle=g;c.fillRect(plateLeft,bandY-bandH/2,plateW,bandH);
   if(isBoot){c.fillStyle=left.ink;c.globalAlpha=.42*(1-crtScanProg);c.fillRect(plateLeft,bandY,plateW,2);}
  }
  // Brief phosphor slice flash during power-on surge or ambient spine pulse.
  if(energy>.05){
   c.fillStyle=left.ink;c.globalAlpha=.14*energy;
   c.fillRect(plateLeft,plateTop+210,plateW,14);
   c.fillRect(plateLeft,plateTop+455,plateW,8);
  }
  c.restore();

  // Crisp stepped mint CRT bezel outline + stepped pixel corner accents.
  c.save();
  steppedFrame(plateLeft,plateTop,plateW,plateH,16);
  c.strokeStyle=left.ink;c.lineWidth=2.5;c.globalAlpha=.82+ambPulse*.18;c.stroke();
  c.fillStyle=left.ink;c.globalAlpha=.9;
  c.fillRect(plateLeft+plateW-16,plateTop+plateH-16,16,16);
  c.fillStyle=accent;
  c.fillRect(plateLeft+plateW,plateTop+plateH,10,10);
  c.restore();

  // 3. Cross-gutter low-voltage oscilloscope / EKG trace (draws left-to-right on enter, pulses every 4.5s).
  c.save();
  const waveY=686;
  const pts:[number,number][]=[
   [0,waveY],[180,waveY],[210,waveY],[224,waveY-16],[238,waveY+26],[252,waveY-34],[266,waveY+14],[282,waveY],
   [540,waveY],[560,waveY-10],[574,waveY+12],[590,waveY],[780,waveY],[802,waveY-28],[818,waveY+36],[834,waveY-44],[850,waveY+18],[872,waveY],
   [945,waveY],[965,waveY-18],[980,waveY+18],[1000,waveY]
  ];
  // Interpolate exact (x, y) along the oscilloscope polyline for any x in [0, 1000].
  const waveAtX=(x:number):number=>{
   for(let i=1;i<pts.length;i++){
    if(x<=pts[i][0]){
     const [x0,y0]=pts[i-1],[x1,y1]=pts[i];
     return y0+(y1-y0)*((x-x0)/Math.max(1,x1-x0));
    }
   }
   return waveY;
  };
  const drawLimitX=sweepProg*1000;
  c.save();
  c.beginPath();c.rect(0,waveY-58,drawLimitX+2,116);c.clip();
  c.strokeStyle=left.ink;c.lineWidth=1.6+ambPulse*.5;c.globalAlpha=.46+energy*.44;
  c.beginPath();
  pts.forEach(([px,py],i)=>i?c.lineTo(px,py):c.moveTo(px,py));
  c.stroke();
  c.restore();
  // Glowing leading spark during initial sweep OR ambient low-voltage heartbeat dot.
  const sparkX=sweepProg<1?drawLimitX:(ambDot>=0?ambDot*1018:-1);
  if(sparkX>=0&&sparkX<=1018){
   const sy=waveAtX(Math.min(1000,sparkX));
   const fadeEnd=sparkX>985?Math.max(0,(1018-sparkX)/33):1;
   c.save();
   c.fillStyle=left.ink;c.globalAlpha=.28*fadeEnd;
   c.fillRect(sparkX-11,sy-11,22,22);
   c.globalAlpha=.96*fadeEnd;
   c.fillRect(sparkX-4,sy-4,8,8);
   c.restore();
  }
  // Fractured stepped signal continuation on P26 (flickers in when sweep hits breakdown at x=1000).
  const breakVis=state.reduced?1:Math.max(0,Math.min(1,(t-.95)/.35));
  const breakFlicker=ambDot>.92?(.35+.65*Math.abs(Math.sin(t*50))):1;
  if(breakVis>0){
   c.strokeStyle=accent;c.lineWidth=1.8;c.globalAlpha=(.58+energy*.35)*breakVis*breakFlicker;
   c.setLineDash([14,8,4,8]);
   c.beginPath();c.moveTo(1015,waveY);c.lineTo(1015+355*breakVis,waveY);c.stroke();
   c.setLineDash([]);
  }
  // Fine vertical calibration hairlines behind the right display collage.
  c.strokeStyle=accent;c.lineWidth=1;c.globalAlpha=.24+energy*.20;
  c.beginPath();
  c.moveTo(1165,0);c.lineTo(1165,712);
  c.moveTo(1485,0);c.lineTo(1485,712);
  c.moveTo(900,315);c.lineTo(1800,315);
  c.stroke();
  c.restore();

  // 4. Monumental, exaggerated independent art-zine display typography: 簡単に僕らを表せないように
  // Top-right giant 「僕」 bleeding off the top edge with stepped pixel rim + horizontal scanline glitch.
  const bokuShift=surge*10+bootJitter*14+ambJitter*6;
  pixelRim(c,'僕',1345,-34,348,DELA,accent);
  glitchType(c,'僕',1345,-34,`348px ${DELA}`,left.ink,accent,370,[
   [0,.36,0],
   [.36,.52,-14-bokuShift],
   [.52,.72,10+bokuShift*.85],
   [.72,1,0],
  ]);

  // Monumental 「簡」 bleeding boldly off the top edge, overlapping the CRT plate's right edge.
  displayType(c,'簡',948+bootJitter*4,-32,`266px ${DELA}`,{stroke:accent,lineWidth:3,fill:false,alpha:.72+energy*.2});
  displayType(c,'簡',936,-40,`266px ${DELA}`,{color:left.ink});

  // High-contrast solid lavender reverse-print stamp for 「単」.
  c.save();
  c.fillStyle=accent;c.globalAlpha=.96;
  c.fillRect(1182,42,148,148);
  c.strokeStyle=left.ink;c.lineWidth=2;c.strokeRect(1188,48,136,136);
  c.restore();
  displayType(c,'単',1194,48,`124px ${SHIP}`,{color:left.bg});

  // Sharp micro-kana sparks tucked into joints.
  displayType(c,'に',1238,202,`74px ${KAI}`,{color:left.ink});
  displayType(c,'ら',1700,206,`92px ${SHIP}`,{color:left.ink});

  // Cross-gutter centerpiece: 「表」 on a stark phosphor-mint reverse-print slab splitting P25 & P26!
  const slabX=810,slabY=258,slabW=288,slabH=282;
  const hyouShear=snapRem*18+surge*7+ambJitter*3.5;
  c.save();
  c.fillStyle=accent;c.globalAlpha=.92;
  c.fillRect(slabX-12-snapRem*6,slabY+12,slabW,slabH);
  c.fillStyle=left.ink;c.globalAlpha=.98;
  c.fillRect(slabX,slabY,slabW,slabH);
  // Horizontal fault-line slicing 「表」 cleanly into upper & lower shifted halves.
  const faultY=slabY+146;
  c.beginPath();c.rect(slabX,slabY,slabW,faultY-slabY);c.clip();
  displayType(c,'表',slabX+18-(6+hyouShear),slabY+16,`256px ${SHIP}`,{color:left.bg});
  c.restore();
  c.save();
  c.beginPath();c.rect(slabX,faultY,slabW,slabH-(faultY-slabY));c.clip();
  displayType(c,'表',slabX+18+(8+hyouShear),slabY+16,`256px ${SHIP}`,{color:left.bg});
  c.restore();
  // Razor cut line across the slab.
  c.save();c.fillStyle=left.bg;c.fillRect(slabX-12,faultY-2,slabW+24,4);c.restore();

  // 「を」 bridging left CRT plate into the cross-gutter 「表」 slab.
  c.save();c.fillStyle=left.bg;c.globalAlpha=.92;c.fillRect(674,394,104,108);c.strokeStyle=left.ink;c.lineWidth=2;c.strokeRect(674,394,104,108);c.restore();
  displayType(c,'を',682,398,`92px ${KAI}`,{color:left.ink});

  // Right-side cascading 「せ」「な」「い」 with CRT scanline box and right-edge bleed.
  displayType(c,'せ',1140,342,`158px ${DELA}`,{color:left.ink,angle:-3});
  // 「な」 inside a crisp hollow phosphor-outlined CRT scanline cell.
  c.save();
  c.fillStyle=accent;c.globalAlpha=.94;c.fillRect(1335,342,162,158);
  c.fillStyle=left.bg;c.globalAlpha=.22;
  for(let sy=346;sy<500;sy+=6)c.fillRect(1335,sy,162,2);
  c.strokeStyle=left.ink;c.lineWidth=2.5;c.globalAlpha=.9;c.strokeRect(1335,342,162,158);
  c.restore();
  displayType(c,'な',1356,352,`128px ${ZEN}`,{color:left.bg});
  // Giant 「い」 bleeding boldly off the right trim edge!
  displayType(c,'い',1602+bootJitter*4,310,`262px ${KAI}`,{stroke:left.ink,lineWidth:2.5,fill:false,alpha:.62});
  displayType(c,'い',1588,302,`262px ${KAI}`,{color:accent});

  // Lower-right rhythmic lockup 「よ」「う」「に」 anchoring above the English passage.
  c.save();
  c.fillStyle=left.ink;c.globalAlpha=.95;c.fillRect(1088,548,142,126);
  c.restore();
  displayType(c,'よ',1106,554,`108px ${DELA}`,{color:left.bg});
  displayType(c,'う',1262,530,`154px ${SHIP}`,{color:accent,angle:4});
  displayType(c,'に',1448+ambJitter*2,518,`196px ${DELA}`,{stroke:accent,lineWidth:2.5,fill:false,alpha:.68});
  displayType(c,'に',1438,510,`196px ${DELA}`,{color:left.ink});

  // 5. Lower-spread independent art-zine editorial architecture (breaks the plain two-column feel).
  const leftBody=body.find(p=>p.x<W),rightBody=body.find(p=>p.x>=W);
  const footSlide=snapRem*12;

  // 5a. Monumental vertical 「お口直しを」 risograph/misregistration column filling P25's right margin & bleeding bottom.
  c.save();
  // Stepped vertical pixel rail beside the column.
  c.fillStyle=accent;c.globalAlpha=.34+energy*.24;
  c.fillRect(674,734,8,506);
  let railIdx=0;
  for(let py=748;py<1225;py+=38){
   const lit=ambPulse>.25&&railIdx===6;
   c.fillStyle=lit||py%76===0?left.ink:accent;
   c.globalAlpha=lit?1:(py%76===0?.65:.42)*intro;
   c.fillRect(664,py,lit?14:10,10);
   railIdx++;
  }
  // Double-registered vertical 「お口直しを」 bleeding past the bottom trim edge.
  verticalDisplay(c,'お口直しを',716+energy*4+footSlide,730,108,SHIP,{stroke:accent,lineWidth:2.4,fill:false,alpha:.76+energy*.2,step:103});
  verticalDisplay(c,'お口直しを',708,724,108,SHIP,{color:left.ink,alpha:.28+energy*.16,step:103});
  // Horizontal fault slash cutting across the vertical column in rhythm with 「表」.
  c.fillStyle=left.ink;c.globalAlpha=.55+ambPulse*.35;c.fillRect(674,974,186,2);
  c.fillStyle=ambPulse>.3?left.ink:accent;c.globalAlpha=.85;c.fillRect(828,966,18,18);
  c.restore();

  // 5b. Structural margin rules that fracture at the lyrical turning point (lines 7-8 / lines 6-7).
  if(leftBody){
   const lineH=leftBody.size*leftBody.leading;
   const turnY=leftBody.y+lineH*6;
   c.save();
   c.fillStyle=accent;c.globalAlpha=.72;c.fillRect(46,leftBody.y+6,3,turnY-leftBody.y-14);
   c.fillStyle=left.ink;c.globalAlpha=.88;c.fillRect(42,leftBody.y+6,11,3);
   c.fillStyle=left.ink;c.globalAlpha=.92;
   c.fillRect(42,turnY+10,12,12);
   c.fillStyle=accent;c.globalAlpha=.95;
   c.fillRect(48,turnY+22,8,8);
   const lastY=leftBody.y+lineH*7;
   c.fillStyle=accent;c.fillRect(40,lastY+10,16,16);
   c.fillStyle=left.ink;c.fillRect(48,lastY+18,8,8);
   c.restore();
  }
  if(rightBody){
   const lineH=rightBody.size*rightBody.leading;
   const turnY=rightBody.y+lineH*5;
   c.save();
   c.fillStyle=accent;c.globalAlpha=.72;c.fillRect(934,rightBody.y+8,3,turnY-rightBody.y-16);
   c.fillStyle=left.ink;c.globalAlpha=.88;c.fillRect(930,rightBody.y+8,11,3);
   c.fillStyle=left.ink;c.globalAlpha=.92;
   c.fillRect(930,turnY+12,12,12);
   c.fillStyle=accent;c.globalAlpha=.95;
   c.fillRect(936,turnY+24,8,8);
   const lastY=rightBody.y+lineH*6;
   c.fillStyle=accent;c.fillRect(928,lastY+12,16,16);
   c.fillStyle=left.ink;c.fillRect(936,lastY+20,8,8);
   c.restore();
  }

  // 5c. P26 lower-edge monumental bleeding print: "A CHANGE OF TASTE" + CRT stepped ruler.
  c.save();
  c.strokeStyle=accent;c.lineWidth=1.4;c.globalAlpha=.55;
  c.beginPath();c.moveTo(965,1124);c.lineTo(1685,1124);c.stroke();
  let tickIdx=0;
  for(let tx=965;tx<=1685;tx+=48){
   const lit=ambPulse>.25&&tickIdx===7;
   c.fillStyle=lit||tx%96===0?left.ink:accent;
   c.globalAlpha=lit?1:(tx%96===0?.75:.45)*intro;
   c.fillRect(tx,1118,tx%96===0?10:4,6);
   tickIdx++;
  }
  // Oversized condensed display ghost bleeding past bottom trim (strictly clear of page number 26).
  displayType(c,'A CHANGE OF TASTE',964+energy*5+footSlide,1152,`92px ${ANTON}`,{stroke:accent,lineWidth:2.2,fill:false,alpha:.74+energy*.2,tracking:'1.5px',scaleX:.92});
  c.beginPath();c.rect(955,1144,725,96);c.clip();
  displayType(c,'A CHANGE OF TASTE',958,1148,`92px ${ANTON}`,{color:left.ink,alpha:.30+energy*.16,tracking:'1.5px',scaleX:.92});
  c.fillStyle=left.bg;c.globalAlpha=.42;
  for(let sy=1148;sy<1240;sy+=6)c.fillRect(955,sy,725,2);
  c.restore();
  break;}
 case 9: {
  const jacket=assets['gusare-jacket'];
  const activeCell=state.companionCell??-1;
  const rev=state.companionReveal??0;
  const e=activeCell>=0&&rev>.002?rev*rev*(3-2*rev):0;
  const partner=activeCell>=0?COMPANION_PAIR[activeCell]:-1;
  const paired=new Set(e>0?[activeCell,partner]:[]);
  // Match the poster's image field: three small grid columns, a quiet inset,
  // a large upper panel and two lower panels. One source plate holds the subject.
  c.save();c.beginPath();
  for(let row=0;row<3;row++)for(let col=0;col<3;col++)if(row!==0||col!==0)c.rect(530+col*100,80+row*100,68,68);
  c.rect(830,80,900,560);c.rect(525,375,275,265);
  c.rect(525,670,575,505);c.rect(1130,670,600,505);c.clip();
  c.drawImage(jacket,0,0,jacket.width,jacket.width*1095/1205,525,80,1205,1095);
  applyJacketOffsetPrint(c,525,80,1205,1095);
  if(e>0){c.fillStyle=`rgba(255,253,249,${(.38*e).toFixed(3)})`;c.fillRect(520,75,1220,1110);}
  c.restore();
  // A single hinge crop joins the quiet-companionship introduction to the jacket.
  c.save();c.beginPath();c.rect(530,80,68,68);c.clip();
  const hinge=assets[chapterVisuals[4].separatorAsset];
  c.globalAlpha=.8*(1-.35*e*(paired.has(0)?0:1));c.drawImage(hinge,hinge.width*.50,hinge.height*.15,hinge.width*.25,hinge.height*.25,530,80,68,68);
  fragment(c,assets,'shell-contact',530,80,68,68,left.ink,.9);c.restore();
  // Paired "二人ぼっち" cyanotype reveal when resting deliberately on any small grid cell.
  if(e>0){
   const cellRect=(idx:number)=>({x:530+(idx%3)*100,y:80+Math.floor(idx/3)*100});
   for(const idx of [activeCell,partner]){
    const {x:cx,y:cy}=cellRect(idx),primary=idx===activeCell;
    const panX=(primary?12:-12)*e,panY=(primary?-7:7)*e;
    c.save();c.beginPath();c.rect(cx,cy,68,68);c.clip();
    if(idx===0){
     c.fillStyle='#fffdf9';c.fillRect(cx,cy,68,68);
     c.globalAlpha=.9;c.drawImage(hinge,hinge.width*.50,hinge.height*.15,hinge.width*.25,hinge.height*.25,cx+panX*.5,cy+panY*.5,68,68);
     fragment(c,assets,'shell-contact',cx,cy,68,68,left.ink,1);
    }else{
     c.drawImage(jacket,0,0,jacket.width,jacket.width*1095/1205,525+panX,80+panY,1205,1095);
    }
    c.globalCompositeOperation='color';c.fillStyle=left.ink;c.globalAlpha=.72*e;c.fillRect(cx,cy,68,68);
    c.globalCompositeOperation='source-over';
    c.fillStyle=`rgba(36,101,173,${(.18*e).toFixed(3)})`;c.fillRect(cx,cy,68,68);
    c.restore();
    // Crisp registration frame around each paired cell
    c.save();c.strokeStyle=left.ink;c.globalAlpha=.92*e;c.lineWidth=primary?2.4:1.7;
    c.strokeRect(cx-6,cy-6,80,80);
    c.fillStyle=left.ink;c.font=`13px ${MONO}`;
    c.fillText(primary?'01':'02',cx-6,cy-22);
    c.restore();
   }
   // Orthogonal hairline connector through the white gutter joining the paired cells
   const a=cellRect(activeCell),b=cellRect(partner);
   const ax=a.x+34,ay=a.y+34,bx=b.x+34,by=b.y+34;
   const midX=ax===bx?ax-48:(ax+bx)/2;
   c.save();c.strokeStyle=left.ink;c.fillStyle=left.ink;c.globalAlpha=.78*e;c.lineWidth=1.4;
   c.setLineDash([4,4]);
   c.beginPath();c.moveTo(ax,ay);c.lineTo(midX,ay);c.lineTo(midX,by);c.lineTo(bx,by);c.stroke();
   c.setLineDash([]);
   for(const [px,py] of [[ax,ay],[bx,by]]){c.beginPath();c.arc(px,py,3.2,0,Math.PI*2);c.fill();}
   c.restore();
  }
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
  c.save();if(e>0){c.shadowColor=left.ink;c.shadowBlur=18*e;}
  vertical(c,'すぐ二人ぼっち',1690,165,38,JP,'#fffdf9');
  print('Loneliness feels comfortable.',1115,565,43,BODY,'#fffdf9');
  print('Soon, just the two of us,',535,678,73,BODY,'#fffdf9');
  print('alone together.',650,785,91,BODY,'#fffdf9');
  c.restore();
  vertical(c,'ろんり',535,845,100,JP,'#fffdf9');
  vertical(c,'ねす',660,952,100,JP,'#fffdf9');
  vertical(c,'ろんりねす',750,405,38,JP,'#fffdf9');
  break;}
 case 11:{
  // Epilogue — よもすがら (形藻土 / Keisoudo):
  // Bespoke oversized hand-drawn 12-circle specimen mandala with sparse seamless relic cutouts,
  // quiet empty rings, pastel mineral powder washes, and rosy-terracotta sunlit edge patina.
  const accent=page.accent??'#b34237';
  const cx=990,cy=625,ringR=495,cellR=112;

  // 1. Jacket's signature rosy-terracotta sunlit edge patina along outer spread borders
  c.save();
  const topPatina=c.createLinearGradient(0,0,0,190);
  topPatina.addColorStop(0,'rgba(182,102,96,0.22)');topPatina.addColorStop(1,'rgba(182,102,96,0)');
  c.fillStyle=topPatina;c.fillRect(0,0,1800,190);
  const botPatina=c.createLinearGradient(0,1240,0,1040);
  botPatina.addColorStop(0,'rgba(182,102,96,0.20)');botPatina.addColorStop(1,'rgba(182,102,96,0)');
  c.fillStyle=botPatina;c.fillRect(0,1040,1800,200);
  const leftPatina=c.createLinearGradient(0,0,210,0);
  leftPatina.addColorStop(0,'rgba(182,102,96,0.24)');leftPatina.addColorStop(1,'rgba(182,102,96,0)');
  c.fillStyle=leftPatina;c.fillRect(0,0,210,1240);
  const rightPatina=c.createLinearGradient(1800,0,1590,0);
  rightPatina.addColorStop(0,'rgba(182,102,96,0.24)');rightPatina.addColorStop(1,'rgba(182,102,96,0)');
  c.fillStyle=rightPatina;c.fillRect(1590,0,210,1240);

  // 2. Soft pastel mineral-pigment powder washes inside the mandala (blush, ochre, lilac dust)
  const washes:[number,number,number,string][]=[
   [cx-90,cy-110,270,'rgba(218,144,148,0.16)'],
   [cx+115,cy-75,260,'rgba(224,186,104,0.16)'],
   [cx-40,cy+125,290,'rgba(212,158,132,0.14)'],
   [cx+95,cy+110,240,'rgba(178,154,196,0.12)'],
  ];
  for(const [wx,wy,wr,col] of washes){
   const wg=c.createRadialGradient(wx,wy,0,wx,wy,wr);
   wg.addColorStop(0,col);wg.addColorStop(1,'rgba(0,0,0,0)');
   c.fillStyle=wg;c.fillRect(wx-wr,wy-wr,wr*2,wr*2);
  }
  c.restore();

  // 3. Hand-drawn Keisoudo terracotta inner geometric grid (square, concentric circles & 12 spokes)
  c.save();
  const sq=340;
  c.strokeStyle=accent;c.globalAlpha=.26;c.lineWidth=1.05;
  c.strokeRect(cx-sq,cy-sq,sq*2,sq*2);
  c.globalAlpha=.16;c.lineWidth=.9;
  c.beginPath();
  c.moveTo(cx,cy-sq-26);c.lineTo(cx,cy+sq+26);
  c.moveTo(cx-sq-26,cy);c.lineTo(cx+sq+26,cy);
  for(let i=0;i<12;i++){
   const ang=-Math.PI/2+i*(Math.PI/6);
   c.moveTo(cx+Math.cos(ang)*94,cy+Math.sin(ang)*94);
   c.lineTo(cx+Math.cos(ang)*(ringR-cellR),cy+Math.sin(ang)*(ringR-cellR));
  }
  c.stroke();
  c.restore();

  sketchCircle(c,cx,cy,168,101,accent,.24,1.0);
  sketchCircle(c,cx,cy,268,202,accent,.20,0.95);
  sketchCircle(c,cx,cy,372,303,accent,.26,1.05);

  // Subtle polygon linking the 12 specimen circle centers
  c.save();
  c.strokeStyle=page.ink;c.globalAlpha=.14;c.lineWidth=.9;
  c.beginPath();
  for(let i=0;i<12;i++){
   const ang=-Math.PI/2+i*(Math.PI/6);
   const px=cx+Math.cos(ang)*ringR,py=cy+Math.sin(ang)*ringR;
   if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
  }
  c.closePath();c.stroke();
  c.restore();

  // 4. Twelve hand-drawn outer specimen circles — mostly quiet & empty, with 4 sparse
  //    seamless relic cutouts from 形藻土 and CARAPACE's own shell in circle #8.
  const relics:Record<number,{key:string;sx:number;sy:number;sr:number;drawSize:number;label?:string}>={
   1:{key:'berries',sx:0.664,sy:0.205,sr:0.068,drawSize:164,label:'01'},
   2:{key:'beetle',sx:0.793,sy:0.326,sr:0.060,drawSize:152},
   5:{key:'mineral',sx:0.842,sy:0.498,sr:0.052,drawSize:132,label:'05'},
   7:{key:'bird',sx:0.342,sy:0.798,sr:0.056,drawSize:146},
  };
  for(let i=0;i<12;i++){
   const ang=-Math.PI/2+i*(Math.PI/6);
   const px=cx+Math.cos(ang)*ringR,py=cy+Math.sin(ang)*ringR;
   // Keep upper-left circles near P33's reading passage extra delicate
   const nearReading=i===10||i===11;
   sketchCircle(c,px,py,cellR,400+i*37,page.ink,nearReading?.18:.42,nearReading?.85:1.05);

   const relic=relics[i];
   if(relic){
    const img=getKeisoudoSpecimen(assets,relic.key,relic.sx,relic.sy,relic.sr);
    c.save();
    c.globalCompositeOperation='multiply';
    c.globalAlpha=.94;
    c.drawImage(img,px-relic.drawSize/2,py-relic.drawSize/2,relic.drawSize,relic.drawSize);
    c.restore();
    if(relic.label){
     displayType(c,relic.label,px-cellR-16,py-cellR+6,`15px ${MONO}`,{color:accent,alpha:.85,tracking:'2px'});
    }
   }
   if(i===8){
    // Book's own CARAPACE shell nestled directly inside circle #8 as specimen 00
    displayType(c,'00',px-cellR-10,py-cellR+10,`15px ${MONO}`,{color:accent,alpha:.86,tracking:'2px'});
    inkImage(c,assets,'shell',px-86,py-56,172,114,'#6b4335',.62);
   }
  }

  // 5. Central golden crescent moon extracted cleanly from 形藻土
  const moon=getKeisoudoSpecimen(assets,'moon',0.506,0.508,0.082);
  c.save();
  c.globalCompositeOperation='multiply';
  c.globalAlpha=.96;
  c.drawImage(moon,cx-92,cy-92,184,184);
  c.restore();

  // 6. Complete Japanese passage in calm upper-left native paper space
  c.save();
  c.fillStyle=page.ink;
  paragraph(c,left.text,92,165,640,48,SHIP,1.68);
  c.restore();

  // 7. Continuous full-bleed cross-gutter horizon walk-line in Keisoudo terracotta-crimson
  c.save();c.strokeStyle=accent;c.globalAlpha=.56;c.lineWidth=1.15;
  c.beginPath();c.moveTo(92,712);c.lineTo(1800,712);c.stroke();
  for(const tx of [92,402,712,1022,1332,1642]){c.beginPath();c.moveTo(tx,704);c.lineTo(tx,720);c.stroke();}
  c.restore();

  // 8. Micro whispered horizon index in terracotta-crimson
  c.save();
  c.shadowColor='rgba(239,230,216,0.92)';c.shadowBlur=10;
  displayType(c,'00 / END OF SHELL   —   散歩へ ゆこうよ',1022,680,`17px ${MONO}`,{color:'#9a2f26',alpha:.96,tracking:'3px'});
  c.restore();

  // 9. Monumental poetic finale on P34 floating cleanly over airy empty rings
  c.save();
  c.shadowColor='rgba(239,230,216,0.84)';c.shadowBlur=14;
  displayType(c,'Let us go',992,482,`italic 700 178px ${PLAY}`,{color:page.ink,tracking:'-4px'});
  displayType(c,'for a walk.',1048,734,`italic 400 184px ${BODY}`,{color:page.ink,tracking:'2px'});
  c.restore();
  break;}
 case 12:
  c.translate(offset,0);paintClosingCollage(c,page,state.collageSong??-1,state.collageReveal??0);break;
 }
 if(page.chapterOpening&&spread===9){
  const ch=chapters[page.chapterNumber!-1];
  c.save();c.fillStyle=page.ink;c.font=`104px ${BODY}`;
  c.fillText(String(ch.number).padStart(2,'0'),65,110);
  c.font=`38px ${BODY}`;
  const words=ch.label.split(' ');
  c.fillText(words.slice(0,-1).join(' '),215,123);
  c.fillText(words.at(-1)!,215,170);
  c.font=`32px ${JP}`;c.fillText(ch.name,65,225);c.restore();
 }
 printPassages(c,body);
 c.restore();if(page.kind!=='gallery')pageNumber(c,page);
 applyPrintCraft(c,page);
 return body.filter(p=>Math.floor(p.x/W)===offset/W).map(p=>({page:page.id,role:spread===9||spread===11?'translation' as const:page.lang==='ja'?'excerpt' as const:'translation' as const,size:p.size,x:p.x-offset,y:p.y,width:p.width,bottom:p.y+p.height}));
}
export function buildPageCraft(page:Page,assets:Assets){
 if(page.kind==='cover'||page.kind==='back')return undefined;
 return buildSpreadMaterialCraft(page,assets);
}
export function pageTexture(page:Page,assets:Assets,skipCraft=false){
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const seep=page.originalId===13||page.originalId===14;
 let embossMap:THREE.DataTexture|undefined;
 let craftMap:THREE.DataTexture|undefined;
 let foilColor:string|undefined;
 let foilHolo=0;
 let craftPending=false;
 if(page.kind==='cover'||page.kind==='back'){
  const c=canvas.getContext('2d')!;c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.clearRect(0,0,W,H);c.textBaseline='top';c.fillStyle=page.bg;c.fillRect(0,0,W,H);c.fillStyle=page.ink;
  embossMap=paintCover(c,page.kind==='back',assets);
 }else{
  paint(page,canvas,assets,{time:0,approach:0,reduced:seep});
  if(skipCraft){
   craftPending=true;
  }else{
   const spreadCraft=buildSpreadMaterialCraft(page,assets);
   if(spreadCraft){
    embossMap=spreadCraft.embossMap;
    craftMap=spreadCraft.craftMap;
    foilColor=spreadCraft.foilColor;
    foilHolo=spreadCraft.foilHolo??0;
   }
  }
 }
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
 let lampOff:THREE.CanvasTexture|undefined;
 if(seep){
  const off=document.createElement('canvas');off.width=W;off.height=H;
  const leftId=page.originalId===13?page.id:page.id-1;
  paintSeepSpread(page,off,allPages[leftId],allPages[leftId+1],0);
  applyPrintCraft(off.getContext('2d')!,page);
  lampOff=new THREE.CanvasTexture(off);lampOff.colorSpace=texture.colorSpace;lampOff.anisotropy=texture.anisotropy;
 }
 return {canvas,texture,lampOff,embossMap,craftMap,foilColor,foilHolo,craftPending};
}
