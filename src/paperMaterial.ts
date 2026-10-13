import * as THREE from 'three';
/** Paper/ink response calibrated against Paper Mono's public renderer. */
export function paperMaterial(grain:THREE.Texture){
 const material=new THREE.MeshStandardMaterial({color:'#ffffff',metalness:.17,roughness:.5});
 const opposite={value:grain};material.userData.opposite=opposite;
 material.onBeforeCompile=shader=>{
  shader.uniforms.uPaperGrain={value:grain};shader.uniforms.uOtherPage=opposite;
  shader.vertexShader='varying vec2 vPaperUv;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPaperUv=uv;');
  shader.fragmentShader='uniform sampler2D uPaperGrain;\nuniform sampler2D uOtherPage;\nvarying vec2 vPaperUv;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   float paperInk=0.0;
   #ifdef USE_MAP
    vec4 faceInk=texture2D(map,vMapUv);
    vec3 reverseInk=texture2D(uOtherPage,vec2(1.0-vMapUv.x,vMapUv.y)).rgb;
    diffuseColor*=vec4(faceInk.rgb*mix(vec3(1.0),reverseInk,0.04),faceInk.a);
    paperInk=1.0-dot(faceInk.rgb,vec3(0.299,0.587,0.114));
   #endif
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   float fiber=texture2D(uPaperGrain,vPaperUv*1.46*vec2(1.0,1.377)).r;
   float paperGrain=2.0*pow(fiber,7.0);
   roughnessFactor*=1.0-paperInk*0.33;
   roughnessFactor=mix(roughnessFactor,1.0,clamp(paperGrain*0.33,0.0,1.0));
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   #include <opaque_fragment>
   gl_FragColor.rgb*=1.0-paperGrain*0.17;
  `);
 };
 material.customProgramCacheKey=()=> 'carapace-fiber-ink-v1';return material;
}
