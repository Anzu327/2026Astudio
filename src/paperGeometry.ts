import * as THREE from 'three';
export const PAGE_WIDTH=2.4,PAGE_ASPECT=1.377,PAGE_HEIGHT=PAGE_WIDTH*PAGE_ASPECT;
export function bookCenterOffset(index:number,last:number){return index===0?-PAGE_WIDTH/2:index===last?PAGE_WIDTH/2:0;}
export function stackWeight(leaf:number,progress:number,total:number){return .31+.69*((total-leaf)+(2*leaf-total)*progress)/total;}
const hash=(x:number,y:number)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
const smooth=(v:number)=>v*v*(3-2*v);
function noise(x:number,y:number){const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(a,b),hash(a+1,b),u),THREE.MathUtils.lerp(hash(a,b+1),hash(a+1,b+1),u),v);}
export function wrinkle(u:number,v:number){let x=u/1.2+46*13.37,y=(v-.5)*PAGE_ASPECT/1.2+46*7.77,sum=0,amp=.5;for(let i=0;i<3;i++){sum+=noise(x,y)*amp;x*=2;y*=2;amp*=.5;}return sum;}
function lift(u:number){const xs=[0,.14,.58,.72,1],zs=[0,.04,.035,.04,.03];let k=0;while(k<3&&u>xs[k+1])k++;const t=THREE.MathUtils.clamp((u-xs[k])/(xs[k+1]-xs[k]),0,1);const f=k===0?Math.sin(t*Math.PI/2):k===3?1-Math.cos(t*Math.PI/2):smooth(t);return THREE.MathUtils.lerp(zs[k],zs[k+1],f);}
export function restingZ(u:number,v:number,weight=1){return PAGE_WIDTH*(lift(u)+(.5-wrinkle(u,v))*.13*smooth(Math.min(1,u/.35)))*weight;}
export function restGeometry(left=false,weight=1){const geo=new THREE.PlaneGeometry(PAGE_WIDTH,PAGE_HEIGHT,64,88);const pos=geo.attributes.position,uv=geo.attributes.uv;for(let i=0;i<pos.count;i++){const u=left?1-uv.getX(i):uv.getX(i);pos.setZ(i,restingZ(u,uv.getY(i),weight)+.015);}geo.computeVertexNormals();return geo;}
/** Tilted cylindrical curl, with a smooth release and stationary spine. */
export function curvedPoint(u:number,v:number,progress:number,direction:number,tilt:number,arc=.88,weight=1){
 const c=Math.cos(tilt),s=Math.sin(tilt),span=1-.6885*Math.sin(Math.abs(tilt)),start=1-span;
 const y=(v-.5)*PAGE_ASPECT,along=u*c+y*s,across=-u*s+y*c;
 const excess=Math.max(0,along-start),bend=Math.sin(progress*Math.PI)*Math.PI*Math.min(arc,2.3/(Math.PI*c/span)),angle=excess/span*bend;
 const sinc=Math.abs(angle)<1e-5?1:Math.sin(angle)/angle;
 const versine=Math.abs(angle)<1e-5?0:(1-Math.cos(angle))/angle;
 const curled=along-excess+excess*sinc;
 const px=curled*c-across*s,py=curled*s+across*c,pz=-direction*excess*versine;
 const edge=Math.max(0,c+s*.6885*Math.sign(s)-start),edgeAngle=edge/span*bend;
 const correction=.5*direction*edge*(Math.abs(edgeAngle)<1e-5?0:(1-Math.cos(edgeAngle))/edgeAngle);
 const rotation=progress*Math.PI+correction;
 return [PAGE_WIDTH*(px*Math.cos(rotation)-pz*Math.sin(rotation)),PAGE_WIDTH*py,PAGE_WIDTH*(px*Math.sin(rotation)+pz*Math.cos(rotation))+PAGE_WIDTH*(lift(u)-Math.cos(progress*Math.PI)*(THREE.MathUtils.lerp(wrinkle(u,v),1-wrinkle(u,v),progress)-.5)*.13*smooth(Math.min(1,u/.35)))*weight+.022];
}
