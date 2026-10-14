// Live typography over the source-informed photographic print plates.
// Kept separate so the interior edition's painter remains unchanged.
export function paintCover(c:CanvasRenderingContext2D,back:boolean,assets:Record<string,HTMLImageElement>){
 const w=900,h=1240,ivory='#ecedd5',purple='#b5a0cc',deep='#382769';
 const plate=assets[back?'cover-forest-back':'cover-forest-front'];
 const scale=Math.max(w/plate.width,h/plate.height);
 c.drawImage(plate,(w-plate.width*scale)/2,(h-plate.height*scale)/2,plate.width*scale,plate.height*scale);
 const inkPlate=document.createElement('canvas');inkPlate.width=w;inkPlate.height=h;
 const t=inkPlate.getContext('2d')!;
 const type=(s:string,y:number,size:number,color:string,width:number,font='Bodoni',shadow=false)=>{
  t.save();t.font=`${size}px ${font}`;t.textBaseline='top';
  const measured=t.measureText(s).width;t.translate((w-width)/2,y);t.scale(width/measured,1);
  if(shadow){t.fillStyle=deep;t.fillText(s,5,3);t.fillStyle=ivory;t.fillText(s,2,1);}
  t.fillStyle=color;t.fillText(s,0,0);t.restore();
 };
 const rule=(y:number,width:number)=>{t.save();t.strokeStyle=ivory;t.globalAlpha=.65;t.lineWidth=1;t.beginPath();t.moveTo((w-width)/2,y);t.lineTo((w+width)/2,y);t.stroke();t.restore();};
 if(!back){
  type('CARAPACE',79,132,purple,786,'Bodoni',true);
  t.fillStyle=deep;t.globalAlpha=.94;t.fillRect(48,216,804,48);t.globalAlpha=1;
  type('AN ATLAS OF INNER WORLDS',225,31,ivory,748);
  rule(1051,596);
  type('An Interactive Art Book',1074,48,ivory,650);
  type('VOL. 01 / OPEN TO FEEL',1145,27,ivory,458);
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
