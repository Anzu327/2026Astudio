/** Ink particles stay in page coordinates, so they follow the curved paper. */
const EN='40px Cormorant, serif';
const JA='40px "Noto Serif JP", serif';
const english='ZUTOMAYO.',japanese='ずっと真夜中でいいのに。';
type Dot={x:number;y:number};
let bounds={x:0,y:0,width:0,height:62};
let masks:{en:Dot[];ja:Dot[]}|undefined;
function sample(text:string,font:string):Dot[]{
 const canvas=document.createElement('canvas');canvas.width=580;canvas.height=80;
 const c=canvas.getContext('2d',{willReadFrequently:true})!;c.font=font;c.textBaseline='top';c.fillText(text,0,0);
 const pixels=c.getImageData(0,0,580,80).data,points:Dot[]=[];
 for(let x=0;x<580;x+=1.5)for(let y=0;y<80;y+=1.5)if(pixels[(Math.floor(y)*580+Math.floor(x))*4+3]>90)points.push({x,y});
 return points;
}
export function overPrologueName(u:number,v:number){
 const x=u*900,y=(1-v)*1240;
 return x>=bounds.x-10&&x<=bounds.x+bounds.width+10&&y>=bounds.y-8&&y<=bounds.y+bounds.height;
}
function name(c:CanvasRenderingContext2D,x:number,y:number,p:number){
 c.save();c.font=JA;const jaWidth=c.measureText(japanese).width;c.font=EN;
 bounds={x,y,width:p>0?Math.max(c.measureText(english).width,jaWidth):c.measureText(english).width,height:58};
 if(p<=0||p>=1){c.font=p>=1?JA:EN;c.fillText(p>=1?japanese:english,x,y);c.restore();return;}
 masks??={en:sample(english,EN),ja:sample(japanese,JA)};
 // Deterministic paths make fast hover reversals retrace the current ink field.
 const count=Math.max(masks.en.length,masks.ja.length),scatter=Math.sin(Math.PI*p);
 const fade=Math.min(1,p/.12,(1-p)/.12);
 c.globalAlpha=(1-fade)*(1-p);c.fillText(english,x,y);c.font=JA;c.globalAlpha=(1-fade)*p;c.fillText(japanese,x,y);
 c.globalAlpha=fade;
 for(let i=0;i<count;i++){
  const a=masks.en[Math.floor(i*masks.en.length/count)],b=masks.ja[Math.floor(i*masks.ja.length/count)];
  const seed=Math.sin(i*127.1+311.7)*43758.5453,r=seed-Math.floor(seed);
  const angle=r*Math.PI*2,spread=12+28*((i*0.61803398875)%1);
  c.fillRect(x+a.x+(b.x-a.x)*p+Math.cos(angle)*spread*scatter,y+a.y+(b.y-a.y)*p+Math.sin(angle)*spread*.62*scatter,1.25,1.25);
 }
 c.restore();
}
export function paintPrologueIntroduction(c:CanvasRenderingContext2D,t:string,p:number,startY:number,x:number,width:number){
 c.save();c.font=EN;let line='',y=startY;
 const draw=()=>{const content=line.trimEnd(),at=content.indexOf(english);
  if(at<0)c.fillText(content,x,y);
  else{const prefix=content.slice(0,at);c.fillText(prefix,x,y);name(c,x+c.measureText(prefix).width,y,p);}
 };
 c.save();c.font=JA;const completeNameWidth=c.measureText(japanese).width;c.restore();
 for(const token of t.match(/\S+\s*|\s+/g)??[]){
  const reserve=token.includes(english)?Math.max(c.measureText(token).width,completeNameWidth):c.measureText(token).width;
  if(c.measureText(line).width+reserve>width&&line){draw();y+=58;line=token.trimStart();}else line+=token;
 }
 draw();c.restore();return y+58;
}
