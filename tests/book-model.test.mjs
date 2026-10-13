import test from 'node:test';
import assert from 'node:assert/strict';
import {build,transform} from 'esbuild';
import {readFile} from 'node:fs/promises';
const bundled=await build({entryPoints:['src/paperGeometry.ts'],bundle:true,platform:'node',format:'esm',write:false});
const geometry=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
const content=await transform(await readFile('src/content.ts','utf8'),{loader:'ts',format:'esm'});
const {allPages,pages,lastSpread,excerpts,songTitles}=await import('data:text/javascript;base64,'+Buffer.from(content.code).toString('base64'));
test('all 26 content pages remain between cover and back cover',()=>{assert.equal(pages.length,26);assert.deepEqual(allPages.map(p=>p.id),Array.from({length:28},(_,i)=>i));});
test('inspiration attribution occurs only in the introduction',()=>{assert.deepEqual(allPages.filter(p=>(p.text+p.title).includes('ZUTOMAYO')).map(p=>p.id),[2]);});
test('the cylindrical page remains finite at both flat limits and across tilted curls',()=>{
 for(const tilt of [-Math.PI/4,0,Math.PI/4])for(const dir of [-1,1])for(const p of [0,.001,.03,.2,.5,.8,.999,1])for(let u=0;u<=1;u+=.125)for(let v=0;v<=1;v+=.125){const point=geometry.curvedPoint(u,v,p,dir,tilt);assert.ok(point.every(Number.isFinite));assert.ok(Math.abs(point[0])<8&&Math.abs(point[1])<4&&Math.abs(point[2])<5);}
});
test('the middle of the spine stays fixed throughout a forward or reverse turn',()=>{for(let p=0;p<=1;p+=.05)for(const dir of [-1,1]){const point=geometry.curvedPoint(0,.5,p,dir,0);assert.ok(Math.abs(point[0])<1e-8);assert.ok(Math.abs(point[1])<1e-8);}});
test('static paper surfaces have finite geometry and surface normals',()=>{for(const side of [false,true]){const g=geometry.restGeometry(side);assert.ok([...g.attributes.position.array,...g.attributes.normal.array].every(Number.isFinite));g.dispose();}});

test('Japanese and English passages retain explicit language and source records',()=>{
 assert.ok(pages.every(p=>['ja','en'].includes(p.lang)));
 assert.ok(pages.filter(p=>p.kind==='spread'&&p.id!==2).every(p=>excerpts.some(e=>e.id===p.excerptId)));
 assert.ok(excerpts.every(e=>e.source==='lyrics.rtf'&&e.ja&&e.en));
 assert.equal(songTitles.length,15);assert.equal(new Set(songTitles).size,15);
 assert.equal(lastSpread,14);
});
test('selected Japanese text is present in the supplied lyric source',async()=>{
 const {execFileSync}=await import('node:child_process');
 const source=execFileSync('textutil',['-convert','txt','-stdout','source/lyrics.rtf'],{encoding:'utf8'});
 const normalize=s=>s.replace(/\s/g,'');
 const sourceLines=new Set(source.split('\n').map(normalize));
 for(const e of excerpts)for(const line of e.ja.split('\n'))assert.ok(sourceLines.has(normalize(line)),line);
});

test('exposed sheets sit above the next sheet on either pile',()=>{for(let n=0;n<pages.length/2;n++){assert.ok(geometry.stackWeight(n,0,pages.length/2)>geometry.stackWeight(n+1,0,pages.length/2));assert.ok(geometry.stackWeight(n,1,pages.length/2)<geometry.stackWeight(n+1,1,pages.length/2));}for(let u=0;u<=1;u+=1/64)for(let v=0;v<=1;v+=1/88){assert.ok(geometry.restingZ(u,v)>=-1e-8);}});


test('closed-cover endpoints and their stationary underpage share the same moving spine',()=>{
 const w=geometry.PAGE_WIDTH;
 for(const [from,to] of [[0,1],[1,0],[13,14],[14,13]]){
  const dir=Math.sign(to-from);
  for(const t of [0,.1,.5,.9,1]){
   const offset=geometry.bookCenterOffset(from,lastSpread)*(1-t)+geometry.bookCenterOffset(to,lastSpread)*t;
   const p=dir>0?t:1-t;
   const spine=geometry.curvedPoint(0,.5,p,dir,0);
   assert.ok(Math.abs(spine[0]+offset-offset)<1e-8);
   for(const u of [0,.25,.5,.75,1]){
    const x=geometry.curvedPoint(u,.5,p,dir,0)[0]+offset;
    if(t===0||t===1)assert.ok(Math.abs(x-(Math.cos(p*Math.PI)*u*w+offset))<1e-8);
   }
  }
 }
 assert.equal(geometry.bookCenterOffset(0,lastSpread),-w/2);
 assert.equal(geometry.bookCenterOffset(lastSpread,lastSpread),w/2);
 assert.equal(geometry.bookCenterOffset(1,lastSpread),0);
});
