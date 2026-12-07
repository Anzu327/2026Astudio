import test from 'node:test';
import assert from 'node:assert/strict';
import {build,transform} from 'esbuild';
const bundled=await build({entryPoints:['src/paperGeometry.ts'],bundle:true,platform:'node',format:'esm',write:false});
const geometry=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
const contentBundle=await build({entryPoints:['src/content.ts'],bundle:true,platform:'node',format:'esm',write:false});
const content={code:contentBundle.outputFiles[0].text};
const {allPages,pages,lastSpread,excerpts,songTitles,chapters,originalPages,closingSongTitles,introductionBlocks}=await import('data:text/javascript;base64,'+Buffer.from(content.code).toString('base64'));
test('all 36 content pages remain between cover and back cover',()=>{assert.equal(pages.length,36);assert.deepEqual(allPages.map(p=>p.id),Array.from({length:38},(_,i)=>i));});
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
 assert.equal(lastSpread,19);
});
test('selected Japanese text is present in the supplied lyric source',async()=>{
 const {readFileSync}=await import('node:fs');
 const raw=readFileSync('source/lyrics.rtf','utf8');
 let out='',uc=1,skip=0,depth=0;
 const stack=[];
 for(let i=0;i<raw.length;){
  const ch=raw[i];
  if(ch==='{'){stack.push({uc,skip});depth++;i++;continue;}
  if(ch==='}'){const prev=stack.pop();if(prev){uc=prev.uc;skip=prev.skip;}depth--;i++;continue;}
  if(ch==='\r'||ch==='\n'){i++;continue;}
  if(ch==='\\'){
   const next=raw[i+1];
   if(next==='\\'||next==='{'||next==='}'){if(!skip)out+=next;i+=2;continue;}
   if(next==='\n'||next==='\r'){if(!skip)out+='\n';i+=next==='\r'&&raw[i+2]==='\n'?3:2;continue;}
   if(next==='*'){skip=1;i+=2;continue;}
   if(next==="'"){const hex=raw.slice(i+2,i+4);if(!skip)out+=String.fromCharCode(parseInt(hex,16));i+=4;continue;}
   const m=/^\\([a-z]+)(-?\d+)? ?/i.exec(raw.slice(i));
   if(m){
    const [,word,arg]=m;
    i+=m[0].length;
    if(word==='fonttbl'||word==='colortbl'||word==='stylesheet'||word==='info'){skip=1;continue;}
    if(word==='uc'&&arg!==undefined){uc=Number(arg);continue;}
    if(word==='u'&&arg!==undefined){
     let code=Number(arg);if(code<0)code+=65536;
     if(!skip)out+=String.fromCharCode(code);
     i+=uc;
     continue;
    }
    if(word==='par'||word==='line'){if(!skip)out+='\n';continue;}
    if(word==='tab'){if(!skip)out+='\t';continue;}
    continue;
   }
   i+=2;continue;
  }
  if(!skip)out+=ch;
  i++;
 }
 const normalize=s=>s.replace(/\s/g,'');
 const sourceLines=new Set(out.split(/\r?\n/).map(normalize));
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


test('all original pages retain v1.0 content and order through the palette and introduction revisions',async()=>{
 const {execFileSync}=await import('node:child_process');
 const saved=await transform(execFileSync('git',['show','9ab880ceaba8caf3d5b858d2d8fdb3903799c330:src/content.ts'],{encoding:'utf8'}),{loader:'ts',format:'esm'});
 const baseline=await import('data:text/javascript;base64,'+Buffer.from(saved.code).toString('base64'));
 assert.deepEqual(originalPages,baseline.pages);
 const retained=pages.filter(p=>p.originalId);
 assert.deepEqual(retained.map(p=>p.originalId),Array.from({length:26},(_,i)=>i+1));
 for(const p of retained){const {id,originalId,key,chapterNumber,chapterOpening,blocks,...rest}=p;const {id:oldId,...old}=baseline.pages[originalId-1];
  for(const key of ['bg','ink','accent']){delete rest[key];delete old[key];}
  if(originalId===2){delete rest.text;delete old.text;}
  assert.deepEqual(rest,old);}
});
test('five merged openings precede reading and response spreads',()=>{
 for(const ch of chapters){const group=pages.slice(2+(ch.number-1)*6,8+(ch.number-1)*6);
  assert.ok(group.slice(0,2).every(p=>p.originalId&&p.chapterOpening&&p.chapterNumber===ch.number));
  assert.ok(group.slice(2,4).every(p=>p.layout.startsWith('reading-')));
  assert.equal(group[2].cue,ch.cue);
  assert.equal(group[3].blocks[0].role,'original');assert.ok(group.slice(4).every(p=>p.originalId));
 }
 assert.ok(pages.every(p=>p.layout!=='chapter'));
 assert.equal(new Set(allPages.map(p=>p.key)).size,allPages.length);
});
test('all selected passages have complete Japanese and English counterparts in the additive edition',()=>{
 for(const e of excerpts)for(const lang of ['ja','en'])assert.ok(pages.some(p=>(p.excerptId===e.id&&p.lang===lang&&p.text===e[lang])||(p.blocks??[]).some(b=>b.excerptId===e.id&&b.lang===lang&&b.text===e[lang])),`${e.id}/${lang}`);
});
test('five original English reflections respect the agreed length and paragraph structure',()=>{
 for(const ch of chapters){const count=ch.prose.split(/\s+/).length;assert.ok(count>=100&&count<=140,`${ch.number}: ${count}`);assert.equal(ch.prose.split('\n\n').length,3);}
 for(const ch of chapters){
  const blocks=pages.filter(p=>p.chapterNumber===ch.number&&p.layout?.startsWith('reading-')).flatMap(p=>p.blocks??[]).filter(b=>b.role==='original');
  assert.equal(blocks.map(b=>b.text).join('\n\n'),ch.prose);assert.ok(blocks.every(b=>b.source==='author-response'));
 }
});
test('prose reading spreads remain free of added illustrations',()=>{assert.ok(pages.filter(p=>p.layout?.startsWith('reading-')).every(p=>!p.asset));});

test('chapter identities and original passages remain preserved after narrative revision',async()=>{
 const {execFileSync}=await import('node:child_process');
 const saved=await transform(execFileSync('git',['show','74aa279:src/content.ts'],{encoding:'utf8'}),{loader:'ts',format:'esm'});
 const baseline=await import('data:text/javascript;base64,'+Buffer.from(saved.code).toString('base64'));
 assert.deepEqual(chapters.map(ch=>[ch.name,ch.label,ch.cue]),baseline.chapters.map(ch=>[ch.name,ch.label,ch.cue]));
 for(const p of pages.filter(p=>p.originalId)){
  const old=baseline.pages.find(v=>v.originalId===p.originalId);
  if(p.id!==2)assert.equal(p.text,old.text);assert.equal(p.title,old.title);
 }
 const reading=pages.find(p=>p.key==='chapter-5-passage');
 for(const [id,lang] of [['excerpt-12','en'],['excerpt-13','ja']])assert.ok(reading.blocks.some(b=>b.excerptId===id&&b.lang===lang));
});
test('chapter body text has strong paper contrast and illustrations are distinct',async()=>{
 const bundled=await build({entryPoints:['src/chapterVisuals.ts'],bundle:true,platform:'node',format:'esm',write:false});
 const {chapterVisuals}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
 const luminance=hex=>{const channels=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;};
 for(const p of pages.filter(p=>p.id>=3&&p.id<=32)){const a=luminance(p.bg),b=luminance(p.ink);assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,`Page ${p.id} has insufficient contrast`);}
 assert.equal(new Set(chapterVisuals.map(v=>v.asset)).size,5);
 assert.equal(new Set(chapterVisuals.map(v=>v.separatorAsset)).size,5);
 assert.ok(chapterVisuals.every(v=>v.separatorAsset!==v.asset&&v.separatorAsset!==v.openingAsset));
 assert.equal(new Set(chapterVisuals.map(v=>v.album)).size,4);
 assert.equal(chapterVisuals[2].album,chapterVisuals[4].album);
});


test('MC paraphrase is distinct from author response and appears only in P02',()=>{
 assert.deepEqual(introductionBlocks.map(b=>b.role),['introduction','mc-paraphrase','author-response']);
 assert.equal(introductionBlocks[1].source,'supplied-mc-summary');
 assert.equal(introductionBlocks[2].source,'author-response');
 const count=pages[1].text.split(/\s+/).length;assert.ok(count>=80&&count<=100);
 assert.deepEqual(pages.filter(p=>p.blocks?.some(b=>b.role==='mc-paraphrase')).map(p=>p.id),[2]);
});
test('reading pages advance original prose without duplicating opening excerpts',()=>{
 for(const ch of chapters){
  const reading=pages.filter(p=>p.chapterNumber===ch.number&&p.layout?.startsWith('reading-'));
  const excerptBlocks=reading.flatMap(p=>p.blocks).filter(b=>b.role==='excerpt'||b.role==='translation');
  if(ch.number<=4)assert.deepEqual(excerptBlocks.map(b=>[b.excerptId,b.lang]),ch.number===2?[['excerpt-3','en']]:[]);
  else for(const [id,lang] of [['excerpt-10','ja'],['excerpt-10','en'],['excerpt-11','ja'],['excerpt-11','en'],['excerpt-12','en'],['excerpt-13','ja']])assert.ok(excerptBlocks.some(b=>b.excerptId===id&&b.lang===lang));
 }
 assert.equal(closingSongTitles.length,42);assert.equal(new Set(closingSongTitles).size,42);
});
test('the two closing collage layouts each print 21 titles and cover the catalog exactly once',async()=>{
 const bundle=await build({entryPoints:['src/closingCollage.ts'],bundle:true,platform:'node',format:'esm',write:false});
 const {closingCollageTitles}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
 assert.deepEqual(closingCollageTitles.map(titles=>titles.length),[21,21]);
 assert.deepEqual(closingCollageTitles.flat().sort(),[...closingSongTitles].sort());
});
test('page structure matches v1.3 with the current edition palettes and editorial copy',async()=>{
 const {execFileSync}=await import('node:child_process');
 const path=await import('node:path');
 const baselineBundle=await build({stdin:{contents:execFileSync('git',['show','aefd134:src/content.ts'],{encoding:'utf8'}),resolveDir:path.join(process.cwd(),'src'),loader:'ts'},bundle:true,platform:'node',format:'esm',write:false});
 const baseline=await import('data:text/javascript;base64,'+Buffer.from(baselineBundle.outputFiles[0].text).toString('base64'));
 const revisedPalettes=[
  [[1,2],{bg:'#fffdf9'}],
  [[5,6],{bg:'#fffdf9',ink:'#101d48',accent:'#8c723f'}],
  [[9,10],{bg:'#e5f0ef',ink:'#121c21',accent:'#19a9b8'}],
  [[11,12],{bg:'#fffdf9',ink:'#162326',accent:'#8e3b4e'}],
  [[15,16],{bg:'#083f7d',ink:'#f2f8fc',accent:'#d6cfff'}],
  [[17,18],{bg:'#fffdf9',ink:'#143242',accent:'#5e5074'}],
  [[19,20],{bg:'#fffdf9',ink:'#111111',accent:'#d9ff00'}],
  [[23,24],{bg:'#fffdf9',ink:'#1d1c22',accent:'#5f4870'}],
  [[29,30],{bg:'#fffdf9',ink:'#1d4268',accent:'#786b88'}],
  [[31,32],{bg:'#083a72',ink:'#f4f8fc',accent:'#ff5a1f'}],
  [[33,34],{bg:'#efe6d8',ink:'#28211d',accent:'#b34237'}],
  [[35,36],{bg:'#fffdf9'}],
 ];
 for(const p of allPages){
  const before=baseline.allPages.find(b=>b.id===p.id),actual={...p},expected={...before};
  const palette=revisedPalettes.find(([ids])=>ids.includes(p.id))?.[1];
  if(palette)Object.assign(expected,palette);
  if(p.id===2||p.layout?.startsWith('reading-'))for(const key of ['text','blocks','lang']){delete actual[key];delete expected[key];}
  assert.deepEqual(actual,expected,`Unexpected change on P${p.id}`);
 }
});
test('inner glimpse has one bounded peak, a lasting print state and a static reduced mode',async()=>{
 const bundle=await build({entryPoints:['src/thunderExposure.ts'],bundle:true,platform:'node',format:'esm',write:false});
 const {thunderExposure:exposure,THUNDER_DURATION}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
 assert.equal(THUNDER_DURATION,2.2);assert.equal(exposure(0),.24);assert.ok(exposure(.1)>.24);
 assert.equal(exposure(.45),.85);assert.equal(exposure(1.05),.85);assert.equal(exposure(2.2),.55);assert.equal(exposure(60),.55);
 for(const t of [0,.1,.45,1.05,1.6,2.2,60])assert.equal(exposure(t,true),.55);
 for(let t=0;t<=4;t+=.01)assert.ok(exposure(t)>=.24-1e-12&&exposure(t)<=.85+1e-12);
 for(const t of [.45,1.05,2.2])assert.ok(Math.abs(exposure(t-.0001)-exposure(t+.0001))<.002);
});
