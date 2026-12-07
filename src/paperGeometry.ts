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

type PageGridLUT={count:number;u:Float32Array;y:Float32Array;liftRight:Float32Array;liftLeft:Float32Array;wrinkleRight:Float32Array;wrinkleLeft:Float32Array;maskRight:Float32Array;maskLeft:Float32Array};
const gridLUTs=new WeakMap<THREE.BufferAttribute,PageGridLUT>();
function getGridLUT(uv:THREE.BufferAttribute):PageGridLUT{
 let lut=gridLUTs.get(uv);
 if(lut)return lut;
 const count=uv.count;
 const uArr=new Float32Array(count),yArr=new Float32Array(count);
 const liftR=new Float32Array(count),liftL=new Float32Array(count);
 const wrR=new Float32Array(count),wrL=new Float32Array(count);
 const mR=new Float32Array(count),mL=new Float32Array(count);
 for(let i=0;i<count;i++){
  const u=uv.getX(i),v=uv.getY(i),ul=1-u;
  uArr[i]=u;yArr[i]=(v-.5)*PAGE_ASPECT;
  liftR[i]=lift(u);liftL[i]=lift(ul);
  wrR[i]=wrinkle(u,v);wrL[i]=wrinkle(ul,v);
  mR[i]=.13*smooth(Math.min(1,u/.35));
  mL[i]=.13*smooth(Math.min(1,ul/.35));
 }
 lut={count,u:uArr,y:yArr,liftRight:liftR,liftLeft:liftL,wrinkleRight:wrR,wrinkleLeft:wrL,maskRight:mR,maskLeft:mL};
 gridLUTs.set(uv,lut);
 return lut;
}

export function updateRestGeometry(geo:THREE.BufferGeometry,left=false,weight=1){
 const pos=geo.attributes.position as THREE.BufferAttribute;
 const uv=geo.attributes.uv as THREE.BufferAttribute;
 const lut=getGridLUT(uv);
 const arr=pos.array as Float32Array;
 const liftArr=left?lut.liftLeft:lut.liftRight;
 const wrArr=left?lut.wrinkleLeft:lut.wrinkleRight;
 const maskArr=left?lut.maskLeft:lut.maskRight;
 const scale=PAGE_WIDTH*weight;
 for(let i=0,j=2;i<lut.count;i++,j+=3){
  arr[j]=(liftArr[i]+(.5-wrArr[i])*maskArr[i])*scale+.015;
 }
 pos.needsUpdate=true;
 geo.computeVertexNormals();
 return geo;
}

export function restGeometry(left=false,weight=1){
 const geo=new THREE.PlaneGeometry(PAGE_WIDTH,PAGE_HEIGHT,64,88);
 return updateRestGeometry(geo,left,weight);
}

/** Zero-allocation in-place deformation for paired front/rear page meshes. */
export function deformPageGeometries(
 faceGeo:THREE.BufferGeometry,
 rearGeo:THREE.BufferGeometry,
 progress:number,
 direction:number,
 tilt:number,
 arc=.88,
 weight=1,
 rearDz=0,
){
 const a=faceGeo.attributes.position as THREE.BufferAttribute;
 const b=rearGeo.attributes.position as THREE.BufferAttribute;
 const uv=faceGeo.attributes.uv as THREE.BufferAttribute;
 const lut=getGridLUT(uv);
 const aArr=a.array as Float32Array;
 const bArr=b.array as Float32Array;

 const c=Math.cos(tilt),s=Math.sin(tilt),span=1-.6885*Math.sin(Math.abs(tilt)),start=1-span;
 const sinPiP=Math.sin(progress*Math.PI),cosPiP=Math.cos(progress*Math.PI);
 const bend=sinPiP*Math.PI*Math.min(arc,2.3/(Math.PI*c/span));
 const invSpanBend=bend/span;
 const edge=Math.max(0,c+s*.6885*Math.sign(s)-start),edgeAngle=edge*invSpanBend;
 const correction=.5*direction*edge*(Math.abs(edgeAngle)<1e-5?0:(1-Math.cos(edgeAngle))/edgeAngle);
 const rotation=progress*Math.PI+correction;
 const cosRot=Math.cos(rotation),sinRot=Math.sin(rotation);
 const wScale=PAGE_WIDTH*weight;
 const oneMinus2P=1-2*progress;

 const uArr=lut.u,yArr=lut.y,liftArr=lut.liftRight,wrArr=lut.wrinkleRight,maskArr=lut.maskRight;
 for(let i=0,j=0;i<lut.count;i++,j+=3){
  const u=uArr[i],y=yArr[i];
  const along=u*c+y*s,across=-u*s+y*c;
  const excess=along>start?along-start:0;
  let curled=along,pz=0;
  if(excess>0){
   const angle=excess*invSpanBend;
   if(Math.abs(angle)<1e-5){
    curled=along;
   }else{
    const invAngle=1/angle;
    curled=along-excess+excess*Math.sin(angle)*invAngle;
    pz=-direction*excess*(1-Math.cos(angle))*invAngle;
   }
  }
  const px=curled*c-across*s,py=curled*s+across*c;
  const wr=wrArr[i]*oneMinus2P+progress-.5;
  const x=PAGE_WIDTH*(px*cosRot-pz*sinRot);
  const yy=PAGE_WIDTH*py;
  const z=PAGE_WIDTH*(px*sinRot+pz*cosRot)+(liftArr[i]-cosPiP*wr*maskArr[i])*wScale+.022;
  aArr[j]=x;aArr[j+1]=yy;aArr[j+2]=z;
  bArr[j]=x;bArr[j+1]=yy;bArr[j+2]=z+rearDz;
 }
 a.needsUpdate=true;
 b.needsUpdate=true;
 faceGeo.computeVertexNormals();
 const fn=faceGeo.attributes.normal as THREE.BufferAttribute;
 const rn=rearGeo.attributes.normal as THREE.BufferAttribute;
 if(fn&&rn){
  (rn.array as Float32Array).set(fn.array as Float32Array);
  rn.needsUpdate=true;
 }else{
  rearGeo.computeVertexNormals();
 }
}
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
