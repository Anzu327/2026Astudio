import {useEffect,useRef} from 'react';
import {startFluidBackground} from './fluidBackground';

export function Background({reduced}:{reduced:boolean}) {
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const background=ref.current!;
  if(reduced)return;
  // Listen on the common book surface, so moving over printed pages feeds the fluid too.
  const stage=background.parentElement!;
  const frame=background.querySelector<HTMLDivElement>('.letter-frame')!;
  const canvas=background.querySelector<HTMLCanvasElement>('canvas')!;
  const grid=background.querySelector<HTMLDivElement>('.letter-grid')!;
  return startFluidBackground({stage,frame,canvas,grid});
 },[reduced]);
 return <div ref={ref} className="letter-background" aria-hidden="true">
  <div className="letter-frame"><canvas/><div className="letter-grid"/></div>
 </div>;
}
