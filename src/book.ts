import {paperMaterial} from './paperMaterial';
import {THUNDER_DURATION} from './thunderExposure';
import {overPrologueName} from './nameMorph';
import {startHandCamera, type HandCameraHandle} from './handCamera';
import {createExhibitionController, type ExhibitionPhase} from './exhibitionMode';
import type {RedCornerTurnResult} from './redCornerBridge';
import type {PageTurnEvent} from './physicalPage';
import {pinchDragDirection,pinchDragProgress,type PinchEvent} from './handPinch';
import {PAGE_WIDTH,PAGE_HEIGHT,restGeometry,updateRestGeometry,deformPageGeometries,stackWeight,bookCenterOffset} from './paperGeometry';
import * as THREE from 'three';
import {assetUrl} from './assetUrl';
import {allPages,cover,back,pages,lastSpread,type Page} from './content';
import {bittenSecondTick,buildPageCraft,companionCellAt,getBrokenBulbIntensity,loadAssets,lowVoltageBurst,pageTexture,paint} from './painter';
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
 let renderer:THREE.WebGLRenderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'default'});}catch{onError();return {go:()=>{},setReduced:()=>{},destroy:()=>{}};}
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
 const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(40,1,.1,100);camera.position.set(0,0,5.2);camera.lookAt(0,0,0);
 scene.add(new THREE.HemisphereLight('#ffffff','#a1aeaf',1.5));const light=new THREE.DirectionalLight('#ffffff',2);light.position.set(-8.4,3.12,9.84);light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.camera.left=-1.92;light.shadow.camera.right=2.4;light.shadow.camera.top=2.04;light.shadow.camera.bottom=-2.52;light.shadow.camera.near=3.6;light.shadow.camera.far=15.84;light.shadow.bias=-.001;scene.add(light);
 const book=new THREE.Group();scene.add(book);
 const materials:THREE.Material[]=[];
 const pageWidth=PAGE_WIDTH,pageHeight=PAGE_HEIGHT;
 const grain=await new THREE.TextureLoader().loadAsync(assetUrl('paper-grain.webp'));grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const lampIntensity={value:1};
 const paper=()=>{const m=paperMaterial(grain,lampIntensity);materials.push(m);return m;};
 const mat=(color:string)=>{const m=new THREE.MeshStandardMaterial({color,roughness:.98,metalness:0});materials.push(m);return m;};
 const left=new THREE.Mesh(restGeometry(true),paper());left.position.x=-pageWidth/2;left.castShadow=true;left.receiveShadow=true;
 const right=new THREE.Mesh(restGeometry(false),paper());right.position.x=pageWidth/2;right.castShadow=true;right.receiveShadow=true;
 const pageBlock=new THREE.Group();book.add(pageBlock);
 const pileMat=mat('#E8E9D8');
 for(let i=0;i<7;i++)for(const side of [-1,1]){const layer=new THREE.Mesh(side<0?left.geometry:right.geometry,pileMat);layer.userData.side=side;layer.userData.rank=i;layer.position.set(side*pageWidth/2,0,-(i+1)*.004);layer.receiveShadow=true;pageBlock.add(layer);}
 book.add(left);book.add(right);
 const geo=new THREE.PlaneGeometry(pageWidth,pageHeight,64,88);geo.translate(pageWidth/2,0,0);
 const front=new THREE.Mesh(geo,paper());front.castShadow=true;front.receiveShadow=true;book.add(front);
 const backGeo=geo.clone();const rearUV=backGeo.attributes.uv;for(let i=0;i<rearUV.count;i++)rearUV.setX(i,1-rearUV.getX(i));const bm=paper();bm.side=THREE.BackSide;bm.normalScale.negate();const rear=new THREE.Mesh(backGeo,bm);rear.castShadow=true;rear.receiveShadow=true;book.add(rear);
 const spine=new THREE.Mesh(new THREE.BoxGeometry(.008,pageHeight,.025),mat('#89927c'));spine.position.z=.016;book.add(spine);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.15}));floor.position.z=-.09;floor.receiveShadow=true;book.add(floor);
 const assets=await loadAssets();
 type PagePlate=ReturnType<typeof pageTexture>;
 const tex=new Array<PagePlate|undefined>(allPages.length);
 let needsRender=true,needsShadow=true,contextLost=false;
 const markDirty=(shadow=false)=>{needsRender=true;if(shadow)needsShadow=true;};
 const getPlate=(id:number,deferCraft=false):PagePlate=>{
  let plate=tex[id];
  if(!plate){
   plate=pageTexture(allPages[id],assets,deferCraft);
   renderer.initTexture(plate.texture);
   if(plate.lampOff)renderer.initTexture(plate.lampOff);
   if(plate.embossMap)renderer.initTexture(plate.embossMap);
   if(plate.craftMap)renderer.initTexture(plate.craftMap);
   tex[id]=plate;
  }else if(!deferCraft&&plate.craftPending){
   ensureCraft(id);
  }
  return plate;
 };
 const ensureCraft=(id:number):boolean=>{
  const plate=tex[id];
  if(!plate||!plate.craftPending)return false;
  plate.craftPending=false;
  const spreadCraft=buildPageCraft(allPages[id],assets);
  if(spreadCraft){
   plate.embossMap=spreadCraft.embossMap;
   plate.craftMap=spreadCraft.craftMap;
   plate.foilColor=spreadCraft.foilColor;
   plate.foilHolo=spreadCraft.foilHolo??0;
   if(plate.embossMap)renderer.initTexture(plate.embossMap);
   if(plate.craftMap)renderer.initTexture(plate.craftMap);
   for(const mesh of [left,right,front,rear]){
    if(mesh.visible&&(mesh.userData.page as Page|undefined)?.id===id)map(mesh,allPages[id]);
   }
   needsRender=true;
  }
  return true;
 };
 // Build only the cover + opening spread synchronously so first paint is near-instant.
 for(const id of [0,1,2,3])if(id<allPages.length)getPlate(id);
 const repaintPlate=(p:Page,state:Parameters<typeof paint>[3],dynamic=false)=>{
  const plate=getPlate(p.id,!!turn||carried.length>0);
  paint(p,plate.canvas,assets,state);
  if(dynamic&&plate.texture.generateMipmaps){
   plate.texture.generateMipmaps=false;
   plate.texture.minFilter=THREE.LinearFilter;
  }
  plate.texture.needsUpdate=true;
  needsRender=true;
 };
 let prefetchTimer:number|null=null;
 const cancelPrefetch=()=>{
  if(prefetchTimer===null)return;
  if(typeof cancelIdleCallback==='function')cancelIdleCallback(prefetchTimer);
  else clearTimeout(prefetchTimer);
  prefetchTimer=null;
 };
 const PREFETCH_RADIUS=6;
 const nextWorkPageId=():number=>{
  const curPages=spread(index);
  const centerId=curPages[0]?.id??0;
  let best=-1,bestDist=Infinity;
  for(let id=0;id<allPages.length;id++){
   const plate=tex[id];
   if(plate&&!plate.craftPending)continue;
   const d=Math.abs(id-centerId);
   if(d<=PREFETCH_RADIUS&&d<bestDist){bestDist=d;best=id;}
  }
  return best;
 };
 const schedulePrefetch=()=>{
  if(destroyed||prefetchTimer!==null)return;
  const run=(deadline?:IdleDeadline)=>{
   prefetchTimer=null;
   if(destroyed)return;
   if(turn||carried.length||document.hidden){schedulePrefetch();return;}
   const id=nextWorkPageId();
   if(id<0)return;
   if(!tex[id])getPlate(id,false);
   else ensureCraft(id);
   if(deadline&&deadline.timeRemaining()>12&&!turn&&!carried.length){
    const second=nextWorkPageId();
    if(second>=0){if(!tex[second])getPlate(second,false);else ensureCraft(second);}
   }
   if(nextWorkPageId()>=0)schedulePrefetch();
  };
  if(typeof requestIdleCallback==='function')prefetchTimer=requestIdleCallback(run,{timeout:450});
  else prefetchTimer=window.setTimeout(()=>run(),32);
 };
 const onContextLost=(e:Event)=>{e.preventDefault();contextLost=true;};
 const onContextRestored=()=>{contextLost=false;markDirty(true);};
 renderer.domElement.addEventListener('webglcontextlost',onContextLost);
 renderer.domElement.addEventListener('webglcontextrestored',onContextRestored);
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
 let handDrag:{x:number;y:number;palm:number;direction?:-1|1;targetP:number;targetTilt:number;velocityP:number;renderVelP:number;lastSampleAt:number;samples:{t:number;p:number}[]}|null=null;
 let lastDeformTurn:Turn|null=null,lastDeformP=-1,lastDeformTilt=0;
 let paperDrag=false;
 let lastManualInput=-Infinity;
 const carried:{front:THREE.Mesh;rear:THREE.Mesh;state:Turn}[]=[];
 const exhibition=createExhibitionController(lastSpread);
 let handCamera:HandCameraHandle|null=null;
 let lastSyncedPhase:ExhibitionPhase='active';
 let lastExhibitUiSync=0;
 let debugVisible=false;
 let cursorHideTimer=0;
 let lastActivityPointer:{x:number;y:number}|null=null;
 const setTurnDuration=(duration:number)=>{if(turn)turn.duration=duration;};
 const showCursor=()=>{
  document.documentElement.classList.remove('exhibit-cursor-hidden');
  clearTimeout(cursorHideTimer);
  if(!destroyed&&!debugVisible){
   cursorHideTimer=window.setTimeout(()=>{
    if(!destroyed&&!debugVisible)document.documentElement.classList.add('exhibit-cursor-hidden');
   },4000);
  }
 };
 const interruptForReturn=(now:number)=>{
  clearHold();holdActive=false;down=null;
  if(turn&&!turn.drag&&turn.dir>0&&turn.target===1){
   turn.startP=turn.p;turn.start=now;turn.easeOut=true;
   if(turn.p<.35){turn.target=0;turn.duration=200;}
   else{turn.duration=Math.max(140,260*(1-turn.p));}
  }
 };
 const syncExhibitionUi=(now:number,force=false)=>{
  if(!handCamera)return;
  if(force||exhibition.phase!==lastSyncedPhase){
   lastSyncedPhase=exhibition.phase;
   handCamera.setExhibitionPhase(exhibition.phase);
  }
  if(debugVisible&&(force||now-lastExhibitUiSync>=500)){
   lastExhibitUiSync=now;
   const snap=exhibition.snapshot(now,index);
   const text=!snap.enabled?'展览模式：已关闭'
    :snap.phase==='preview'?'展览模式：自动翻书预览中'
    :snap.phase==='returning'?'展览模式：正在快速回到封面'
    :snap.suspended?'展览模式：调试/实体书模式下暂停'
    :`展览模式：空闲 ${Math.ceil(snap.idleRemainingMs/1000)} 秒后自动预览`;
   handCamera.setExhibitionInfo(snap.enabled,text);
  }
 };
 const max=()=>lastSpread;
 const spreadOf=(p:Page)=>p===cover?0:p===back?max():Math.floor((p.id-1)/2)+1;
 const sheetWeight=(leaf:number,p:number)=>stackWeight(leaf,p,pages.length/2);
 const spread=(n:number):Page[]=>n===0?[cover]:n===max()?[back]:[pages[(n-1)*2],pages[(n-1)*2+1]];
 const map=(mesh:THREE.Mesh,p:Page)=>{
  const material=mesh.material as ReturnType<typeof paperMaterial>;
  const reverse=p.id%2===1;
  const opposite=allPages[reverse?p.id-1:p.id+1];
  const interiorSide=p===cover||p===back ? 0 : reverse ? -1 : 1;
  const defer=!!turn||carried.length>0;
  const plate=getPlate(p.id,defer),oppPlate=getPlate(opposite.id,defer);
  material.setPrint(plate.texture,oppPlate.texture,p.bg,opposite.bg,interiorSide,seepLampSpot(p),plate.lampOff,plate.embossMap,plate.craftMap,plate.foilColor,plate.foilHolo);
  mesh.userData.page=p;
  needsRender=true;
 };
 const centerOffset=(n:number)=>bookCenterOffset(n,max());
 const boundary=(t:Turn)=>t.from===0||t.to===0||t.from===max()||t.to===max();
 function surface(mesh:THREE.Mesh,p:Page|null,isLeft:boolean){
  mesh.visible=!!p;if(!p){markDirty(true);return;}map(mesh,p);mesh.position.x=(isLeft?-1:1)*pageWidth/2;
  updateRestGeometry(mesh.geometry,isLeft,sheetWeight(Math.floor(p.id/2),p.id%2?1:0));
  markDirty(true);
 }
 function piles(){for(const child of pageBlock.children){const layer=child as THREE.Mesh,surface=layer.userData.side<0?left:right;layer.visible=surface.visible;if(!surface.visible)continue;layer.position.set(surface.position.x,0,-(layer.userData.rank+1)*.004);}markDirty(true);}
 function settle(){visible=spread(index);book.position.x=centerOffset(index);spine.visible=false;
  surface(left,index===max()?back:visible.length===2?visible[0]:null,true);
  surface(right,index===0?cover:visible.length===2?visible[1]:null,false);piles();
  if(carried.length){restoreLandingPage();piles();}
  front.visible=rear.visible=false;lastSettled=performance.now();
  approach=0;hoverDir=0;hoverProgress=0;lastHoverDir=0;markDirty(true);schedulePrefetch();
  exhibition.onBookSettled(index,lastSettled);
  handCamera?.setSpread(index,max());
  syncExhibitionUi(lastSettled);
  onChange(index);
 }
 function resize(){
  const w=host.clientWidth,h=host.clientHeight;if(w<=0||h<=0)return;
  renderer.setSize(w,h);camera.aspect=w/h;
  // Prioritize a large resting spread; keep its scale stable during turns.
  const occupancy=.88,tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  camera.position.z=Math.max(pageHeight/(2*tan*occupancy),pageWidth/(tan*camera.aspect*occupancy))+.18;
  camera.updateProjectionMatrix();
  markDirty(false);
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
  const rearDz=p<.5?-.003:.003;
  deformPageGeometries(face.geometry,reverse.geometry,p,state.dir,state.tilt,.88,weight,rearDz);
  markDirty(true);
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
  const speedBoost=Math.min(.38,Math.abs(velocityP)*.16);
  turn.duration=Math.max(220,680*(1-speedBoost)*Math.sqrt(remaining));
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
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),basePlane=new THREE.Plane(new THREE.Vector3(0,0,1),0),hitPlane=new THREE.Plane(new THREE.Vector3(0,0,1),-.04),pointOnPlane=new THREE.Vector3(),hitUv=new THREE.Vector2();let down:null|{x:number;y:number;dir:number;dragged:boolean;edge:boolean}=null;
 // O(1) planar hit-test replaces 22,528-triangle CPU raycasting on high-frequency pointermove events.
 const hit=(e:PointerEvent)=>{
  const r=renderer.domElement.getBoundingClientRect();
  if(r.width<=0||r.height<=0)return undefined;
  pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
  ray.setFromCamera(pointer,camera);
  if(!ray.ray.intersectPlane(hitPlane,pointOnPlane))return undefined;
  const lx=pointOnPlane.x-book.position.x,ly=pointOnPlane.y;
  const halfH=pageHeight*.5;
  if(ly<-halfH||ly>halfH)return undefined;
  const v=(ly+halfH)/pageHeight;
  if(left.visible&&lx>=-pageWidth&&lx<=0){hitUv.set((lx+pageWidth)/pageWidth,v);return {object:left,uv:hitUv};}
  if(right.visible&&lx>=0&&lx<=pageWidth){hitUv.set(lx/pageWidth,v);return {object:right,uv:hitUv};}
  return undefined;
 };
 function curlAt(e:PointerEvent){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);if(!ray.ray.intersectPlane(basePlane,pointOnPlane))return 0;const x=visible.length===1?(index===0?pointOnPlane.x/pageWidth+.5:.5-pointOnPlane.x/pageWidth):Math.abs(pointOnPlane.x/pageWidth),y=pointOnPlane.y/pageWidth;return THREE.MathUtils.clamp(-.5*Math.atan2(y,Math.max(0,x))*Math.hypot(x,y),-Math.PI/4,Math.PI/4);}
 const pd=(e:PointerEvent)=>{showCursor();const now=performance.now();if(exhibition.recordUserActivity(now,index,!!turn||carried.length>0)){interruptForReturn(now);syncExhibitionUi(now,true);return;}if(exhibition.isReturning)return;takeManualControl();const h=hit(e);if(!h)return;const dir=index===max()?-1:h.object===left?-1:1;const u=h.uv!.x;const edge=visible.length===1||(dir===1?u>=.72:u<=.28);if(turn){if(turn.drag||turn.dir!==dir||turn.target!==1||boundary(turn))return;carryAndCommit();}curlTilt=curlAt(e);down={x:e.clientX,y:e.clientY,dir,dragged:false,edge};renderer.domElement.setPointerCapture(e.pointerId);clearHold();holdTimer=window.setTimeout(()=>{if(down?.edge&&!down.dragged&&!reduced){holdActive=true;holdCount=0;start(down.dir);if(turn)turn.duration=1200;}},220);};
 const pm=(e:PointerEvent)=>{showCursor();if(!lastActivityPointer||Math.hypot(e.clientX-lastActivityPointer.x,e.clientY-lastActivityPointer.y)>=20){lastActivityPointer={x:e.clientX,y:e.clientY};const now=performance.now();if(exhibition.recordUserActivity(now,index,!!turn||carried.length>0)){interruptForReturn(now);syncExhibitionUi(now,true);return;}}if(exhibition.isReturning)return;if(down){const dx=e.clientX-down.x;if(Math.abs(dx)>40)holdActive=false;if(!down.dragged&&Math.abs(dx)>9&&!reduced){clearHold();start(down.dir,true);down.dragged=true;}if(turn?.drag){turn.tilt+=(curlAt(e)-turn.tilt)*.15;turn.p=THREE.MathUtils.clamp((-dx*down.dir)/(host.clientWidth*.8),0,1);}return;}
 if(turn||handDrag){nameTarget=0;redactionHover=-1;companionHover=-1;collageHover=-1;return;}const h=hit(e);nameTarget=finePointer.matches&&index===1&&h?.object===right&&overPrologueName(h.uv!.x,h.uv!.y)?1:0;
 redactionHover=finePointer.matches&&p12Page&&visible[visible.length-1]===p12Page&&h?.object===right?redactionIndexAt(h.uv!.x,h.uv!.y):-1;
 companionHover=finePointer.matches&&index===14&&h?.object===left?companionCellAt(h.uv!.x,h.uv!.y):-1;
 collageHover=finePointer.matches&&index===18&&h&&(h.object===left||h.object===right)?collageSongAt(h.object===left,h.uv!.x,h.uv!.y):-1;hoverDir=h&&visible.length===2&&((h.object===right&&h.uv!.x>.72)||(h.object===left&&h.uv!.x<.28))?(h.object===left?-1:1):0;if(hoverDir&&index+hoverDir>=0&&index+hoverDir<=max()&&spread(index+hoverDir).length===2)curlTilt=curlAt(e);else hoverDir=0;const p=h?(h.object===left?visible[0]:visible[visible.length-1]):null;if(p?.interaction==='approach'){const d=Math.hypot(h!.uv!.x-.5,h!.uv!.y-.55);proximity=1-THREE.MathUtils.clamp(d*2.4,0,1);const t=performance.now();if(lastPointer)speed=Math.hypot(e.clientX-lastPointer.x,e.clientY-lastPointer.y)*1000/Math.max(16,t-lastPointer.t);lastPointer={x:e.clientX,y:e.clientY,t};}else{proximity=0;lastPointer=null;}
 renderer.domElement.style.cursor=h?'pointer':'default';};
 const pu=()=>{clearHold();if(holdActive){holdActive=false;down=null;return;}if(!down)return;if(turn?.drag)releaseDrag(turn.p>=.2?1:0);else if(!turn&&down.edge)start(down.dir);down=null;};
 const pc=()=>{clearHold();holdActive=false;if(down)releaseDrag(0);down=null;};
 const onContextMenu=(e:MouseEvent)=>{e.preventDefault();};
 renderer.domElement.addEventListener('pointerdown',pd);renderer.domElement.addEventListener('pointermove',pm);renderer.domElement.addEventListener('pointerup',pu);renderer.domElement.addEventListener('pointercancel',pc);
 renderer.domElement.addEventListener('contextmenu',onContextMenu);
 renderer.domElement.addEventListener('pointerleave',()=>{hoverDir=0;proximity=0;nameTarget=0;redactionHover=-1;companionHover=-1;collageHover=-1;});
 showCursor();
 const ro=new ResizeObserver(resize);ro.observe(host);settle();resize();onReady();let frame=0;
 let previousFrame=performance.now();
 let lastHoverRenderP=-1,lastHoverRenderTilt=0;
 let lastNamePaint=0,lastRedactionPaint=0,lastCompanionPaint=0,lastCollagePaint=0;
 const renderedPages=new Set<Page>();
 const renderedSpreads=new Set<number>();
 const activeFadePages:Page[]=[];
 const activeGlowPages:Page[]=[];
 const collectVisible=(mesh:THREE.Mesh)=>{
  if(!mesh.visible)return;
  const p=mesh.userData.page as Page|undefined;
  if(!p)return;
  renderedPages.add(p);
  renderedSpreads.add(spreadOf(p));
 };
 function animate(now:number){if(destroyed)return;frame=requestAnimationFrame(animate);
 const dt=Math.min(50,now-previousFrame);previousFrame=now;
 if(document.hidden||contextLost)return;
 const oldName=nameProgress;
 nameProgress=reduced?nameTarget:nameProgress+(nameTarget-nameProgress)*(1-Math.exp(-dt/115));
 if(Math.abs(nameProgress-nameTarget)<.001)nameProgress=nameTarget;
 if(nameProgress!==oldName)nameDirty=true;
 // Restore a clean printed plate, then only upload P02 while its ink changes.
 if(nameDirty&&(nameProgress===nameTarget||now-lastNamePaint>=24)){repaintPlate(pages[1],{time:0,approach:0,reduced,nameMorph:nameProgress},true);lastNamePaint=now;nameDirty=false;}

 let landed=false;
 for(let i=carried.length-1;i>=0;i--){const item=carried[i],t=Math.min(1,(now-item.state.start)/item.state.duration);const p=item.state.startP+(item.state.target-item.state.startP)*.5*(1-Math.cos(t*Math.PI));deform(item.state,item.front,item.rear,p);if(t>=1){releaseCarried(item);carried.splice(i,1);landed=true;}}
 if(landed){lastSettled=now;restoreLandingPage();piles();markDirty(true);}
 if(turn){if(!turn.drag){const t=Math.min(1,(now-turn.start)/(reduced?140:turn.duration));const ease=turn.easeOut?1-(1-t)**3:.5*(1-Math.cos(t*Math.PI));turn.p=turn.startP+(turn.target-turn.startP)*ease;
  const lead=.15-.10*Math.min(holdCount/20,1);
  if(holdActive&&down&&!boundary(turn)&&t>=lead&&turn.to+down.dir>=0&&turn.to+down.dir<=max()){
   const previous=turn;deform(previous,front,rear,previous.p);carryCurrent(previous);index=previous.to;turn=null;settle();holdCount++;start(down.dir);setTurnDuration(1200-700*Math.min(holdCount/20,1));
  }else if(t>=1){index=turn.target===1?turn.to:turn.from;turn=null;settle();}
 }else if(handDrag&&handDrag.direction!==undefined){
  const dtSec=Math.max(.001,dt/1000);
  const ageSec=Math.min(.085,Math.max(0,(now-handDrag.lastSampleAt)/1000));
  const leadP=THREE.MathUtils.clamp(handDrag.velocityP,-2.4,2.4)*ageSec*.55;
  const predictedP=THREE.MathUtils.clamp(handDrag.targetP+leadP,0,1);
  const omega=24;
  const delta=turn.p-predictedP;
  const temp=(handDrag.renderVelP+omega*delta)*dtSec;
  const exp=Math.exp(-omega*dtSec);
  handDrag.renderVelP=(handDrag.renderVelP-omega*temp)*exp;
  turn.p=THREE.MathUtils.clamp(predictedP+(delta+temp)*exp,0,1);
  if(Math.abs(predictedP-turn.p)<.0004&&Math.abs(handDrag.renderVelP)<.005){
   turn.p=predictedP;
   handDrag.renderVelP=0;
  }
  const tiltFollow=1-Math.exp(-dt/75);
  turn.tilt+=(handDrag.targetTilt-turn.tilt)*tiltFollow;
  if(Math.abs(handDrag.targetTilt-turn.tilt)<.0005)turn.tilt=handDrag.targetTilt;
 }if(turn){const renderP=reduced&&!paperDrag?(turn.p>.5?1:0):turn.p;if(turn!==lastDeformTurn||renderP!==lastDeformP||turn.tilt!==lastDeformTilt){deform(turn,front,rear,renderP);lastDeformTurn=turn;lastDeformP=renderP;lastDeformTilt=turn.tilt;}}}else{lastDeformTurn=null;}

 if(!turn){
  const targetHover=hoverDir&&!reduced?.03:0;
  hoverProgress+=(targetHover-hoverProgress)*.045;
  if(Math.abs(hoverProgress-targetHover)<.00005)hoverProgress=targetHover;
  if(hoverProgress>.0001&&visible.length===2){
   const d=hoverDir||lastHoverDir||1;
   if(d!==lastHoverDir){
    const next=spread(index+d);
    if(next.length===2){if(d>0){map(front,visible[1]);map(rear,next[0]);}else{map(front,next[1]);map(rear,visible[0]);}}
    lastHoverDir=d;lastHoverRenderP=-1;
   }
   front.visible=d>0;rear.visible=d<0;
   const hp=d>0?hoverProgress:1-hoverProgress;
   if(hp!==lastHoverRenderP||curlTilt!==lastHoverRenderTilt){
    const rearDz=d>0?-.003:.003,w=sheetWeight(d>0?index:index-1,hp);
    front.position.x=rear.position.x=0;
    deformPageGeometries(geo,backGeo,hp,d,curlTilt,.88,w,rearDz);
    lastHoverRenderP=hp;lastHoverRenderTilt=curlTilt;
    markDirty(true);
   }
  }else if(front.visible||rear.visible||lastHoverDir!==0){
   front.visible=rear.visible=false;lastHoverDir=0;lastHoverRenderP=-1;
   markDirty(true);
  }
 }else{lastHoverRenderP=-1;}
 approach+=(proximity*Math.exp(-speed/500)-approach)*.06;speed*=.94;
 consumeRedCornerTurn();
 const exhibitAction=exhibition.tick(now,index,!!turn||carried.length>0||!!down||!!handDrag||paperDrag);
 if(exhibitAction==='advance'&&!turn&&!carried.length&&index<max()){
  curlTilt=0;
  start(1);
  setTurnDuration(1180);
 }else if(exhibitAction==='rewind'){
  if(index>0){
   const fastDur=exhibition.isReturning?360:440;
   const lead=exhibition.isReturning?.14:.20;
   if(!turn&&!carried.length){
    curlTilt=0;start(-1);setTurnDuration(fastDur);
   }else if(!turn&&carried.length<5){
    curlTilt=0;start(-1);setTurnDuration(fastDur);
   }else if(turn&&!turn.drag&&turn.dir===-1&&turn.target===1&&!boundary(turn)&&turn.to>0&&turn.p>=lead&&carried.length<5){
    carryAndCommit();start(-1);setTurnDuration(fastDur);
   }
  }else if(!turn&&!carried.length){
   exhibition.onBookSettled(0,now);
  }
 }
 syncExhibitionUi(now);
 renderedPages.clear();
 renderedSpreads.clear();
 collectVisible(left);collectVisible(right);collectVisible(front);collectVisible(rear);
 for(const item of carried){collectVisible(item.front);collectVisible(item.rear);}
 for(const s of renderedSpreads)if(!spreadEntered.has(s))spreadEntered.set(s,now);
 for(const s of spreadEntered.keys())if(!renderedSpreads.has(s))spreadEntered.delete(s);
 const spreadSec=(s:number)=>Math.max(0,(now-(spreadEntered.get(s)??now))/1000);

 const nextBittenTick=renderedSpreads.has(2)?bittenSecondTick(spreadSec(2),reduced):0;
 if(Math.abs(nextBittenTick-lastBittenTick)>.0005||(nextBittenTick===0&&lastBittenTick!==0)){
  for(const p of [pages[2],pages[3]])repaintPlate(p,{time:0,approach:0,reduced,bittenTick:nextBittenTick},true);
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
 if(redactionDirty&&p12Page&&(now-lastRedactionPaint>=24||redactionProgress.every(v=>v===0||v===1))){
  repaintPlate(p12Page,{time:0,approach:0,reduced,redactions:redactionProgress},true);
  lastRedactionPaint=now;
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
 if(companionDirty&&(companionReveal===compTarget||now-lastCompanionPaint>=24)){
  for(const p of [pages[26],pages[27]])repaintPlate(p,{time:0,approach:0,reduced,companionCell:companionActive,companionReveal},true);
  lastCompanionPaint=now;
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
 if(collageDirty&&(collageReveal===colTarget||now-lastCollagePaint>=24)){
  for(const p of [pages[34],pages[35]])repaintPlate(p,{time:0,approach:0,reduced,collageSong:collageActive,collageReveal},true);
  lastCollagePaint=now;
  collageDirty=false;
 }
 // P09–10 (上辺の私自身なんだよ · 沈香学): rising incense ring, 5-line surface sweep & soft. tremble.
 if(!reduced&&renderedSpreads.has(5)){
  if(!jinkouActive||now-lastJinkouPaint>=33){
   for(const p of [pages[8],pages[9]])repaintPlate(p,{time:spreadSec(5)+.001,approach:0,reduced},true);
   lastJinkouPaint=now;jinkouActive=true;
  }
 }else if(jinkouActive){
  for(const p of [pages[8],pages[9]])repaintPlate(p,{time:0,approach:0,reduced},true);
  jinkouActive=false;
 }
 // P13–14 (上辺の私自身なんだよ): drifting fine lyrics clipped inside bold 味方 / on your side letters.
 if(!reduced&&renderedSpreads.has(7)){
  if(!streamActive||now-lastStreamPaint>=33){
   for(const p of [pages[12],pages[13]])repaintPlate(p,{time:spreadSec(7),approach:0,reduced},true);
   lastStreamPaint=now;streamActive=true;
  }
 }else if(streamActive){
  for(const p of [pages[12],pages[13]])repaintPlate(p,{time:0,approach:0,reduced},true);
  streamActive=false;
 }
 // P15–16 (奥底に眠るルーツ): descending depth-gauge marker, breathing ROOTS echo & CRT scanline.
 if(!reduced&&renderedSpreads.has(8)){
  if(!descentActive||now-lastDescentPaint>=33){
   for(const p of [pages[14],pages[15]])repaintPlate(p,{time:spreadSec(8)+.001,approach:0,reduced},true);
   lastDescentPaint=now;descentActive=true;
  }
 }else if(descentActive){
  for(const p of [pages[14],pages[15]])repaintPlate(p,{time:0,approach:0,reduced},true);
  descentActive=false;
 }
 // P21–22 (低血ボルト): deterministic low-voltage CRT discharge bursts (continuous while visible).
 const voltTime=renderedSpreads.has(11)?spreadSec(11)+.001:0;
 const nextVolt=lowVoltageBurst(voltTime,reduced);
 if(nextVolt!==lastVoltage){
  for(const p of [pages[20],pages[21]])repaintPlate(p,{time:voltTime,approach:0,reduced},true);
  lastVoltage=nextVolt;
 }
 // P31–32 (ろんりねす fossil spread): slow 6s 哀愁濃度 breathing tide.
 if(!reduced&&renderedSpreads.has(16)){
  if(!fossilActive||now-lastFossilPaint>=42){
   for(const p of [pages[30],pages[31]])repaintPlate(p,{time:spreadSec(16),approach:0,reduced},true);
   lastFossilPaint=now;fossilActive=true;
  }
 }else if(fossilActive){
  for(const p of [pages[30],pages[31]])repaintPlate(p,{time:0,approach:0,reduced},true);
  fossilActive=false;
 }
 let seepPage:Page|undefined;
 activeFadePages.length=0;
 activeGlowPages.length=0;
 for(const p of renderedPages){
  if(!seepPage&&tex[p.id]?.lampOff)seepPage=p;
  if(p.interaction==='fade')activeFadePages.push(p);
  else if(p.interaction==='glow')activeGlowPages.push(p);
 }
 const nextLamp=seepPage?getBrokenBulbIntensity(spreadSec(spreadOf(seepPage)),reduced):1;
 if(nextLamp!==lampIntensity.value){lampIntensity.value=nextLamp;needsRender=true;}
 if(activeFadePages.length){
  if(!fadeActive||now-lastFadePaint>=100){
   for(const p of activeFadePages)repaintPlate(p,{time:spreadSec(spreadOf(p)),approach,reduced},true);
   lastFadePaint=now;fadeActive=true;
  }
 }else fadeActive=false;
 if(activeGlowPages.length){
  const glowTime=spreadSec(spreadOf(activeGlowPages[0]));
  const glowCadence=glowTime<THUNDER_DURATION?33:42;
  if((!reduced&&(!glowActive||now-lastGlowPaint>=glowCadence))||(reduced&&!glowFinished)){
   for(const p of activeGlowPages)repaintPlate(p,{time:reduced?THUNDER_DURATION:glowTime,approach,reduced},true);
   lastGlowPaint=now;glowActive=true;
   if(reduced)glowFinished=true;
  }
 }else{glowActive=false;glowFinished=false;}
 if(needsRender){
  if(needsShadow){renderer.shadowMap.needsUpdate=true;needsShadow=false;}
  renderer.render(scene,camera);
  needsRender=false;
 }
 }
 frame=requestAnimationFrame(animate);
 const go=(dir:number)=>{curlTilt=0;if(index===max()&&dir>0){clearHold();holdActive=false;down=null;for(const item of carried)releaseCarried(item);carried.length=0;index=0;turn=null;settle();}else start(dir);};
 const canStartTurn=()=>!destroyed&&!document.hidden&&!turn&&!carried.length&&!down&&!handDrag&&!exhibition.isReturning&&!exhibition.isInWakeCooldown(performance.now());
 const canCarryPinchTurn=()=>!!turn&&!turn.drag&&turn.target===1&&turn.p>=.42&&!boundary(turn)&&!exhibition.isReturning&&!exhibition.isInWakeCooldown(performance.now());
 const canPinch=()=>!reduced&&!destroyed&&!document.hidden&&!down&&!handDrag&&!paperDrag&&!exhibition.isPreviewing&&!exhibition.isReturning&&!exhibition.isInWakeCooldown(performance.now())&&(canStartTurn()||canCarryPinchTurn());
 const canSwipe=()=>!destroyed&&!document.hidden&&!down&&!handDrag&&!paperDrag&&!exhibition.isPreviewing&&!exhibition.isReturning&&!exhibition.isInWakeCooldown(performance.now())&&(canStartTurn()||canCarryPinchTurn());
 const freshGesture=(time:number)=>time>=Math.max(lastSettled,lastManualInput);
 function onHandPresence(present:boolean,time:number){
  if(destroyed||document.hidden)return;
  if(exhibition.reportHandPresence(present,time,index,!!turn||carried.length>0)){
   interruptForReturn(time);
   syncExhibitionUi(time,true);
  }
 }
 function onSwipe(dir:-1|1,time:number){
  if(destroyed)return;
  if(exhibition.recordUserActivity(time,index,!!turn||carried.length>0)){interruptForReturn(time);syncExhibitionUi(time,true);return;}
  if(!canSwipe()||!freshGesture(time))return;
  const baseIndex=canCarryPinchTurn()?turn!.to:index;
  if(baseIndex+dir<0||baseIndex+dir>max())return;
  if(canCarryPinchTurn())carryAndCommit();
  if(turn)return;
  curlTilt=0;
  nameTarget=0;hoverDir=0;hoverProgress=0;lastHoverDir=0;proximity=0;
  start(dir);
  setTurnDuration(680);
 }
 function updateHandDrag(x:number,y:number,time:number,opening=false){
  if(!handDrag)return;
  const dx=x-handDrag.x,dy=y-handDrag.y;
  if(handDrag.direction!==undefined&&turn?.drag&&Math.max(turn.p,handDrag.targetP)<.08){
   const reverseDir=pinchDragDirection(dx,dy,handDrag.palm);
   if(reverseDir!==undefined&&reverseDir!==handDrag.direction&&index+reverseDir>=0&&index+reverseDir<=max()){
    turn=null;
    settle();
    handDrag.direction=undefined;
    handDrag.targetP=0;
    handDrag.velocityP=0;
    handDrag.renderVelP=0;
    handDrag.samples.length=0;
   }
  }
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
   handDrag.lastSampleAt=performance.now();
   handDrag.targetTilt=THREE.MathUtils.clamp(-.16+dy*.9,-.55,.55);
   if(!opening){
    handDrag.samples.push({t:time,p:nextP});
    while(handDrag.samples.length>2&&time-handDrag.samples[0].t>110)handDrag.samples.shift();
    const first=handDrag.samples[0];
    const dtSec=(time-first.t)/1000;
    if(dtSec>=.016){
     const rawVel=(nextP-first.p)/dtSec;
     handDrag.velocityP+=(rawVel-handDrag.velocityP)*.45;
    }
   }
  }
 }
 function onPinch(event:PinchEvent,time:number):boolean{
  if(destroyed)return false;
  if(event.kind==='grab'){
   if(exhibition.recordUserActivity(time,index,!!turn||carried.length>0)){interruptForReturn(time);syncExhibitionUi(time,true);return false;}
   if(!canPinch()||!freshGesture(time))return false;
   handDrag={x:event.x,y:event.y,palm:event.palm,targetP:0,targetTilt:-.16,velocityP:0,renderVelP:0,lastSampleAt:performance.now(),samples:[]};
   nameTarget=0;hoverDir=0;hoverProgress=0;lastHoverDir=0;proximity=0;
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
   const assistBoost=event.assistDir===releaseState.direction&&(event.assistVel??0)>=.35;
   const commit=vel<-.45?progress>=.48:(progress>=.22||(progress>=.10&&vel>.28)||(assistBoost&&progress>=.12));
   releaseDrag(commit?1:0,assistBoost?Math.max(vel,event.assistVel??0):vel);
  }else if(event.kind==='release'&&!turn&&event.x!==undefined&&event.y!==undefined){
   const dx=event.x-releaseState.x,dy=event.y-releaseState.y;
   let dir=pinchDragDirection(dx,dy,releaseState.palm);
   if(dir===undefined&&event.assistDir!==undefined&&(event.assistVel??0)>=.45&&dx*event.assistDir<0){
    dir=event.assistDir;
   }
   if(dir!==undefined&&index+dir>=0&&index+dir<=max()){
    curlTilt=-.16;
    start(dir);
    setTurnDuration(680);
   }
  }else if(event.kind==='cancel'&&turn?.drag){
   const progress=Math.max(turn.p,releaseState.targetP);
   const vel=releaseState.velocityP;
   const assistBoost=event.assistDir===releaseState.direction&&(event.assistVel??0)>=.35;
   const commit=vel>=-.30&&(progress>=.28||(progress>=.16&&vel>.30)||(assistBoost&&progress>=.12));
   releaseDrag(commit?1:0,commit?Math.max(vel,event.assistVel??0):0);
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
 handCamera=startHandCamera({
  onSwipe,onRedCornerTurn,
  onPinch,canSwipe,canPinch,onPaper,canPaper,
  onHandPresence,
  onModeChange:m=>{exhibition.setCameraMode(m);syncExhibitionUi(performance.now(),true);},
  onDebugVisibilityChange:visible=>{debugVisible=visible;if(visible)showCursor();exhibition.setDebugOpen(visible);syncExhibitionUi(performance.now(),true);},
  onExhibitionToggle:enabled=>{exhibition.setEnabled(enabled);syncExhibitionUi(performance.now(),true);},
  onExhibitionTestPreview:()=>{exhibition.startPreviewNow();syncExhibitionUi(performance.now(),true);},
 });
 handCamera.setSpread(index,max());
 syncExhibitionUi(performance.now(),true);
 return {go:dir=>{const now=performance.now();if(exhibition.recordUserActivity(now,index,!!turn||carried.length>0)){interruptForReturn(now);syncExhibitionUi(now,true);return;}if(exhibition.isReturning)return;takeManualControl();go(dir);},setReduced:v=>{reduced=v;
  for(const p of visible)if(p.interaction==='glow'){repaintPlate(p,{time:THUNDER_DURATION,approach:0,reduced},true);}glowFinished=true;
  if(v){takeManualControl();clearHold();holdActive=false;down=null;for(const item of carried)releaseCarried(item);carried.length=0;if(turn){index=turn.target===1?turn.to:turn.from;turn=null;settle();}}
  markDirty(true);},destroy:()=>{destroyed=true;clearTimeout(cursorHideTimer);document.documentElement.classList.remove('exhibit-cursor-hidden');cancelPrefetch();clearRedCornerTurns();document.removeEventListener('visibilitychange',redCornerVisibility);window.removeEventListener('pagehide',clearRedCornerTurns);renderer.domElement.removeEventListener('contextmenu',onContextMenu);renderer.domElement.removeEventListener('webglcontextlost',onContextLost);renderer.domElement.removeEventListener('webglcontextrestored',onContextRestored);handCamera?.stop();clearHold();cancelAnimationFrame(frame);for(const item of carried)releaseCarried(item);ro.disconnect();for(const t of tex){if(!t)continue;t.texture.dispose();t.lampOff?.dispose();t.embossMap?.dispose();t.craftMap?.dispose();t.canvas.width=0;t.canvas.height=0;}const disposedGeos=new Set<THREE.BufferGeometry>();scene.traverse(o=>{if(o instanceof THREE.Mesh&&!disposedGeos.has(o.geometry)){disposedGeos.add(o.geometry);o.geometry.dispose();}});materials.forEach(m=>m.dispose());grain.dispose();renderer.dispose();renderer.domElement.remove();}};
}
