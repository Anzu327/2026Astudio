import * as THREE from 'three';
import {themedOriginalPages as originalPages,closingSongTitles,type Page} from './content';
import {chapterAssetNames,chapterVisuals} from './chapterVisuals';
import {paintEditorial,type EditorialPage} from './editorialPainter';
import {paintCover} from './coverPainter';
import {paintPrologueIntroduction} from './nameMorph';
export const W=900,H=1240;
export type PaintState={time:number; approach:number; reduced:boolean; nameMorph?:number};
type Assets=Record<string,HTMLImageElement>;
export async function loadAssets(){
 const assets:Assets={};
 await Promise.all(['shell','roots','fossils','motion','abyss','garden','seabed','companion-halftone','gusare-jacket','cover-forest-front','cover-forest-back',...chapterAssetNames].map(async name=>{const img=new Image();img.src=`/assets/${name}.${name==='gusare-jacket'?'jpg':'png'}`;await img.decode();assets[name]=img;}));
 const definitions=[['Bodoni','bodoni.ttf'],['Cormorant','cormorant.ttf'],['Paper','paper.woff2'],['Noto Serif JP','noto-jp.ttf'],['Kaisei','kaisei.ttf'],['Shippori','shippori.ttf'],['Zen Old','zen-old.ttf'],['Noto Sans JP','noto-sans-jp.ttf']];
 await Promise.all(definitions.map(async ([name,file])=>{const f=new FontFace(name,`url('/assets/${file}')`);await f.load();document.fonts.add(f);}));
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
function image(c:CanvasRenderingContext2D,assets:Assets,name:string,x:number,y:number,w:number,h:number,alpha=1,angle=0){const img=assets[name];if(!img)return;c.save();c.globalAlpha=alpha;c.translate(x+w/2,y+h/2);c.rotate(angle);const r=Math.min(w/img.width,h/img.height);c.drawImage(img,-img.width*r/2,-img.height*r/2,img.width*r,img.height*r);c.restore();}
// Cached spot-ink separation preserves the source's linework and halftone detail.
const separations=new Map<string,HTMLCanvasElement>();
function inkImage(c:CanvasRenderingContext2D,assets:Assets,name:string,x:number,y:number,w:number,h:number,color:string,alpha=1){
 const key=name+color;let plate=separations.get(key);const source=assets[name];if(!source)return;
 if(!plate){plate=document.createElement('canvas');plate.width=source.width;plate.height=source.height;const pc=plate.getContext('2d')!;pc.drawImage(source,0,0);const pixels=pc.getImageData(0,0,plate.width,plate.height),rgb=color.slice(1).match(/../g)!.map(v=>parseInt(v,16));
 for(let i=0;i<pixels.data.length;i+=4){const light=(pixels.data[i]*.299+pixels.data[i+1]*.587+pixels.data[i+2]*.114)/255;pixels.data[i+3]*=Math.pow(1-light,1.2);pixels.data[i]=rgb[0];pixels.data[i+1]=rgb[1];pixels.data[i+2]=rgb[2];}pc.putImageData(pixels,0,0);separations.set(key,plate);}
 c.save();c.globalAlpha=alpha;c.drawImage(plate,x,y,w,h);c.restore();
}
function readable(c:CanvasRenderingContext2D,t:string,x:number,y:number,width:number,size:number,font:string,ink:string,paper:string,leading=1.35){
 // Measure using identical wrapping before printing an opaque quiet area behind the passage.
 const measure=document.createElement('canvas').getContext('2d')!;measure.textBaseline='top';let end=paragraph(measure,t,0,0,width,size,font,leading);while(y+end>H-65&&size>22){size-=1;end=paragraph(measure,t,0,0,width,size,font,leading);}
 c.save();c.fillStyle=paper;c.fillRect(x-13,y-10,width+26,end+20);c.fillStyle=ink;paragraph(c,t,x,y,width,size,font,leading);c.restore();
}
function dense(c:CanvasRenderingContext2D,t:string,x:number,y:number,width:number,height:number,color:string,font=JP){
 c.save();c.fillStyle=color;const cols=4,gap=20,col=(width-gap*(cols-1))/cols;const size=19,step=29;
 for(let k=0;k<cols;k++){c.save();c.beginPath();c.rect(x+k*(col+gap),y,col,height);c.clip();let yy=y-((k*57)%90);while(yy<y+height){yy=paragraph(c,t,x+k*(col+gap),yy,col,size,font,step/size)+step;}c.restore();}c.restore();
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
 const c=canvas.getContext('2d')!;c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.clearRect(0,0,W,H);c.textBaseline='top';c.fillStyle=page.bg;c.fillRect(0,0,W,H);c.fillStyle=page.ink;
 const accent=page.accent??page.ink;outline=page.bg;
 if(page.kind==='cover'||page.kind==='back'){paintCover(c,page.kind==='back',assets);return;}
 const spread=Math.floor(((page.originalId??page.id)-1)/2),left=originalPages[spread*2],right=originalPages[spread*2+1];
 const offset=page.id%2?0:W;
 c.save();c.translate(-offset,0);c.fillStyle=page.ink;
 switch(spread){
 case 0:
  inkImage(c,assets,'shell',70,730,620,620*2/3,page.ink);
  vertical(c,'硬い殻で',635,85,130,SHIP);
  vertical(c,'守ってても',470,145,70,KAI);
  paragraph(c,'中身は 柔く\n震えている',70,455,370,60,ZEN,1.45);
  text(c,'CARAPACE',990,85,100,EN);
  text(c,'A boundary. A beginning.',1030,250,40,BODY);
  {
   const [introduction,invitation,closing]=right.text.split('\n\n');
   paintPrologueIntroduction(c,introduction,state.nameMorph??0);
   paragraph(c,invitation,1020,735,650,40,BODY,1.45);
   paragraph(c,closing,1080,1005,610,40,BODY,1.45);
  }
  text(c,'01 / INNER WORLDS',990,1140,18,MONO);break;
 case 1:
  image(c,assets,chapterVisuals[0].asset,-90,-30,2000,1380,.5,-.1);
  dense(c,'23:59:57\n23:59:58\n23:59:59',20,25,1760,1170,accent,MONO);
  text(c,'秒',-50,120,420,SHIP);text(c,'針',360,440,430,SHIP);
  text(c,'を噛む',65,935,172,KAI);
  readable(c,left.text,68,40,690,30,JP,left.ink,left.bg);
  text(c,'WILL',940,160,240,EN);text(c,'NOT',1080,450,280,EN);text(c,'STOP.',900,765,262,EN);
  readable(c,right.text,1000,1070,700,33,BODY,right.ink,right.bg);break;
 case 2:{
  image(c,assets,chapterVisuals[0].backgroundAsset!,-90,-30,2000,1380,.06);
  const density=state.reduced?.6:Math.max(.12,1-state.time/14);
  c.save();c.globalAlpha=density*.65;dense(c,left.text,20,25,840,1180,left.accent!);dense(c,right.text,925,25,850,1180,left.accent!,BODY);c.restore();
  text(c,'吐いて',-55,235,260,SHIP);text(c,'黙って',120,635,220,KAI);
  text(c,'HIDE',980,100,242,EN);text(c,'FORGET',770,660,245,EN);
  c.fillStyle=left.bg;c.fillRect(48,886,804,287);c.fillRect(972,850,800,323);c.fillStyle=left.ink;paragraph(c,left.text,65,905,760,24,JP,1.25);
  c.fillStyle=right.ink;paragraph(c,right.text,1000,865,720,24,BODY,1.25);break;}
 case 3:
  inkImage(c,assets,chapterVisuals[1].asset,-80,-20,1960,1300,accent,.85);
  text(c,'上辺の',-30,60,255,KAI,accent);text(c,'私自身',35,345,260,SHIP,accent);
  text(c,'なんだよ',-10,810,185,ZEN,accent);
  text(c,'A HARD',965,100,190,EN,accent);text(c,'SHELL',905,380,290,EN,accent);
  text(c,'SOFT',1040,720,238,EN,accent);
  readable(c,left.text,70,1080,720,38,JP,left.ink,left.bg);
  readable(c,right.text,1000,1080,695,35,BODY,right.ink,right.bg);break;
 case 4:
  image(c,assets,'companion-halftone',0,0,W*2,H,.7);
  companionType(c,page,left,right);
  readable(c,left.text,70,980,735,40,SHIP,left.ink,left.bg,1.45);
  readable(c,right.text,990,940,730,38,BODY,right.ink,right.bg,1.45);break;
 case 5:
  image(c,assets,chapterVisuals[2].asset,-80,-80,1950,1450,.85);
  text(c,'奥底',-35,55,330,SHIP);text(c,'に眠る',110,430,215,ZEN,accent);
  text(c,'ルーツ',-35,820,240,KAI);
  text(c,'ROOTS',890,225,240,EN);text(c,'I LIVED',1070,740,155,EN,accent);
  readable(c,left.text,65,1095,745,28,JP,left.ink,left.bg);readable(c,right.text,1020,990,690,35,BODY,right.ink,right.bg);break;
 case 6:{
  dense(c,left.text,55,100,765,1030,accent,ZEN);
  text(c,'染み',80,410,230,SHIP);text(c,'込みたい',-45,700,172,KAI);readable(c,left.text,65,995,740,31,JP,left.ink,left.bg);
  paragraph(c,right.text,1020,190,620,44,BODY,1.55);break;}
 case 7:
  image(c,assets,chapterVisuals[3].openingAsset!,0,0,1800,1240,.34);
  pixelRim(c,'血',390,380,450,KAI,chapterVisuals[3].pixelInk!);
  pixelRim(c,'SELF',925,635,237,EN,chapterVisuals[3].pixelInk!);
  text(c,'低',-40,5,510,SHIP);text(c,'血',390,380,450,KAI,accent);
  text(c,'ボルト',-40,975,195,ZEN);
  text(c,'FAITH',955,190,225,EN);text(c,'IN THIS',1110,470,137,EN,accent);
  text(c,'SELF',925,635,237,EN);
  readable(c,left.text,65,855,750,33,JP,left.ink,left.bg);readable(c,right.text,975,1100,720,32,BODY,right.ink,right.bg);break;
 case 8:{
  const a=state.reduced?.85:Math.min(.85,.25+state.time/8);
  c.save();c.beginPath();c.rect(55,75,790,830);c.clip();image(c,assets,chapterVisuals[3].asset,-350,-60,1510,1180,a);c.restore();
  c.strokeStyle=accent;c.lineWidth=3;c.strokeRect(55,75,790,830);
  for(const x of [44,834])for(const y of [64,894]){c.fillStyle=left.bg;c.fillRect(x,y,22,22);c.strokeRect(x,y,22,22);}
  const glyphs=[...'簡単に僕らを表せないように'];
  glyphs.forEach((ch,i)=>{const col=i%4,row=Math.floor(i/4),x=965+col*190,y=75+row*215;if((row+col)%2===0){c.fillStyle=accent;c.globalAlpha=.35+a*.4;c.fillRect(x-10,y-8,176,197);c.globalAlpha=1;}text(c,ch,x,y,151,[SHIP,KAI,JP,ZEN][i%4],(row+col)%2===0?left.bg:left.ink);});
  readable(c,left.text,65,955,750,27,JP,left.ink,left.bg,1.08);
  readable(c,'So that we cannot be described so simply.',990,1030,690,45,BODY,right.ink,right.bg);break;}
 case 9: {
  const jacket=assets['gusare-jacket'];
  // Match the poster's image field: three small grid columns, a quiet inset,
  // a large upper panel and two lower panels. One source plate holds the subject.
  c.save();c.beginPath();
  for(let row=0;row<3;row++)for(let col=0;col<3;col++)c.rect(530+col*100,80+row*100,68,68);
  c.rect(830,80,900,560);c.rect(525,375,275,265);
  c.rect(525,670,575,505);c.rect(1130,670,600,505);c.clip();
  c.drawImage(jacket,0,0,jacket.width,jacket.width*1095/1205,525,80,1205,1095);c.restore();
  // Thin, unoutlined Mincho / book serif instead of the former bold display faces.
  const print=(s:string,x:number,y:number,size:number,font:string,color:string)=>{
   c.save();c.fillStyle=color;c.font=`400 ${size}px ${font}`;c.fillText(s,x,y);c.restore();
  };
  print('寂しさが 心地いい　すぐ 二人ぼっち',60,8,54,JP,left.ink);
  print('Loneliness feels comfortable.',1000,17,40,BODY,right.ink);
  vertical(c,left.text.split('\n')[0],235,185,40,JP,left.ink);
  vertical(c,left.text.split('\n')[1],155,185,40,JP,left.ink);
  // Both complete languages have an independent, opaque reading region.
  readable(c,right.text,85,735,340,38,BODY,left.ink,left.bg,1.45);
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
  image(c,assets,chapterVisuals[4].backgroundAsset!,-80,-100,1980,1460,.08);
  text(c,'分かち合える',75,100,85,SHIP,left.ink);
  vertical(c,'哀愁濃度',590,350,114,ZEN);text(c,'こんなに',35,890,136,KAI,left.ink);readable(c,left.text,65,1095,740,35,ZEN,left.ink,left.bg);
  text(c,'SOMEDAY',975,145,137,EN,right.ink);text(c,'AGAIN',1010,815,185,EN,accent);
  readable(c,right.text,1010,1035,650,43,BODY,right.ink,right.bg);break;
 case 11:
  paragraph(c,left.text,110,300,700,47,ZEN,1.8);
  image(c,assets,'shell',190,830,210,180,.55);
  text(c,'Let us go',1130,540,75,BODY);text(c,'for a walk.',1210,645,75,BODY);
  image(c,assets,'shell',1530,935,105,100,.7);break;
 case 12:
  gallery(c);break;
 }
 c.restore();if(page.kind!=='gallery')pageNumber(c,page);
}
export function pageTexture(page:Page,assets:Assets){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;paint(page,canvas,assets,{time:0,approach:0,reduced:false});const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;return {canvas,texture};}
