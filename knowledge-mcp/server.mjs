// Local teaching example for a trusted operator and public sample data.
// Do not expose the compiler or this process to untrusted callers.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const server = new McpServer({name:'caldril-knowledge',version:'1.0.0'});
const text = value => ({content:[{type:'text',text:JSON.stringify(value)}]});
const api = await readFile(new URL('kn.ts',import.meta.url),'utf8');
const example = await readFile(new URL('main.ts',import.meta.url),'utf8');
const limits = {sourceCharacters:4000, maxInstructions:1000000, outputBytes:16384, maxRows:20};
server.registerTool('kn_describe',{
  description:'List the functions for searching the sample rules and show an example query.',inputSchema:{}
},async()=>text({
  purpose:'Find rules with code but no linked test.',
  module:'./kn.ts',rules:'kn.rules({prefix: string}) finds rules whose ident starts with the given prefix.',
  links:'kn.implementations(rule) and kn.verifications(rule) return file names.',
  output:'result.emit(value) writes one JSON value per line.', limits,example
}));

let busy=false;
server.registerTool('kn_execute',{
  description:'Run a trusted TypeScript query on the sample rules. Use this tool on your computer only.',
  inputSchema:{source:z.string().min(1).max(limits.sourceCharacters)}
},async({source})=>{
  if(busy)return {...text({message:'A query is running. Wait for it to finish, then try again.'}),isError:true};
  busy=true;
  let cwd,stage='prepare';
  try {
    cwd=await mkdtemp(join(tmpdir(),'caldril-kn-'));
    await writeFile(join(cwd,'kn.ts'),api);
    await writeFile(join(cwd,'main.ts'),source);
    const options={cwd,timeout:15000,killSignal:'SIGKILL',maxBuffer:65536,windowsHide:true};
    stage='compile';
    await exec(process.env.CALDRIL_COMPILE||'caldril-compile',
      ['main.ts','--level','4','-o','main.rmod'],options);
    stage='run';
    const {stdout}=await exec(process.env.CALDRIL_RUN||'caldril-run',
      ['main.rmod','--allow','console:write','--max-instructions',String(limits.maxInstructions)],
      {...options,maxBuffer:limits.outputBytes});
    stage='decode';
    const lines=stdout.trim()?stdout.trim().split(/\r?\n/):[];
    if(lines.length>limits.maxRows)throw Error('The query returned more than 20 rows. Narrow the search and try again.');
    return text({snapshot:'demo-v1',output:lines.map(line=>JSON.parse(line))});
  } catch(e) {
    const message=e.code==='ENOENT'?'Check that the server can find caldril-compile and caldril-run.':String(e.stderr||e.stdout||e.message).slice(0,1200);
    return {...text({stage,message}),isError:true};
  } finally {
    try { if(cwd)await rm(cwd,{recursive:true,force:true}); } finally { busy=false; }
  }
});
await server.connect(new StdioServerTransport());
