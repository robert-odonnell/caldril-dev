import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {searchPages} from '../src/search.js';

test('questions and technical terms lead to the relevant instructions',()=>{
  for(const [query,path] of [
    ['How do I print?', '/guide'],
    ['How can I read a file?', '/hosting#local'],
    ['fs:read', '/hosting#local'],
    ['C#', '/embedding'],
    ['C++', '/embedding#native'],
    ['How do I pause a program?', '/durable'],
    ['duplicate', '/durable#replies'],
    ['MaxWaitMs', '/durable#limits'],
    ['TypeScript levels', '/guide#levels'],
    ['pass diff', '/explorer#diff'],
    ['type algebra', '/explorer#types']
  ]){
    assert.equal(searchPages(query)[0]?.[2],path,query);
  }
  assert.deepEqual(searchPages('no-such-topic'),[]);
});

test('search results point to published pages and sections',async()=>{
  const pages=new Map();
  for(const [,,path] of searchPages('')){
    const [page,section]=path.slice(1).split('#');
    if(!pages.has(page))pages.set(page,await readFile('dist/'+(page||'index')+'.html','utf8'));
    // Explorer selects its view from the URL when the recording loads.
    if(section && page!=='explorer')assert.ok(pages.get(page).includes('id="'+section+'"'),path);
  }
});
