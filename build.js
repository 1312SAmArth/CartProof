import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const encode=p=>readFileSync(new URL(p,import.meta.url)).toString('base64');
export function html(standalone=true) {
  const modules=['src/catalog.js','src/engine.js','src/benchmark.js','ui/art.js','ui/app.js']
    .map(f=>read(f).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
    .replace('/* STANDALONE */true',String(standalone));
  const style=read('ui/style.css').replace('INTER_FONT',()=>encode('ui/inter.woff'));
  return read('ui/index.html').replace('/* STYLES */',()=>style)
    .replace('/* MODULES */',()=>modules.replace('SONIC_IMAGE',()=>encode('ui/sonic.webp')))
    .replace('<!-- LICENSE -->',()=>'<!-- '+read('ui/OFL.txt')+' -->');
}
if(import.meta.main){
  mkdirSync('dist',{recursive:true});
  writeFileSync('dist/index.html',html());
}
