import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {unzipSync} from 'fflate';
import {assessRun} from '../src/outcome.js';
import {grantCommand,grants} from '../src/grants.js';
import {courses,levelsFor,levelLabel,scoreExamples} from '../src/programs.js';
import {decodeProgram,encodeProgram} from '../src/share.js';

const read=path=>readFile('dist/'+path,'utf8');
const plain=html=>html.replace(/<\/?span\b[^>]*>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
const run=(item,output,guided=true,changes={})=>assessRun(
  item,{allow:true,source:item.src,...changes},guided,{output,exit:0}
);

test('running successfully and meeting the exercise goal are different outcomes',()=>{
  for(const item of [...courses.learn,...courses.knowledge]){
    const expected=item.target??item.expected;
    const result=run(item,expected+'\r\n');
    assert.ok(result.matched);
    assert.equal(result.tone,'info','the question has not been answered');
    assert.ok(item.retry && item.retry!==item.hint && item.options[item.answer]);
    for(const actual of ['',expected+' ',expected+'\n\n',...(item.target?[item.expected]:[])]){
      const mismatch=run(item,actual);
      assert.equal(mismatch.matched,false);
      assert.equal(mismatch.tone,'mismatch');
      assert.equal(mismatch.expected,expected);
      assert.ok(mismatch.compare);
    }
  }
  const hello=courses.learn[0];
  assert.equal(run(hello,hello.expected,true,{source:hello.src+' '}).label,'Check the task');
  assert.equal(run(hello,hello.expected,true,{allow:false}).matched,false);
  const item=courses.play[0];
  assert.equal(run(item,item.expected.replaceAll('\n','\r\n'),false).tone,'good');
  assert.equal(run(item,'a different total',false).tone,'mismatch');
});

test('a VM error overrides matching output',()=>{
  const item=courses.learn[0];
  for(const [exit,error,label] of [[1,'GrantMissing console','Access denied'],
    [3,'instruction budget 0 exhausted','Limit reached'],
    [1,'trap InvalidArray: scores.ts:2:10','Array error'],[1,'trap','Exit 1']]){
    const result=assessRun(item,{source:item.src,allow:true},true,{exit,error,output:item.expected});
    assert.equal(result.label,label);
    assert.equal(result.tone,'error');
    assert.equal(result.matched,false);
  }
});

test('the same three level choices open from the guide and round-trip in shared links',async()=>{
  const html=await read('guide.html');
  assert.deepEqual(scoreExamples.map(levelsFor),[[4,3,2],[3,2],[2]]);
  for(const [i,item] of scoreExamples.entries()){
    const index=courses.play.indexOf(item);
    assert.equal(index,5+i,'older example URLs keep their original meaning');
    const draft={source:item.src,level:levelsFor(item)[0],allow:true,budget:1000000};
    const link=new URL(encodeProgram(draft,index,'play','https://caldril.dev'));
    assert.deepEqual(decodeProgram(link.hash,courses.play.length),{draft,index});
    assert.ok(html.includes('href="/?example='+index+'"'));
    assert.ok(html.includes(levelLabel(item)));
  }
});

test('kn.ts retains its source and highlighting in both read-only views',async()=>{
  const html=await read('knowledge.html');
  const views=Array.from(html.matchAll(/<pre\b[^>]*>([\s\S]*?)<\/pre>/g),m=>m[1])
    .filter(code=>code.includes('VM-DEMO-02') && code.includes('UI-DEMO-01'));
  assert.equal(views.length,2);
  for(const code of views){
    assert.match(code,/class="tok-keyword/);
    assert.match(code,/class="tok-string/);
    assert.equal(plain(code).replaceAll('\r\n','\n').trim(),courses.knowledge[0].files['kn.ts'].trim());
  }
});

test('the command lists only selected rights and groups them by service',async()=>{
  const html=await read('hosting.html');
  const base='caldril-run program.rmod';
  assert.deepEqual(grants.map(g=>g.id),['console','fs','clock','args','spawn']);
  assert.equal(grantCommand(new Set()),base);
  const selected=new Set(['fs:write','fs:read','clock:invoke','console:write']);
  assert.equal(grantCommand(selected),base+' --allow console:write --allow fs:read,write --allow clock:invoke');
  for(const {id,rights} of grants)for(const right of rights){
    const flag=id+':'+right;
    assert.ok(html.includes('value="'+flag+'"'));
    assert.equal(grantCommand(new Set([flag])),base+' --allow '+flag);
  }
  for(const topic of ['providers','services','natives'])assert.ok(html.includes('id="'+topic+'"'));
  assert.ok(html.includes('href="/hosting-examples.zip"'));
});

test('each TypeScript example in the hosting guide is the code in the download',async()=>{
  const html=plain(await read('hosting.html'));
  const zip=unzipSync(await readFile('dist/hosting-examples.zip'));
  for(const file of ['main.ts','Shop.rproj','offers.ts','catalog.ts','message.ts','message.txt','README.md']){
    const path='hosting-examples/'+file;
    const source=new TextDecoder().decode(zip[path]).replaceAll('\r\n','\n').trim();
    assert.ok(source);
    assert.equal(source,(await readFile(path,'utf8')).replaceAll('\r\n','\n').trim());
    if(file.endsWith('.ts'))assert.ok(html.replaceAll('\r\n','\n').includes('<pre>'+source+'</pre>'),file);
  }
});
