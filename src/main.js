import {grantCommand} from './grants.js';

const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const mobile=$('.mobile-menu');
function menu(open){
  mobile.setAttribute('aria-expanded',String(open));
  $('.header').classList.toggle('open',open);
}
mobile.onclick=()=>menu(!$('.header').classList.contains('open'));
document.addEventListener('click',event=>{if(!mobile.contains(event.target))menu(false)});
const mod=/Mac|iPad|iPhone/.test(navigator.platform)?'⌘':'Ctrl';
$('.search-button kbd').textContent=mod+' K';
const destination=[
  ['TypeScript playground','Edit, compile, run and download .rmod modules','/'],
  ['Guided exercises','Console access, types, instruction limits and promises','/tutorials'],
  ['Get started with Caldril','Your first TypeScript program','/guide'],
  ['Embed Caldril in .NET','Install the SDK from NuGet and use the Native AOT compiler','/embedding'],
  ['Call a catalog from TypeScript','Expose a C# service and grant read access','/embedding#catalog'],
  ['C and C++ SDK','Download native libraries and build the CMake examples','/embedding#native'],
  ['NuGet packages','Compare Caldril, Caldril.Durable, Caldril.Durable.Memory, Caldril.Durable.Files and Caldril.Durable.Sql for PostgreSQL or SQL Server','/embedding#packages'],
  ['Durable execution','Pause and resume a program in a new process with a snapshot','/durable'],
  ['Approval example','Download a .NET project and try a repeated reply','/durable#approval'],
  ['Durable limits','Expire a snapshot or limit waiting, pauses and recovery work','/durable#limits'],
  ['Recover a run','Handle retries, duplicate replies and worker leases with DurableHost','/durable#recovery'],
  ['Build from source','Install the tools on Windows or Linux','/guide#install'],
  ['Run a program','Use caldril-compile and caldril-run on familytree.ts','/guide#first'],
  ['Capabilities and grants','Build a command with --allow for console, files (fs), clock, arguments (args) and spawn','/hosting#grants'],
  ['Pass on permissions','Delegate rights when you spawn a child isolate','/hosting#delegation'],
  ['Read a file','Try fs:read with a local text file','/hosting#local'],
  ['Providers','Find classes with provide and providers in a library','/hosting#providers'],
  ['Host-defined services','Register a custom .NET service and grant access','/hosting#services'],
  ['Natives','Inspect a typed host function with CALL_NATIVE','/hosting#natives'],
  ['Host permissions','Limit instructions and allow console output','/guide#host'],
  ['Caldril compiler levels','Compare Caldril levels 2, 3 and 4 for TypeScript. Learn where level 1 fits.','/guide#levels'],
  ['Fix common compile errors','Check Caldril rules for comparisons, loops, var, array items and missing values','/guide#rules'],
  ['Rules for coding agents','Copy instructions for Caldril level 2, 3 or 4','/guide#agents'],
  ['Command-line tools (CLI)','Index, compile, run, debug, trace and disassemble','/guide#tools'],
  ['Run inside your app','C++, .NET and WebAssembly hosts','/guide#embed'],
  ['Source repositories','Find the source code, tests and specification','/guide#source'],
  ['Code Mode MCP','Build a local server for TypeScript queries','/knowledge'],
  ['Run a knowledge query','Find rules with no linked test in the example data','/knowledge#query'],
  ['Download the starter','Run a local MCP server with Node.js','/knowledge#server'],
  ...[['hil','HIL'],['types','Type algebra'],['storage','Storage'],['checks','Checks'],['diff','Pass diff'],['bytecode','Bytecode'],['verifier','Verifier'],['execution','Execution']].map(([id,label])=>['Explorer · '+label,'Inspect the recorded maptrace.ts run','/explorer#'+id])
];
const dialog=$('.search'), input=$('.search input'), list=$('.results');
let selection=0;
function highlight(n) {
  const entries=Array.from(list.querySelectorAll('a'));
  if(!entries.length)return;
  selection=(n+entries.length)%entries.length;
  entries.forEach((a,i)=>a.classList.toggle('selected',i===selection));
  entries[selection].scrollIntoView({block:'nearest'});
}
function results(){
  const terms=input.value.toLowerCase().trim().split(/\s+/);
  list.replaceChildren();
  for(const [label,desc,url] of destination){
    if(!terms.every(t=>(label+' '+desc).toLowerCase().includes(t)))continue;
    const link=document.createElement('a');
    link.href=url;
    const title=document.createElement('strong');
    title.textContent=label;
    const info=document.createElement('span');
    info.textContent=desc;
    link.append(title,info);
    link.onclick=()=>dialog.close();
    list.append(link);
  }
  if(!list.children.length)list.textContent='No matches. Try “levels”, “limits” or “compile”.';
  highlight(0);
}
function openSearch(){
  if(document.querySelector('dialog[open]'))return;
  menu(false);input.value='';dialog.showModal();results();input.focus();
}
$('.search-button').onclick=openSearch;
$('.search .icon-button').onclick=()=>dialog.close();
input.oninput=results;
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch();return}
  if(e.key==='Escape'){
    menu(false);
    if(dialog.open){e.preventDefault();dialog.close();return}
  }
  if(!dialog.open||e.target!==input)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();highlight(selection+(e.key==='ArrowDown'?1:-1))}
  if(e.key==='Enter'){e.preventDefault();list.querySelector('a.selected')?.click()}
});

if(document.body.classList.contains('index')){
  if(new URLSearchParams(location.search).get('mode')==='learn')location.replace('/tutorials'+location.hash);
  const legacy=['start','install','first','host','source','tools','trace','levels','rules','agents','embed'];
  if(legacy.includes(location.hash.slice(1)))location.replace('/guide'+location.hash);
  if(location.hash==='#tutorials')location.replace('/tutorials');
}

for(const link of all('.side a[href^="#"]'))link.onclick=()=>link.closest('details')?.removeAttribute('open');
const sections=all('.side a[href^="#"]').map(link=>[link,document.getElementById(link.hash.slice(1))]).filter(s=>s[1]);
function activate(){
  if(!sections.length)return;
  const active=window.scrollY+innerHeight>=document.documentElement.scrollHeight-3 ?
    sections.at(-1) : sections.filter(([,el])=>el.getBoundingClientRect().top<=148).at(-1)||sections[0];
  for(const [a] of sections){
    if(a===active[0])a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
}
if(sections.length){addEventListener('scroll',activate,{passive:true});activate()}
for(const btn of all('[data-os]')){
  btn.onclick=()=>{
    for(const option of all('[data-os]'))option.setAttribute('aria-pressed',String(option===btn));
    for(const el of all('[data-platform]'))el.hidden=el.dataset.platform!==btn.dataset.os;
  };
}
if(navigator.platform.startsWith('Win'))$('[data-os="windows"]')?.click();
const grants=$('#grant-builder');
if(grants){
  const rights=Array.from(grants.querySelectorAll('input[name="right"]'));
  const command=$('#grant-command');
  const clear=$('#clear-grants');
  function updateGrants(){
    const selected=new Set(rights.filter(input=>input.checked).map(input=>input.value));
    command.textContent=grantCommand(selected);
    clear.disabled=!selected.size;
    const copy=grants.querySelector('.snippet button');
    copy.lastChild.textContent=' Copy';
  }
  grants.onchange=updateGrants;
  grants.onsubmit=event=>event.preventDefault();
  clear.onclick=()=>{
    for(const input of rights)input.checked=false;
    updateGrants();
  };
  updateGrants();
}
const agentLevel=$('#agent-level');
if(agentLevel) {
  const showRules=()=>{
    for(const pre of all('[data-rules]'))pre.hidden=pre.dataset.rules!==agentLevel.value;
  };
  agentLevel.onchange=()=>{
    showRules();
    $('.agent-rules button').lastChild.textContent=' Copy';
  };
  showRules();
}

const decisions=$('.decisions');
if(decisions){
  decisions.hidden=false;
  const choices=all('[data-choice]');
  for(const button of choices){
    button.onclick=()=>{
      for(const choice of choices)choice.setAttribute('aria-pressed',String(choice===button));
      const command=button.dataset.choice;
      $('#decision pre').textContent='dotnet run -- '+command+' expense-42 ./approval-data';
      $('#total').textContent=command==='approve'?'1234':'0';
    };
  }
}
for(const block of all('.snippet')){
  const btn=block.querySelector('button');
  if(!btn)continue;
  btn.onclick=async()=>{
    const pre=block.querySelector('pre:not([hidden])');
    try{await navigator.clipboard.writeText(pre.innerText);btn.lastChild.textContent=' Copied'}
    catch{const r=document.createRange();r.selectNodeContents(pre);getSelection().removeAllRanges();getSelection().addRange(r);btn.lastChild.textContent=' Selected'}
    setTimeout(()=>btn.lastChild.textContent=' Copy',2000);
  };
}

function updateFocus(target) {
  if (target.scrollWidth > target.clientWidth) target.tabIndex = 0;
  else target.removeAttribute('tabindex');
}
const scrollableExamples = new ResizeObserver(entries => {
  for (const {target} of entries) updateFocus(target);
});
const examples = all('.snippet pre, .table-box');
examples.forEach(element => scrollableExamples.observe(element));
// A font swap can widen a line without changing the size of its container.
document.fonts.ready.then(() => examples.forEach(updateFocus));
