import test from 'node:test';
import assert from 'node:assert/strict';
import {build,transform} from 'esbuild';
const bundled=await build({entryPoints:['src/paperGeometry.ts'],bundle:true,platform:'node',format:'esm',write:false});
const geometry=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
const contentBundle=await build({entryPoints:['src/content.ts'],bundle:true,platform:'node',format:'esm',write:false});
const content={code:contentBundle.outputFiles[0].text};
const {allPages,pages,lastSpread,excerpts,songTitles,chapters,originalPages}=await import('data:text/javascript;base64,'+Buffer.from(content.code).toString('base64'));
test('all 46 content pages remain between cover and back cover',()=>{assert.equal(pages.length,46);assert.deepEqual(allPages.map(p=>p.id),Array.from({length:48},(_,i)=>i));});
test('inspiration attribution occurs only in the introduction',()=>{assert.deepEqual(allPages.filter(p=>(p.text+p.title).includes('ZUTOMAYO')).map(p=>p.id),[2]);});
test('the cylindrical page remains finite at both flat limits and across tilted curls',()=>{
 for(const tilt of [-Math.PI/4,0,Math.PI/4])for(const dir of [-1,1])for(const p of [0,.001,.03,.2,.5,.8,.999,1])for(let u=0;u<=1;u+=.125)for(let v=0;v<=1;v+=.125){const point=geometry.curvedPoint(u,v,p,dir,tilt);assert.ok(point.every(Number.isFinite));assert.ok(Math.abs(point[0])<8&&Math.abs(point[1])<4&&Math.abs(point[2])<5);}
});
test('the middle of the spine stays fixed throughout a forward or reverse turn',()=>{for(let p=0;p<=1;p+=.05)for(const dir of [-1,1]){const point=geometry.curvedPoint(0,.5,p,dir,0);assert.ok(Math.abs(point[0])<1e-8);assert.ok(Math.abs(point[1])<1e-8);}});
test('static paper surfaces have finite geometry and surface normals',()=>{for(const side of [false,true]){const g=geometry.restGeometry(side);assert.ok([...g.attributes.position.array,...g.attributes.normal.array].every(Number.isFinite));g.dispose();}});

test('Japanese and English passages retain explicit language and source records',()=>{
 assert.ok(pages.every(p=>['ja','en'].includes(p.lang)));
 assert.ok(pages.filter(p=>p.originalId&&p.kind==='spread'&&p.originalId!==2).every(p=>excerpts.some(e=>e.id===p.excerptId)));
 assert.ok(pages.flatMap(p=>p.blocks??[]).filter(b=>b.role==='excerpt'||b.role==='translation').every(b=>excerpts.some(e=>e.id===b.excerptId&&e[b.lang]===b.text)));
 assert.ok(excerpts.every(e=>e.source==='lyrics.rtf'&&e.ja&&e.en));
 assert.equal(songTitles.length,15);assert.equal(new Set(songTitles).size,15);
 assert.equal(lastSpread,24);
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
 for(const [from,to] of [[0,1],[1,0],[lastSpread-1,lastSpread],[lastSpread,lastSpread-1]]){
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


test('all original pages retain v1.0 content and order with authorized chapter and prologue recoloring',async()=>{
 const {execFileSync}=await import('node:child_process');
 const saved=await transform(execFileSync('git',['show','v1.0:src/content.ts'],{encoding:'utf8'}),{loader:'ts',format:'esm'});
 const baseline=await import('data:text/javascript;base64,'+Buffer.from(saved.code).toString('base64'));
 assert.deepEqual(originalPages,baseline.pages);
 const retained=pages.filter(p=>p.originalId);
 assert.deepEqual(retained.map(p=>p.originalId),Array.from({length:26},(_,i)=>i+1));
 for(const p of retained){const {id,originalId,key,...rest}=p;const {id:oldId,...old}=baseline.pages[originalId-1];
  if(originalId<=22||originalId>=25){for(const key of ['bg','ink','accent']){delete rest[key];delete old[key];}}
  assert.deepEqual(rest,old);}
});
test('five independent separators and reading spreads are inserted around original art',()=>{
 for(const ch of chapters){const group=pages.slice(2+(ch.number-1)*8,10+(ch.number-1)*8);
  assert.deepEqual(group.slice(0,2).map(p=>p.layout),['chapter','chapter']);assert.equal(group[0].title,ch.name);
  assert.ok(group.slice(2,4).every(p=>p.originalId));
  assert.ok(group.slice(4,6).every(p=>p.layout.startsWith('reading-')));
  assert.equal(group[5].blocks[0].role,'original');assert.ok(group.slice(6).every(p=>p.originalId));
 }
 assert.equal(new Set(allPages.map(p=>p.key)).size,allPages.length);
});
test('all selected passages have complete Japanese and English counterparts in the additive edition',()=>{
 for(const e of excerpts)for(const lang of ['ja','en'])assert.ok(pages.some(p=>(p.excerptId===e.id&&p.lang===lang&&p.text===e[lang])||(p.blocks??[]).some(b=>b.excerptId===e.id&&b.lang===lang&&b.text===e[lang])),`${e.id}/${lang}`);
});
test('five original English reflections respect the agreed length and paragraph structure',()=>{
 for(const ch of chapters){const count=ch.prose.split(/\s+/).length;assert.ok(count>=100&&count<=140,`${ch.number}: ${count}`);assert.equal(ch.prose.split('\n\n').length,3);}
 assert.equal(pages.flatMap(p=>p.blocks??[]).filter(b=>b.role==='original').length,5);
});
test('prose reading spreads remain free of added illustrations',()=>{assert.ok(pages.filter(p=>p.layout?.startsWith('reading-')).every(p=>!p.asset));});

// Visual revision may change chapter color and imagery, never the edition's text or layout.
test('the visual revision preserves v2.0 content with authorized colors and cover imagery',async()=>{
 const {execFileSync}=await import('node:child_process');
 const saved=await transform(execFileSync('git',['show','74aa279:src/content.ts'],{encoding:'utf8'}),{loader:'ts',format:'esm'});
 const baseline=await import('data:text/javascript;base64,'+Buffer.from(saved.code).toString('base64'));
 const withoutColor=value=>{const copy={...value};for(const key of ['bg','ink','accent'])delete copy[key];if(copy.kind==='cover'||copy.kind==='back')delete copy.asset;return copy;};
 assert.deepEqual(allPages.map(withoutColor),baseline.allPages.map(withoutColor));
 assert.deepEqual(chapters.map(withoutColor),baseline.chapters.map(withoutColor));
 for(const p of pages.filter(p=>p.id>42&&p.id!==45&&p.id!==46))assert.deepEqual(p,baseline.allPages[p.id]);
});
test('chapter body text has strong paper contrast and illustrations are distinct',async()=>{
 const bundled=await build({entryPoints:['src/chapterVisuals.ts'],bundle:true,platform:'node',format:'esm',write:false});
 const {chapterVisuals}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
 const luminance=hex=>{const channels=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;};
 for(const p of pages.filter(p=>p.id>=3&&p.id<=42)){const a=luminance(p.bg),b=luminance(p.ink);assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,`Page ${p.id} has insufficient contrast`);}
 assert.equal(new Set(chapterVisuals.map(v=>v.asset)).size,5);
 assert.equal(new Set(chapterVisuals.map(v=>v.separatorAsset)).size,5);
 assert.ok(chapterVisuals.every(v=>v.separatorAsset!==v.asset&&v.separatorAsset!==v.openingAsset));
 assert.equal(new Set(chapterVisuals.map(v=>v.album)).size,4);
 assert.equal(chapterVisuals[2].album,chapterVisuals[4].album);
});
