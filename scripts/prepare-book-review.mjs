import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
// Recreate the v1.0 source used by the browser's pixel comparison.
await mkdir('qa/v1-reference',{recursive:true});
for(const file of ['content.ts','painter.ts']){
 const source=execFileSync('git',['show',`v1.0:src/${file}`],{encoding:'utf8'});
 await writeFile(`qa/v1-reference/${file}`,source);
}
console.log('Print review ready at /tests/page-review.html');
