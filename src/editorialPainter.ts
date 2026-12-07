import {chapters,type Page as BookPage,type TextBlock,type Layout} from './content';
import {chapterVisuals} from './chapterVisuals';
export type EditorialPage=BookPage & {layout:Layout;blocks:TextBlock[];chapterNumber:number};
type Page=EditorialPage;
export const W=900,H=1240;
export type PaintState={time:number; approach:number; reduced:boolean};
type Assets=Record<string,HTMLImageElement>;
let outline='#183b35';
const JP='"Noto Serif JP", serif',KAI='Kaisei, serif',SHIP='Shippori, serif',ZEN='"Zen Old", serif',EN='Bodoni, serif',BODY='Cormorant, serif',MONO='Paper, monospace';
function text(c:CanvasRenderingContext2D,t:string,x:number,y:number,size:number,font=EN,color?:string,angle=0){c.save();if(color)c.fillStyle=color;c.translate(x,y);c.rotate(angle);c.font=`${size}px ${font}`;if(size>=65){c.strokeStyle=outline;c.lineWidth=Math.max(1.5,size*.022);c.lineJoin='round';c.strokeText(t,0,0);}c.fillText(t,0,0);c.restore();}
export function paragraph(c:CanvasRenderingContext2D,t:string,x:number,y:number,width:number,size:number,font=BODY,leading=1.35){
 c.save();c.font=`${size}px ${font}`;let yy=y;
 const print=(line:string)=>c.fillText(line,x,yy);
 for(const p of t.split('\n')){const tokens=/[\u3040-\u30ff]/.test(p)?[...p]:p.match(/\S+\s*|\s+/g)??[''];let line='';
  for(const token of tokens){if(c.measureText(line+token).width>width&&line&&!/[、。！？）」』]/.test(token)){print(line.trimEnd());yy+=size*leading;line=token.trimStart();}else line+=token;}
  print(line.trimEnd());yy+=size*leading;
 }c.restore();return yy;
}
/** Upright Japanese glyphs; long sound marks and brackets rotate as in tategaki. */
function vertical(c:CanvasRenderingContext2D,t:string,x:number,y:number,size:number,font=JP,color?:string){c.save();if(color)c.fillStyle=color;c.font=`${size}px ${font}`;for(const ch of t){if('ー―（）「」『』'.includes(ch)){c.save();c.translate(x+size*.5,y+size*.5);c.rotate(Math.PI/2);c.fillText(ch,-size*.5,-size*.5);c.restore();}else if('、。'.includes(ch)){c.fillText(ch,x+size*.5,y-size*.25);}else c.fillText(ch,x,y);y+=size*1.06;}c.restore();}
function pageNumber(c:CanvasRenderingContext2D,p:Page){text(c,String(p.id).padStart(2,'0'),p.id%2?42:W-70,H-47,18,MONO,p.ink);}
export type PrintedRegion={page:number;role:TextBlock['role'];size:number;x:number;y:number;width:number;bottom:number};
let regions:PrintedRegion[]=[];
function measure(c:CanvasRenderingContext2D,t:string,width:number,size:number,font=BODY,leading=1.45){
 c.save();c.globalAlpha=0;const height=paragraph(c,t,0,0,width,size,font,leading);c.restore();return height;
}
function block(c:CanvasRenderingContext2D,p:Page,b:TextBlock,x:number,y:number,width:number,size=36,leading=1.45){
 const font=b.lang==='ja'?JP:BODY;
 c.fillStyle=p.ink;const height=measure(c,b.text,width,size,font,leading);
 if(y+height>H-78)throw new Error(`Printed passage overflows page ${p.id}: ${y+height}`);
 paragraph(c,b.text,x,y,width,size,font,leading);
 regions.push({page:p.id,role:b.role,size,x,y,width,bottom:y+height});return y+height;
}
function rule(c:CanvasRenderingContext2D,p:Page,x:number,y:number,width:number){c.save();c.strokeStyle=p.ink;c.globalAlpha=.35;c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x+width,y);c.stroke();c.restore();}
function pair(c:CanvasRenderingContext2D,p:Page,x:number,y:number,width:number,size=38){
 for(const b of p.blocks){y=block(c,p,b,x,y,width,b.lang==='ja'?size:size+1)+32;if(b.role==='translation')y+=25;}return y;
}
function original(c:CanvasRenderingContext2D,p:Page){
 const isLeft=!!(p.id%2),mode=p.layout;
 const b=p.blocks.find(b=>b.role==='original');if(!b)return;
 const parts=b.text.split('\n\n');
 const size=mode==='reading-companions'?36:mode==='reading-motion'||(mode==='reading-thunder'&&isLeft)?40:38;
 const widths=mode==='reading-shell'?[616,616,616]:mode==='reading-companions'?[660,660,660]:mode==='reading-roots'&&isLeft?[550,550,550]:mode==='reading-motion'?[710,610,610]:[660,660,660];
 const xs=mode==='reading-shell'?[142,142,142]:mode==='reading-companions'?[115,115,115]:mode==='reading-motion'?[80,180,180]:mode==='reading-thunder'?[80,130,130]:mode==='reading-roots'?[95,130,130]:[80,80,80];
 let y=isLeft?(mode==='reading-shell'?390:mode==='reading-roots'?360:mode==='reading-thunder'?330:360):(mode==='reading-shell'?330:mode==='reading-companions'?265:255);
 const total=parts.reduce((sum,t,i)=>sum+measure(c,t,widths[i],size,BODY,1.45),0)+(parts.length-1)*32;
 if(y+total>H-90)throw new Error(`Reflection needs editorial shortening on page ${p.id}`);
 parts.forEach((t,i)=>{y=block(c,p,{...b,text:t},xs[i],y,widths[i],size,1.45)+32;});
 for(const extra of p.blocks.filter(b=>b.role!=='original'))block(c,p,extra,xs[0],Math.max(y+70,860),widths[0],38);
}
function separatorArtwork(c:CanvasRenderingContext2D,p:Page,assets:Assets){
 const image=assets[chapterVisuals[p.chapterNumber-1].separatorAsset];if(!image)return;
 const scale=Math.min(W*2/image.width,H/image.height),offset=p.id%2?0:W;
 // Only the physical page trims this unframed illustration.
 c.save();
 c.globalAlpha=[.78,.64,.54,.6,.62][p.chapterNumber-1];
 if(p.chapterNumber===3){
  // Keep two complete root fragments on their own pages, without severing a
  // chain at the spine or sending the right fragment through the cue.
  if(p.id%2){const sy=image.height*.6,sw=image.width*.35,sh=image.height-sy,fit=445/sh;c.drawImage(image,0,sy,sw,sh,-50,H-523,sw*fit,445);}
  else {const sx=image.width*.25,sw=image.width-sx,fit=445/image.height,dx=W-sw*fit-25;
   // Isolate the upper root group through the transparent gap, retaining its
   // leftmost tips without importing a clipped tip from the lower-left group.
   c.save();c.beginPath();
   [[sx,0],[image.width,0],[image.width,image.height],[900,image.height],[sx,560]].forEach(([x,y],i)=>{const xx=dx+(x-sx)*fit,yy=145+y*fit;if(i)c.lineTo(xx,yy);else c.moveTo(xx,yy);});
   c.closePath();c.clip();c.drawImage(image,sx,0,sw,image.height,dx,145,sw*fit,445);c.restore();
  }
 }else c.drawImage(image,-offset,(H-image.height*scale)/2,image.width*scale,image.height*scale);
 c.restore();

}
// One substantial chapter mark per spread, with chapter-specific type rhythm.
function chapterMark(c:CanvasRenderingContext2D,p:Page){
 const ch=chapters[p.chapterNumber-1];
 const fonts=[EN,BODY,BODY,MONO,BODY],sizes=[68,78,76,62,70];
 c.save();c.fillStyle=p.ink;c.font=`144px ${ch.number===4?MONO:EN}`;
 c.fillText(String(ch.number).padStart(2,'0'),80,65);
 c.font=`${sizes[ch.number-1]}px ${fonts[ch.number-1]}`;
 const words=ch.label.split(' ');
 c.fillText(words.slice(0,-1).join(' '),290,88);
 c.fillText(words.at(-1)!,ch.number===5?80:290,ch.number===5?230:88+sizes[ch.number-1]*1.1);c.restore();
}
function chapter(c:CanvasRenderingContext2D,p:Page,assets:Assets){
 const ch=chapters[p.chapterNumber-1];
 separatorArtwork(c,p,assets);
 if(p.id%2){
  chapterMark(c,p);
  const titles=['秒針を\n噛む','上辺の\n私自身\nなんだよ','奥底に\n眠るルーツ','低血\nボルト','ろんりねす'];
  const sizes=[160,128,116,172,128];
  paragraph(c,titles[ch.number-1],80,ch.number===2?280:375,740,sizes[ch.number-1],[SHIP,KAI,ZEN,SHIP,KAI][ch.number-1],1.3);
 }else{
  // The mountain/cloud plate ends above this quiet region; move the cue
  // instead of erasing an internal segment of its continuous contour.
  paragraph(c,ch.cue,110,ch.number===2?850:650,670,60,BODY,1.3);
  if(ch.number===5){let y=970;for(const b of p.blocks)y=block(c,p,b,110,y,670,34,1.35)+20;}
 }
}
function reading(c:CanvasRenderingContext2D,p:Page){
 const ch=chapters[p.chapterNumber!-1],isLeft=!!(p.id%2);
 if(p.cue)block(c,p,{role:'original',lang:'en',text:p.cue},p.layout==='reading-companions'?115:80,45,670,40);
 if(p.layout==='reading-shell'){
  c.save();c.strokeStyle=p.ink;c.globalAlpha=.25;c.lineWidth=1;c.strokeRect(55,170,790,940);c.strokeRect(95,210,710,860);c.restore();
  text(c,isLeft?'内 / 外':'A soft boundary',142,244,isLeft?45:46,isLeft?SHIP:BODY);
 }else if(p.layout==='reading-roots'&&isLeft){
  // The chapter title keeps a vertical relationship; complete prose stays horizontal.
  vertical(c,ch.name,730,195,38,SHIP,p.ink);
 }else text(c,isLeft?ch.motif.split(' / ')[0]:ch.motif.split(' / ')[1],p.layout==='reading-companions'?115:80,170,58,BODY,p.ink);
 if(isLeft&&p.layout==='reading-companions'){
  let y=265;for(const b of p.blocks)y=block(c,p,b,115,y,660,36,1.45)+22;
 }else original(c,p);
}
export function paintEditorial(page:EditorialPage,canvas:HTMLCanvasElement,assets:Assets,_state:PaintState):PrintedRegion[]{
 const c=canvas.getContext('2d')!;regions=[];c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.clearRect(0,0,W,H);c.textBaseline='top';c.fillStyle=page.bg;c.fillRect(0,0,W,H);c.fillStyle=page.ink;outline=page.bg;
 if(page.layout==='chapter')chapter(c,page,assets);
 else reading(c,page);
 pageNumber(c,page);return regions;
}
