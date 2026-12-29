import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
export function html(standalone=true) {
  const modules=['src/catalog.js','src/engine.js','src/benchmark.js','ui/art.js','ui/app.js']
    .map(f=>read(f).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
    .replace('/* STANDALONE */true',String(standalone));
  return read('ui/index.html').replace('/* STYLES */',()=>read('ui/style.css')).replace('/* MODULES */',()=>modules);
}
if(import.meta.main){
  mkdirSync('dist',{recursive:true});
  writeFileSync('dist/index.html',html());
}
