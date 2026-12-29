// Bundle the page for offline use. All paths are relative to this script.
import {readFileSync,writeFileSync} from 'node:fs';
const file = path => new URL(path, import.meta.url);
const read = path => readFileSync(file(path),'utf8');
const base64 = path => readFileSync(file(path)).toString('base64');
const shaderFiles = {
  environment:'environment.glsl', sky:'sky.glsl', eave:'eave.glsl',
  vertex:'ice.vert', ice:'ice.frag'
};
const shaders = Object.fromEntries(Object.entries(shaderFiles).map(
  ([name,path]) => [name,read(path)]
));
const code = [
  read('three.min.js'),
  'const shaders='+JSON.stringify(shaders)+';',
  ...['model','audio','macro','scene'].map(name=>read(name+'.js'))
].join('\n');
let html = read('index.template.html')
  .replace('{{font}}',()=>base64('abril-fatface.woff2'))
  .replace('/*code*/',()=>code);
for(const name of ['village.webp','lamp.webp']){
  html=html.replace(name,()=>'data:image/webp;base64,'+base64(name));
}
const notices = [read('LICENSE'),read('THIRD_PARTY_NOTICES.txt')].join('\n');
writeFileSync(file('index.html'),html+'<!-- '+notices+' -->\n');
