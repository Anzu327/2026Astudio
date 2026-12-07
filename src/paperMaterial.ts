import * as THREE from 'three';

// Shared 1x1 neutral flat normal + zero burnish mask so non-cover pages keep
// identical flat paper shading without toggling USE_NORMALMAP shader defines.
const flatNormal=new THREE.DataTexture(new Uint8Array([128,128,255,0]),1,1,THREE.RGBAFormat);
flatNormal.colorSpace=THREE.NoColorSpace;
flatNormal.needsUpdate=true;

// Shared 1x1 neutral craft map: R=spotGloss UV, G=foilMetal, B=velvetMatte, A=cavityAO.
const flatCraft=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1,THREE.RGBAFormat);
flatCraft.colorSpace=THREE.NoColorSpace;
flatCraft.needsUpdate=true;

/** Paper fiber, ink sheen, reverse show-through, and print-craft shader material. */
export function paperMaterial(grain:THREE.Texture, lampIntensity:{value:number}){
 const material=new THREE.MeshStandardMaterial({
  color:'#ffffff',
  metalness:.17,
  roughness:.5,
  normalMap:flatNormal,
  normalScale:new THREE.Vector2(2.8,2.8),
 });
 const opposite={value:grain};
 const stock={value:new THREE.Vector4(1,1,1,0)};
 const reverseStock={value:new THREE.Color('#fff')};
 const lampSpot={value:new THREE.Vector3()};
 const offPlate={value:grain};
 const craft={value:flatCraft as THREE.Texture};
 const foilTint={value:new THREE.Color('#e4dcf4')};
 const foilHolo={value:0};
 material.onBeforeCompile=shader=>{
  shader.uniforms.uPaperGrain={value:grain};shader.uniforms.uOtherPage=opposite;
  shader.uniforms.uPaperStock=stock;shader.uniforms.uReverseStock=reverseStock;
  shader.uniforms.uLampSpot=lampSpot;shader.uniforms.uLampIntensity=lampIntensity;shader.uniforms.uLampOffPlate=offPlate;
  shader.uniforms.uCraftMap=craft;shader.uniforms.uFoilTint=foilTint;shader.uniforms.uFoilHolo=foilHolo;
  shader.vertexShader='varying vec2 vPaperUv;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPaperUv=uv;');
  shader.fragmentShader=`
   uniform sampler2D uPaperGrain;
   uniform sampler2D uOtherPage;
   uniform vec4 uPaperStock;
   uniform vec3 uReverseStock;
   uniform vec3 uLampSpot;
   uniform float uLampIntensity;
   uniform sampler2D uLampOffPlate;
   uniform sampler2D uCraftMap;
   uniform vec3 uFoilTint;
   uniform float uFoilHolo;
   varying vec2 vPaperUv;
  `+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   float paperInk=0.0;
   float lampHalo=0.0;
   #ifdef USE_MAP
    vec4 faceInk=texture2D(map,vMapUv);
    if (uLampSpot.z > 0.0) {
     vec2 offset=(vMapUv-uLampSpot.xy)*vec2(1.0,1240.0/900.0);
     float radius=length(offset)/uLampSpot.z;
     if (radius < 1.02 && uLampIntensity < 1.0) {
      vec3 darkInk=texture2D(uLampOffPlate,vMapUv).rgb;
      faceInk.rgb=mix(darkInk,faceInk.rgb,uLampIntensity);
     }
     lampHalo=uLampIntensity*smoothstep(0.992,1.0,radius)*(1.0-smoothstep(1.0,1.022,radius));
    }
    vec3 reverseInk=texture2D(uOtherPage,vec2(1.0-vMapUv.x,vMapUv.y)).rgb;
    if (abs(uPaperStock.w) > 0.5) {
     // Compare with the actual stock color so dark chapter paper stays matte.
     paperInk=smoothstep(0.025,0.28,length(faceInk.rgb-uPaperStock.rgb));
     vec3 luma=vec3(0.2126,0.7152,0.0722);
     // Isolate reverse print from the stock, including light ink on dark stock.
     float reverseDensity=dot(uReverseStock-reverseInk,luma);
     float showThrough=reverseDensity*0.04*(1.0-paperInk);
     diffuseColor*=vec4(faceInk.rgb*(1.0-showThrough),faceInk.a);
    } else {
     diffuseColor*=vec4(faceInk.rgb*mix(vec3(1.0),reverseInk,0.04),faceInk.a);
     paperInk=1.0-dot(faceInk.rgb,vec3(0.299,0.587,0.114));
    }
   #endif
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   // Sample the same physical fiber positions from both sides of a leaf.
   vec2 grainUv=vPaperUv;
   if (uPaperStock.w < -0.5) grainUv.x=1.0-grainUv.x;
   grainUv*=1.46*vec2(1.0,1.377);
   float fiber=texture2D(uPaperGrain,grainUv).r;
   float paperGrain=2.0*pow(fiber,7.0);
   float interiorMask=step(0.5,abs(uPaperStock.w));
   float laidWave=0.5+0.5*sin(vPaperUv.y*1240.0*1.047);
   float letterpressBite=clamp(dot(vec2(dFdx(paperInk),dFdy(paperInk)),vec2(-1.0,1.0))*2.4,-1.0,1.0)*interiorMask;
   roughnessFactor*=1.0-paperInk*0.40;
   roughnessFactor=mix(roughnessFactor,1.0,clamp((paperGrain*0.36+laidWave*0.045*interiorMask),0.0,1.0));
   float embossBurnish=0.0;
   vec4 craftSample=texture2D(uCraftMap,vPaperUv);
   float spotGloss=craftSample.r;
   float foilMetal=craftSample.g;
   float velvetMatte=craftSample.b;
   float cavityAo=craftSample.a;
   #ifdef USE_NORMALMAP
    embossBurnish=texture2D(normalMap,vNormalMapUv).a;
    // Die-pressed embossed reliefs are burnished smoother than matte stock,
    // producing live physical specular reflections as the cover curves and turns.
    roughnessFactor=mix(roughnessFactor,0.18,embossBurnish*0.92);
   #endif
   // Extra-matte dyed stock absorbs light so gloss UV and cold foil pop in contrast.
   roughnessFactor=mix(roughnessFactor,0.97,velvetMatte*(1.0-max(spotGloss,foilMetal)));
   // Metallic cold foil carries satin-metallic luster; spot UV lacquer is mirror-crisp.
   roughnessFactor=mix(roughnessFactor,0.22,foilMetal*0.92);
   roughnessFactor=mix(roughnessFactor,0.065,spotGloss*0.96);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   metalnessFactor=mix(metalnessFactor,0.86,foilMetal);
   metalnessFactor=mix(metalnessFactor,0.04,velvetMatte*(1.0-foilMetal));
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
   #include <lights_fragment_end>
   // Boost live 3D direct specular reflection on embossed relief, spot UV, and cold foil.
   float velvetDamp=1.0-velvetMatte*0.55*(1.0-max(spotGloss,foilMetal));
   reflectedLight.directSpecular*=velvetDamp*(1.0+embossBurnish*2.4+paperInk*interiorMask*0.42+spotGloss*3.4+foilMetal*2.2);
   vec3 craftView=normalize(vViewPosition);
   float ndotv=clamp(dot(normal,craftView),0.0,1.0);
   float craftFresnel=pow(1.0-ndotv,2.6);
   // Glancing lacquer reflection for curved CRT glass, water drops, and spot UV varnish.
   reflectedLight.indirectSpecular+=vec3(0.95,0.98,1.0)*spotGloss*(0.06+craftFresnel*0.36);
   // Tinted directional sheen for cold metallic foil / flat holographic iridescence.
   float foilSweep=0.35+0.65*pow(clamp(dot(reflect(-craftView,normal),normalize(vec3(-0.58,0.24,0.78))),0.0,1.0),4.0);
   float holoPhase=clamp(ndotv*3.4+(vPaperUv.x*0.9+vPaperUv.y*0.6)*2.2,0.0,6.28318);
   vec3 holoShift=0.58+0.42*cos(holoPhase+vec3(2.1,0.3,4.2));
   vec3 activeFoilTint=mix(uFoilTint,holoShift*vec3(0.95,1.05,1.02),uFoilHolo);
   reflectedLight.directSpecular+=activeFoilTint*foilMetal*(0.14+foilSweep*0.44+craftFresnel*0.36);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   #include <opaque_fragment>
   gl_FragColor.rgb+=vec3(0.015,0.018,0.001)*lampHalo;
   // Subtle live letterpress ink-edge indentation rim on interior pages.
   gl_FragColor.rgb*=1.0+letterpressBite*0.048*(1.0-spotGloss*0.7);
   // Physical cavity darkening in debossed letterpress recesses and tip-in tape lips.
   gl_FragColor.rgb*=1.0-cavityAo*0.24;
   gl_FragColor.rgb*=1.0-(paperGrain*0.185+laidWave*0.014*interiorMask)*(1.0-max(embossBurnish*0.55,max(spotGloss*0.82,foilMetal*0.65)));
  `);
 };
 material.customProgramCacheKey=()=> 'carapace-fiber-ink-v9';
 return Object.assign(material,{
  setPrint(face:THREE.Texture,reverse:THREE.Texture,paper:string,reversePaper:string,interiorSide:-1|0|1,spot:[number,number,number],lampOff?:THREE.Texture,embossMap?:THREE.Texture,craftMap?:THREE.Texture,foilColor?:string,holo=0){
   if (!material.map) material.needsUpdate=true;
   material.map=face;
   material.normalMap=embossMap??flatNormal;
   craft.value=craftMap??flatCraft;
   foilTint.value.set(foilColor??'#e4dcf4');
   foilHolo.value=holo;
   opposite.value=reverse;
   reverseStock.value.set(reversePaper);
   const color=new THREE.Color(paper);
   stock.value.set(color.r,color.g,color.b,interiorSide);
   lampSpot.value.set(...spot);
   offPlate.value=lampOff??grain;
  }
 });
}
