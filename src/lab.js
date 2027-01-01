import {createEditor} from './editor.js';
import {courses,scores} from './programs.js';
import {encodeProgram,decodeProgram} from './share.js';

const $ = s=>document.querySelector(s);
const all = s=>[...document.querySelectorAll(s)];
const lab=$('.lab');
const embed=lab.dataset.mode==='embed';
const mode=lab.dataset.mode==='learn'?'learn':lab.dataset.mode==='knowledge'?'knowledge':!embed && new URLSearchParams(location.search).get('mode')==='learn'?'learn':'play';
const teach=mode!=='play';
const items=courses[mode];
const pretty=n=>Number(n).toLocaleString('en-US');
const elapsed=n=>n>=1000?(n/1000).toFixed(2)+' s':Math.max(1,Math.round(n))+' ms';
const storageKey='caldril:completed:v1:'+mode;
let active=0,worker=null,timeout=null,busy=false,warmed=false,showFile=false;
let currentBytes,outputText='',toastTimer;
let progress=[];
try { const stored=JSON.parse(localStorage.getItem(storageKey)); if(Array.isArray(stored))progress=stored; } catch {}
const initial=x=>({source:x.src,allow:!teach||!x.off,budget:teach&&x.zero?0:1000000,level:4,hit:false,done:false});
const drafts=items.map(initial);
const editor=createEditor($('#editor'),source=>{
  drafts[active].source=source;
  queueMicrotask(invalidate);
},()=>start(false));
const labels=$('.example-nav'),picker=$('.example-picker select');
const feedback=$('#feedback');
const chooser=$('#share-box');
const levelGuide=$('#level-dialog');
$('#level-help').onclick=()=>levelGuide.showModal();
levelGuide.querySelector('button').onclick=()=>levelGuide.close();

function notify(text){
  $('#toast').textContent=text;
  $('#toast').hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('#toast').hidden=true,2700);
}
function state(label,kind) {
  const node=$('.run-state');
  node.textContent=label;
  node.dataset.state=kind;
  $('#announcer').textContent=label;
}
function print(out='',err='',summary='',showDetails=true) {
  const details=$('.error-details');
  details.hidden=!err;
  details.open=!!err && showDetails;
  for(const [selector,value] of [['#stdout',out],['#stderr',err],['.run-summary',summary]]) {
    const n=$(selector);
    n.textContent=value;
    n.hidden=!value;
  }
  $('.console').scrollTop=0;
  outputText=[out,err].filter(Boolean).join('\n') || summary;
  $('#copy-output').disabled=!outputText;
}
function clean(){
  currentBytes=null;
  $('.waiting').hidden=false;
  $('.prompt').textContent='Run the code to see the result';
  $('.measurements').hidden=true;
  $('.loader').hidden=true;
  $('.issues').replaceChildren();
  $('#instructions').textContent='';
  print();
  editor.diagnose([]);
  state('Ready','idle');
}
function invalidate(){
  const d=drafts[active];
  d.hit=d.done=false;
  if (teach && progress.includes(active)) {
    progress=progress.filter(x=>x!==active);
    save();
  }
  badges();
  clean();
  if(teach)lesson();
  if(location.hash.startsWith('#code='))history.replaceState(null,'',location.pathname+location.search);
}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(progress))}catch{}}
function badges(){
  Array.from(labels.children).forEach((button,i)=>{
    button.setAttribute('aria-pressed',String(active===i));
    button.classList.toggle('finished',teach&&progress.includes(i));
    picker.options[i].textContent=(teach&&progress.includes(i)?'✓ ':'')+items[i].name;
  });
}
function toggleFile(on) {
  showFile=on;
  $('#editor').hidden=on;
  $('#fixture-source').hidden=!on;
  $('#fixture').setAttribute('aria-pressed',String(on));
  $('#fixture').lastChild.nodeValue=on?' Edit main.ts':' kn.ts';
  $('#filename').textContent=on?'kn.ts · read only':items[active].filename;
  if(!on) editor.resize();
}
function select(index){
  if (busy) return;
  active=index;
  const item=items[active], d=drafts[active];
  if(Number.isNaN(d.budget))d.budget=1000000;
  picker.selectedIndex=active;
  badges();
  $('#fixture').hidden=!item.files;
  $('#fixture-source').textContent=item.files?.['kn.ts']||'';
  toggleFile(false);
  $('#level').value=String(d.level);
  $('#budget').value=String(d.budget);
  $('#grant').checked=d.allow;
  editor.set(d.source);
  clean();
  $('.task details').open=false;
  $('.exercise').hidden=$('.coach').hidden=!teach;
  if(teach) lesson();
  const tip=$('#tip');
  if(tip){
    tip.textContent=teach?'Match the expected output, then answer the question. This browser saves your progress.':item.prompt;
    const help=$('.under-lab>a');
    help.href=item===scores?'/guide#levels':'/guide#host';
    help.firstChild.textContent=item===scores?'Compare Caldril levels ':'Permissions and limits ';
  }
}
function lesson(){
  const item=items[active], draft=drafts[active];
  $('#lesson-count').textContent=`Exercise ${active+1} of ${items.length}`;
  $('#goal').textContent=item.goal;
  $('.hint').textContent=item.hint;
  $('.quiz').hidden=!draft.hit;
  $('#check-heading').textContent=draft.hit?'Your output matches. Now answer the question.':'Expected output  ·  '+(item.target??item.expected);
  $('#question').textContent=item.question;
  const group=$('.answers');
  group.replaceChildren();
  feedback.textContent=draft.done?item.why:'';
  $('#advance').hidden=!draft.done;
  $('#advance span').textContent=active===items.length-1?'Finish exercises':'Next exercise';
  item.options.forEach((text,index)=>{
    const button=document.createElement('button');
    button.textContent=text;
    button.disabled=draft.done;
    if(draft.done&&index===item.answer)button.classList.add('right');
    button.onclick=()=>{
      if(index!==item.answer) {
        feedback.textContent='Try again. '+item.hint;
        button.classList.add('wrong');
        return;
      }
      draft.done=true;
      if(!progress.includes(active))progress.push(active);
      save();badges();
      feedback.textContent='Correct. '+item.why;
      for(const option of group.children)option.disabled=true;
      button.classList.add('right');
      $('#advance').hidden=false;
    };
    group.append(button);
  });
}
$('#advance').onclick=()=>{
  if(active+1<items.length){select(active+1);lab.scrollIntoView({block:'start'});return}
  const remaining=items.findIndex((_,i)=>!progress.includes(i));
  if(remaining>=0){select(remaining);lab.scrollIntoView({block:'start'});return}
  $('#check-heading').textContent='You’ve finished all the exercises. Try your own code next.';
  $('.quiz').hidden=true;
  const link=document.createElement('a');
  link.href='/';link.textContent='Open the playground →';link.className='finish';
  $('#check-heading').append(' ',link);
};

function setBusy(flag){
  busy=flag;
  for(const control of all('.example-nav button, .example-picker select, #grant, #budget, #level, #reset, #fixture, #share'))control.disabled=flag;
  $('#run').hidden=$('#build-only').hidden=flag;
  $('#stop').hidden=!flag;
  editor.lock(flag);
  if(!flag)clearTimeout(timeout);
}
function loading(label) {
  if (!busy)return;
  $('.loader').hidden=false;
  $('#phase').textContent=label;
  state('Working','working');
}
function destroy() {
  worker?.terminate();
  worker=null;
  warmed=false;
  clearTimeout(timeout);
}
function halt(message,kind='Stopped'){
  destroy();
  setBusy(false);
  $('.waiting').hidden=true;
  $('.loader').hidden=true;
  state(kind,'error');
  print('','',message);
  $('#announcer').textContent=message;
}
function diagnose(message,diagnostics) {
  setBusy(false);
  state('Compile error','error');
  $('.loader').hidden=true;
  if(!diagnostics?.length){print('',message);return}
  print('','',`Caldril checked your code at level ${drafts[active].level}. Select an error to see the line.`);
  editor.diagnose(diagnostics);
  const area=$('.issues');
  for(const d of diagnostics) {
    const b=document.createElement('button');
    const line=document.createElement('strong');
    line.textContent=`${d.externalCode||d.code||'Error'} · ${d.path?.split('/').at(-1)||items[active].filename}:${d.line||1}:${d.column||1}`;
    b.append(line,document.createTextNode(d.message));
    b.onclick=()=>{if(d.path?.endsWith('/kn.ts')&&items[active].files)toggleFile(true);else {toggleFile(false);editor.focus(d.start,d.length)}};
    area.append(b);
  }
  outputText=message;
  $('#copy-output').disabled=false;
}
function finish(result){
  $('.loader').hidden=true;
  setBusy(false);
  const {exit,error,output,instructions,runMs}=result;
  const ok=exit===0&&!error;
  const grant=error.includes('GrantMissing');
  const limit=exit===3&&error.includes('instruction budget');
  state(ok?'Success':grant?'Access denied':limit?'Limit reached':`Exit ${exit}`,ok?'good':'error');
  let note=grant?'The program tried to print. Turn on Console access and run it again.':limit?'The program reached the instruction limit. Raise the limit or reduce the work, then run it again.':'';
  if(ok&&!output) note='The program finished without printing anything.';
  if(!ok&&!note) note='The program stopped while it was running.';
  print(output.trimEnd(),error.trimEnd(),note,!(grant||limit));
  if(note)$('#announcer').textContent=note;
  $('#instructions').textContent=pretty(instructions)+' units · '+elapsed(runMs)+' run';
  if(teach){
    const d=drafts[active],x=items[active];
    d.hit=ok&&output.trim()===(x.target??x.expected)&&(!x.off||d.allow&&d.source===x.src);
    lesson();
    if(!d.hit && ok)$('#check-heading').textContent=x.off&&d.source!==x.src?'Reset the example, then turn on Console access.':'Try again. Expected output  ·  '+(x.target??x.expected);
  }
}
function connect(){
  if(worker)return worker;
  const own=new Worker(lab.dataset.tool,{name:'Caldril',type:'module'});
  worker=own;
  own.onerror = () => {if(own===worker)halt('The compiler could not start. Check your connection and try again.','Unavailable')};
  own.onmessage=({data:d})=>{
    if(own!==worker)return;
    if(d.type==='fatal'){halt(d.message,'Error');return}
    if(d.type==='ready'){warmed=true;return}
    if(!busy)return;
    if(d.type==='loading') loading('Loading Caldril in your browser…');
    if(d.type==='progress') loading(`Loading compiler · ${(d.loaded/1048576).toFixed(1)} MiB received`);
    if(d.type==='warming') loading('Preparing the compiler…');
    if(d.type==='compiling'){
      clearTimeout(timeout);
      timeout=setTimeout(()=>halt('Compilation and execution stopped after 30 seconds. Try a smaller program.'),30000);
      loading('Compiling TypeScript…');
    }
    if(d.type==='diagnostics')diagnose(d.message,d.diagnostics);
    if(d.type==='compiled') {
      currentBytes=d.bytes;
      $('.measurements').hidden=false;
      $('#bytes').textContent='Download .rmod · '+(d.bytes.byteLength/1024).toFixed(1)+' KiB';
      $('#ms').textContent=d.reuse?'Reused module':elapsed(d.compileMs)+' compile';
      loading('Running your program…');
    }
    if(d.type==='built'){
      setBusy(false);$('.loader').hidden=true;
      state('Compiled','good');
      print('','','Your program is ready. Download the .rmod file or select Compile & run.');
    }
    if(d.type==='done')finish(d);
  };
  return own;
}
function start(compileOnly) {
  if(busy)return;
  const d=drafts[active], item=items[active];
  if(!$('#budget').reportValidity())return;
  if(!d.source.trim()||d.source.length>32768){notify('Enter 1 to 32,768 characters.');return}
  clean();setBusy(true);$('.waiting').hidden=true;
  if(teach){d.hit=false;lesson()}
  loading(warmed?'Compiling TypeScript…':'Starting Caldril in your browser…');
  timeout=setTimeout(()=>halt('The compiler took too long to load. Check your network and retry.'),90000);
  try {
    connect().postMessage({type:'run',compileOnly,moduleName:item.filename.split('.')[0],
      source:d.source,kn:item.files?.['kn.ts'],allow:d.allow,level:d.level,budget:Number($('#budget').value)});
  } catch(e){halt(String(e.message),'Unavailable')}
}
$('#run').onclick=()=>start(false);
$('#build-only').onclick=()=>start(true);
$('#stop').onclick=()=>halt('You stopped the program. Select Compile & run to try again.');
$('#download').onclick=()=>{
  if(!currentBytes)return;
  const a=document.createElement('a');
  a.download=items[active].filename.replace(/\.ts$/,'.rmod');
  a.href=URL.createObjectURL(new Blob([currentBytes],{type:'application/octet-stream'}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('#fixture').onclick=()=>toggleFile(!showFile);
$('#reset').onclick=()=>{
  drafts[active]=initial(items[active]);
  invalidate();select(active);
  notify('Restored this example');
};
for(const el of [$('#budget'),$('#grant'),$('#level')]){
  el.addEventListener('input',()=>{
    Object.assign(drafts[active],{budget:$('#budget').valueAsNumber,allow:$('#grant').checked,level:Number($('#level').value)});
    invalidate();
  });
}
function showCopy(label,info,text){
  $('#share-title').textContent=label;
  $('#share-info').textContent=info;
  chooser.querySelector('textarea').value=text;
  chooser.showModal();
  chooser.querySelector('textarea').select();
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);notify('Copied to clipboard')}
  catch{showCopy('Copy text','Select and copy this text.',text)}
}
$('#copy-code').onclick=()=>copy(showFile?items[active].files['kn.ts']:drafts[active].source);
$('#copy-output').onclick=()=>copy(outputText);
$('#share').onclick=()=>{
  if(!$('#budget').reportValidity())return;
  try {
    const url=encodeProgram(drafts[active],active,mode,location.origin);
    showCopy('Share this program','Anyone with this link can read your code and settings. Check for private information before you share it. Opening the link leaves the program stopped.',url);
  } catch (e){notify(e.message)}
};
$('#copy-link').onclick=async()=>{
  const field=chooser.querySelector('textarea');
  try{await navigator.clipboard.writeText(field.value);chooser.close();notify('Copied to clipboard')}
  catch{field.select();$('#share-info').textContent='The browser blocked clipboard access. Copy the selected text manually.'}
};
items.forEach((item,index)=>{
  const b=document.createElement('button');
  b.type='button';b.textContent=item.name;
  b.onclick=()=>select(index);labels.append(b);
  picker.add(new Option(item.name,String(index)));
});
picker.onchange=()=>select(picker.selectedIndex);
$('#run kbd').textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ ↵':'Ctrl ↵';
function readLocation(){
  let index=Number(new URLSearchParams(location.search).get('example'));
  if(!Number.isInteger(index)||!items[index])index=0;
  if(location.hash.startsWith('#code=')){
    try {
      const shared=decodeProgram(location.hash,items.length);
      index=shared.index;
      Object.assign(drafts[index],shared.draft,{done:false,hit:false});
      notify('Someone shared this program with you. Check the code before you run it.');
      if(mode==='knowledge')lab.scrollIntoView({block:'start'});
    } catch {notify('Caldril could not open this link. The editor shows the original example.')}
  }
  select(index);
}
if(embed && window.parent!==window) {
  const target=document.referrer && new URL(document.referrer).origin==='https://www.caldril.com'
    ? 'https://www.caldril.com' : lab.dataset.parent;
  const resize=()=>window.parent.postMessage({type:'caldril:height',height:lab.getBoundingClientRect().height},target);
  new ResizeObserver(resize).observe(lab);
  resize();
}
readLocation();
$('#starter').remove();
for(const control of all('[data-init]')) {
  control.disabled=false;
  control.removeAttribute('data-init');
}
lab.setAttribute('aria-busy','false');
editor.resize();
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#code=')&&!busy)readLocation()});
window.addEventListener('pagehide',()=>{if(busy)halt('The run was stopped when you left the page.');else destroy()});
