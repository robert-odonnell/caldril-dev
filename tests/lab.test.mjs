import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {unzipSync} from 'fflate';
import {agentRules} from '../src/agent-rules.js';
import {courses,scores} from '../src/programs.js';
import {decodeProgram,encodeProgram} from '../src/share.js';

test('sharing preserves unicode, zero budget and no console grant, entirely in the fragment',()=>{
  const original={source:'console.log("日 🌿 #!?\\n");',budget:0,allow:false,level:3};
  const url=new URL(encodeProgram(original,2,'learn','https://caldril.dev'));
  assert.equal(url.pathname,'/tutorials');
  assert.equal(url.search,'');
  assert.deepEqual(decodeProgram(url.hash,4),{draft:original,index:2});
  assert.throws(()=>decodeProgram('#code=broken',4));
  assert.throws(()=>decodeProgram(url.hash,2));
  assert.throws(()=>encodeProgram({...original,source:'a'.repeat(32769)},1,'play',url.origin));
});
test('download and playground operate on identical knowledge data',async()=>{
  const files=unzipSync(await readFile('dist/knowledge-mcp.zip'));
  assert.equal(Object.keys(files).length,7);
  const text=file=>new TextDecoder().decode(files['knowledge-mcp/'+file]).replaceAll('\r\n','\n').trim();
  assert.equal(text('kn.ts'),courses.knowledge[0].files['kn.ts'].replaceAll('\r\n','\n').trim());
  assert.equal(text('main.ts'),courses.knowledge[0].src.trim());
  assert.equal(text('count.ts'),courses.knowledge[1].src.replace('"VM-"','""').trim());
});
test('the worker, compiled VM, standard library and recorded trace ship together',async()=>{
  const [version]=await readdir('dist/engine');
  assert.match(version,/^[a-f0-9]{14}$/);
  const file=path=>readFile('dist/engine/'+version+'/'+path);
  assert.deepEqual([...(await file('caldril-vm.wasm')).slice(0,4)],[0,97,115,109]);
  assert.deepEqual([...(await file('_framework/dotnet.native.wasm.bin')).slice(0,2)],[31,139]);
  assert.ok((await file('std/Caldril.TypeScript.Runtime.rhil')).length>1000);
  assert.equal(JSON.parse(await readFile('src/recording.json','utf8')).machine.events.length,443);
  const html=await readFile('dist/embed.html','utf8');
  assert.ok(html.includes('name="robots" content="noindex"'));
  assert.match(html,/data-tool="\/assets\/worker-[A-Z0-9]+\.js"/);
});

test('the starter code loads as HTML before the editor enables either compile button',async()=>{
  for (const [page,course] of Object.entries({index:'play',embed:'play',tutorials:'learn',knowledge:'knowledge'})) {
    const html=await readFile('dist/'+page+'.html','utf8');
    const code=html.match(/<pre id="starter"><code>([\s\S]*?)<\/code><\/pre>/)?.[1];
    assert.ok(code,page+' is missing the static example');
    assert.equal(code.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&'),courses[course][0].src);
    for (const id of ['run','build-only']) {
      const button=html.match(new RegExp('<button[^>]*id="'+id+'"[^>]*>'))?.[0];
      assert.match(button,/disabled data-init/);
    }
  }
});

test('the guide, playgrounds and copied rules describe the same Caldril levels',async()=>{
  const guide=await readFile('dist/guide.html','utf8');
  const explanation=guide.match(/<div class="level-notes">[\s\S]*?<\/div>/)?.[0];
  assert.match(explanation,/Caldril level 1.*JavaScript interpreter/);
  assert.match(explanation,/Caldril level 4<\/strong>, the default/);
  const scoreIndex=courses.play.indexOf(scores);
  assert.ok(scoreIndex>0 && guide.includes('href="/?example='+scoreIndex+'"'));
  assert.ok(guide.includes('<pre>'+scores.src+'</pre>'));
  assert.doesNotMatch(guide,/@(scores|exampleIndex|agentRules|levels)\b|TypeScript (language )?levels?\b/i);
  for(const page of ['index','tutorials','knowledge','embed']){
    const html=await readFile('dist/'+page+'.html','utf8');
    assert.ok(html.includes(explanation),page+' is missing the shared level guide');
    assert.doesNotMatch(html,/TypeScript (language )?levels?\b/i);
    const menu=html.match(/<select id="level"[\s\S]*?<\/select>/)?.[0];
    assert.match(menu,/aria-label="Caldril compiler level"/);
    assert.match(menu,/<option selected value="4">Caldril level 4<\/option>/);
    assert.deepEqual(Array.from(menu.matchAll(/<option[^>]*>([^<]+)</g),m=>m[1]),
      ['Caldril level 2','Caldril level 3','Caldril level 4']);
  }
  for(const n of [2,3,4]){
    const pre=guide.split('<pre data-rules="'+n+'"')[1].split('</pre>')[0];
    assert.ok(pre.startsWith(n===4?'>':' hidden>'));
    assert.equal(pre.slice(pre.indexOf('>')+1).replaceAll('&lt;','<').replaceAll('&gt;','>'),agentRules(n));
    assert.ok(agentRules(n).includes('--level '+n));
    assert.equal(agentRules(n).includes('Avoid var'),n>=3);
    assert.equal(agentRules(n).includes('non-null assertion'),n===4);
  }
});
