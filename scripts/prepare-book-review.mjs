import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
// Recreate the v1.0 source used by the browser's pixel comparison.
await mkdir('qa/v1-reference',{recursive:true});
for(const file of ['content.ts','painter.ts']){
 const source=execFileSync('git',['show',`v1.0:src/${file}`],{encoding:'utf8'});
 await writeFile(`qa/v1-reference/${file}`,source);
}
// Same-color/same-type before-after comparison for the approved separator artwork.
await mkdir('qa/separator-reference',{recursive:true});
for(const file of ['editorialPainter.ts','painter.ts']){
 const source=execFileSync('git',['show',`74aa279:src/${file}`],{encoding:'utf8'})
  .replace("from './content'","from '../../src/content'")
  .replace('import {originalPages,type Page}','import {themedOriginalPages as originalPages,type Page}');
 await writeFile(`qa/separator-reference/${file}`,source);
}
// Freeze every source dependency of the approved pre-revision edition.
const narrativeCommit='aefd1349f6536dea8b15a3feaad05ad34009eaa9';
for(const path of execFileSync('git',['ls-tree','-r','--name-only',narrativeCommit,'src'],{encoding:'utf8'}).trim().split(/\r?\n/)){
 const destination=`qa/narrative-reference/${path}`;
 await mkdir(destination.slice(0,destination.lastIndexOf('/')),{recursive:true});
 await writeFile(destination,execFileSync('git',['show',`${narrativeCommit}:${path}`]));
}
console.log('Print review ready at /tests/page-review.html');
