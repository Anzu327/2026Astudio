import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from '/Users/fred/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp/dist/index.mjs';
sharp.cache(false);sharp.concurrency(2);
for(const edition of ['normal','reversed']){
 const manifest=JSON.parse(await fs.readFile(new URL(`../tmp/psd-a1/${edition}-manifest.json`,import.meta.url),'utf8'));
 for(const layer of manifest.layers){
  let render;
  if(layer.sourceGroup==='Atmospheric-forest-300ppi'){
   render=sharp(fileURLToPath(new URL(`../output/poster/hybrid/${edition}-forest-300ppi.jpg`,import.meta.url)),{limitInputPixels:false}).resize(7016,9933,{fit:'fill'});
  }else{
   render=sharp(layer.svg,{density:72,limitInputPixels:false});
  }
  await render.ensureAlpha().png({compressionLevel:4}).toFile(layer.png);
  const m=await sharp(layer.png,{limitInputPixels:false}).metadata();
  if(m.width!==7016||m.height!==9933)throw new Error('Unexpected raster size '+layer.name);
  process.stdout.write(edition+': '+layer.name+' rendered\n');
 }
}
