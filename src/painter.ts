import * as THREE from 'three';
import {originalPages,type Page} from './content';
import {paintEditorial,type EditorialPage} from './editorialPainter';
export const W=900,H=1240;
export type PaintState={time:number; approach:number; reduced:boolean};
type Assets=Record<string,HTMLImageElement>;
export async function loadAssets(){
 const assets:Assets={};
 await Promise.all(['shell','roots','fossils','motion','abyss','garden','seabed'].map(async name=>{const img=new Image();img.src=`/assets/${name}.png`;await img.decode();assets[name]=img;}));
 const definitions=[['Bodoni','bodoni.ttf'],['Cormorant','cormorant.ttf'],['Paper','paper.woff2'],['Noto Serif JP','noto-jp.ttf'],['Kaisei','kaisei.ttf'],['Shippori','shippori.ttf'],['Zen Old','zen-old.ttf'],['Noto Sans JP','noto-sans-jp.ttf']];
 await Promise.all(definitions.map(async ([name,file])=>{const f=new FontFace(name,`url('/assets/${file}')`);await f.load();document.fonts.add(f);}));
 await document.fonts.ready;return assets;
}
let outline='#183b35';
const JP='"Noto Serif JP", serif',KAI='Kaisei, serif',SHIP='Shippori, serif',ZEN='"Zen Old", serif',EN='Bodoni, serif',BODY='Cormorant, serif',MONO='Paper, monospace';
function text(c:CanvasRenderingContext2D,t:string,x:number,y:number,size:number,font=EN,color?:string,angle=0){c.save();if(color)c.fillStyle=color;c.translate(x,y);c.rotate(angle);c.font=`${size}px ${font}`;if(size>=65){c.strokeStyle=outline;c.lineWidth=Math.max(1.5,size*.022);c.lineJoin='round';c.strokeText(t,0,0);}c.fillText(t,0,0);c.restore();}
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
function pageNumber(c:CanvasRenderingContext2D,p:Page){text(c,String(p.id).padStart(2,'0'),p.id%2?42:W-70,H-47,18,MONO,p.ink);}
function gallery(c:CanvasRenderingContext2D){
 const green='#244936',purple='#583570',pink='#a24470';
 text(c,'秒針を噛む',30,30,143,KAI,green);
 vertical(c,'上辺の私自身なんだよ',745,225,75,SHIP,purple);
 text(c,'奥底に眠るルーツ',960,45,91,SHIP,purple);
 vertical(c,'ろんりねす',1000,255,138,ZEN,green);
 text(c,'低血ボルト',980,1050,142,KAI,purple);
 text(c,'蟹しゃぶふぁんく',42,290,70,ZEN,pink);
 vertical(c,'残機',70,510,170,SHIP,purple);
 text(c,'よもすがら',258,466,77,KAI,green,-.12);
 text(c,'あいつら全員同窓会',255,650,40,JP,purple);
 text(c,'お勉強しといてよ',255,756,44,ZEN,green,.04);
 text(c,'勘冴えて悔しいわ',65,1025,61,SHIP,green);
 vertical(c,'脳裏上のクラッカー',1275,262,52,KAI,pink);
 text(c,'MILABO',1395,350,75,EN,green,Math.PI/2);
 text(c,'嘘じゃない',1515,710,45,'"Noto Sans JP", sans-serif',purple,Math.PI/2);
 vertical(c,'綺羅キラー',1650,250,72,SHIP,green);
 text(c,'INNER WORLDS / XV',258,935,19,MONO,pink);
}
export function paint(page:Page,canvas:HTMLCanvasElement,assets:Assets,state:PaintState){
 if(page.layout)return paintEditorial(page as EditorialPage,canvas,assets,state);
 const c=canvas.getContext('2d')!;c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.clearRect(0,0,W,H);c.textBaseline='top';c.fillStyle=page.bg;c.fillRect(0,0,W,H);c.fillStyle=page.ink;
 const accent=page.accent??page.ink;outline=page.bg;
 if(page.kind==='cover'){
  image(c,assets,'shell',-160,90,1140,1130,.8,-.16);
  text(c,'CARA',-38,65,303,EN,accent);text(c,'PACE',120,360,302,EN,page.ink);
  vertical(c,'硬い殻',740,640,49,SHIP,accent);
  text(c,'AN ATLAS',45,855,84,EN,accent);text(c,'OF INNER WORLDS',50,967,45,BODY,page.ink);
  text(c,'VOL. 01 / OPEN TO FEEL',52,1158,18,MONO,page.ink);return;
 }
 if(page.kind==='back'){image(c,assets,'shell',305,425,285,270,.65);text(c,'CARAPACE',280,850,59,EN);return;}
 const spread=Math.floor(((page.originalId??page.id)-1)/2),left=originalPages[spread*2],right=originalPages[spread*2+1];
 const offset=page.id%2?0:W;
 c.save();c.translate(-offset,0);c.fillStyle=page.ink;
 switch(spread){
 case 0:
  image(c,assets,'shell',170,595,630,540,.9,-.1);
  vertical(c,'硬い殻で',640,65,137,SHIP);
  vertical(c,'守ってても',420,70,80,KAI);
  paragraph(c,'中身は 柔く\n震えている',65,370,370,68,ZEN);
  text(c,'CARAPACE',990,65,98,EN,accent);
  text(c,'A boundary. A beginning.',1160,250,37,BODY);
  paragraph(c,right.text,1090,410,590,36,BODY,1.52);
  text(c,'01 / INNER WORLDS',1010,1120,17,MONO);break;
 case 1:
  image(c,assets,'motion',-90,-30,2000,1380,.5,-.1);
  dense(c,'23:59:57\n23:59:58\n23:59:59',20,25,1760,1170,accent,MONO);
  text(c,'秒',-50,120,420,SHIP);text(c,'針',360,440,430,SHIP);
  text(c,'を噛む',65,935,172,KAI);
  readable(c,left.text,68,40,690,30,JP,left.ink,left.bg);
  text(c,'WILL',940,160,240,EN);text(c,'NOT',1080,450,280,EN);text(c,'STOP.',900,765,262,EN);
  readable(c,right.text,1000,1070,700,33,BODY,right.ink,right.bg);break;
 case 2:{
  const density=state.reduced?.6:Math.max(.12,1-state.time/14);
  c.save();c.globalAlpha=density*.65;dense(c,left.text,20,25,840,1180,left.accent!);dense(c,right.text,925,25,850,1180,left.accent!,BODY);c.restore();
  text(c,'吐いて',-55,235,260,SHIP);text(c,'黙って',120,635,220,KAI);
  text(c,'HIDE',980,100,242,EN);text(c,'FORGET',770,660,245,EN);
  c.fillStyle=left.bg;c.fillRect(48,886,804,287);c.fillRect(972,850,800,323);c.fillStyle=left.ink;paragraph(c,left.text,65,905,760,24,JP,1.25);
  c.fillStyle=right.ink;paragraph(c,right.text,1000,865,720,24,BODY,1.25);break;}
 case 3:
  inkImage(c,assets,'garden',-80,-20,1960,1300,accent,.85);
  text(c,'上辺の',-30,60,255,KAI,accent);text(c,'私自身',35,345,260,SHIP,accent);
  text(c,'なんだよ',-10,810,185,ZEN,accent);
  text(c,'A HARD',965,100,190,EN,accent);text(c,'SHELL',905,380,290,EN,accent);
  text(c,'SOFT',1040,720,238,EN,accent);
  readable(c,left.text,70,1080,720,38,JP,left.ink,left.bg);
  readable(c,right.text,1000,1080,695,35,BODY,right.ink,right.bg);break;
 case 4:
  arc(c,'ただ 心配かけないよう',465,510,335,390,42,left.ink);
  arc(c,'顔文字で笑っていよう',480,550,210,260,35,accent);
  readable(c,left.text,65,960,745,37,SHIP,left.ink,left.bg);
  text(c,'ON YOUR',935,155,137,EN,accent);text(c,'SIDE.',1110,805,195,EN);
  readable(c,right.text,975,1020,720,31,BODY,right.ink,right.bg);break;
 case 5:
  image(c,assets,'abyss',-80,-80,1950,1450,.85);
  text(c,'奥底',-35,55,330,SHIP);text(c,'に眠る',110,430,215,ZEN,accent);
  text(c,'ルーツ',-35,820,240,KAI);
  text(c,'ROOTS',890,225,240,EN);text(c,'I LIVED',1070,740,155,EN,accent);
  readable(c,left.text,65,1095,745,28,JP,left.ink,left.bg);readable(c,right.text,1020,990,690,35,BODY,right.ink,right.bg);break;
 case 6:{
  dense(c,left.text,55,100,765,1030,accent,ZEN);
  text(c,'染み',80,410,230,SHIP);text(c,'込みたい',-45,700,172,KAI);readable(c,left.text,65,995,740,31,JP,left.ink,left.bg);
  paragraph(c,right.text,1020,190,620,44,BODY,1.55);break;}
 case 7:
  text(c,'低',-40,5,510,SHIP);text(c,'血',390,380,450,KAI,accent);
  text(c,'ボルト',-40,975,195,ZEN);
  text(c,'FAITH',955,190,225,EN);text(c,'IN THIS',1110,470,137,EN,accent);
  text(c,'SELF',925,635,237,EN);
  readable(c,left.text,65,855,750,33,JP,left.ink,left.bg);paragraph(c,right.text,975,1100,720,32,BODY);break;
 case 8:{
  const a=state.reduced?.85:Math.min(.85,.25+state.time/8);
  c.save();c.beginPath();c.rect(55,75,790,830);c.clip();inkImage(c,assets,'motion',-350,-60,1510,1180,accent,a);c.restore();
  c.strokeStyle=accent;c.lineWidth=3;c.strokeRect(55,75,790,830);
  for(const x of [44,834])for(const y of [64,894]){c.fillStyle=left.bg;c.fillRect(x,y,22,22);c.strokeRect(x,y,22,22);}
  const glyphs=[...'簡単に僕らを表せないように'];
  glyphs.forEach((ch,i)=>{const col=i%4,row=Math.floor(i/4),x=965+col*190,y=75+row*215;if((row+col)%2===0){c.fillStyle=accent;c.globalAlpha=.35+a*.4;c.fillRect(x-10,y-8,176,197);c.globalAlpha=1;}text(c,ch,x,y,151,[SHIP,KAI,JP,ZEN][i%4],'#f0e9d9');});
  readable(c,left.text,65,955,750,27,JP,left.ink,left.bg,1.08);
  readable(c,'So that we cannot be described so simply.',990,1030,690,45,BODY,right.ink,right.bg);break;}
 case 9:
  image(c,assets,'seabed',-80,-100,1980,1460,.38);
  text(c,'ろんり',-50,90,275,KAI);text(c,'ねす',160,610,350,SHIP);
  for(let i=0;i<4;i++){text(c,i%2?'together':'alone',955+(i%2?0:85),110+i*230,i%2?137:200,EN,right.ink);text(c,'Loneliness feels comfortable.',1010,245+i*230,25,BODY,right.bg);}
  readable(c,left.text,75,1050,735,46,ZEN,left.ink,left.bg);
  readable(c,right.text,1000,1070,700,34,BODY,right.ink,right.bg);break;
 case 10:
  text(c,'分かち合える',75,100,85,SHIP,'#f2e5cd');
  vertical(c,'哀愁濃度',590,350,114,ZEN);text(c,'こんなに',35,890,136,KAI,'#f2e5cd');readable(c,left.text,65,1095,740,35,ZEN,left.ink,left.bg);
  text(c,'SOMEDAY',975,145,137,EN,'#f2e5cd');text(c,'AGAIN',1010,815,185,EN,accent);
  readable(c,right.text,1010,1035,650,43,BODY,right.ink,right.bg);break;
 case 11:
  paragraph(c,left.text,110,300,700,47,ZEN,1.8);
  image(c,assets,'shell',190,830,210,180,.55);
  text(c,'Let us go',1130,540,75,BODY);text(c,'for a walk.',1210,645,75,BODY);
  image(c,assets,'shell',1530,935,105,100,.7);break;
 case 12:
  gallery(c);break;
 }
 c.restore();pageNumber(c,page);
}
export function pageTexture(page:Page,assets:Assets){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;paint(page,canvas,assets,{time:0,approach:0,reduced:false});const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;return {canvas,texture};}
