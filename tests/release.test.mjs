import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {unzipSync} from 'fflate';
import {commit,version,embedding} from '../scripts/runtime.mjs';

const read=name=>readFile('dist/'+name,'utf8');
const clean=source=>source.replaceAll('\r\n','\n');
const text=html=>clean(html).replace(/<\/?span\b[^>]*>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');

test('the SDK, durable guide and browser release are discoverable at the same version',async()=>{
  const [home,sdk,durable,map]=await Promise.all(['index.html','embedding.html','durable.html','sitemap.xml'].map(read));
  for(const path of ['/embedding','/durable']){
    assert.ok(map.includes('<loc>https://caldril.dev'+path+'</loc>'));
    assert.ok(home.includes('href="'+path+'"'));
  }
  for(const html of [home,sdk,durable]){
    assert.ok(html.includes(version));
    assert.doesNotMatch(html,/@(?:sdk|embedding|revision|guest|bindings|version)\b/);
  }
  assert.ok(sdk.includes('caldril-system/tree/'+commit));
  assert.ok(sdk.includes('dotnet add package Caldril --version '+version));
  for(const suffix of ['','.Durable','.Durable.Files','.Durable.Memory','.Durable.Sql']){
    assert.ok(sdk.includes('https://www.nuget.org/packages/Caldril'+suffix+'/'+version+'"'));
  }
  for(const cmd of ['start','approve','status']){
    assert.ok(durable.includes('dotnet run -- '+cmd+' expense-42 ./approval-data'));
  }
});

test('both SDK downloads contain the projects, source, instructions and license shown in the guides',async()=>{
  for(const [name,project,page] of [['catalog','Example.csproj','embedding'],['approval','Approval.csproj','durable']]){
    const html=text(await read(page+'.html'));
    const zip=unzipSync(await readFile('dist/'+name+'-example.zip'));
    const get=path=>clean(new TextDecoder().decode(zip[name+'/'+path]));
    assert.ok(html.includes('caldril-embedding/tree/'+embedding+'/examples/'));
    assert.ok(html.includes('href="/'+name+'-example.zip"'));
    for(const file of [project,'Program.cs','README.md','LICENSE']){
      const path='samples/'+(file==='LICENSE'?'':name+'/')+file;
      assert.equal(get(file),clean(await readFile(path,'utf8')));
    }
    assert.ok(get(project).includes('>'+version+'</CaldrilVersion>'));
    const program=get('Program.cs');
    const guest=program.match(/const string source = """\n([\s\S]*?)\n    """;/)[1].replace(/^    /gm,'');
    assert.ok(html.includes('<pre>'+guest+'</pre>'));
    if(name==='catalog')assert.ok(html.includes(program.match(/var result = [\s\S]*?;/)[0]));
  }
});
