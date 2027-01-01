// This module has its own event loop. Terminating it interrupts a synchronous
// compilation as well as a running guest without blocking the editor.
const root = new URL(ENGINE_BASE, self.location.origin);
const send = (type, fields={}) => self.postMessage({type,...fields});
const arrival = name => new URL(name,root).href;
let engine;
let busy = false;
let last;
let loaded = 0;
const sourceLimit = 32768;
const outputLimit = 32768;

async function inflate(uri, hash) {
  const response = await fetch(uri+'.bin');
  if(!response.ok) throw Error('A compiler file didn’t load. Check your connection and try again.');
  loaded += Number(response.headers.get('Content-Length')) || 0;
  send('progress',{loaded});
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const data = await new Response(stream).arrayBuffer();
  if (hash?.startsWith('sha256-')) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',data));
    if ('sha256-'+btoa(String.fromCharCode(...digest))!==hash) throw Error('Caldril couldn’t verify the downloaded file. Reload the page to try again.');
  }
  return new Response(data,{headers:{'Content-Type':'application/wasm'}});
}

async function init() {
  if (!self.WebAssembly || !self.DecompressionStream) throw Error('Your browser needs WebAssembly and gzip support to run this example. Try an up-to-date browser.');
  send('loading');
  const [{dotnet},{loadRillCompiler},{loadRillRuntime}] = await Promise.all([
    import(arrival('_framework/dotnet.js')), import(arrival('caldril-compiler.js')), import(arrival('caldril-runtime.js'))
  ]);
  dotnet.withResourceLoader((_kind,name,url,hash) => name.endsWith('.wasm') ? inflate(url,hash) : undefined);
  const [vm,compiler] = await Promise.all([loadRillRuntime(),loadRillCompiler()]);
  send('warming');
  await compiler.prepareTypeScript();
  send('ready');
  return {compiler,vm};
}

function boot() {
  return engine ??= init();
}
function outputGuard() {
  let written = 0;
  return part => {
    written+=part.length;
    if (written>outputLimit) throw Error('The program printed more than 32,768 characters. Print fewer results and run it again.');
  };
}
// .NET classifies a worker with an onmessage property as a managed thread.
// Leave that property unset so this worker owns its own runtime.
self.addEventListener('message', async event => {
  const request = event.data;
  if (request.type === 'warm') {
    boot().catch(e=>send('fatal',{message:String(e.message || e)}));
    return;
  }
  if (busy || request.type !== 'run') return;
  busy = true;
  let phase = 'Loading Caldril';
  try {
    const {source,allow,budget,moduleName,level,kn}=request;
    if (typeof source!=='string' || !source.trim()) throw Error('Enter some TypeScript in the editor first.');
    if (source.length>sourceLimit || (kn && kn.length>sourceLimit)) throw Error('Shorten the program to 32,768 characters or fewer.');
    if (!Number.isSafeInteger(budget) || budget<0 || budget>1000000) throw Error('Enter a whole number from 0 to 1,000,000 for Instruction limit.');
    if (![2,3,4].includes(level) || !/^[a-z][a-z0-9_]{0,30}$/i.test(moduleName)) throw Error('Check the file name and choose Caldril level 2, 3 or 4.');
    const {compiler,vm} = await boot();
    phase='Compilation';
    send('compiling');
    const start=performance.now();
    const reuse = last && last.source===source && last.kn===kn && last.level===level && last.moduleName===moduleName;
    if (!reuse) {
      last=undefined;
      if (kn) compiler.writeText('/caldril/kn.ts',kn);
      else if (compiler.exists('/caldril/kn.ts')) compiler.delete('/caldril/kn.ts');
      const built=await compiler.compile(source,{moduleName,level});
      if (built.exitCode!==0 || !built.module) {
        send('diagnostics',{message:String(built.error || built.output || 'Caldril could not compile this program.').slice(0,6000),
          diagnostics:built.diagnostics?.slice(0,12)??[]});
        return;
      }
      last={source,kn,level,moduleName,bytes:built.module};
    }
    const compileMs=performance.now()-start;
    send('compiled',{bytes:last.bytes,compileMs,reuse:!!reuse});
    if(request.compileOnly) {
      send('built');
      return;
    }
    phase='Execution';
    const go=performance.now();
    const guard=outputGuard();
    const result=await vm.run(last.bytes,{moduleName,allow:allow===true ? ['console:write'] : [],
      maxInstructions:budget, budget:4096, onOutput:guard, onErrorOutput:guard});
    send('done',{exit:result.exitCode,output:result.output.slice(0,outputLimit),
      error:result.error.slice(0,4000),instructions:String(result.instructions??'0'),runMs:performance.now()-go});
  } catch(e) {
    send('fatal',{message:(phase==='Loading Caldril'?'Caldril could not start. ':phase==='Compilation'?'Caldril could not compile the program. ':'The program stopped. ')+String(e.message||e).slice(0,1600)});
  } finally {
    busy=false;
  }
});
