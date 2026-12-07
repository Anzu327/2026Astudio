import {build} from 'vite';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const assetsDir=path.join(root,'public/assets');
const mime={'.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ttf':'font/ttf','.woff2':'font/woff2'};
const assets={};
for(const name of readdirSync(assetsDir)){
 const type=mime[path.extname(name)];
 if(type)assets['/assets/'+name]=`data:${type};base64,${readFileSync(path.join(assetsDir,name)).toString('base64')}`;
}
const cameraFiles=[
 'models/hand_landmarker.task',
 ...readdirSync(path.join(root,'public/mediapipe')).filter(name=>/^vision_wasm.*\.(js|wasm)$/.test(name)).map(name=>'mediapipe/'+name),
];
const cameraMime={'.js':'text/javascript','.wasm':'application/wasm','.task':'application/octet-stream'};
const cameraAssets=Object.fromEntries(cameraFiles.map(file=>[
 file,`data:${cameraMime[path.extname(file)]};base64,${readFileSync(path.join(root,'public',file)).toString('base64')}`,
]));
const result=await build({
 configFile:false,root,publicDir:false,
 plugins:[{
  name:'carapace-offline-assets',enforce:'pre',
  transform(code,id){
   if(path.resolve(id)===path.resolve(root,'src','styles.css'))return code.replace(/\/assets\/[\w.-]+/g,p=>assets[p]??p);
  }
 }],
 define:{'process.env.NODE_ENV':JSON.stringify('production')},
 esbuild:{jsx:'automatic'},
 build:{write:false,assetsInlineLimit:Infinity,cssCodeSplit:false,reportCompressedSize:false,
  rollupOptions:{input:path.join(root,'src/main.jsx'),output:{format:'iife',inlineDynamicImports:true}}}
});
const output=result.output;
const js=output.filter(f=>f.type==='chunk').map(f=>f.code).join('\n');
const css=output.filter(f=>f.type==='asset'&&f.fileName.endsWith('.css')).map(f=>f.source).join('\n');
if(!js.includes('__carapaceAssets')||/\/assets\/paper-grain\.webp["']\)/.test(js))throw new Error('Offline asset transform failed');
const licenses=readdirSync(assetsDir).filter(n=>n.endsWith('-OFL.txt')).map(n=>`${n}\n${readFileSync(path.join(assetsDir,n),'utf8')}`).join('\n\n');
const safeScript=s=>s.replace(/<\/script/gi,'<\\/script');
const html=`<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>CARAPACE — An Atlas of Inner Worlds</title><style>${css}</style></head><body><div id="root"></div><script>window.__carapaceAssets=${safeScript(JSON.stringify(assets))};</script><script>window.__carapaceCameraAssets=${JSON.stringify(cameraAssets)};</script><script>${safeScript(js)}</script><!-- Font licenses\n${licenses.replace(/-->/g,'-- >')}\n--></body></html>`;
const target=path.join(root,'CARAPACE.html');
writeFileSync(target,html);
console.log(`Offline book: ${target} (${(Buffer.byteLength(html)/1024/1024).toFixed(1)} MB)`);
