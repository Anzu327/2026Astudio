import {useEffect,useRef} from 'react';
export function Background({reduced}:{reduced:boolean}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const canvas=ref.current!,c=canvas.getContext('2d')!;let width=0,height=0,cols=0,rows=0,field=new Float32Array(),frame=0,last=0,prev:{x:number;y:number}|null=null;
 const resize=()=>{width=innerWidth;height=innerHeight;const d=Math.min(devicePixelRatio,2);canvas.width=width*d;canvas.height=height*d;c.setTransform(d,0,0,d,0,0);cols=Math.ceil(width/12);rows=Math.ceil(height/24);field=new Float32Array(cols*rows);};
 const stamp=(x:number,y:number)=>{const cx=Math.floor(x/12),cy=Math.floor(y/24);for(let yy=cy-2;yy<=cy+2;yy++)for(let xx=cx-5;xx<=cx+5;xx++){if(xx<0||xx>=cols||yy<0||yy>=rows)continue;const dist=Math.hypot((xx-cx)/5,(yy-cy)/2.2);if(dist<1)field[yy*cols+xx]=Math.min(1,field[yy*cols+xx]+(1-dist)*.85);}};
 const move=(e:PointerEvent)=>{if(reduced)return;const now={x:e.clientX,y:e.clientY};if(prev){const d=Math.hypot(now.x-prev.x,now.y-prev.y),n=Math.ceil(d/7);for(let i=0;i<=n;i++)stamp(prev.x+(now.x-prev.x)*i/Math.max(n,1),prev.y+(now.y-prev.y)*i/Math.max(n,1));}else stamp(now.x,now.y);prev=now;};
 const leave=()=>{prev=null;};
 const draw=(t:number)=>{frame=requestAnimationFrame(draw);if(t-last<16)return;const dt=last?Math.min(t-last,100):16.667;last=t;const decay=Math.pow(.96,dt/16.667);c.clearRect(0,0,width,height);c.strokeStyle='rgba(155,188,232,0.10)';c.lineWidth=.65;c.beginPath();for(let x=.5;x<width;x+=12){c.moveTo(x,0);c.lineTo(x,height);}for(let y=.5;y<height;y+=24){c.moveTo(0,y);c.lineTo(width,y);}c.stroke();c.font='19px Paper, monospace';c.textAlign='center';c.textBaseline='middle';for(let i=0;i<field.length;i++){const v=field[i];if(v<.025)continue;c.fillStyle=`rgba(155,188,232,${Math.min(.8,v)})`;const char=v>.65?'z':v>.3?'-':'·';c.fillText(char,(i%cols)*12+6,Math.floor(i/cols)*24+12);field[i]*=decay;}};
 resize();window.addEventListener('resize',resize);window.addEventListener('pointermove',move);window.addEventListener('pointerout',leave);frame=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize);window.removeEventListener('pointermove',move);window.removeEventListener('pointerout',leave);};
 },[reduced]);return <canvas ref={ref} className="letter-background" aria-hidden="true"/>;
}
