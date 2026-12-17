const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const src=f=>read('src/'+f+'.js');
const core=['geometry','physics','flow'].map(src).join('\n');
const worker=core+'\n'+src('worker');
const html=read('src/index.html').replace('/*STYLE*/',()=>read('src/style.css')).replace('/*HELP*/',()=>read('src/help.html')).replace('<!--scripts-->',()=>[
 '<script>/*'+read('vendor/LICENSE')+'*/\n'+read('vendor/three.min.js')+'</script>',
 '<script id="workerSource" type="text/plain">'+worker+'</script>',
 '<script>\n'+core+'\n'+['scene','experiments','chart','storage','print','ui'].map(src).join('\n')+'\n</script>'
].join('\n'));
fs.writeFileSync('AeroLab.html',html);
console.log('AeroLab.html',Buffer.byteLength(html),'байт');
