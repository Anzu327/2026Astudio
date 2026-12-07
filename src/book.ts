import {paperMaterial} from './paperMaterial';
import {THUNDER_DURATION} from './thunderExposure';
import {overPrologueName} from './nameMorph';
import {startHandCamera} from './handCamera';
import type {RedCornerTurnResult} from './redCornerBridge';
import type {PageTurnEvent} from './physicalPage';
import {pinchDragDirection,pinchDragProgress,type PinchEvent} from './handPinch';
import {PAGE_WIDTH,PAGE_HEIGHT,restGeometry,curvedPoint,stackWeight,bookCenterOffset} from './paperGeometry';
import * as THREE from 'three';
import {assetUrl} from './assetUrl';
import {allPages,cover,back,pages,lastSpread,type Page} from './content';
import {bittenSecondTick,companionCellAt,getBrokenBulbIntensity,loadAssets,lowVoltageBurst,pageTexture,paint} from './painter';
import {REDACTION_COUNT,redactionIndexAt} from './textPageLayouts';
import {collageSongAt} from './closingCollage';
import {seepLampSpot} from './seepSpread';
const RED_CORNER_TURN_DURATION_MS=560;
const MAX_RED_CORNER_FLYING_PAGES=3;
const MAX_PENDING_RED_CORNER_TURNS=2;

type Turn={tilt:number;dir:number;from:number;to:number;p:number;target:number;startP:number;start:number;drag:boolean;duration:number;easeOut?:boolean};
export type BookHandle={go:(direction:number)=>void;setReduced:(v:boolean)=>void;destroy:()=>void};
export async function createBook(host:HTMLElement,onChange:(index:number)=>void,onReady:()=>void,onError:()=>void):Promise<BookHandle>{
 if(new URLSearchParams(location.search).get('mode')==='flat'){onError();return {go:()=>{},setReduced:()=>{},destroy:()=>{}};}
 let renderer:THREE.WebGLRenderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});}catch{onError();return {go:()=>{},setReduced:()=>{},destroy:()=>{}};}
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
 const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(40,1,.1,100);camera.position.set(0,0,5.2);camera.lookAt(0,0,0);
 scene.add(new THREE.HemisphereLight('#ffffff','#a1aeaf',1.5));const light=new THREE.DirectionalLight('#ffffff',2);light.position.set(-8.4,3.12,9.84);light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.camera.left=-1.92;light.shadow.camera.right=2.4;light.shadow.camera.top=2.04;light.shadow.camera.bottom=-2.52;light.shadow.camera.near=3.6;light.shadow.camera.far=15.84;light.shadow.bias=-.001;scene.add(light);
 const book=new THREE.Group();scene.add(book);
 const materials:THREE.Material[]=[];
 const pageWidth=PAGE_WIDTH,pageHeight=PAGE_HEIGHT;
 const grain=await new THREE.TextureLoader().loadAsync(assetUrl('paper-grain.webp'));grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const lampIntensity={value:1};
 const paper=()=>{const m=paperMaterial(grain,lampIntensity);materials.push(m);return m;};
 const mat=(color:string)=>{const m=new THREE.MeshStandardMaterial({color,roughness:.98,metalness:0});materials.push(m);return m;};
 const pageBlock=new THREE.Group();book.add(pageBlock);
 for(let i=0;i<7;i++)for(const side of [-1,1]){const layer=new THREE.Mesh(restGeometry(side<0,.31+i*.1),mat('#E8E9D8'));layer.userData.side=side;layer.userData.rank=i;layer.position.set(side*pageWidth/2,0,-(i+1)*.004);layer.receiveShadow=true;pageBlock.add(layer);}
 const left=new THREE.Mesh(restGeometry(true),paper());left.position.x=-pageWidth/2;left.castShadow=true;left.receiveShadow=true;book.add(left);
 const right=new THREE.Mesh(restGeometry(false),paper());right.position.x=pageWidth/2;right.castShadow=true;right.receiveShadow=true;book.add(right);
 const geo=new THREE.PlaneGeometry(pageWidth,pageHeight,64,88);geo.translate(pageWidth/2,0,0);
 const front=new THREE.Mesh(geo,paper());front.castShadow=true;front.receiveShadow=true;book.add(front);
 const backGeo=geo.clone();const rearUV=backGeo.attributes.uv;for(let i=0;i<rearUV.count;i++)rearUV.setX(i,1-rearUV.getX(i));const bm=paper();bm.side=THREE.BackSide;bm.normalScale.negate();const rear=new THREE.Mesh(backGeo,bm);rear.castShadow=true;rear.receiveShadow=true;book.add(rear);
 const spine=new THREE.Mesh(new THREE.BoxGeometry(.008,pageHeight,.025),mat('#89927c'));spine.position.z=.016;book.add(spine);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.15}));floor.position.z=-.09;floor.receiveShadow=true;book.add(floor);
 const assets=await loadAssets();const tex=allPages.map(p=>pageTexture(p,assets));
 for(const {lampOff,embossMap,craftMap} of tex){if(lampOff)renderer.initTexture(lampOff);if(embossMap)renderer.initTexture(embossMap);if(craftMap)renderer.initTexture(craftMap);}
 let index=0,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,destroyed=false,visible:Page[]=[],approach=0,proximity=0,speed=0,lastPointer:{x:number;y:number;t:number}|null=null;
 let curlTilt=0,hoverDir=0,hoverProgress=0,lastHoverDir=0,holdTimer:number|null=null,holdActive=false,holdCount=0;
 const clearHold=()=>{if(holdTimer!==null)clearTimeout(holdTimer);holdTimer=null;};
 let nameTarget=0,nameProgress=0,nameDirty=false;
 let lastBittenTick=0;
 const p12Page=pages.find(p=>p.key==='chapter-2-reflection');
 const redactionProgress=new Array<number>(REDACTION_COUNT).fill(0);
 let redactionHover=-1,redactionDirty=false;
 const COMPANION_AUTO=[0,1,2,3] as const;
 let companionHover=-1,companionActive=-1,companionReveal=0,companionDirty=false;
 const COLLAGE_AUTO=[0,26,1,3,16,8,10,6,7,12,11,19,38,2,41,4] as const;
 let collageHover=-1,collageActive=-1,collageReveal=0,collageDirty=false;
 let lastStreamPaint=0,streamActive=false;
 let lastJinkouPaint=0,jinkouActive=false;
 let lastDescentPaint=0,descentActive=false;
 let lastVoltage=0;
 let lastFossilPaint=0,fossilActive=false;
 let lastFadePaint=0,fadeActive=false;
 let lastGlowPaint=0,glowActive=false,glowFinished=false;
 let lastSettled=performance.now();
 const spreadEntered=new Map<number,number>();
 const finePointer=matchMedia('(hover: hover) and (pointer: fine)');
 let turn:Turn|null=null;
 const pendingRedCornerTurns:(-1|1)[]=[];
 const clearRedCornerTurns=()=>{pendingRedCornerTurns.length=0;};
 const redCornerVisibility=()=>{if(document.hidden)clearRedCornerTurns();};
 let handDrag:{x:number;y:number;palm:number;direction?:-1|1;targetP:number;targetTilt:number;velocityP:number;samples:{t:number;p:number}[]}|null=null;
 let lastDeformTurn:Turn|null=null,lastDeformP=-1,lastDeformTilt=0;
 let paperDrag=false;
 let lastManualInput=-Infinity;
 const carried:{front:THREE.Mesh;rear:THREE.Mesh;state:Turn}[]=[];
 const setTurnDuration=(duration:number)=>{if(turn)turn.duration=duration;};
 const max=()=>lastSpread;
 const spreadOf=(p:Page)=>p===cover?0:p===back?max():Math.floor((p.id-1)/2)+1;
 const sheetWeight=(leaf:number,p:number)=>stackWeight(leaf,p,pages.length/2);
 const spread=(n:number):Page[]=>n===0?[cover]:n===max()?[back]:[pages[(n-1)*2],pages[(n-1)*2+1]];
 const map=(mesh:THREE.Mesh,p:Page)=>{
  const material=mesh.material as ReturnType<typeof paperMaterial>;
  const reverse=p.id%2===1;
  const opposite=allPages[reverse?p.id-1:p.id+1];
  const interiorSide=p===cover||p===back ? 0 : reverse ? -1 : 1;
  material.setPrint(tex[p.id].texture,tex[opposite.id].texture,p.bg,opposite.bg,interiorSide,seepLampSpot(p),tex[p.id].lampOff,tex[p.id].embossMap,tex[p.id].craftMap,tex[p.id].foilColor,tex[p.id].foilHolo);
  mesh.userData.page=p;
 };
 const centerOffset=(n:number)=>bookCenterOffset(n,max());
 const boundary=(t:Turn)=>t.from===0||t.to===0||t.from===max()||t.to===max();
 function surface(mesh:THREE.Mesh,p:Page|null,isLeft:boolean){
  mesh.visible=!!p;if(!p)return;map(mesh,p);mesh.position.x=(isLeft?-1:1)*pageWidth/2;
  mesh.geometry.dispose();mesh.geometry=restGeometry(isLeft,sheetWeight(Math.floor(p.id/2),p.id%2?1:0));
 }
 function piles(){for(const child of pageBlock.children){const layer=child as THREE.Mesh,surface=layer.userData.side<0?left:right;layer.visible=surface.visible;if(!surface.visible)continue;layer.geometry.dispose();layer.geometry=surface.geometry.clone();layer.position.set(surface.position.x,0,-(layer.userData.rank+1)*.004);}}
 function settle(){visible=spread(index);book.position.x=centerOffset(index);spine.visible=false;
  surface(left,index===max()?back:visible.length===2?visible[0]:null,true);
  surface(right,index===0?cover:visible.length===2?visible[1]:null,false);piles();
  if(carried.length){restoreLandingPage();piles();}
  front.visible=rear.visible=false;lastSettled=performance.now();
  approach=0;hoverDir=0;hoverProgress=0;lastHoverDir=0;onChange(index);
 }
 function resize(){
  const w=host.clientWidth,h=host.clientHeight;if(w<=0||h<=0)return;
  renderer.setSize(w,h);camera.aspect=w/h;
  // Prioritize a large resting spread; keep its scale stable during turns.
  const occupancy=.88,tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  camera.position.z=Math.max(pageHeight/(2*tan*occupancy),pageWidth/(tan*camera.aspect*occupancy))+.18;
  camera.updateProjectionMatrix();
 }

 function start(dir:number,drag=false){
  nameTarget=0;redactionHover=-1;companionHover=-1;collageHover=-1;
  if(turn){if(!drag&&!turn.drag&&dir===turn.dir&&turn.target===1&&!boundary(turn))carryAndCommit();else return;}
  if(index+dir<0||index+dir>max())return;
  // Cover turns share the spine with the leaves still in flight. Let those
  // leaves land naturally instead of removing them at the cover boundary.
  if(carried.some(item=>item.state.dir!==dir)){for(const item of carried)releaseCarried(item);carried.length=0;}
  const next=spread(index+dir),prev=spread(index);
  turn={tilt:curlTilt,dir,from:index,to:index+dir,p:0,target:1,startP:0,start:performance.now(),drag,duration:1180};
  front.visible=rear.visible=true;front.position.x=rear.position.x=0;
  // Cover and its inside page are the same moving leaf. Only the opposite
  // page is stationary during opening; the whole book shares one spine.
  if(index===0||index+dir===0){map(front,cover);map(rear,pages[0]);surface(left,null,true);surface(right,pages[1],false);}
  else if(index===max()||index+dir===max()){map(front,pages[pages.length-1]);map(rear,back);surface(left,pages[pages.length-2],true);surface(right,null,false);}
  else if(dir>0){map(front,prev[1]);map(rear,next[0]);surface(left,prev[0],true);surface(right,next[1],false);}
  else{map(front,next[1]);map(rear,prev[0]);surface(left,next[0],true);surface(right,prev[1],false);}
  if(carried.length)restoreLandingPage();
  piles();deform(turn,front,rear,0);
 }
 function deform(state:Turn,face:THREE.Mesh,reverse:THREE.Mesh,progress:number){
  const p=state.dir>0?progress:1-progress;
  face.position.x=reverse.position.x=0;
  if(boundary(state))book.position.x=THREE.MathUtils.lerp(centerOffset(state.from),centerOffset(state.to),progress);
  const leaf=state.dir>0?state.from:state.to,weight=sheetWeight(leaf,p);
  const a=face.geometry.attributes.position,b=reverse.geometry.attributes.position,uv=face.geometry.attributes.uv;
  const rearDz=p<.5?-.003:.003;
  for(let i=0;i<a.count;i++){const pt=curvedPoint(uv.getX(i),uv.getY(i),p,state.dir,state.tilt,.88,weight);a.setXYZ(i,pt[0],pt[1],pt[2]);b.setXYZ(i,pt[0],pt[1],pt[2]+rearDz);}
  a.needsUpdate=true;b.needsUpdate=true;face.geometry.computeVertexNormals();reverse.geometry.computeVertexNormals();
 }
 function carryCurrent(state:Turn){
  const a=new THREE.Mesh(geo.clone(),paper()),b=new THREE.Mesh(backGeo.clone(),paper());
  for(const [target,source] of [[a,front],[b,rear]]){
   target.material.side=source.material.side;
   (target.material as THREE.MeshStandardMaterial).normalScale.copy((source.material as THREE.MeshStandardMaterial).normalScale);
   map(target,source.userData.page as Page);
   target.castShadow=target.receiveShadow=true;
   target.position.copy(source.position);
   book.add(target);
  }
  carried.push({front:a,rear:b,state:{...state}});
 }
 // Keep the receiving pile's exposed print until its incoming leaf lands.
 // Advancing the next turn must not expose that incoming page prematurely.
 function restoreLandingPage(){
  const state=carried[0]?.state??turn;
  if(!state){
   surface(left,index===max()?back:visible.length===2?visible[0]:null,true);
   surface(right,index===0?cover:visible.length===2?visible[1]:null,false);return;
  }
  if(boundary(state)){
   if(state.from===0||state.to===0)surface(right,pages[1],false);
   else surface(left,pages[pages.length-2],true);return;
  }
  const previous=spread(state.from);
  if(state.dir>0)surface(left,previous[0],true);
  else surface(right,previous[1],false);
 }
 function carryAndCommit(){if(!turn)return;const previous=turn;if(!reduced){deform(previous,front,rear,previous.p);carryCurrent(previous);}index=previous.to;turn=null;settle();}
 function releaseCarried(item:typeof carried[number]){for(const m of [item.front,item.rear]){book.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();}}

 function releaseDrag(target:0|1,velocityP=0){
  if(!turn?.drag)return;
  turn.drag=false;
  turn.target=target;
  turn.startP=turn.p;
  turn.start=performance.now();
  turn.easeOut=true;
  const remaining=Math.max(.05,Math.abs(target-turn.p));
  const speedBoost=Math.min(.22,Math.abs(velocityP)*.10);
  turn.duration=Math.max(420,1080*(1-speedBoost)*Math.sqrt(remaining));
 }
 function takeManualControl(){
  lastManualInput=performance.now();
  clearRedCornerTurns();
  if(!handDrag&&!paperDrag)return;
  handDrag=null;
  paperDrag=false;
  if(turn?.drag){
   turn=null;
   settle();
   book.updateMatrixWorld(true);
  }
 }
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),basePlane=new THREE.Plane(new THREE.Vector3(0,0,1),0),pointOnPlane=new THREE.Vector3();let down:null|{x:number;y:number;dir:number;dragged:boolean;edge:boolean}=null;
 const hit=(e:PointerEvent)=>{const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);return ray.intersectObjects([left,right].filter(m=>m.visible))[0];};
 function curlAt(e:PointerEvent){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);if(!ray.ray.intersectPlane(basePlane,pointOnPlane))return 0;const x=visible.length===1?(index===0?pointOnPlane.x/pageWidth+.5:.5-pointOnPlane.x/pageWidth):Math.abs(pointOnPlane.x/pageWidth),y=pointOnPlane.y/pageWidth;return THREE.MathUtils.clamp(-.5*Math.atan2(y,Math.max(0,x))*Math.hypot(x,y),-Math.PI/4,Math.PI/4);}
 const pd=(e:PointerEvent)=>{takeManualControl();const h=hit(e);if(!h)return;const dir=index===max()?-1:h.object===left?-1:1;const u=h.uv!.x;const edge=visible.length===1||(dir===1?u>=.72:u<=.28);if(turn){if(turn.drag||turn.dir!==dir||turn.target!==1||boundary(turn))return;carryAndCommit();}curlTilt=curlAt(e);down={x:e.clientX,y:e.clientY,dir,dragged:false,edge};renderer.domElement.setPointerCapture(e.pointerId);clearHold();holdTimer=window.setTimeout(()=>{if(down?.edge&&!down.dragged&&!reduced){holdActive=true;holdCount=0;start(down.dir);if(turn)turn.duration=1200;}},220);};
 const pm=(e:PointerEvent)=>{if(down){const dx=e.clientX-down.x;if(Math.abs(dx)>40)holdActive=false;if(!down.dragged&&Math.abs(dx)>9&&!reduced){clearHold();start(down.dir,true);down.dragged=true;}if(turn?.drag){turn.tilt+=(curlAt(e)-turn.tilt)*.15;turn.p=THREE.MathUtils.clamp((-dx*down.dir)/(host.clientWidth*.8),0,1);}return;}
 if(turn||handDrag){nameTarget=0;redactionHover=-1;companionHover=-1;collageHover=-1;return;}const h=hit(e);nameTarget=finePointer.matches&&index===1&&h?.object===right&&overPrologueName(h.uv!.x,h.uv!.y)?1:0;
 redactionHover=finePointer.matches&&p12Page&&visible[visible.length-1]===p12Page&&h?.object===right?redactionIndexAt(h.uv!.x,h.uv!.y):-1;
 companionHover=finePointer.matches&&index===14&&h?.object===left?companionCellAt(h.uv!.x,h.uv!.y):-1;
 collageHover=finePointer.matches&&index===18&&h&&(h.object===left||h.object===right)?collageSongAt(h.object===left,h.uv!.x,h.uv!.y):-1;hoverDir=h&&visible.length===2&&((h.object===right&&h.uv!.x>.72)||(h.object===left&&h.uv!.x<.28))?(h.object===left?-1:1):0;if(hoverDir&&index+hoverDir>=0&&index+hoverDir<=max()&&spread(index+hoverDir).length===2)curlTilt=curlAt(e);else hoverDir=0;const p=h?(h.object===left?visible[0]:visible[visible.length-1]):null;if(p?.interaction==='approach'){const d=Math.hypot(h!.uv!.x-.5,h!.uv!.y-.55);proximity=1-THREE.MathUtils.clamp(d*2.4,0,1);const t=performance.now();if(lastPointer)speed=Math.hypot(e.clientX-lastPointer.x,e.clientY-lastPointer.y)*1000/Math.max(16,t-lastPointer.t);lastPointer={x:e.clientX,y:e.clientY,t};}else{proximity=0;lastPointer=null;}
 renderer.domElement.style.cursor=h?'pointer':'default';};
 const pu=()=>{clearHold();if(holdActive){holdActive=false;down=null;return;}if(!down)return;if(turn?.drag)releaseDrag(turn.p>=.2?1:0);else if(!turn&&down.edge)start(down.dir);down=null;};
 const pc=()=>{clearHold();holdActive=false;if(down)releaseDrag(0);down=null;};
 renderer.domElement.addEventListener('pointerdown',pd);renderer.domElement.addEventListener('pointermove',pm);renderer.domElement.addEventListener('pointerup',pu);renderer.domElement.addEventListener('pointercancel',pc);
 renderer.domElement.addEventListener('pointerleave',()=>{hoverDir=0;proximity=0;nameTarget=0;redactionHover=-1;companionHover=-1;collageHover=-1;});
 const ro=new ResizeObserver(resize);ro.observe(host);settle();resize();onReady();let frame=0;
 let previousFrame=performance.now();
 function animate(now:number){if(destroyed)return;frame=requestAnimationFrame(animate);
 const dt=Math.min(50,now-previousFrame);previousFrame=now;
 const oldName=nameProgress;
 nameProgress=reduced?nameTarget:nameProgress+(nameTarget-nameProgress)*(1-Math.exp(-dt/115));
 if(Math.abs(nameProgress-nameTarget)<.001)nameProgress=nameTarget;
 if(nameProgress!==oldName)nameDirty=true;
 // Restore a clean printed plate, then only upload P02 while its ink changes.
 if(nameDirty){const p=pages[1];paint(p,tex[p.id].canvas,assets,{time:0,approach:0,reduced,nameMorph:nameProgress});tex[p.id].texture.needsUpdate=true;nameDirty=false;}

 let landed=false;
 for(let i=carried.length-1;i>=0;i--){const item=carried[i],t=Math.min(1,(now-item.state.start)/item.state.duration);const p=item.state.startP+(item.state.target-item.state.startP)*.5*(1-Math.cos(t*Math.PI));deform(item.state,item.front,item.rear,p);if(t>=1){releaseCarried(item);carried.splice(i,1);landed=true;}}
 if(landed){lastSettled=now;restoreLandingPage();piles();}
 if(turn){if(!turn.drag){const t=Math.min(1,(now-turn.start)/(reduced?140:turn.duration));const ease=turn.easeOut?1-(1-t)**3:.5*(1-Math.cos(t*Math.PI));turn.p=turn.startP+(turn.target-turn.startP)*ease;
  const lead=.15-.10*Math.min(holdCount/20,1);
  if(holdActive&&down&&!boundary(turn)&&t>=lead&&turn.to+down.dir>=0&&turn.to+down.dir<=max()){
   const previous=turn;deform(previous,front,rear,previous.p);carryCurrent(previous);index=previous.to;turn=null;settle();holdCount++;start(down.dir);setTurnDuration(1200-700*Math.min(holdCount/20,1));
  }else if(t>=1){index=turn.target===1?turn.to:turn.from;turn=null;settle();}
 }else if(handDrag&&handDrag.direction!==undefined){
  const follow=1-Math.exp(-dt/34);
  turn.p+=(handDrag.targetP-turn.p)*follow;
  turn.tilt+=(handDrag.targetTilt-turn.tilt)*follow;
  if(Math.abs(handDrag.targetP-turn.p)<.0005)turn.p=handDrag.targetP;
  if(Math.abs(handDrag.targetTilt-turn.tilt)<.0005)turn.tilt=handDrag.targetTilt;
 }if(turn){const renderP=reduced&&!paperDrag?(turn.p>.5?1:0):turn.p;if(turn!==lastDeformTurn||renderP!==lastDeformP||turn.tilt!==lastDeformTilt){deform(turn,front,rear,renderP);lastDeformTurn=turn;lastDeformP=renderP;lastDeformTilt=turn.tilt;}}}else{lastDeformTurn=null;}

 if(!turn){hoverProgress+=((hoverDir&&!reduced?.03:0)-hoverProgress)*.045;if(hoverProgress>.0001&&visible.length===2){const d=hoverDir||lastHoverDir||1;if(d!==lastHoverDir){const next=spread(index+d);if(next.length===2){if(d>0){map(front,visible[1]);map(rear,next[0]);}else{map(front,next[1]);map(rear,visible[0]);}}lastHoverDir=d;}front.visible=d>0;rear.visible=d<0;const pos=geo.attributes.position,rpos=backGeo.attributes.position,uv=geo.attributes.uv;const hp=d>0?hoverProgress:1-hoverProgress,rearDz=d>0?-.003:.003,w=sheetWeight(d>0?index:index-1,hp);for(let i=0;i<pos.count;i++){const pt=curvedPoint(uv.getX(i),uv.getY(i),hp,d,curlTilt,.88,w);pos.setXYZ(i,pt[0],pt[1],pt[2]);rpos.setXYZ(i,pt[0],pt[1],pt[2]+rearDz);}front.position.x=rear.position.x=0;pos.needsUpdate=true;rpos.needsUpdate=true;geo.computeVertexNormals();backGeo.computeVertexNormals();}else{front.visible=rear.visible=false;lastHoverDir=0;}}
 approach+=(proximity*Math.exp(-speed/500)-approach)*.06;speed*=.94;
 consumeRedCornerTurn();
 const renderedPages=new Set<Page>();
 const renderedSpreads=new Set<number>();
 const collectVisible=(mesh:THREE.Mesh)=>{
  if(!mesh.visible)return;
  const p=mesh.userData.page as Page|undefined;
  if(!p)return;
  renderedPages.add(p);
  renderedSpreads.add(spreadOf(p));
 };
 collectVisible(left);collectVisible(right);collectVisible(front);collectVisible(rear);
 for(const item of carried){collectVisible(item.front);collectVisible(item.rear);}
 for(const s of renderedSpreads)if(!spreadEntered.has(s))spreadEntered.set(s,now);
 for(const s of [...spreadEntered.keys()])if(!renderedSpreads.has(s))spreadEntered.delete(s);
 const spreadSec=(s:number)=>Math.max(0,(now-(spreadEntered.get(s)??now))/1000);

 const nextBittenTick=renderedSpreads.has(2)?bittenSecondTick(spreadSec(2),reduced):0;
 if(Math.abs(nextBittenTick-lastBittenTick)>.0005||(nextBittenTick===0&&lastBittenTick!==0)){
  for(const p of [pages[2],pages[3]]){
   paint(p,tex[p.id].canvas,assets,{time:0,approach:0,reduced,bittenTick:nextBittenTick});
   tex[p.id].texture.needsUpdate=true;
  }
  lastBittenTick=nextBittenTick;
 }
 // P12 redaction bars: continuous sequential reveal while visible (including during turns), with instant hover takeover.
 const p12Visible=!!p12Page&&renderedPages.has(p12Page);
 let redactionAuto=-1;
 if(p12Visible&&!reduced&&redactionHover<0){
  const slot=spreadSec(6)%8.8;
  const idx=Math.floor(slot/2.2);
  if(slot-idx*2.2<1.35)redactionAuto=idx;
 }
 for(let i=0;i<REDACTION_COUNT;i++){
  const active=p12Visible&&(redactionHover>=0?redactionHover===i:redactionAuto===i);
  const target=active?1:0;
  const prev=redactionProgress[i];
  const tau=target>prev?170:140;
  let next=reduced?target:prev+(target-prev)*(1-Math.exp(-dt/tau));
  if(Math.abs(next-target)<.002)next=target;
  if(next!==prev){redactionProgress[i]=next;redactionDirty=true;}
 }
 if(redactionDirty&&p12Page){
  paint(p12Page,tex[p12Page.id].canvas,assets,{time:0,approach:0,reduced,redactions:redactionProgress});
  tex[p12Page.id].texture.needsUpdate=true;
  redactionDirty=false;
 }
 // P27–28 paired cyanotype crop cells: continuous pairing cycle while visible, instant hover override.
 let compDesired=-1;
 if(renderedSpreads.has(14)){
  if(companionHover>=0)compDesired=companionHover;
  else if(!reduced){
   const slot=spreadSec(14)%9.2;
   const idx=Math.floor(slot/2.3);
   if(slot-idx*2.3<1.85)compDesired=COMPANION_AUTO[idx];
  }
 }
 const compTarget=compDesired>=0?1:0;
 if(compDesired>=0&&compDesired!==companionActive){companionActive=compDesired;companionDirty=true;}
 const prevComp=companionReveal;
 const compTau=compTarget>prevComp?150:140;
 companionReveal=reduced?compTarget:prevComp+(compTarget-prevComp)*(1-Math.exp(-dt/compTau));
 if(Math.abs(companionReveal-compTarget)<.002)companionReveal=compTarget;
 if(companionReveal===0&&companionActive>=0){companionActive=-1;companionDirty=true;}
 if(companionReveal!==prevComp)companionDirty=true;
 if(companionDirty){
  for(const p of [pages[26],pages[27]]){
   paint(p,tex[p.id].canvas,assets,{time:0,approach:0,reduced,companionCell:companionActive,companionReveal});
   tex[p.id].texture.needsUpdate=true;
  }
  companionDirty=false;
 }
 // P35–36 42-song title spotlight: continuous one-title cycle while visible, instant hover override.
 let colDesired=-1;
 if(renderedSpreads.has(18)){
  if(collageHover>=0)colDesired=collageHover;
  else if(!reduced){
   const slot=spreadSec(18)%(COLLAGE_AUTO.length*2.6);
   const idx=Math.floor(slot/2.6);
   if(slot-idx*2.6<2.2)colDesired=COLLAGE_AUTO[idx];
  }
 }
 const colTarget=colDesired>=0?1:0;
 if(colDesired>=0&&colDesired!==collageActive){collageActive=colDesired;collageDirty=true;}
 const prevCol=collageReveal;
 const colTau=colTarget>prevCol?150:140;
 collageReveal=reduced?colTarget:prevCol+(colTarget-prevCol)*(1-Math.exp(-dt/colTau));
 if(Math.abs(collageReveal-colTarget)<.002)collageReveal=colTarget;
 if(collageReveal===0&&collageActive>=0){collageActive=-1;collageDirty=true;}
 if(collageReveal!==prevCol)collageDirty=true;
 if(collageDirty){
  for(const p of [pages[34],pages[35]]){
   paint(p,tex[p.id].canvas,assets,{time:0,approach:0,reduced,collageSong:collageActive,collageReveal});
   tex[p.id].texture.needsUpdate=true;
  }
  collageDirty=false;
 }
 // P09–10 (上辺の私自身なんだよ · 沈香学): rising incense ring, 5-line surface sweep & soft. tremble.
 if(!reduced&&renderedSpreads.has(5)){
  if(!jinkouActive||now-lastJinkouPaint>=33){
   for(const p of [pages[8],pages[9]]){
    paint(p,tex[p.id].canvas,assets,{time:spreadSec(5)+.001,approach:0,reduced});
    tex[p.id].texture.needsUpdate=true;
   }
   lastJinkouPaint=now;jinkouActive=true;
  }
 }else if(jinkouActive){
  for(const p of [pages[8],pages[9]]){
   paint(p,tex[p.id].canvas,assets,{time:0,approach:0,reduced});
   tex[p.id].texture.needsUpdate=true;
  }
  jinkouActive=false;
 }
 // P13–14 (上辺の私自身なんだよ): drifting fine lyrics clipped inside bold 味方 / on your side letters.
 if(!reduced&&renderedSpreads.has(7)){
  if(!streamActive||now-lastStreamPaint>=33){
   for(const p of [pages[12],pages[13]]){
    paint(p,tex[p.id].canvas,assets,{time:spreadSec(7),approach:0,reduced});
    tex[p.id].texture.needsUpdate=true;
   }
   lastStreamPaint=now;streamActive=true;
  }
 }else if(streamActive){
  for(const p of [pages[12],pages[13]]){
   paint(p,tex[p.id].canvas,assets,{time:0,approach:0,reduced});
   tex[p.id].texture.needsUpdate=true;
  }
  streamActive=false;
 }
 // P15–16 (奥底に眠るルーツ): descending depth-gauge marker, breathing ROOTS echo & CRT scanline.
 if(!reduced&&renderedSpreads.has(8)){
  if(!descentActive||now-lastDescentPaint>=33){
   for(const p of [pages[14],pages[15]]){
    paint(p,tex[p.id].canvas,assets,{time:spreadSec(8)+.001,approach:0,reduced});
    tex[p.id].texture.needsUpdate=true;
   }
   lastDescentPaint=now;descentActive=true;
  }
 }else if(descentActive){
  for(const p of [pages[14],pages[15]]){
   paint(p,tex[p.id].canvas,assets,{time:0,approach:0,reduced});
   tex[p.id].texture.needsUpdate=true;
  }
  descentActive=false;
 }
 // P21–22 (低血ボルト): deterministic low-voltage CRT discharge bursts (continuous while visible).
 const voltTime=renderedSpreads.has(11)?spreadSec(11)+.001:0;
 const nextVolt=lowVoltageBurst(voltTime,reduced);
 if(nextVolt!==lastVoltage){
  for(const p of [pages[20],pages[21]]){
   paint(p,tex[p.id].canvas,assets,{time:voltTime,approach:0,reduced});
   tex[p.id].texture.needsUpdate=true;
  }
  lastVoltage=nextVolt;
 }
 // P31–32 (ろんりねす fossil spread): slow 6s 哀愁濃度 breathing tide.
 if(!reduced&&renderedSpreads.has(16)){
  if(!fossilActive||now-lastFossilPaint>=42){
   for(const p of [pages[30],pages[31]]){
    paint(p,tex[p.id].canvas,assets,{time:spreadSec(16),approach:0,reduced});
    tex[p.id].texture.needsUpdate=true;
   }
   lastFossilPaint=now;fossilActive=true;
  }
 }else if(fossilActive){
  for(const p of [pages[30],pages[31]]){
   paint(p,tex[p.id].canvas,assets,{time:0,approach:0,reduced});
   tex[p.id].texture.needsUpdate=true;
  }
  fossilActive=false;
 }
 const seepPage=[...renderedPages].find(p=>tex[p.id].lampOff);
 lampIntensity.value=seepPage?getBrokenBulbIntensity(spreadSec(spreadOf(seepPage)),reduced):1;
 const activeFadePages=[...renderedPages].filter(p=>p.interaction==='fade');
 if(activeFadePages.length){
  if(!fadeActive||now-lastFadePaint>=100){
   for(const p of activeFadePages){
    paint(p,tex[p.id].canvas,assets,{time:spreadSec(spreadOf(p)),approach,reduced});
    tex[p.id].texture.needsUpdate=true;
   }
   lastFadePaint=now;fadeActive=true;
  }
 }else fadeActive=false;
 const activeGlowPages=[...renderedPages].filter(p=>p.interaction==='glow');
 if(activeGlowPages.length){
  const glowTime=spreadSec(spreadOf(activeGlowPages[0]));
  const glowCadence=glowTime<THUNDER_DURATION?33:42;
  if((!reduced&&(!glowActive||now-lastGlowPaint>=glowCadence))||(reduced&&!glowFinished)){
   for(const p of activeGlowPages){
    paint(p,tex[p.id].canvas,assets,{time:reduced?THUNDER_DURATION:glowTime,approach,reduced});
    tex[p.id].texture.needsUpdate=true;
   }
   lastGlowPaint=now;glowActive=true;
   if(reduced)glowFinished=true;
  }
 }else{glowActive=false;glowFinished=false;}
 renderer.render(scene,camera);}
 frame=requestAnimationFrame(animate);
 const go=(dir:number)=>{curlTilt=0;if(index===max()&&dir>0){clearHold();holdActive=false;down=null;for(const item of carried)releaseCarried(item);carried.length=0;index=0;turn=null;settle();}else start(dir);};
 const canStartTurn=()=>!destroyed&&!document.hidden&&!turn&&!carried.length&&!down&&!handDrag;
 const canCarryPinchTurn=()=>!!turn&&!turn.drag&&turn.target===1&&turn.p>=.68&&!boundary(turn);
 const canPinch=()=>!reduced&&!destroyed&&!document.hidden&&!down&&!handDrag&&(canStartTurn()||canCarryPinchTurn());
 const freshGesture=(time:number)=>time>=Math.max(lastSettled,lastManualInput);
 function updateHandDrag(x:number,y:number,time:number,opening=false){
  if(!handDrag)return;
  const dx=x-handDrag.x,dy=y-handDrag.y;
  if(handDrag.direction===undefined){
   const dir=pinchDragDirection(dx,dy,handDrag.palm);
   if(dir===undefined)return;
   const baseIndex=canCarryPinchTurn()?turn!.to:index;
   if(baseIndex+dir<0||baseIndex+dir>max()){
    handDrag.x=x;handDrag.y=y;
    return;
   }
   if(canCarryPinchTurn())carryAndCommit();
   if(turn)return;
   curlTilt=-.16;
   start(dir,true);
   handDrag.direction=dir;
   handDrag.samples.length=0;
   handDrag.samples.push({t:time,p:0});
  }
  if(turn?.drag&&handDrag.direction!==undefined){
   const nextP=pinchDragProgress(dx,handDrag.direction,handDrag.palm);
   handDrag.targetP=nextP;
   handDrag.targetTilt=THREE.MathUtils.clamp(-.16+dy*.9,-.55,.55);
   if(!opening){
    handDrag.samples.push({t:time,p:nextP});
    while(handDrag.samples.length>2&&time-handDrag.samples[0].t>95)handDrag.samples.shift();
    const first=handDrag.samples[0];
    const dtSec=(time-first.t)/1000;
    if(dtSec>=.016)handDrag.velocityP=(nextP-first.p)/dtSec;
   }
  }
 }
 function onPinch(event:PinchEvent,time:number):boolean{
  if(destroyed)return false;
  if(event.kind==='grab'){
   if(!canPinch()||!freshGesture(time))return false;
   const anchorX=event.anchorX??event.x,anchorY=event.anchorY??event.y;
   handDrag={x:anchorX,y:anchorY,palm:event.palm,targetP:0,targetTilt:-.16,velocityP:0,samples:[]};
   nameTarget=0;hoverDir=0;hoverProgress=0;lastHoverDir=0;proximity=0;
   if(anchorX!==event.x||anchorY!==event.y)updateHandDrag(event.x,event.y,time,false);
   return true;
  }
  if(!handDrag)return false;
  if(event.kind==='move'){
   handDrag.palm=event.palm;
   updateHandDrag(event.x,event.y,time,!!event.opening);
   return true;
  }
  if(event.kind==='release'&&event.x!==undefined&&event.y!==undefined&&turn?.drag){
   updateHandDrag(event.x,event.y,time,true);
  }
  const releaseState=handDrag;
  handDrag=null;
  if(event.kind==='release'&&turn?.drag){
   const progress=Math.max(turn.p,releaseState.targetP);
   const vel=releaseState.velocityP;
   const commit=vel<-.35?progress>=.55:(progress>=.32||(progress>=.15&&vel>.38));
   releaseDrag(commit?1:0,vel);
  }else if(event.kind==='release'&&!turn&&event.x!==undefined&&event.y!==undefined){
   const dir=pinchDragDirection(event.x-releaseState.x,event.y-releaseState.y,releaseState.palm);
   if(dir!==undefined&&index+dir>=0&&index+dir<=max()){
    curlTilt=-.16;
    start(dir);
    setTurnDuration(1080);
   }
  }else{
   releaseDrag(0);
  }
  return true;
 }
 const canPaper=()=>paperDrag||canStartTurn();
 function onPaper(event:PageTurnEvent,time:number,animateLanding=false){
  if(destroyed)return;
  if(event.kind==='track'){
   if(!paperDrag){
    if(!canStartTurn()||!freshGesture(time)||index+event.direction<0||index+event.direction>max())return;
    curlTilt=0;
    hoverDir=hoverProgress=lastHoverDir=proximity=0;
    start(event.direction,true);
    paperDrag=true;
   }
   if(turn?.drag)turn.p=event.progress;
   return;
  }
  if(!paperDrag)return;
  paperDrag=false;
  if(event.kind==='cancel'){
   releaseDrag(0);
  }else if(animateLanding){
   releaseDrag(event.complete?1:0);
  }else if(turn?.drag){
   index=event.complete?turn.to:turn.from;
   turn=null;
   settle();
  }
 }
 function redCornerBoundary(dir:-1|1,from:number):RedCornerTurnResult|undefined{
  if(from===0&&dir<0)return 'first-page';
  if(from===max()&&dir>0)return 'last-page';
 }

 function startRedCornerTurn(dir:-1|1){
  curlTilt=0;
  start(dir);
  setTurnDuration(RED_CORNER_TURN_DURATION_MS);
 }

 function consumeRedCornerTurn(){
  if(!pendingRedCornerTurns.length||!canStartTurn())return;
  const dir=pendingRedCornerTurns.shift()!;
  if(!redCornerBoundary(dir,index))startRedCornerTurn(dir);
 }

 function onRedCornerTurn(dir:-1|1):RedCornerTurnResult{
  if(destroyed||document.hidden)return 'busy';
  const activeDestination=turn?.target===1&&!turn.drag?turn.to:index;
  const destination=pendingRedCornerTurns.reduce<number>((spread,queued)=>spread+queued,activeDestination);
  const edge=redCornerBoundary(dir,destination);
  if(edge)return edge;

  if(!pendingRedCornerTurns.length&&canStartTurn()){
   startRedCornerTurn(dir);
   return 'turned';
  }

  if(!pendingRedCornerTurns.length&&!down&&!handDrag&&!paperDrag
    &&turn&&!turn.drag&&turn.target===1&&turn.dir===dir&&!boundary(turn)
    &&activeDestination+dir>0&&activeDestination+dir<max()
    &&carried.length+1<MAX_RED_CORNER_FLYING_PAGES){
   carryAndCommit();
   startRedCornerTurn(dir);
   return 'chained';
  }

  if(pendingRedCornerTurns.length>=MAX_PENDING_RED_CORNER_TURNS)return 'busy';
  pendingRedCornerTurns.push(dir);
  return 'queued';
 }

 document.addEventListener('visibilitychange',redCornerVisibility);
 window.addEventListener('pagehide',clearRedCornerTurns);
 const stopHandCamera=startHandCamera({
  onRedCornerTurn,
  onPinch,canPinch,onPaper,canPaper,
 });
 return {go:dir=>{takeManualControl();go(dir);},setReduced:v=>{reduced=v;
  for(const p of visible)if(p.interaction==='glow'){paint(p,tex[p.id].canvas,assets,{time:THUNDER_DURATION,approach:0,reduced});tex[p.id].texture.needsUpdate=true;}glowFinished=true;
  if(v){takeManualControl();clearHold();holdActive=false;down=null;for(const item of carried)releaseCarried(item);carried.length=0;if(turn){index=turn.target===1?turn.to:turn.from;turn=null;settle();}}},destroy:()=>{destroyed=true;clearRedCornerTurns();document.removeEventListener('visibilitychange',redCornerVisibility);window.removeEventListener('pagehide',clearRedCornerTurns);stopHandCamera();clearHold();cancelAnimationFrame(frame);for(const item of carried)releaseCarried(item);ro.disconnect();for(const t of tex){t.texture.dispose();t.lampOff?.dispose();t.embossMap?.dispose();t.craftMap?.dispose();}scene.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});materials.forEach(m=>m.dispose());grain.dispose();renderer.dispose();renderer.domElement.remove();}};
}
