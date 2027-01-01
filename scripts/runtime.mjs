import {mkdir, readFile, readdir, copyFile, writeFile, stat} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';

// The system revision fixes the compiler, standard library and browser VM together.
export const commit = '9b3dbe8bd68dc173b0792135535172ea63bf5347';
export const version = '0.1.0-preview.3';
export const embedding = 'aeb5a2bf4b3668c5298baa205088184f1c9733b5';
const files = ['caldril-compiler.js','caldril-runtime.js','caldril-wire.js','caldril-files.js',
  'caldril-service-bridge.js','caldril-vm.js','caldril-vm.wasm','std/Caldril.TypeScript.Runtime.rhil',
  'std/TypeScript.declarations','THIRD-PARTY-NOTICES.md'];

export async function runtime() {
  const options = process.env.CALDRIL_WASM ? [process.env.CALDRIL_WASM] : ['.cache/wasm','../../bin/wasm'];
  const source = (await Promise.all(options.map(async p =>
    await stat(join(p,'caldril-vm.wasm')).then(()=>resolve(p)).catch(()=>null)))).find(Boolean);
  if(!source) throw Error('Browser build missing. See README.md to build the Caldril WebAssembly bundle.');
  const libs = (await readdir(join(source,'_framework'))).filter(name=>name.endsWith('.wasm') || name.endsWith('.js')).sort();
  for (const name of ['dotnet.js','dotnet.native.wasm','caldril-browser.wasm']) {
    if(!libs.includes(name)) throw Error('Missing '+name+' in the browser bundle');
  }
  const outputs=[];
  const hash = createHash('sha256');
  for (const path of [...files,...libs.map(n=>'_framework/'+n)]) {
    const raw = await readFile(join(source,path));
    hash.update(path).update(raw);
    // .NET downloads are decoded in the worker. Static hosting needs no special
    // content-encoding rules and the entire browser compiler stays cacheable.
    const compress = path.startsWith('_framework/') && path.endsWith('.wasm');
    outputs.push({name:compress ? path+'.bin' : path, data:compress ? gzipSync(raw,{level:9}) : raw});
  }
  const directory = 'engine/'+hash.digest('hex').slice(0,14);
  for(const sub of ['std','_framework']) await mkdir(join('dist',directory,sub),{recursive:true});
  let size=0;
  for (const {name,data} of outputs){
    size+=data.length;
    await writeFile(join('dist',directory,name),data);
  }
  await copyFile(join(source,'THIRD-PARTY-NOTICES.md'),'dist/licenses/compiler.txt');
  console.log('Caldril WebAssembly assets '+(size/1048576).toFixed(1)+' MiB');
  return {base:'/'+directory+'/',size};
}
