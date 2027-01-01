import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const client=new Client({name:'tutorial-test',version:'1.0.0'});
const env={PATH:process.env.PATH};
for(const k of ['CALDRIL_COMPILE','CALDRIL_RUN','HOME','SystemRoot','TEMP','TMP','DOTNET_ROOT'])
  if(process.env[k])env[k]=process.env[k];
await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('server.mjs',import.meta.url))],env}));
async function call(name,args={}){
 const reply=await client.callTool({name,arguments:args});
 if(reply.isError)throw Error(reply.content[0].text);
 return JSON.parse(reply.content[0].text);
}
try {
 const {tools}=await client.listTools();
 assert.deepEqual(tools.map(t=>t.name).sort(),['kn_describe','kn_execute']);
 const {example}=await call('kn_describe');
 console.log('Tool discovery and kn_describe passed.');
 if(!process.argv.includes('--describe-only')){
   const result=await call('kn_execute',{source:example});
   assert.deepEqual(result.output,[{rule:'VM-DEMO-02',files:['run.cpp']}]);
   console.log(JSON.stringify(result));
 }
}finally{await client.close()}
